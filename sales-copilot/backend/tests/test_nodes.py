"""Tests for LangGraph node logic, specifically routing decisions.

These test should_continue_edge and research_attempts cap logic directly
with constructed state dicts — no LLM or network calls needed.

Run: pytest tests/test_nodes.py -v
"""

import sys
from pathlib import Path
from unittest.mock import patch, MagicMock

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))


from agents.nodes import should_continue_edge, research_node, MAX_RESEARCH_ATTEMPTS
from agents.state import AgentState


def _make_state(
    company_name="TestCo",
    search_count=0,
    news_count=0,
    attempts=0,
    scraped_content=None,
    error=None,
):
    return {
        "company_name": company_name,
        "search_results": [
            {"name": f"Result {i}", "description": "desc", "source_url": f"http://x.com/{i}"}
            for i in range(search_count)
        ],
        "news_results": [
            {"headline": f"News {i}", "date": "2024-01-01", "summary": "s", "source_url": f"http://n.com/{i}"}
            for i in range(news_count)
        ],
        "scraped_content": scraped_content,
        "summary": None,
        "lead_score": None,
        "outreach": None,
        "needs_more_info": False,
        "research_attempts": attempts,
        "error": error,
    }


# ---- should_continue_edge tests ----

def test_edge_terminates_at_max_attempts():
    """Even with thin data, should_continue_edge routes to summarize when capped."""
    state = _make_state(search_count=0, news_count=0, attempts=MAX_RESEARCH_ATTEMPTS)
    result = should_continue_edge(state)
    assert result == "summarize_node"


def test_edge_terminates_at_max_attempts_rich_data():
    """Even with rich data, should_continue_edge routes to summarize when capped."""
    state = _make_state(search_count=10, news_count=5, attempts=MAX_RESEARCH_ATTEMPTS)
    result = should_continue_edge(state)
    assert result == "summarize_node"


def test_edge_terminates_at_attempts_above_max():
    """Attempts above max should also route to summarize."""
    state = _make_state(search_count=0, news_count=0, attempts=MAX_RESEARCH_ATTEMPTS + 5)
    result = should_continue_edge(state)
    assert result == "summarize_node"


def test_edge_rich_data_skips_scrape():
    """Rich search + news should skip scrape and go straight to summarize."""
    state = _make_state(search_count=5, news_count=3, attempts=1)
    result = should_continue_edge(state)
    assert result == "summarize_node"


def test_edge_rich_search_no_news_skips_scrape():
    """5 search results but no news should still skip scrape (per tuned logic)."""
    state = _make_state(search_count=5, news_count=0, attempts=1)
    result = should_continue_edge(state)
    assert result == "summarize_node"


def test_edge_zero_search_triggers_scrape():
    """Zero search results should trigger scrape even with news."""
    state = _make_state(search_count=0, news_count=2, attempts=1)
    result = should_continue_edge(state)
    assert result == "scrape_node"


def test_edge_thin_search_no_news_triggers_scrape():
    """<2 search results AND no news should trigger scrape."""
    state = _make_state(search_count=1, news_count=0, attempts=1)
    result = should_continue_edge(state)
    assert result == "scrape_node"


def test_edge_thin_search_with_news_skips_scrape():
    """1 search result with 1+ news should skip scrape (both fronts have data)."""
    state = _make_state(search_count=1, news_count=1, attempts=1)
    result = should_continue_edge(state)
    assert result == "summarize_node"


def test_edge_one_search_no_news_triggers_scrape():
    """1 search result and 0 news triggers scrape."""
    state = _make_state(search_count=1, news_count=0, attempts=1)
    result = should_continue_edge(state)
    assert result == "scrape_node"


def test_end_init_sets_defaults():
    """_init should set all expected defaults on an empty state dict."""
    from agents.nodes import _init
    state: AgentState = {}
    _init(state)
    assert state["search_results"] == []
    assert state["news_results"] == []
    assert state["scraped_content"] is None
    assert state["summary"] is None
    assert state["lead_score"] is None
    assert state["outreach"] is None
    assert state["needs_more_info"] is False
    assert state["research_attempts"] == 0
    assert state["error"] is None


# ---- research_node tests ----

def test_research_node_empty_name_returns_error():
    """research_node should return error state when company_name is empty."""
    state = _make_state(company_name="")
    result = research_node(state)
    assert result["error"] is not None
    assert "missing" in result["error"].lower()
    assert result["research_attempts"] == 1  # incremented even on error


def test_research_node_increments_attempts():
    """research_node should always increment research_attempts."""
    state = _make_state(company_name="TestCo", attempts=0)

    mock_search = [{"name": "TestCo", "description": "test", "source_url": "http://test.com"}]
    mock_news = [{"headline": "News", "date": "2024-01-01", "summary": "s", "source_url": "http://n.com"}]

    with patch("agents.nodes.search_company", return_value=[]), \
         patch("agents.nodes.get_company_news", return_value=[]):
        result = research_node(state)

    assert result["research_attempts"] == 1
    assert result["search_results"] == []
    assert result["news_results"] == []


def test_research_node_persists_attempts_on_exception():
    """research_attempts must be in the return dict even when an exception occurs."""
    state = _make_state(company_name="TestCo", attempts=1)

    with patch("agents.nodes.search_company", side_effect=RuntimeError("API down")):
        result = research_node(state)

    assert result["research_attempts"] == 2
    assert result["error"] is not None
    assert "RuntimeError" in result["error"]


def test_research_node_returns_search_and_news():
    """research_node should return model_dump() dicts for search and news."""
    from schemas.company import CompanySearchResult, NewsItem

    state = _make_state(company_name="Tesla", attempts=0)

    mock_search = [CompanySearchResult(name="Tesla", description="EV maker", source_url="https://tesla.com")]
    mock_news = [NewsItem(headline="New Gigafactory", date="2024-01-01", summary="big news", source_url="https://news.com")]

    with patch("agents.nodes.search_company", return_value=mock_search), \
         patch("agents.nodes.get_company_news", return_value=mock_news):
        result = research_node(state)

    assert result["research_attempts"] == 1
    assert len(result["search_results"]) == 1
    assert result["search_results"][0]["name"] == "Tesla"
    assert len(result["news_results"]) == 1
    assert result["news_results"][0]["headline"] == "New Gigafactory"
