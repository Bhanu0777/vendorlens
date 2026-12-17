# VendorLens — Demo Script (current multi-page UI)

**One line:** "A normal tool checks whether an invoice is *valid*.
VendorLens checks whether it is *normal for that vendor* — using 12 months
of remembered behaviour in Hindsight."

## Setup (before judges arrive)

```powershell
cd D:\hacathon\vendorlens
py -m pip install -r requirements.txt
py -m app.seed
py -m uvicorn app.main:app --port 8010
# open http://localhost:8010  ->  click the reset icon (left rail, bottom) once
```

The React frontend is pre-built (`frontend/dist/`), so no Node.js is needed.
Verify the top-bar badge reads **“Hindsight ● live”**. If it says
“local fallback”, check `.env` (see `.env.example`) and restart the server —
the demo still runs, but judges must see real Hindsight.

## 60-second version (video opening / elevator pitch)

1. **(0:00) The pain.** "Vendor-payment fraud usually arrives as a perfect
   invoice with one changed detail: the bank account. Format checks pass.
   Money leaves."
2. **(0:10) Memory OFF.** On **Overview**, click **Review highest risk**
   (INV-8841, Shree Ganesh, ₹4,85,000). Toggle the top-bar **Memory switch
   OFF**, then **Ask**. Agent: *"Invoice appears valid…"* — judged in
   isolation, it is.
3. **(0:25) Memory ON.** Toggle **ON**. Six ReUI Badge flags + a **100**
   risk ring: 5.7× median amount · never billed Sunday (0/220) · bank never
   seen (HDFC ****4821 in 220/220) · intern approver · invoice number mimics
   paid INV-8839 · terms Net 30 → Advance. **HIGH RISK.**
4. **(0:45) It learns.** Type a note (*"Vendor confirmed by phone on known
   number: email hacked, bank never changed."*) → **Confirm fraud**. A
   Sonner toast confirms: retained to Hindsight (with Undo). Switch the
   invoice chip to **CD-3120**: AMBER → **HIGH RISK** — *"Matches a
   confirmed fraud pattern this week"*, learned from the other vendor.
   Close: "That's memory compounding."

## 3-minute judge version (adds depth)

- **Controls pass:** in **AP Inbox** (ReUI DataGrid — try sorting by Amount,
  filtering by status, exporting CSV), open **INV-8850** (green) and
  **RC-7280** Royal Caterers (Saturday billing is normal *for them*).
  "We don't flag weird invoices; we flag invoices weird *for that vendor*."
- **Exceptions are remembered:** Ask on INV-8841 about past exceptions —
  the recalled Diwali memory explains ₹2.8–3.6L spikes were genuine:
  *"large amounts alone are not fraud for this vendor."* Point at the
  exact counts in the answer (0/220, 195/220…).
- **Cold start honesty:** **NP-001** (NewPrint) → **NO BASELINE**. The agent
  refuses to guess and requests documents instead of clearing on format.
- **Vendors & Memory page:** open a vendor card — billing-rhythm chart
  (dashed = never billed that weekday), baseline stats (median/P95/range),
  then **Reflect memory (Hindsight)** to synthesize the bank live, and
  expand **Retained memories** to show exactly what's stored.
- **Fraud Patterns page:** the shared `fraud-patterns-shared` bank, the
  Confirm → Retain → Escalate flow, and the disposition timeline.
- **Power moves (optional):** press **Ctrl+K** (command palette — jump to
  any invoice/vendor/page), **/** to search, moon icon (top rail) for dark
  mode, **Copy summary / Print evidence** on Invoice Detail.
- **Close on business value:** "AP teams process thousands of invoices; the
  same edge cases recur. VendorLens turns every human disposition into
  institutional memory — the next bank-change attempt, on any vendor, is
  caught in seconds. A junior AP clerk with the memory of your best senior."

## If something breaks live

- Hindsight/Groq down → per-call fallback to local mirror + template
  answers; the evidence panel (deterministic code) still works.
- Wrong state → reset icon (left rail, bottom) → confirm in the modal.
  Verified flow: `py -m app.smoke` → `SMOKE PASS`; in real mode the reset
  also deletes/re-seeds the cloud demo banks.
