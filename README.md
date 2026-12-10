![Relay masthead: an animated signal orbit beside the words “A little signal. A real connection.”](docs/readme/relay-masthead.svg)

# Relay

### Sales research with receipts.

Most outreach starts with a name and a guess. Relay starts with what changed at the company, shows the evidence behind its recommendation, and leaves the final message in your hands.

**React + TypeScript** for the workspace · **FastAPI + LangGraph** for research · **SQLite** for durable briefs

[Walk through the product](#the-workspace) · [Run it locally](#run-relay) · [See the engineering](#under-the-hood) · [Deploy it](docs/DEPLOYMENT.md)

![Relay research workspace with an interactive three-dimensional signal sculpture and company search](docs/readme/01-studio.jpg)

<sub>Actual interface, captured locally. The sample companies shown below are fictional.</sub>

---

## The workspace

**01 / Follow the signal**

A company name opens a trail: public evidence, possible buying signals, an explained fit assessment, and a draft you can edit. The signal desk lets you move between those steps without losing the thread.

![Relay signal desk connecting evidence, signals, opportunity fit, and outreach](docs/readme/02-signal-desk.jpg)

**02 / Challenge the brief**

The report keeps citations, source excerpts, fit reasoning, and outreach together. A score is a recommendation to investigate; the brief shows what supports it and what remains unknown.

![Relay research brief showing source records, cited signals, and an explained opportunity score](docs/readme/03-research-brief.jpg)

**03 / Keep the context**

The prospect library holds saved briefs in one place. Search by company, industry, or region; filter live and sample results; sort by fit or recency; reopen the evidence when it is time to act.

![Relay prospect library with search, filters, source counts, and saved research](docs/readme/04-library.jpg)

**04 / Work a shortlist**

Paste up to 50 company names. Relay removes duplicate names, previews the queue, and keeps completed briefs available even when another job's status cannot be refreshed.

![Relay batch research screen showing a shortlist preview and research queue](docs/readme/05-batch.jpg)

**05 / Make quality visible**

The quality lab runs three fictional reference cases and exposes each completeness check. It measures whether the brief has the expected parts; it does **not** claim to verify every fact in a model response.

![Relay quality lab showing three inspectable reference cases and their completeness checks](docs/readme/06-quality.jpg)

---

## Under the hood

```text
company + buyer profile
        ↓
search and public-page evidence
        ↓
bounded LangGraph tool loop → deterministic fallback
        ↓
signals → cited brief → explained fit → editable outreach
        ↓
SQLite history · contextual cache · export
```

| Decision | What it solves |
| :--- | :--- |
| Retain source excerpts and URLs | Lets a person inspect the basis for a claim. |
| Bound the agent and keep a fallback pipeline | Prevents open-ended tool loops and preserves a path when tool calling fails. |
| Cache by company **and** buyer context | Prevents a score for one ideal customer profile from leaking into another. |
| Stream stage events | Shows progress while research is running; the client rejects incomplete streams. |
| Protect live routes and public-page fetches | Uses a workspace key, rate limits, public-address checks, and pinned DNS resolution. |
| Require human review for external actions | Drafts can be edited; optional email and CRM actions need an explicit user step. |

The frontend loads secondary screens when opened. Its Three.js scene pauses while scrolling or offscreen, adjusts its rendering budget, respects reduced motion, and has a WebGL fallback. The full stack includes Docker Compose, Nginx, Caddy HTTPS configuration, and [GitHub Actions checks](.github/workflows/ci.yml) for backend, browser, accessibility, and container behavior.

The [architecture notes](docs/ARCHITECTURE.md) explain the tradeoffs. The [interview walkthrough](docs/INTERVIEW_GUIDE.md) gives a concise way to demonstrate the AI and full stack decisions.

---

## Run Relay

**Python 3.10+ and Node 22.12+** are required. The sample walkthrough needs no provider keys.

In one terminal, from the repository root:

```powershell
cd sales-copilot/backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements-dev.txt
.venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

On macOS or Linux, use `.venv/bin/python` in place of `.venv/Scripts/python.exe`.

In a second terminal, again from the repository root:

```powershell
cd sales-copilot/frontend
npm ci
npm run dev
```

Open **http://127.0.0.1:5173** and choose **Try a sample**. Meridian, Arcwell, and Northstar are clearly labeled fictional cases; the sample path makes no paid provider calls. For live research, set a private workspace key, OpenRouter, and Tavily on the backend, then connect in **Workspace setup**. See the [developer guide](sales-copilot/README.md) for the exact environment variables and commands.

---

## Built to be inspected

The repository has isolated backend tests, frontend unit tests, browser flows across Chromium, Firefox, and WebKit, and a production container smoke check. The [deployment guide](docs/DEPLOYMENT.md) covers HTTPS, secrets, storage, backups, and the remaining steps before serving real users.

Relay currently targets **one trusted workspace**. The sample uses fixtures; its scores are illustrative, and completeness checks are not a measure of factual accuracy. Live provider quality and production workload limits need validation with real credentials and a defined evaluation set.

**Evidence first. Your judgment, always.**
