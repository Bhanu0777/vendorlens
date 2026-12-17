"""VendorLens API + dashboard server.

Run:  py -m uvicorn app.main:app --port 8010
Then open http://localhost:8010
"""
import csv
import io
import os
import re
import sqlite3
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .baseline import WEEKDAYS, compute_baseline
from .engine import evaluate_invoice
from .memory import get_memory
from .seed import DB_PATH, seed_database, seed_memory

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "app" / "static"


def _load_dotenv():
    env_path = BASE_DIR / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, val = line.partition("=")
        os.environ.setdefault(key.strip(), val.strip())


_load_dotenv()
mem = get_memory()


def _ensure_seeded():
    if not DB_PATH.exists():
        seed_database()
        seed_memory()


@asynccontextmanager
async def lifespan(_app):
    try:
        _ensure_seeded()
    except Exception as exc:  # never crash startup; seeding retries per-request
        print(f"startup seed deferred: {type(exc).__name__}: {exc}", flush=True)
    yield


app = FastAPI(title="VendorLens — Invoice Memory Agent", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def no_cache_dashboard(request, call_next):
    """Never serve a stale mix of old HTML + new JS after a UI update."""
    response = await call_next(request)
    if request.url.path in ("/", "/assets") or request.url.path.startswith(("/static/", "/assets/")):
        response.headers["Cache-Control"] = "no-cache, must-revalidate"
    return response


def _conn():
    _ensure_seeded()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _rows(sql, params=()):
    conn = _conn()
    try:
        return [dict(r) for r in conn.execute(sql, params).fetchall()]
    finally:
        conn.close()


def _shared_fraud_active():
    """True if a confirmed fraud involved a bank-account change."""
    conn = _conn()
    try:
        fraud = conn.execute(
            "SELECT i.* FROM inbox_invoices i WHERE i.disposition='fraud_confirmed'"
        ).fetchall()
        for inv in fraud:
            hist = [dict(r) for r in conn.execute(
                "SELECT * FROM history_invoices WHERE vendor_id=?", (inv["vendor_id"],)).fetchall()]
            baseline = compute_baseline(hist)
            if baseline and inv["bank_account"] not in baseline["bank_accounts"]:
                return True
        return False
    finally:
        conn.close()


def _shared_recalled_texts():
    """Recall from the fraud-patterns-shared bank (Hindsight-driven escalation).

    Returns the recalled texts so the engine can surface exact memory excerpts
    in the evidence panel rather than a generic boolean.
    Falls back to [] when memory is local — in that case shared_fraud_active
    (SQLite boolean) still drives escalation as a backup.
    """
    try:
        return mem.recall(
            "fraud-patterns-shared",
            "confirmed fraud bank account change pattern",
            limit=5,
        )
    except Exception:
        return []


def _enrich_invoice(inv):
    hist = _rows("SELECT * FROM history_invoices WHERE vendor_id=? ORDER BY date", (inv["vendor_id"],))
    baseline = compute_baseline(hist)
    shared_recalled = _shared_recalled_texts()
    evaluation = evaluate_invoice(
        inv, baseline, hist,
        shared_fraud_active=_shared_fraud_active(),
        shared_recalled=shared_recalled,
    )
    return {**inv, "evaluation": evaluation, "baseline": _baseline_public(baseline)}


def _baseline_public(b):
    if b is None:
        return None
    return {k: v for k, v in b.items() if k != "amounts_sorted"}


def _vendor_payload(v):
    hist = _rows("SELECT * FROM history_invoices WHERE vendor_id=? ORDER BY date", (v["id"],))
    baseline = compute_baseline(hist)
    dispositions = _rows(
        "SELECT disposition, COUNT(*) c FROM inbox_invoices WHERE vendor_id=? AND disposition IS NOT NULL GROUP BY disposition",
        (v["id"],),
    )
    return {
        **v,
        "baseline": _baseline_public(baseline),
        "history_count": len(hist),
        "dispositions": {d["disposition"]: d["c"] for d in dispositions},
        "recent_history": hist[-5:][::-1],
        "memories": mem.list_memories(v["bank_id"], limit=10),
    }


@app.get("/api/health")
def health():
    return {"status": "ok", "memory_mode": mem.mode}


@app.get("/api/state")
def state():
    vendors = [_vendor_payload(v) for v in _rows("SELECT * FROM vendors")]
    # Compute shared state once — not once per invoice.
    shared_active = _shared_fraud_active()
    shared_recalled = _shared_recalled_texts()
    # Enrich invoices with the pre-fetched shared context.
    raw_invoices = _rows("SELECT * FROM inbox_invoices ORDER BY date DESC")
    invoices = []
    for inv in raw_invoices:
        hist = _rows("SELECT * FROM history_invoices WHERE vendor_id=? ORDER BY date", (inv["vendor_id"],))
        baseline = compute_baseline(hist)
        evaluation = evaluate_invoice(
            inv, baseline, hist,
            shared_fraud_active=shared_active,
            shared_recalled=shared_recalled,
        )
        invoices.append({**inv, "evaluation": evaluation, "baseline": _baseline_public(baseline)})
    return {"vendors": vendors, "invoices": invoices, "memory_mode": mem.mode,
            "shared_fraud_active": shared_active}


@app.get("/api/vendors")
def vendors():
    return [_vendor_payload(v) for v in _rows("SELECT * FROM vendors")]


@app.get("/api/invoices/{invoice_id}")
def invoice_detail(invoice_id: int):
    rows = _rows("SELECT * FROM inbox_invoices WHERE id=?", (invoice_id,))
    if not rows:
        raise HTTPException(404, "Invoice not found")
    return _enrich_invoice(rows[0])


class DispositionIn(BaseModel):
    decision: str  # fraud_confirmed | genuine_exception | needs_verification
    note: str = ""


@app.post("/api/invoices/{invoice_id}/disposition")
def disposition(invoice_id: int, body: DispositionIn):
    if body.decision not in ("fraud_confirmed", "genuine_exception", "needs_verification"):
        raise HTTPException(422, "decision must be fraud_confirmed, genuine_exception or needs_verification")
    rows = _rows("SELECT * FROM inbox_invoices WHERE id=?", (invoice_id,))
    if not rows:
        raise HTTPException(404, "Invoice not found")
    inv = rows[0]
    vendor = _rows("SELECT * FROM vendors WHERE id=?", (inv["vendor_id"],))[0]
    enriched = _enrich_invoice(inv)
    evaluation = enriched["evaluation"]

    conn = _conn()
    try:
        conn.execute(
            "UPDATE inbox_invoices SET disposition=?, disposition_note=?, status=? WHERE id=?",
            (body.decision, body.note, body.decision, invoice_id),
        )
        conn.commit()
    finally:
        conn.close()

    flag_titles = "; ".join(f["title"] for f in evaluation["flags"]) or "no flags"
    mem.retain(
        vendor["bank_id"],
        f"Disposition for {inv['invoice_number']} ({vendor['name']}, ₹{inv['amount']:,}, "
        f"{inv['date']}): {body.decision}. Note: {body.note or '(none)'}. "
        f"Flags at review: {flag_titles}.",
    )
    bank_flag = any(f["code"] == "bank_change" for f in evaluation["flags"])
    if body.decision == "fraud_confirmed" and bank_flag:
        mem.retain(
            "fraud-patterns-shared",
            f"CONFIRMED FRAUD PATTERN: bank-account change request combined with "
            f"[{flag_titles}] on vendor {vendor['name']} ({inv['invoice_number']}, ₹{inv['amount']:,}). "
            f"Treat any new vendor bank-change request as high risk and verify out-of-band.",
        )
    elif body.decision == "genuine_exception":
        mem.retain(
            "fraud-patterns-shared",
            f"Genuine exception pattern: {vendor['name']} {inv['invoice_number']} was unusual "
            f"({flag_titles}) but confirmed genuine. Reason: {body.note or '(none)'}.",
        )
    return {"ok": True, "invoice": _enrich_invoice(_rows("SELECT * FROM inbox_invoices WHERE id=?", (invoice_id,))[0]),
            "shared_fraud_active": _shared_fraud_active(), "memory_mode": mem.mode}


class AskIn(BaseModel):
    question: str
    use_memory: bool = True


def _template_answer(inv, enriched, recalled):
    ev = enriched["evaluation"]
    if ev["level"] == "insufficient":
        return ("This is a new vendor with no invoice history, so VendorLens has insufficient "
                "memory to judge normality. Recommendation: request supporting documents and a "
                "reference invoice before paying — do not clear on format alone.")
    lines = []
    if ev["flags"]:
        lines.append(f"This invoice is rated {ev['level'].upper()} (risk score {ev['score']}/100) against {inv['vendor_id']}'s learned pattern:")
        for f in ev["flags"]:
            lines.append(f"- {f['title']}. {f['evidence']}")
    else:
        lines.append("No anomalies found. Amount, billing day, bank account, approver and terms all match this vendor's learned pattern.")
    if recalled:
        lines.append("\nRelevant memory for this vendor:")
        for r in recalled[:3]:
            lines.append(f"- {r}")
    lines.append("\nSuggested next step: verify any bank-account change out-of-band with the vendor using previously known contact details before paying.")
    return "\n".join(lines)


def _llm_answer(question, inv, enriched, recalled):
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        from groq import Groq
        client = Groq(api_key=api_key)
        context = (
            f"Invoice {inv['invoice_number']} for {inv['vendor_id']}: ₹{inv['amount']:,}, "
            f"date {inv['date']} ({inv['weekday']}), approver {inv['approver']}, bank {inv['bank_account']}, terms {inv.get('terms')}.\n"
            f"Deterministic baseline evaluation: {enriched['evaluation']}\n"
            f"Vendor baseline: {enriched.get('baseline')}\n"
            f"Recalled memory: {recalled}\n"
            f"Question: {question}\n"
            "Answer in plain English for an accounts-payable manager. Cite the evidence counts. "
            "Do not invent facts not in the context. End with one concrete next step."
        )
        resp = client.chat.completions.create(
            model=os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
            messages=[{"role": "user", "content": context}],
            temperature=0.2,
        )
        return resp.choices[0].message.content
    except Exception:
        return None


@app.post("/api/invoices/{invoice_id}/ask")
def ask(invoice_id: int, body: AskIn):
    rows = _rows("SELECT * FROM inbox_invoices WHERE id=?", (invoice_id,))
    if not rows:
        raise HTTPException(404, "Invoice not found")
    inv = rows[0]
    vendor = _rows("SELECT * FROM vendors WHERE id=?", (inv["vendor_id"],))[0]
    if not body.use_memory:
        return {"answer": "Invoice appears valid. GST number matches the vendor record and the format is correct. "
                          "(Memory is OFF — the agent is judging this invoice in isolation, with no vendor history.)",
                "memory_mode": mem.mode, "used_memory": False}
    enriched = _enrich_invoice(inv)
    recalled = mem.recall(vendor["bank_id"], body.question + " " + inv["invoice_number"], limit=6)
    # Cross-vendor memory: if this invoice involves a bank-account change,
    # also recall the shared fraud-pattern bank so the answer can cite
    # patterns learned from other vendors (the visible "agent learns" beat).
    if any(f["code"] == "bank_change" for f in enriched["evaluation"]["flags"]):
        shared = mem.recall(
            "fraud-patterns-shared",
            "bank account change fraud pattern confirmed genuine exception",
            limit=3,
        )
        for s in shared:
            if s not in recalled:
                recalled.append(f"[Shared fraud-pattern memory] {s}")
    answer = _llm_answer(body.question, inv, enriched, recalled) or _template_answer(inv, enriched, recalled)
    return {"answer": answer, "recalled": recalled, "memory_mode": mem.mode, "used_memory": True}


@app.get("/api/vendors/{vendor_id}/profile")
def vendor_profile(vendor_id: str):
    rows = _rows("SELECT * FROM vendors WHERE id=?", (vendor_id,))
    if not rows:
        raise HTTPException(404, "Vendor not found")
    vendor = rows[0]
    hist = _rows("SELECT * FROM history_invoices WHERE vendor_id=? ORDER BY date", (vendor_id,))
    baseline = compute_baseline(hist)
    question = "Summarise this vendor's normal behaviour, past exceptions, and any fraud patterns to watch."
    synthesis = mem.reflect(vendor["bank_id"], question)
    return {"vendor": vendor["name"], "baseline": _baseline_public(baseline), "synthesis": synthesis, "memory_mode": mem.mode}


@app.post("/api/invoices/{invoice_id}/clear-disposition")
def clear_disposition(invoice_id: int):
    """Undo a disposition (backs the toast Undo action)."""
    rows = _rows("SELECT * FROM inbox_invoices WHERE id=?", (invoice_id,))
    if not rows:
        raise HTTPException(404, "Invoice not found")
    inv = rows[0]
    vendor = _rows("SELECT * FROM vendors WHERE id=?", (inv["vendor_id"],))[0]
    previous = inv["disposition"] or "(none)"
    conn = _conn()
    try:
        conn.execute(
            "UPDATE inbox_invoices SET disposition=NULL, disposition_note=NULL, status='pending' WHERE id=?",
            (invoice_id,),
        )
        conn.commit()
    finally:
        conn.close()
    mem.retain(
        vendor["bank_id"],
        f"Disposition withdrawn for {inv['invoice_number']} ({vendor['name']}) — "
        f"previous decision '{previous}' was undone by the reviewer and the invoice returned to pending.",
    )
    return {"ok": True, "memory_mode": mem.mode}


# ---------------------------------------------------------------- CSV import
# Real-data path: upload your own invoice history (CSV) and every baseline /
# flag / statistic is computed from YOUR rows. Nothing is hard-coded.
_IMPORT_DATE_FORMATS = ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%m/%d/%Y")


def _parse_import_date(raw: str):
    raw = (raw or "").strip()
    for fmt in _IMPORT_DATE_FORMATS:
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    raise ValueError(f"unrecognised date {raw!r} (use YYYY-MM-DD)")


def _slug(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", (name or "").lower()).strip("_")
    return slug or "vendor"


@app.get("/api/import/template")
def import_template():
    """Downloadable CSV template with the exact columns the importer expects."""
    lines = [
        "vendor,invoice_number,date,amount,approver,bank_account,terms,category",
        "Example Traders,EX-1001,2026-01-05,45000,Meera Nair,HDFC ****4821,Net 30,Office supplies",
        "Example Traders,EX-1002,2026-02-05,47500,Meera Nair,HDFC ****4821,Net 30,Office supplies",
    ]
    return PlainTextResponse(
        "\n".join(lines) + "\n",
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="vendorlens-template.csv"'},
    )


@app.post("/api/import/invoices")
async def import_invoices(file: UploadFile = File(...)):
    """Import real invoice history from CSV.

    Required columns: vendor, invoice_number, date, amount.
    Optional: approver, bank_account, terms, category.
    Semantics: for every vendor in the file, existing history + inbox rows
    for that vendor are REPLACED by the uploaded rows (demo Reset restores
    the sample dataset). Baselines/flags are then computed from these rows.
    Returns a per-row error report; valid rows are still imported.
    """
    try:
        raw = (await file.read()).decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(422, "File is not valid UTF-8 CSV text")
    reader = csv.DictReader(io.StringIO(raw))
    if not reader.fieldnames:
        raise HTTPException(422, "CSV has no header row")
    headers = {(h or "").strip().lower(): h for h in reader.fieldnames if h}

    def col(row, *names, default=""):
        for n in names:
            key = headers.get(n)
            if key is not None and row.get(key) not in (None, ""):
                return str(row[key]).strip()
        return default

    parsed, errors = [], []
    for idx, row in enumerate(reader, start=2):  # header is row 1
        vendor_name = col(row, "vendor", "vendor_id", "vendor_name")
        invoice_number = col(row, "invoice_number", "invoice", "number")
        amount_raw = col(row, "amount", "value", "total")
        date_raw = col(row, "date", "invoice_date")
        if not vendor_name and not invoice_number and not amount_raw and not date_raw:
            continue  # blank line
        try:
            if not vendor_name:
                raise ValueError("missing vendor")
            if not invoice_number:
                raise ValueError("missing invoice_number")
            if not amount_raw:
                raise ValueError("missing amount")
            amount = int(round(float(amount_raw.replace(",", "").replace("₹", "").strip())))
            d = _parse_import_date(date_raw)
        except Exception as e:  # per-row report, don't abort the whole file
            errors.append({"row": idx, "error": str(e)})
            continue
        parsed.append({
            "vendor_name": vendor_name,
            "vendor_id": _slug(vendor_name),
            "invoice_number": invoice_number,
            "date": d.isoformat(),
            "weekday": WEEKDAYS[d.weekday()],
            "amount": amount,
            "approver": col(row, "approver", default="Approver (imported)"),
            "bank_account": col(row, "bank_account", "bank", default="Unknown"),
            "terms": col(row, "terms", default="Net 30"),
            "category": col(row, "category", default="Imported"),
        })
    if not parsed:
        raise HTTPException(422, {"message": "No valid rows found", "errors": errors})

    conn = _conn()
    try:
        vendors_seen = {}
        for r in parsed:
            vendors_seen.setdefault(r["vendor_id"], r["vendor_name"])
        for vid, vname in vendors_seen.items():
            cat = next(r["category"] for r in parsed if r["vendor_id"] == vid)
            terms = next(r["terms"] for r in parsed if r["vendor_id"] == vid)
            conn.execute(
                "INSERT INTO vendors (id,bank_id,name,category,terms,gstin) VALUES (?,?,?,?,?,?) "
                "ON CONFLICT(id) DO UPDATE SET name=excluded.name, category=excluded.category",
                (vid, f"vendor-{vid}", vname, cat, terms, ""),
            )
            conn.execute("DELETE FROM history_invoices WHERE vendor_id=?", (vid,))
            conn.execute("DELETE FROM inbox_invoices WHERE vendor_id=?", (vid,))
        conn.executemany(
            "INSERT INTO history_invoices (vendor_id,invoice_number,date,weekday,amount,approver,bank_account,terms,note) "
            "VALUES (?,?,?,?,?,?,?,?,?)",
            [
                (r["vendor_id"], r["invoice_number"], r["date"], r["weekday"], r["amount"],
                 r["approver"], r["bank_account"], r["terms"], "Imported via CSV")
                for r in parsed
            ],
        )
        conn.commit()
    finally:
        conn.close()

    # Retain a factual profile summary per imported vendor (best-effort).
    summary = {}
    for vid, vname in vendors_seen.items():
        hist = _rows("SELECT * FROM history_invoices WHERE vendor_id=? ORDER BY date", (vid,))
        summary[vname] = len(hist)
        baseline = compute_baseline(hist)
        if baseline:
            mem.retain(
                f"vendor-{vid}",
                f"Imported history for {vname}: {baseline['count']} invoices, "
                f"median ₹{baseline['median_amount']:,}, usual bank {baseline['modal_bank']}, "
                f"usual approver {baseline['modal_approver']}, terms {baseline['modal_terms']}. "
                f"Source: real CSV upload (replace semantics).",
            )
    return {"ok": True, "imported": len(parsed), "vendors": summary, "errors": errors, "memory_mode": mem.mode}


@app.get("/api/memory/shared")
def shared_memory():
    """Retained memories in the cross-vendor fraud-pattern bank."""
    return {
        "bank_id": "fraud-patterns-shared",
        "memories": mem.list_memories("fraud-patterns-shared", limit=50),
        "mode": mem.mode,
    }


@app.post("/api/reset")
def reset_demo():
    seed_database()
    mem.reset_all()  # clears local mirror + best-effort deletes demo banks in Hindsight
    mode = seed_memory()
    return {"ok": True, "memory_mode": mode}


if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# React frontend (frontend/ — Vite build output in frontend/dist).
# Serves the built SPA at / when present; falls back to the legacy
# vanilla UI in app/static/ so the demo never hard-breaks.
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"
if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="frontend-assets")


@app.get("/logo.png")
def logo_png():
    logo_file = FRONTEND_DIST / "logo.png"
    if logo_file.exists():
        return FileResponse(logo_file, media_type="image/png")
    raise HTTPException(404, "logo not built")


@app.get("/")
def index():
    dist_index = FRONTEND_DIST / "index.html"
    if dist_index.exists():
        return FileResponse(dist_index)
    index_file = STATIC_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return {"service": "VendorLens API — open /docs"}
