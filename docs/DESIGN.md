# Visual system and references

Relay is a sales research workspace, designed around connecting evidence to a next action. Its direction is a signal studio: a dark sculptural opening, tactile illustrations, and bright, readable research surfaces. The focal point is an original iridescent ribbon following a closed knot, with three satellites representing evidence, opportunity, and outreach. No stock 3D model, video backdrop, or image pack is required.

The system uses Manrope for display and DM Sans for application content. Ink `#25263c`, iris `#b7a8ff`, coral `#ffa98d`, mint `#a7ead1`, pearl `#f4f3f9`, and violet actions `#5143d9` form one palette. A persistent navigation rail, one primary research form, and four report sections keep the workflow legible. The studio presentation lives in `frontend/src/studio.css`; application controls and report layouts remain in `index.css`.

## Interactions

- **Research lens:** selecting Evidence, Opportunity, or Outreach changes the caption and satellite emphasis. It explains the workflow; the decorative sculpture is not live data.
- **Signal desk:** a source → signals → fit → draft map reads `/demo/research` when it first approaches the viewport. Company switching uses backend fixtures; requests are cancellable, timed out, and retryable. Opening a full brief enters the existing research workflow.
- **Depth:** prospect illustrations use original SVG geometry with spring cursor tilt on the artwork only. Text stays on a flat surface, and a fixed highlight moves by transform. They do not add WebGL contexts.
- **Scroll:** cards and the signal desk reveal on entry, and a progress line follows page position. The large background layers remain stationary. There is no forced snapping or scroll hijacking.
- **Motion control:** the system preference sets the initial state. A shared toggle pauses ambient motion, entrances, hover transforms, and smooth anchor scrolling. Preferences stay in memory. Interactive content remains usable without motion.

References supplied by the user were inspected for interaction direction:

- [SmoothUI magnetic button](https://smoothui.dev/docs/components/magnetic-button): the restrained cursor-following action, touch suppression, and reduced-motion behavior informed the independently implemented demo button.
- [Kokonut UI](https://kokonutui.com/): coherent AI tool/status interactions and action-oriented components informed the research flow.
- [Skiper UI](https://skiper-ui.com/), [Animata](https://animata.design/), and [Hover.dev](https://www.hover.dev/): references for tactile interaction and dimensional motion. No premium component source was copied.
- Cult UI and Eldora UI were not accessible through the research tool during implementation; no implementation claims are based on their contents.

Implemented with React, Motion, Three.js, and Lucide. Library components were not indiscriminately installed. The custom visuals use project-owned code, fonts are served locally, and generated previews/recordings stay in ignored `.local/` storage.

The 3D renderer is dynamically loaded and begins with a 1.5 pixel ratio and a 650,000-pixel drawing-buffer budget. Sustained smooth frame delivery permits a ratio up to 2 and 1.2 million pixels; overload reduces the budget to a ratio of 1 and 300,000 pixels. The highest tier targets 60 fps during pointer interaction and 30 fps at rest; the lowest targets 30/12 fps. These are scheduling limits, not guaranteed frame rates. Downgrades persist for the scene's lifetime to avoid oscillating image quality. Low quality also removes background decoration, large shadows and ambient fragment motion, and uses solid dark hero/form surfaces. GPU selection uses the browser default. Pointer input controls the sculpture's pose and lighting with frame-rate-independent damping. The loop stops while scrolling, hidden/offscreen, or paused and disposes geometry, materials, and the environment map on unmount. Three.js RoomEnvironment provides studio reflections. Initialization failure or context loss leaves a CSS sculpture visible.

`npm run demo:record` exports the current interface, card hover sequence, signal desk, and research workflow to the ignored `.local/demo/` folder. Source graphics remain small and reproducible; generated recordings stay local.

## Lower-page and report system

The About Relay section explains the product's purpose and approach without invented customers, revenue, or company credentials. A layered research folio mounts as it approaches the viewport, with restrained pointer depth and a one-time line reveal. The closing section returns visitors to research or workspace configuration. These treatments and the report styling live in `frontend/src/premium.css`.

Reports use a document-style header, a factual overview of the retained sources and signals, sticky section navigation, an animated score ring, readable source records, and explicit next actions. Citations open and focus the referenced source. The outreach editor retains its existing human review requirement.

The report module loads on demand. The reasoning desk reuses the three loaded fictional examples in memory; it does not cache live research in the browser. Response normalization protects the UI from missing optional fields, invalid scores, and malformed collections. An invalid company identity remains a visible request error, while missing evidence or outreach renders an empty state. Live model and search latency still require provider-specific measurement.

## Motion and form refinement

The research dock uses a deep violet surface with light input wells. The customer profile expands smoothly into a contrasting inset panel, with persistent labels, icons, and visible focus outlines. Outreach is an editable paper document on a lavender desk. About principles use distinct iris, coral, and mint surfaces. These refinements live in `frontend/src/refinements.css`.

`ScrollReveal` coordinates short left/right entrances for the reasoning desk, product story, and closing actions. The folio retains restrained pointer depth. Large continuous parallax layers were removed after profiling Firefox. Prospect cards measure a stationary wrapper and update Motion values rather than React state. Their card, artwork, and highlight settle together; scrolling, window blur, and reduced-motion changes reset pointer depth. The reading indicator caches document dimensions on resize and writes only its transform during scrolling. Background curves and colours are static. The default browser scroll remains intact, with smooth anchor navigation and no wheel/touch interception. No new animation dependencies or downloaded media were added.

Browser tests observe WebGL draw calls to verify rendering stops on pause, during scrolling, offscreen, and after unmount. They also verify resuming, card settling, changing system motion preferences during hover, and keyboard activation. The suite and CI cover Chromium, Firefox, and WebKit. These are functional checks; they do not establish a device-wide frame-rate or production uptime guarantee.

## Product presentation

Live research is the default mode. The primary hero action opens the research form; **Try a sample** provides the optional walkthrough. Sample reports retain one clear fictional-data notice and export provenance, while repeated demo banners, implementation explanations, and interview instructions have been removed from the working UI. An unavailable sample catalog no longer blocks live-workspace connectivity.

The hero palette combines midnight ink, luminous iris, mint actions, and coral highlights. An etched orbital dial, travelling beads, and two small floating fragments add scale to the sculpture. The three floating labels are keyboard-accessible lens controls. CSS ornaments use the same visible/paused lifecycle as the renderer; shared bead geometry is disposed only once. These details add no downloaded assets or animation dependencies.

The ribbon uses an analytic knot with rounded rectangular edges, continuous surface normals, and a shared closing seam. Its 18,432 triangles remain in one mesh and draw call. A softer satin finish separates highlights from the edge; rounded satellite geometry replaces sharp octahedra. Unit checks cover closed topology, outward faces, finite normals, and sampled clearance between non-adjacent loops. The company-card sculptures use SVG paths for rounded plates and stacked rings, with their orbital lines behind the artwork. Thirty obsolete rules for masked CSS geometry were removed. Geometry is generated once per mount in a lazy module; no model files, textures, or additional WebGL contexts are required. See the [Three.js curve](https://threejs.org/docs/pages/Curve.html) and [buffer geometry](https://threejs.org/docs/pages/BufferGeometry.html) documentation for the underlying APIs.

The deployable stack and its remaining host validation are documented in [Deploy Relay](DEPLOYMENT.md).

## Browser performance investigation

The first browser suite covered Chromium only. A subsequent Firefox report reproduced severe rendering stalls in a local Firefox 159 run. Removing backdrop blur while keeping the WebGL scene running eliminated the worst idle stalls; suppressing mesh draw calls alone did not. Large hero parallax layers also increased scroll cost. Sticky navigation, floating labels and report tabs now use normal painted surfaces instead of backdrop filters. A radial gradient replaces the large blur and a small CSS pattern replaces the SVG noise filter. Three-dimensional geometry and hover interactions remain.

Scrolling previously called the pointer-exit handler, extending the scene's 60 fps settling window on every scroll event. It now freezes the last rendered frame and resumes after 180 ms without scrolling. The frame budget adapts to observed rAF delivery, without browser-name detection. Shader complexity was reduced for the tiny satellites. This follows [MDN's guidance on reducing the drawing buffer](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#consider_rendering_to_a_smaller_back_buffer).

For reproducible local measurements, run the backend, build the frontend, start `npm run preview -- --host 127.0.0.1 --port 4173`, and then run:

```sh
npm run profile:rendering -- --label local-scroll
npm run profile:rendering -- --label local-wheel --scroll-mode wheel
```

The profiler runs browser engines serially and writes JSON and screenshots to ignored `.local/performance/`. It samples main-thread animation-frame delivery, not presented GPU frames or guaranteed application FPS. The default run uses the production bundle, a 1440×960 viewport and a device scale factor of 2. The `raf` workload scrolls 900 CSS pixels over 2.5 seconds; `wheel` sends real wheel events. Compare like workloads and avoid running other browser tests simultaneously.

Representative Firefox 159 measurements during the investigation, using the same browser build before and after:

| Workload | Before: median / p95 frame interval | After: median / p95 frame interval |
| --- | --- | --- |
| Idle hero | 242 / 327 ms | 6 / 6 ms |
| Scripted scrolling | 224 / 418 ms | 12 / 121 ms |

The separate Firefox 159 native-wheel check after the changes measured 6 ms median and 55 ms p95. After the test-browser update, Firefox 160 runs measured 6 ms median with p95 ranging from 49 to 151 ms; occasional long frames and run-to-run variability remain. The final production-bundle sample (`verified-wheel.json`) completed the 900-pixel Firefox workload. WebKit's final native-wheel sample measured 57 ms median and 111 ms p95, so its Windows performance remains a limitation despite substantial improvement. These results are specific to this Windows test environment. Chromium's headless renderer used software rendering; these runs are not equivalent to testing Safari on Apple hardware. [Playwright recommends macOS for the closest Safari behavior](https://playwright.dev/docs/browsers#webkit). Real-device Safari and older browser releases have not been certified. Firefox's graphics acceleration and drivers can also affect results; [Mozilla documents those settings](https://support.mozilla.org/en-US/kb/upgrade-graphics-drivers-use-hardware-acceleration).

Playwright 1.65.2 bundled Firefox build 1572, which crashes when axe reads ARIA relationships and a subsequent role/label locator reads them in Playwright's isolated context. This was reproduced on a minimal page without Relay, CSS, or WebGL and matches [upstream issue #44135](https://github.com/microsoft/playwright/issues/44135). The test-only Playwright dependency is pinned to `1.66.0-alpha-2026-12-06`, which contains the fixed Firefox build. No accessibility rules or application ARIA labels were removed. Replace this exact prerelease pin with a stable release containing the fix when available; production runtime dependencies are unaffected.

Local validation on 9 December 2026:

- Fifteen frontend unit tests passed, including sustained overload, severe stalls, and rendering-budget resets. The TypeScript and production builds passed.
- The 48-case matrix covered Chromium 160, Firefox 160, and WebKit 27.2. Its one remaining failure caught transient text contrast during the customer-profile fade. The panel now expands without fading its contents; the affected home/form/report accessibility case passed on all three engines after this fix and again after the low-quality surface changes. All other matrix cases passed, including scrolling, reduced motion, WebGL fallback, mobile navigation, exports, and error recovery.
- Repository hygiene found no issues. Profiles, screenshots, browser binaries, caches, and generated builds are not intended for Git. The default browser scroll and the user's browser settings were left intact.


## Workspace usability refinement

Quick search opens from the toolbar or `/` outside editable controls. It searches loaded briefs and workspace actions, supports arrow keys and Enter, and returns focus to the opener on dismissal. A native modal dialog provides focus containment; its background is a plain tint without backdrop blur. The existing Ctrl/Cmd+K research shortcut remains available. No research content or credentials are written to browser storage.

The library offers metadata search, All/Live/Sample filters, an explicit fit-score threshold of 70, and sorting by recency, score or company name. Missing scores remain distinct from zero and sort last. Filtered counts derive from the currently loaded records; a clear reset action recovers from empty results. Opening a saved brief moves focus and scroll position to that report. Live saved history continues to require the existing workspace connection and explicit load action.

These controls live in lazy-loaded `QuickFind` and `ProspectLibrary` modules. Their shared visual rules are in `sales-copilot/frontend/src/workspace.css`. Typography, input sizes, selection colour, focus outlines and numerical alignment were refined across desktop and mobile. The original palette, hero sculpture and product copy remain recognizable. Card hover moves the artwork instead of rotating the text; scroll events cancel that pointer motion immediately. Section entrances are shorter, and slow renderers spend less time on idle WebGL drawing.

The production bundle's initial JavaScript is approximately 105.9 kB gzipped (previously 105.3 kB); quick search and the library add approximately 1.9 and 2.0 kB gzipped only when opened. No runtime dependencies, remote fonts or downloaded media were added.

The same local native-wheel workload was measured after this pass and again after correcting immediate post-scroll hover (`premium-wheel.json` and `premium-final-wheel.json`). Values are main-thread rAF intervals, not displayed FPS. The ranges below show the variation between those two samples:

| Engine | Previous median / p95 | Updated median / p95 |
| --- | --- | --- |
| Chromium 160 | 16.7 / 16.8 ms | 16.7 / 16.7–16.8 ms |
| Firefox 160 | 6.1 / 48.5 ms | 6.1 / 24.2–48.5 ms |
| WebKit 27.2 on Windows | 57 / 111 ms | 51–72 / 82–104 ms |

Chromium and Firefox completed the 900-pixel workload within the measurement window. WebKit reached 800–850 pixels before sampling ended and remains a performance limitation on this Windows port. This is not a zero-lag guarantee or certification of Safari on Apple hardware.


Validation for the workspace refinement:

- All 19 unit tests passed. The final TypeScript and production builds passed; there are no new runtime dependencies.
- The expanded matrix ran 57 browser cases: 56 passed and one Firefox hover check exposed an input cooldown immediately after scrolling. Removing that cooldown preserved instant scroll cancellation and restored immediate pointer response. The affected hover/settling/reduced-motion/keyboard check then passed on Chromium, Firefox and WebKit without loosening its assertions.
- New keyboard-search, library filtering/sorting, report reopening and mobile accessibility scenarios passed in all three engines. Screens were visually inspected at 320, 390, 1024 and 1440 pixels; narrow-screen checks found no horizontal overflow, and the final capture flow logged no JavaScript page errors.
- Repository hygiene reported 122 candidate files and zero issues. Generated captures and performance logs remain in ignored `.local/` storage. These checks do not certify every browser release, graphics driver, mobile keyboard or device.

## Operational screens and modularity · 10 December 2026

Batch research now uses a forest-green shortlist editor alongside a light research queue. The editor previews parsed names, counts unique companies, and identifies duplicates before submission. Queue counts and a transform-animated progress rail reflect actual server status. Completed briefs remain available during partial polling failures. Quality cards show individual completions, failed cases, and an inspect action without discarding successful checks.

The operational screens and their CSS load on demand. The initial JavaScript bundle is 104.81 kB gzipped, down from 105.91 kB before this pass; batch, quality, and settings are separate chunks of approximately 2.01, 1.45, and 1.46 kB gzipped. This is a modest transfer-size reduction, not a measured live-research latency improvement. No runtime dependencies or downloaded media were added.

Short desktop windows now retain access to settings through a scrollable sidebar; the decorative sidebar note is hidden below 800 px viewport height. Page transitions retain full text opacity so navigation does not temporarily weaken contrast. The new progress treatments respect both the motion toggle and the operating system's reduced-motion preference. Existing adaptive WebGL limits and native scrolling remain in place.

Validation on 10 December 2026: 29 frontend unit tests and the TypeScript/production build passed. The complete 75-case browser matrix passed in one run across Chromium, Firefox, and WebKit, including the new partial-failure, late-response, narrow-screen, and accessibility checks. The backend suite passed 170 offline tests. These are functional and automated accessibility checks; the earlier Windows WebKit performance limitation and the need for real Safari, live-provider, and deployment validation still apply.
