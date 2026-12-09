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

    # ReAct agent fields (used by agents/react_graph.py)
    agent_steps: int
    tool_trace: List[Any]
    pending_finish: bool
    clarify_candidates: Optional[List[str]]
    icp: Optional[Any]

    # Classified buying signals (news items + signal_type)
    classified_signals: List[Any]


def create_initial_state(company_name: str, icp: Any = None) -> AgentState:
    """Give each streamed or synchronous run its own mutable state."""
    return {
        "company_name": company_name.strip(),
        "search_results": [],
        "news_results": [],
        "scraped_content": None,
        "summary": None,
        "lead_score": None,
        "outreach": None,
        "needs_more_info": False,
        "research_attempts": 0,
        "error": None,
        "agent_steps": 0,
        "tool_trace": [],
        "pending_finish": False,
        "clarify_candidates": None,
        "icp": icp,
        "classified_signals": [],
    }
