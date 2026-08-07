from __future__ import annotations

from typing import List, TypedDict, Optional, Any

from schemas.outputs import LeadScore, OutreachEmail


class AgentState(TypedDict, total=False):
    company_name: str

    search_results: List[Any]
    news_results: List[Any]
    scraped_content: Optional[str]

    summary: Optional[str]
    lead_score: Optional[LeadScore]
    outreach: Optional[OutreachEmail]

    needs_more_info: bool
    research_attempts: int
    error: Optional[str]
