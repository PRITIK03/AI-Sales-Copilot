# Architecture and engineering decisions

## Request flow

```mermaid
flowchart TD
    UI[React + TypeScript workspace] --> Proxy[Same-origin Vite / Nginx proxy]
    Proxy --> API[FastAPI request boundary]
    API --> Demo[Public fictional fixture replay]
    API --> Auth[Workspace bearer-key verification]
    Auth --> Cache[Company + ICP + mode + model + prompt-version cache]
    Cache -->|Miss| Agent[Bounded LangGraph tool-calling loop]
    Agent --> Search[Tavily + optional NewsAPI]
    Agent --> Scrape[DNS-pinned public-page fetch]
    Search --> Outputs[Classify / summarize / score / draft]
    Scrape --> Outputs
    Agent -->|Unusable result| Fallback[Deterministic pipeline]
    Fallback --> Outputs
    Outputs --> DB[SQLite: sources, quality, traces, history, jobs]
    Outputs --> Stream[SSE stage events + final research result]
    Stream --> UI
    UI -->|Explicit human approval| Actions[Optional email / CRM actions]
```

## AI engineering

The live system supports a ReAct-style tool-calling graph and a deterministic graph. A step cap limits tool selection; tool and model timeouts/retries bound individual calls. Search and news can run concurrently in the deterministic pipeline. Pydantic validates structured scores and outreach. Clarification candidates stop the fallback rather than silently researching the wrong company.

Retrieved content and company/profile strings are untrusted data. Prompt instructions establish this boundary; they cannot guarantee prompt-injection immunity. The network tool also enforces a real capability boundary: HTTP(S), standard ports, public DNS addresses only, TLS hostname verification, IP pinning, redirect revalidation, and a 2 MB decoded-response cap. DNS resolution still uses the operating system resolver. Infrastructure egress controls remain valuable defense in depth.

Source IDs, titles, URLs, excerpts, publication dates when provided, and source kinds survive graph serialization and database persistence. The UI exposes them next to the summary. Source presence is not proof of claim accuracy. A lead score is a model recommendation, not a calibrated conversion probability.

Quality checks measure evidence availability, summary presence, explained scores, a complete draft, and pipeline errors. The live evaluation harness can use a model judge with source context; its heuristic fallback does not establish factuality. Keep golden cases, human labels, and rubric revisions together before reporting accuracy.

## Cache correctness

The original fuzzy company-name cache could reuse a recommendation from another customer profile or similarly named company. The new cache hashes canonical company + buyer profile + requested mode + model + prompt version. Only legal company suffixes are normalized away. Lookup uses the primary-key index. Errors, clarifications, and empty summaries are not cached. Legacy cache records remain on disk but are not reused.

## Frontend and motion

The application uses React/TypeScript, a typed client, incremental POST SSE parsing, structured error states, an error boundary, and locally bundled fonts. Three.js loads separately from the application. Its renderer caps pixel density, stops drawing while hidden/offscreen or paused, respects reduced motion, and disposes GPU resources. A CSS fallback keeps the workspace usable without WebGL.

The design focuses motion on the signal network, a restrained spring-based demo action, state feedback, and page transitions. Keyboard users get a skip link, visible focus, labeled forms, arrow-key research tabs, and a search shortcut. Mobile layouts preserve the research flow and collapse navigation.

Batch research, quality checks, workspace settings, the prospect library, and quick search load as separate modules. Research progress has one shared stage definition. `useBatchResearch` and `useQualityLab` keep operational state independent of the current screen. Batch polling retains successful results when another job fails to refresh and retries with a capped backoff. Case-insensitive shortlist deduplication matches the API. Quality checks reveal completed cases even when another reference case is unavailable.

The request client shares header handling, a 15-second deadline, cancellation, and error parsing across JSON and CSV requests. Disconnect invalidates pending live research, history, exports, job submissions, and polling before clearing live data. This prevents late responses from restoring data to a disconnected tab. It does not cancel work already running on the backend. The graph runners and streamed endpoint share a factory that creates independent state for each research run.

## Security and persistence

The authentication model is deliberately one trusted workspace, using a server-configured bearer key. Demo routes are public and never invoke paid providers. All live data and action endpoints require the key; a missing configuration fails closed. Keys are compared in constant time and the UI keeps the workspace key in memory. There are no user accounts, tenant boundaries, or role-based permissions.

SQLite uses WAL and a busy timeout. Additive schema migrations retain older runs. Tests use per-test databases. The browser receives sanitized operational errors and request IDs; provider exceptions are not API error messages. CSV cells with formula prefixes are escaped. CORS is explicitly configured; it is not used as authentication.

SMTP requires a certificate-verified STARTTLS upgrade before authentication or delivery; unsupported TLS fails closed. Email and CRM failure responses omit raw provider details and tell the user to check the provider before retrying an uncertain external action. These integrations are optional and remain unvalidated against real accounts.

## Deployment limits

This implementation targets a single process and a single workspace. It is not yet a horizontally scaled SaaS service.

| Area | Current behavior | Next step when needed |
| --- | --- | --- |
| Jobs | FastAPI background tasks; job records persist, execution is not durable across process restarts | Redis/Celery or a durable worker queue, job leases, retry policy, dead-letter handling |
| Database | SQLite WAL on a persistent volume | PostgreSQL + migrations when adding concurrent users/workers |
| Rate limiting | Thread-safe in-memory limits per server process | Shared Redis quotas per authenticated user/workspace |
| Authentication | One bearer key, one trusted workspace | OIDC sign-in, server sessions, tenant-scoped queries and RBAC |
| Cancellation | Client disconnect stops consuming the stream | Cooperative cancellation propagated to graph/tool/provider calls |
| Email delivery | Explicit review and send; provider result recorded | Idempotency keys, delivery webhooks and durable send queue before broader rollout |
| Observability | Request IDs, server timing, pipeline runtime, tool traces, optional LangSmith | Central structured logs, metrics, alerting, retention and redaction policies |
| Model quality | Source retention, golden-case harness, honest structural checks | Human-labeled holdout set, citation support/abstention metrics, model comparisons, p50/p95 latency and measured token cost |

Add technologies to solve these concrete constraints, rather than to increase the stack's size. Before a public launch, validate real providers, container startup, TLS, backup restore, workload limits, and failure recovery. No live quality, load, or delivery claims should be made from the fixture demo.
