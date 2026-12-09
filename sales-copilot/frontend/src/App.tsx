import { FormEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FlaskConical,
  Globe2,
  Layers3,
  LoaderCircle,
  Menu,
  Pause,
  Play,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Users,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { api, apiText, downloadText, setWorkspaceKey } from "./lib/client";
import { streamResearch, type StreamEvent } from "./lib/streaming";
import AboutRelay from "./components/AboutRelay";
import { normalizeResearch } from "./lib/research";
import StudioHero from "./components/StudioHero";
import ProspectCard from "./components/ProspectCard";
import SignalPlayground from "./components/SignalPlayground";
import StudioAtmosphere from "./components/StudioAtmosphere";
import { useStudioMotion } from "./components/StudioMotion";
import { AnimatePresence, motion } from "motion/react";
import type { Capabilities, ICP, Page, Prospect, Research } from "./types";

import ResearchProgress from "./components/ResearchProgress";
import { useBatchResearch } from "./lib/useBatchResearch";
import { useQualityLab } from "./lib/useQualityLab";

const BatchResearch = lazy(() => import("./pages/BatchResearch"));
const QualityLab = lazy(() => import("./pages/QualityLab"));
const WorkspaceSettings = lazy(() => import("./pages/WorkspaceSettings"));
const Report = lazy(() => import("./components/Report"));
const ProspectLibrary = lazy(() => import("./components/ProspectLibrary"));
const QuickFind = lazy(() => import("./components/QuickFind"));

const navigation: { page: Page; label: string; icon: typeof Search }[] = [
  { page: "research", label: "Research workspace", icon: Sparkles },
  { page: "library", label: "Prospect library", icon: BookOpen },
  { page: "batch", label: "Batch research", icon: Layers3 },
  { page: "quality", label: "Quality lab", icon: FlaskConical },
];
const initialProfile: ICP = {
  industry: "",
  company_size: "",
  region: "",
  product_sold: "",
};

export default function App() {
  const studioMotion = useStudioMotion();
  const reducedMotion = !studioMotion.enabled;
  const [page, setPage] = useState<Page>("research");
  const [mobileNav, setMobileNav] = useState(false);
  const [demo, setDemo] = useState(false);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [connectionError, setConnectionError] = useState("");
  const [catalog, setCatalog] = useState<Prospect[]>([]);
  const [catalogError, setCatalogError] = useState(false);
  const [company, setCompany] = useState("");
  const [profile, setProfile] = useState<ICP>(initialProfile);
  const [showProfile, setShowProfile] = useState(false);
  const [result, setResult] = useState<Research | null>(null);
  const [loading, setLoading] = useState(false);
  const [stages, setStages] = useState<StreamEvent[]>([]);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Research[]>([]);
  const [historyError, setHistoryError] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [quickFind, setQuickFind] = useState(false);
  const [toast, setToast] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [connected, setConnected] = useState(false);
  const [integrations, setIntegrations] = useState({
    email: false,
    crm: false,
  });
  const [connecting, setConnecting] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const focusRequested = useRef(false);
  const reportFocusRequested = useRef(false);
  const reportRef = useRef<HTMLDivElement>(null);
  const notify = (message: string) => setToast(message);
  const batch = useBatchResearch(
    profile,
    connected && !!capabilities?.live_research,
    notify,
  );
  const qualityLab = useQualityLab();
  const workspaceSession = useRef(new AbortController());
  const historyRequest = useRef<AbortController | null>(null);

  async function checkConnection() {
    setConnectionError("");
    setCatalogError(false);
    const [caps, data] = await Promise.allSettled([
      api<Capabilities>("/capabilities"),
      api<{ companies: Prospect[] }>("/demo/catalog"),
    ]);
    if (caps.status === "fulfilled") {
      setCapabilities(caps.value);
    } else {
      setCapabilities(null);
      setConnectionError(
        "The service is temporarily unavailable. Retry the connection in a moment.",
      );
    }
    if (data.status === "fulfilled" && Array.isArray(data.value.companies)) {
      setCatalog(data.value.companies);
    } else {
      setCatalogError(true);
    }
  }
  useEffect(() => {
    void checkConnection();
    return () => {
      abort.current?.abort();
      historyRequest.current?.abort();
      workspaceSession.current.abort();
      workspaceSession.current = new AbortController();
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 6500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (
        e.key === "/" &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(
          e.target instanceof Element &&
          e.target.closest("input, textarea, select, [contenteditable]")
        )
      ) {
        e.preventDefault();
        setQuickFind(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        focusRequested.current = true;
        setPage("research");
        requestAnimationFrame(() => searchInput.current?.focus());
      }
      if (e.key === "Escape") setMobileNav(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  const navigate = (next: Page) => {
    setPage(next);
    setMobileNav(false);
  };
  const focusReport = () => {
    if (!reportFocusRequested.current || !reportRef.current) return;
    reportRef.current.focus({ preventScroll: true });
    reportRef.current.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
      block: "start",
    });
    reportFocusRequested.current = false;
  };
  const openReport = (item: Research) => {
    if (loading) return;
    setResult(item);
    reportFocusRequested.current = true;
    navigate("research");
    requestAnimationFrame(focusReport);
  };
  const profilePayload = () =>
    Object.fromEntries(
      Object.entries(profile).filter(([, value]) => value?.trim()),
    );
  async function run(name = company, forceDemo = demo, refresh = false) {
    name = name.trim();
    if (!name || loading || abort.current) return;
    if (!forceDemo && (!connected || !capabilities?.live_research)) {
      setError("Connect your workspace and research providers to continue.");
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    setLoading(true);
    setError("");
    setStages([]);
    setResult(null);
    setCompany(name);
    setPage("research");
    try {
      const final = await streamResearch(
        { company_name: name, icp: profilePayload(), refresh },
        "react",
        (event) => {
          if (!controller.signal.aborted && event.stage !== "final")
            setStages((prev) => [...prev, event]);
        },
        controller.signal,
        forceDemo,
      );
      if (controller.signal.aborted) return;
      const research = normalizeResearch(final?.result);
      setResult(research);
      if (research.summary)
        setHistory((prev) =>
          [
            research,
            ...prev.filter(
              (item) =>
                !(
                  item.company_name === research.company_name &&
                  item.source_mode === research.source_mode
                ),
            ),
          ].slice(0, 50),
        );
      requestAnimationFrame(() =>
        reportRef.current?.scrollIntoView({
          behavior: reducedMotion ? "instant" : "smooth",
          block: "start",
        }),
      );
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error
            ? e.message
            : "Research could not complete. Please retry.",
        );
    } finally {
      if (abort.current === controller) {
        setLoading(false);
        abort.current = null;
      }
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run();
  };
  const playDemo = () => {
    setDemo(true);
    void run("Meridian", true);
  };
  const startResearch = () => {
    if (loading) return;
    setDemo(false);
    setCompany("");
    setResult(null);
    setError("");
    navigate("research");
    focusRequested.current = true;
    requestAnimationFrame(() => {
      if (searchInput.current) {
        searchInput.current.focus({ preventScroll: true });
        focusRequested.current = false;
      }
      document.getElementById("research-start")?.scrollIntoView({
        behavior: reducedMotion ? "instant" : "smooth",
      });
    });
  };
  const cancel = () => {
    abort.current?.abort();
    abort.current = null;
    setLoading(false);
    setStages([]);
    notify(
      "Stopped receiving research. A live server run may still finish in the background.",
    );
  };
  function disconnect() {
    workspaceSession.current.abort();
    workspaceSession.current = new AbortController();
    historyRequest.current?.abort();
    historyRequest.current = null;
    abort.current?.abort();
    abort.current = null;
    batch.reset();
    setWorkspaceKey("");
    setConnected(false);
    setConnecting(false);
    setAccessKey("");
    setDemo(true);
    setIntegrations({ email: false, crm: false });
    setHistory((previous) =>
      previous.filter((item) => item.source_mode === "demo"),
    );
    setResult((previous) =>
      previous?.source_mode === "demo" ? previous : null,
    );
    setHistoryLoading(false);
    setHistoryError("");
    setLoading(false);
    setStages([]);
    setError("");
    notify("Disconnected and cleared live data from this tab.");
  }
  async function connect(e: FormEvent) {
    e.preventDefault();
    if (connecting) return;
    const controller = workspaceSession.current;
    setConnecting(true);
    setWorkspaceKey(accessKey.trim());
    try {
      const status = await api<{ email: boolean; crm: boolean }>(
        "/integrations",
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setIntegrations(status);
      setConnected(true);
      setDemo(false);
      setAccessKey("");
      notify(
        capabilities?.live_research
          ? "Workspace connected. You’re ready to start researching."
          : "Workspace connected. Add your research providers to begin.",
      );
    } catch (e) {
      if (controller.signal.aborted) return;
      setWorkspaceKey("");
      setConnected(false);
      notify(e instanceof Error ? e.message : "Connection failed.");
    } finally {
      if (!controller.signal.aborted) setConnecting(false);
    }
  }
  async function loadHistory() {
    if (!connected) return;
    historyRequest.current?.abort();
    const controller = new AbortController();
    historyRequest.current = controller;
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const raw = await api<unknown>("/research/history?limit=100", {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!Array.isArray(raw))
        throw new Error("Saved research could not be read. Please retry.");
      const live = raw.map(normalizeResearch);
      setHistory((prev) => [
        ...prev.filter((r) => r.source_mode === "demo"),
        ...live,
      ]);
    } catch (e) {
      if (controller.signal.aborted) return;
      setHistoryError(
        e instanceof Error ? e.message : "Could not load history.",
      );
    } finally {
      if (historyRequest.current === controller) {
        setHistoryLoading(false);
        historyRequest.current = null;
      }
    }
  }
  async function exportCsv() {
    if (!connected) return;
    const controller = workspaceSession.current;
    try {
      const content = await apiText("/research/export.csv", {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      downloadText("research-runs.csv", content, "text/csv");
      notify("Research history downloaded.");
    } catch (e) {
      if (controller.signal.aborted) return;
      notify(e instanceof Error ? e.message : "Export failed.");
    }
  }
  const activeNav = navigation.find((item) => item.page === page);

  return (
    <div
      className="app-shell"
      data-motion={studioMotion.enabled ? "on" : "off"}
    >
      <StudioAtmosphere />
      {quickFind && (
        <Suspense fallback={null}>
          <QuickFind
            history={history}
            busy={loading}
            motionEnabled={studioMotion.enabled}
            onClose={() => setQuickFind(false)}
            onNavigate={navigate}
            onResearch={startResearch}
            onOpen={openReport}
            onMotion={studioMotion.toggle}
          />
        </Suspense>
      )}
      <a className="skip-link" href="#main">
        Skip to workspace
      </a>
      {mobileNav && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNav(false)}
        />
      )}
      <aside className={"sidebar " + (mobileNav ? "is-open" : "")}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("research");
          }}
          aria-label="Relay home"
        >
          <span className="brand-icon">
            <AudioLines size={25} />
          </span>
          <span>
            relay<span className="brand-period">.</span>
          </span>
        </a>
        <div className="workspace-switch">
          <span className="workspace-avatar">R</span>
          <div>
            <strong>Personal workspace</strong>
            <small>AI Sales Copilot</small>
          </div>
          <span className="workspace-dot" />
        </div>
        <button
          className="new-research"
          onClick={startResearch}
          disabled={loading}
        >
          <Plus size={17} /> New research <kbd>⌘ K</kbd>
        </button>
        <div className="nav-heading">Workspace</div>
        <nav aria-label="Main navigation">
          {navigation.map(({ page: target, label, icon: Icon }) => (
            <button
              key={target}
              className={"nav-item " + (page === target ? "active" : "")}
              onClick={() => navigate(target)}
              aria-current={page === target ? "page" : undefined}
            >
              <Icon size={18} />
              <span>{label}</span>
              {target === "library" && history.length > 0 && (
                <span className="nav-count">{history.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="sidebar-note-icon">
              <Workflow size={20} />
            </span>
            <strong>
              A little context.
              <br />A better conversation.
            </strong>
            <p>
              Research with evidence.
              <br />
              Reach out with intention.
            </p>
            <button onClick={playDemo} disabled={loading}>
              Product walkthrough <ArrowUpRight size={14} />
            </button>
          </div>
          <button
            className={"nav-item " + (page === "settings" ? "active" : "")}
            onClick={() => navigate("settings")}
          >
            <Settings2 size={18} />
            <span>Workspace setup</span>
          </button>
          <div className="sidebar-profile">
            <span className="profile-avatar">R</span>
            <div>
              <strong>Your workspace</strong>
              <small>{connected ? "Connected" : "Ready to connect"}</small>
            </div>
            <i className="tiny-dot" />
          </div>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              onClick={() => setMobileNav((v) => !v)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>{activeNav?.label || "Workspace setup"}</strong>
          </div>
          <div className="topbar-right">
            <button
              className="quick-find-trigger"
              onClick={() => setQuickFind(true)}
              aria-label="Quick search"
              aria-keyshortcuts="/"
            >
              <Search size={16} />
              <span>Quick search</span>
              <kbd>/</kbd>
            </button>
            <button
              className="motion-toggle"
              onClick={studioMotion.toggle}
              aria-label={
                studioMotion.enabled ? "Pause motion" : "Enable motion"
              }
              aria-pressed={studioMotion.enabled}
            >
              {studioMotion.enabled ? <Pause size={13} /> : <Play size={13} />}
              <span>Motion {studioMotion.enabled ? "on" : "off"}</span>
            </button>
            <span
              className={"connection-pill " + (!capabilities ? "offline" : "")}
            >
              <i />
              {capabilities
                ? "API connected"
                : connectionError
                  ? "API offline"
                  : "Connecting"}
            </span>
            <button
              className="help-button"
              onClick={() => navigate("settings")}
              aria-label="Setup and help"
            >
              <CircleHelp size={18} />
            </button>
            <span className="top-avatar">R</span>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {connectionError && (
            <div className="notice warning" role="alert">
              {connectionError}
              <button onClick={checkConnection}>Retry connection</button>
            </div>
          )}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              onAnimationComplete={() => {
                if (page === "research") focusReport();
                if (page === "research" && focusRequested.current) {
                  searchInput.current?.focus();
                  focusRequested.current = false;
                }
              }}
              key={page}
              initial={{ y: reducedMotion ? 0 : 8 }}
              animate={{ y: 0 }}
              exit={{ y: reducedMotion ? 0 : -5 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
            >
              {page === "research" && (
                <>
                  <StudioHero
                    onPlay={playDemo}
                    onResearch={startResearch}
                    disabled={loading || !capabilities}
                  />
                  <section
                    id="research-start"
                    className="research-form-panel"
                    aria-label="Start company research"
                  >
                    <div className="research-form-heading">
                      <div>
                        <h2>Who’s on your radar?</h2>
                        <p className="research-form-intro">
                          A company, a little context, a clearer next step.
                        </p>
                      </div>
                      <div
                        className="mode-switch"
                        role="group"
                        aria-label="Research mode"
                      >
                        <button
                          aria-pressed={demo}
                          className={demo ? "selected" : ""}
                          disabled={loading}
                          onClick={() => {
                            setDemo(true);
                            setError("");
                          }}
                        >
                          <FlaskConical size={13} /> Sample
                        </button>
                        <button
                          aria-pressed={!demo}
                          className={!demo ? "selected" : ""}
                          disabled={loading}
                          onClick={() => {
                            setDemo(false);
                            setError("");
                          }}
                        >
                          <Zap size={13} /> Live
                        </button>
                      </div>
                    </div>
                    <form onSubmit={submit}>
                      <div className="research-input-row">
                        <div className="company-input">
                          <Search size={19} />
                          <input
                            ref={searchInput}
                            aria-label="Company name"
                            value={company}
                            onChange={(e) => setCompany(e.target.value)}
                            maxLength={200}
                            placeholder={
                              demo
                                ? "Try Meridian, Arcwell, or Northstar"
                                : "Enter a company name"
                            }
                            required
                            disabled={loading}
                            autoComplete="off"
                          />
                          <kbd>↵</kbd>
                        </div>
                        {loading ? (
                          <button
                            type="button"
                            className="button secondary research-button"
                            onClick={cancel}
                          >
                            <Square size={13} /> Stop
                          </button>
                        ) : (
                          <button
                            className="button primary research-button"
                            disabled={
                              !company.trim() ||
                              !capabilities ||
                              (!demo &&
                                (!connected || !capabilities.live_research))
                            }
                          >
                            <Sparkles size={16} /> Research company{" "}
                            <ArrowRight size={16} />
                          </button>
                        )}
                      </div>
                      <div className="form-under">
                        <p>
                          {demo ? (
                            <>
                              <span className="tiny-dot orange" /> Fictional
                              companies for exploring the workflow.
                            </>
                          ) : (
                            <>
                              <span className="tiny-dot" /> Research with
                              sources you can inspect.
                            </>
                          )}
                        </p>
                        <button
                          type="button"
                          className={
                            "text-button " + (showProfile ? "active" : "")
                          }
                          onClick={() => setShowProfile((v) => !v)}
                          aria-expanded={showProfile}
                          aria-controls="profile-fields"
                        >
                          <SlidersHorizontal size={14} /> Your ideal customer{" "}
                          <ChevronRight
                            size={13}
                            className={showProfile ? "rotate" : ""}
                          />
                        </button>
                      </div>
                      {!demo &&
                        (!connected || !capabilities?.live_research) && (
                          <div className="notice">
                            {connected
                              ? "Finish connecting your research providers in workspace setup."
                              : "Connect your workspace to start researching."}
                            <button
                              type="button"
                              onClick={() => navigate("settings")}
                            >
                              Open setup <ArrowUpRight size={13} />
                            </button>
                          </div>
                        )}
                      <AnimatePresence initial={false}>
                        {showProfile && (
                          <motion.div
                            key="customer-profile"
                            className="profile-reveal"
                            initial={{ height: 0 }}
                            animate={{ height: "auto" }}
                            exit={{ height: 0 }}
                            transition={{
                              duration: reducedMotion ? 0 : 0.28,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                          >
                            <div id="profile-fields" className="profile-fields">
                              <div className="profile-intro">
                                <span>
                                  <SlidersHorizontal size={19} />
                                </span>
                                <div>
                                  <h3>A closer fit starts here.</h3>
                                  <p>
                                    Tell us who you want to reach and what you
                                    bring to the conversation.
                                  </p>
                                </div>
                              </div>
                              {[
                                {
                                  key: "industry",
                                  label: "Industry",
                                  placeholder: "e.g. B2B SaaS",
                                  max: 120,
                                  icon: Building2,
                                },
                                {
                                  key: "company_size",
                                  label: "Company size",
                                  placeholder: "e.g. 50–250 employees",
                                  max: 80,
                                  icon: Users,
                                },
                                {
                                  key: "region",
                                  label: "Region",
                                  placeholder: "e.g. North America",
                                  max: 120,
                                  icon: Globe2,
                                },
                                {
                                  key: "product_sold",
                                  label: "What you sell",
                                  placeholder: "e.g. Sales engagement software",
                                  max: 500,
                                  icon: Layers3,
                                },
                              ].map((field) => (
                                <label
                                  key={field.key}
                                  className="profile-field"
                                >
                                  <span>
                                    <field.icon size={14} aria-hidden="true" />
                                    {field.label}
                                  </span>
                                  <input
                                    value={
                                      profile[field.key as keyof ICP] || ""
                                    }
                                    onChange={(e) =>
                                      setProfile((prev) => ({
                                        ...prev,
                                        [field.key]: e.target.value,
                                      }))
                                    }
                                    placeholder={field.placeholder}
                                    maxLength={field.max}
                                    disabled={loading}
                                  />
                                </label>
                              ))}
                              <p>
                                {demo
                                  ? "Sample scores respond to industry. Live research uses your full profile."
                                  : "We’ll compare the company’s public signals with your ideal customer."}
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </form>
                  </section>
                  {error && (
                    <div className="notice error" role="alert">
                      {error}
                      <button onClick={() => run()}>Retry research</button>
                    </div>
                  )}
                  {loading && (
                    <ResearchProgress
                      demo={demo}
                      company={company}
                      stages={stages}
                    />
                  )}
                  <div ref={reportRef} className="report-anchor" tabIndex={-1}>
                    {result && (
                      <>
                        {result.clarify_candidates?.length ? (
                          <section className="clarify-panel">
                            <h3>Which company did you mean?</h3>
                            <p>
                              The name is ambiguous. Choose a company to
                              continue.
                            </p>
                            {result.clarify_candidates.map((candidate) => (
                              <button
                                className="button secondary"
                                key={candidate}
                                onClick={() => run(candidate)}
                              >
                                {candidate}
                                <ArrowRight size={14} />
                              </button>
                            ))}
                          </section>
                        ) : (
                          <Suspense
                            fallback={
                              <div className="report-loading" role="status">
                                <LoaderCircle className="spin" size={18} />{" "}
                                Opening your research brief…
                              </div>
                            }
                          >
                            <Report
                              result={result}
                              integrations={integrations}
                              notify={notify}
                            />
                          </Suspense>
                        )}
                      </>
                    )}
                  </div>
                  {!result && !loading && (
                    <section className="sample-section">
                      <div className="section-title">
                        <div>
                          <h2>Three companies. Three different stories.</h2>
                          <p>
                            Pick a starting point. Discover what makes a good
                            opening.
                          </p>
                        </div>
                        <span className="text-muted small-label">
                          Fictional sample companies
                        </span>
                      </div>
                      <div className="prospect-grid">
                        {catalog.map((prospect, index) => (
                          <ProspectCard
                            prospect={prospect}
                            index={index}
                            key={prospect.company_name}
                            onSelect={() => {
                              setDemo(true);
                              void run(prospect.company_name, true);
                            }}
                          />
                        ))}
                      </div>
                      {catalogError && (
                        <div className="notice">
                          Sample companies are temporarily unavailable.
                          <button onClick={checkConnection}>
                            Retry samples <ArrowRight size={13} />
                          </button>
                        </div>
                      )}
                      {!catalog.length && !connectionError && !catalogError && (
                        <div className="empty-state">
                          <LoaderCircle className="spin" />
                          <p>Loading sample prospects…</p>
                        </div>
                      )}
                    </section>
                  )}
                  {!result && !loading && (
                    <SignalPlayground
                      onOpen={(name) => {
                        setDemo(true);
                        void run(name, true);
                      }}
                    />
                  )}
                  <AboutRelay
                    busy={loading}
                    onStart={startResearch}
                    onSetup={() => navigate("settings")}
                  />
                  <div className="workspace-footnote">
                    <ShieldCheck size={14} />
                    <span>
                      Every recommendation deserves a source. Every email
                      deserves a human.
                    </span>
                    <span>Built for thoughtful outreach</span>
                  </div>
                </>
              )}

              {page === "library" && (
                <Suspense
                  fallback={
                    <div className="library-loading" role="status">
                      Opening your prospect library…
                    </div>
                  }
                >
                  <ProspectLibrary
                    items={history}
                    connected={connected}
                    loading={historyLoading}
                    error={historyError}
                    busy={loading}
                    onLoad={loadHistory}
                    onExport={exportCsv}
                    onOpen={openReport}
                    onStart={startResearch}
                  />
                </Suspense>
              )}

              <Suspense
                fallback={
                  <div className="panel" role="status">
                    Opening workspace…
                  </div>
                }
              >
                {page === "batch" && (
                  <BatchResearch
                    batch={batch}
                    connected={connected}
                    ready={connected && !!capabilities?.live_research}
                    onSetup={() => navigate("settings")}
                    onOpen={openReport}
                  />
                )}
                {page === "quality" && (
                  <QualityLab
                    lab={qualityLab}
                    available={!!capabilities}
                    onOpen={openReport}
                  />
                )}
                {page === "settings" && (
                  <WorkspaceSettings
                    connected={connected}
                    connecting={connecting}
                    accessKey={accessKey}
                    setAccessKey={setAccessKey}
                    integrations={integrations}
                    capabilities={capabilities}
                    connect={connect}
                    disconnect={disconnect}
                    checkConnection={checkConnection}
                    playDemo={playDemo}
                    loading={loading}
                  />
                )}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="app-footer">
          <span>
            relay. <span>AI Sales Copilot</span>
          </span>
          <div className="footer-links">
            {page === "research" && <a href="#about-relay">About Relay</a>}
            <button onClick={() => navigate("settings")}>
              Workspace setup
            </button>
            <span>Context before contact.</span>
          </div>
        </footer>
      </div>
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          <span>{toast}</span>
          <button
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
