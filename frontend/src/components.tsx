import { useEffect, useRef, useState } from "react";
import type { AppState, Invoice } from "./types";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2Icon } from "lucide-react";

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

export function LoadingSkeleton() {
  return (
    <div id="skeleton" aria-hidden="true">
      <Skeleton className="mb-[18px] h-[54px] w-1/2 rounded-[18px]" />
      <div className="sk-row">
        <Skeleton className="h-[170px] flex-1 rounded-[18px]" />
        <Skeleton className="h-[170px] flex-1 rounded-[18px]" />
        <Skeleton className="h-[170px] flex-1 rounded-[18px]" />
        <Skeleton className="h-[170px] flex-1 rounded-[18px]" />
      </div>
      <div className="sk-row">
        <Skeleton className="h-[240px] flex-1 rounded-[18px]" />
        <Skeleton className="h-[240px] flex-1 rounded-[18px]" />
      </div>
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
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive text-white hover:bg-destructive/90"
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Demo guide &amp; keyboard shortcuts</DialogTitle>
          <DialogDescription>The 60-second story, plus every shortcut on this site.</DialogDescription>
        </DialogHeader>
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
        <DialogFooter>
          <Button onClick={onClose}>Got it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ReflectDialog({
  vendorName,
  content,
  loading,
  onClose,
}: {
  vendorName: string | null;
  content: string;
  loading: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!vendorName} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Memory reflection — {vendorName || ""}</DialogTitle>
          <DialogDescription>
            Synthesized live by Hindsight `reflect()` over this vendor&rsquo;s whole memory bank.
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex items-center gap-3 py-8 text-sm text-muted-foreground">
            <Loader2Icon className="size-5 animate-spin" /> Reflecting over retained memories…
          </div>
        ) : (
          <div className="reflect-box" style={{ marginTop: 0 }}>
            {content}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export async function copyInvoiceSummary(inv: Invoice, vendorLabel: string): Promise<boolean> {
  const ev = inv.evaluation;
  const lines = [
    `VendorLens evidence — ${inv.invoice_number} (${vendorLabel})`,
    `Amount ${fmt(inv.amount)} · ${inv.date} (${inv.weekday}) · Approver ${inv.approver} · Bank ${inv.bank_account} · Terms ${inv.terms || "-"}`,
    `Verdict: ${levelLabel(ev.level)} (${ev.score}/100)`,
    ...(ev.flags.length
      ? ev.flags.map((f) => `- ${f.title}: ${f.evidence}`)
      : ["- No anomalies against the learned baseline."]),
  ];
  try {
    await navigator.clipboard.writeText(lines.join("\n"));
    return true;
  } catch {
    return false;
  }
}

const QUICK_BADGE: Record<string, "destructive" | "warning" | "success" | "secondary"> = {
  red: "destructive",
  amber: "warning",
  green: "success",
  insufficient: "secondary",
};

export function QuickViewDialog({
  invoice,
  vendorLabel,
  onClose,
  onOpenFull,
  onCopy,
}: {
  invoice: Invoice | null;
  vendorLabel: string;
  onClose: () => void;
  onOpenFull: (id: number) => void;
  onCopy: (inv: Invoice) => void;
}) {
  const ev = invoice?.evaluation;
  return (
    <Dialog open={!!invoice} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{invoice ? invoice.invoice_number : ""}</DialogTitle>
          <DialogDescription>
            {invoice ? `${vendorLabel} · ${fmtDate(invoice.date)} (${invoice.weekday})` : ""}
          </DialogDescription>
        </DialogHeader>
        {invoice && ev && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xl font-extrabold">{fmt(invoice.amount)}</span>
              <Badge variant={QUICK_BADGE[ev.level] || "secondary"} size="lg" radius="full">
                {levelLabel(ev.level)} · {ev.score}/100
              </Badge>
              {invoice.baseline && (
                <span className="text-sm text-muted-foreground">
                  Usual median {fmt(invoice.baseline.median_amount)} · {invoice.baseline.count} history invoices
                </span>
              )}
            </div>
            <div className="mt-2">
              {ev.flags.length ? (
                ev.flags.slice(0, 4).map((f) => (
                  <div className={`flag ${f.severity === "warning" ? "warning" : f.severity === "info" ? "info" : ""}`} key={f.code + f.title}>
                    <b>{f.title}</b>
                    <p>{f.evidence}</p>
                  </div>
                ))
              ) : (
                <div className="pass-box">No anomalies against the learned baseline.</div>
              )}
              {ev.flags.length > 4 && (
                <p className="muted-sm">+{ev.flags.length - 4} more in the full detail.</p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onCopy(invoice)}>
                Copy summary
              </Button>
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              <Button onClick={() => onOpenFull(invoice.id)}>Open full detail →</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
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
