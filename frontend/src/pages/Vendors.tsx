import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AppState, Baseline } from "../types";
import { fmt, ReflectDialog } from "../components";
import { reflectVendor } from "../api";
import { DispositionBadge } from "../components/InvoiceGrid";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function WeekdayChart({ b }: { b: Baseline }) {
  const counts = WEEKDAYS.map((d) => b.weekday_counts[d] || 0);
  const max = Math.max(...counts, 1);
  return (
    <>
      <div className="wd-chart">
        {WEEKDAYS.map((d, i) => {
          const c = counts[i];
          const h = Math.max(4, Math.round((c / max) * 100));
          return (
            <div className="wd-col" key={d} title={`${d}: ${c} past invoices`}>
              <div className="wd-count">{c}</div>
              <div className={`wd-bar ${c === 0 ? "zero" : ""}`} style={{ height: `${h}%` }} />
              <div className="wd-lab">{d}</div>
            </div>
          );
        })}
      </div>
      <p className="muted-sm">Billing rhythm learned from history · dashed = never billed that weekday</p>
    </>
  );
}

export default function Vendors({
  state,
  setFilter,
  toast,
}: {
  state: AppState;
  setFilter: (v: string) => void;
  toast: (msg: string, type?: "success" | "error" | "warn") => void;
}) {
  const navigate = useNavigate();
  const [reflecting, setReflecting] = useState<string | null>(null);
  const [reflectOpenId, setReflectOpenId] = useState<string | null>(null);
  const [reflectContent, setReflectContent] = useState("");

  const viewInvoices = (name: string) => {
    setFilter(name);
    navigate("/inbox");
  };

  const runReflect = async (vendorId: string) => {
    setReflecting(vendorId);
    setReflectOpenId(vendorId);
    setReflectContent("");
    try {
      const data = await reflectVendor(vendorId);
      setReflectContent(data.synthesis);
      toast("Memory reflection ready");
    } catch {
      setReflectContent("Reflect failed — memory service unreachable. The deterministic baseline above is unaffected.");
      toast("Reflect failed — memory service unreachable.", "error");
    }
    setReflecting(null);
  };

  return (
    <>
      <div className="page-hero">
        <div>
          <h1>Vendors &amp; Memory</h1>
          <p className="sub">
            One Hindsight memory bank per vendor — baselines, billing rhythm, exceptions and everything the agent remembers.
          </p>
        </div>
      </div>
      <div className="vendor-grid">
        {state.vendors.map((v) => {
          const b = v.baseline;
          const disp = Object.entries(v.dispositions || {});
          return (
            <div className="card vendor-detail" key={v.id}>
              <div className="bank-top">
                <button
                  className="tl-link"
                  style={{ fontSize: 17 }}
                  onClick={() => navigate(`/vendors/${v.id}`)}
                  title={`Open ${v.name} page`}
                >
                  {v.name} →
                </button>
                <span className="status-pill" style={{ border: "1px solid var(--line)" }}>
                  {b ? "● Baseline learned" : "No baseline"}
                </span>
              </div>
              <p className="muted-sm">
                {v.category} · {v.terms} · {v.gstin || ""}
              </p>
              {b ? (
                <>
                  <dl className="kv detail-kv">
                    <dt>History</dt>
                    <dd>{b.count} invoices</dd>
                    <dt>Median / P95</dt>
                    <dd>
                      {fmt(b.median_amount)} / {fmt(b.p95_amount)}
                    </dd>
                    <dt>Range</dt>
                    <dd>
                      {fmt(b.min_amount)} – {fmt(b.max_amount)}
                    </dd>
                    <dt>Total learned spend</dt>
                    <dd>{fmt(b.total_spend)}</dd>
                  </dl>
                  <WeekdayChart b={b} />
                  <p className="muted-sm" style={{ marginTop: 10 }}>
                    <b>Usual approver:</b> {b.modal_approver} · <b>Bank:</b> {b.modal_bank} · <b>Terms:</b> {b.modal_terms}
                  </p>
                  <p className="muted-sm">
                    <b>All approvers:</b>{" "}
                    {Object.entries(b.approvers)
                      .map(([k, c]) => `${k} (${c})`)
                      .join(" · ")}
                  </p>
                </>
              ) : (
                <p className="muted-sm">
                  Cold start — no invoice history yet. VendorLens cannot judge normality for this vendor and will say so.
                </p>
              )}
              {disp.length > 0 && (
                <div className="disp-row">
                  {disp.map(([k, c]) => (
                    <span key={k} className="inline-flex items-center gap-1.5">
                      <DispositionBadge disposition={k} /> <span className="muted-sm">× {c}</span>
                    </span>
                  ))}
                </div>
              )}
              <div className="vendor-actions">
                <button className="btn primary sm" onClick={() => navigate(`/vendors/${v.id}`)}>
                  Open vendor page →
                </button>
                <button className="btn ghost sm" onClick={() => viewInvoices(v.name)}>
                  View invoices
                </button>
                <button
                  className={`btn ghost sm ${reflecting === v.id ? "loading" : ""}`}
                  disabled={reflecting === v.id}
                  onClick={() => runReflect(v.id)}
                >
                  ◈ Reflect memory (Hindsight)
                </button>
              </div>
              <ReflectDialog
                vendorName={reflectOpenId === v.id ? v.name : null}
                content={reflectContent}
                loading={reflecting === v.id}
                onClose={() => setReflectOpenId(null)}
              />
              {v.memories.length ? (
                <details className="mem-details">
                  <summary>Retained memories ({v.memories.length})</summary>
                  <ul className="memories">
                    {v.memories.map((m, i) => (
                      <li key={i}>{m.content}</li>
                    ))}
                  </ul>
                </details>
              ) : (
                <p className="muted-sm" style={{ marginTop: 12 }}>
                  No retained memories yet for this bank.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
