"""Shared final-state dumping for both agent graphs.

Guarantees that pipeline mode (agents/graph.py) and react mode
(agents/react_graph.py) return identical response shapes, so API
consumers never see a difference.
"""

from __future__ import annotations

from typing import Any, Dict
from services.evidence import collect_sources


def dump_final_state(final_state: Dict[str, Any], fallback_name: str = "") -> Dict[str, Any]:
    """Convert a graph's final AgentState into the API response dict.

    Extra react-mode fields (agent_steps, tool_trace, clarify_candidates)
    are included additively; pipeline mode simply leaves them empty.
    """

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

    tool_trace = final_state.get("tool_trace") or []
    signals = final_state.get("classified_signals") or []
    return {
        "company_name": final_state.get("company_name") or fallback_name,
        "summary": final_state.get("summary"),
        "lead_score": _score_dump(final_state.get("lead_score")),
        "outreach": _email_dump(final_state.get("outreach")),
        "research_attempts": int(final_state.get("research_attempts") or 0),
        "error": final_state.get("error"),
        "agent_steps": int(final_state.get("agent_steps") or 0),
        "tool_trace": tool_trace if isinstance(tool_trace, list) else [],
        "clarify_candidates": final_state.get("clarify_candidates"),
        "signals": signals if isinstance(signals, list) else [],
        "sources": collect_sources(final_state),
    }
