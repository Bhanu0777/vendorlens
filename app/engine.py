"""Invoice-vs-baseline flag engine.

Rules are deterministic arithmetic against the vendor's learned baseline.
The shared fraud-pattern flag appears when recalled memory from the
fraud-patterns-shared bank mentions a confirmed bank-account-change fraud
(this makes Hindsight the actual driver of escalation, not a SQLite query).
"""
import re
from datetime import datetime


def _trailing_number(invoice_number):
    m = re.search(r"(\d+)\s*$", invoice_number or "")
    return int(m.group(1)) if m else None


def evaluate_invoice(invoice, baseline, history, shared_fraud_active=False,
                     shared_recalled=None):
    """
    shared_fraud_active : bool   – legacy path (SQLite-derived), still used by
                                   smoke test and as a fallback.
    shared_recalled     : list   – texts recalled from fraud-patterns-shared bank;
                                   when provided, escalation is driven by Hindsight
                                   recall (preferred path in the live API).
    """
    if baseline is None:
        return {
            "score": 0,
            "level": "insufficient",
            "flags": [{
                "code": "insufficient_memory",
                "severity": "info",
                "title": "Insufficient memory \u2014 new vendor",
                "evidence": "No invoice history on record for this vendor. "
                            "VendorLens cannot judge normality yet; request supporting documents.",
            }],
        }

    flags = []
    score = 0

    # ── Amount anomaly ──────────────────────────────────────────────────────
    ratio = invoice["amount"] / baseline["median_amount"] if baseline["median_amount"] else 0
    if ratio >= 3:
        flags.append({
            "code": "amount_anomaly", "severity": "critical",
            "title": f"Amount is {ratio:.1f}\u00d7 this vendor\u2019s median",
            "evidence": (f"Invoice \u20b9{invoice['amount']:,} vs median \u20b9{baseline['median_amount']:,} "
                         f"across {baseline['count']} past invoices (usual range "
                         f"\u20b9{baseline['min_amount']:,}\u2013\u20b9{baseline['max_amount']:,})."),
        })
        score += 30
    elif ratio >= 2:
        flags.append({
            "code": "amount_anomaly", "severity": "warning",
            "title": f"Amount is {ratio:.1f}\u00d7 this vendor\u2019s median",
            "evidence": f"Invoice \u20b9{invoice['amount']:,} vs median \u20b9{baseline['median_amount']:,}.",
        })
        score += 18
    elif invoice["amount"] > baseline["max_amount"]:
        flags.append({
            "code": "amount_new_high", "severity": "warning",
            "title": "Largest invoice this vendor has ever sent",
            "evidence": f"\u20b9{invoice['amount']:,} exceeds historical max \u20b9{baseline['max_amount']:,}.",
        })
        score += 12

    # ── Weekday anomaly ─────────────────────────────────────────────────────
    day = invoice["weekday"]
    if baseline["weekday_counts"].get(day, 0) == 0:
        flags.append({
            "code": "weekday_never", "severity": "critical",
            "title": f"Vendor has never billed on a {day}",
            "evidence": f"{day} billing count: 0/{baseline['count']} past invoices.",
        })
        score += 20

    # ── Bank account change ─────────────────────────────────────────────────
    bank_changed = invoice["bank_account"] not in baseline["bank_accounts"]
    if bank_changed:
        flags.append({
            "code": "bank_change", "severity": "critical",
            "title": "Bank account never seen for this vendor",
            "evidence": (f"Usual account {baseline['modal_bank']} used "
                         f"{baseline['bank_accounts'][baseline['modal_bank']]}/{baseline['count']} times. "
                         f"This invoice uses {invoice['bank_account']}."),
        })
        score += 40

        # Shared fraud-pattern escalation — Hindsight-driven when recalled
        # texts are available, SQLite boolean as fallback.
        escalate = False
        escalate_evidence = (
            "A bank-account change was part of a confirmed fraud on another vendor. "
            "Two bank-change requests in one week is unusual \u2014 verify out-of-band before paying."
        )
        if shared_recalled:
            # Look for the confirmed-fraud signal in recalled memory texts.
            fraud_keywords = ("confirmed fraud", "fraud pattern", "bank-account change")
            for text in shared_recalled:
                tl = text.lower()
                if any(kw in tl for kw in fraud_keywords):
                    escalate = True
                    # Surface the first matching recalled sentence as evidence.
                    first_sent = text.split(".")[0].strip()
                    escalate_evidence = (
                        f"Hindsight shared memory: \u201c{first_sent}\u2026\u201d "
                        "Any new bank-change request is now high-risk until the pattern clears."
                    )
                    break
        elif shared_fraud_active:
            escalate = True

        if escalate:
            flags.append({
                "code": "shared_fraud_pattern", "severity": "critical",
                "title": "Matches a confirmed fraud pattern this week",
                "evidence": escalate_evidence,
            })
            score += 25

    # ── Approver first time ─────────────────────────────────────────────────
    if invoice["approver"] not in baseline["approvers"]:
        flags.append({
            "code": "approver_first_time", "severity": "warning",
            "title": "Approver has never approved this vendor before",
            "evidence": (f"Usual approver is {baseline['modal_approver']} "
                         f"({baseline['approvers'][baseline['modal_approver']]}/{baseline['count']} invoices). "
                         f"This invoice: {invoice['approver']}."),
        })
        score += 15

    # ── Near-duplicate invoice number ───────────────────────────────────────
    # Only compare numbers within the same invoice-series prefix (e.g. "INV-"
    # vs "RC-") so cross-vendor number collisions don't trigger false flags.
    inv_num = (invoice.get("invoice_number") or "").strip()
    inv_date = datetime.fromisoformat(invoice["date"]).date()
    num = _trailing_number(invoice["invoice_number"])
    inv_prefix = re.sub(r"\d+\s*$", "", invoice["invoice_number"] or "").strip("- _")
    if num is not None:
        for h in history:
            hnum = _trailing_number(h["invoice_number"])
            if hnum is None or hnum == num:
                continue
            h_prefix = re.sub(r"\d+\s*$", "", h["invoice_number"] or "").strip("- _")
            if h_prefix.lower() != inv_prefix.lower():
                continue
            hdate = datetime.fromisoformat(h["date"]).date()
            if abs((inv_date - hdate).days) <= 45 and abs(num - hnum) <= 10:
                flags.append({
                    "code": "near_duplicate", "severity": "warning",
                    "title": "Invoice number closely resembles a recent paid invoice",
                    "evidence": (f"{invoice['invoice_number']} is within 10 numbers of paid "
                                 f"{h['invoice_number']} ({h['date']}, \u20b9{h['amount']:,})."),
                })
                score += 15
                break

    # ── Exact duplicate payment ─────────────────────────────────────────────
    # Same invoice number already in history (possible double-submit).
    if inv_num:
        for h in history:
            if (h.get("invoice_number") or "").strip() == inv_num:
                flags.append({
                    "code": "duplicate_invoice_number", "severity": "critical",
                    "title": "Duplicate invoice number — already paid",
                    "evidence": (f"Invoice number {inv_num} appears in this vendor\u2019s paid history "
                                 f"({h['date']}, \u20b9{h['amount']:,}). Classic double-payment attempt."),
                })
                score += 35
                break

    # ── Near-exact amount duplicate ─────────────────────────────────────────
    # Same amount (within 1%) already paid to this vendor in the last 60 days.
    # Only flag when the amount is at least 2× the median — recurring fixed-fee
    # vendors like IT AMC send near-identical amounts every billing cycle and
    # that is entirely normal. The flag is for suspicious one-off overpayments.
    _dup_amount_threshold = baseline["median_amount"] * 2 if baseline["median_amount"] else 0
    if invoice["amount"] >= _dup_amount_threshold:
        for h in history:
            hdate = datetime.fromisoformat(h["date"]).date()
            if abs((inv_date - hdate).days) > 60:
                continue
            if h["amount"] > 0 and abs(invoice["amount"] - h["amount"]) / h["amount"] < 0.01:
                if (h.get("invoice_number") or "").strip() != inv_num:
                    flags.append({
                        "code": "duplicate_amount", "severity": "warning",
                        "title": "Near-identical amount paid recently — possible double-payment",
                        "evidence": (f"\u20b9{invoice['amount']:,} is within 1% of \u20b9{h['amount']:,} paid on "
                                     f"{h['date']} ({h['invoice_number']}). Confirm this is not a resubmission."),
                    })
                    score += 20
                    break

    # ── Payment terms changed ───────────────────────────────────────────────
    terms = invoice.get("terms") or baseline["modal_terms"]
    if terms != baseline["modal_terms"]:
        flags.append({
            "code": "terms_changed", "severity": "warning",
            "title": f"Payment terms changed ({baseline['modal_terms']} \u2192 {terms})",
            "evidence": f"This vendor\u2019s invoices are normally {baseline['modal_terms']}.",
        })
        score += 10

    score = min(score, 100)
    level = "red" if score >= 60 else "amber" if score >= 30 else "green"
    return {"score": score, "level": level, "flags": flags}
