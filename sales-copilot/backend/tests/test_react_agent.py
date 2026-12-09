"""Tests for the ReAct tool-calling agent graph.

All LLM calls and network tools are mocked — the suite runs offline and fast.

Run: pytest tests/test_react_agent.py -v
"""

import sys
from pathlib import Path
from unittest.mock import patch, MagicMock

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from agents.react_graph import (
    MAX_AGENT_STEPS,
    parse_decision,
    react_agent_node,
    react_should_finish_edge,
)
from schemas.company import CompanySearchResult, NewsItem


def _base_state(**overrides):
    state = {
        "company_name": "TestCo",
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
        "icp": None,
    }
    state.update(overrides)
    return state


# ---- parse_decision tests ----

def test_parse_decision_plain_json():
    decision = parse_decision('{"action": "finish"}')
    assert decision == {"action": "finish"}


def test_parse_decision_with_fences():
    raw = "```json\n{\"action\": \"call_tool\", \"tool\": \"search_company\", \"args\": {\"company_name\": \"X\"}}\n```"
    decision = parse_decision(raw)
    assert decision is not None
    assert decision["action"] == "call_tool"
    assert decision["tool"] == "search_company"


def test_parse_decision_with_prose():
    raw = 'Sure! Here is my decision: {"action": "finish"} — done.'
    decision = parse_decision(raw)
    assert decision == {"action": "finish"}


def test_parse_decision_garbage_returns_none():
    assert parse_decision("no json here at all") is None
    assert parse_decision("") is None
    assert parse_decision('{"no_action_key": true}') is None
    assert parse_decision("not { valid json") is None


# ---- step cap guardrail ----

def test_step_cap_forces_finish_without_llm_call():
    """At MAX_AGENT_STEPS the node must finish without any LLM call."""
    state = _base_state(agent_steps=MAX_AGENT_STEPS)
    with patch("agents.react_graph.call_llm") as mock_llm:
        result = react_agent_node(state)
    assert result["pending_finish"] is True
    mock_llm.assert_not_called()


def test_edge_routes_on_pending_finish():
    assert react_should_finish_edge({"pending_finish": True}) == "summarize_node"
    assert react_should_finish_edge({"pending_finish": False}) == "react_agent_node"


# ---- JSON-decision fallback path ----

def test_react_agent_calls_tools_then_finishes():
    """Full decision loop: search -> news -> finish, using mocked tools + LLM."""
    state = _base_state()

    decisions = iter([
        '{"action": "call_tool", "tool": "search_company", "args": {"company_name": "TestCo"}}',
        '{"action": "call_tool", "tool": "get_company_news", "args": {"company_name": "TestCo"}}',
        '{"action": "finish"}',
    ])
    mock_search = [CompanySearchResult(name="TestCo", description="desc", source_url="https://t.com")]
    mock_news = [NewsItem(headline="H", date="2024-01-01", summary="s", source_url="https://n.com")]

    with patch("agents.react_graph.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.react_graph.call_llm", side_effect=lambda *a, **k: next(decisions)), \
         patch("agents.react_graph.search_company", return_value=mock_search), \
         patch("agents.react_graph.get_company_news", return_value=mock_news):
        step1 = react_agent_node(state)
        assert step1["agent_steps"] == 1
        assert len(step1["search_results"]) == 1
        assert step1["tool_trace"][-1]["ok"] is True

        state.update(step1)
        step2 = react_agent_node(state)
        assert step2["agent_steps"] == 2
        assert len(step2["news_results"]) == 1

        state.update(step2)
        step3 = react_agent_node(state)
        assert step3["pending_finish"] is True
        assert react_should_finish_edge({**state, **step3}) == "summarize_node"


def test_react_agent_unknown_tool_records_error_and_continues():
    """Unknown tool names are recorded in the trace and the loop continues."""
    state = _base_state()
    responses = iter([
        '{"action": "call_tool", "tool": "does_not_exist", "args": {}}',
        '{"action": "finish"}',
    ])
    with patch("agents.react_graph.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.react_graph.call_llm", side_effect=lambda *a, **k: next(responses)):
        result = react_agent_node(state)
    assert result["tool_trace"][-1]["ok"] is False
    assert "unknown tool" in result["tool_trace"][-1]["result"]
    assert result.get("pending_finish") is not True


def test_react_agent_unparseable_degrades_to_finish():
    """After MAX_PARSE_FAILURES garbage responses, the node degrades to finish."""
    state = _base_state()
    with patch("agents.react_graph.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.react_graph.call_llm", return_value="I am sorry, I cannot comply."):
        result = react_agent_node(state)
    assert result["pending_finish"] is True
    assert "unparseable decision" in result["error"]


def test_react_agent_llm_error_degrades_to_finish():
    """LLMServiceError in the decision loop degrades to finish, never raises."""
    from services.llm_service import LLMServiceError

    state = _base_state()
    with patch("agents.react_graph.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.react_graph.call_llm", side_effect=LLMServiceError("provider down")):
        result = react_agent_node(state)
    assert result["pending_finish"] is True
    assert "provider down" in result["error"]


def test_react_agent_clarify_sets_candidates():
    state = _base_state()
    with patch("agents.react_graph.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.react_graph.call_llm",
               return_value='{"action": "clarify", "candidates": ["Acme Corp", "Acme Software"]}'):
        result = react_agent_node(state)
    assert result["pending_finish"] is True
    assert result["clarify_candidates"] == ["Acme Corp", "Acme Software"]


# ---- full graph run (end-to-end, mocked) ----

def test_run_react_agent_full_graph_mocked():
    """The compiled graph produces the standard response shape end-to-end."""
    from agents.react_graph import run_react_agent
    from schemas.outputs import LeadScore, OutreachEmail

    decisions = iter([
        '{"action": "call_tool", "tool": "search_company", "args": {"company_name": "TestCo"}}',
        '{"action": "finish"}',
    ])
    mock_search = [CompanySearchResult(name="TestCo", description="EV maker", source_url="https://t.com")]

    # summarize -> score -> outreach responses (fallback JSON path for all three)
    node_llm_responses = iter([
        "TestCo is an EV maker.",
        '{"score": 75, "reasoning": ["EV maker"], "recommended_action": "email"}',
        '{"subject": "Hi TestCo", "body": "Saw you make EVs.", "tone": "friendly"}',
    ])

    with patch("agents.react_graph.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.nodes.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.react_graph.call_llm", side_effect=lambda *a, **k: next(decisions)), \
         patch("agents.react_graph.search_company", return_value=mock_search), \
         patch("agents.nodes.call_llm", side_effect=lambda *a, **k: next(node_llm_responses)):
        result = run_react_agent("TestCo")

    assert result["company_name"] == "TestCo"
    assert result["summary"] == "TestCo is an EV maker."
    assert result["lead_score"]["score"] == 75
    assert result["lead_score"]["recommended_action"] == "email"
    assert result["outreach"]["subject"] == "Hi TestCo"
    assert result["agent_steps"] >= 2
    assert len(result["tool_trace"]) == 1
    assert result["tool_trace"][0]["tool"] == "search_company"
    # Standard keys the API contract depends on
    assert set(result) >= {"company_name", "summary", "lead_score", "outreach",
                           "research_attempts", "error"}
