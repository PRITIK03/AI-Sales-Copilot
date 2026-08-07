from typing import Any, Dict, List, Literal, Optional

import logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from services.llm_service import call_llm, LLMServiceError
from tools.search_tool import search_company
from tools.news_tool import get_company_news
from tools.scraper_tool import scrape_website
from db import save_research_run, get_recent_runs

app = FastAPI(title="AI Sales Copilot", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ResearchRequest(BaseModel):
    company_name: str


class ResearchResponse(BaseModel):
    summary: str


class LeadScoreResponse(BaseModel):
    score: int = Field(ge=0, le=100)
    reasoning: List[str]
    recommended_action: Literal["call", "email", "wait", "follow_up"]


class OutreachEmailResponse(BaseModel):
    subject: str
    body: str
    tone: str


class AgentResearchResponse(BaseModel):
    company_name: str
    summary: Optional[str] = None
    lead_score: Optional[LeadScoreResponse] = None
    outreach: Optional[OutreachEmailResponse] = None
    research_attempts: int = 0
    error: Optional[str] = None


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/research", response_model=ResearchResponse)
def research_company(req: ResearchRequest):
    name = req.company_name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="company_name is required")

    search_results = search_company(name)
    news_results = get_company_news(name)

    scraped_texts = []
    for sr in search_results[:2]:
        scraped = scrape_website(sr.source_url)
        if scraped.success and scraped.text:
            scraped_texts.append(f"[From {sr.source_url}]\n{scraped.text}")

    search_block = "\n".join(
        f"- {s.name}: {s.description} ({s.source_url})" for s in search_results
    ) or "No search results found."

    news_block = "\n".join(
        f"- [{n.date}] {n.headline} — {n.summary} ({n.source_url})" for n in news_results
    ) or "No news found."

    scrape_block = "\n\n".join(scraped_texts) or "No website content could be scraped."

    system = (
        "You are a sales research assistant. Write a concise, structured 200-400 word "
        "company research summary covering: 1) what the company does, 2) recent news or "
        "signals, 3) possible buying triggers or pain points. Use only the information "
        "provided. If a section has no data, say so explicitly. Do not hallucinate."
    )
    prompt = (
        f"Company: {name}\n\n"
        f"--- WEB SEARCH ---\n{search_block}\n\n"
        f"--- NEWS ---\n{news_block}\n\n"
        f"--- WEBSITE CONTENT ---\n{scrape_block}\n\n"
        f"Please produce the research summary now."
    )

    try:
        summary = call_llm(prompt, system=system)
    except LLMServiceError as e:
        raise HTTPException(status_code=502, detail=f"LLM error: {e}") from e

    return ResearchResponse(summary=summary)


@app.post("/research/agent", response_model=AgentResearchResponse)
def research_agent_endpoint(req: ResearchRequest):
    name = req.company_name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="company_name is required")

    try:
        from agents.graph import run_agent
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=(
                "LangGraph dependencies not installed or importable. "
                f"Run `pip install -r requirements.txt` outside the sandbox. Detail: {type(e).__name__}: {e}"
            ),
        ) from e

    try:
        result: Dict[str, Any] = run_agent(name)
    except Exception as e:
        return AgentResearchResponse(
            company_name=name,
            error=f"graph runtime error: {type(e).__name__}: {e}",
        )

    lead_raw = result.get("lead_score")
    outreach_raw = result.get("outreach")

    try:
        lead_score = LeadScoreResponse.model_validate(lead_raw) if lead_raw else None
    except Exception:
        lead_score = None

    try:
        outreach = OutreachEmailResponse.model_validate(outreach_raw) if outreach_raw else None
    except Exception:
        outreach = None

    # Persist the run to SQLite — non-blocking, log on failure
    try:
        save_research_run(result)
    except Exception:
        logging.getLogger(__name__).exception("Failed to persist research run")

    return AgentResearchResponse(
        company_name=result.get("company_name") or name,
        summary=result.get("summary"),
        lead_score=lead_score,
        outreach=outreach,
        research_attempts=int(result.get("research_attempts") or 0),
        error=result.get("error"),
    )


@app.get("/research/history")
def research_history(limit: int = 20):
    """Return the most recent research runs from SQLite."""
    return get_recent_runs(limit=limit)
