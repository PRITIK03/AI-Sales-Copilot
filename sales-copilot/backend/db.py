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

_DB_PATH = Path(__file__).resolve().parent / "research_runs.db"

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


def _get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(_DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def init_db() -> None:
    """Create the research_runs table if it doesn't exist yet."""
    try:
        conn = _get_connection()
        conn.executescript(_SCHEMA)
        conn.commit()
        conn.close()
    except sqlite3.Error as e:
        logger.exception("Failed to initialize database")
        raise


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
                created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                state.get("company_name", ""),
                state.get("summary"),
                json.dumps(state.get("lead_score")) if state.get("lead_score") else None,
                json.dumps(state.get("outreach")) if state.get("outreach") else None,
                int(state.get("research_attempts") or 0),
                state.get("error"),
                datetime.now(timezone.utc).isoformat(),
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
                   outreach_json, research_attempts, error, created_at
            FROM research_runs
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        conn.close()

        results: List[Dict[str, Any]] = []
        for row in rows:
            lead_score = None
            outreach = None
            if row["lead_score_json"]:
                try:
                    lead_score = json.loads(row["lead_score_json"])
                except (json.JSONDecodeError, TypeError):
                    lead_score = None
            if row["outreach_json"]:
                try:
                    outreach = json.loads(row["outreach_json"])
                except (json.JSONDecodeError, TypeError):
                    outreach = None
            results.append({
                "id": row["id"],
                "company_name": row["company_name"],
                "summary": row["summary"],
                "lead_score": lead_score,
                "outreach": outreach,
                "research_attempts": row["research_attempts"],
                "error": row["error"],
                "created_at": row["created_at"],
            })
        return results
    except Exception as e:
        logger.exception("get_recent_runs failed")
        return []


# Initialize on import
init_db()
