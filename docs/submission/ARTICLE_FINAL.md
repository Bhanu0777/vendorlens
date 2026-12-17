# How I built an invoice agent with Hindsight memory

The invoice was valid. It was still fraud.

Every accounts-payable team has a story like this: an invoice arrives from a familiar supplier, perfectly formatted, GST number correct, purchase order referenced correctly. One detail has changed — the bank account. A format checker waves it through. A busy human pays it. Weeks later, the real supplier asks where their money is.

I built **VendorLens** around a different question. Not *"is this invoice valid?"* but *"is this normal for this vendor?"* That shift — from validating documents to remembering behaviour — is the whole system, and [Hindsight](https://github.com/vectorize-io/hindsight) is the memory layer that makes it work.

![Overview dashboard — payments at risk, KPI cards, exposure chart](https://dev-to-uploads.s3.amazonaws.com/uploads/articles/kg9dhtywq87rjktcpia5.png)

## What the system does

VendorLens is an accounts-payable review agent. For each vendor it learns a behavioural baseline from invoice history: typical amount band, billing weekdays, usual approver, bank account, and payment terms. When a new invoice arrives, a deterministic engine scores it against *that vendor's* baseline and produces evidence, not vibes: exact counts a reviewer can verify.

Hindsight stores everything statistics can't express — vendor profiles, genuine-exception explanations, and the outcome of every human review — in isolated memory banks, one per vendor, plus a shared cross-vendor bank for fraud patterns. A language model (Groq in my setup) only explains the evidence and recalls context; it never invents the numbers. The stack is deliberately boring: FastAPI backend, deterministic Python scoring, Hindsight for memory, a React frontend. Boring is good — the interesting part is what memory changes about decisions.

## The core story: valid is not normal

Consider a concrete invoice from the sample ledger in this repo: ₹4,85,000 from a packaging supplier, submitted by email copy with the note that their old account was closed.

Judged in isolation, the agent says: *"Invoice appears valid. GST number matches the vendor record and the format is correct."* That answer is true — and useless.

Now judge it against the vendor's memory. The baseline, computed from 220 historical invoices, says: median ₹84,444, never billed on a Sunday, bank HDFC ****4821 in 220 of 220 invoices, approver Meera Nair in 192 of 220. Against that memory the invoice breaks six patterns at once: 5.7× the median amount, Sunday billing (0/220), a never-seen bank account, a first-time approver who happens to be an intern, an invoice number mimicking recently paid invoice INV-8839, and terms silently changed from Net 30 to Advance. Risk score: 100/100, with each flag showing its count.

That before/after — generic answer without memory, specific evidence with it — is the demo I kept coming back to while building. It also dictated the architecture: the baseline engine is plain deterministic code (medians, weekday counters, frequency tables), because evidence a finance team might act on has to be exact arithmetic. The [Hindsight documentation](https://hindsight.vectorize.io/) describes retain/recall/reflect as the memory primitives; my job was deciding what deserves to be retained, and the answer turned out to be *outcomes*, not just facts.

## Retain outcomes, recall evidence, reflect summaries

When a reviewer dispositions an invoice, the decision, their note, and the flags they saw are retained to that vendor's bank:

```python
mem.retain(
    vendor["bank_id"],
    f"Disposition for {inv['invoice_number']} ({vendor['name']}, ₹{inv['amount']:,}, "
    f"{inv['date']}): {body.decision}. Note: {body.note or '(none)'}. "
    f"Flags at review: {flag_titles}.",
)
```

If the confirmed fraud involved a bank-account change, an anonymised pattern summary is also retained to the shared bank:

```python
if body.decision == "fraud_confirmed" and bank_flag:
    mem.retain(
        "fraud-patterns-shared",
        "CONFIRMED FRAUD PATTERN: bank-account change request combined with "
        f"[{flag_titles}] on vendor {vendor['name']} ... "
        "Treat any new vendor bank-change request as high risk and verify out-of-band.",
    )
```

On the read side, answering a question first recalls the vendor bank — and, for bank-change invoices, the shared bank too — then injects those facts next to the deterministic evidence:

```python
recalled = mem.recall(vendor["bank_id"], question + " " + inv["invoice_number"], limit=6)
if any(f["code"] == "bank_change" for f in flags):
    shared = mem.recall("fraud-patterns-shared", "bank account change fraud pattern ...", limit=3)
```

And a third primitive, `reflect()`, synthesizes a whole-bank summary ("what is this vendor's normal behaviour, past exceptions, and fraud patterns to watch?") that powers the vendor pages.

The baseline itself is intentionally unglamorous Python:

```python
amounts = sorted(h["amount"] for h in history)
weekday_counts = Counter(h["weekday"] for h in history)
return {
    "count": len(history),
    "median_amount": round(statistics.median(amounts)),
    "min_amount": amounts[0],
    "max_amount": amounts[-1],
    ...
}
```

![Invoice detail: six evidence flags and risk score](https://raw.githubusercontent.com/Bhanu0777/vendorlens/main/docs/submission/screenshots/invoice-detail.jpg)

The payoff of retained outcomes is visible in the second half of the demo. Confirm the first invoice as fraud — the reviewer called the vendor on a known number and learned their email was hacked — and a *different* vendor's invoice, a routine ₹3,20,000 AMC bill with a new bank account, escalates from amber to HIGH RISK. Nothing about that second invoice changed. What changed is the shared memory. This is the behaviour I wanted from [agent memory](https://vectorize.io/what-is-agent-memory): lessons that compound silently until the moment they matter.

![Fraud Patterns page: stepper, shared bank, disposition timeline](https://raw.githubusercontent.com/Bhanu0777/vendorlens/main/docs/submission/screenshots/fraud-patterns.jpg)

## Four lessons I'd actually reuse

**1. Compute evidence; let the model explain it.** The fastest way to make a finance team distrust an agent is a hallucinated reason to hold a payment. Exact counts ("0/220", "192/220") are boring and trustworthy. The LLM still earns its place — it turns those counts plus recalled context into a briefing a busy approver reads in ten seconds — but it never owns a number.

**2. Retain decisions, not just documents.** Most agent-memory setups snapshot facts about the user. The valuable unit here was the *review outcome with its rationale*: which flags were visible, what the human checked, what they concluded. That is what lets a later, unrelated invoice inherit the lesson safely.

**3. Share patterns, isolate profiles.** Per-vendor banks keep context clean (one supplier's genuine Diwali advance spike must not loosen rules for everyone), while one shared bank carries only anonymised patterns. The escalation demo works precisely because the shared unit is narrow: "bank change + urgency + amount anomaly", not raw customer data.

**4. Let the agent say "I don't know."** A new vendor with no history scores as *insufficient memory* — the system requests supporting documents instead of guessing. Honest cold starts are what make hot-path confidence believable.

There are real limitations. The repo ships a seeded sample ledger; connecting a production ERP export is a CSV import away (the importer replaces a vendor's history and recomputes baselines from the uploaded rows), but OCR ingestion of emailed PDFs is not built. Hindsight's consolidation also means recalled memory counts are extracted units, not raw event counts — fine for explanation, wrong for auditing, which is why audit-grade numbers stay in the deterministic layer.

## Where this goes next

The obvious extensions are ingestion (ERP/OCR), approval-chain awareness, and temporal decay so decade-old patterns stop mattering. But the architecture wouldn't change: deterministic evidence, retained outcomes, shared patterns, human decides. The agent's job is to make the next reviewer faster and harder to fool than the last one — and to remember why.

Code: https://github.com/Bhanu0777/vendorlens · Live demo: https://vendorlens-bhanu-0007.vercel.app · Demo video: https://youtu.be/A8tFWTIE85U

*Thanks to Code.in for the tooling support.*
