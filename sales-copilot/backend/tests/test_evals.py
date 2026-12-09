"""Offline tests for the evaluation harness helpers.

The harness itself (evals/run_evals.py) makes live API calls and stays
manual-only; here we test its scoring/parsing logic in isolation.

Run: pytest tests/test_evals.py -v
"""

import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
EVALS = BACKEND / "evals"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))
if str(EVALS) not in sys.path:
    sys.path.insert(0, str(EVALS))

from run_evals import (  # noqa: E402
    heuristic_email_score,
    heuristic_summary_score,
    load_cases,
    _parse_judge_json,
)


# ---- judge JSON parsing ----

def test_parse_judge_json_plain():
    assert _parse_judge_json('{"score": 4, "notes": "ok"}') == {"score": 4, "notes": "ok"}


def test_parse_judge_json_fenced():
    assert _parse_judge_json('```json\n{"score": 3, "notes": "meh"}\n```')["score"] == 3


def test_parse_judge_json_garbage():
    assert _parse_judge_json("cannot evaluate") is None
    assert _parse_judge_json("") is None
    assert _parse_judge_json('{"no_score": true}') is None


# ---- heuristic scorers ----

def test_heuristic_summary_empty_scores_min():
    assert heuristic_summary_score("") == 1


def test_heuristic_summary_rich_text_scores_high():
    summary = (
        "Tesla deployed a 500 MWh Megapack in June 2024, announced 2 new "
        "gigafactories, and raised enterprise pricing last quarter. Buying "
        "trigger: rapid expansion suggests operational scaling pain points "
        "and strong demand signals."
    )
    assert heuristic_summary_score(summary) >= 4


def test_heuristic_email_no_body_scores_min():
    assert heuristic_email_score({}) == 1
    assert heuristic_email_score({"subject": "s", "body": ""}) == 1


def test_heuristic_email_with_citation_and_cta_scores_high():
    email = {
        "subject": "Tesla's 500 MWh Megapack deployment",
        "body": (
            "Hi, saw you deployed a 500 MWh Megapack in Texas and hired 40 "
            "engineers. Are you planning similar storage expansion next year?"
        ),
    }
    assert heuristic_email_score(email) >= 4


# ---- golden cases file is valid ----

def test_golden_cases_file_valid():
    cases = load_cases()
    assert len(cases) >= 1
    for case in cases:
        assert case["name"]
        assert case["company_name"]
        assert "expectations" in case
