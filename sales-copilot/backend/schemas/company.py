from pydantic import BaseModel, Field


class ICP(BaseModel):
    """Buyer Ideal Customer Profile — lead scores are calibrated against this."""
    industry: str | None = Field(default=None, max_length=120)
    company_size: str | None = Field(default=None, max_length=80)
    region: str | None = Field(default=None, max_length=120)
    product_sold: str | None = Field(default=None, max_length=500)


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
