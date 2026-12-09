# Relay · developer guide

For the HTTPS production stack, follow [Deploy Relay](../docs/DEPLOYMENT.md).

The application has two separate paths:

1. **Live (default):** authenticated single-workspace research using OpenRouter and Tavily, with optional NewsAPI, email, CRM, and tracing providers.
2. **Product walkthrough:** public fictional fixtures, opened with **Try a sample**; no external API calls or server-side research writes.

## Local development

Python 3.10+ and Node 22.12+ are required. Use an isolated virtual environment; the legacy `_pydeps` folder is disabled unless `USE_VENDORED_DEPS=1` is explicitly set.

```powershell
cd backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements-dev.txt
.venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

The UI is at http://localhost:5173, development API documentation at http://127.0.0.1:8000/docs. Vite forwards `/api/*` to the backend without the `/api` prefix. All browser requests use this same-origin route, including production Nginx.

## Enable live research later

Copy `backend/.env.example` to `backend/.env` only if the latter does not already exist. Preserve existing credentials. Configure these variables privately on the server:

| Variable | Purpose |
| --- | --- |
| `APP_API_KEY` | Minimum 32-character private workspace key; protects live research, history, jobs, exports, and integrations |
| `OPENROUTER_API_KEY` | Language model access |
| `OPENROUTER_MODEL` | Explicit model selection; default `openrouter/free`, availability/behavior is provider-dependent |
| `TAVILY_API_KEY` | Web search |
| `NEWSAPI_KEY` | Optional news search; absence does not block live research |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional email delivery; SMTP variables are an alternative |
| `HUBSPOT_TOKEN` | Optional CRM write access |
| `ALLOWED_ORIGINS` | Explicit comma-separated browser origins |
| `DB_PATH` | SQLite file location; parent directories are created automatically |

Generate the workspace key with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Restart the backend after configuration changes, then enter **only the workspace key** in the UI's Workspace setup. The UI holds this key in memory, not local/session storage. Provider keys never go in frontend variables. Research actions can spend provider credits. Email sends require reviewing the recipient and draft and explicitly submitting it.

The public `/capabilities` endpoint only reports configuration booleans; a configured provider has not necessarily been tested successfully.

## Commands

```powershell
# From backend
.venv/Scripts/python.exe -m pytest tests/ -q
.venv/Scripts/python.exe -m pip check

# From frontend
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
npm audit
npm run demo:record  # with local servers running; saves media under .local/demo/

# From the repository root
python scripts/check_repository.py
```

Browser tests can start their own servers. The backend command auto-detects the local `.venv`; on CI it uses the installed Python. They test demo research, evidence, editing/export, customer-profile changes, unknown-company errors, live-mode gating, mobile navigation, reduced motion, and automated WCAG checks. Automated accessibility checks supplement, not replace, human review.

Linux CI runs Firefox with a virtual X display and Mesa software graphics so the WebGL pause/resume tests exercise the renderer. A graphics preflight fails early if WebGL2 is unavailable; the tests are not skipped. Chromium and WebKit keep headless launches. This follows [Playwright's Linux CI display guidance](https://playwright.dev/docs/ci#running-headed). Software-rendered CI results verify behavior, not hardware GPU performance.

Tests isolate databases and replace provider credentials with dummy values. They must not write to a developer's real research history. `requirements.in` documents dependency constraints; `requirements.txt` pins the runtime dependency tree from the tested environment. Refresh pins intentionally and rerun the full suite.

## Live evaluation (opt in; costs API credits)

```powershell
cd backend
.venv/Scripts/python.exe evals/run_evals.py --case saas_company_with_icp
.venv/Scripts/python.exe evals/run_evals.py --heuristic
```

**Both commands run live research.** `--heuristic` skips only the additional judge-model calls. The judge receives retained source records; outputs record which scorer was used. Heuristics assess surface structure and are not a factuality metric. The UI's Quality lab instead runs cost-free fixture completeness checks.

## API map

| Boundary | Routes |
| --- | --- |
| Public | `GET /health`, `GET /capabilities`, `GET /demo/catalog`, `POST /demo/research`, `POST /demo/research/stream` |
| Workspace key required | `/research`, `/research/agent`, `/research/agent/stream`, `/research/agent/async`, `/research/bulk`, `/research/history`, `/research/export.csv`, `/jobs`, `/jobs/{id}`, `/outreach/feedback`, `/outreach/send`, `/crm/push`, `/integrations` |

Authenticate live routes using `Authorization: Bearer <APP_API_KEY>`. Without a configured key they fail closed. Demo endpoints are rate limited separately. `APP_ENV=test` bypasses workspace auth for offline tests only; never set it on a public service.

Live SSE events reflect graph updates. The demo stream deliberately paces a fixture replay and labels it as demo. The client rejects malformed/truncated streams, bounds buffered data, imposes a deadline, and cleans up its reader on cancellation. Stopping a browser stream is not a guarantee of cancellation of an in-flight provider request.

## Containers

```bash
docker compose up --build
```

Compose 2.24+ is required for optional `env_file`. Demo mode works without an env file. The browser connects to http://localhost:5173. Only Nginx is published, bound to loopback; the backend remains inside the Compose network. Both containers use unprivileged users, and SQLite lives in a named volume. Nginx serves the app and forwards SSE without buffering. Production docs are disabled; the CSP allows inline styles for Motion but not inline scripts.

For an internet-facing deployment, configure a real hostname, HTTPS termination, explicit origins, the workspace key, egress controls, persistent-volume backups, monitoring, and provider budgets. Do not expose the development server. Docker execution has to be verified on a machine with Docker installed.

## Assets and source control

The studio uses an original procedural Three.js ribbon, SVG prospect artwork, scroll reveals, pointer-responsive artwork, and a shared motion control. The signal desk reads actual demo responses and exposes evidence, signals, scoring, and drafts. Secondary screens load on demand; batch research previews unique names and reports individual job progress. No external 3D models or videos are loaded. Manrope and DM Sans are bundled locally via Fontsource (OFL); Lucide icons and Motion/Three.js use their package licenses. See [design references](../docs/DESIGN.md).

`.local/` holds generated screenshots, recordings, preview databases, and pre-edit backups. It is ignored, along with `.env*` (except safe examples), `node_modules`, Python environments, caches, database journals, raw media, and build output. Run the repository guard before staging. A `.gitignore` does not remove secrets already present in Git history; history rewriting/rotation is a separate task if an exposure is identified.
