import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  FileText,
  FlaskConical,
  Layers3,
  Pause,
  Play,
  Plus,
  Search,
  Settings2,
  X,
} from "lucide-react";
import { matchesResearch } from "../lib/library";
import type { Page, Research } from "../types";

export default function QuickFind({
  history,
  busy,
  motionEnabled,
  onClose,
  onNavigate,
  onResearch,
  onOpen,
  onMotion,
}: {
  history: Research[];
  busy: boolean;
  motionEnabled: boolean;
  onClose: () => void;
  onNavigate: (page: Page) => void;
  onResearch: () => void;
  onOpen: (report: Research) => void;
  onMotion: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(
    document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
      ? document.activeElement
      : document.querySelector<HTMLButtonElement>(".quick-find-trigger"),
  );
  const id = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const entries = useMemo(() => {
    const actions = [
      {
        title: "New research",
        detail: "Start with a company",
        icon: Plus,
        run: onResearch,
        disabled: busy,
      },
      {
        title: "Prospect library",
        detail: "Find and filter saved briefs",
        icon: BookOpen,
        run: () => onNavigate("library"),
        disabled: false,
      },
      {
        title: "Batch research",
        detail: "Research a shortlist",
        icon: Layers3,
        run: () => onNavigate("batch"),
        disabled: false,
      },
      {
        title: "Quality lab",
        detail: "Inspect sample checks",
        icon: FlaskConical,
        run: () => onNavigate("quality"),
        disabled: false,
      },
      {
        title: "Workspace setup",
        detail: "Connections and settings",
        icon: Settings2,
        run: () => onNavigate("settings"),
        disabled: false,
      },
      {
        title: motionEnabled ? "Pause motion" : "Enable motion",
        detail: "Adjust the workspace to your preference",
        icon: motionEnabled ? Pause : Play,
        run: onMotion,
        disabled: false,
      },
    ].filter((entry) =>
      `${entry.title} ${entry.detail}`
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
    );
    const reports = history
      .filter((report) => matchesResearch(report, query))
      .map((report) => ({
        title: report.company_name,
        detail: `${report.source_mode === "demo" ? "Sample report" : "Saved brief"} · ${report.sources?.length || 0} sources`,
        icon: FileText,
        run: () => onOpen(report),
        disabled: busy,
      }));
    return [...reports, ...actions].slice(0, 20);
  }, [
    query,
    history,
    busy,
    motionEnabled,
    onNavigate,
    onResearch,
    onOpen,
    onMotion,
  ]);
  const selected = Math.min(active, Math.max(0, entries.length - 1));
  const execute = (index: number) => {
    const entry = entries[index];
    if (!entry || entry.disabled) return;
    dialog.current?.close();
    onClose();
    requestAnimationFrame(entry.run);
  };
  useEffect(() => {
    const element = dialog.current!;
    const previousOverflow = document.documentElement.style.overflow;
    element.showModal();
    document.documentElement.style.overflow = "hidden";
    input.current?.focus();
    return () => {
      element.close();
      document.documentElement.style.overflow = previousOverflow;
      returnFocus.current?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    document
      .getElementById(`${id}-option-${selected}`)
      ?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [selected, query, id]);
  return (
    <dialog
      ref={dialog}
      className="quick-find"
      aria-labelledby={`${id}-title`}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          onClose();
      }}
    >
      <div className="quick-find-heading">
        <h2 id={`${id}-title`}>Find your next step.</h2>
        <button
          className="icon-button"
          aria-label="Close quick search"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      <div className="quick-find-input">
        <Search size={20} aria-hidden="true" />
        <input
          ref={input}
          role="combobox"
          aria-label="Search workspace"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-controls={`${id}-results`}
          aria-activedescendant={
            entries.length ? `${id}-option-${selected}` : undefined
          }
          placeholder="Find a brief or action…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setActive(
                (selected +
                  (event.key === "ArrowDown" ? 1 : -1) +
                  entries.length) %
                  Math.max(1, entries.length),
              );
            }
            if (event.key === "Enter") {
              event.preventDefault();
              execute(selected);
            }
          }}
        />
      </div>
      <ul
        className="quick-find-results"
        id={`${id}-results`}
        role="listbox"
        aria-label="Workspace matches"
      >
        {entries.map(({ title, detail, icon: Icon, disabled }, index) => (
          <li
            key={`${title}-${index}`}
            role="option"
            id={`${id}-option-${index}`}
            aria-selected={selected === index}
            aria-disabled={disabled}
            onPointerMove={() => setActive(index)}
            onClick={() => execute(index)}
          >
            <span className="quick-find-icon">
              <Icon size={18} />
            </span>
            <span>
              <strong>{title}</strong>
              <small>
                {disabled ? "Available when research finishes" : detail}
              </small>
            </span>
            <ArrowUpRight size={16} />
          </li>
        ))}
      </ul>
      {!entries.length && (
        <div className="quick-find-empty" role="status">
          No matching briefs or actions. Try another search.
        </div>
      )}
      <div className="quick-find-footer">
        <span>Search covers briefs loaded in this workspace.</span>
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> navigate <kbd>↵</kbd> open <kbd>esc</kbd> close
        </span>
      </div>
    </dialog>
  );
}
