# The invoice was valid. It was still fraud.

**Subtitle:** Why accounts-payable agents should judge invoices against memory — not just format.

---

Every accounts-payable team knows the email. It arrives from a familiar
supplier address, attached to a perfectly formatted invoice: correct GST
number, correct purchase-order reference, correct total. One line has
changed — *"Please note our bank account has been updated. Pay to the new
account, urgently."*

A format checker waves it through. A busy human pays it. Weeks later, the
real supplier asks where their money is.

This is the classic vendor-payment fraud pattern, and its cruelty is that
nothing about the invoice itself looks wrong. The fraud is not in the
document. It is in the *deviation* — this invoice does not behave the way
this vendor's invoices normally behave. Which raises the question our
prototype, **VendorLens**, is built around:

> Don't ask whether an invoice is valid. Ask whether it is normal *for
> that vendor*.

## What "normal" actually means

For each vendor, VendorLens learns a behavioural baseline from up to a
year of history: the typical amount band, which weekdays they bill on, who
usually approves, which bank account they use, and which payment terms they
offer. A new invoice is then scored against *that vendor's* memory — not
against a global rulebook.

In our demo data, a ₹4,85,000 invoice from a packaging supplier trips six
signals at once: it is 5.7× the vendor's median invoice; it is dated on a
Sunday, a day this vendor has billed on zero times in 220 past invoices;
it uses a bank account never seen before (the usual account appears in
220 of 220 historical invoices); the approver is someone who has never
approved this vendor — an intern, in fact; its number closely mimics a
recently paid invoice; and its payment terms quietly changed from Net 30
to Advance.

A stateless checker says: *valid*. VendorLens says: **HIGH RISK, 100/100** —
and shows its working, count by count.

## Three design decisions that matter

**1. Deterministic evidence; the LLM only explains.**
Medians, weekday counts and risk scores are computed in code, never
estimated by a language model. An AP manager sees exact evidence —
"Sunday billing: 0/220" — and the system can never hallucinate a reason to
hold a payment. The LLM's job is translation: turning those facts, plus
recalled context, into a plain-English briefing and a concrete next step.

**2. Human decisions become institutional memory.**
Every review outcome — confirmed fraud, genuine exception, needs
verification — is retained, with the reviewer's note and the flags that
were visible at the time. Context that pure statistics cannot represent
lives here: for instance, one vendor's large Diwali-season invoices were
confirmed genuine advances, so the agent remembers that *large amounts
alone are not fraud for this vendor* instead of re-flagging them forever.

Patterns also transfer across vendors. When a bank-account-change fraud is
confirmed, an anonymised summary goes into a shared memory bank. The next
vendor's bank-change invoice — different company, normal amount — escalates
from "verify" to HIGH RISK automatically. In our demo that escalation
happens live, seconds after the first confirmation: amber to red, with the
reason cited. That is the moment memory stops being a feature and becomes
the product.

**3. Honest cold starts.**
A brand-new vendor has no history, so the agent says so: *insufficient
memory*, request supporting documents. It neither waves the invoice through
for looking well-formatted nor blocks it on suspicion. Trust, like memory,
has to be earned — and a system that admits what it doesn't know is one
finance teams can actually deploy.

## From prototype to production

None of this requires rewriting a finance stack. The baseline engine is a
small deterministic service that sits beside whatever system already
receives invoices — an email inbox today, an ERP connector tomorrow —
and returns a verdict with evidence. Memory is a layer, not a migration:
vendor banks can be seeded from historical ledgers, dispositions arrive
through the same review screen the team already uses, and every record the
agent retains is inspectable, exportable and deletable. Governance is
built into the loop rather than bolted on: the agent recommends, a human
decides, and the decision — including corrections of the agent itself —
becomes part of the institutional record. Undo is a first-class action,
not an afterthought, because a system that will occasionally be wrong
about a genuine Diwali advance has to be easy to overrule.

That auditability is also what makes the memory valuable in the first
place. When the next fraud attempt arrives wearing a perfect format, the
question is never "does this document parse?" It is "when did this vendor
last behave like this — and what did we learn the last time?"

## What this is — and isn't

VendorLens is a working prototype over fictional demo data. It **flags**
invoices for human verification; it never blocks a payment and never gives
financial advice. Amounts, company names and people in the demo are
invented; the architecture — per-vendor memory banks, retained
dispositions, recalled evidence, reflected summaries — is the shape we
believe production AP agents will take.

The deeper lesson generalises beyond invoices. Any workflow where the same
edge cases recur — support tickets, incident response, deal negotiations —
benefits from an agent that remembers not just facts, but *outcomes*: what
was tried, what worked, and what turned out to be fraud.

Stateless chatbots forget every conversation. The next generation of
agents remembers — and gets harder to fool every time it is used.

---

**Try it / code:** [REPLACE_WITH_GITHUB_REPO_LINK]
**Demo video:** [REPLACE_WITH_VIDEO_LINK]

*Built with persistent memory via Hindsight. Demo data is fictional;
VendorLens flags invoices for human verification and does not automate
payment decisions.*
