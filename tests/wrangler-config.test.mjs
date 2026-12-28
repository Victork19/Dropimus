// Scar gate, 28 Dec 2026: v19 pushed a stale local wrangler.toml and
// reverted Victor's Dropimus D1 database_id (set in cc136538) back to the
// VantorCo database. This test fails if that ever happens again.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const wrangler = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");

test("wrangler binds the Dropimus D1 database, never VantorCo's", () => {
  assert.match(wrangler, /database_name = "dropimus"/);
  assert.match(wrangler, /database_id = "d8e356d4-7b7f-4475-ac64-8b985b77de1a"/);
  assert.doesNotMatch(wrangler, /966e39f9-1e57-4ed3-aca6-586ab582622b/);
});

test("wrangler keeps Victor's Dropimus origins", () => {
  assert.match(wrangler, /FRONTEND_ORIGIN = "https:\/\/app\.dropimus\.com"/);
  assert.match(wrangler, /PUBLIC_ORIGIN = "https:\/\/dropimus\.com"/);
  assert.match(wrangler, /DESK_ORIGIN = "https:\/\/desk\.dropimus\.com"/);
});

test("wrangler routes desk and buyer dashboard roots", () => {
  assert.match(wrangler, /pattern = "desk\.dropimus\.com", custom_domain = true/);
  assert.match(wrangler, /pattern = "app\.dropimus\.com", custom_domain = true/);
});
