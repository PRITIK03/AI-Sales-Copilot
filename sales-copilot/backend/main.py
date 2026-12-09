from typing import Any, Dict, List, Literal, Optional
import json
import asyncio
import secrets
import time
import uuid

import logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

from fastapi import Depends, FastAPI, HTTPException, BackgroundTasks, Request, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse, JSONResponse
from pydantic import BaseModel, EmailStr, Field

from services.llm_service import call_llm, LLMServiceError
from agents.state_dump import dump_final_state
from agents.state import create_initial_state
from schemas.company import ICP
from tools.search_tool import search_company
from tools.news_tool import get_company_news
from tools.scraper_tool import scrape_many
from db import (
    save_research_run,
    get_recent_runs,
    create_job,
    update_job,
    get_job,
    list_jobs,
    add_feedback,
    get_feedback,
    record_sent_email,
)
from services.cache_service import get_cached_research, store_research
from services.rate_limit import research_limiter
from services.email_service import email_configured, send_email, EmailNotConfiguredError, EmailSendError
from services.crm_service import crm_configured, push_research, CRMNotConfiguredError, CRMPushError
from config import ALLOWED_ORIGINS, APP_ENV, APP_API_KEY, LIVE_RESEARCH_READY, NEWSAPI_KEY
from services.evidence import assess_quality
from services.demo_service import catalog, research_demo
from services.rate_limit import RateLimiter

app = FastAPI(title="Relay · AI Sales Copilot", version="0.4.0",
              docs_url="/docs" if APP_ENV != "production" else None,
              redoc_url=None, openapi_url="/openapi.json" if APP_ENV != "production" else None)
demo_limiter = RateLimiter(120, 60)


@app.middleware("http")
async def request_boundary(request: Request, call_next):
    request_id = uuid.uuid4().hex
    start = time.perf_counter()
    path = request.url.path.rstrip("/") or "/"
    public = path in {"/health", "/capabilities", "/demo/catalog", "/demo/research", "/demo/research/stream"}
    if APP_ENV != "production" and path in {"/docs", "/openapi.json"}:
        public = True
    response = None
    if APP_ENV != "test" and request.method != "OPTIONS":
        if path.startswith("/demo/") and not demo_limiter.check():
            response = JSONResponse({"detail": "Demo capacity reached. Please retry shortly."}, 429, headers={"Retry-After": "60"})
        elif not public:
            if not APP_API_KEY:
                response = JSONResponse({"detail": "Live workspace is locked. Configure APP_API_KEY on the server; the demo remains available."}, 503)
            else:
                token = request.headers.get("Authorization", "").removeprefix("Bearer ")
                if not secrets.compare_digest(token.encode(), APP_API_KEY.encode()):
                    response = JSONResponse({"detail": "Workspace access key is missing or invalid."}, 401, headers={"WWW-Authenticate": "Bearer"})
    if response is None:
        response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Server-Timing"] = f"app;dur={(time.perf_counter() - start) * 1000:.1f}"
    if not path.startswith("/demo/"):
        response.headers["Cache-Control"] = "no-store"
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def enforce_research_rate_limit(request: Request):
    """In-process sliding-window limiter for the research endpoints."""
    if APP_ENV != "test" and request.url.path.startswith("/research") and not LIVE_RESEARCH_READY:
        raise HTTPException(503, "Live research requires OPENROUTER_API_KEY and TAVILY_API_KEY. Use demo mode until these are configured.")
    if not research_limiter.check():
        raise HTTPException(
            status_code=429,
            detail="Too many research requests — please retry shortly.",
            headers={"Retry-After": str(research_limiter.retry_after_seconds())},
        )


class ResearchRequest(BaseModel):
    company_name: str = Field(min_length=1, max_length=200)
    icp: Optional[ICP] = None
    refresh: bool = False


class ResearchResponse(BaseModel):
    summary: str


class LeadScoreResponse(BaseModel):
    score: int = Field(ge=0, le=100)
    reasoning: List[str]
    recommended_action: Literal["call", "email", "wait", "follow_up"]
    icp_fit: Optional[str] = None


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
    # React-mode extras (additive — pipeline mode leaves them empty)
    mode: Optional[str] = None
    agent_steps: Optional[int] = None
    tool_trace: Optional[List[Dict[str, Any]]] = None
    clarify_candidates: Optional[List[str]] = None
    signals: Optional[List[Dict[str, Any]]] = None
    cache_hit: Optional[bool] = None
    id: Optional[int] = None
    sources: List[Dict[str, Any]] = Field(default_factory=list)
    quality: Dict[str, Any] = Field(default_factory=dict)
    duration_ms: Optional[int] = None
    source_mode: str = "live"
    created_at: Optional[str] = None


def _agent_response_from_result(
    result: Dict[str, Any], name: str, mode: Optional[str], cache_hit: bool = False
) -> AgentResearchResponse:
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

    return AgentResearchResponse(
        company_name=result.get("company_name") or name,
        summary=result.get("summary"),
        lead_score=lead_score,
        outreach=outreach,
        research_attempts=int(result.get("research_attempts") or 0),
        error=result.get("error"),
        mode=mode,
        agent_steps=result.get("agent_steps"),
        tool_trace=result.get("tool_trace"),
        clarify_candidates=result.get("clarify_candidates"),
        signals=result.get("signals"),
        cache_hit=cache_hit,
        id=result.get("id") if isinstance(result.get("id"), int) else None,
        sources=result.get("sources") or [],
        quality=result.get("quality") or {},
        duration_ms=result.get("duration_ms"),
        source_mode=result.get("source_mode", "live"),
        created_at=result.get("created_at"),
    )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/capabilities")
def capabilities():
    return {"demo": True, "live_research": LIVE_RESEARCH_READY,
            "workspace_locked": bool(APP_API_KEY), "news": bool(NEWSAPI_KEY),
            "version": "0.4.0", "deployment": "single-workspace"}


@app.get("/demo/catalog")
def demo_catalog():
    return {"companies": catalog(), "disclaimer": "Fictional sample data. No live research or LLM calls."}


@app.post("/demo/research")
def demo_research(req: ResearchRequest):
    try:
        return research_demo(req.company_name, req.icp)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


@app.post("/demo/research/stream")
def demo_stream(req: ResearchRequest):
    result = demo_research(req)

    async def replay():
        yield _sse({"stage": "start", "mode": "demo", "company_name": req.company_name})
        for stage in ("research_node", "classify_signals_node", "summarize_node", "score_node", "outreach_node"):
            # Deliberately paced fixture replay, labeled as such in the UI.
            await asyncio.sleep(0.22)
            yield _sse({"stage": stage, "mode": "demo"})
        yield _sse({"stage": "final", "result": result})

    return StreamingResponse(replay(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/research", response_model=ResearchResponse, dependencies=[Depends(enforce_research_rate_limit)])
def research_company(req: ResearchRequest):
    name = req.company_name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="company_name is required")

    search_results = search_company(name)
    news_results = get_company_news(name)

    scraped_texts = []
    scraped_list = scrape_many([sr.source_url for sr in search_results[:2]])
    for scraped in scraped_list:
        if scraped.success and scraped.text:
            scraped_texts.append(f"[From {scraped.url}]\n{scraped.text}")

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
        raise HTTPException(status_code=502, detail="The language model provider could not complete this request. Retry or use demo mode.") from e

    return ResearchResponse(summary=summary)


@app.post("/research/agent", response_model=AgentResearchResponse, dependencies=[Depends(enforce_research_rate_limit)])
def research_agent_endpoint(req: ResearchRequest, mode: str = "react"):
    """Run the research agent.

    mode=react (default)  — LLM-driven tool-calling agent (LangGraph).
    mode=pipeline         — original deterministic pipeline (Week 2 graph).

    React degrades to the pipeline automatically when it cannot produce a
    summary, so a result is always returned.
    """
    name = req.company_name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="company_name is required")
    if mode not in ("react", "pipeline"):
        mode = "react"

    try:
        result = _execute_agent_research(name, icp=req.icp, refresh=req.refresh, mode=mode)
    except Exception as e:
        return AgentResearchResponse(
            company_name=name,
            error="Research could not complete. Retry or use demo mode.",
        )

    return _agent_response_from_result(
        result, name, mode=result.get("mode") or mode, cache_hit=bool(result.get("cache_hit"))
    )


def _execute_agent_research(name: str, icp: Optional[ICP], refresh: bool, mode: str) -> Dict[str, Any]:
    """Full research execution: cache check -> react/pipeline run with
    degradation -> persist -> cache store. Shared by the sync endpoint,
    the background job runner, and bulk research."""
    from agents.graph import run_agent
    started = time.perf_counter()

    # Fresh cache hit — skip the whole research pipeline
    if not refresh:
        cached = get_cached_research(name, icp=icp, mode=mode)
        if cached:
            return cached

    if mode == "react":
        from agents.react_graph import run_react_agent

        result: Dict[str, Any] = run_react_agent(name, icp=icp)
        # Degrade to the deterministic pipeline if react produced nothing usable
        if not result.get("summary") and not result.get("clarify_candidates"):
            logging.getLogger(__name__).warning(
                "react mode produced no summary for %r; falling back to pipeline", name
            )
            pipeline_result = run_agent(name, icp=icp)
            pipeline_result["react_degraded"] = True
            result = pipeline_result
    else:
        result = run_agent(name, icp=icp)

    result["mode"] = mode if not result.get("react_degraded") else "pipeline"
    result["cache_hit"] = False
    _decorate_result(result, started, icp)

    # Persist the run to SQLite — non-blocking, log on failure
    try:
        run_id = save_research_run(result)
        if isinstance(run_id, int) and run_id > 0:
            result["id"] = run_id
    except Exception:
        logging.getLogger(__name__).exception("Failed to persist research run")

    # Cache for future runs — non-blocking, log on failure
    try:
        store_research(result, icp=icp, mode=mode)
    except Exception:
        logging.getLogger(__name__).exception("Failed to store research cache entry")

    return result


def _decorate_result(result: dict, started: float, icp=None) -> None:
    from datetime import datetime, timezone
    result["duration_ms"] = round((time.perf_counter() - started) * 1000)
    result["source_mode"] = "live"
    result["created_at"] = datetime.now(timezone.utc).isoformat()
    result["icp"] = icp.model_dump(exclude_none=True) if hasattr(icp, "model_dump") else icp
    if result.get("error") and APP_ENV != "test":
        result["error"] = "One or more research stages did not complete. Review the available evidence or retry."
    result["quality"] = assess_quality(result)


def _run_research_job(job_id: str, name: str, icp: Optional[ICP], refresh: bool, mode: str) -> None:
    """BackgroundTasks runner: execute research and record the job outcome."""
    update_job(job_id, status="running")
    try:
        result = _execute_agent_research(name, icp=icp, refresh=refresh, mode=mode)
        update_job(job_id, status="error" if result.get("error") or not result.get("summary") else "done", result=result, error=result.get("error"))
    except Exception as e:
        logging.getLogger(__name__).exception("background job %s failed", job_id)
        update_job(job_id, status="error", error="Research failed. Please retry.")


@app.post("/research/agent/async", dependencies=[Depends(enforce_research_rate_limit)])
def research_agent_async(req: ResearchRequest, background_tasks: BackgroundTasks, mode: str = "react"):
    """Queue a research run as a background job; poll GET /jobs/{id}."""
    name = req.company_name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="company_name is required")
    if mode not in ("react", "pipeline"):
        mode = "react"

    job_id = create_job(name)
    if not job_id:
        raise HTTPException(status_code=500, detail="Could not create job")
    background_tasks.add_task(_run_research_job, job_id, name, req.icp, req.refresh, mode)
    return {"job_id": job_id, "company_name": name, "status": "pending"}


@app.get("/jobs/{job_id}")
def get_job_endpoint(job_id: str):
    job = get_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="job not found")
    return job


@app.get("/jobs")
def list_jobs_endpoint(limit: int = Query(20, ge=1, le=100)):
    return list_jobs(limit=min(limit, 100))


class BulkRequest(BaseModel):
    companies: List[str] = Field(min_length=1, max_length=50)
    icp: Optional[ICP] = None
    refresh: bool = False


@app.post("/research/bulk", dependencies=[Depends(enforce_research_rate_limit)])
def research_bulk(req: BulkRequest, background_tasks: BackgroundTasks, mode: str = "react"):
    """Queue one background research job per company (max 50, deduplicated)."""
    seen = set()
    jobs = []
    for raw in req.companies:
        name = (raw or "").strip()[:200]
        if not name:
            continue
        key = name.lower()
        if key in seen:
            continue
        seen.add(key)
        job_id = create_job(name)
        if not job_id:
            continue
        background_tasks.add_task(_run_research_job, job_id, name, req.icp, req.refresh, mode)
        jobs.append({"company_name": name, "job_id": job_id, "status": "pending"})

    if not jobs:
        raise HTTPException(status_code=400, detail="no valid company names provided")
    return {"queued": len(jobs), "jobs": jobs}


@app.get("/research/export.csv")
def export_research_csv(limit: int = Query(500, ge=1, le=5000)):
    """Download all persisted research runs (incl. bulk jobs) as CSV."""
    import csv
    import io

    runs = get_recent_runs(limit=min(limit, 5000))
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([
        "company_name", "created_at", "mode", "score", "recommended_action",
        "icp_fit", "email_subject", "signals", "error",
    ])
    for run in runs:
        score = (run.get("lead_score") or {}).get("score") if run.get("lead_score") else None
        action = (run.get("lead_score") or {}).get("recommended_action") if run.get("lead_score") else None
        icp_fit = (run.get("lead_score") or {}).get("icp_fit") if run.get("lead_score") else None
        subject = (run.get("outreach") or {}).get("subject") if run.get("outreach") else None
        signals = ", ".join(
            sorted({s.get("signal_type", "other") for s in (run.get("signals") or [])})
        ) or None
        writer.writerow([_csv_safe(value) for value in [
            run.get("company_name"), run.get("created_at"), run.get("mode"),
            score, action, icp_fit, subject, signals, run.get("error"),
        ]])
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=research_runs.csv"},
    )


@app.get("/research/history")
def research_history(limit: int = Query(20, ge=1, le=500)):
    """Return the most recent research runs from SQLite."""
    return get_recent_runs(limit=limit)


def _csv_safe(value):
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@", "\t", "\r", "\n")):
        return "'" + value
    return value


# ------------------------------------------------------------- outreach actions

class FeedbackRequest(BaseModel):
    run_id: Optional[int] = None
    company_name: Optional[str] = Field(default=None, max_length=200)
    rating: Literal["up", "down"]
    comment: Optional[str] = Field(default=None, max_length=2000)


@app.post("/outreach/feedback")
def outreach_feedback_endpoint(req: FeedbackRequest):
    """Record a thumbs up/down on a generated outreach draft."""
    feedback_id = add_feedback(
        rating=req.rating,
        run_id=req.run_id,
        company_name=req.company_name,
        comment=req.comment,
    )
    return {"ok": feedback_id != -1, "id": feedback_id}


@app.get("/outreach/feedback")
def outreach_feedback_list(limit: int = Query(50, ge=1, le=200)):
    """Recent feedback entries + up/down totals."""
    return get_feedback(limit=min(limit, 200))


class SendEmailRequest(BaseModel):
    to: EmailStr
    subject: str = Field(min_length=1, max_length=500)
    body: str = Field(min_length=1, max_length=50000)
    company_name: Optional[str] = Field(default=None, max_length=200)
    run_id: Optional[int] = None


@app.post("/outreach/send", dependencies=[Depends(enforce_research_rate_limit)])
def outreach_send_endpoint(req: SendEmailRequest):
    """Send the outreach email via the configured provider (Resend or SMTP)."""
    if not email_configured():
        raise HTTPException(
            status_code=503,
            detail=(
                "Email sending is not configured. Set RESEND_API_KEY (or SMTP_HOST + "
                "SMTP_USER + SMTP_PASS + EMAIL_FROM) in backend/.env to enable it."
            ),
        )
    try:
        provider = send_email(req.to, req.subject, req.body)
    except EmailNotConfiguredError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    except EmailSendError as e:
        record_sent_email(
            to_address=req.to, subject=req.subject, body=req.body,
            company_name=req.company_name, run_id=req.run_id,
            provider=None, status="failed", error="Email provider request failed.",
        )
        raise HTTPException(status_code=502, detail="Email delivery could not be confirmed. Check your provider before retrying to avoid duplicate messages.") from e

    record_sent_email(
        to_address=req.to, subject=req.subject, body=req.body,
        company_name=req.company_name, run_id=req.run_id,
        provider=provider, status="sent",
    )
    return {"status": "sent", "provider": provider}


class CRMPushRequest(BaseModel):
    company_name: str = Field(min_length=1, max_length=200)
    run_id: Optional[int] = None


@app.post("/crm/push", dependencies=[Depends(enforce_research_rate_limit)])
def crm_push_endpoint(req: CRMPushRequest):
    """Push the latest (or specified) research run for a company to HubSpot."""
    if not crm_configured():
        raise HTTPException(
            status_code=503,
            detail="HubSpot push is not configured. Set HUBSPOT_TOKEN in backend/.env to enable it.",
        )
    runs = get_recent_runs(limit=500)
    run = None
    if req.run_id is not None:
        run = next((r for r in runs if r.get("id") == req.run_id), None)
    else:
        name = req.company_name.strip().lower()
        run = next((r for r in runs if (r.get("company_name") or "").strip().lower() == name), None)
    if run is None:
        raise HTTPException(status_code=404, detail="No persisted research run found for this company")

    try:
        result = push_research(
            company_name=req.company_name,
            summary=run.get("summary") or "",
            lead_score=run.get("lead_score"),
            outreach=run.get("outreach"),
        )
    except CRMPushError as e:
        raise HTTPException(status_code=502, detail="CRM update could not be confirmed. Check your CRM before retrying to avoid duplicate records.") from e
    return result


@app.get("/integrations")
def integrations_status():
    """Which optional integrations are enabled — the UI uses this to show/hide buttons."""
    return {"email": email_configured(), "crm": crm_configured()}


# ------------------------------------------------------------------ streaming

def _jsonable(value: Any) -> Any:
    """Best-effort conversion of Pydantic models / anything else for JSON SSE."""
    model_dump = getattr(value, "model_dump", None)
    if callable(model_dump):
        try:
            return model_dump(mode="json")
        except Exception:
            pass
    return value


def _sse(payload: Dict[str, Any]) -> str:
    return "data: " + json.dumps(payload, default=str) + "\n\n"


@app.post("/research/agent/stream", dependencies=[Depends(enforce_research_rate_limit)])
def research_agent_stream(req: ResearchRequest, mode: str = "react"):
    """Stream real LangGraph pipeline events to the client via SSE.

    Event stages (JSON per `data:` line):
      start        -> {company_name, mode}
      <node name>  -> per-node update; tool events add {tool, tool_result, tool_ok},
                      clarify events add {clarify_candidates} (react mode only)
      degraded     -> react mode produced nothing usable, pipeline fallback running
      final        -> {result: <same shape as POST /research/agent>}
      error        -> {error}
    """
    name = req.company_name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="company_name is required")
    if mode not in ("react", "pipeline"):
        mode = "react"

    try:
        from agents.graph import agent_graph, run_agent
        if mode == "react":
            from agents.react_graph import react_agent_graph
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail="The research service is unavailable. Please retry shortly.",
        ) from e

    state = create_initial_state(name, req.icp)

    def event_stream():
        started = time.perf_counter()
        try:
            yield _sse({"stage": "start", "company_name": name, "mode": mode})

            # Fresh cache hit — skip the whole research pipeline
            if not req.refresh:
                cached = get_cached_research(name, icp=req.icp, mode=mode)
                if cached:
                    yield _sse({"stage": "cache_hit", "matched_name": cached.get("cache_matched_name")})
                    yield _sse({"stage": "final", "result": cached})
                    return

            graph = react_agent_graph if mode == "react" else agent_graph
            prev_trace_len = 0

            for chunk in graph.stream(state, stream_mode="updates"):
                for node_name, update in chunk.items():
                    if not isinstance(update, dict):
                        continue
                    state.update(update)

                    event: Dict[str, Any] = {"stage": node_name}
                    trace = update.get("tool_trace")
                    if isinstance(trace, list) and len(trace) > prev_trace_len:
                        last = trace[-1]
                        event["tool"] = last.get("tool")
                        event["tool_result"] = last.get("result")
                        event["tool_ok"] = last.get("ok")
                        prev_trace_len = len(trace)
                    if update.get("clarify_candidates"):
                        event["clarify_candidates"] = update["clarify_candidates"]
                    if update.get("lead_score") is not None:
                        event["lead_score"] = _jsonable(update["lead_score"])
                    if update.get("outreach") is not None:
                        event["outreach"] = _jsonable(update["outreach"])
                    if update.get("summary"):
                        event["summary_preview"] = str(update["summary"])[:200]
                    if update.get("error"):
                        event["error"] = "A research stage returned incomplete data."
                    yield _sse(event)

            result = dump_final_state(state, fallback_name=name)

            # React degraded to nothing usable — run the deterministic pipeline
            # as a final safety net (mirrors the non-streaming endpoint).
            degraded = mode == "react" and not result.get("summary") and not result.get("clarify_candidates")
            if degraded:
                yield _sse({"stage": "degraded"})
                result = run_agent(name, icp=req.icp)

            result["mode"] = "pipeline" if degraded else mode
            result["cache_hit"] = False
            _decorate_result(result, started, req.icp)

            try:
                run_id = save_research_run(result)
                if isinstance(run_id, int) and run_id > 0:
                    result["id"] = run_id
            except Exception:
                logging.getLogger(__name__).exception("Failed to persist streamed research run")

            try:
                store_research(result, icp=req.icp, mode=mode)
            except Exception:
                logging.getLogger(__name__).exception("Failed to store research cache entry")

            yield _sse({"stage": "final", "result": result})
        except Exception as e:
            logging.getLogger(__name__).exception("streaming research run failed")
            yield _sse({"stage": "error", "error": str(e) if APP_ENV == "test" else "Research was interrupted. Retry or switch to demo mode."})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
