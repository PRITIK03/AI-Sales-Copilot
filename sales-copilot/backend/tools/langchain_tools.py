from __future__ import annotations

from typing import List

from langchain_core.tools import StructuredTool
from pydantic import BaseModel, Field

from schemas.company import CompanySearchResult, NewsItem, ScrapedContent
from tools.search_tool import search_company as _raw_search
from tools.news_tool import get_company_news as _raw_news
from tools.scraper_tool import scrape_website as _raw_scrape


class SearchCompanyInput(BaseModel):
    company_name: str = Field(
        description="The company name (e.g. 'Tesla', 'Notion Labs'). Do NOT pass URLs here."
    )


class GetCompanyNewsInput(BaseModel):
    company_name: str = Field(
        description="The company name to search recent news for. Do NOT pass URLs."
    )


class ScrapeWebsiteInput(BaseModel):
    url: str = Field(
        description="A fully-qualified HTTP/HTTPS URL to scrape visible text from."
    )


def _search_fn(company_name: str) -> List[dict]:
    results: List[CompanySearchResult] = _raw_search(company_name)
    return [r.model_dump() for r in results]


def _news_fn(company_name: str) -> List[dict]:
    results: List[NewsItem] = _raw_news(company_name)
    return [r.model_dump() for r in results]


def _scrape_fn(url: str) -> dict:
    result: ScrapedContent = _raw_scrape(url)
    return result.model_dump()


search_company_tool = StructuredTool.from_function(
    func=_search_fn,
    name="search_company",
    description=(
        "Use this tool to find general company overview information: "
        "what the company does, product descriptions, headquarters, size, "
        "website, and Wikipedia/Crunchbox-style summaries. "
        "Call it at the START of research to get baseline context. "
        "Do NOT use this for recent news — use get_company_news instead. "
        "Do NOT use this to pull page content from a specific URL — use scrape_website."
    ),
    args_schema=SearchCompanyInput,
    return_direct=False,
)


get_company_news_tool = StructuredTool.from_function(
    func=_news_fn,
    name="get_company_news",
    description=(
        "Use this tool to find RECENT news mentions of a company — "
        "funding announcements, new hires, product launches, layoffs, "
        "customer wins, partnerships, or market moves. "
        "Do NOT use this for general 'what does the company do' info — "
        "use search_company for that. Do NOT use it to pull the contents "
        "of a specific article URL — use scrape_website."
    ),
    args_schema=GetCompanyNewsInput,
    return_direct=False,
)


scrape_website_tool = StructuredTool.from_function(
    func=_scrape_fn,
    name="scrape_website",
    description=(
        "Use this tool to fetch the visible text content of a SPECIFIC URL. "
        "Call it when search_company returned a promising corporate/about/pricing "
        "page URL and you need the actual copy to inform a score or email. "
        "Do NOT call this with a company name — pass it only HTTP/HTTPS URLs "
        "that came from search_company or get_company_news outputs."
    ),
    args_schema=ScrapeWebsiteInput,
    return_direct=False,
)


SALES_TOOLS = [search_company_tool, get_company_news_tool, scrape_website_tool]
