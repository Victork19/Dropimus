# Value sequence to 8.0 and higher, 31 Dec 2026


> Reconciliation 1 January 2027: value path is controlled flagship cohort proof, not broad architecture. Targets and launch sequence live in docs/flagship-cohort-launch.md. Commercial proof remains unproven until live paid cohort records exist.
Value delivery is 4.0/10 today. This document is the operating
sequence, not a score claim. No pricing change, no spend, no canary
enablement is authorised by this document.

## Holds now enforced server-side (worker/value-sequence.js)

| Offer | State | Buyer sees | Existing paid orders |
|---|---|---|---|
| Paid Airdrop | killed_paid | Closed, no payment taken | Fulfilment and refund rights preserved |
| Scholarship Upgrade | not_purchasable | Waitlist only | Entitlements preserved |
| Database + Preparation | frozen_scaling | Waitlist only | Fulfilment preserved |
| Execution sprints | waitlist_reposition | Waitlist only | Fulfilment preserved |
| Database CSV | canary candidate | Gated by canary register, not enabled | Download and refund preserved |

Holds are unconditional in live or unknown Bachs mode. The
VALUE_SEQUENCE_HOLDS=0 bypass works only in explicit sandbox mode
for internal regression proof and can never reopen a held offer to
real buyers.

## Database canary scope audit

Buyer journey: email only, Bachs checkout, webhook or reconciliation,
watermarked CSV emailed once, signed download link, success page
first, resend deduped, ownership negative tests refused, refund
revokes download and never reopens the one-order slot. Instruments
already in code: canary gate register (0/10), one-order slot,
ownership tests, refund terminal state, delivery measurement.

Refund: database full refund if download access cannot be activated
or a material access error is not corrected within 48 hours; no
change-of-mind refund after download; partial refunds accumulate;
replay never resurrects entitlement.

Support: contact mailbox has no proven MX/SPF or responder yet.
That is an external Victor gate. No launch copy may promise a
response time until inbound and outbound mail are proven live.

Economics: database is the only offer with positive contribution at
low support load. Bundle partner break-even 5.76h, sprint partner
break-even 1.93h; both lose money at current fulfilment targets,
which is why scaling is frozen and sprints are held.

## Private distribution canary, max 5

Preparation only. No invites sent, no partner traffic, no public
traffic. At most 5 invited buyers, 1 simultaneous unverified order,
database only, serial: buyer N+1 is invited only after buyer N
payment, delivery, ownership, download and support state are
reviewed and Victor explicitly authorises the next invite. Record
per buyer: source, invite date, payment receipt, CSV delivery proof,
download proof, support minutes, refund state, hard errors,
testimonial permission. Stop rule: first hard error stops invites
until fixed and re-proven.

## Buyer proof instruments to fill, in order

1. Payment proof: live Bachs record, Dropimus order, verified
   webhook, state read-back, refund record.
2. Delivery proof: CSV email message id, signed download, record
   count, watermark, buyer confirmation.
3. Support proof: inbound mail received, reply sent, first response
   minutes, resolution.
4. Fulfilment proof: receipt-bound submitted items or
   buyer-submitted prepared sections, deadline owned, minutes per
   order, outcome recorded.
5. Economics proof: gross, fees, commission, support minutes,
   fulfilment minutes, refund reserve, contribution per order.
6. Distribution proof: source, invite to paid conversion, repeat
   purchase, partner conversion, cost per paid buyer.

## Score ladder, exact external proof per step

- 4.0 to 5.0: canary gates pass live (Bachs live purchase and
  refund, support mailbox reply, Victor phone eye, legal identity);
  one external buyer pays, receives correct watermarked CSV,
  downloads it.
- 5.0 to 6.0: private canary of at most 5 invited buyers, zero hard
  errors, refund path exercised or waived by buyer, support first
  response inside target.
- 6.0 to 7.0: ten paid external buyers, zero hard errors, median
  fulfilment and support minutes recorded, refund rate under 4
  percent, positive contribution after fees.
- 7.0 to 8.0: one paid execution window completes with
  receipt-bound submitted items or buyer-submitted prepared
  sections, deadline owned, outcome recorded, testimonial
  permission granted.
- 8.0 to 9.0: repeat purchase or partner channel produces paid
  buyers without manual rescue; median bundle under 4h partner,
  sprint under 3.27h direct; outcome rate by source known.
- 9.0 to 9.9: retention, refund, support load and distribution cost
  inside targets across at least 50 paid buyers; personalised
  submitted floor from proven supply met or refunded automatically.

Question the ceiling at every step: retention, outcome rate by
source, support load, refund rate, repeat rate, distribution cost.
Prepared is never submitted. Points are never money. Test orders
are never commercial proof.
