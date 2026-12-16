import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { AppState, Vendor } from "../types";
import { Counter, fmt, fmtCompact, fmtDate, levelLabel, vendorName } from "../components";

function greeting() {
  const h = new Date().getHours();
  const word = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return `${word}, AP Team`;
}

function miniBankHtml(v: Vendor, idx: number) {
  const b = v.baseline;
  return (
    <div key={v.id} className={`mini-bank ${idx === 0 ? "black" : "orange"}`}>
      <span className={`status-pill ${b ? "" : "off"}`}>{b ? "● Active" : "No baseline"}</span>
      <div className="mb-name">{v.name}</div>
      <div className="mb-bank">{b ? b.modal_bank : "No bank yet"}</div>
      <div className="mb-sub">
        {b ? `Median ${fmt(b.median_amount)} · ${b.modal_approver}` : "Awaiting first history"}
      </div>
    </div>
  );
}

export default function Overview({
  state,
  filterText,
  setFilter,
}: {
  state: AppState;
  filterText: string;
  setFilter: (v: string) => void;
}) {
  const navigate = useNavigate();
  const invs = state.invoices;
  const flagged = invs.filter((i) => ["red", "amber"].includes(i.evaluation.level));
  const high = invs.filter((i) => i.evaluation.level === "red");
  const verify = invs.filter((i) => i.evaluation.level === "amber");
  const pass = invs.filter((i) => i.evaluation.level === "green");
  const noBase = invs.filter((i) => i.evaluation.level === "insufficient");
  const memories = state.vendors.reduce((s, v) => s + (v.memories?.length || 0), 0);
  const learned = state.vendors.filter((v) => v.baseline).length;
  const historyTotal = state.vendors.reduce((s, v) => s + (v.history_count || 0), 0);
  const pct = state.vendors.length ? Math.round((learned / state.vendors.length) * 100) : 0;
  const atRiskAmt = flagged.reduce((s, i) => s + i.amount, 0);

  const worst = useMemo(
    () => [...invs].sort((a, b) => b.evaluation.score - a.evaluation.score)[0],
    [invs]
  );

  const perVendor = state.vendors
    .map((v) => {
      const mine = invs.filter((i) => i.vendor_id === v.id);
      const flaggedAmt = mine
        .filter((i) => ["red", "amber"].includes(i.evaluation.level))
        .reduce((s, i) => s + i.amount, 0);
      const clearAmt = mine
        .filter((i) => !["red", "amber"].includes(i.evaluation.level))
        .reduce((s, i) => s + i.amount, 0);
      return { name: v.name.split(" ")[0], flaggedAmt, clearAmt, total: flaggedAmt + clearAmt };
    })
    .filter((d) => d.total > 0);
  const maxTotal = Math.max(...perVendor.map((d) => d.total), 1);

  const q = filterText.trim().toLowerCase();
  const recentRows = [...invs]
    .filter(
      (inv) =>
        !q ||
        `${inv.invoice_number} ${vendorName(state, inv.vendor_id)} ${inv.approver}`.toLowerCase().includes(q)
    )
    .sort((a, b) => b.evaluation.score - a.evaluation.score);

  return (
    <>
      <div className="page-hero">
        <div>
          <h1>{greeting()}</h1>
          <p className="sub">Stay on top of vendor payments, monitor invoice risk, and track what the agent remembers.</p>
        </div>
      </div>

      <div className="ov-grid">
        <div className="card balance-card">
          <div className="card-label">
            Payments at Risk <span className="inr-chip">₹ INR ▾</span>
          </div>
          <div className="big-num">
            <Counter value={atRiskAmt} formatter={fmt} />
          </div>
          {flagged.length ? (
            <div className="flagged-line">
              ▲ {flagged.length} invoice{flagged.length === 1 ? "" : "s"} flagged <span>of {invs.length} in inbox</span>
            </div>
          ) : (
            <div className="flagged-line ok">All clear — nothing flagged</div>
          )}
          <div className="balance-actions">
            <button className="btn primary" onClick={() => worst && navigate(`/invoice/${worst.id}`)}>
              ➔ Review highest risk
            </button>
            <button className="btn ghost" onClick={() => navigate("/inbox")}>
              ⇄ AP Inbox
            </button>
          </div>
          <div className="wallets">
            <div className="wallets-head">
              Vendors <span className="muted-sm">|</span> Total {state.vendors.length} vendors
            </div>
            <div className="wallet-tiles">
              {state.vendors.slice(0, 3).map((v) => (
                <div className="wallet-tile" key={v.id}>
                  <div className="w-name">{v.name}</div>
                  <div className="w-amt">{v.baseline ? fmt(v.baseline.median_amount) : "—"}</div>
                  <div className={`w-stat ${v.baseline ? "" : "off"}`}>{v.baseline ? "Active" : "No baseline"}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mini-stats">
          <div className="card mini orange">
            <div className="mini-head">
              <span>High Risk</span>
              <span className="mini-icon">▲</span>
            </div>
            <div className="mini-num">
              <Counter value={high.length} formatter={(n) => String(n)} />
            </div>
            <div className="mini-sub">
              {high.length ? (
                <>
                  <b>{fmt(high.reduce((s, i) => s + i.amount, 0))}</b> held for verification
                </>
              ) : (
                "Nothing high-risk"
              )}
            </div>
          </div>
          <div className="card mini">
            <div className="mini-head">
              <span>Needs Verify</span>
              <span className="mini-icon">◎</span>
            </div>
            <div className="mini-num">
              <Counter value={verify.length} formatter={(n) => String(n)} />
            </div>
            <div className="mini-sub">
              {verify.length ? `${fmt(verify.reduce((s, i) => s + i.amount, 0))} needs a second look` : "Nothing awaiting verify"}
            </div>
          </div>
          <div className="card mini">
            <div className="mini-head">
              <span>Passed Clear</span>
              <span className="mini-icon">✓</span>
            </div>
            <div className="mini-num">
              <Counter value={pass.length} formatter={(n) => String(n)} />
            </div>
            <div className="mini-sub">
              {noBase.length} new vendor{noBase.length === 1 ? "" : "s"} without baseline
            </div>
          </div>
          <div className="card mini">
            <div className="mini-head">
              <span>Memories Retained</span>
              <span className="mini-icon">◈</span>
            </div>
            <div className="mini-num">
              <Counter value={memories} formatter={(n) => String(n)} />
            </div>
            <div className="mini-sub">across {state.vendors.length} vendor banks</div>
          </div>
        </div>

        <div className="card chart-card">
          <div className="card-head-row">
            <div>
              <h3>Risk Exposure</h3>
              <p className="muted-sm">View your risk exposure in a certain period of time</p>
            </div>
          </div>
          <div className="chart-inner-head">
            <span>Flagged vs Clear</span>
            <div className="legend">
              <span className="lg flag" /> Flagged <span className="lg clear" /> Clear
            </div>
          </div>
          <div className="chart-wrap">
            <div className="chart-axis">
              {[1, 0.75, 0.5, 0.25, 0].map((f) => (
                <span key={f}>{fmtCompact(maxTotal * f)}</span>
              ))}
            </div>
            <div className="chart">
              {perVendor.length ? (
                perVendor.map((d) => {
                  const flagPct = Math.round((d.flaggedAmt / maxTotal) * 100);
                  const clearPct = Math.round((d.clearAmt / maxTotal) * 100);
                  return (
                    <div className="bar-col" key={d.name}>
                      <div className="bar-amt" style={{ color: d.flaggedAmt ? "var(--orange2)" : "var(--muted)" }}>
                        {d.flaggedAmt ? fmt(d.flaggedAmt) : ""}
                      </div>
                      <div className="bar-stack">
                        {d.flaggedAmt > 0 && (
                          <div className={`bar-seg flag ${d.clearAmt === 0 ? "only" : ""}`} style={{ height: `${flagPct}%` }} />
                        )}
                        {d.clearAmt > 0 && (
                          <div className={`bar-seg clear ${d.flaggedAmt === 0 ? "only" : ""}`} style={{ height: `${clearPct}%` }} />
                        )}
                      </div>
                      <div className="bar-label">{d.name}</div>
                    </div>
                  );
                })
              ) : (
                <p className="muted-sm">No inbox invoices to chart.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="ov-bottom">
        <div className="left-col">
          <div className="card">
            <h3>Memory Coverage</h3>
            <div className="progress">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="progress-meta">
              <span>
                {learned} of {state.vendors.length} vendors learned · {historyTotal} history invoices
              </span>
              <span>{pct}%</span>
            </div>
            <div className="coverage-note">
              <p>
                <b>How the agent learns</b>
              </p>
              <ol className="learn-steps">
                <li>
                  <b>Learn</b> — baselines from 12 months of history per vendor.
                </li>
                <li>
                  <b>Flag</b> — invoices that break that vendor&rsquo;s pattern, with exact evidence counts.
                </li>
                <li>
                  <b>Retain</b> — every human disposition goes to Hindsight; fraud patterns transfer across vendors.
                </li>
              </ol>
            </div>
          </div>

          <div className="card">
            <div className="card-head-row">
              <h3>
                <span className="mini-icon inline">▣</span> Vendor Banks
              </h3>
              <button className="btn ghost sm" onClick={() => navigate("/vendors")}>
                View all →
              </button>
            </div>
            <div className="my-cards">{state.vendors.slice(0, 2).map((v, i) => miniBankHtml(v, i))}</div>
          </div>
        </div>

        <div className="card recent-card">
          <div className="card-head-row">
            <h3>Recent Invoices</h3>
            <div className="inbox-tools">
              <label className="search-box">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  type="text"
                  placeholder="Search"
                  value={filterText}
                  onChange={(e) => setFilter(e.target.value)}
                />
              </label>
              <button className="btn ghost sm" onClick={() => navigate("/inbox")}>
                Filter ⧩
              </button>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>Invoice</th>
                  <th>Vendor</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {recentRows.length ? (
                  recentRows.map((inv) => (
                    <tr key={inv.id} className="inv-row" onClick={() => navigate(`/invoice/${inv.id}`)}>
                      <td>
                        <input
                          type="checkbox"
                          readOnly
                          checked={inv.evaluation.level === "red"}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </td>
                      <td>
                        <span className="inv-num">{inv.invoice_number}</span>
                      </td>
                      <td>
                        {vendorName(state, inv.vendor_id)}
                        <div className="inv-meta">{inv.approver}</div>
                      </td>
                      <td className="amount">{fmt(inv.amount)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <span className={`status ${inv.evaluation.level}`}>
                          <span className="sdot" />
                          {levelLabel(inv.evaluation.level)}
                        </span>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }} title={inv.date}>
                        {fmtDate(inv.date)}
                      </td>
                      <td className="row-arrow">···</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="muted-sm" style={{ padding: "18px 10px" }}>
                      No invoices match “{filterText}”.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
