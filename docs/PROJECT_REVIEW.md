# Implementation review

## Starting point

The repository already contained substantial local additions: a ReAct graph, streaming endpoints, SQLite history/cache/jobs, integration actions, and 125 passing backend tests. Work was built on that foundation. Pre-redesign UI and the old nested CI definition are retained under the ignored `.local/backups/` directory.

## Issues addressed

| Finding | Change |
| --- | --- |
| Generic Python `lib/` ignore rule also hid frontend streaming source | Scope the Python ignore rule; frontend source is now eligible for versioning |
| CI was nested under `sales-copilot/.github` | Add the runnable workflow at the Git repository root with correct monorepo paths |
| Provider configuration prevented no-key startup | Boot the demo without keys; validate readiness only at the live research boundary |
| Live data/actions were unauthenticated | Require a server-side workspace key; fail closed if absent |
| Fuzzy, company-only cache reused recommendations across contexts | Exact contextual cache keys including buyer profile, mode, model, and prompt version |
| Research evidence was discarded from final output/history | Retain source records, quality checks, traces, duration and run IDs |
| Model-selected scraping could reach internal services | Public-address validation, DNS pinning, verified TLS, bounded redirects and responses |
| Exported text could be interpreted as spreadsheet formulas | Escape formula-leading CSV cells |
| Tests could touch the local database and dotenv credentials | Isolate test databases and provide dummy credentials before imports |
| Truncated SSE could look successful; CRLF handling was incomplete | Buffer-safe framing, explicit final-event requirement, errors, deadline and cleanup |
| Clarification could fall through to another research attempt | Preserve ambiguity and present candidates instead of using the fallback |
| A live evaluation judge lacked source context | Include retained evidence and record the actual scorer used |
| Thin UI, no reproducible interview demonstration | New Relay workspace, three fictional scenarios, editable/exportable reports, quality lab, procedural 3D and accessible motion |
| Secondary screens and operational state accumulated in `App.tsx` | Lazy page modules, separate batch/quality hooks, shared research progress, shared graph-state factory; remove the unused strict configuration loader |
| One failed job-status request discarded successful updates and stopped polling | Preserve fulfilled updates and retry pending jobs with bounded backoff |
| Disconnect could be followed by a late response restoring live data | Abort requests and reject stale completion before changing UI state |
| Request headers disappeared when supplied as `Headers` or tuples; caller cancellation removed deadlines | Normalize headers and share deadline/cancellation logic for JSON and CSV |
| Short desktop windows clipped the sidebar's workspace settings | Scrollable sidebar and a compact layout below 800 px height |
| Page opacity animation temporarily reduced text contrast | Use short transform transitions while retaining full text contrast |
| SMTP continued after a failed TLS negotiation | Require verified STARTTLS before login or sending, with an offline regression test |
| Integration failures exposed provider response text | Return actionable generic failures without raw provider details |

## Next integration stage

The subsequent UI pass adds the About Relay story, procedural research folio, premium report views, source-specific citation navigation, and next-step actions. The report is loaded on demand and demo examples are reused in memory. UI response normalization handles incomplete saved/provider output. Browser coverage includes partial responses, service-error retry, mobile source focus, lower-page actions, and accessibility checks; this is not a substitute for live-provider or deployment load testing.

1. Privately configure the workspace key, OpenRouter model/key, and Tavily key. NewsAPI is optional.
2. Run a small live evaluation set, including ambiguous companies, thin evidence, provider failures, and profile mismatches. Inspect each cited claim manually.
3. Record measured latency, actual token/provider costs, and quality metrics before setting a model default or writing performance resume bullets.
4. Verify the container deployment, domain/TLS, data backup/restore, quotas, and monitoring on the selected host.
5. Add durable workers, per-user auth, PostgreSQL, and shared quotas if expanding beyond the single-workspace deployment described in the architecture document.

Email and HubSpot are optional final integrations. Their services and UI controls exist, but no external emails or CRM records were sent during implementation.
