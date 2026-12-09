"""SQLite persistence for research runs.

Uses Python's built-in sqlite3 module — no ORM needed at this scale.
The database file is created at backend/research_runs.db on first import.
"""

import json
import logging
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from agents.state import AgentState

logger = logging.getLogger(__name__)

# Override with DB_PATH env var (docker-compose mounts /app/data for persistence)
_DB_PATH = Path(os.getenv("DB_PATH", str(Path(__file__).resolve().parent / "research_runs.db")))

_SCHEMA = """
CREATE TABLE IF NOT EXISTS research_runs (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    company_name    TEXT NOT NULL,
    summary         TEXT,
    lead_score_json TEXT,
    outreach_json   TEXT,
    research_attempts INTEGER,
    error           TEXT,
    created_at      TEXT NOT NULL
)
"""

# Columns added after the initial schema. Applied via ALTER TABLE for
# databases created with older versions (CREATE IF NOT EXISTS won't do it).
_MIGRATION_COLUMNS = [
    ("research_runs", "signals_json", "TEXT"),
    ("research_runs", "mode", "TEXT"),
    ("research_runs", "icp_json", "TEXT"),
    ("research_runs", "evidence_json", "TEXT"),
    ("research_runs", "quality_json", "TEXT"),
    ("research_runs", "trace_json", "TEXT"),
    ("research_runs", "duration_ms", "INTEGER"),
]


def _apply_migrations(conn: sqlite3.Connection) -> None:
    for table, column, col_type in _MIGRATION_COLUMNS:
        existing = {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}
        if column not in existing:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_type}")


def _get_connection() -> sqlite3.Connection:
    _DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(_DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def init_db() -> None:
    """Create tables if needed, then apply column migrations."""
    try:
        conn = _get_connection()
        conn.executescript(_SCHEMA)
        conn.executescript(_JOBS_SCHEMA)
        conn.executescript(_FEEDBACK_SCHEMA)
        conn.executescript(_SENT_EMAILS_SCHEMA)
        _apply_migrations(conn)
        conn.commit()
        conn.close()
    except sqlite3.Error as e:
        logger.exception("Failed to initialize database")
        raise


_JOBS_SCHEMA = """
CREATE TABLE IF NOT EXISTS research_jobs (
    id            TEXT PRIMARY KEY,
    company_name  TEXT NOT NULL,
    status        TEXT NOT NULL,
    result_json   TEXT,
    error         TEXT,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
)
"""

_FEEDBACK_SCHEMA = """
CREATE TABLE IF NOT EXISTS outreach_feedback (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id      INTEGER,
    company_name TEXT,
    rating      TEXT NOT NULL,
    comment     TEXT,
    created_at  TEXT NOT NULL
)
"""

_SENT_EMAILS_SCHEMA = """
CREATE TABLE IF NOT EXISTS sent_emails (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id       INTEGER,
    company_name TEXT,
    to_address   TEXT NOT NULL,
    subject      TEXT,
    body         TEXT,
    provider     TEXT,
    status       TEXT NOT NULL,
    error        TEXT,
    created_at   TEXT NOT NULL
)
"""


def add_feedback(rating: str, run_id: Optional[int] = None,
                 company_name: Optional[str] = None,
                 comment: Optional[str] = None) -> int:
    """Record draft feedback ('up' | 'down'). Returns row id (-1 on failure)."""
    now = datetime.now(timezone.utc).isoformat()
    try:
        conn = _get_connection()
        cursor = conn.execute(
            "INSERT INTO outreach_feedback (run_id, company_name, rating, comment, created_at) "
            "VALUES (?, ?, ?, ?, ?)",
            (run_id, company_name, rating, comment, now),
        )
        conn.commit()
        row_id = cursor.lastrowid
        conn.close()
        return row_id
    except Exception:
        logger.exception("add_feedback failed")
        return -1


def get_feedback(limit: int = 50) -> List[Dict[str, Any]]:
    """Return recent feedback entries plus up/down totals. Never raises."""
    try:
        conn = _get_connection()
        rows = conn.execute(
            "SELECT id, run_id, company_name, rating, comment, created_at "
            "FROM outreach_feedback ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        totals = {
            row["rating"]: row["count"]
            for row in conn.execute(
                "SELECT rating, COUNT(*) as count FROM outreach_feedback GROUP BY rating"
            ).fetchall()
        }
        conn.close()
        return {"entries": [dict(r) for r in rows], "totals": totals}
    except Exception:
        logger.exception("get_feedback failed")
        return {"entries": [], "totals": {}}


def record_sent_email(to_address: str, subject: Optional[str], body: Optional[str],
                      company_name: Optional[str] = None, run_id: Optional[int] = None,
                      provider: Optional[str] = None, status: str = "sent",
                      error: Optional[str] = None) -> int:
    """Log an outreach email attempt. Returns row id (-1 on failure)."""
    now = datetime.now(timezone.utc).isoformat()
    try:
        conn = _get_connection()
        cursor = conn.execute(
            "INSERT INTO sent_emails (run_id, company_name, to_address, subject, body, "
            "provider, status, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (run_id, company_name, to_address, subject, body, provider, status, error, now),
        )
        conn.commit()
        row_id = cursor.lastrowid
        conn.close()
        return row_id
    except Exception:
        logger.exception("record_sent_email failed")
        return -1


def create_job(company_name: str) -> str:
    """Create a pending background job. Returns the job id ('' on failure)."""
    import uuid

    job_id = uuid.uuid4().hex[:12]
    now = datetime.now(timezone.utc).isoformat()
    try:
        conn = _get_connection()
        conn.execute(
            "INSERT INTO research_jobs (id, company_name, status, created_at, updated_at) "
            "VALUES (?, ?, 'pending', ?, ?)",
            (job_id, company_name, now, now),
        )
        conn.commit()
        conn.close()
        return job_id
    except Exception:
        logger.exception("create_job failed")
        return ""


def update_job(job_id: str, status: str, result: Optional[Dict[str, Any]] = None,
               error: Optional[str] = None) -> None:
    """Update a job's status/result. Never raises."""
    now = datetime.now(timezone.utc).isoformat()
    try:
        conn = _get_connection()
        conn.execute(
            "UPDATE research_jobs SET status = ?, result_json = ?, error = ?, updated_at = ? "
            "WHERE id = ?",
            (status, json.dumps(result, default=str) if result else None, error, now, job_id),
        )
        conn.commit()
        conn.close()
    except Exception:
        logger.exception("update_job failed for %s", job_id)


def get_job(job_id: str) -> Optional[Dict[str, Any]]:
    """Return one job (with parsed result) or None. Never raises."""
    try:
        conn = _get_connection()
        row = conn.execute(
            "SELECT id, company_name, status, result_json, error, created_at, updated_at "
            "FROM research_jobs WHERE id = ?",
            (job_id,),
        ).fetchone()
        conn.close()
        if row is None:
            return None

        def _loads(raw):
            if not raw:
                return None
            try:
                return json.loads(raw)
            except (json.JSONDecodeError, TypeError):
                return None

        return {
            "id": row["id"],
            "company_name": row["company_name"],
            "status": row["status"],
            "result": _loads(row["result_json"]),
            "error": row["error"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }
    except Exception:
        logger.exception("get_job failed for %s", job_id)
        return None


def list_jobs(limit: int = 20) -> List[Dict[str, Any]]:
    """Return the most recent jobs (without full results). Never raises."""
    try:
        conn = _get_connection()
        rows = conn.execute(
            "SELECT id, company_name, status, error, created_at, updated_at "
            "FROM research_jobs ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        conn.close()
        return [dict(row) for row in rows]
    except Exception:
        logger.exception("list_jobs failed")
        return []


def save_research_run(state: AgentState) -> int:
    """Persist a research run to SQLite.

    Returns the row id of the inserted record, or -1 on failure.
    Failures are logged but never raised — persistence must not block
    the user-facing response.
    """
    try:
        conn = _get_connection()
        cursor = conn.execute(
            """
            INSERT INTO research_runs (
                company_name,
                summary,
                lead_score_json,
                outreach_json,
                research_attempts,
                error,
                created_at,
                signals_json,
                mode,
                icp_json, evidence_json, quality_json, trace_json, duration_ms
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                state.get("company_name", ""),
                state.get("summary"),
                json.dumps(state.get("lead_score")) if state.get("lead_score") else None,
                json.dumps(state.get("outreach")) if state.get("outreach") else None,
                int(state.get("research_attempts") or 0),
                state.get("error"),
                datetime.now(timezone.utc).isoformat(),
                json.dumps(state.get("signals")) if state.get("signals") else None,
                state.get("mode"),
                json.dumps(state.get("icp")) if state.get("icp") else None,
                json.dumps(state.get("sources", [])),
                json.dumps(state.get("quality", {})),
                json.dumps(state.get("tool_trace", [])),
                state.get("duration_ms"),
            ),
        )
        conn.commit()
        row_id = cursor.lastrowid
        conn.close()
        return row_id
    except Exception as e:
        logger.exception("save_research_run failed")
        return -1


def get_recent_runs(limit: int = 20) -> List[Dict[str, Any]]:
    """Return the most recent research runs as a list of dicts."""
    try:
        conn = _get_connection()
        rows = conn.execute(
            """
            SELECT id, company_name, summary, lead_score_json,
                   outreach_json, research_attempts, error, created_at,
                   signals_json, mode, icp_json, evidence_json, quality_json,
                   trace_json, duration_ms
            FROM research_runs
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        conn.close()

        results: List[Dict[str, Any]] = []

        def _loads(raw):
            if not raw:
                return None
            try:
                return json.loads(raw)
            except (json.JSONDecodeError, TypeError):
                return None

        for row in rows:
            results.append({
                "id": row["id"],
                "company_name": row["company_name"],
                "summary": row["summary"],
                "lead_score": _loads(row["lead_score_json"]),
                "outreach": _loads(row["outreach_json"]),
                "research_attempts": row["research_attempts"],
                "error": row["error"],
                "created_at": row["created_at"],
                "signals": _loads(row["signals_json"]) if "signals_json" in row.keys() else None,
                "mode": row["mode"] if "mode" in row.keys() else None,
                "icp": _loads(row["icp_json"]) if "icp_json" in row.keys() else None,
                "sources": _loads(row["evidence_json"]) or [],
                "quality": _loads(row["quality_json"]) or {},
                "tool_trace": _loads(row["trace_json"]) or [],
                "duration_ms": row["duration_ms"],
                "source_mode": "live",
            })
        return results
    except Exception as e:
        logger.exception("get_recent_runs failed")
        return []


# Initialize on import
init_db()
