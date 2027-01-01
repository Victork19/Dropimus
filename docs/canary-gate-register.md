# Database canary gate register


> Reconciliation 1 January 2027: Victor directed direct payment and the flagship controlled cohort. This register remains evidence for live payment, support, legal, phone and ownership gates; it no longer describes checkout as canary-disabled in code. Public paid launch remains NO-GO until the external rows pass with proof. Cohort cap is 5 unique paid customers per flagship offer.
Status 31 December 2026: **0/10 gates passed. Canary not enabled.**
ChatGPT launch verdict: conditional database-only one-order server
canary today, bundle, upgrade, sprints and partners disabled and
waitlist-only, five absolute gates. This register is the evidence
home. A gate passes only with proof linked beside it. Code existing
is not proof, sandbox proof is not live proof, and no env flag is set
until its row passes here.

Server enforcement: worker/canary.js. With a live Bachs key, canary
mode is the default. Bundle, upgrade, sprint checkout, sprint resume,
renewals and real partner codes return waitlist 409 server-side.
Database checkout returns waitlist until DATABASE_CANARY_ENABLED=1
and all five CANARY_GATE_* flags are set, then exactly one order may
claim the canary_slots row; a paid order consumes it permanently and
a refund does not reopen it. A prior paid live database order also
consumes the one order and must be reconciled in row 3 before
enabling. Full launch needs DATABASE_CANARY_MODE=0 plus
FULL_LAUNCH_APPROVED=1 plus every gate flag: an external decision,
never a code default.

## Five absolute gates, ten evidence rows

| # | Absolute gate | Evidence required | Owner | Status |
| --- | --- | --- | --- | --- |
| 1 | Ownership | CSV negative tests pass: no token, bogus token, unpaid, refunded and wrong-email downloads all refused | Jacky | Open, tests in tests/canary-database-only.test.mjs, live run owed |
| 2 | Ownership | CSV positive test passes live: the paying buyer, and only that buyer, downloads the watermarked CSV | Victor plus Jacky | Open, no live buyer yet |
| 3 | Payment | Bachs live key and webhook secret pair confirmed or rotated, prior paid live database orders reconciled against the one-order slot | Victor plus Jacky | Open |
| 4 | Payment | One controlled live transaction and refund or void path proven under exact Victor approval and amount cap, refund transitions recorded | Victor plus Jacky | Open |
| 5 | Fulfilment | Paid CSV email received in a real inbox, signed download link works, resend and recovery paths proven live | Jacky, Victor inbox proof | Open, early 31 Dec payment email receipt unconfirmed |
| 6 | Fulfilment | Deployed parity passes: scripts/check-live.mjs health, counts and build asset parity against the pushed build | Jacky | Open, live build asset mismatch recorded 31 Dec |
| 7 | Support | contact@dropimus.com mailbox MX, SPF, inbound and outbound proven, monitored by a named responder | Victor plus Jacky | Open |
| 8 | Support | Response target approved by Victor and an escalation test completed | Victor | Open |
| 9 | Accurate claims | Counts generated from shipped data, snapshot decay inside thresholds, no stale count quoted as current | Jacky | Open, scripts/check-counts.mjs and scripts/data-refresh.mjs evidence owed at enable time |
| 10 | Accurate claims | Victor phone eye passes landing, scholarships, checkout, success and download pages, legal identity and licence text approved | Victor and legal | Open |

## Enabling, when 10/10

1. Link proof beside every row above. 10/10 or it stays off.
2. Set the five CANARY_GATE_* flags and DATABASE_CANARY_ENABLED=1 in
   the Worker environment. This is Victor's enable decision.
3. Push, then run scripts/check-live.mjs. Pushed is not live.
4. One database order may check out. Watch payment, CSV email,
   download, support and refund exposure on that order before any
   second order is even discussed. The slot stays consumed after
   payment or refund until Victor decides otherwise in writing here.

## Stop conditions

Any ownership leak, payment mismatch, missing CSV email, support
silence or inaccurate claim stops the canary: unset
DATABASE_CANARY_ENABLED, database checkout returns to waitlist, and
the incident is recorded here before any retry.
