"""Smoke test: py -m app.smoke

Reseeds (clean state), then asserts the four demo-critical evaluations.
"""
import sqlite3

from .baseline import compute_baseline
from .engine import evaluate_invoice
from .seed import DB_PATH, seed_database


def _load():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    vendors = [dict(r) for r in conn.execute("SELECT * FROM vendors").fetchall()]
    history = {}
    for v in vendors:
        history[v["id"]] = [dict(r) for r in conn.execute(
            "SELECT * FROM history_invoices WHERE vendor_id=?", (v["id"],)).fetchall()]
    inbox = [dict(r) for r in conn.execute("SELECT * FROM inbox_invoices").fetchall()]
    conn.close()
    return history, inbox


def main():
    seed_database()
    history, inbox = _load()
    by_number = {}
    for inv in inbox:
        baseline = compute_baseline(history[inv["vendor_id"]])
        result = evaluate_invoice(inv, baseline, history[inv["vendor_id"]], shared_fraud_active=False)
        by_number[inv["invoice_number"]] = result
        print(f"{inv['invoice_number']}: level={result['level']} score={result['score']} flags={len(result['flags'])}")

    assert by_number["INV-8841"]["level"] == "red" and by_number["INV-8841"]["score"] >= 60, "fraud invoice must be red"
    flag_codes = {f["code"] for f in by_number["INV-8841"]["flags"]}
    assert "near_duplicate" in flag_codes, "deterministic near-duplicate anchor (INV-8839) must flag INV-8841"
    assert "bank_change" in flag_codes and "amount_anomaly" in flag_codes, "core fraud flags must fire"
    assert by_number["INV-8850"]["level"] == "green", "control invoice must pass"
    assert by_number["CD-3120"]["level"] == "amber", "bank-change only must be amber before shared pattern"
    assert by_number["NP-001"]["level"] == "insufficient", "cold-start vendor must be insufficient"
    assert by_number["RC-7280"]["level"] == "green", "Saturday event vendor must pass"
    # Duplicate-payment flag: RC-7265 is in both history and inbox.
    assert "duplicate_invoice_number" in {f["code"] for f in by_number["RC-7265"]["flags"]}, \
        "duplicate invoice number must flag RC-7265"
    assert by_number["RC-7265"]["level"] in ("red", "amber"), "duplicate must be at least amber"
    # Shared-memory escalation: once a bank-change fraud is confirmed on one
    # vendor, the same pattern on another vendor must escalate amber -> red.
    cd = next(i for i in inbox if i["invoice_number"] == "CD-3120")
    escalated = evaluate_invoice(cd, compute_baseline(history[cd["vendor_id"]]),
                                   history[cd["vendor_id"]], shared_fraud_active=True)
    assert escalated["level"] == "red", "shared fraud pattern must escalate CD-3120 to red"
    print("SMOKE PASS")


if __name__ == "__main__":
    main()
