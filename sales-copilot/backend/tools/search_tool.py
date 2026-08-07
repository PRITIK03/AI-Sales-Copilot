import logging

from tavily import TavilyClient

from config import TAVILY_API_KEY
from schemas.company import CompanySearchResult

logger = logging.getLogger(__name__)


def search_company(company_name: str) -> list[CompanySearchResult]:
    """Search the web for a company using Tavily.

    Tavily free-tier limit: 1,000 credits/month. Each search consumes credits,
    so avoid hammering this tool during local testing — cache or reuse results
    when iterating on downstream code.

    On any failure this function returns an empty list. The caller is
    responsible for deciding what to do with no results (e.g. surface a
    warning, fall back to other sources); this tool must never crash the
    request chain.
    """
    name = (company_name or "").strip()
    if not name:
        return []

    try:
        client = TavilyClient(api_key=TAVILY_API_KEY)
        response = client.search(
            query=f"{name} company overview what they do",
            search_depth="basic",
            max_results=5,
            include_answer=False,
        )
        raw_results = response.get("results") or []
        parsed: list[CompanySearchResult] = []
        for r in raw_results:
            title = (r.get("title") or name).strip()
            content = (r.get("content") or "").strip()
            url = (r.get("url") or "").strip()
            if title and content and url:
                parsed.append(
                    CompanySearchResult(
                        name=title,
                        description=content,
                        source_url=url,
                    )
                )
        return parsed
    except Exception as e:
        logger.exception("Unexpected error in search_company for '%s'", name)
        return []
