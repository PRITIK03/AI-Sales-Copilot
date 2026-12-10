import {
  AudioLines, BookOpen, FlaskConical, Layers3,
  Plus, Search, Settings2, Sparkles,
} from "lucide-react";
import type { Page } from "../types";

const navigation: { page: Page; label: string; icon: typeof Search }[] = [
  { page: "research", label: "Research workspace", icon: Sparkles },
  { page: "library", label: "Prospect library", icon: BookOpen },
  { page: "batch", label: "Batch research", icon: Layers3 },
  { page: "quality", label: "Quality lab", icon: FlaskConical },
];

export const pageLabel = (page: Page) =>
  navigation.find((item) => item.page === page)?.label || "Workspace setup";

export default function WorkspaceSidebar({
  page, mobileOpen, historyCount, connected, loading, navigate, onNewResearch,
}: {
  page: Page;
  mobileOpen: boolean;
  historyCount: number;
  connected: boolean;
  loading: boolean;
  navigate: (page: Page) => void;
  onNewResearch: () => void;
}) {
  return (
    <aside className={"sidebar " + (mobileOpen ? "is-open" : "")}>
      <a className="brand" href="#" onClick={(event) => {
        event.preventDefault();
        navigate("research");
      }} aria-label="Relay home">
        <span className="brand-icon"><AudioLines size={25} /></span>
        <span>relay<span className="brand-period">.</span></span>
      </a>
      <button className="new-research" onClick={onNewResearch} disabled={loading}>
        <Plus size={17} /> New research <kbd>⌘ K</kbd>
      </button>
      <div className="nav-heading">Workspace</div>
      <nav aria-label="Main navigation">
        {navigation.map(({ page: target, label, icon: Icon }) => (
          <button key={target} className={"nav-item " + (page === target ? "active" : "")}
            onClick={() => navigate(target)} aria-current={page === target ? "page" : undefined}>
            <Icon size={18} /><span>{label}</span>
            {target === "library" && historyCount > 0 && <span className="nav-count">{historyCount}</span>}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <button className={"nav-item " + (page === "settings" ? "active" : "")}
          onClick={() => navigate("settings")}>
          <Settings2 size={18} /><span>Workspace setup</span>
        </button>
        <div className="sidebar-profile">
          <span className="profile-avatar">R</span>
          <div><strong>Your workspace</strong><small>{connected ? "Connected" : "Ready to connect"}</small></div>
          <i className="tiny-dot" />
        </div>
      </div>
    </aside>
  );
}
