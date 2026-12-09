"""Evidence inventory and deterministic checks, not a factuality judge.

These checks describe observable output properties. They deliberately do not
pretend that a URL or a well-formed response proves an LLM claim is true.
"""
from urllib.parse import urlparse


def collect_sources(state: dict) -> list[dict]:
    sources, seen = [], set()
    for kind, field in (("website", "search_results"), ("news", "news_results")):
        for item in state.get(field) or []:
            if hasattr(item, "model_dump"):
                item = item.model_dump()
            url = item.get("source_url", "")
            if urlparse(url).scheme not in ("https", "http") or url in seen:
                continue
            seen.add(url)
            sources.append({
                "id": f"S{len(sources) + 1}", "title": item.get("headline") or item.get("name") or url,
                "url": url, "kind": kind,
                "excerpt": (item.get("summary") or item.get("description") or "")[:2000],
                "published_at": item.get("date"),
            })
    return sources


def assess_quality(result: dict) -> dict:
    sources = result.get("sources") or []
    summary = result.get("summary") or ""
    outreach = result.get("outreach") or {}
    lead = result.get("lead_score") or {}
    checks = [
        {"name": "Evidence available", "passed": len(sources) >= 2,
         "detail": f"{len(sources)} distinct source records retained"},
        {"name": "Research present", "passed": len(summary.split()) >= 30,
         "detail": f"{len(summary.split())} words in the brief"},
        {"name": "Score explained", "passed": len(lead.get("reasoning") or []) >= 2,
         "detail": "At least two reasons accompany the recommendation"},
        {"name": "Draft complete", "passed": bool(outreach.get("subject") and outreach.get("body")),
         "detail": "Subject and body are available for human review"},
        {"name": "No pipeline error", "passed": not bool(result.get("error")),
         "detail": "All required output stages completed without a reported error"},
    ]
    return {"checks": checks, "passed": sum(c["passed"] for c in checks),
            "total": len(checks), "source_count": len(sources),
            "method": "deterministic-v1", "factuality_verified": False}
