"""Tests for the research cache service.

Uses a temporary SQLite DB (path patched) — no shared state, fully offline.

Run: pytest tests/test_cache_service.py -v
"""

import sys
import time
from pathlib import Path
from unittest.mock import patch

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

import services.cache_service as cache_service
from services.cache_service import (
    clear_cache,
    get_cached_research,
    normalize_company_name,
    store_research,
)


def _result(name="Tesla", summary="Tesla makes EVs."):
    return {
        "company_name": name,
        "summary": summary,
        "lead_score": {"score": 80, "reasoning": ["EV leader"], "recommended_action": "call"},
        "outreach": {"subject": "s", "body": "b", "tone": "t"},
        "research_attempts": 1,
        "error": None,
        "agent_steps": 2,
        "tool_trace": [],
        "clarify_candidates": None,
        "signals": [],
        "mode": "react",
    }


def setup_function():
    # Isolate every test with a fresh temp DB file
    import tempfile, os
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    Path(path).unlink()  # let sqlite create it
    patcher = patch.object(cache_service, "_DB_PATH", Path(path))
    patcher.start()
    globals()["_db_patcher"] = patcher
    globals()["_db_path"] = path


def teardown_function():
    globals()["_db_patcher"].stop()
    Path(globals()["_db_path"]).unlink(missing_ok=True)
    for suffix in ("-wal", "-shm"):
        Path(globals()["_db_path"] + suffix).unlink(missing_ok=True)


# ---- normalization ----

def test_normalize_company_name():
    assert normalize_company_name("  Tesla   Inc. ") == "tesla inc"
    assert normalize_company_name("ACME-Corp (LLC)") == "acme corp llc"
    assert normalize_company_name("") == ""


# ---- store + lookup ----

def test_store_and_lookup_exact():
    assert store_research(_result()) is True
    cached = get_cached_research("Tesla")
    assert cached is not None
    assert cached["company_name"] == "Tesla"
    assert cached["cache_hit"] is True
    assert cached["cache_matched_name"] == "Tesla"


def test_lookup_fuzzy_match():
    store_research(_result(name="Tesla"))
    cached = get_cached_research("Tesla Inc.")
    assert cached is not None
    assert cached["cache_matched_name"] == "Tesla"


def test_lookup_miss_unknown_company():
    store_research(_result(name="Tesla"))
    assert get_cached_research("Notion") is None


def test_lookup_respects_max_age():
    store_research(_result())
    assert get_cached_research("Tesla", max_age_days=7) is not None
    assert get_cached_research("Tesla", max_age_days=0) is None


def test_store_rejects_results_without_summary():
    bad = _result()
    bad["summary"] = None
    assert store_research(bad) is False
    assert get_cached_research("Tesla") is None


def test_store_upserts_latest_result():
    store_research(_result(summary="old summary"))
    store_research(_result(summary="new summary"))
    cached = get_cached_research("Tesla")
    assert cached["summary"] == "new summary"


def test_lookup_empty_name():
    assert get_cached_research("   ") is None


def test_clear_cache():
    store_research(_result())
    assert clear_cache() >= 1
    assert get_cached_research("Tesla") is None


def test_cache_survives_connection_errors_gracefully():
    """A locked/corrupt DB must never crash the research pipeline."""
    with patch.object(cache_service, "_get_connection", side_effect=Exception("disk error")):
        assert store_research(_result()) is False
        assert get_cached_research("Tesla") is None
