<p align="center"><img src="frontend/public/logo.svg" alt="VendorLens" width="360"></p>

# VendorLens — Invoice Memory Agent

**Remembers every vendor's normal behaviour. Flags the invoice that breaks it.**

VendorLens is an Accounts Payable agent built for HackWithHyderabad 4.0 using
**Hindsight** (Vectorize) as its persistent memory layer. A normal ERP/OCR tool
checks whether an invoice is *valid*. VendorLens checks whether it is *normal
for that vendor* — amount band, billing weekday, approver, bank account, terms —
learned from 12 months of history, plus unstructured vendor context and past
exception outcomes stored in Hindsight memory banks.

## Hindsight memory — how it works here

VendorLens uses **Hindsight** (Vectorize) as its persistent memory layer:

- **One bank per vendor** (`vendor-shree-ganesh`, `vendor-clouddesk`, …) holding
  the vendor profile, genuine-exception context, and every disposition.
- **One shared bank** (`fraud-patterns-shared`) holding cross-vendor patterns
  learned from confirmed frauds (e.g. “bank-account change + urgency = fraud”).
- **Retain** — vendor profiles at seed time; every review disposition
  (fraud / genuine exception / needs verification) with the human note and
  the flags shown at review; pattern summaries on confirmed bank-change fraud.
- **Recall** — the Ask-the-agent flow recalls the vendor bank (and the shared
  bank for bank-change invoices) before answering; recalled facts are shown
  and injected into the LLM prompt.
- **Reflect** — `GET /api/vendors/{id}/profile` (Vendors page button)
  synthesizes a vendor summary from the whole bank.
- **Visible learning:** confirm INV-8841 as fraud → the shared pattern is
  retained → CD-3120 (a different vendor) escalates amber → HIGH RISK.
  Toggle **Memory OFF** in the top bar to see the stateless before/after.

Deterministic baselines (medians, weekday counts, risk scores) are computed
in backend code — never by an LLM — so evidence like “Sunday billing: 0/220”
is exact. Hindsight stores the unstructured context statistics can't express.
Full details: [`docs/HOW_HINDSIGHT_IS_USED.md`](docs/HOW_HINDSIGHT_IS_USED.md).

## Run it

```powershell
cd D:\hacathon\vendorlens
py -m pip install -r requirements.txt
py -m app.seed
py -m uvicorn app.main:app --port 8010
```

Open http://localhost:8010 (port 8010 used here because 8000 was already occupied;
any free port works).

The React frontend is pre-built in `frontend/dist/`, so no Node.js is needed
to run the demo. To rebuild it after frontend changes (requires Node 18+):

```powershell
cd frontend
npm install
npm run build
cd ..
# then restart uvicorn as above
```

For frontend development with hot reload against the API:
`cd frontend; npm run dev` → http://localhost:5173 (proxies `/api` to :8010).

No API keys are required to run the demo: without keys it uses a local memory
fallback and deterministic evidence templates. For the judged submission, wire
real Hindsight Cloud + Groq — see `.env.example` and `docs/HOW_HINDSIGHT_IS_USED.md`.
Submission pack: `docs/SUBMISSION_CHECKLIST.md` (requirements mapping),
`docs/DEMO_SCRIPT.md` (60-second + 3-minute judge script), and
`docs/CONTENT_DRAFTS.md` (article / social post / video drafts to personalise).

## Demo flow (2–3 minutes)

1. **AP Inbox** shows 5 seeded invoices. Select **INV-8841** (Shree Ganesh, ₹4,85,000).
2. Toggle **Hindsight Memory OFF** (top-bar Memory switch) and ask the agent — generic "invoice appears valid".
3. Toggle **Memory ON** — 6 evidence flags appear: 5.7× median amount, Sunday billing (0/220 history),
   never-seen bank account, first-time approver (intern), near-duplicate of paid INV-8839,
   and terms changed Net 30 → Advance. Risk score 100/100 (HIGH RISK).
4. Select the control invoice **INV-8850** — green pass, proving normal invoices are not flagged.
5. On INV-8841 click **Confirm fraud** with a note — disposition is retained to memory.
6. Select **CD-3120** (CloudDesk, normal amount but new bank account) — it escalates
   amber → red with *"Matches a confirmed fraud pattern this week"* from shared memory.
7. **Reset demo** restores the seeded state for the next judge run.

## Architecture

- `app/seed.py` — deterministic fictional data: 300 history invoices across 3 vendors
  (12 months) + 5-invoice AP inbox (1 fraud, 1 pattern-match, 2 controls, 1 cold-start vendor).
- `app/baseline.py` — vendor baselines computed in code (medians, weekday counts,
  approver/bank frequencies). Never LLM-computed, so evidence counts are exact.
- `app/engine.py` — invoice-vs-baseline flag engine + shared fraud-pattern escalation.
- `app/memory.py` — Hindsight `retain/recall/reflect` wrapper (`hindsight-client`);
  local JSONL fallback with identical signatures when no keys are configured.
  Any Hindsight failure falls back to local so a live demo never hard-breaks.
- `app/main.py` — FastAPI API (`/api/state`, `/ask`, `/disposition`, `/profile`,
  `/memory/shared`, `/clear-disposition`, `/reset`) + serves the built React
  frontend from `frontend/dist/` (legacy vanilla UI in `app/static/` remains as
  an automatic fallback if the build is missing). Groq (`openai/gpt-oss-120b`)
  used for explanations when `GROQ_API_KEY` is set, with template fallback.
- `frontend/` — **React 19 + TypeScript + Vite + React Router + Tailwind CSS**
  with **ReUI components** (DataGrid, Frame, Badge, Alert — installed via the
  ReUI MCP/shadcn registry) plus shadcn Button/Input/Skeleton/Sonner.
  Full-screen multi-page app: Overview, AP Inbox (search/filter/sort/CSV export),
  Invoice Detail (evidence, ask-agent, disposition + Undo, retained memories),
  Vendors & Memory (billing-rhythm charts, Hindsight reflect), Fraud Patterns
  (shared bank + disposition timeline). Extras: dark mode, Sonner toasts,
  confirm modal, Ctrl+K command palette, skeleton loading, error banner with
  retry, persisted theme/memory/route, scroll-to-top.

## Tests

```powershell
py -m app.smoke   # asserts fraud=red, control=green, bank-change=amber, cold-start=insufficient
```

## Notes

- All companies, people, GST numbers and amounts are fictional demo data.
- VendorLens flags invoices for human verification; it does not block payments
  or provide financial advice.
