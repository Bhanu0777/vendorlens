# Reddit post — paste-ready

> Recommended home: **r/SaaS** (B2B/ops tooling) — strengths-fit and
> demo-friendly. Alternatives: r/buildinpublic, r/fintech.
> Read the subreddit rules first; lead with the problem/demo, disclose
> it's our build, and actually reply to comments. Post early in the day —
> new-account/low-karma posts may need manual approval, so post well
> before the deadline and keep the link for the form the moment it's live.

---

**Title:** We built an AP agent that flags invoices that are "valid but not normal for that vendor" — demo inside

**Body:**

Vendor-payment fraud usually isn't a badly formatted invoice. It's a
perfect invoice with one changed detail: the bank account. We kept asking
why AP tools check validity when the real signal is deviation from *that
supplier's* normal behaviour.

So we built **VendorLens**: it learns each vendor's pattern (amount band,
billing weekdays, usual approver, bank account, terms) from history and
scores new invoices against it — with persistent memory (Hindsight) for the
stuff statistics can't hold, like "those big Diwali invoices were genuine"
and confirmed-fraud patterns.

60-second demo: [PASTE_YOUTUBE_LINK]

The moment that sold us: turn memory **off** and the agent says "invoice
appears valid". Turn it **on** and the same invoice trips 6 flags (5.7×
median amount, Sunday billing — 0/220 in its history — never-seen bank
account, first-time intern approver…). Confirm it as fraud, and a
completely different vendor's bank-change invoice escalates from "verify"
to HIGH RISK automatically, because the pattern was retained to a shared
memory bank everyone benefits from.

Deliberate choices we'd love feedback on:
- Evidence is computed deterministically in code (exact counts like 0/220);
  the LLM only explains. No hallucinated reasons to hold a payment.
- It flags for human verification, never auto-blocks.
- New vendors with no history = "insufficient memory", not a guess.

Code (open source): [PASTE_GITHUB_LINK]

All demo companies/amounts are fictional; it's a working prototype, and we
know real AP has approval chains/ERPs we haven't touched. What would you
need to see before trusting something like this near payments?

---

## Posting checklist
- [ ] Subreddit rules read; flair added if required
- [ ] Video link + repo link pasted (no link shorteners)
- [ ] Reply to first comments quickly; don't argue with criticism
- [ ] Copy live post URL into FINAL_FORM.md immediately
