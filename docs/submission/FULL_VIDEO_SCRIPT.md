# VendorLens — Full Video Script (Section-wise)

**Target length:** 4 to 4.5 minutes (guide limit: 2–5 minutes)  
**Format:** Screen recording with voiceover, 1920×1080  
**Website:** https://vendorlens-bhanu-0007.vercel.app  
**Local fallback:** http://localhost:8010

> How to use this doc:
> - **▶ Screen action** = meeru cheyalsindi (exact click)
> - **🗣 Say:** = word-by-word cheppalsina line. Idi chadivi cheppandi, paraphrase cheyakandi.
> - **⏸ Pause:** = 1–2 seconds silent ga undandi, screen chupinchandi.
> - Time stamps approximate. Slow ga cheppandi — English clear ga vinali.

---

## SECTION 0 — Recording ki mundu (video lo kanipinchakudadu)

- [ ] OBS install cheyandi: https://obsproject.com → Windows Installer
- [ ] OBS Settings → Video: **1920 x 1080**
- [ ] OBS Settings → Output: Recording Format **mp4**
- [ ] Sources lo **+ → Display Capture** select cheyandi
- [ ] Mic/Audio check cheyandi — OBS lo green bars move avvali
- [ ] Browser lo **Ctrl+0** (100% zoom), notifications off cheyandi
- [ ] Page dark mode lo unte, top bar lo moon/sun button click chesi **light theme** ki marchandi
- [ ] Website open chesi top bar lo reset-done handle ayina **Reset demo** button click chesi, **Reset demo** confirm cheyandi
- [ ] Top bar lo badge **Hindsight ● live** kanipinchali
- [ ] Ee script ni phone/second screen lo open cheyandi
- [ ] OBS lo **Start Recording** click chesi, kindha sections follow avvandi

**Mistake ayithe:** Recording aapakandi. "Let me show that again" ani cheppi, malli click cheyandi. Perfect ga undalsina pani ledu.

---

## SECTION 1 — Hook / Intro (0:00–0:30)

### ▶ Screen action
1. Recording start ayyaka, **2 seconds em cheyyakandi**.
2. Overview page chupinchandi.
3. Mouse ni **Payments at Risk** card meeda slow ga move cheyandi.
4. Orange **High Risk** card meeda mouse aapandi.
5. Logo (top-left) meeda okkasari mouse chupinchandi.

### 🗣 Say exactly
> "This invoice is valid. The GST number is correct. The format is perfect. And it is still fraud."
>
> ⏸ Pause.
>
> "Hi, I am [YOUR NAME]. I built VendorLens — an accounts-payable agent that does not ask whether an invoice is valid. It asks whether the invoice is normal for that vendor."

### On screen text (edit lo add cheste)
`VendorLens — valid is not the same as normal`

---

## SECTION 2 — Problem: Memory OFF (0:30–1:05)

### ▶ Screen action
1. **Review highest risk** button click cheyandi. Invoice Detail page open avuthundi.
2. Top bar lo **Memory switch OFF** cheyandi.
3. Evidence area change ayyaka, okkasari chupinchandi.
4. **Ask** button click cheyandi.
5. Answer kosam **3–5 seconds wait** cheyandi.

### 🗣 Say exactly
> "Here is an invoice for several lakh rupees. First, let me turn memory off."
>
> ⏸ Memory OFF chesina taruvatha pause.
>
> "Now the agent sees only this invoice. No history. No vendor pattern. Just the document in front of it."
>
> ⏸ Ask answer vachaka pause.
>
> "It says the invoice appears valid. In isolation, that answer is reasonable. But that is exactly how a bank-account fraud slips through."

### Screen meeda highlight cheyalsindi
- `Memory OFF` switch position
- Generic answer: **Invoice appears valid**

---

## SECTION 3 — Memory ON: Six Flags (1:05–1:55)

### ▶ Screen action
1. Top bar lo **Memory switch ON** cheyandi.
2. **Ask** button meeda mouse aapandi, kani ippudu click cheyakandi.
3. Page scroll chesi, evidence flags slow ga chupinchandi.
4. Risk ring (top-right, score 100) meeda mouse aapandi.
5. Okko flag line chaduvuthu mouse move cheyandi.

### 🗣 Say exactly
> "Now, memory on."
>
> ⏸ Pause.
>
> "The agent remembers this vendor from invoice history. This vendor normally bills on weekdays. The usual bank account ends in 4821. The usual amount is around eighty-five thousand rupees. And the usual approver is Meera Nair."
>
> ⏸ First flag meeda pause.
>
> "But this invoice is five point seven times the vendor's median amount."
>
> ⏸ Next flag.
>
> "It is dated on a Sunday — and this vendor has billed on a Sunday zero times in two hundred and twenty past invoices."
>
> ⏸ Next flag.
>
> "It uses a bank account never seen before. The normal account appears in all two hundred and twenty historical invoices."
>
> ⏸ Next flag.
>
> "The approver has never approved this vendor before. In this case, the approver is an intern."
>
> ⏸ Next flags.
>
> "The invoice number closely resembles a recent paid invoice. And the payment terms have silently changed."
>
> ⏸ Risk ring meeda pause.
>
> "Six independent breaks. So the agent rates it HIGH RISK — and every flag shows the exact evidence behind it."

### Screen meeda highlight cheyalsindi
- Risk score ring: **100**
- Badge: **HIGH RISK**
- Learned baseline box: median, range, usual bank, usual approver

---

## SECTION 4 — Ask Agent: Exception Memory (1:55–2:30)

### ▶ Screen action
1. Page pai ki scroll cheyandi.
2. **Ask the agent** input box lo ee question type cheyandi:

   `Why is this suspicious? What past exceptions should I remember for this vendor?`

3. **Ask · memory ON** button click cheyandi.
4. Answer vache varaku wait cheyandi.
5. Answer lo amount, Sunday, bank account lines slow ga chupinchandi.
6. Retained memories lo Diwali exception line kanipisthe akkada mouse aapandi.

### 🗣 Say exactly
> "I will ask the agent directly: why is this suspicious, and what past exceptions should it remember?"
>
> ⏸ Answer loading ayye varaku pause.
>
> "Notice what the answer does. It does not just say 'suspicious'. It gives numbers: the amount compared with the vendor's median, Sunday billing compared with vendor history, and the bank account compared with the usual account."
>
> ⏸ Retained memories meeda pause.
>
> "It also remembers context that statistics alone cannot explain. Earlier, this vendor had a large Diwali advance, and that was confirmed genuine. So the agent has learned: large amount alone does not mean fraud for this vendor."
>
> "But this time, everything broke together — amount, day, bank account, approver, invoice number, and terms."

### Screen meeda highlight cheyalsindi
- Answer lo exact counts
- Retained memories lo Diwali genuine-exception context

---

## SECTION 5 — Confirm Fraud: Agent Learns (2:30–3:05)

### ▶ Screen action
1. **Record disposition** textarea lo ee note type cheyandi:

   `Vendor confirmed by phone on known number: email hacked, bank never changed.`

2. Modati moggu la **Confirm fraud** button click cheyandi.
3. Bottom-right lo vache toast notice cheyandi:
   `Disposition retained to memory: fraud confirmed` + **Undo**
4. Toast meeda mouse aapandi (2 seconds).

### 🗣 Say exactly
> "An agent should flag. A human should decide."
>
> ⏸ Pause.
>
> "So I will add the verification note: the vendor confirmed by phone, on a previously known number, that their email was hacked and the bank account was never changed."
>
> ⏸ Click chesina tarvatha pause.
>
> "Now I click Confirm fraud."
>
> ⏸ Toast kanipinche varaku pause.
>
> "Look at the toast. The decision is retained to memory. Not just the invoice — the decision, my note, and the flags I reviewed. From this moment, the agent has learned."

### Screen meeda highlight cheyalsindi
- Toast message
- Undo button (mention cheyandi, click cheyakandi)

---

## SECTION 6 — Cross-Vendor Escalation (3:05–3:40)

### ▶ Screen action
1. Invoice chips lo **CD-3120** click cheyandi.
2. Status badge and score ring chupinchandi.
3. Evidence area scroll chesi, **Matches a confirmed fraud pattern** flag meeda aapandi.
4. Top bar lo **Fraud Patterns** pill click cheyandi.
5. Stepper lo 3 steps complete ayyinavi chupinchandi.

### 🗣 Say exactly
> "Now watch the important part."
>
> ⏸ Pause.
>
> "This is a different vendor — CloudDesk. The amount looks normal. But the bank account is new."
>
> ⏸ CD-3120 page lo pause.
>
> "Seconds ago, this was only amber — verify. After the first fraud was confirmed, the shared fraud-pattern memory retained that lesson. Now this invoice is escalated to HIGH RISK."
>
> "Nothing about this second invoice changed. What changed is the agent's memory. It learned across vendors."

### Screen meeda highlight cheyalsindi
- CD-3120 status: **HIGH RISK**
- Flag: **Matches a confirmed fraud pattern this week**
- Fraud Patterns page: stepper steps complete, shared memory item

---

## SECTION 7 — Controls Still Work (3:40–4:10)

### ▶ Screen action
1. **AP Inbox** pill click cheyandi.
2. DataGrid lo rows scroll chesi chupinchandi.
3. **INV-8850** row click chesi green PASS evidence chupinchandi.
4. **NP-001** row click chesi NO BASELINE result chupinchandi (time unte matrame).

### 🗣 Say exactly
> "This does not mean every unusual invoice gets blocked."
>
> ⏸ Pause.
>
> "Normal invoices still pass. You can see a green pass here."
>
> ⏸ NP-001 chupistunte.
>
> "And for a brand-new vendor with no history, the agent honestly says there is insufficient memory. It does not guess."

### Screen meeda highlight cheyalsindi
- INV-8850: **PASS**
- NP-001: **NO BASELINE** (optional)

---

## SECTION 8 — Wrap-up / Takeaway (4:10–4:40)

### ▶ Screen action
1. **Overview** pill click chesi home page ki vellandi.
2. Logo and **Payments at Risk** card chupinchandi.
3. Last 10 seconds lo screen static ga unchandi (editing lo end card add cheyadaniki easy).

### 🗣 Say exactly
> "So the takeaway is simple. A valid-looking invoice can still break every pattern a vendor has ever shown."
>
> ⏸ Pause.
>
> "VendorLens remembers normal behaviour for every vendor, flags the invoice that breaks it with exact evidence, and turns every human decision into memory that protects the next invoice too."
>
> ⏸ Final pause.
>
> "The code and the live demo are linked below. Thank you for watching."

### End screen meeda text (editing lo add cheyandi)
```text
VendorLens
GitHub: https://github.com/Bhanu0777/vendorlens
Live demo: https://vendorlens-bhanu-0007.vercel.app
```

---

## OPTIONAL BONUS SECTION — Time unte matrame (20–30 seconds)

### ▶ Screen action
1. **Vendors** pill click cheyandi.
2. Shree Ganesh card lo **Reflect memory (Hindsight)** click cheyandi.
3. Popup lo synthesis text chupinchandi.
4. **Close** click cheyandi.

### 🗣 Say exactly
> "There is also a reflect view. It synthesizes everything the agent remembers about a vendor — normal behaviour, past exceptions, and patterns to watch — into one short briefing."

> **Note:** Ee section cheppakunda skip chesina video 4 minutes lopu untundi. Time ekkuva ayithe skip cheyandi.

---

## YouTube Upload Details

### Title (okati select cheyandi)
1. The invoice was valid. It was still fraud.
2. I built an agent that remembers every vendor
3. How one fraud confirmation taught my agent everything
4. Valid ≠ normal: inside a memory-powered AP agent
5. Why I stopped validating invoices and started remembering

### Description (copy-paste ready)
```text
VendorLens remembers every vendor's normal behaviour and flags the invoice that breaks it.

GitHub: https://github.com/Bhanu0777/vendorlens
Live demo: https://vendorlens-bhanu-0007.vercel.app

In this demo, Hindsight memory turns a generic "invoice appears valid" answer into six evidence-backed flags — and one human fraud confirmation escalates a different vendor's invoice in seconds.
```

### Upload checklist
- [ ] Video MP4 ready (1080p)
- [ ] YouTube Studio → Upload videos
- [ ] Title pettandi
- [ ] Description paste cheyandi
- [ ] Thumbnail: best frame ni screenshot teesi upload cheyandi (optional)
- [ ] Visibility: **Public**
- [ ] Publish click cheyandi
- [ ] Video URL copy cheyandi: `https://youtu.be/...`
- [ ] Aa URL ni article lo `[REPLACE_WITH_VIDEO_LINK]` daggara replace cheyandi
- [ ] Aa URL ni final submission form lo paste cheyandi

---

## Recording ki mundu 2-minute practice

1. Website reset cheyandi.
2. OBS lo practice recording start chesi, first 30 seconds cheppandi.
3. Play chesi mic clarity check cheyandi.
4. Mouse speed check cheyandi — chala fast ga move cheyakandi.
5. Practice file delete chesi, final recording start cheyandi.

**Final reminder:** Perfect ga undalsina pani ledu. Clear ga cheppandi, screen lo clicks correct ga kanipinchandi, chalu.
