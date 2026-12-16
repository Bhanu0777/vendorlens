import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AppState, Invoice } from "../types";
import { fmt, fmtDate, levelLabel, vendorName } from "../components";
import { downloadCSV } from "../api";

type SortMode = "risk" | "amount" | "date";
type StatusFilter = "all" | "red" | "amber" | "green" | "insufficient";

function applySort(rows: Invoice[], mode: SortMode) {
  return [...rows].sort((a, b) =>
    mode === "amount"
      ? b.amount - a.amount
      : mode === "date"
        ? a.date < b.date
          ? 1
          : -1
        : b.evaluation.score - a.evaluation.score
  );
}

export default function Inbox({
  state,
  filterText,
  setFilter,
  toast,
}: {
  state: AppState;
  filterText: string;
  setFilter: (v: string) => void;
  toast: (msg: string, type?: "success" | "error" | "warn") => void;
}) {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("risk");

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: state.invoices.length, red: 0, amber: 0, green: 0, insufficient: 0 };
    state.invoices.forEach((i) => {
      if (c[i.evaluation.level] != null) c[i.evaluation.level]++;
    });
    return c;
  }, [state]);

  const rows = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const filtered = state.invoices.filter((inv) => {
      if (statusFilter !== "all" && inv.evaluation.level !== statusFilter) return false;
      if (!q) return true;
      return `${inv.invoice_number} ${vendorName(state, inv.vendor_id)} ${inv.approver} ${inv.weekday}`
        .toLowerCase()
        .includes(q);
    });
    return applySort(filtered, sortMode);
  }, [state, filterText, statusFilter, sortMode]);

  const setSort = (m: SortMode) => setSortMode(m);

  const exportCsv = () => {
    const header = ["Invoice", "Vendor", "Amount (INR)", "Status", "Risk score", "Date", "Weekday", "Approver", "Bank account", "Terms", "Disposition"];
    const data = rows.map((inv) => [
      inv.invoice_number,
      vendorName(state, inv.vendor_id),
      String(inv.amount),
      levelLabel(inv.evaluation.level),
      String(inv.evaluation.score),
      inv.date,
      inv.weekday,
      inv.approver,
      inv.bank_account,
      inv.terms || "",
      inv.disposition || "",
    ]);
    downloadCSV("vendorlens-inbox.csv", [header, ...data]);
    toast(`Exported ${rows.length} invoice${rows.length === 1 ? "" : "s"} to CSV`);
  };

  const pills: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: counts.all },
    { key: "red", label: "High risk", count: counts.red },
    { key: "amber", label: "Verify", count: counts.amber },
    { key: "green", label: "Pass", count: counts.green },
    { key: "insufficient", label: "No baseline", count: counts.insufficient },
  ];

  return (
    <>
      <div className="page-hero">
        <div>
          <h1>AP Inbox</h1>
          <p className="sub">
            {rows.length === state.invoices.length
              ? "Every invoice, judged against its vendor\u2019s memory. Click a row for the evidence."
              : `Showing ${rows.length} of ${state.invoices.length} invoices.`}
          </p>
        </div>
        <label className="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="text"
            placeholder="Search invoice, vendor, approver…"
            value={filterText}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
        <select
          className="sort-select"
          title="Sort invoices"
          value={sortMode}
          onChange={(e) => setSort(e.target.value as SortMode)}
        >
          <option value="risk">Sort: Risk score</option>
          <option value="amount">Sort: Amount</option>
          <option value="date">Sort: Newest</option>
        </select>
        <button className="btn ghost sm" onClick={exportCsv} title="Download the filtered inbox as CSV">
          ⬇ CSV
        </button>
      </div>

      <div className="filter-pills">
        {pills.map((p) => (
          <button
            key={p.key}
            className={`fpill ${statusFilter === p.key ? "active" : ""}`}
            onClick={() => setStatusFilter(p.key)}
          >
            {p.label} <span className="fcount">{p.count}</span>
          </button>
        ))}
      </div>

      <div className="card inbox-card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th></th>
                <th>Invoice</th>
                <th>Vendor</th>
                <th className="sortable" title="Sort by amount" onClick={() => setSort("amount")}>
                  Amount <span className="sort-ind">{sortMode === "amount" ? "▼" : "↕"}</span>
                </th>
                <th className="sortable" title="Sort by risk score" onClick={() => setSort("risk")}>
                  Status <span className="sort-ind">{sortMode === "risk" ? "▼" : "↕"}</span>
                </th>
                <th className="sortable" title="Sort by date" onClick={() => setSort("date")}>
                  Date <span className="sort-ind">{sortMode === "date" ? "▼" : "↕"}</span>
                </th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((inv) => {
                  const ev = inv.evaluation;
                  return (
                    <tr key={inv.id} className="inv-row" onClick={() => navigate(`/invoice/${inv.id}`)}>
                      <td>
                        <input
                          type="checkbox"
                          readOnly
                          checked={ev.level === "red"}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </td>
                      <td>
                        <span className="inv-num">{inv.invoice_number}</span>
                        <div className="inv-meta">
                          score {ev.score}/100 · {inv.weekday}
                        </div>
                      </td>
                      <td>
                        {vendorName(state, inv.vendor_id)}
                        <div className="inv-meta">{inv.approver}</div>
                      </td>
                      <td className="amount">{fmt(inv.amount)}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <span className={`status ${ev.level}`}>
                          <span className="sdot" />
                          {levelLabel(ev.level)}
                        </span>
                        {inv.disposition && (
                          <span
                            className={`badge ${
                              inv.disposition === "fraud_confirmed"
                                ? "red"
                                : inv.disposition === "genuine_exception"
                                  ? "green"
                                  : "amber"
                            }`}
                            style={{ marginLeft: 8 }}
                          >
                            {inv.disposition}
                          </span>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }} title={inv.date}>
                        {fmtDate(inv.date)}
                      </td>
                      <td className="row-arrow">›</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="muted-sm" style={{ padding: "18px 10px" }}>
                    No invoices match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
