import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { AppState } from "../types";
import { fmt } from "../components";
import { ReflectDialog, copyInvoiceSummary, QuickViewDialog } from "../components";
import InvoiceGrid, { DispositionBadge } from "../components/InvoiceGrid";
import { WeekdayChart } from "./Vendors";
import { reflectVendor } from "../api";
import { Badge } from "@/components/reui/badge";
import { Frame, FramePanel } from "@/components/reui/frame";
import { Button } from "@/components/ui/button";
import type { Invoice } from "../types";

export default function VendorDetail({
  state,
  setFilter,
  toast,
}: {
  state: AppState;
  setFilter: (v: string) => void;
  toast: (msg: string, type?: "success" | "error" | "warn") => void;
}) {
  const navigate = useNavigate();
  const { id } = useParams();
  const vendor = state.vendors.find((v) => v.id === id);
  const [reflectOpen, setReflectOpen] = useState(false);
  const [reflectContent, setReflectContent] = useState("");
  const [reflectLoading, setReflectLoading] = useState(false);
  const [quick, setQuick] = useState<Invoice | null>(null);

  if (!vendor) {
    return (
      <>
        <button className="btn ghost sm" onClick={() => navigate("/vendors")}>← All vendors</button>
        <p className="muted-sm" style={{ marginTop: 16 }}>Vendor not found.</p>
      </>
    );
  }

  const b = vendor.baseline;
  const rows = state.invoices.filter((i) => i.vendor_id === vendor.id);
  const disp = Object.entries(vendor.dispositions || {});

  const runReflect = async () => {
    setReflectOpen(true);
    setReflectLoading(true);
    setReflectContent("");
    try {
      const data = await reflectVendor(vendor.id);
      setReflectContent(data.synthesis);
    } catch {
      setReflectContent("Reflect failed — memory service unreachable. The deterministic baseline above is unaffected.");
      toast("Reflect failed — memory service unreachable.", "error");
    }
    setReflectLoading(false);
  };

  const copySummary = async (inv: Invoice) => {
    const ok = await copyInvoiceSummary(inv, vendor.name);
    toast(ok ? "Evidence summary copied to clipboard" : "Copy failed — clipboard unavailable.", ok ? "success" : "error");
  };

  return (
    <>
      <div className="detail-toprow">
        <button className="btn ghost sm" onClick={() => navigate("/vendors")}>← All vendors</button>
        <div className="detail-actions">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFilter(vendor.name);
              navigate("/inbox");
            }}
          >
            View in AP Inbox →
          </Button>
          <Button size="sm" onClick={runReflect}>
            ◈ Reflect memory (Hindsight)
          </Button>
        </div>
      </div>

      <div className="page-hero">
        <div>
          <h1>{vendor.name}</h1>
          <p className="sub">
            {vendor.category} · {vendor.terms} · {vendor.gstin || ""} · bank <span className="tabular-nums">{vendor.bank_id}</span>
          </p>
        </div>
        <Badge variant={b ? "success-light" : "secondary"} size="lg" radius="full">
          {b ? "● Baseline learned" : "No baseline yet"}
        </Badge>
      </div>

      {b ? (
        <>
          <div className="mini-stats" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", marginBottom: 16 }}>
            <div className="card mini">
              <div className="mini-head"><span>History</span></div>
              <div className="mini-num">{b.count}</div>
              <div className="mini-sub">invoices learned</div>
            </div>
            <div className="card mini">
              <div className="mini-head"><span>Median amount</span></div>
              <div className="mini-num" style={{ fontSize: 22 }}>{fmt(b.median_amount)}</div>
              <div className="mini-sub">P95 {fmt(b.p95_amount)}</div>
            </div>
            <div className="card mini">
              <div className="mini-head"><span>Usual range</span></div>
              <div className="mini-num" style={{ fontSize: 18 }}>
                {fmt(b.min_amount)} – {fmt(b.max_amount)}
              </div>
              <div className="mini-sub">min – max observed</div>
            </div>
            <div className="card mini">
              <div className="mini-head"><span>Total learned spend</span></div>
              <div className="mini-num" style={{ fontSize: 22 }}>{fmt(b.total_spend)}</div>
              <div className="mini-sub">
                Bank {b.modal_bank} · {b.modal_terms}
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 16 }}>
            <h3>Billing rhythm</h3>
            <WeekdayChart b={b} />
            <p className="muted-sm" style={{ marginTop: 10 }}>
              <b>Usual approver:</b> {b.modal_approver} · <b>All approvers:</b>{" "}
              {Object.entries(b.approvers).map(([k, c]) => `${k} (${c})`).join(" · ")}
            </p>
            <p className="muted-sm">
              <b>Bank accounts seen:</b>{" "}
              {Object.entries(b.bank_accounts).map(([k, c]) => `${k} (${c})`).join(" · ")}
            </p>
            {disp.length > 0 && (
              <div className="disp-row">
                {disp.map(([k, c]) => (
                  <span key={k} className="inline-flex items-center gap-1.5">
                    <DispositionBadge disposition={k} /> <span className="muted-sm">× {c}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="muted-sm" style={{ marginBottom: 16 }}>
          Cold start — no invoice history yet. VendorLens cannot judge normality for this vendor and will say so.
        </p>
      )}

      <Frame>
        <FramePanel>
          <h3 style={{ marginBottom: 12 }}>Invoices from {vendor.name}</h3>
          <InvoiceGrid
            state={state}
            rows={rows}
            onRowClick={(eid) => navigate(`/invoice/${eid}`)}
            onQuickView={(inv) => setQuick(inv)}
          />
        </FramePanel>
      </Frame>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Retained memories — {vendor.name}</h3>
        {vendor.memories.length ? (
          <ul className="memories">
            {vendor.memories.map((m, i) => (
              <li key={i}>{m.content}</li>
            ))}
          </ul>
        ) : (
          <p className="muted-sm">No retained memories yet for this bank.</p>
        )}
      </div>

      <ReflectDialog
        vendorName={reflectOpen ? vendor.name : null}
        content={reflectContent}
        loading={reflectLoading}
        onClose={() => setReflectOpen(false)}
      />
      <QuickViewDialog
        invoice={quick}
        vendorLabel={vendor.name}
        onClose={() => setQuick(null)}
        onOpenFull={(eid) => {
          setQuick(null);
          navigate(`/invoice/${eid}`);
        }}
        onCopy={copySummary}
      />
    </>
  );
}
