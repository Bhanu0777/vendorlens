# VendorLens — Content Deliverables (drafts to personalise)

> Every team member must complete an **Article**, a **Social Media post**,
> and a **Video**, per the official *Hackathon Content Guide* in the brief.
> Replace the bracketed placeholders (`[name]`, links, handles) and follow
> the Content Guide's exact format/hashtags where it differs from these
> drafts. Keep the honest framing: this is a hackathon prototype over
> fictional demo data.

---

## Article draft (Medium / LinkedIn article / dev.to)

**Title:** The invoice was valid. It was still fraud.
**Subtitle:** Building VendorLens — an Accounts Payable agent that remembers
every vendor's normal behaviour, powered by Hindsight memory.

Every accounts-payable team knows the email: *"We've changed our bank
account. Please pay this invoice urgently to the new account."* The invoice
is formatted perfectly. The GST number checks out. A stateless AI — or a
busy human — sees a valid invoice and pays it. Weeks later the real vendor
asks where their money is.

At HackWithHyderabad 4.0 (theme: *AI Agents That Learn Using Hindsight*),
my team built **VendorLens** around a simple reframing: **don't ask whether
an invoice is valid; ask whether it is normal *for that vendor*.**

VendorLens learns each vendor's behaviour from 12 months of history:
typical amount band, billing weekdays, usual approver, bank account, and
payment terms. Then it checks every new invoice against that memory. In our
live demo, a ₹4,85,000 invoice from a packaging vendor trips **six** flags
at once: 5.7× their median amount, billed on a Sunday (0 of 220 past
invoices), a bank account never seen before, a first-time approver who
happens to be an intern, an invoice number mimicking a recently paid one,
and terms quietly changed from Net 30 to Advance. A format checker waves
it through. VendorLens rates it HIGH RISK, 100/100.

Three design choices made the memory layer the product, not a feature:

1. **Deterministic evidence, LLM only for explanation.** Medians, weekday
   counts and risk scores are computed in code — never estimated by an LLM —
   so an AP manager sees exact evidence ("Sunday billing: 0/220"), and the
   agent can never hallucinate a reason to block a payment.
2. **Human dispositions become institutional memory.** Every review outcome
   (confirmed fraud / genuine exception / needs verification) is retained
   to Hindsight, per vendor, in isolated memory banks. Confirm the fraud
   once, and the agent writes a cross-vendor pattern to a shared bank —
   the *next* vendor's bank-change invoice automatically escalates from
   "verify" to HIGH RISK. That amber→red jump, live in 60 seconds, is the
   demo judges remember.
3. **Honest cold starts.** A brand-new vendor with no history isn't waved
   through or blocked — the agent says "insufficient memory" and asks for
   supporting documents. Memory, like trust, has to be earned.

We also seeded the hard case the other way: a vendor whose Diwali advance
spike was confirmed genuine. The agent remembers that *large amounts alone
are not fraud for this vendor* — context a pure statistics engine would
keep re-flagging forever.

VendorLens is a prototype over fictional data, and it flags invoices for
human verification rather than blocking payments. But the architecture —
per-vendor memory banks, retained dispositions, recalled evidence,
reflected summaries — is the shape of AP agents we'd actually deploy.

[Demo video: LINK] · [GitHub: LINK]

*Built with Hindsight (Vectorize) persistent memory at HackWithHyderabad 4.0.*

---

## Social media post draft (X / LinkedIn)

The invoice was valid. It was still fraud. 🧾

At #HackWithHyderabad 4.0 we built VendorLens — an AP agent that doesn't
ask "is this invoice valid?" but "is this normal *for this vendor*?"

5.7× the median amount · Sunday billing (0/220 in history) · bank account
never seen · intern approver — memory OFF: "looks valid" ✗
memory ON: HIGH RISK 100/100 🚩

And when the team confirms fraud, Hindsight retains it — so the *next*
vendor's bank-change scam escalates automatically. That's an agent that
learns.

Demo 👇 [LINK] · Code 👇 [LINK]

Built with @Vectorize Hindsight memory.
#AIagents #BuildInPublic #Hackathon

*(Adapt hashtags/handles to the official Content Guide.)*

---

## Video script (60–90 s, voiceover over screen recording)

0:00 — *"Vendor-payment fraud usually arrives as a perfect invoice with one
changed detail: the bank account. Format checks pass. Money leaves."*
[Show INV-8841 in inbox.]

0:10 — *"Here's the same invoice with memory off."* [Toggle OFF → Ask.]
*"Valid. Approved. Gone."*

0:25 — *"Now memory on."* [Toggle ON.] *"VendorLens remembers this vendor:
220 invoices, always HDFC ****4821, never Sunday, median ₹85,000, approver
Meera Nair. This invoice breaks all of it — six flags, HIGH RISK."*
[Pan across flag cards.]

0:45 — *"We confirm fraud — and that decision is retained to Hindsight."*
[Click Confirm fraud + note.] *"Watch this completely different vendor."*
[Select CD-3120.] *"Normal amount. But a new bank account — and now it
matches a confirmed fraud pattern from this week. Amber to red. The agent
learned, across vendors, in seconds."*

1:05 — *"Normal invoices still pass — here's the control."* [INV-8850 green.]

1:15 — *"VendorLens: remembers every vendor's normal behaviour, flags the
invoice that breaks it. Built at HackWithHyderabad 4.0 with Hindsight."*
[End card: repo + video links.]
