"""Invoice-vs-baseline flag engine.

Rules are deterministic arithmetic against the vendor's learned baseline.
The shared fraud-pattern flag appears when a previously confirmed fraud
involved a bank-account change (stored across vendors in memory).
"""
import re
from datetime import datetime


def _trailing_number(invoice_number):
    m = re.search(r"(\d+)\s*$", invoice_number or "")
    return int(m.group(1)) if m else None


def evaluate_invoice(invoice, baseline, history, shared_fraud_active=False):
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

    ratio = invoice["amount"] / baseline["median_amount"] if baseline["median_amount"] else 0
    if ratio >= 3:
        flags.append({
            "code": "amount_anomaly", "severity": "critical",
            "title": f"Amount is {ratio:.1f}x this vendor's median",
            "evidence": (f"Invoice {invoice['amount']:,} vs median {baseline['median_amount']:,} "
                         f"across {baseline['count']} past invoices (usual range "
                         f"{baseline['min_amount']:,}\u2013{baseline['max_amount']:,})."),
        })
        score += 30
    elif ratio >= 2:
        flags.append({
            "code": "amount_anomaly", "severity": "warning",
            "title": f"Amount is {ratio:.1f}x this vendor's median",
            "evidence": f"Invoice {invoice['amount']:,} vs median {baseline['median_amount']:,}.",
        })
        score += 18
    elif invoice["amount"] > baseline["max_amount"]:
        flags.append({
            "code": "amount_new_high", "severity": "warning",
            "title": "Largest invoice this vendor has ever sent",
            "evidence": f"{invoice['amount']:,} exceeds historical max {baseline['max_amount']:,}.",
        })
        score += 12

    day = invoice["weekday"]
    if baseline["weekday_counts"].get(day, 0) == 0:
        flags.append({
            "code": "weekday_never", "severity": "critical",
            "title": f"Vendor has never billed on a {day}",
            "evidence": f"{day} billing count: 0/{baseline['count']} past invoices.",
        })
        score += 20

    if invoice["bank_account"] not in baseline["bank_accounts"]:
        flags.append({
            "code": "bank_change", "severity": "critical",
            "title": "Bank account never seen for this vendor",
            "evidence": (f"Usual account {baseline['modal_bank']} used {baseline['bank_accounts'][baseline['modal_bank']]}/{baseline['count']} times. "
                         f"This invoice uses {invoice['bank_account']}."),
        })
        score += 40
        if shared_fraud_active:
            flags.append({
                "code": "shared_fraud_pattern", "severity": "critical",
                "title": "Matches a confirmed fraud pattern this week",
                "evidence": ("A bank-account change was part of a confirmed fraud on another vendor. "
                             "Two bank-change requests in one week is unusual \u2014 verify out-of-band before paying."),
            })
            score += 25

    if invoice["approver"] not in baseline["approvers"]:
        flags.append({
            "code": "approver_first_time", "severity": "warning",
            "title": "Approver has never approved this vendor before",
            "evidence": (f"Usual approver is {baseline['modal_approver']} "
                         f"({baseline['approvers'][baseline['modal_approver']]}/{baseline['count']} invoices). "
                         f"This invoice: {invoice['approver']}."),
        })
        score += 15

    num = _trailing_number(invoice["invoice_number"])
    if num is not None:
        inv_date = datetime.fromisoformat(invoice["date"]).date()
        for h in history:
            hnum = _trailing_number(h["invoice_number"])
            if hnum is None or hnum == num:
                continue
            hdate = datetime.fromisoformat(h["date"]).date()
            if abs((inv_date - hdate).days) <= 45 and abs(num - hnum) <= 10:
                flags.append({
                    "code": "near_duplicate", "severity": "warning",
                    "title": "Invoice number closely resembles a recent paid invoice",
                    "evidence": f"{invoice['invoice_number']} is within 10 numbers of paid {h['invoice_number']} ({h['date']}, {h['amount']:,}).",
                })
                score += 15
                break

    terms = invoice.get("terms") or baseline["modal_terms"]
    if terms != baseline["modal_terms"]:
        flags.append({
            "code": "terms_changed", "severity": "warning",
            "title": f"Payment terms changed ({baseline['modal_terms']} \u2192 {terms})",
            "evidence": f"This vendor's invoices are normally {baseline['modal_terms']}.",
        })
        score += 10

    score = min(score, 100)
    level = "red" if score >= 60 else "amber" if score >= 30 else "green"
    return {"score": score, "level": level, "flags": flags}
