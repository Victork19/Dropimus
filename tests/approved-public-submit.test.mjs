import test from "node:test";
import assert from "node:assert/strict";
import { classifyBatchItem, batchAccessSummary } from "../worker/security.js";
import { SHARED_RULES } from "../worker/doctrine.js";
import { DOCTRINE_VERSION } from "../worker/doctrine-identity.js";

test("approved permitted public item is ready to submit immediately", () => {
  const pub = classifyBatchItem({ access_scenario: "public_no_login", access_basis: "Public Workable form, no account required", destination_terms_status: "permitted" }, "application");
  assert.equal(pub.agent_submit_allowed, true);
  assert.equal(pub.status_after_approval, "approved");
  const summary = batchAccessSummary([{ ...pub, item_status: "approved" }, { access_scenario: "account_based", item_status: "awaiting_customer_auth", status_after_approval: "awaiting_customer_auth" }]);
  assert.equal(summary.readyToSubmitNow, 1);
  assert.equal(summary.blocked, 1);
});

test("doctrine forbids extra confirmation and requires blocked notice", () => {
  assert.equal(DOCTRINE_VERSION, "1.26.0");
  assert.match(SHARED_RULES.join(" "), /submit immediately.*never ask for site, item, batch approval or extra confirmation from the buyer/is);
  assert.match(SHARED_RULES.join(" "), /Blocked-item dashboard notice.*exact blocker.*exact next action/s);
});
