from __future__ import annotations

from typing import Any, Dict

from langgraph.graph import END, START, StateGraph

from agents.nodes import (
    outreach_node,
    research_node,
    score_node,
    scrape_node,
    should_continue_edge,
    summarize_node,
)
from agents.state import AgentState


def build_agent_graph() -> StateGraph:
    workflow = StateGraph(AgentState)

    workflow.add_node("research_node", research_node)
    workflow.add_node("scrape_node", scrape_node)
    workflow.add_node("summarize_node", summarize_node)
    workflow.add_node("score_node", score_node)
    workflow.add_node("outreach_node", outreach_node)

    workflow.add_edge(START, "research_node")

    workflow.add_conditional_edges(
        "research_node",
        should_continue_edge,
        {
            "scrape_node": "scrape_node",
            "summarize_node": "summarize_node",
        },
    )

    workflow.add_edge("scrape_node", "summarize_node")
    workflow.add_edge("summarize_node", "score_node")
    workflow.add_edge("score_node", "outreach_node")
    workflow.add_edge("outreach_node", END)

    return workflow


agent_graph = build_agent_graph().compile()


def run_agent(company_name: str) -> Dict[str, Any]:
    initial: AgentState = {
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
    }
    final_state = agent_graph.invoke(initial)

    summary = final_state.get("summary")
    lead_score = final_state.get("lead_score")
    outreach = final_state.get("outreach")

    def _score_dump(ls):
        if ls is None:
            return None
        if isinstance(ls, dict):
            return ls
        try:
            return ls.model_dump(mode="json")
        except Exception:
            return {"score": 0, "reasoning": [str(ls)], "recommended_action": "wait"}

    def _email_dump(oe):
        if oe is None:
            return None
        if isinstance(oe, dict):
            return oe
        try:
            return oe.model_dump(mode="json")
        except Exception:
            return {"subject": "", "body": str(oe), "tone": ""}

    return {
        "company_name": final_state.get("company_name"),
        "summary": summary,
        "lead_score": _score_dump(lead_score),
        "outreach": _email_dump(outreach),
        "research_attempts": int(final_state.get("research_attempts") or 0),
        "error": final_state.get("error"),
    }
