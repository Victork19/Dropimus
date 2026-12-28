import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("catalog is five clean rows with one hire each", () => {
  const src = readFileSync(new URL("../src/outcomes.tsx", import.meta.url), "utf8");
  const catalog = src.slice(src.indexOf("function CatalogPage"), src.indexOf("function DetailPage"));
  assert.match(catalog, /catalog-v3/);
  assert.match(catalog, /OPERATOR_FOCUS\.map/);
  assert.equal((catalog.match(/catalog-hire/g) || []).length, 1);
  assert.doesNotMatch(catalog, /catalog-proof|catalog-window|catalog-close|capText|See details/);
  for (const name of ["Career Applications Operator","Scholarship Operator","Grant Operator","Client Pipeline Operator","Airdrop Operator"]) assert.match(src, new RegExp(name));
});

test("claim_next empty and contention are ok claimed false", () => {
  const worker = readFileSync(new URL("../worker/outcomes.js", import.meta.url), "utf8");
  const claimNext = worker.slice(worker.indexOf("async function claimNext"), worker.indexOf("// Release an order"));
  assert.match(claimNext, /attempted\.push\(candidate\.id\)/);
  assert.match(claimNext, /id NOT IN/);
  assert.match(claimNext, /httpStatus: 200, payload: \{ ok: true, claimed: false/);
  assert.match(claimNext, /contention: true/);
  assert.doesNotMatch(claimNext, /Claim contention: every candidate/);
});
