"""Shared test fixtures."""

import sys
import os
import tempfile
from pathlib import Path

# Test imports must never load credentials or mutate the developer's database.
_test_db = tempfile.TemporaryDirectory(prefix="sales-copilot-tests-")
os.environ["DB_PATH"] = str(Path(_test_db.name) / "session.db")
for _key in ("OPENROUTER_API_KEY", "TAVILY_API_KEY", "NEWSAPI_KEY"):
    os.environ[_key] = "test-key"
os.environ["LANGCHAIN_TRACING_V2"] = "false"
os.environ["LANGSMITH_TRACING"] = "false"
os.environ["APP_ENV"] = "test"
os.environ["APP_API_KEY"] = ""

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

import pytest
from unittest.mock import patch

from services.rate_limit import RateLimiter


@pytest.fixture(autouse=True)
def isolated_database(tmp_path, monkeypatch):
    import db
    import services.cache_service as cache
    path = tmp_path / "test.db"
    monkeypatch.setattr(db, "_DB_PATH", path)
    monkeypatch.setattr(cache, "_DB_PATH", path)
    db.init_db()
    yield


@pytest.fixture(autouse=True)
def disable_global_rate_limiter():
    """Tests hit research endpoints many times; disable the app-wide
    in-process limiter so suites stay independent of request counts.
    (The 429 behavior is tested explicitly in test_security.py by
    patching main.research_limiter with a mock.)"""
    with patch("main.research_limiter", RateLimiter(max_requests=0, window_seconds=60)):
        yield
