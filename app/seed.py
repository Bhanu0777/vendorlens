"""Deterministic demo seed: vendor invoice histories + AP inbox.

Run:  py -m app.seed
Creates data/vendorlens.db and retains vendor profile memories.
All companies/people are fictional demo data.
"""
import os
import random
import sqlite3
from datetime import date, timedelta
from pathlib import Path

from .baseline import WEEKDAYS

# VENDORLENS_DATA_DIR is set to /tmp/... on Vercel (only writable path there);
# locally it defaults to ./data. If the default dir is not writable (read-only
# serverless filesystem), fall back to /tmp automatically.
def _default_data_dir() -> Path:
    override = os.getenv("VENDORLENS_DATA_DIR")
    if override:
        return Path(override)
    default = Path(__file__).resolve().parent.parent / "data"
    try:
        default.mkdir(parents=True, exist_ok=True)
        if os.access(default, os.W_OK):
            return default
    except OSError:
        pass
    return Path("/tmp/vendorlens-data")


DATA_DIR = _default_data_dir()
DB_PATH = Path(os.getenv("VENDORLENS_DB_PATH") or DATA_DIR / "vendorlens.db")

VENDORS = [
    {"id": "shree_ganesh", "bank_id": "vendor-shree-ganesh",
     "name": "Shree Ganesh Packaging", "category": "Packaging materials",
     "terms": "Net 30", "gstin": "36AAKCS1234F1Z5 (demo)"},
    {"id": "cloud_desk", "bank_id": "vendor-clouddesk",
     "name": "CloudDesk IT Services", "category": "IT services (AMC)",
     "terms": "Net 30", "gstin": "36AAKCC5678G1Z2 (demo)"},
    {"id": "royal_caterers", "bank_id": "vendor-royalcaterers",
     "name": "Royal Caterers & Events", "category": "Catering & events",
     "terms": "Net 15", "gstin": "36AAKCR9012H1Z9 (demo)"},
    {"id": "newprint", "bank_id": "vendor-newprint",
     "name": "NewPrint Solutions", "category": "Printing (new vendor)",
     "terms": "Advance", "gstin": "36AAKCN3456J1Z4 (demo)"},
]

SCHEMA = """
CREATE TABLE vendors (
    id TEXT PRIMARY KEY, bank_id TEXT, name TEXT, category TEXT,
    terms TEXT, gstin TEXT
);
CREATE TABLE history_invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT, vendor_id TEXT, invoice_number TEXT,
    date TEXT, weekday TEXT, amount INTEGER, approver TEXT,
    bank_account TEXT, terms TEXT, note TEXT
);
CREATE TABLE inbox_invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT, vendor_id TEXT, invoice_number TEXT,
    date TEXT, weekday TEXT, amount INTEGER, approver TEXT,
    bank_account TEXT, terms TEXT, status TEXT DEFAULT 'pending',
    disposition TEXT, disposition_note TEXT, submitted_note TEXT
);
"""


def _weekday_name(d):
    return WEEKDAYS[d.weekday()]


def _last_weekday(target, today):
    delta = (today.weekday() - target) % 7
    if delta == 0:
        delta = 7
    return today - timedelta(days=delta)


def _gen_shree(rng, today):
    rows = []
    start_num = 8620
    for i in range(214):
        while True:
            d = today - timedelta(days=rng.randint(1, 365))
            if d.weekday() != 6:
                break
        amount = int(rng.triangular(38000, 145000, 78000))
        approver = "Meera Nair" if rng.random() < 0.9 else "Lakshmi Rao"
        rows.append({
            "vendor_id": "shree_ganesh", "invoice_number": f"INV-{start_num + i}",
            "date": d.isoformat(), "weekday": _weekday_name(d), "amount": amount,
            "approver": approver, "bank_account": "HDFC ****4821", "terms": "Net 30",
            "note": "",
        })
    for j in range(6):
        d = today - timedelta(days=72 + j)
        while d.weekday() == 6:
            d -= timedelta(days=1)
        rows.append({
            "vendor_id": "shree_ganesh", "invoice_number": f"INV-{start_num + 214 + j}",
            "date": d.isoformat(), "weekday": _weekday_name(d),
            "amount": rng.randint(280000, 360000), "approver": "Meera Nair",
            "bank_account": "HDFC ****4821", "terms": "Net 30",
            "note": "Diwali advance — confirmed genuine by Meera Nair",
        })
    # Deterministic near-duplicate anchor: INV-8839 is a normal recent paid
    # invoice (Thursday just before the fraudulent Sunday invoice INV-8841),
    # so the near-duplicate flag fires on every demo run.
    anchor = _last_weekday(6, today) - timedelta(days=3)
    for r in rows:
        if r["invoice_number"] == "INV-8839":
            r.update({
                "date": anchor.isoformat(), "weekday": _weekday_name(anchor),
                "amount": 84500, "approver": "Meera Nair", "note": "",
            })
    return rows


def _gen_cloud(rng, today):
    rows = []
    for i in range(16):
        d = today - timedelta(days=21 * i + rng.randint(0, 5))
        while d.weekday() >= 5:
            d -= timedelta(days=1)
        rows.append({
            "vendor_id": "cloud_desk", "invoice_number": f"CD-{3100 + i}",
            "date": d.isoformat(), "weekday": _weekday_name(d),
            "amount": rng.randint(315000, 325000), "approver": "Arjun Mehta",
            "bank_account": "SBI ****7731", "terms": "Net 30", "note": "",
        })
    return rows


def _gen_royal(rng, today):
    rows = []
    for i in range(64):
        while True:
            d = today - timedelta(days=rng.randint(1, 300))
            if d.weekday() != 6:
                break
        rows.append({
            "vendor_id": "royal_caterers", "invoice_number": f"RC-{7200 + i}",
            "date": d.isoformat(), "weekday": _weekday_name(d),
            "amount": int(rng.triangular(25000, 220000, 90000)),
            "approver": "Divya Shah" if rng.random() < 0.85 else "Karan Shah",
            "bank_account": "Axis ****3308", "terms": "Net 15", "note": "",
        })
    # Deterministic anchor: RC-7265 is paid 18 days ago so the inbox duplicate
    # fires. Use a date guaranteed to be a weekday.
    anchor_dup = today - timedelta(days=18)
    while anchor_dup.weekday() == 6:
        anchor_dup -= timedelta(days=1)
    # Replace or append RC-7265 as a known paid entry.
    replaced = False
    for r in rows:
        if r["invoice_number"] == "RC-7265":
            r.update({
                "date": anchor_dup.isoformat(), "weekday": _weekday_name(anchor_dup),
                "amount": 91000, "approver": "Divya Shah", "note": "Paid — catering event",
            })
            replaced = True
            break
    if not replaced:
        rows.append({
            "vendor_id": "royal_caterers", "invoice_number": "RC-7265",
            "date": anchor_dup.isoformat(), "weekday": _weekday_name(anchor_dup),
            "amount": 91000, "approver": "Divya Shah",
            "bank_account": "Axis ****3308", "terms": "Net 15",
            "note": "Paid — catering event",
        })
    return rows


def _inbox(today):
    sunday = _last_weekday(6, today)
    tuesday = _last_weekday(1, today)
    wednesday = _last_weekday(2, today)
    saturday = _last_weekday(5, today)
    yesterday = today - timedelta(days=1)
    return [
        {
            "vendor_id": "shree_ganesh", "invoice_number": "INV-8841",
            "date": sunday.isoformat(), "weekday": _weekday_name(sunday),
            "amount": 485000, "approver": "Rohan Verma (intern)",
            "bank_account": "ICICI ****9910", "terms": "Advance",
            "submitted_note": "Submitted via email copy. Sender claimed HDFC account closed, use new ICICI account. Urgent payment requested.",
        },
        {
            "vendor_id": "shree_ganesh", "invoice_number": "INV-8850",
            "date": tuesday.isoformat(), "weekday": _weekday_name(tuesday),
            "amount": 78500, "approver": "Meera Nair",
            "bank_account": "HDFC ****4821", "terms": "Net 30",
            "submitted_note": "Regular monthly packaging supply.",
        },
        {
            "vendor_id": "cloud_desk", "invoice_number": "CD-3120",
            "date": wednesday.isoformat(), "weekday": _weekday_name(wednesday),
            "amount": 320000, "approver": "Arjun Mehta",
            "bank_account": "HDFC ****1204", "terms": "Net 30",
            "submitted_note": "Quarterly AMC invoice. Email says SBI account being migrated, use new HDFC account.",
        },
        {
            "vendor_id": "royal_caterers", "invoice_number": "RC-7280",
            "date": saturday.isoformat(), "weekday": _weekday_name(saturday),
            "amount": 185000, "approver": "Divya Shah",
            "bank_account": "Axis ****3308", "terms": "Net 15",
            "submitted_note": "Saturday wedding event catering.",
        },
        {
            "vendor_id": "newprint", "invoice_number": "NP-001",
            "date": yesterday.isoformat(), "weekday": _weekday_name(yesterday),
            "amount": 45000, "approver": "Meera Nair",
            "bank_account": "Kotak ****5520", "terms": "Advance",
            "submitted_note": "First invoice from new printing vendor.",
        },
        {
            "vendor_id": "royal_caterers", "invoice_number": "RC-7265",
            "date": saturday.isoformat(), "weekday": _weekday_name(saturday),
            "amount": 91000, "approver": "Divya Shah",
            "bank_account": "Axis ****3308", "terms": "Net 15",
            "submitted_note": "Duplicate resubmission — RC-7265 was already paid in history. Flagged for double-payment review.",
        },
    ]


def seed_database():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        DB_PATH.unlink()
    rng = random.Random(42)
    today = date.today()
    conn = sqlite3.connect(DB_PATH)
    conn.executescript(SCHEMA)
    conn.executemany(
        "INSERT INTO vendors VALUES (?,?,?,?,?,?)",
        [(v["id"], v["bank_id"], v["name"], v["category"], v["terms"], v["gstin"]) for v in VENDORS],
    )
    history = _gen_shree(rng, today) + _gen_cloud(rng, today) + _gen_royal(rng, today)
    conn.executemany(
        "INSERT INTO history_invoices (vendor_id,invoice_number,date,weekday,amount,approver,bank_account,terms,note) "
        "VALUES (?,?,?,?,?,?,?,?,?)",
        [(h["vendor_id"], h["invoice_number"], h["date"], h["weekday"], h["amount"],
          h["approver"], h["bank_account"], h["terms"], h["note"]) for h in history],
    )
    inbox = _inbox(today)
    conn.executemany(
        "INSERT INTO inbox_invoices (vendor_id,invoice_number,date,weekday,amount,approver,bank_account,terms,submitted_note) "
        "VALUES (?,?,?,?,?,?,?,?,?)",
        [(i["vendor_id"], i["invoice_number"], i["date"], i["weekday"], i["amount"],
          i["approver"], i["bank_account"], i["terms"], i["submitted_note"]) for i in inbox],
    )
    conn.commit()
    conn.close()
    return {"history": len(history), "inbox": len(inbox)}


def _load_dotenv():
    """Same .env loading as app.main, so `py -m app.seed` seeds the real
    Hindsight cloud (not just the local mirror) when keys are configured."""
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, val = line.partition("=")
        os.environ.setdefault(key.strip(), val.strip())


def seed_memory():
    _load_dotenv()
    from .memory import get_memory
    mem = get_memory()
    mem.retain("vendor-shree-ganesh",
               "Vendor profile: Shree Ganesh Packaging bills on weekdays (Mon-Fri), "
               "usual approver Meera Nair, bank HDFC ****4821, Net 30. Amounts typically 38K-1.45L.")
    mem.retain("vendor-shree-ganesh",
               "Exception context: a spike of ~2.8-3.6L invoices around Diwali (about 75 days ago) "
               "was a genuine advance confirmed by Meera Nair — large amounts alone are not fraud for this vendor.")
    mem.retain("vendor-clouddesk",
               "Vendor profile: CloudDesk IT Services bills quarterly fixed ~3.2L, approver Arjun Mehta, "
               "bank SBI ****7731, Net 30.")
    mem.retain("vendor-royalcaterers",
               "Vendor profile: Royal Caterers & Events bills irregular event-based amounts including Saturdays, "
               "approver Divya Shah, bank Axis ****3308, Net 15.")
    return mem.mode


if __name__ == "__main__":
    counts = seed_database()
    mode = seed_memory()
    print(f"Seeded DB: {counts['history']} history invoices, {counts['inbox']} inbox invoices. Memory mode: {mode}")
    # Close the Hindsight client session cleanly on CLI exit
    try:
        from .memory import get_memory
        client = get_memory()._client
        if client is not None:
            client.close()
    except Exception:
        pass
