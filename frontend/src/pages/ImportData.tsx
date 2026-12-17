import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileSpreadsheetIcon, TriangleAlertIcon, UploadIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconTile } from "@/components/reui/icon-tile";

interface ImportResult {
  imported: number;
  vendors: Record<string, number>;
  errors: { row: number; error: string }[];
}

export default function ImportData({
  reload,
  toast,
}: {
  reload: () => Promise<void>;
  toast: (msg: string, type?: "success" | "error" | "warn") => void;
}) {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const doImport = async () => {
    if (!file) return;
    setImporting(true);
    setError(null);
    setResult(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/import/invoices", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = (data as { detail?: { message?: string; errors?: { row: number; error: string }[] } | string }).detail;
        const msg =
          (typeof detail === "object" && detail?.message) ||
          (typeof detail === "string" && detail) ||
          `Import failed (HTTP ${res.status})`;
        const rowErrors =
          typeof detail === "object" && Array.isArray(detail?.errors)
            ? detail.errors.map((e) => `Row ${e.row}: ${e.error}`).join(" · ")
            : "";
        throw new Error(rowErrors ? `${msg} — ${rowErrors}` : msg);
      }
      const out = data as ImportResult;
      setResult(out);
      await reload();
      toast(
        `Imported ${out.imported} real invoices across ${Object.keys(out.vendors).length} vendor(s)`,
        out.errors.length ? "warn" : "success"
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      toast("Import failed — see the error below", "error");
    }
    setImporting(false);
  };

  return (
    <>
      <div className="page-hero">
        <div>
          <h1>Import Real Data</h1>
          <p className="sub">
            Upload your actual invoice history (CSV). Every baseline, median, weekday count and flag is then computed
            from <b>your rows</b> — nothing is hard-coded.
          </p>
        </div>
        <div className="detail-actions">
          <Button variant="outline" onClick={() => navigate("/inbox")}>
            ← Back to AP Inbox
          </Button>
          <a className="btn ghost" href="/api/import/template" download="vendorlens-template.csv">
            ⬇ Download CSV template
          </a>
        </div>
      </div>

      <Alert variant="warning" role="status" className="mb-4">
        <TriangleAlertIcon />
        <AlertTitle>Replace semantics — read before importing</AlertTitle>
        <AlertDescription>
          For every vendor in your file, their existing history (and any pending inbox invoices) is replaced by your
          rows. The seeded sample dataset returns when you click Reset demo. A factual profile summary of the imported
          history is retained to that vendor&rsquo;s Hindsight bank.
        </AlertDescription>
      </Alert>

      <div className="card" style={{ maxWidth: 760 }}>
        <h3 className="flex items-center gap-2">
          <IconTile variant="soft" size="sm" className="text-primary" aria-hidden="true">
            <FileSpreadsheetIcon />
          </IconTile>
          Invoice history CSV
        </h3>
        <p className="muted-sm" style={{ marginTop: 8 }}>
          Required columns: <code>vendor</code>, <code>invoice_number</code>, <code>date</code> (YYYY-MM-DD preferred),
          <code>amount</code>. Optional: <code>approver</code>, <code>bank_account</code>, <code>terms</code>,{" "}
          <code>category</code>. Weekday is derived from the date — never hand-typed.
        </p>
        <div className="flex flex-wrap items-center gap-3" style={{ marginTop: 18 }}>
          <Input
            type="file"
            accept=".csv,text/csv"
            className="w-[320px]"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <Button onClick={doImport} disabled={!file || importing} className={importing ? "loading" : ""}>
            <UploadIcon aria-hidden="true" /> {importing ? "Importing…" : "Import invoices"}
          </Button>
        </div>
        {file && (
          <p className="muted-sm" style={{ marginTop: 10 }}>
            Selected: <b>{file.name}</b> · {(file.size / 1024).toFixed(1)} KB
          </p>
        )}

        {error && (
          <Alert variant="destructive" className="mt-4">
            <TriangleAlertIcon />
            <AlertTitle>Import failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <div style={{ marginTop: 18 }}>
            <Alert variant="success" role="status">
              <AlertTitle>
                Imported {result.imported} real invoice{result.imported === 1 ? "" : "s"}
              </AlertTitle>
              <AlertDescription>
                {Object.entries(result.vendors)
                  .map(([name, count]) => `${name}: ${count}`)
                  .join(" · ")}
                . Baselines, flags and statistics now come from these rows.
              </AlertDescription>
            </Alert>
            {result.errors.length > 0 && (
              <Alert variant="warning" className="mt-3">
                <TriangleAlertIcon />
                <AlertTitle>{result.errors.length} row(s) skipped</AlertTitle>
                <AlertDescription>
                  {result.errors.slice(0, 10).map((e) => `Row ${e.row}: ${e.error}`).join(" · ")}
                  {result.errors.length > 10 ? ` · …and ${result.errors.length - 10} more` : ""}
                </AlertDescription>
              </Alert>
            )}
            <div className="vendor-actions">
              <Button onClick={() => navigate("/inbox")}>See results in AP Inbox →</Button>
              <Button variant="outline" onClick={() => navigate("/vendors")}>
                View computed baselines →
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="card" style={{ maxWidth: 760, marginTop: 16 }}>
        <h3>How to prepare the CSV</h3>
        <ol className="help-steps">
          <li>Download the template above and replace the example rows with your real history (keep the header row).</li>
          <li>One vendor name per supplier — spelling must be consistent, it defines the vendor identity.</li>
          <li>Amounts as plain numbers (commas/₹ tolerated); dates as YYYY-MM-DD for zero ambiguity.</li>
          <li>Import, then verify: Vendors page shows your computed median/range/weekday chart; Inbox verdicts use them.</li>
          <li>Want the sample demo back? Reset demo (top bar ↺) restores the seeded dataset and banks.</li>
        </ol>
      </div>
    </>
  );
}
