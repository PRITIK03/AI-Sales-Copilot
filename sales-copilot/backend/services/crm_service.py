"""HubSpot CRM integration (optional via env).

When HUBSPOT_TOKEN is set, research results can be pushed as a HubSpot
Company record (created or found by name) with a research-summary note
attached. Without the token the API returns a clean 503 — the rest of
the app works unchanged.

Env:
  HUBSPOT_TOKEN   private app token with crm.objects.companies.write
                  and crm.objects.companies.read scopes
"""

from __future__ import annotations

import logging
import os
from typing import Any, Dict, Optional

import requests

logger = logging.getLogger(__name__)

BASE = "https://api.hubapi.com"


class CRMNotConfiguredError(Exception):
    pass


class CRMPushError(Exception):
    pass


def crm_configured() -> bool:
    return bool(os.getenv("HUBSPOT_TOKEN"))


def _headers() -> Dict[str, str]:
    return {
        "Authorization": f"Bearer {os.environ['HUBSPOT_TOKEN']}",
        "Content-Type": "application/json",
    }


def _find_company_id(name: str) -> Optional[str]:
    resp = requests.post(
        f"{BASE}/crm/v3/objects/companies/search",
        headers=_headers(),
        json={
            "filterGroups": [{
                "filters": [{"propertyName": "name", "operator": "EQ", "value": name}]
            }],
            "properties": ["name"],
            "limit": 1,
        },
        timeout=15,
    )
    if resp.status_code >= 400:
        raise CRMPushError(f"company search failed HTTP {resp.status_code}: {resp.text[:200]}")
    results = resp.json().get("results") or []
    return results[0]["id"] if results else None


def _create_company(name: str, summary: str, score: Optional[int]) -> str:
    properties: Dict[str, Any] = {"name": name}
    if summary:
        properties["description"] = summary[:2000]
    resp = requests.post(
        f"{BASE}/crm/v3/objects/companies",
        headers=_headers(),
        json={"properties": properties},
        timeout=15,
    )
    if resp.status_code >= 400:
        raise CRMPushError(f"company create failed HTTP {resp.status_code}: {resp.text[:200]}")
    return resp.json()["id"]


def _attach_note(company_id: str, note_body: str) -> None:
    resp = requests.post(
        f"{BASE}/crm/v3/objects/notes",
        headers=_headers(),
        json={
            "properties": {
                "hs_note_body": note_body[:60000],
                "hs_timestamp": None,
            },
            "associations": [{
                "to": {"id": company_id},
                "types": [{
                    "associationCategory": "HUBSPOT_DEFINED",
                    "associationTypeId": 341,  # note -> company
                }],
            }],
        },
        timeout=15,
    )
    if resp.status_code >= 400:
        raise CRMPushError(f"note create failed HTTP {resp.status_code}: {resp.text[:200]}")


def push_research(company_name: str, summary: str, lead_score: Optional[Dict[str, Any]],
                  outreach: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """Create-or-find the company and attach a research note.

    Returns {"company_id": ..., "created": bool, "note_attached": bool}.
    """
    if not crm_configured():
        raise CRMNotConfiguredError(
            "HubSpot push is not configured. Set HUBSPOT_TOKEN in backend/.env to enable it."
        )
    name = (company_name or "").strip()
    if not name:
        raise CRMPushError("company_name is required")

    score_line = ""
    if lead_score:
        score_line = f"Lead score: {lead_score.get('score')}/100 ({lead_score.get('recommended_action')})"

    email_line = ""
    if outreach:
        email_line = f"\nDraft subject: {outreach.get('subject', '')}"

    existing = _find_company_id(name)
    if existing:
        company_id = existing
        created = False
    else:
        company_id = _create_company(name, summary, lead_score.get("score") if lead_score else None)
        created = True

    note = (
        f"AI Sales Copilot research — {name}\n\n"
        f"{summary[:4000]}\n\n{score_line}{email_line}"
    ).strip()
    try:
        _attach_note(company_id, note)
        note_attached = True
    except CRMPushError as e:
        logger.warning("research note attach failed for %s: %s", name, e)
        note_attached = False

    return {"company_id": company_id, "created": created, "note_attached": note_attached}
