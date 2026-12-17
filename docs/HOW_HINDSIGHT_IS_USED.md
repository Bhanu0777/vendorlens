# How Hindsight Memory Is Used in VendorLens

## Memory banks

One isolated Hindsight bank per vendor, plus one shared cross-vendor bank:

| Bank | Contents |
| :--- | :--- |
| `vendor-shree-ganesh` | Vendor behaviour profile, genuine-exception context (Diwali advance spike), per-invoice dispositions |
| `vendor-clouddesk` | Vendor profile, quarterly AMC pattern, dispositions |
| `vendor-royalcaterers` | Vendor profile (event-based billing incl. Saturdays), dispositions |
| `vendor-newprint` | Empty bank — demonstrates honest cold-start ("insufficient memory") |
| `fraud-patterns-shared` | Cross-vendor patterns learned from confirmed dispositions, e.g. "bank-account change + urgency = fraud" |

## Retain — what we store and when

- **At seed time:** each vendor's behaviour profile and known genuine-exception
  context (e.g. the Diwali advance spike for Shree Ganesh, confirmed genuine).
- **On every disposition:** invoice number, vendor, amount, date, decision
  (`fraud_confirmed` / `genuine_exception` / `needs_verification`), the human
  note, and the flags that were shown at review time.
- **On confirmed bank-change fraud:** an anonymised pattern summary is also
  retained to `fraud-patterns-shared`, so the lesson transfers to other vendors.

Example retained event:

> Disposition for INV-8841 (Shree Ganesh Packaging, ₹485,000, 2026-12-13):
> fraud_confirmed. Note: Vendor confirmed by phone on known number: email
> hacked, bank never changed. Flags at review: Amount is 5.7x median; Vendor
> has never billed on a Sun; Bank account never seen; Approver first time;
> Invoice number closely resembles a recent paid invoice; Payment terms
> changed (Net 30 → Advance).

## Recall — where memory is read back

- **Ask Agent** (`POST /api/invoices/{id}/ask`): before answering, the app recalls
  the vendor bank with the user's question + invoice number and injects the
  recalled facts (plus the deterministic baseline evidence) into the LLM prompt.
  If the invoice involves a bank-account change, it also recalls the
  `fraud-patterns-shared` bank, so the answer can cite patterns learned from
  other vendors (shown as `[Shared fraud-pattern memory] …`).
- The vendor memory cards list retained memories per bank (`list_memories`,
  falling back to the local mirror) so judges can inspect exactly what the
  agent remembers.

## Reflect — reasoning over memory

- `GET /api/vendors/{id}/profile` calls Hindsight `reflect()` to synthesise a
  vendor summary ("normal behaviour, past exceptions, fraud patterns to watch")
  from the whole bank — observations are consolidated by Hindsight in the
  background as dispositions accumulate.
- The shared bank lets the agent escalate a *second* vendor's bank-change
  invoice after a fraud is confirmed on the first — a pattern no single-invoice
  analysis can produce.

## Deterministic baseline vs Hindsight (by design)

Amount medians, weekday counts, approver/bank frequencies and risk scores are
computed in backend code from the invoice ledger (`app/baseline.py`,
`app/engine.py`) so evidence like "Sunday billing: 0/220" is exact arithmetic,
never LLM-estimated. Hindsight stores the unstructured context, exception
narratives and fraud patterns that pure statistics cannot represent, and powers
recall/reflect explanations. If the LLM or Hindsight call fails live, the app
falls back to local memory + template answers and the evidence panel still works.

## Local fallback (development only)

With no `HINDSIGHT_API_KEY` / `HINDSIGHT_BASE_URL` in `.env`, `app/memory.py`
uses a local JSONL store (`data/memory_log.jsonl`) with the same
retain/recall/reflect signatures, so the full demo runs offline. Set the env
vars (see `.env.example`) to use Hindsight Cloud or a local Docker server —
no code changes required. Every retain is also mirrored locally so the
dashboard list and reset stay consistent if a remote call fails mid-demo.

**Reset demo** clears the local mirror and best-effort deletes the five demo
banks in Hindsight (`delete_bank`); the subsequent seed retains recreate
them, so every judge run starts from identical memory.
