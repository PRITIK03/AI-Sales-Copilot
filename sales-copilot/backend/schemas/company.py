from pydantic import BaseModel


class CompanySearchResult(BaseModel):
    name: str
    description: str
    source_url: str


class NewsItem(BaseModel):
    headline: str
    date: str
    source_url: str
    summary: str


class ScrapedContent(BaseModel):
    url: str
    text: str
    success: bool
    error: str | None = None
