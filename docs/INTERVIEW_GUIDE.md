# Interview walkthrough

## A concise introduction

“I built an AI sales research workspace that turns company evidence into a research brief, an explained lead score, and an outreach draft. The core engineering challenge was making a tool-calling workflow inspectable and reliable: retaining sources, validating outputs, bounding tool use, isolating cached recommendations by buyer context, and keeping human approval before external actions.”

## Three-minute demo

1. Open the app and select **Try a sample**. State upfront that Meridian is fictional and the demonstration is an offline fixture replay. Live research is the default workspace mode; sample results are explicitly labeled.
2. Explain the workflow: evidence gathering, signal classification, synthesis, scoring, outreach. Open **Evidence** and distinguish a hiring vacancy from a completed hire or confirmed purchase intent.
3. Open **Your ideal customer**, enter `Logistics` as the industry, and rerun Meridian. Its illustrative score drops from 87 to 67. Explain that demo scoring is a transparent rule, while live scoring is an LLM assessment using the complete profile.
4. Inspect **Northstar**, which has weak evidence and recommends waiting. Explain why abstention is more useful than a confident-looking invented signal.
5. Edit the outreach draft, export the brief, and inspect **Run details**. Clarify that completeness checks are not an accuracy percentage. Open **Quality lab** and run all three sample cases.

## Technical questions to prepare for

For a visual introduction, scroll to **Follow the signal** and select **Fit**. Switch from Meridian to Northstar to show how strong and weak fixture evidence produce different recommendations. Open the full brief to continue. Explain that this desk is backed by the demo API and is labeled as fictional data.

| Question | Concrete answer |
| --- | --- |
| Why LangGraph? | It makes tool selection, state transitions, a bounded loop, and fallback behavior explicit and testable. A deterministic pipeline remains useful when a model's tool support is unreliable. |
| Is this RAG? | It retrieves web evidence and conditions generation on it. It is not a vector-database RAG implementation, and I would not claim that it is. |
| How do you prevent hallucination? | Retain sources, constrain prompts, validate structured output, handle weak evidence, and require human review. These reduce risk; they do not eliminate hallucination. A labeled evaluation set is the next validation step. |
| Why not a vector database now? | Current requests gather short, per-company evidence. Indexed context caching solves repeat requests; embeddings would be justified for a larger persistent document corpus or semantic retrieval requirement. |
| What cache bug did you fix? | Company-only caching mixed recommendations across customer profiles. Keys now include company, ICP, mode, model, and prompt version. Similar company names are not fuzzy-merged. |
| How is streaming implemented? | Fetch a POST-based SSE response, decode incremental UTF-8 chunks, handle split CRLF/LF frames, surface stage events, and require a final result. Abort and finally-block cleanup prevent stuck client readers. |
| What async-state bug did you fix? | A late response could restore live data after disconnect. Disconnect now cancels pending requests, and completion handlers check cancellation before updating state. Browser regressions simulate a transport that still resolves after cancellation. Server-side work may still finish; cancellation is not a rollback. |
| Why split the frontend into modules? | Batch, quality, settings, library, and quick search load when opened. Feature hooks keep job and quality state alive across navigation. Shared request and progress logic avoid inconsistent deadlines, headers, and stage labels. The initial transfer-size saving is modest and measured in the build output. |
| How do batch failures behave? | Polling settles each request separately, keeps successful results, and retries failed status checks with capped backoff. One unavailable job cannot hide another company's completed brief. |
| How did you balance animation and performance? | One lazy-loaded WebGL scene uses measured frame delivery to adjust its resolution and render schedule. Drawing pauses during scrolling and offscreen. Static SVG card geometry replaces masked CSS faces; pointer effects move the art without rotating text or rerendering React. I measured browser-specific bottlenecks and retained reduced motion and a WebGL fallback. The Windows WebKit port still needs further performance work; I would not claim universal 60 fps. |
| What makes scraping safer? | Validate every destination, block non-public IPs, pin the validated address, verify TLS against the original hostname, recheck redirects, and cap response size. |
| What did your full-stack internships contribute? | Explain your own experience with API contracts, forms and async state, responsive UI, persistence, deployment, tests, and debugging. Connect it to these concrete implementation decisions. |
| How would this scale? | First measure bottlenecks. Add a durable job queue and shared quotas, then PostgreSQL and tenant-scoped authentication when introducing more users or replicas. |
| Does feedback train the system? | No. It is recorded for review and later evaluation. An actual learning loop would need curation, a training or prompt-optimization process, holdout evaluation, and controlled rollout. |

## Resume bullets you can defend

- Built a React/TypeScript and FastAPI sales research workspace with a bounded LangGraph tool-calling agent, structured scoring, evidence inspection, and human-reviewed outreach.
- Implemented streaming progress, context-specific caching, source persistence, API access controls, SSRF-resistant fetching, and automated backend/browser regression checks.
- Created an API-key-free interactive demo with an original Three.js visualization, responsive layouts, reduced-motion support, and inspectable quality checks.

Only add performance, accuracy, cost-saving, or user-scale numbers after measuring them under a documented workload. Use actual test counts from the current test run, not a permanently hardcoded resume claim.


## Workspace interaction example

Open **Prospect library** after researching Meridian and Northstar. Sort by fit score, combine a metadata search with the **Fit score 70+** filter, then reset the empty result. Press `/` outside a text field to find a saved brief or navigate to a workspace action. Explain that these are client-side operations over loaded records, not additional LLM calls. The controls load on demand and preserve keyboard focus, error recovery and native browser scrolling.
