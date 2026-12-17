import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DownloadIcon, UploadIcon } from "lucide-react";
import type { AppState, Invoice } from "../types";
import { levelLabel, vendorName, QuickViewDialog, copyInvoiceSummary } from "../components";
import { downloadCSV } from "../api";
import InvoiceGrid from "../components/InvoiceGrid";
import { Frame, FramePanel } from "@/components/reui/frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type StatusFilter = "all" | "red" | "amber" | "green" | "insufficient";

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
  const [quick, setQuick] = useState<Invoice | null>(null);

  const copySummary = async (inv: Invoice) => {
    const ok = await copyInvoiceSummary(inv, vendorName(state, inv.vendor_id));
    toast(ok ? "Evidence summary copied to clipboard" : "Copy failed — clipboard unavailable.", ok ? "success" : "error");
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: state.invoices.length, red: 0, amber: 0, green: 0, insufficient: 0 };
    state.invoices.forEach((i) => {
      if (c[i.evaluation.level] != null) c[i.evaluation.level]++;
    });
    return c;
  }, [state]);

  const rows = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return state.invoices.filter((inv) => {
      if (statusFilter !== "all" && inv.evaluation.level !== statusFilter) return false;
      if (!q) return true;
      return `${inv.invoice_number} ${vendorName(state, inv.vendor_id)} ${inv.approver} ${inv.weekday}`
        .toLowerCase()
        .includes(q);
    });
  }, [state, filterText, statusFilter]);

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
        <Input
          className="w-[280px]"
          placeholder="Search invoice, vendor, approver…"
          value={filterText}
          onChange={(e) => setFilter(e.target.value)}
        />
        <Button variant="outline" size="sm" onClick={exportCsv} title="Download the filtered inbox as CSV">
          <DownloadIcon /> CSV
        </Button>
        <Button variant="outline" size="sm" onClick={() => navigate("/import")} title="Import real invoice history (CSV)">
          <UploadIcon /> Import CSV
        </Button>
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

      <Frame>
        <FramePanel>
          <InvoiceGrid
            state={state}
            rows={rows}
            onRowClick={(id) => navigate(`/invoice/${id}`)}
            onQuickView={(inv) => setQuick(inv)}
          />
        </FramePanel>
      </Frame>

      <QuickViewDialog
        invoice={quick}
        vendorLabel={quick ? vendorName(state, quick.vendor_id) : ""}
        onClose={() => setQuick(null)}
        onOpenFull={(id) => {
          setQuick(null);
          navigate(`/invoice/${id}`);
        }}
        onCopy={copySummary}
      />
    </>
  );
}
