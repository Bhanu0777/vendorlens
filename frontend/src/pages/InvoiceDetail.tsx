import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { InfoIcon } from "lucide-react";
import type { AppState } from "../types";
import { ScoreRing, fmt, fmtDate, levelLabel, vendorName } from "../components";
import { askInvoice, clearDisposition, postDisposition } from "../api";
import { Badge } from "@/components/reui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert";

const VERDICT_VARIANT: Record<string, "destructive" | "warning" | "success" | "secondary"> = {
  red: "destructive",
  amber: "warning",
  green: "success",
  insufficient: "secondary",
};

type ToastFn = (
  msg: string,
  type?: "success" | "error" | "warn",
  action?: { label: string; fn: () => void | Promise<void> }
) => void;

export default function InvoiceDetail({
  state,
  memoryOn,
  reload,
  toast,
}: {
  state: AppState;
  memoryOn: boolean;
  reload: () => Promise<void>;
  toast: ToastFn;
}) {
  const navigate = useNavigate();
  const { id } = useParams();
  const paramId = id ? parseInt(id, 10) : NaN;
  const inv =
    state.invoices.find((i) => i.id === paramId) ||
    [...state.invoices].sort((a, b) => b.evaluation.score - a.evaluation.score)[0];

  const [question, setQuestion] = useState("Why is this invoice suspicious? What should I do next?");
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  // Reset the ask box when switching invoices
  useEffect(() => {
    setAnswer(null);
    setNote("");
  }, [inv?.id]);

  if (!inv) {
    return <p className="muted-sm">No invoices available.</p>;
  }

  const ev = inv.evaluation;
  const vendor = state.vendors.find((v) => v.id === inv.vendor_id);
  const b = inv.baseline;

  const runAsk = async () => {
    setAsking(true);
    setAnswer("Thinking…");
    try {
      const data = await askInvoice(inv.id, question, memoryOn);
      setAnswer(data.answer);
    } catch {
      setAnswer("The agent could not be reached. The evidence panel is unaffected.");
      toast("Ask-the-agent failed — check the server is running.", "error");
    }
    setAsking(false);
  };

  const doDisposition = async (decision: string) => {
    setSaving(true);
    try {
      const data = await postDisposition(inv.id, decision, note);
      if (data.ok) {
        toast(`Disposition retained to memory: ${decision.replace(/_/g, " ")}`, "success", {
          label: "Undo",
          fn: async () => {
            await clearDisposition(inv.id);
            await reload();
            toast("Disposition withdrawn — invoice returned to pending");
          },
        });
        await reload();
      } else {
        toast("Could not record that disposition.", "error");
      }
    } catch {
      toast("Could not record that disposition.", "error");
    }
    setSaving(false);
  };

  const copySummary = async () => {
    const lines = [
      `VendorLens evidence — ${inv.invoice_number} (${vendorName(state, inv.vendor_id)})`,
      `Amount ${fmt(inv.amount)} · ${inv.date} (${inv.weekday}) · Approver ${inv.approver} · Bank ${inv.bank_account} · Terms ${inv.terms || "-"}`,
      `Verdict: ${levelLabel(ev.level)} (${ev.score}/100)`,
      ...(ev.flags.length
        ? ev.flags.map((f) => `- ${f.title}: ${f.evidence}`)
        : ["- No anomalies against the learned baseline."]),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast("Evidence summary copied to clipboard");
    } catch {
      toast("Copy failed — clipboard unavailable in this browser.", "error");
    }
  };

  return (
    <>
      <div className="detail-toprow">
        <button className="btn ghost sm" onClick={() => navigate("/inbox")}>
          ← Back to inbox
        </button>
        <div className="invoice-switcher">
          {state.invoices.map((i) => (
            <button
              key={i.id}
              className={`inv-chip ${i.id === inv.id ? "active" : ""}`}
              onClick={() => navigate(`/invoice/${i.id}`)}
            >
              {i.invoice_number}
            </button>
          ))}
        </div>
        <div className="detail-actions">
          <button className="btn ghost sm" onClick={copySummary}>
            ⧉ Copy summary
          </button>
          <button className="btn ghost sm" onClick={() => window.print()}>
            ⎙ Print evidence
          </button>
        </div>
      </div>

      <div className="card detail-card">
        <div className="detail-grid">
          <div>
            <div className="inv-head">
              <h3>{inv.invoice_number}</h3>
              <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <ScoreRing score={ev.score} level={ev.level} />
                <Badge variant={VERDICT_VARIANT[ev.level] || "secondary"} size="lg" radius="full">
                  {levelLabel(ev.level)}
                </Badge>
              </span>
            </div>
            <p className="muted-sm" style={{ marginTop: 20 }}>
              {vendor ? vendor.name : inv.vendor_id} · {fmtDate(inv.date)} ({inv.weekday})
            </p>
            <div className="amount" style={{ fontSize: 26, marginTop: 10 }}>
              {fmt(inv.amount)}
            </div>
            <dl className="kv detail-kv">
              <dt>Approver</dt>
              <dd>{inv.approver}</dd>
              <dt>Bank account</dt>
              <dd>{inv.bank_account}</dd>
              <dt>Terms</dt>
              <dd>{inv.terms || "-"}</dd>
              <dt>Status</dt>
              <dd>{inv.disposition || inv.status}</dd>
            </dl>
            <p className="muted-sm">
              <b>Submitted note:</b> {inv.submitted_note || "-"}
            </p>

            <h4>Memory evidence</h4>
            {!memoryOn ? (
              <Alert variant="info" role="status">
                <InfoIcon />
                <AlertTitle>Memory OFF — agent sees this invoice in isolation</AlertTitle>
                <AlertDescription>
                  “Invoice appears valid. GST number matches the vendor record and the format is correct.” Turn
                  Hindsight Memory ON (top bar) to see what the agent remembers about this vendor.
                </AlertDescription>
              </Alert>
            ) : ev.level === "insufficient" ? (
              ev.flags.map((f) => (
                <div className="flag info" key={f.code}>
                  <b>{f.title}</b>
                  <p>{f.evidence}</p>
                </div>
              ))
            ) : !ev.flags.length ? (
              <div className="pass-box">
                <b>No anomalies.</b> Amount, billing day, bank account, approver and terms all match this vendor&rsquo;s
                learned pattern ({b ? b.count : 0} past invoices).
              </div>
            ) : (
              <>
                <p className="muted-sm" style={{ marginBottom: 8 }}>
                  {ev.flags.length} flag{ev.flags.length === 1 ? "" : "s"} against {vendorName(state, inv.vendor_id)}&rsquo;s learned pattern
                </p>
                {ev.flags.map((f) => (
                  <div
                    className={`flag ${f.severity === "warning" ? "warning" : f.severity === "info" ? "info" : ""}`}
                    key={f.code + f.title}
                  >
                    <b>{f.title}</b>
                    <p>{f.evidence}</p>
                  </div>
                ))}
              </>
            )}

            <div className="baseline-box">
              <h4 style={{ marginTop: 0 }}>Learned baseline — {vendorName(state, inv.vendor_id)}</h4>
              {b ? (
                <dl className="kv detail-kv" style={{ marginTop: 0 }}>
                  <dt>History</dt>
                  <dd>{b.count} invoices</dd>
                  <dt>Median amount</dt>
                  <dd>{fmt(b.median_amount)}</dd>
                  <dt>Usual range</dt>
                  <dd>
                    {fmt(b.min_amount)} – {fmt(b.max_amount)}
                  </dd>
                  <dt>Usual bank</dt>
                  <dd>{b.modal_bank}</dd>
                  <dt>Usual approver</dt>
                  <dd>{b.modal_approver}</dd>
                  <dt>Usual terms</dt>
                  <dd>{b.modal_terms}</dd>
                  <dt>Total spend learned</dt>
                  <dd>{b.total_spend != null ? fmt(b.total_spend) : "—"}</dd>
                </dl>
              ) : (
                <p className="muted-sm">No baseline yet — this vendor has no history on record. VendorLens refuses to guess.</p>
              )}
            </div>
          </div>

          <div className="detail-side">
            <h4 style={{ marginTop: 0 }}>Ask the agent</h4>
            <div className="ask-row">
              <input type="text" value={question} onChange={(e) => setQuestion(e.target.value)} />
              <button className={`btn primary ${asking ? "loading" : ""}`} onClick={runAsk} disabled={asking}>
                Ask · memory {memoryOn ? "ON" : "OFF"}
              </button>
            </div>
            {answer !== null && <div className="answer">{answer}</div>}

            <h4>Record disposition — retained to memory</h4>
            <textarea
              placeholder="e.g. Vendor confirmed by phone on known number: their email was hacked, bank never changed."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="ask-row">
              <button className="btn danger" disabled={saving} onClick={() => doDisposition("fraud_confirmed")}>
                Confirm fraud
              </button>
              <button className="btn ok" disabled={saving} onClick={() => doDisposition("genuine_exception")}>
                Genuine exception
              </button>
              <button className="btn warn" disabled={saving} onClick={() => doDisposition("needs_verification")}>
                Needs verification
              </button>
            </div>
            {inv.disposition && (
              <p className="muted-sm" style={{ marginTop: 10 }}>
                Last disposition: <b>{inv.disposition}</b>
                {inv.disposition_note ? ` — “${inv.disposition_note}”` : ""} · retained to Hindsight.
              </p>
            )}

            {vendor && vendor.memories.length > 0 && (
              <>
                <h4>Retained memories — {vendor.name}</h4>
                <ul className="memories">
                  {vendor.memories.map((m, i) => (
                    <li key={i}>{m.content}</li>
                  ))}
                </ul>
              </>
            )}
            <h4>Jump to another invoice</h4>
            <div className="ask-row">
              <button className="btn ghost sm" onClick={() => navigate("/vendors")}>
                See all vendor memory →
              </button>
              <button className="btn ghost sm" onClick={() => navigate("/memory")}>
                See fraud patterns →
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
