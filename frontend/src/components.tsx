import { useEffect, useRef, useState } from "react";
import type { ToastItem, AppState } from "./types";

export const fmt = (n: number) => "₹" + Number(n).toLocaleString("en-IN");

export function fmtDate(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function fmtCompact(n: number) {
  if (n >= 100000) return "₹" + (Math.round(n / 10000) / 10) + "L";
  if (n >= 1000) return "₹" + Math.round(n / 1000) + "k";
  return "₹" + Math.round(n);
}

export function levelLabel(level: string) {
  return (
    ({ red: "HIGH RISK", amber: "VERIFY", green: "PASS", insufficient: "NO BASELINE" } as Record<string, string>)[
      level
    ] || level
  );
}

export function vendorName(state: AppState | null, id: string) {
  const v = state?.vendors.find((x) => x.id === id);
  return v ? v.name : id;
}

export function Counter({ value, formatter }: { value: number; formatter: (n: number) => string }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = 650;
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      setDisplay(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{formatter(display)}</>;
}

export function ScoreRing({ score, level }: { score: number; level: string }) {
  const color =
    ({ red: "#d92d20", amber: "#e8860a", green: "#12995a", insufficient: "#98a2b3" } as Record<string, string>)[
      level
    ] || "#98a2b3";
  const c = 2 * Math.PI * 30;
  const filled = Math.round((score / 100) * c);
  return (
    <div className="score-ring" title={`Risk score ${score}/100`}>
      <svg width="72" height="72" viewBox="0 0 72 72">
        <circle cx="36" cy="36" r="30" fill="none" stroke="var(--line)" strokeWidth="7" />
        <circle
          cx="36"
          cy="36"
          r="30"
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${c}`}
        />
      </svg>
      <div className="ring-num">{score}</div>
      <div className="ring-lab">RISK SCORE</div>
    </div>
  );
}

export function Skeleton() {
  return (
    <div id="skeleton" aria-hidden="true">
      <div className="sk sk-hero" />
      <div className="sk-row">
        <div className="sk sk-card" />
        <div className="sk sk-card" />
        <div className="sk sk-card" />
        <div className="sk sk-card" />
      </div>
      <div className="sk-row">
        <div className="sk sk-wide" />
        <div className="sk sk-wide" />
      </div>
    </div>
  );
}

export function Toasts({ toasts, dismiss }: { toasts: ToastItem[]; dismiss: (id: number) => void }) {
  return (
    <div className="toast-wrap" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          {t.msg}
          {t.actionLabel && t.onAction && (
            <button
              className="toast-action"
              onClick={async () => {
                dismiss(t.id);
                await t.onAction?.();
              }}
            >
              {t.actionLabel}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="confirmTitle">
        <h3 id="confirmTitle">{title}</h3>
        <p className="muted-sm">{body}</p>
        <div className="modal-actions">
          <button className="btn ghost sm" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn danger sm" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card wide" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
        <h3 id="helpTitle">Demo guide &amp; keyboard shortcuts</h3>
        <ol className="help-steps">
          <li>
            Open <b>INV-8841</b> → toggle <b>Memory OFF</b> (agent: “invoice appears valid”) → toggle <b>ON</b>: 6 evidence flags.
          </li>
          <li>
            Click <b>Confirm fraud</b> with a note — it&rsquo;s retained to Hindsight (toast has Undo).
          </li>
          <li>
            Open <b>CD-3120</b>: amber → <b>HIGH RISK</b> via the shared fraud-pattern memory.
          </li>
        </ol>
        <table className="shortcut-table">
          <tbody>
            <tr><td><kbd>Ctrl/⌘ K</kbd></td><td>Command palette</td></tr>
            <tr><td><kbd>/</kbd></td><td>Search invoices</td></tr>
            <tr><td><kbd>↑</kbd> <kbd>↓</kbd> <kbd>↵</kbd></td><td>Navigate palette</td></tr>
            <tr><td><kbd>Esc</kbd></td><td>Close dialogs</td></tr>
          </tbody>
        </table>
        <div className="modal-actions">
          <button className="btn primary sm" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

interface PaletteItem {
  key: string;
  title: string;
  sub: string;
  kind: string;
  run: () => void;
}

export function CommandPalette({
  open,
  items,
  onClose,
}: {
  open: boolean;
  items: PaletteItem[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open ]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = items.filter(
    (i) => !q || `${i.title} ${i.sub} ${i.kind}`.toLowerCase().includes(q)
  );
  const clamped = Math.min(active, Math.max(0, filtered.length - 1));

  const choose = (idx: number) => {
    const item = filtered[idx];
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <div className="modal-overlay" id="palette" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette-card" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="palette-input-row">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            placeholder="Jump to a page, invoice or vendor…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, filtered.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                choose(clamped);
              }
            }}
          />
          <kbd>esc</kbd>
        </div>
        <div className="palette-results">
          {filtered.length ? (
            filtered.map((item, i) => (
              <button
                key={item.key}
                className={`pal-item ${i === clamped ? "active" : ""}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(i)}
              >
                <span>
                  {item.title}
                  <span className="pal-sub">{item.sub}</span>
                </span>
                <span className="pal-kind">{item.kind}</span>
              </button>
            ))
          ) : (
            <div className="pal-empty">No matches for “{query}”.</div>
          )}
        </div>
        <div className="palette-foot">↑↓ navigate · ↵ open · esc close</div>
      </div>
    </div>
  );
}
