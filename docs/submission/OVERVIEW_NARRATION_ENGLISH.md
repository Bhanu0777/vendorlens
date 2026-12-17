# VendorLens — Full English Narration Script (Overview Page)

**Runtime:** about 3 minutes 30 seconds  
**Format:** Screen recording with voiceover  
**Website:** https://vendorlens-bhanu-0007.vercel.app

> Text in [brackets] is what to show on screen. Everything else is spoken word-by-word.

---

## [0:00–0:20] Hook

[Show the Overview page. Keep the mouse still for two seconds.]

"This invoice is valid. The format is perfect. The amount looks normal. And it is still fraud."

"Because the real question in accounts payable is not, is this invoice valid? The real question is, is this invoice normal for this vendor?"

"Welcome to VendorLens. This is the Overview page, and in the next few minutes I will walk you through exactly what you are seeing."

## [0:20–0:50] Top Navigation and Memory Status

[Move the mouse slowly across the top menu.]

"At the top, you can see the main pages: Overview, AP Inbox, Invoice Detail, Vendors, Memory Banks, and Fraud Patterns."

"The red badge on AP Inbox shows three flagged invoices. The Invoice Detail pill shows the currently selected high-risk invoice, INV-8841."

"On the right side, you can see the Memory switch is on, and the green badge says Hindsight is live. That means the agent is not judging invoices in isolation. It has a persistent memory, and it is using that memory right now."

## [0:50–1:25] Payments at Risk

[Move the mouse to the Payments at Risk card on the left.]

"On the left is the most important number on this page: Payments at Risk."

"Right now, eight lakh ninety-six thousand rupees needs attention. Three out of six invoices in the inbox are flagged."

"The black button takes me directly to the highest-risk invoice. The white button takes me to the full AP Inbox."

"Below that, you can see the vendors the system has already learned. Shree Ganesh Packaging, with a median invoice value of about eighty-four thousand rupees. CloudDesk IT Services, with a median of about three lakh twenty-one thousand rupees. And Royal Caterers and Events, with a median of about one lakh four thousand rupees."

"Each of these vendors is marked Active, which means the system has learned a baseline for them — their normal amount, billing day, approver, bank account, and payment terms."

## [1:25–1:55] The Four Status Cards

[Move across the four small cards in the middle, left to right.]

"In the middle, there are four status cards."

"First, High Risk. There is one high-risk invoice, worth four lakh eighty-five thousand rupees, held for verification."

"Second, Needs Verify. Two invoices need a second look, together worth four lakh eleven thousand rupees."

"Third, Passed Clear. Two invoices passed normally, with no anomalies against their vendor's pattern."

"And fourth, Memories Retained. The system has retained memory across four vendor banks."

"So in four seconds, an accounts-payable manager knows the full situation: one danger, two invoices to verify, two invoices that are safe, and a memory system that is actively learning."

## [1:55–2:25] Risk Exposure Chart

[Move the mouse to the chart on the right.]

"On the right is the Risk Exposure chart. Orange means flagged amount. Black means clear amount."

"For Shree Ganesh Packaging, the orange bar is four lakh eighty-five thousand rupees. That is the high-risk invoice we will look at in a moment. The small black portion at the bottom is the clear amount from the same vendor."

"For CloudDesk, the amount is three lakh twenty thousand rupees, and the full bar is orange, because the bank account is new."  

"For Royal Caterers, ninety-one thousand rupees is flagged, and the black portion below it is clear. So one Royal invoice is suspicious, and another is normal."

"And NewPrint has only a small black bar, because it is a new vendor. The system does not have enough history to judge it yet, so it does not guess."

"This chart answers a simple management question instantly: which vendor is creating the most payment risk right now?"

## [2:25–2:50] Memory Coverage and How the Agent Learns

[Scroll slightly and move the mouse to the Memory Coverage card.]

"At the bottom left is Memory Coverage. Three out of four vendors have been learned, based on three hundred and one history invoices. That is seventy-five percent coverage."

"Below that is the learning loop. First, Learn: the system builds a baseline per vendor from roughly twelve months of history. Second, Flag: it highlights invoices that break that vendor's pattern, with exact evidence. Third, Retain: every human decision is saved to memory, so fraud patterns can transfer across vendors."

"This last point is what makes the system different. It is not a one-time checker. Every review makes it smarter."

## [2:50–3:30] Recent Invoices Table

[Move the mouse to the Recent Invoices table. Point to each row one by one.]

"Finally, here are the recent invoices."

"First, INV-8841 from Shree Ganesh Packaging — four lakh eighty-five thousand rupees. It is rated HIGH RISK, with an ODD DAY flag. The score is one hundred out of one hundred. It was submitted on a Sunday by an intern who has never approved this vendor before."

"Second, RC-7265 from Royal Caterers — ninety-one thousand rupees, marked VERIFY with a DUPLICATE flag. A possible duplicate payment needs checking."

"Third, CD-3120 from CloudDesk — three lakh twenty thousand rupees, marked VERIFY with a NEW BANK flag. The amount is normal, but the bank account has changed, and that is exactly where fraud usually hides."

"And the eye icon on the right opens a quick-view popup, so I can inspect any invoice without leaving this page."

## [3:30–3:50] Closing

[Move back to the top of the page. End on the Overview.]

"So this one page tells the whole story. Money at risk, vendor by vendor. One danger, two verifications, two clear payments. And a learning system behind all of it."

"VendorLens remembers every vendor's normal behaviour, flags the invoice that breaks it, and learns from every human decision."

"Code and live demo are linked below. Thank you for watching."
