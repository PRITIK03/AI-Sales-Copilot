from __future__ import annotations

import pprint
import sys
from pathlib import Path

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def _safe(obj: object) -> str:
    text = pprint.pformat(obj, width=80, compact=True) if not isinstance(obj, (str, int, float, bool, type(None))) else str(obj)
    try:
        sys.stdout.write("")
        return text
    except Exception:
        return text.encode("ascii", errors="replace").decode("ascii")


def safe_pp(obj: object) -> None:
    text = pprint.pformat(obj, width=80, compact=True)
    encoded = text.encode(sys.stdout.encoding or "utf-8", errors="replace")
    sys.stdout.buffer.write(encoded + b"\n")
    sys.stdout.flush()


# Ensure we can import when run as a script from any cwd
THIS_DIR = Path(__file__).resolve().parent
BACKEND_DIR = THIS_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import config  # noqa: F401  (triggers _pydeps sys.path injection for langchain/langgraph)


def _run_one(label: str, company: str) -> None:
    print(f"\n{'='*70}\n>>> TEST: {label} | company = {company!r}\n{'='*70}")
    from agents.graph import run_agent

    result = run_agent(company)
    print("\n--- Top-level keys ---")
    for k, v in result.items():
        if k in ("summary",):
            print(f"  {k}: <{len(v or '')} chars>")
        elif k == "outreach":
            body = (v or {}).get("body", "") if isinstance(v, dict) else ""
            subj = (v or {}).get("subject") if isinstance(v, dict) else None
            print(f"  {k}: subject={_safe(subj)}, body_len={len(body)}")
        else:
            print(f"  {k}: {_safe(v)}")
    print("\n--- SUMMARY ---")
    summary_text = str(result.get("summary") or "(NO SUMMARY)")
    sys.stdout.buffer.write(summary_text.encode(sys.stdout.encoding or "utf-8", errors="replace") + b"\n")
    sys.stdout.flush()
    print("\n--- LEAD SCORE ---")
    safe_pp(result.get("lead_score"))
    print("\n--- OUTREACH EMAIL ---")
    safe_pp(result.get("outreach"))
    print("\n[FINAL RESEARCH ATTEMPTS] =", result.get("research_attempts"), "(must be <= 2)")
    assert int(result.get("research_attempts") or 0) <= 2, "Loop cap violated!"
    if result.get("error"):
        print(f"[NOTE: partial result; state.error = {_safe(result['error'])}]")
    ls = result.get("lead_score")
    assert ls is not None, "Acceptance criteria: LeadScore must be populated"
    if isinstance(ls, dict):
        reasoning = ls.get("reasoning") or []
    else:
        reasoning = getattr(ls, "reasoning", None) or []
    assert len(reasoning) >= 1, "Acceptance criteria: LeadScore must have specific reasoning"
    oe = result.get("outreach")
    assert oe is not None, "Acceptance criteria: OutreachEmail must be populated"
    print("OK: result dict populated with summary/score/outreach and graph terminated.\n")


if __name__ == "__main__":
    _run_one("Tesla - rich data path", "Tesla")
    _run_one("FakeCo123Xyz - thin data path (loops capped at 2)", "FakeCoCorpZyx987NoSuchCompany Ltd")
