import logging
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

import requests
from bs4 import BeautifulSoup

from schemas.company import ScrapedContent
from tools.safe_http import safe_get

logger = logging.getLogger(__name__)

MAX_TEXT_CHARS = 8000
FETCH_ATTEMPTS = 2  # initial attempt + 1 retry for transient failures

_BOILERPLATE_TAGS = [
    "script", "style", "noscript", "iframe", "svg",
    "nav", "footer", "header", "form", "aside",
]


def _extract_text(html: str) -> str:
    """Strip boilerplate and extract visible text, preferring main content areas."""
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(_BOILERPLATE_TAGS):
        tag.decompose()

    root = (
        soup.find("main")
        or soup.find("article")
        or soup.find(attrs={"role": "main"})
        or soup.body
        or soup
    )
    text = root.get_text(separator="\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = text.strip()

    # Fallback: a focused <main>/<article> can be a JS shell — if it yielded
    # almost nothing, use whatever is left on the page.
    if len(text) < 100 and root is not soup:
        text = soup.get_text(separator="\n")
        text = re.sub(r"[ \t]+", " ", text)
        text = re.sub(r"\n{3,}", "\n\n", text)
        text = text.strip()
    return text


def scrape_website(url: str) -> ScrapedContent:
    """Scrape visible text content from a URL using requests + BeautifulSoup.

    Strips scripts, styles, and boilerplate (nav/footer/forms/ads-asides).
    Prefers <main>/<article> content, falls back to full body text. Retries
    once on transient network failures. Caps output at ~8000 characters to
    stay within LLM context budgets.

    On any failure (timeout, 404, blocked, parse error, etc.) this returns a
    ScrapedContent with success=False and an error message. It never raises.
    """
    raw_url = (url or "").strip()
    if not raw_url:
        return ScrapedContent(url="", text="", success=False, error="empty url")

    try:
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/126.0 Safari/537.36"
            )
        }
        resp = None
        last_transient = None
        for attempt in range(1, FETCH_ATTEMPTS + 1):
            try:
                candidate = safe_get(raw_url, headers=headers, timeout=8)
                resp = candidate
                break
            except (requests.Timeout, requests.ConnectionError) as e:
                last_transient = e
                if attempt < FETCH_ATTEMPTS:
                    time.sleep(1)
                    continue
        if resp is None:
            detail = type(last_transient).__name__
            if isinstance(last_transient, requests.Timeout):
                return ScrapedContent(url=raw_url, text="", success=False, error="request timed out (8s)")
            return ScrapedContent(url=raw_url, text="", success=False, error=f"request error: {detail}")

        resp.raise_for_status()
        content_type = resp.headers.get("Content-Type", "")
        if "text/html" not in content_type.lower() and not resp.content:
            return ScrapedContent(
                url=raw_url,
                text="",
                success=False,
                error=f"unsupported content-type: {content_type or 'none'}",
            )

        text = _extract_text(resp.text)

        if len(text) > MAX_TEXT_CHARS:
            text = text[:MAX_TEXT_CHARS].rstrip() + "..."

        if not text:
            return ScrapedContent(
                url=raw_url,
                text="",
                success=False,
                error="page had no extractable visible text",
            )

        return ScrapedContent(url=raw_url, text=text, success=True, error=None)
    except ValueError as e:
        return ScrapedContent(url=raw_url, text="", success=False, error=str(e))
    except requests.HTTPError as e:
        code = getattr(e.response, "status_code", "?")
        return ScrapedContent(url=raw_url, text="", success=False, error=f"HTTP {code}")
    except requests.RequestException as e:
        return ScrapedContent(url=raw_url, text="", success=False, error=f"request error: {type(e).__name__}")
    except Exception as e:
        logger.exception("Unexpected error scraping %s", raw_url)
        return ScrapedContent(url=raw_url, text="", success=False, error=f"parse error: {type(e).__name__}")


def scrape_many(urls: list[str], max_workers: int = 4) -> list[ScrapedContent]:
    """Scrape multiple URLs concurrently, preserving input order.

    Each URL is scraped independently — one failure never affects the others
    (a failed URL yields a ScrapedContent with success=False, same contract
    as scrape_website). Never raises.
    """
    cleaned = [u for u in (urls or []) if u and str(u).strip()]
    if not cleaned:
        return []

    results: list[ScrapedContent | None] = [None] * len(cleaned)
    workers = min(max_workers, len(cleaned))
    with ThreadPoolExecutor(max_workers=workers) as pool:
        future_to_idx = {pool.submit(scrape_website, u): i for i, u in enumerate(cleaned)}
        for fut in as_completed(future_to_idx):
            idx = future_to_idx[fut]
            try:
                results[idx] = fut.result()
            except Exception as e:
                logger.exception("scrape_many worker failed for %s", cleaned[idx])
                results[idx] = ScrapedContent(
                    url=cleaned[idx], text="", success=False,
                    error=f"worker error: {type(e).__name__}",
                )
    return [r for r in results if r is not None]
