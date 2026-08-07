import { FormEvent, useEffect, useRef, useState } from 'react';

type ResearchState = 'idle' | 'loading' | 'success' | 'error';
type ResearchMode = 'quick' | 'agent';
type HistoryItem = {
  id: number;
  company_name: string;
  summary?: string | null;
  lead_score?: LeadScoreView | null;
  outreach?: OutreachEmailView | null;
  research_attempts?: number;
  error?: string | null;
  created_at?: string;
};

interface LeadScoreView {
  score: number;
  reasoning: string[];
  recommended_action: 'call' | 'email' | 'wait' | 'follow_up';
}

interface OutreachEmailView {
  subject: string;
  body: string;
  tone: string;
}

interface AgentResult {
  company_name: string;
  summary?: string | null;
  lead_score?: LeadScoreView | null;
  outreach?: OutreachEmailView | null;
  research_attempts?: number;
  error?: string | null;
}

// Optimistic stage messages — the frontend doesn't know the actual backend
// stage, so these cycle on a timer purely for UX. They are cosmetic, not
// real progress tracking.
const LOADING_STAGES = [
  'Searching the web for company info...',
  'Pulling recent news and signals...',
  'Scraping relevant web pages...',
  'Synthesizing a research summary...',
  'Scoring the opportunity...',
  'Drafting outreach email...',
];

export default function App() {
  const [companyName, setCompanyName] = useState('');
  const [state, setState] = useState<ResearchState>('idle');
  const [mode, setMode] = useState<ResearchMode>('quick');
  const [summary, setSummary] = useState<string>('');
  const [agentResult, setAgentResult] = useState<AgentResult | null>(null);
  const [error, setError] = useState<string>('');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [loadingStageIndex, setLoadingStageIndex] = useState(0);

  const stageIntervalRef = useRef<number | null>(null);

  const startStageCycling = () => {
    setLoadingStageIndex(0);
    if (stageIntervalRef.current) clearInterval(stageIntervalRef.current);
    stageIntervalRef.current = setInterval(() => {
      setLoadingStageIndex((i) => (i + 1) % LOADING_STAGES.length);
    }, 3000);
  };

  const stopStageCycling = () => {
    if (stageIntervalRef.current) clearInterval(stageIntervalRef.current);
    stageIntervalRef.current = null;
  };

  useEffect(() => {
    return () => stopStageCycling();
  }, []);

  async function loadHistory() {
    try {
      const res = await fetch('/research/history');
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch {
      // silent — history is secondary
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const name = companyName.trim();
    if (!name) return;

    setState('loading');
    setSummary('');
    setAgentResult(null);
    setError('');
    startStageCycling();

    const endpoint = mode === 'agent' ? '/research/agent' : '/research';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company_name: name }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg =
          (data && (data.detail || data.message)) ||
          `Request failed with status ${res.status}`;
        throw new Error(typeof msg === 'string' ? msg : 'Something went wrong');
      }

      const data = await res.json();
      if (mode === 'agent') {
        setAgentResult(data as AgentResult);
        setSummary((data as AgentResult).summary || '');
      } else {
        setSummary(data.summary || '');
      }
      setState('success');
      if (mode === 'agent') loadHistory();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setError(msg);
      setState('error');
    } finally {
      stopStageCycling();
    }
  }

  const loadingCopy =
    mode === 'agent'
      ? LOADING_STAGES[loadingStageIndex] ||
        'Running the LangGraph research pipeline — this can take 15–30 seconds.'
      : 'Running web search, pulling news, scraping websites, and drafting a summary… this can take 10–20 seconds.';

  const actionLabel: Record<LeadScoreView['recommended_action'], string> = {
    call: 'Call them — hot opportunity',
    email: 'Send the outreach email now',
    wait: 'Hold — revisit later',
    follow_up: 'Set a 2-week check-in reminder',
  };

  const getScoreBadgeColor = (score: number) => {
    if (score >= 70) return 'bg-emerald-100 text-emerald-800';
    if (score >= 40) return 'bg-amber-100 text-amber-800';
    return 'bg-slate-200 text-slate-700';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="mx-auto max-w-4xl px-4 py-12">
        <header className="mb-10 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            AI Sales Copilot
          </h1>
          <p className="mt-3 text-slate-600">
            Enter a company name to get a research summary, buying signals, and
            outreach context.
          </p>
        </header>

        <div
          role="radiogroup"
          aria-label="Research mode"
          className="mb-4 flex justify-center"
        >
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1 shadow-sm">
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'quick'}
              onClick={() => setMode('quick')}
              className={`rounded-md px-4 py-2 text-sm font-medium transition ${
                mode === 'quick'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Quick Research
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'agent'}
              onClick={() => setMode('agent')}
              className={`rounded-md px-4 py-2 text-sm font-medium transition ${
                mode === 'agent'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Run with Agent
            </button>
          </div>
        </div>

        <form onSubmit={onSubmit} className="mb-8">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Tesla, Notion, Stripe"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
              disabled={state === 'loading'}
              aria-label="Company name"
            />
            <button
              type="submit"
              disabled={state === 'loading' || !companyName.trim()}
              className="rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:cursor-not-allowed disabled:bg-indigo-400"
            >
              {state === 'loading'
                ? 'Researching…'
                : mode === 'agent'
                  ? 'Run Agent Pipeline'
                  : 'Research Company'}
            </button>
          </div>
        </form>

        {state === 'loading' && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
            <p className="text-slate-600">{loadingCopy}</p>
          </div>
        )}

        {state === 'error' && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-6 shadow-sm"
          >
            <h2 className="text-base font-semibold text-red-800">
              Something went wrong
            </h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-red-700">
              {error}
            </p>
            <p className="mt-3 text-xs text-red-600">
              Check that the backend is running at http://127.0.0.1:8000 and that
              your API keys are set.
            </p>
          </div>
        )}

        {state === 'success' && agentResult && agentResult.error && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-6 shadow-sm"
          >
            <h2 className="text-base font-semibold text-amber-800">
              Partial Result — Completed with Warnings
            </h2>
            <p className="mt-2 text-sm text-amber-700">
              The agent finished but encountered an issue: {agentResult.error}
            </p>
            <p className="mt-1 text-xs text-amber-600">
              Displaying whatever data was gathered before the error. You can try
              again with a different company name.
            </p>
          </div>
        )}

        {state === 'success' && summary && !agentResult && (
          <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
              <h2 className="text-base font-semibold text-slate-900">
                Research Summary — {companyName}{' '}
                <span className="text-sm font-normal text-slate-500">
                  (Quick Research)
                </span>
              </h2>
            </div>
            <div className="whitespace-pre-wrap leading-relaxed text-slate-700">
              {summary}
            </div>
          </article>
        )}

        {state === 'success' && agentResult && (
          <div className="space-y-6">
            <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center gap-2 justify-between">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2 w-2 rounded-full bg-indigo-500" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Agent Research — {agentResult.company_name || companyName}
                  </h2>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  research passes: {agentResult.research_attempts ?? '?'} / 2 cap
                </span>
              </div>
              {agentResult.summary && (
                <div className="whitespace-pre-wrap leading-relaxed text-slate-700">
                  {agentResult.summary}
                </div>
              )}
              {!agentResult.summary && (
                <p className="text-sm italic text-slate-500">
                  (No summary generated — see warnings above.)
                </p>
              )}
            </article>

            {agentResult.lead_score && (
              <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-4 flex items-center gap-3 text-base font-semibold text-slate-900">
                  Lead Score
                  <span
                    aria-label={`Score ${agentResult.lead_score.score} out of 100`}
                    className={`rounded-full px-3 py-1 text-sm font-bold ${getScoreBadgeColor(agentResult.lead_score.score)}`}
                  >
                    {agentResult.lead_score.score} / 100
                  </span>
                </h3>
                <div className="mb-4 rounded-md bg-slate-50 px-4 py-3 text-sm">
                  <span className="font-medium text-slate-500">Next step: </span>
                  <span className="font-medium text-slate-900">
                    {actionLabel[agentResult.lead_score.recommended_action]}
                  </span>
                </div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Signals driving the score
                </h4>
                <ul className="list-disc space-y-1 pl-5 text-slate-700">
                  {agentResult.lead_score.reasoning.length > 0 ? (
                    agentResult.lead_score.reasoning.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))
                  ) : (
                    <li className="list-none text-slate-500">(none provided)</li>
                  )}
                </ul>
              </article>
            )}

            {agentResult.outreach && (
              <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    Draft Outreach Email
                  </h3>
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
                    tone: {agentResult.outreach.tone}
                  </span>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-2 text-sm">
                    <span className="font-semibold text-slate-500">Subject: </span>
                    <span className="font-medium text-slate-900">
                      {agentResult.outreach.subject}
                    </span>
                  </div>
                  <div className="whitespace-pre-wrap border-t border-slate-200 pt-3 text-sm leading-relaxed text-slate-800">
                    {agentResult.outreach.body}
                  </div>
                </div>
              </article>
            )}
          </div>
        )}

        {!showHistory && mode === 'agent' && state === 'idle' && (
          <button
            onClick={() => {
              setShowHistory(true);
              loadHistory();
            }}
            className="mb-6 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
          >
            View recent research →
          </button>
        )}

        {showHistory && (
          <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Recent Research ({history.length})
              </h3>
              <button
                onClick={() => setShowHistory(false)}
                className="text-xs text-slate-500 hover:text-slate-700"
              >
                × Close
              </button>
            </div>
            {history.length === 0 ? (
              <p className="text-sm text-slate-500">No recent runs.</p>
            ) : (
              <ul className="divide-y divide-slate-200 text-sm">
                {history.map((run) => (
                  <li
                    key={run.id}
                    className="py-2 first:pt-0 last:pb-0"
                  >
                    <span className="font-medium text-slate-900">
                      {run.company_name}
                    </span>
                    {run.lead_score && (
                      <span
                        className={`ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getScoreBadgeColor(run.lead_score.score)}`}
                      >
                        {run.lead_score.score} / 100 · {run.lead_score.recommended_action}
                      </span>
                    )}
                    {run.error && (
                      <span className="ml-2 text-xs text-amber-600">(partial)</span>
                    )}
                    {run.created_at && (
                      <span className="ml-2 text-xs text-slate-400">
                        {new Date(run.created_at).toLocaleString()}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
