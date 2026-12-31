# Scholarship data methodology

Status: internal and buyer-facing draft pending Victor approval. Counts
below are the shipped snapshot audited 31 December 2026. Any count change
requires regeneration from the shipped dataset and restatement here in
the same change. Hand-typed counts are not proof.

## Shipped snapshot

- Snapshot date: 30 December 2026.
- Source scholarship records: 16,498. Closed-flagged records excluded:
  1,294. Shipped non-closed deduplicated routes: 15,204.
- Verified: 6,004. Unverified: 8,118. Signal only: 1,082.
- Strict core, generated 31 December 2026 by scripts/check-counts.mjs
  from the shipped dataset, two labelled sets, never blended: strict
  shipped rows 1,465; strict buyer rows at the 30 December 2026
  snapshot 1,434, after 31 strict rows with past exact deadlines are
  held out of the buyer set. The buyer figure falls as deadlines pass:
  it was 1,433 on 31 December 2026. Quote the set and the date together,
  for example strict buyer 1,434 at snapshot. The live API regenerates
  buyer counts on every request; docs carry snapshot figures only.
- Never use 15,278 or 6,008. The audit found those figures unsupported,
  the gap being closed-flagged records.
- Never blend shipped 15,204 with total inventory 46,182 or honest-live
  17,163. Those are different universes with different definitions.

## Labels

- Tier labels audited in the shipped data: broader 7,434, funding
  unclassified 2,961, strict fully funded 2,770, conditional unverified
  1,315, partial unverified 537, strict-signalled unverified 186,
  government or foundation 1.
- About 60 percent of the paid CSV is unverified or signal-only. Labels
  carry that honestly. Marketing must show 15,204, 6,004 verified and
  the strict position together, never 15,204 alone.
- Verified means the record passed the verification evidence standard in
  the data pipeline at snapshot time. It does not mean the scholarship
  is open today, that the buyer is eligible, or that an award is likely.
  [VICTOR TO CONFIRM the plain-English verification standard before
  publishing this page.]

## Deadline limits

- In the strict set audited, only 54 records had a future exact deadline
  and 1,380 had no exact deadline date. Deadline freshness is the weak
  point of the strict claim and must not be hidden.
- A future-exact-deadline figure of 5,728 in pricing code conflicted
  with 4,257 future exact and 5,148 any exact parsed by the public
  supply audit. Do not quote 5,728 until generated reconciliation proves
  one definition and one number.
- Records without an exact date show deadline text only, never a
  countdown. Buyers verify deadlines on the official source.

## What is not in the shipped CSV

- Beans slices 52 and 53, 554 new verified scholarships received
  31 December 2026, are not in the 30 December 2026 shipped snapshot.
- Jarvis validated slice 4 is merged and is a source of the shipped CSV.
- New slices change buyer claims only after merge, deduplication,
  regeneration, count restatement here and Victor approval of new copy.

## Submitted supply honesty

Public no-login scholarship supply is not proven at top-10 scale per
buyer. Audited signals in 15,204: 58 public, 11,970 unknown dependency,
3,176 portal or account signal, 13 prohibition signal, agent permission
signal 0. That is why submitted minimum is 0 and any submitted floor is
personalised and locked before payment, capped at 5 in the audit model.

## Loop 1 count source

Canonical count labels are generated from the shipped dataset:
shipped routes and verified shipped in worker/scholarship-data.js and
scholarshipDataMetrics, mirrored for frontend fallbacks in
src/scholarship-counts.ts. Buyer routes after past exact deadlines,
strict shipped and strict buyer are separate generated labels. Strict
core is generated, not a second hardcoded figure. Never blend shipped,
buyer, inventory total or honest-live counts.

