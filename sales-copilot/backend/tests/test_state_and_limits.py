from agents.state import create_initial_state
from services.rate_limit import RateLimiter


def test_research_runs_do_not_share_mutable_state():
    first = create_initial_state("  First  ")
    second = create_initial_state("Second")
    for key in ("search_results", "news_results", "tool_trace", "classified_signals"):
        first[key].append({"result": "private to this run"})
        assert second[key] == []
    assert first["company_name"] == "First"


def test_retry_after_rounds_up_and_window_expires_at_boundary(monkeypatch):
    now = [100.0]
    monkeypatch.setattr("services.rate_limit.time.monotonic", lambda: now[0])
    limiter = RateLimiter(1, 60)
    assert limiter.check()
    now[0] = 158.6
    assert limiter.retry_after_seconds() == 2
    assert not limiter.check()
    now[0] = 160.0
    assert limiter.retry_after_seconds() == 0
    assert limiter.check()
