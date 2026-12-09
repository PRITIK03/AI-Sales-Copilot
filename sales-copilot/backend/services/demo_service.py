"""Reproducible fictional research fixtures. No network, LLM, or live writes.

Demo scores are explicit rules for explaining the workflow, not measured
prediction quality or real business intelligence.
"""
from copy import deepcopy
from services.evidence import assess_quality

CASES = {
    "meridian": {
        "company_name": "Meridian", "domain": "meridian.example", "industry": "B2B SaaS",
        "description": "The operating system for distributed product teams",
        "region": "North America", "employees": "120–250", "base_score": 87, "color": "blue",
        "summary": "Meridian is a fictional B2B SaaS company building a shared workspace for distributed product teams. Its sample company brief describes a 120–250 person business serving customers across North America. [S1]\n\nThe sample announcement describes a $24M Series B earmarked for enterprise expansion. Its sample careers page lists six account executive roles and two revenue operations roles. These are potential buying triggers for a sales engagement product, rather than proof of purchasing intent. [S2] [S3]\n\nThe strongest opening is the operational challenge of onboarding a growing revenue team. Lead with a question about consistent prospect research across new hires; validate the team's current tools, budget, and buying timeline before qualifying the opportunity.",
        "sources": [
            {"id": "S1", "title": "Meridian · company brief", "kind": "website", "excerpt": "Fictional fixture: Meridian builds collaboration software for distributed product teams. Team size: 120–250. Region: North America. Its enterprise offering includes shared planning and workflow automation."},
            {"id": "S2", "title": "Meridian · Series B announcement", "kind": "news", "excerpt": "Fictional fixture: Meridian announces a $24M Series B to expand its enterprise sales motion and add regional coverage. No vendor budget or purchasing commitment is stated."},
            {"id": "S3", "title": "Meridian · open revenue roles", "kind": "careers", "excerpt": "Fictional fixture: The careers page lists six account executives and two revenue operations specialists. Open roles indicate hiring intent, not completed hires."},
        ],
        "signals": [
            {"headline": "$24M Series B for enterprise expansion", "signal_type": "funding", "source_id": "S2", "summary": "A potential budget trigger; buying intent is unconfirmed."},
            {"headline": "Eight open revenue team roles", "signal_type": "hiring", "source_id": "S3", "summary": "Research consistency may become harder as the team grows."},
            {"headline": "A broader enterprise sales motion", "signal_type": "expansion", "source_id": "S2", "summary": "Validate the rollout timeline before outreach."},
        ],
        "reasoning": ["$24M in announced funding supports planned enterprise expansion. [S2]", "Eight open revenue roles suggest a potential onboarding need. [S3]", "Budget, current tools, and purchase timing have not been verified."],
        "subject": "Research consistency as Meridian grows",
        "body": "Hi Meridian team,\n\nI noticed the enterprise expansion announcement and the eight open revenue roles. As that team grows, keeping prospect research consistent can become a project of its own.\n\nWe help revenue teams turn source-backed company research into a concise brief and a draft a rep can review. It may be useful as you bring new account executives onboard.\n\nHow are you handling prospect research across the team today?\n\nBest,\n[Your name]",
    },
    "arcwell": {
        "company_name": "Arcwell", "domain": "arcwell.example", "industry": "Fintech",
        "description": "Payment infrastructure for ambitious marketplaces",
        "region": "Europe", "employees": "50–120", "base_score": 72, "color": "orange",
        "summary": "Arcwell is a fictional fintech company supplying payment infrastructure to European marketplaces. Its sample company brief places the team at 50–120 people. [S1]\n\nA sample product announcement introduces a partner API for marketplace payouts. The careers fixture lists three solutions engineering roles, which suggests investment in technical onboarding but does not establish demand for sales software. [S2] [S3]\n\nA useful discovery conversation would explore how technical sales and solutions engineering share account context. Qualification is incomplete: the sample evidence says nothing about available budget, decision makers, or procurement timing.",
        "sources": [
            {"id": "S1", "title": "Arcwell · company brief", "kind": "website", "excerpt": "Fictional fixture: Arcwell supplies payment infrastructure to European marketplaces. Team size: 50–120. The business sells to technical teams."},
            {"id": "S2", "title": "Arcwell · partner API release", "kind": "news", "excerpt": "Fictional fixture: Arcwell released a partner API for marketplace payouts. The release expands technical integrations. No funding or revenue figures are disclosed."},
            {"id": "S3", "title": "Arcwell · solutions engineering roles", "kind": "careers", "excerpt": "Fictional fixture: Three solutions engineering vacancies focus on partner onboarding. Vacancies do not establish a sales tooling purchase."},
        ],
        "signals": [
            {"headline": "Partner API for marketplace payouts", "signal_type": "tech_adoption", "source_id": "S2", "summary": "A technical expansion signal, not a confirmed sales budget."},
            {"headline": "Three solutions engineering vacancies", "signal_type": "hiring", "source_id": "S3", "summary": "A useful opening around shared account context."},
        ],
        "reasoning": ["A partner API launch creates a relevant conversation opener. [S2]", "Three technical hiring roles suggest onboarding needs. [S3]", "No evidence establishes budget or near-term purchasing intent."],
        "subject": "Account context for Arcwell's partner rollout",
        "body": "Hi Arcwell team,\n\nThe partner API launch caught my eye, along with the solutions engineering openings. Sharing consistent account context can get harder as technical sales grows.\n\nWe help teams collect a sourced company brief before a conversation. I'd be curious whether that fits your partner onboarding workflow.\n\nHow do sales and solutions engineering share research today?\n\nBest,\n[Your name]",
    },
    "northstar": {
        "company_name": "Northstar", "domain": "northstar.example", "industry": "Logistics",
        "description": "Regional logistics with a practical approach to growth",
        "region": "Asia Pacific", "employees": "20–50", "base_score": 42, "color": "violet",
        "summary": "Northstar is a fictional regional logistics operator in Asia Pacific with a sample team size of 20–50. Its company brief describes route planning and delivery coordination for local merchants. [S1]\n\nThe only additional fixture is a service-page refresh. It does not announce funding, new leadership, sales hiring, or expansion into another market. The evidence is too thin to infer an urgent buying need. [S2]\n\nKeep this account in a watch list. A low-pressure discovery email may be appropriate if the product is relevant, but a high-priority outbound recommendation would overstate the available evidence.",
        "sources": [
            {"id": "S1", "title": "Northstar · company brief", "kind": "website", "excerpt": "Fictional fixture: Northstar handles regional delivery coordination for local merchants in Asia Pacific. Team size: 20–50."},
            {"id": "S2", "title": "Northstar · service update", "kind": "website", "excerpt": "Fictional fixture: A service page refresh clarifies route coverage. It does not indicate new markets, funding, hiring, or procurement activity."},
        ],
        "signals": [{"headline": "Service information refreshed", "signal_type": "other", "source_id": "S2", "summary": "Weak evidence. No clear buying trigger is available."}],
        "reasoning": ["The company brief establishes a small regional operating team. [S1]", "A service page refresh is not evidence of buying intent. [S2]", "No verified growth trigger; defer active outreach."],
        "subject": "A question about Northstar's account research",
        "body": "Hi Northstar team,\n\nI came across your regional delivery services. I don't have enough context to know whether prospect research is a priority for your team.\n\nWe help small teams prepare sourced company briefs before outreach. If that is something you handle, I'd value learning about your current process.\n\nIs account research part of your workflow today?\n\nBest,\n[Your name]",
    },
}


def catalog() -> list[dict]:
    return [{k: c[k] for k in ("company_name", "domain", "industry", "description", "region", "employees", "base_score", "color")} for c in CASES.values()]


def research_demo(name: str, icp=None) -> dict:
    case = deepcopy(CASES.get(name.strip().lower()))
    if not case:
        raise ValueError("Choose Meridian, Arcwell, or Northstar for the demo. Live mode supports other companies.")
    profile = icp.model_dump(exclude_none=True) if hasattr(icp, "model_dump") else (icp or {})
    score = case["base_score"]
    fit = None
    if profile.get("industry"):
        matches = profile["industry"].strip().lower() == case["industry"].lower()
        score = min(100, score + 5) if matches else max(0, score - 20)
        fit = "Industry matches your profile." if matches else "Industry differs from your profile; validate fit before outreach."
    result = {**{k: case[k] for k in ("company_name", "domain", "industry", "region", "employees", "summary", "sources", "signals")},
        "source_mode": "demo", "mode": "demo", "fixture_version": "1.0", "icp": profile,
        "lead_score": {"score": score, "reasoning": case["reasoning"], "recommended_action": "email" if score >= 60 else "wait", "icp_fit": fit},
        "outreach": {"subject": case["subject"], "body": case["body"], "tone": "consultative"},
        "cache_hit": False, "error": None, "research_attempts": 1,
        "tool_trace": [{"tool": "fixture_lookup", "ok": True, "result": f"Loaded {len(case['sources'])} fictional source records"},
                       {"tool": "rule_scoring", "ok": True, "result": "Illustrative base score; +5 for industry match, −20 for mismatch"},
                       {"tool": "quality_checks", "ok": True, "result": "Deterministic output checks; no factuality claim"}],
    }
    for source in result["sources"]:
        source["url"] = None
        source["is_demo"] = True
    result["quality"] = assess_quality(result)
    return result
