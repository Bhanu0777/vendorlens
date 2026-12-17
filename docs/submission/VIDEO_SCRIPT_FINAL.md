# Video recording script — 2–5 min, YouTube public (1080p)

> **Full word-by-word script (use this one for recording):** [`FULL_VIDEO_SCRIPT.md`](FULL_VIDEO_SCRIPT.md) — section-wise timestamps, exact clicks, and exact narration lines.

## Recording setup (do once, ~3 min)
1. Server running: `py -m uvicorn app.main:app --port 8010` → open http://localhost:8010
2. Click the **reset icon (top bar, ↺)** → confirm. Badge must read **Hindsight ● live**.
3. Browser zoom 100%, light theme, notifications off, OBS/source 1920×1080, mic check.
4. Start recording **before** touching anything. Speak slowly; name every click.

## Script (aim ~3 minutes)

**[0:00–0:25] The problem — Overview page**
> "Accounts-payable fraud usually arrives as a perfect invoice with one changed detail — the bank account. Format checks pass. What catches it is deviation: this invoice doesn't behave the way this vendor's invoices normally do. Meet VendorLens — it gives every vendor a memory."
*Action: land on Overview; gesture at Payments at Risk ₹8,05,000 and the orange High Risk card.*

**[0:25–0:45] Memory OFF**
> "Here's a ₹4,85,000 invoice. With memory off, the agent is stateless — watch."
*Action: click Review highest risk → toggle Memory OFF (top bar) → Ask.*
> "‘Invoice appears valid.’ Because in isolation… it is."

**[0:45–1:20] Memory ON — the six flags**
> "Memory on. Now it remembers 220 invoices from this vendor — always weekdays, HDFC account ending 4821, median around eighty-five thousand, approver Meera Nair."
*Action: toggle ON; scroll slowly through flags + risk ring 100: 5.7× median · Sunday 0/220 · never-seen bank · intern approver · mimics paid INV-8839 · terms changed.*
> "Six independent breaks. The agent rates it HIGH RISK — and every flag shows its exact count."

**[1:20–1:45] It explains + remembers exceptions**
*Action: Ask "Why is this suspicious? What about past exceptions?"*
> "The answer cites the Diwali context it retained — large amounts alone aren't fraud for this vendor. This time, everything broke at once."

**[1:45–2:15] It learns — the money shot**
*Action: note "Vendor confirmed by phone on known number: email hacked, bank never changed" → Confirm fraud → toast with Undo.*
> "We confirm fraud with our note. That disposition is retained to Hindsight — watch the toast."
*Action: click INV-8841 chip → CD-3120 chip.*
> "CloudDesk. Normal amount — but a new bank account. Seconds ago this was amber. The shared fraud-pattern memory from the *other* vendor just escalated it to HIGH RISK. It learned across vendors."

**[2:15–2:40] Controls + cold start (quick)**
*Action: INV-8850 chip (green pass), then Fraud Patterns pill.*
> "Normal invoices still pass. And the Fraud Patterns page shows the shared bank and every disposition the agent has retained."

**[2:40–3:00] Close**
> "VendorLens remembers every vendor's normal behaviour and flags the invoice that breaks it — deterministically, explainably, and it gets smarter with every review. Code's on GitHub — link below. Thanks for watching!"

## Suggested YouTube titles (pick one)
1. The invoice was valid. It was still fraud.
2. I built an agent that remembers every vendor
3. How one fraud confirmation taught my agent everything
4. Valid ≠ normal: inside a memory-powered AP agent
5. Why I stopped validating invoices and started remembering

## Upload checklist
- [ ] Export 1080p, upload to YouTube as **Public** (not unlisted)
- [ ] Title: "VendorLens — the invoice was valid, it was still fraud (memory-powered AP agent)"
- [ ] Description first lines: GitHub repo + live-demo note + Hindsight mention
- [ ] Copy the watch URL into FINAL_FORM.md immediately after upload
- [ ] Re-watch once at 1.5× for audio/clicks before submitting the form
