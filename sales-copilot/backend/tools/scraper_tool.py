import logging
import re

import requests
from bs4 import BeautifulSoup

from schemas.company import ScrapedContent

logger = logging.getLogger(__name__)

MAX_TEXT_CHARS = 3000


def scrape_website(url: str) -> ScrapedContent:
    """Scrape visible text content from a URL using requests + BeautifulSoup.

    Strips scripts, styles, and HTML boilerplate. Extracts visible text only
    and caps the output at ~3000 characters to stay within LLM context
    budgets.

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
        resp = requests.get(raw_url, headers=headers, timeout=5)
        resp.raise_for_status()
        content_type = resp.headers.get("Content-Type", "")
        if "text/html" not in content_type.lower() and not resp.content:
            return ScrapedContent(
                url=raw_url,
                text="",
                success=False,
                error=f"unsupported content-type: {content_type or 'none'}",
            )

        soup = BeautifulSoup(resp.text, "html.parser")
        for tag in soup(["script", "style", "noscript", "iframe", "svg", "nav", "footer", "header"]):
            tag.decompose()

        text = soup.get_text(separator="\n")
        text = re.sub(r"[ \t]+", " ", text)
        text = re.sub(r"\n{3,}", "\n\n", text)
        text = text.strip()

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
    except requests.Timeout:
        return ScrapedContent(url=raw_url, text="", success=False, error="request timed out (5s)")
    except requests.HTTPError as e:
        code = getattr(e.response, "status_code", "?")
        return ScrapedContent(url=raw_url, text="", success=False, error=f"HTTP {code}")
    except requests.RequestException as e:
        return ScrapedContent(url=raw_url, text="", success=False, error=f"request error: {type(e).__name__}")
    except Exception as e:
        logger.exception("Unexpected error scraping %s", raw_url)
        return ScrapedContent(url=raw_url, text="", success=False, error=f"parse error: {type(e).__name__}")
