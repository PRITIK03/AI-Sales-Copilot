# AI Sales Copilot

A FastAPI + React app where you enter a company name and get back a
research summary, a lead score, and a draft outreach email — generated
by an LLM using web search, news, and website scraping.

## Quick start

```bash
# Backend
cd sales-copilot/backend
cp .env.example .env
# Edit .env with your API keys (OpenRouter, Tavily, NewsAPI)
pip install -r requirements.txt
uvicorn main:app --reload
# Verify: http://127.0.0.1:8000/health

# Frontend (in a separate terminal)
cd sales-copilot/frontend
npm install
npm run dev
# Open: http://localhost:5173
```

## Architecture

```
                    ┌─────────────────────────────────┐
                    │            Frontend             │
                    │  (Vite + React + TS + Tailwind) │
                    │  Toggle: Quick Research / Agent │
                    └──────────────┬──────────────────┘
                                   │ HTTP POST /research | /research/agent
                                   ▼
                    ┌─────────────────────────────────┐
                    │          FastAPI Backend        │
                    │         (main.py, v0.3.0)       │
                    └─┬─────────────────────────┬─────┘
                      │ POST /research          │ POST /research/agent
                      ▼                         ▼
            ┌────────────────────┐    ┌──────────────────────────┐
            │  Manual pipeline   │    │   LangGraph Agent        │
            │  (Week 1)          │    │   (Week 2)               │
            └────────────────────┘    └──────────────────────────┘
                                      START → research_node → ───┐
                                                                    │
                                      ┌──────────────────────────┐  │
                                      │  should_continue_edge    │  │
                                      │  (conditional routing)   │  │
                                      │  scrape if data is thin  │  │
                                      └────────────┬─────────────┘  │
                                                   │                │
                                                   ▼                │
                                          summarize_node             │
                                                   │                │
                                                   ▼                │
                                            score_node →            │
                                                   │                │
                                                   ▼                │
                                           outreach_node            │
                                                   │                │
                                                   ▼                │
                                               END ─────────────────┘

                    ┌────────────────────┐
                    │     Tools Layer    │
                    ├────────────────────┤
                    │ search_company     │ (Tavily web search)
                    │ get_company_news   │ (NewsAPI)
                    │ scrape_website     │ (requests + BeautifulSoup)
                    │ └─→ LangChain       │ (StructuredTool wrappers)
                    └────────────────────┘
                    ┌────────────────────┐
                    │   LLM Service      │
                    │  (OpenRouter)      │
                    │  call_llm()        │
                    │  get_langchain_   │
                    │  _chat_model()    │
                    └────────────────────┘
```

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| POST | `/research` | Manual pipeline: search → news → scrape → summarize |
| POST | `/research/agent` | LangGraph pipeline: research → (scrape?) → summarize → score → outreach |
| GET | `/research/history` | Last 20 persisted research runs from SQLite |

### Request (both research endpoints)
```json
{ "company_name": "Tesla" }
```

### Response `/research`
```json
{ "summary": "Tesla Inc. is an automotive..." }
```

### Response `/research/agent`
```json
{
  "company_name": "Tesla",
  "summary": "Tesla Inc. is an automotive...",
  "lead_score": {
    "score": 85,
    "reasoning": ["Tesla deployed a 500 MWh Megapack in Texas...", "..."],
    "recommended_action": "call"
  },
  "outreach": {
    "subject": "Texas Megapack deployment...",
    "body": "Saw the news about the 500 MWh Megapack...",
    "tone": "call"
  },
  "research_attempts": 1,
  "error": null
}
```

## How it works

**Two research modes:**
- **Quick Research** (`/research`) — straightforward sequential pipeline from Week 1: search Tavily, fetch NewsAPI headlines, scrape top result URLs, summarize via LLM.
- **Run with Agent** (`/research/agent`) — LangGraph state machine that intelligently chains the same tools:

  1. `research_node` — calls search + news tools, records findings
  2. `should_continue_edge` — checks if data is thin (fewer than 2 search results AND no news, with attempt cap at 2)
  3. `scrape_node` — if needed, scrapes the top search result's URL
  4. `summarize_node` — LLM condenses all signals into a structured summary
  5. `score_node` — structured output (`LeadScore` Pydantic model) with cited reasoning
  6. `outreach_node` — structured output (`OutreachEmail`) shaped by the recommended action

  The graph always terminates — `research_attempts` is capped at 2 as a safety guardrail against infinite loops.

**Structured outputs:** `score_node` and `outreach_node` use LangChain's `with_structured_output(method="json_mode")` when the model supports it (paid models), with a robust manual JSON-p parsing fallback for free-tier models.

**Observability:** LangSmith tracing is enabled via env vars — every graph run is traced for debugging.

**Persistence:** Each agent run is saved to SQLite (`research_runs.db`) with inputs, results, and errors.

## Testing

```bash
cd sales-copilot/backend
pytest tests/ -v
```

- `tests/test_tools.py` — mocks all 3 tools' network calls; tests success, empty input, API exceptions, timeouts, HTTP errors, and incomplete/invalid responses (no live network calls).
- `tests/test_nodes.py` — tests `should_continue_edge` routing logic and `research_node` attempt tracking with pure state dicts (no LLM calls).

Throwaway verification scripts (run manually, not part of test suite):
- `test_llm_throwaway.py` — verifies OpenRouter connectivity
- `test_tools_throwaway.py` — verifies all 3 tools against live APIs
- `agents/test_graph_throwaway.py` — full graph run on Tesla + thin-data company

## API keys — where to sign up

| Key | Link | Notes |
|-----|------|-------|
| OPENROUTER_API_KEY | https://openrouter.ai/ | Uses `openrouter/free` model by default |
| TAVILY_API_KEY | https://tavily.com/ | Free tier: 1,000 credits/month |
| NEWSAPI_KEY | https://newsapi.org/ | Free tier: 100 requests/day |
| LANGCHAIN_API_KEY | https://smith.langchain.com/ | Optional — enables LangSmith tracing |

## Known limitations

- **Free-tier model latency**: Each `/research/agent` run takes 20–40s due to sequential LLM calls (no parallel execution in the current graph structure).
- **No authentication**: Anyone with backend access can invoke research. Not suitable for production without adding auth (Week 3+ enhancement).
- **SQLite concurrency**: Uses WAL mode but is not designed for high-concurrency write scenarios. Fine for single-user/demo use.
- **Scraper limitations**: Does not render JavaScript; capped at ~3k characters of extracted text. Non-HTML pages may not produce useful content.
- **Free OpenRouter model**: May occasionally be unavailable or rate-limited. The app gracefully degrades via error states rather than crashing.
- **NewsAPI recency**: Free tier returns articles only from the last ~30 days.

## Future work (not in scope)

- MCP server integration (deferred per mentor feedback)
- vLLM self-hosted inference (deferred per mentor feedback)
- User authentication & session management
- Parallel tool execution within the LangGraph for faster runs
- Docker deployment
