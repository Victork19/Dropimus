# Scholarship data refresh pipeline

Status: internal operating procedure, loop 3, 31 December 2026. It
changes no price, count claim or buyer copy by itself. New counts
reach buyers only after regeneration, restatement and Victor approval
of the new copy, as docs/data-methodology.md already requires.

## Snapshot decay warning

The shipped dataset is a dated snapshot, not a live feed. Routes
close, deadlines pass and funders change terms, so the buyer set
shrinks every day even when nobody touches the data.

Run the read-only audit:

```text
node scripts/data-refresh.mjs
npm run data:refresh
```

It reports snapshot date and age, shipped and verified counts, buyer
and strict-buyer counts at snapshot and now, routes lost to past exact
deadlines, decay percentages, and future exact deadline counts. It
exits 1, with a WARN line, when any threshold is crossed:

- snapshot age over 14 days (`--max-age-days`)
- buyer decay over 5 percent (`--max-decay-pct`)
- strict-buyer decay over 5 percent

CI runs it, so a stale snapshot turns CI red instead of quietly
decaying behind a green build. A red decay gate means refresh is due;
it never means edit the thresholds to make it pass. While refresh is
due, do not quote snapshot counts as current: quote the set and the
snapshot date together, or do not quote them.

## Refresh procedure

1. Harvest new slices into inventory. Deduplicate against the shipped
   set and against each other before anything is counted.
2. Verify to the same evidence standard as the current snapshot.
   Conditional, partial and signalled rows keep their labels and are
   never promoted to strict or verified without evidence.
3. Exclude closed-flagged records. Keep shipped, buyer, strict
   shipped, strict buyer, inventory and honest-live as separate
   labelled sets, never blended.
4. Regenerate worker/scholarship-data.js from the merged validated
   inventory, with the new snapshot date in SCHOLARSHIP_SNAPSHOT.
   There is no generator script in this repo today: regeneration is
   done from the validated inventory outside the shipped bundle, and
   the generated file is the artefact that lands here. Do not
   hand-edit counts in the generated file.
5. Mirror the fallback counts in src/scholarship-counts.ts.
6. Run `node scripts/check-counts.mjs` and restate every count in
   README.md, docs/data-methodology.md, docs/csv-licence.md,
   docs/scholarship-bundle-operations.md and docs/launch-checklist.md
   in the same change. Hand-typed counts are not proof.
7. Run `npm test`, `npm run build`, `node scripts/check-bundle.mjs`
   and `node scripts/data-refresh.mjs`. Decay resets to zero only
   because the snapshot date moved with real regenerated data.
8. Victor approves any new buyer-facing count copy before it is
   quoted. Push, then verify live with `node scripts/check-live.mjs`,
   which fails if the live shell references different build assets
   than the local dist, or if live counts differ from generated truth.

## What this pipeline does not do

It does not scrape, merge or publish data on its own, does not change
prices, and does not decide the post-Christmas price. Beans and Jarvis
slices enter buyer claims only through the steps above.
