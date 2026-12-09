"""Tests for background jobs, bulk research, and CSV export.

All offline: LLMs, tools, and cache are mocked; jobs go through the real
SQLite-backed job service using the app's own DB helpers.

Run: pytest tests/test_jobs.py -v
"""

import csv
import io
import json
import sys
from pathlib import Path
from unittest.mock import patch

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from fastapi.testclient import TestClient

import main
from db import create_job, get_job, update_job

client = TestClient(main.app)


def _job_result(name="TestCo"):
    return {
        "company_name": name,
        "summary": f"{name} is an EV maker.",
        "lead_score": {"score": 70, "reasoning": ["EV maker"], "recommended_action": "email"},
        "outreach": {"subject": "s", "body": "b", "tone": "t"},
        "research_attempts": 1,
        "error": None,
        "agent_steps": 2,
        "tool_trace": [],
        "clarify_candidates": None,
        "signals": [],
        "mode": "react",
        "cache_hit": False,
    }


def _execute_stub(name, icp=None, refresh=False, mode="react"):
    return _job_result(name)


# ---- job service unit tests ----

def test_job_lifecycle():
    job_id = create_job("TestCo")
    assert job_id
    job = get_job(job_id)
    assert job["status"] == "pending"

    update_job(job_id, status="running")
    assert get_job(job_id)["status"] == "running"

    update_job(job_id, status="done", result={"summary": "s"})
    job = get_job(job_id)
    assert job["status"] == "done"
    assert job["result"] == {"summary": "s"}

    update_job(job_id, status="error", error="boom")
    job = get_job(job_id)
    assert job["status"] == "error"
    assert job["error"] == "boom"


def test_get_job_unknown_returns_none():
    assert get_job("nonexistent") is None


# ---- POST /research/agent/async ----

def test_async_research_job_completes():
    with patch.object(main, "_execute_agent_research", side_effect=_execute_stub), \
         patch("main.get_cached_research", return_value=None), \
         patch("main.store_research"):
        resp = client.post("/research/agent/async", json={"company_name": "TestCo"})

    assert resp.status_code == 200
    job_id = resp.json()["job_id"]
    job = get_job(job_id)
    # BackgroundTasks run synchronously under TestClient
    assert job["status"] == "done"
    assert job["result"]["summary"] == "TestCo is an EV maker."

    # polling endpoint returns the same job
    resp = client.get(f"/jobs/{job_id}")
    assert resp.status_code == 200
    assert resp.json()["company_name"] == "TestCo"


def test_async_research_job_error_recorded():
    def boom(name, icp=None, refresh=False, mode="react"):
        raise RuntimeError("graph exploded")

    with patch.object(main, "_execute_agent_research", side_effect=boom), \
         patch("main.get_cached_research", return_value=None), \
         patch("main.store_research"):
        resp = client.post("/research/agent/async", json={"company_name": "TestCo"})

    job_id = resp.json()["job_id"]
    job = get_job(job_id)
    assert job["status"] == "error"
    assert job["error"] == "Research failed. Please retry."


def test_get_unknown_job_404():
    resp = client.get("/jobs/does-not-exist")
    assert resp.status_code == 404


# ---- POST /research/bulk ----

def test_bulk_queues_deduplicates_and_completes():
    results = []

    def stub(name, icp=None, refresh=False, mode="react"):
        results.append(name)
        return _job_result(name)

    with patch.object(main, "_execute_agent_research", side_effect=stub), \
         patch("main.get_cached_research", return_value=None), \
         patch("main.store_research"):
        resp = client.post(
            "/research/bulk",
            json={"companies": ["Alpha", "Beta", "Alpha", "  ", "alpha"]},
        )

    assert resp.status_code == 200
    data = resp.json()
    # Alpha (dup), alpha (case-dup), and blank removed -> 2 unique
    assert data["queued"] == 2
    assert {j["company_name"] for j in data["jobs"]} == {"Alpha", "Beta"}

    for entry in data["jobs"]:
        job = get_job(entry["job_id"])
        assert job["status"] == "done"
    assert sorted(results) == ["Alpha", "Beta"]


def test_bulk_rejects_empty_list():
    resp = client.post("/research/bulk", json={"companies": []})
    assert resp.status_code == 422  # min_length=1


def test_bulk_rejects_more_than_50():
    resp = client.post("/research/bulk", json={"companies": [f"Co{i}" for i in range(51)]})
    assert resp.status_code == 422  # max_length=50


# ---- GET /research/export.csv ----

def test_export_csv_shape():
    from db import save_research_run

    save_research_run(_job_result("ExportCo"))
    resp = client.get("/research/export.csv")

    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/csv")

    rows = list(csv.DictReader(io.StringIO(resp.text)))
    assert rows[0]["company_name"] == "ExportCo"
    assert rows[0]["score"] == "70"
    assert rows[0]["recommended_action"] == "email"
    assert "summary" not in rows[0]  # summarized header contract
