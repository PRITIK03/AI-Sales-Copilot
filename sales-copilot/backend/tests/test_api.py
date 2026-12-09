"""HTTP-level tests for the FastAPI endpoints (TestClient, all mocks offline).

Covers:
  - POST /research              (manual pipeline, regression)
  - POST /research/agent        (both modes, response contract)
  - POST /research/agent/stream (SSE event sequence + final payload)

Run: pytest tests/test_api.py -v
"""

import json
import sys
from contextlib import ExitStack
from pathlib import Path
from unittest.mock import patch, MagicMock

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from fastapi.testclient import TestClient

import main

client = TestClient(main.app)


def _mock_tools():
    """Common tool mocks: 1 search result, 1 news item, 1 scrape."""
    from schemas.company import CompanySearchResult, NewsItem, ScrapedContent

    search = [CompanySearchResult(name="TestCo", description="EV maker", source_url="https://t.com")]
    news = [NewsItem(headline="New plant", date="2024-01-01", summary="s", source_url="https://n.com")]
    scrape = ScrapedContent(url="https://t.com", text="TestCo makes EVs", success=True, error=None)
    return search, news, scrape


NODE_LLM_RESPONSES = [
    "TestCo is an EV maker.",                                                       # summarize
    '{"score": 75, "reasoning": ["EV maker"], "recommended_action": "email"}',      # score
    '{"subject": "Hi TestCo", "body": "Saw your EV news.", "tone": "friendly"}',    # outreach
]


def _disable_cache():
    """API tests must never read or write the real research cache."""
    stack = ExitStack()
    stack.enter_context(patch("main.get_cached_research", return_value=None))
    stack.enter_context(patch("main.store_research"))
    return stack


# ---- POST /research (manual pipeline) ----

def test_research_quick_mode():
    search, news, scrape = _mock_tools()
    with patch.object(main, "search_company", return_value=search), \
         patch.object(main, "get_company_news", return_value=news), \
         patch.object(main, "scrape_many", return_value=[scrape]), \
         patch.object(main, "call_llm", return_value="Summary text."):
        resp = client.post("/research", json={"company_name": "TestCo"})

    assert resp.status_code == 200
    assert resp.json() == {"summary": "Summary text."}


def test_research_quick_mode_empty_name_400():
    resp = client.post("/research", json={"company_name": "   "})
    assert resp.status_code == 400


# ---- POST /research/agent ----

def test_research_agent_pipeline_mode_contract():
    search, news, scrape = _mock_tools()
    with patch("agents.graph.run_agent") as mock_run, \
         _disable_cache():
        mock_run.return_value = {
            "company_name": "TestCo",
            "summary": "S",
            "lead_score": {"score": 80, "reasoning": ["r"], "recommended_action": "call"},
            "outreach": {"subject": "s", "body": "b", "tone": "t"},
            "research_attempts": 1,
            "error": None,
            "agent_steps": 0,
            "tool_trace": [],
            "clarify_candidates": None,
        }
        resp = client.post("/research/agent?mode=pipeline", json={"company_name": "TestCo"})

    assert resp.status_code == 200
    data = resp.json()
    assert data["company_name"] == "TestCo"
    assert data["lead_score"]["score"] == 80
    assert data["outreach"]["subject"] == "s"
    assert data["mode"] == "pipeline"
    mock_run.assert_called_once_with("TestCo", icp=None)


def test_research_agent_react_mode_contract():
    search, news, scrape = _mock_tools()
    decisions = [
        '{"action": "call_tool", "tool": "search_company", "args": {"company_name": "TestCo"}}',
        '{"action": "finish"}',
    ]
    with patch("agents.react_graph.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.nodes.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.react_graph.call_llm", side_effect=decisions), \
         patch("agents.react_graph.search_company", return_value=search), \
         patch("agents.nodes.call_llm", side_effect=list(NODE_LLM_RESPONSES)), \
         patch("main.save_research_run"), \
         _disable_cache():
        resp = client.post("/research/agent?mode=react", json={"company_name": "TestCo"})

    assert resp.status_code == 200
    data = resp.json()
    assert data["company_name"] == "TestCo"
    assert data["mode"] == "react"
    assert data["summary"] == "TestCo is an EV maker."
    assert data["lead_score"]["score"] == 75
    assert data["outreach"]["subject"] == "Hi TestCo"
    assert data["agent_steps"] >= 2
    assert data["tool_trace"][0]["tool"] == "search_company"


# ---- POST /research/agent/stream (SSE) ----

def _parse_sse_events(body: str):
    events = []
    for line in body.splitlines():
        if line.startswith("data: "):
            events.append(json.loads(line[len("data: "):]))
    return events


def test_stream_react_mode_event_sequence():
    search, news, scrape = _mock_tools()
    decisions = [
        '{"action": "call_tool", "tool": "search_company", "args": {"company_name": "TestCo"}}',
        '{"action": "finish"}',
    ]
    with patch("agents.react_graph.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.nodes.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.react_graph.call_llm", side_effect=decisions), \
         patch("agents.react_graph.search_company", return_value=search), \
         patch("agents.nodes.call_llm", side_effect=list(NODE_LLM_RESPONSES)), \
         patch("main.save_research_run"), \
         _disable_cache():
        resp = client.post("/research/agent/stream?mode=react", json={"company_name": "TestCo"})

    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/event-stream")

    events = _parse_sse_events(resp.text)
    stages = [e["stage"] for e in events]

    assert stages[0] == "start"
    assert stages[-1] == "final"
    assert "react_agent_node" in stages
    assert "summarize_node" in stages
    assert "score_node" in stages
    assert "outreach_node" in stages

    # Tool event surfaced on the react node step that executed the tool
    tool_events = [e for e in events if e.get("tool")]
    assert len(tool_events) == 1
    assert tool_events[0]["tool"] == "search_company"
    assert tool_events[0]["tool_ok"] is True

    # Final payload matches the standard /research/agent contract
    final = events[-1]["result"]
    assert final["company_name"] == "TestCo"
    assert final["summary"] == "TestCo is an EV maker."
    assert final["lead_score"]["score"] == 75
    assert final["outreach"]["subject"] == "Hi TestCo"


def test_stream_error_is_emitted_not_raised():
    """A graph crash mid-stream must surface as an SSE error event."""
    search, news, scrape = _mock_tools()
    with patch("agents.react_graph.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("agents.react_graph.call_llm", side_effect=RuntimeError("boom")), \
         patch("main.save_research_run"), \
         _disable_cache():
        resp = client.post("/research/agent/stream?mode=react", json={"company_name": "TestCo"})

    assert resp.status_code == 200
    events = _parse_sse_events(resp.text)
    assert events[-1]["stage"] == "error"
    assert "boom" in events[-1]["error"]


# ---- GET /research/history (regression) ----

def test_history_endpoint_returns_list():
    with patch("main.get_recent_runs", return_value=[]):
        resp = client.get("/research/history")
    assert resp.status_code == 200
    assert resp.json() == []
