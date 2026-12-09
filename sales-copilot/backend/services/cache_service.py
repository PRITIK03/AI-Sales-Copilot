"""Context-isolated SQLite research cache.

Keys include the exact normalized company (legal suffixes removed), buyer
profile, requested mode, model and prompt version. Never fuzzy-match distinct
companies or reuse a recommendation made for another buyer profile.
The v2 table leaves existing cache records untouched but does not reuse them.
"""

from __future__ import annotations

import json
import logging
import os
import re
import hashlib
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Optional

logger = logging.getLogger(__name__)

# Override with DB_PATH env var — same database file as db.py
_DB_PATH = Path(os.getenv("DB_PATH", str(Path(__file__).resolve().parent.parent / "research_runs.db")))

_SCHEMA = """
CREATE TABLE IF NOT EXISTS research_cache_v2 (
    company_key   TEXT PRIMARY KEY,
    company_name  TEXT NOT NULL,
    result_json   TEXT NOT NULL,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
)
"""

DEFAULT_MAX_AGE_DAYS = 7


def normalize_company_name(name: str) -> str:
    """Canonical cache key: lowercase, alphanumeric + single spaces."""
    cleaned = re.sub(r"[^a-z0-9]+", " ", (name or "").lower()).strip()
    return re.sub(r"\s+", " ", cleaned)


def _get_connection() -> sqlite3.Connection:
    _DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(_DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def _init_cache_table(conn: sqlite3.Connection) -> None:
    conn.executescript(_SCHEMA)


def _parse_ts(raw: str) -> Optional[datetime]:
    try:
        return datetime.fromisoformat(raw)
    except (ValueError, TypeError):
        return None


def context_key(company_name: str, icp=None, mode: str = "react") -> str:
    from config import OPENROUTER_MODEL
    name = normalize_company_name(company_name)
    # Legal suffixes are equivalent; arbitrary fuzzy/prefix matches are not.
    tokens = name.split()
    while tokens and tokens[-1] in {"inc", "incorporated", "ltd", "limited", "llc", "corp", "corporation"}:
        tokens.pop()
    if hasattr(icp, "model_dump"):
        icp = icp.model_dump(exclude_none=True)
    profile = {k: str(v).strip().lower() for k, v in (icp or {}).items() if str(v or "").strip()}
    payload = {"company": " ".join(tokens), "icp": profile, "mode": mode,
               "model": OPENROUTER_MODEL, "prompt_version": "2026-12-evidence-v1"}
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()


def get_cached_research(
    company_name: str,
    max_age_days: int = DEFAULT_MAX_AGE_DAYS,
    *, icp=None, mode: str = "react",
) -> Optional[Dict[str, Any]]:
    """Return a cached research result for this company, or None.

    Uses an indexed, context-specific key; no fuzzy company matching.
    Entries older than max_age_days are ignored. Never raises.
    """
    if not normalize_company_name(company_name):
        return None
    key = context_key(company_name, icp, mode)
    try:
        conn = _get_connection()
        _init_cache_table(conn)
        rows = conn.execute(
            "SELECT company_key, company_name, result_json, updated_at FROM research_cache_v2 WHERE company_key = ?",
            (key,),
        ).fetchall()
        conn.close()
    except Exception:
        logger.exception("research cache lookup failed")
        return None

    now = datetime.now(timezone.utc)
    match_key = None
    for row in rows:
        if key == row["company_key"]:
            match_key = row["company_key"]
            break
    if match_key is None:
        return None

    for row in rows:
        if row["company_key"] != match_key:
            continue
        updated = _parse_ts(row["updated_at"])
        if updated is None or now - updated > timedelta(days=max_age_days):
            return None
        try:
            result = json.loads(row["result_json"])
        except (json.JSONDecodeError, TypeError):
            return None
        result["cache_hit"] = True
        result["cache_matched_name"] = row["company_name"]
        return result
    return None


def store_research(result: Dict[str, Any], *, icp=None, mode: str = "react") -> bool:
    """Upsert a successful research result into the cache. Never raises.

    Only results with a summary are stored — failures and partial runs
    must not poison the cache.
    """
    name = (result.get("company_name") or "").strip()
    key = context_key(name, icp, mode)
    if not normalize_company_name(name) or not result.get("summary") or result.get("error") or result.get("clarify_candidates"):
        return False
    now = datetime.now(timezone.utc).isoformat()
    try:
        conn = _get_connection()
        _init_cache_table(conn)
        conn.execute(
            """
            INSERT INTO research_cache_v2 (company_key, company_name, result_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(company_key) DO UPDATE SET
                company_name = excluded.company_name,
                result_json = excluded.result_json,
                updated_at = excluded.updated_at
            """,
            (key, name, json.dumps(result, default=str), now, now),
        )
        conn.commit()
        conn.close()
        return True
    except Exception:
        logger.exception("research cache store failed")
        return False


def clear_cache() -> int:
    """Delete all cache entries. Returns the number removed. Never raises."""
    try:
        conn = _get_connection()
        _init_cache_table(conn)
        cursor = conn.execute("DELETE FROM research_cache_v2")
        conn.commit()
        conn.close()
        return cursor.rowcount if cursor.rowcount and cursor.rowcount > 0 else 0
    except Exception:
        logger.exception("research cache clear failed")
        return 0
