# Relay · AI Sales Copilot

An evidence-led sales research workspace built with React, TypeScript, FastAPI, and LangGraph. Research a company, inspect its sources and buying signals, review the opportunity score, then edit and export an outreach draft.

**Start here:** [Setup and commands](sales-copilot/README.md) · [Architecture and tradeoffs](docs/ARCHITECTURE.md) · [Interview walkthrough](docs/INTERVIEW_GUIDE.md) · [Implementation review](docs/PROJECT_REVIEW.md)

**Deploy:** [HTTPS deployment guide](docs/DEPLOYMENT.md) — Docker Compose, Caddy, persistent storage, and production smoke checks.

## What you can demonstrate

- A complete, API-key-free interactive demo with three explicitly fictional prospects, including a weak-evidence case that recommends waiting.
- A responsive research workspace with an original Three.js signal network, Motion transitions, editable drafts, source inspection, exports, and a quality lab.
- A bounded LangGraph research agent: tool selection → evidence gathering → signal classification → summary → structured scoring → outreach. Deterministic pipeline fallback when tool calling fails.
- POST-based server-sent events, request cancellation, error states, source persistence, context-specific caching, and live background/bulk jobs.
- A protected single-workspace API, public demo endpoints, DNS-pinned public-page fetching, formula-safe CSV export, and isolated automated tests.

## Run the demo

Use Python 3.10+ (3.12 for Docker/CI) and Node 22.12+. No provider keys are needed for the demo.

```powershell
# Terminal 1, from the repository root
cd sales-copilot/backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements-dev.txt
.venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000

# Terminal 2, from the repository root
cd sales-copilot/frontend
npm ci
npm run dev
```

Open http://localhost:5173 and select **Try a sample** to explore without provider keys, or connect your workspace for live research. On macOS/Linux, use `.venv/bin/python` instead of `.venv/Scripts/python.exe`.

Alternatively, with Docker Compose 2.24+:

```bash
cd sales-copilot
docker compose up --build
```

## Quality and scope

CI is defined at the repository root in `.github/workflows/ci.yml`. It checks repository hygiene, backend regressions/security, frontend stream handling, production build, and user flows/accessibility in Chromium, Firefox, and WebKit. Tests do not need real credentials.

This is a **hardened single-workspace portfolio application**, not a claim of independently audited enterprise readiness. The demo uses fixtures, the lead score is not a purchase probability, and completeness checks are not model accuracy. Live provider quality, production infrastructure, load testing, and delivery integrations require separate validation. See [deployment limits](docs/ARCHITECTURE.md#deployment-limits).

Environment files, dependencies, caches, local databases, recordings, downloads, and raw 3D/media assets are ignored. Small procedural graphics and source code are versioned; no paid assets are required.
