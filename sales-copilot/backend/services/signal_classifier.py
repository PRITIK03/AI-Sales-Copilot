"""Buying-signal classification for news items.

Labels each news item into a buying-signal category so downstream scoring
and the UI can surface WHY a company is interesting (hiring spree, funding,
tech adoption, etc.).

Two paths, consistent with the project's model-capability gating:
  - LLM batch classification (paid models) with a strict JSON contract.
  - Keyword heuristic (free models / LLM failure fallback) — zero latency,
    zero cost, always available.
"""

from __future__ import annotations

import json
import logging
from typing import Any, Dict, List

from config import SUPPORTS_STRUCTURED_OUTPUT
from services.llm_service import LLMServiceError, call_llm

logger = logging.getLogger(__name__)

SIGNAL_CATEGORIES = [
    "hiring",
    "funding",
    "tech_adoption",
    "leadership_change",
    "expansion",
    "pricing",
    "other",
]

KEYWORD_RULES: Dict[str, List[str]] = {
    "hiring": [
        "hiring", "hires", "job openings", "recruit", "headcount", "careers",
        "new roles", "talent", "onboarding spree",
    ],
    "funding": [
        "funding", "raises", "raised", "series a", "series b", "series c",
        "series d", "seed round", "venture", "ipo", "valuation", "investors",
        "investment round", "backing",
    ],
    "tech_adoption": [
        "adopts", "deployment", "deploys", "migrates", "implements", "integrat",
        "partnership with", "platform", "machine learning", "ai-powered",
        "cloud", "saas", "erp", "automation", "digital transformation",
    ],
    "leadership_change": [
        "ceo", "cto", "cfo", "cmo", "coo", "appoints", "steps down", "resigns",
        "joins as", "promotes", "named chief", "executive shuffle",
    ],
    "expansion": [
        "expands", "expansion", "opens new", "launches in", "new office",
        "acquires", "acquisition", "merger", "new market", "new facility",
        "gigafactory", "new plant", "entering",
    ],
    "pricing": [
        "pricing", "price increase", "price cut", "discount", "new plans",
        "subscription", "enterprise tier", "rate hike", "lowers cost",
    ],
}


def classify_headline_heuristic(headline: str, summary: str = "") -> str:
    """Keyword-scored classification of a single item. Always returns a category."""
    text = f"{headline or ''} {summary or ''}".lower()
    scores: Dict[str, int] = {}
    for category, keywords in KEYWORD_RULES.items():
        hits = sum(1 for kw in keywords if kw in text)
        if hits:
            scores[category] = hits
    if not scores:
        return "other"
    return max(scores, key=lambda c: (scores[c], -SIGNAL_CATEGORIES.index(c)))


def classify_news_heuristic(news: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [
        {
            **item,
            "signal_type": classify_headline_heuristic(
                str(item.get("headline") or ""), str(item.get("summary") or "")
            ),
        }
        for item in news
    ]


def _parse_llm_array(raw: str, expected_len: int) -> List[Dict[str, Any]] | None:
    """Parse the LLM's JSON array of classifications. Returns None on any failure."""
    if not raw:
        return None
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        if cleaned.lower().startswith("json"):
            cleaned = cleaned[4:].strip()
    start, end = cleaned.find("["), cleaned.rfind("]")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        data = json.loads(cleaned[start : end + 1])
    except json.JSONDecodeError:
        return None
    if not isinstance(data, list) or len(data) != expected_len:
        return None
    valid = set(SIGNAL_CATEGORIES)
    out: List[Dict[str, Any]] = []
    for i, entry in enumerate(data):
        if not isinstance(entry, dict):
            return None
        sig = str(entry.get("signal_type") or "").strip().lower()
        if sig not in valid:
            return None
        out.append({"index": i, "signal_type": sig})
    return out


def classify_news_llm(news: List[Dict[str, Any]]) -> List[Dict[str, Any]] | None:
    """LLM batch classification. Returns None when the LLM path fails."""
    listing = "\n".join(
        f'{i}. "{item.get("headline", "")}" — {str(item.get("summary") or "")[:120]}'
        for i, item in enumerate(news)
    )
    system = (
        "You classify B2B buying signals. Respond with ONLY a JSON array: "
        '[{"index": <int>, "signal_type": "<category>"}] — one entry per input, '
        "same order. Categories: hiring, funding, tech_adoption, "
        "leadership_change, expansion, pricing, other. No prose, no markdown."
    )
    try:
        raw = call_llm(
            f"Classify these {len(news)} news items:\n{listing}\n\nJSON array:",
            system=system,
        )
    except LLMServiceError as e:
        logger.warning("signal classification LLM failed: %s", e)
        return None
    return _parse_llm_array(raw, len(news))


def classify_news(news: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Classify news items into buying signals (list order preserved).

    LLM path for capable models with heuristic fallback; heuristic-only
    for free models. Never raises, never returns fewer/more items.
    """
    if not news:
        return []
    if SUPPORTS_STRUCTURED_OUTPUT:
        llm_result = classify_news_llm(news)
        if llm_result is not None:
            classified = [dict(item) for item in news]
            for entry in llm_result:
                classified[entry["index"]]["signal_type"] = entry["signal_type"]
            return classified
    return classify_news_heuristic(news)
