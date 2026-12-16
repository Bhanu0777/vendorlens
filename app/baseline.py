"""Deterministic vendor behaviour baselines computed from invoice history.

These numbers are always computed by backend code (never by an LLM), so the
evidence panel can show exact counts like "Sunday billing: 0/214 times".
"""
import statistics
from collections import Counter

WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _percentile(sorted_values, pct):
    if not sorted_values:
        return None
    idx = min(len(sorted_values) - 1, int(round(pct / 100 * (len(sorted_values) - 1))))
    return sorted_values[idx]


def compute_baseline(history):
    """history: list of dicts with date, amount, approver, bank_account, terms."""
    if len(history) < 5:
        return None
    amounts = sorted(h["amount"] for h in history)
    weekday_counts = Counter(h["weekday"] for h in history)
    approvers = Counter(h["approver"] for h in history)
    banks = Counter(h["bank_account"] for h in history)
    terms = Counter(h.get("terms") or "Net 30" for h in history)
    return {
        "count": len(history),
        "median_amount": round(statistics.median(amounts)),
        "p95_amount": _percentile(amounts, 95),
        "min_amount": amounts[0],
        "max_amount": amounts[-1],
        "amounts_sorted": amounts,
        "weekday_counts": {d: weekday_counts.get(d, 0) for d in WEEKDAYS},
        "approvers": dict(approvers.most_common()),
        "bank_accounts": dict(banks.most_common()),
        "modal_bank": banks.most_common(1)[0][0],
        "modal_approver": approvers.most_common(1)[0][0],
        "modal_terms": terms.most_common(1)[0][0],
        "total_spend": sum(amounts),
    }
