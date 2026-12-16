# VendorLens — Demo Script

**One line:** "A normal tool checks whether an invoice is *valid*.
VendorLens checks whether it is *normal for that vendor* — using 12 months
of remembered behaviour in Hindsight."

## Setup (before judges arrive)

```powershell
cd D:\hacathon\vendorlens
py -m pip install -r requirements.txt
py -m app.seed
py -m uvicorn app.main:app --port 8010
# open http://localhost:8010  ->  click "Reset demo" once for a pristine state
```

Verify the badge in the sidebar memory card reads `memory: Hindsight ●` (real submission
mode). If it says `local fallback`, check `.env` (see `.env.example`) —
the demo still runs, but judges must see real Hindsight.

## 60-second version (video opening / elevator pitch)

1. **(0:00) The pain.** "Accounts-payable teams lose crores to vendor-payment
   fraud — usually a fake 'bank account changed, pay urgently' email. The
   invoice looks perfectly valid. Format checks pass."
2. **(0:15) Memory OFF.** Select `INV-8841` (Shree Ganesh, ₹4,85,000).
   Toggle **Hindsight Memory OFF**, click **Ask**.
   Agent: *"Invoice appears valid…"* — because judged in isolation, it is.
3. **(0:30) Memory ON.** Toggle ON. Six flags appear — walk the screen:
   5.7× median amount · never billed on Sunday (0/220) · bank account never
   seen (HDFC ****4821 in 220/220 history) · approver is an intern who never
   approved this vendor · invoice number mimics paid INV-8839 · terms
   secretly changed Net 30 → Advance. **HIGH RISK, 100/100.**
4. **(0:50) It learns.** Click **Confirm fraud** with the note
   *"Vendor confirmed by phone on known number: email hacked, bank never
   changed."* That disposition is retained to Hindsight. Now select
   `CD-3120` (CloudDesk): it jumps AMBER → **RED** with
   *"Matches a confirmed fraud pattern this week"* — the agent transferred
   the lesson across vendors. Close: "That's memory compounding."

## 3-minute judge version (adds depth)

- **Step 4 — controls matter:** show `INV-8850` (green pass) and `RC-7280`
  Royal Caterers (Saturday billing is *normal for them* — green). "We don't
  flag weird invoices; we flag invoices that are weird *for that vendor*."
- **Step 5 — exceptions are remembered, not just anomalies:** in Ask Agent
  on INV-8841, point out the recalled Diwali memory: 2.8–3.6L spikes were a
  genuine advance confirmed by Meera Nair — *"large amounts alone are not
  fraud for this vendor."* Ask: *"Why is this suspicious?"* and read the
  grounded answer citing exact counts (0/220, 195/220…).
- **Step 6 — cold start honesty:** select `NP-001` (NewPrint, no history):
  **NO BASELINE / insufficient memory** — the agent refuses to guess and
  asks for supporting documents instead of clearing on format alone.
- **Step 7 — inspect the memory itself:** scroll to *Retained memories* in
  the detail panel; open `GET /api/vendors/shree_ganesh/profile` to show
  Hindsight `reflect()` synthesising the bank. Name the five banks:
  one per vendor + `fraud-patterns-shared`.
- **Close on business value:** "AP teams process thousands of invoices; the
  same edge cases recur. VendorLens turns every human disposition into
  institutional memory — the next bank-change attempt, on any vendor, is
  caught in seconds. This is the $50/month product from the brief:
  a junior AP clerk with the memory of your best senior."

## If something breaks live

- Hindsight/Groq down → app falls back to local memory + template answers;
  the evidence panel (computed deterministically in code) still works.
- Wrong state → **Reset demo** (sidebar memory card) restores the seeded inbox,
  history and memories. Verified flow: `py -m app.smoke` → `SMOKE PASS`.
