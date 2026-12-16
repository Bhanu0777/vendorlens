"""VendorLens API + dashboard server.

Run:  py -m uvicorn app.main:app --port 8010
Then open http://localhost:8010
"""
import os
import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .baseline import compute_baseline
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
    _ensure_seeded()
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


def _enrich_invoice(inv):
    hist = _rows("SELECT * FROM history_invoices WHERE vendor_id=? ORDER BY date", (inv["vendor_id"],))
    baseline = compute_baseline(hist)
    evaluation = evaluate_invoice(inv, baseline, hist, shared_fraud_active=_shared_fraud_active())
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
    invoices = [_enrich_invoice(i) for i in _rows("SELECT * FROM inbox_invoices ORDER BY date DESC")]
    return {"vendors": vendors, "invoices": invoices, "memory_mode": mem.mode,
            "shared_fraud_active": _shared_fraud_active()}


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


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# React frontend (frontend/ — Vite build output in frontend/dist).
# Serves the built SPA at / when present; falls back to the legacy
# vanilla UI in app/static/ so the demo never hard-breaks.
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"
if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="frontend-assets")


@app.get("/")
def index():
    dist_index = FRONTEND_DIST / "index.html"
    if dist_index.exists():
        return FileResponse(dist_index)
    index_file = STATIC_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return {"service": "VendorLens API — open /docs"}
