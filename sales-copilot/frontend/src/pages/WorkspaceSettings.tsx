import type { FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Globe2,
  Play,
  ShieldCheck,
} from "lucide-react";
import type { Capabilities } from "../types";

type Props = {
  connected: boolean;
  connecting: boolean;
  accessKey: string;
  setAccessKey: (value: string) => void;
  integrations: { email: boolean; crm: boolean };
  capabilities: Capabilities | null;
  connect: (event: FormEvent) => void;
  disconnect: () => void;
  checkConnection: () => void;
  playDemo: () => void;
  loading: boolean;
};
export default function WorkspaceSettings({
  connected,
  connecting,
  accessKey,
  setAccessKey,
  integrations,
  capabilities,
  connect,
  disconnect,
  checkConnection,
  playDemo,
  loading,
}: Props) {
  return (
    <>
      <div className="page-intro">
        <div>
          <div className="eyebrow">Make this workspace yours</div>
          <h1>Workspace setup</h1>
          <p>Connect your research providers and manage workspace access.</p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="panel">
          <div className="section-caption">
            <ShieldCheck size={19} />
            <h2>Workspace access</h2>
          </div>
          <p className="muted">
            Live research and saved data require your server’s workspace access
            key. It stays in memory for this tab and is cleared when you
            refresh.
          </p>
          {connected ? (
            <div className="connected-box">
              <CheckCircle2 size={22} />
              <div>
                <strong>Workspace connected</strong>
                <p>Live history and configured integrations are accessible.</p>
              </div>
              <button className="button secondary small" onClick={disconnect}>
                Disconnect
              </button>
            </div>
          ) : (
            <form onSubmit={connect}>
              <label className="field-label" htmlFor="access-key">
                Workspace access key
              </label>
              <input
                id="access-key"
                type="password"
                autoComplete="off"
                value={accessKey}
                onChange={(e) => setAccessKey(e.target.value)}
                placeholder="Enter your workspace access key"
                minLength={32}
                required
              />
              <button
                className="button primary"
                disabled={connecting || accessKey.trim().length < 32}
              >
                {connecting ? "Connecting…" : "Connect workspace"}
                <ArrowRight size={15} />
              </button>
            </form>
          )}
          <p className="setting-note">
            Provider credentials are managed securely on the server.
          </p>
        </section>
        <section className="panel">
          <h2>Research providers</h2>
          <p className="muted">
            Only configuration status is shown. No credentials leave the
            backend.
          </p>
          {[
            {
              name: "Product walkthrough",
              desc: "Explore the workflow with sample companies",
              on: !!capabilities,
            },
            {
              name: "OpenRouter + Tavily",
              desc: "Language model and web search",
              on: !!capabilities?.live_research,
            },
            {
              name: "NewsAPI",
              desc: "Optional news signals",
              on: !!capabilities?.news,
            },
            {
              name: "Email + CRM",
              desc: connected
                ? "Enabled only when configured on the server"
                : "Connect workspace to inspect integrations",
              on: connected && (integrations.email || integrations.crm),
            },
          ].map((provider) => (
            <div className="provider-row" key={provider.name}>
              <span className="provider-icon">
                <Globe2 size={18} />
              </span>
              <div>
                <strong>{provider.name}</strong>
                <p>{provider.desc}</p>
              </div>
              <span
                className={
                  "badge " + (provider.on ? "badge-green" : "badge-neutral")
                }
              >
                {provider.on ? "Ready" : "Not connected"}
              </span>
            </div>
          ))}
          <button className="text-button" onClick={checkConnection}>
            Refresh connection status <ArrowRight size={14} />
          </button>
        </section>
      </div>
      <section className="panel setup-guide">
        <h2>From a company name to your next conversation.</h2>
        <div className="demo-walkthrough">
          <div>
            <span>1</span>
            <h3>Choose a company</h3>
            <p>
              Add a company and your ideal customer profile to start a research
              brief.
            </p>
          </div>
          <div>
            <span>2</span>
            <h3>Challenge the evidence</h3>
            <p>
              Read the original sources and see which signals support the
              recommendation.
            </p>
          </div>
          <div>
            <span>3</span>
            <h3>Review and export</h3>
            <p>
              Edit the email, inspect the execution trace, and download a brief
              to share.
            </p>
          </div>
        </div>
        <button
          className="button primary"
          onClick={playDemo}
          disabled={loading || !capabilities}
        >
          <Play size={15} /> Explore a sample brief
        </button>
      </section>
    </>
  );
}
