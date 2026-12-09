"""Tests for buying-signal classification (heuristic + LLM path + graph node).

All offline — no network, no LLM.

Run: pytest tests/test_signal_classifier.py -v
"""

import sys
from pathlib import Path
from unittest.mock import patch

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from services.signal_classifier import (
    SIGNAL_CATEGORIES,
    classify_headline_heuristic,
    classify_news,
    classify_news_heuristic,
    classify_news_llm,
)


def _news(headline, summary=""):
    return {"headline": headline, "date": "2024-01-01", "source_url": "https://n.com", "summary": summary}


# ---- heuristic path ----

def test_heuristic_funding():
    assert classify_headline_heuristic("Acme raises $50M Series B") == "funding"


def test_heuristic_hiring():
    assert classify_headline_heuristic("Acme is hiring 50 engineers") == "hiring"


def test_heuristic_expansion():
    assert classify_headline_heuristic("Acme acquires smaller rival to enter EU market") == "expansion"


def test_heuristic_leadership_change():
    assert classify_headline_heuristic("Acme appoints new CFO") == "leadership_change"


def test_heuristic_other_when_no_keywords():
    assert classify_headline_heuristic("Acme released its quarterly report") == "other"


def test_heuristic_uses_summary_as_context():
    # headline alone is 'other', summary carries the signal
    assert classify_headline_heuristic("Acme Q3 update", summary="Company plans price increase for enterprise tier") == "pricing"


def test_classify_news_heuristic_preserves_fields_and_order():
    news = [_news("Acme raises Series A"), _news("Acme hires 10 SDRs")]
    classified = classify_news_heuristic(news)
    assert len(classified) == 2
    assert classified[0]["signal_type"] == "funding"
    assert classified[1]["signal_type"] == "hiring"
    # original fields preserved
    assert classified[0]["headline"] == "Acme raises Series A"
    assert classified[0]["date"] == "2024-01-01"


# ---- LLM path ----

def test_llm_parse_valid_array():
    raw = '[{"index": 0, "signal_type": "funding"}, {"index": 1, "signal_type": "other"}]'
    parsed = classify_news_llm.__globals__["_parse_llm_array"](raw, 2)
    assert parsed == [
        {"index": 0, "signal_type": "funding"},
        {"index": 1, "signal_type": "other"},
    ]


def test_llm_parse_invalid_category_returns_none():
    from services.signal_classifier import _parse_llm_array
    raw = '[{"index": 0, "signal_type": "made_up_category"}]'
    assert _parse_llm_array(raw, 1) is None


def test_llm_parse_wrong_length_returns_none():
    from services.signal_classifier import _parse_llm_array
    raw = '[{"index": 0, "signal_type": "funding"}]'
    assert _parse_llm_array(raw, 2) is None


def test_classify_news_llm_success_path():
    news = [_news("Acme raises Series A"), _news("Quarterly report filed")]
    with patch("services.signal_classifier.SUPPORTS_STRUCTURED_OUTPUT", True), \
         patch("services.signal_classifier.call_llm",
               return_value='[{"index": 0, "signal_type": "funding"}, {"index": 1, "signal_type": "other"}]'):
        classified = classify_news(news)
    assert classified[0]["signal_type"] == "funding"
    assert classified[1]["signal_type"] == "other"


def test_classify_news_llm_failure_falls_back_to_heuristic():
    from services.llm_service import LLMServiceError

    news = [_news("Acme raises Series A")]
    with patch("services.signal_classifier.SUPPORTS_STRUCTURED_OUTPUT", True), \
         patch("services.signal_classifier.call_llm", side_effect=LLMServiceError("down")):
        classified = classify_news(news)
    assert classified[0]["signal_type"] == "funding"  # heuristic got it


def test_classify_news_free_model_uses_heuristic_directly():
    news = [_news("Acme raises Series A")]
    with patch("services.signal_classifier.SUPPORTS_STRUCTURED_OUTPUT", False), \
         patch("services.signal_classifier.call_llm") as mock_llm:
        classified = classify_news(news)
    mock_llm.assert_not_called()
    assert classified[0]["signal_type"] == "funding"


def test_classify_news_empty():
    assert classify_news([]) == []


# ---- graph node ----

def test_classify_signals_node_with_news():
    from agents.nodes import classify_signals_node

    state = {"news_results": [_news("Acme raises Series A")]}
    with patch("agents.nodes.classify_news", return_value=[{**_news("x"), "signal_type": "funding"}]):
        result = classify_signals_node(state)
    assert result["classified_signals"][0]["signal_type"] == "funding"


def test_classify_signals_node_empty_news():
    from agents.nodes import classify_signals_node
    result = classify_signals_node({"news_results": []})
    assert result["classified_signals"] == []


# ---- categories are all used by the rules (sanity) ----

def test_all_categories_have_rule_entries_or_are_other():
    from services.signal_classifier import KEYWORD_RULES
    assert set(KEYWORD_RULES) | {"other"} == set(SIGNAL_CATEGORIES)
