import { useNavigate } from "react-router-dom";
import type { AppState, SharedMemory } from "../types";
import { fmt, vendorName } from "../components";
import { DispositionBadge } from "../components/InvoiceGrid";

export default function FraudPatterns({ state, shared }: { state: AppState; shared: SharedMemory | null }) {
  const navigate = useNavigate();
  const active = state.shared_fraud_active;
  const memories = shared?.memories || [];
  const decided = state.invoices.filter((i) => i.disposition);
  const color: Record<string, string> = {
    fraud_confirmed: "red",
    genuine_exception: "green",
    needs_verification: "amber",
  };

  return (
    <>
      <div className="page-hero">
        <div>
          <h1>Fraud Patterns</h1>
          <p className="sub">The shared `fraud-patterns-shared` memory bank — lessons learned from one vendor, applied to all.</p>
        </div>
        <span className={`badge ${active ? "red" : "neutral"}`}>
          {active ? "shared pattern ACTIVE" : `shared memory: ${memories.length} pattern(s) retained`}
        </span>
      </div>

      <div className="flow-row">
        <div className="card flow-card">
          <h3>1 · Confirm fraud</h3>
          <p>
            On <b>INV-8841</b>, record <b>Confirm fraud</b> with your out-of-band verification note. The disposition is
            retained to memory.
          </p>
        </div>
        <div className="flow-arrow">→</div>
        <div className="card flow-card">
          <h3>2 · Pattern retained</h3>
          <p>
            An anonymised summary goes to the shared <b>fraud-patterns-shared</b> bank: “bank-account change + urgency =
            high risk”.
          </p>
        </div>
        <div className="flow-arrow">→</div>
        <div className="card flow-card">
          <h3>3 · Next vendor escalates</h3>
          <p>
            <b>CD-3120</b> (CloudDesk) jumps from VERIFY to <b>HIGH RISK</b> — the lesson transferred across vendors.
          </p>
        </div>
      </div>

      <div className="memory-grid">
        <div className="card">
          <h3>Shared memory bank</h3>
          <p className="muted-sm">Retained patterns from confirmed dispositions, across every vendor.</p>
          <div style={{ marginTop: 14 }}>
            {memories.length ? (
              memories.map((m, i) => {
                const genuine = /genuine exception/i.test(m.content);
                return (
                  <div key={i} className={`shared-item ${genuine ? "genuine" : ""}`}>
                    {m.content}
                    <div className="muted-sm">bank: fraud-patterns-shared · {m.ts || ""}</div>
                  </div>
                );
              })
            ) : (
              <p className="muted-sm">
                No shared patterns retained yet. Confirm a fraud on INV-8841 (Invoice Detail page) and the pattern will
                appear here — then watch CD-3120 escalate in the inbox.
              </p>
            )}
          </div>
        </div>

        <div className="card">
          <h3>Disposition timeline</h3>
          <p className="muted-sm">Every human decision the agent has retained as memory.</p>
          <div style={{ marginTop: 14 }}>
            {decided.length ? (
              <div className="timeline">
                {decided.map((inv) => (
                  <div key={inv.id} className={`tl-item ${color[inv.disposition || ""] || ""}`}>
                    <span className="tl-dot" />
                    <div className="tl-head">
                      {inv.disposition ? <DispositionBadge disposition={inv.disposition} /> : null}
                      <button className="tl-link" onClick={() => navigate(`/invoice/${inv.id}`)}>
                        {inv.invoice_number}
                      </button>
                      <span className="muted-sm">
                        {fmt(inv.amount)} · {vendorName(state, inv.vendor_id)} · {inv.date}
                      </span>
                    </div>
                    <div className="tl-body">
                      {inv.disposition_note && (
                        <>
                          “{inv.disposition_note}”
                          <br />
                        </>
                      )}
                      Flags at review: {(inv.evaluation.flags || []).map((f) => f.title).join("; ") || "none"}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-sm">
                No dispositions recorded yet. The timeline fills here as the team reviews invoices — reset restores the
                seeded state.
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
