import logging

import requests

from config import NEWSAPI_KEY
from schemas.company import NewsItem

logger = logging.getLogger(__name__)


def get_company_news(company_name: str) -> list[NewsItem]:
    """Fetch recent news articles about a company using NewsAPI.

    NewsAPI free-tier limit: 100 requests per day, and only returns articles
    up to ~1 month old. Avoid calling this in tight loops during local testing.

    On any failure this function returns an empty list. The caller decides
    what to do with no results; this tool must never crash the request chain.
    """
    name = (company_name or "").strip()
    if not name or not NEWSAPI_KEY:
        return []

    try:
        url = "https://newsapi.org/v2/everything"
        params = {
            "q": f'"{name}"',
            "sortBy": "publishedAt",
            "pageSize": 5,
            "language": "en",
            "apiKey": NEWSAPI_KEY,
        }
        resp = requests.get(url, params=params, timeout=10)
        resp.raise_for_status()
        data = resp.json()

        if data.get("status") != "ok":
            logger.error(
                "NewsAPI returned non-ok status for '%s': %s",
                name,
                data.get("message"),
            )
            return []

        articles = data.get("articles") or []
        parsed: list[NewsItem] = []
        for a in articles:
            headline = (a.get("title") or "").strip()
            date = (a.get("publishedAt") or "").strip()
            source_url = (a.get("url") or "").strip()
            summary = (a.get("description") or "").strip()
            if headline and source_url:
                parsed.append(
                    NewsItem(
                        headline=headline,
                        date=date,
                        source_url=source_url,
                        summary=summary,
                    )
                )
        return parsed
    except requests.RequestException as e:
        logger.error("NewsAPI request failed: %s", type(e).__name__)
        return []
    except Exception as e:
        logger.exception("Unexpected error in get_company_news for '%s'", name)
        return []
