from __future__ import annotations

from typing import Any, Dict

from langgraph.graph import END, START, StateGraph

from agents.nodes import (
    classify_signals_node,
    outreach_node,
    research_node,
    score_node,
    scrape_node,
    should_continue_edge,
    summarize_node,
)
from agents.state import AgentState, create_initial_state
from agents.state_dump import dump_final_state


def build_agent_graph() -> StateGraph:
    workflow = StateGraph(AgentState)

    workflow.add_node("research_node", research_node)
    workflow.add_node("scrape_node", scrape_node)
    workflow.add_node("classify_signals_node", classify_signals_node)
    workflow.add_node("summarize_node", summarize_node)
    workflow.add_node("score_node", score_node)
    workflow.add_node("outreach_node", outreach_node)

    workflow.add_edge(START, "research_node")

    workflow.add_conditional_edges(
        "research_node",
        should_continue_edge,
        {
            "scrape_node": "scrape_node",
            "summarize_node": "classify_signals_node",
        },
    )

    workflow.add_edge("scrape_node", "classify_signals_node")
    workflow.add_edge("classify_signals_node", "summarize_node")
    workflow.add_edge("summarize_node", "score_node")
    workflow.add_edge("score_node", "outreach_node")
    workflow.add_edge("outreach_node", END)

    return workflow


agent_graph = build_agent_graph().compile()


def run_agent(company_name: str, icp: Any = None) -> Dict[str, Any]:
    initial = create_initial_state(company_name, icp)
    final_state = agent_graph.invoke(initial)
    return dump_final_state(final_state, fallback_name=company_name)
