import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("catalog is two flagship plus non-flagship categories with scopes and one action each", () => {
  const src = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
  const catalog = src.slice(src.indexOf("function CatalogPage"), src.indexOf("function DetailPage"));
  assert.match(catalog, /catalog-v3/);
  assert.match(catalog, /OPERATOR_FOCUS\.map/);
  assert.equal((catalog.match(/catalog-hire/g) || []).length, 1);
  assert.match(catalog, /SimpleBullets/);
  assert.match(catalog, /ScholarshipChoices/); assert.doesNotMatch(src, /SCHOLARSHIP_PRICE_LABELS/); assert.match(src, /Full Access \+ Preparation Workflows[\s\S]*shippedRoutesLabel/); assert.doesNotMatch(src, /Scholarship Preparation Sprint/);
  assert.doesNotMatch(catalog, /catalog-proof|catalog-close|See details/);
  for (const name of ["Job Search Sprint","Scholarship Pursuit","Funding & Grant Pursuit","Client Acquisition Sprint"]) assert.match(src, new RegExp(name.replace(/&/g,"&")));
});

test("claim_next empty and contention are ok claimed false", () => {
  const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  const claimNext = worker.slice(worker.indexOf("async function claimNext"), worker.indexOf("// Release an order"));
  assert.match(claimNext, /attempted\.push\(candidate\.id\)/);
  assert.match(claimNext, /id NOT IN/);
  assert.match(claimNext, /httpStatus: 200, payload: \{ ok: true, claimed: false/);
  assert.match(claimNext, /contention: true/);
  assert.doesNotMatch(claimNext, /Claim contention: every candidate/);
});

test("responsive containment: evidence summary wraps inside card", () => {
  const css = readFileSync(new URL("../src/v49.css", import.meta.url), "utf8");
  const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  assert.match(css, /overflow-x:clip/);
  assert.match(css, /cmd-evidence-summary\{[^}]*flex-wrap:wrap[^}]*white-space:normal/);
  assert.match(css, /arc-metric-card footer\{height:auto/);
  assert.match(css, /min-width:0/);
  assert.ok(main.indexOf("v49.css") > main.indexOf("v48.css"));
});

test("heartbeat sweeps fair share and presence window is resilient", () => {
  const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v50.css", import.meta.url), "utf8");
  assert.match(worker, /CONNECTED_WINDOW_MS = 12/);
  assert.match(worker, /async function sweepWork/);
  assert.match(worker, /fairTarget/);
  assert.match(worker, /blockedBefore/);
  assert.match(worker, /input_pack_status = 'complete'/);
  assert.match(worker, /const sweep = await sweepWork/);
  assert.match(css, /desk-content\{display:grid;gap:24px/);
  assert.match(css, /metric-grid\{gap:18px/);
});

test("desk catalog delete is hidden-only with typed confirmation and history warning", () => {
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/v51.css", import.meta.url), "utf8");
  const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
  assert.match(desk, /Delete hidden catalog entry\?/);
  assert.match(desk, /Type the exact slug to confirm/);
  assert.match(desk, /protected final five execution categories/);
  assert.match(desk, /method: 'DELETE'/);
  assert.match(desk, /disabled=\{offer\.active \|\| saving \|\| deleting \|\| Boolean\(toggling\)\}/);
  assert.match(worker, /Live executions cannot be deleted/);
  assert.match(worker, /catalog_snapshot_json = COALESCE/);
  assert.match(worker, /explicit_final_five/);
  assert.match(css, /catalog-delete-modal/);
  assert.ok(main.indexOf("v51.css") > main.indexOf("v50.css"));
});
