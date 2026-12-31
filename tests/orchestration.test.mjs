// Orchestration layers 3-9: work ledger funnel, dedupe, watchdog
// alerts, exact-approval item validation surface.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { recordWorkItem, workLedgerFor, runWatchdog, dedupeKeyFor } from "../worker/orchestration.js";

function makeEnv() {
  const db = new DatabaseSync(":memory:");
  for (const name of readdirSync(new URL("../migrations/", import.meta.url)).filter((n) => n.endsWith(".sql")).sort()) {
    db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  }
  class Statement {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Statement(this.sql, args); }
    async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
    async run() { const info = db.prepare(this.sql).run(...this.args); return { meta: { changes: Number(info.changes) } }; }
  }
  return { env: { DB: { prepare: (sql) => new Statement(sql) } }, db };
}

test("work ledger: researched to replied funnel, dedupe, no backward stage", async () => {
  const { env } = makeEnv();
  const item = { id: "a1", title: "Data Analyst at Acme", destination: "https://acme.example/jobs/1" };
  await recordWorkItem(env, { orderId: "drp_test1", item, stage: "researched" });
  await recordWorkItem(env, { orderId: "drp_test1", item, stage: "screened" });
  await recordWorkItem(env, { orderId: "drp_test1", item, stage: "prepared", batchId: "b1" });
  await recordWorkItem(env, { orderId: "drp_test1", item, stage: "approved", batchId: "b1" });
  await recordWorkItem(env, { orderId: "drp_test1", item, stage: "submitted", proofId: "p1", submissionId: "SUB-123" });
  const back = await recordWorkItem(env, { orderId: "drp_test1", item, stage: "researched" });
  assert.equal(back.stage, "submitted", "stage never moves backward");
  await recordWorkItem(env, { orderId: "drp_test1", item, stage: "replied" });
  const ledger = await workLedgerFor(env, "drp_test1");
  assert.equal(ledger.items.length, 1, "same destination and title deduplicate");
  assert.deepEqual(ledger.funnel, { researched: 1, screened: 1, qualified: 0, eligibilityChecked: 0, monitoringBatches: 0, prepared: 1, approved: 1, submitted: 1, replied: 1 });
  assert.equal(ledger.items[0].submissionId, "SUB-123");
  assert.equal(dedupeKeyFor({ title: " X ", destination: "https://www.Example.org/a/" }), "example.org/a::x");
});

test("watchdog: unclaimed paid work and no connected agent alert once per day", async () => {
  const { env, db } = makeEnv();
  db.prepare(`INSERT INTO outcome_orders (id, slug, offer_name, name, email, business, details, deposit_minor, checkout_currency, token_hash, status, payment_status, input_pack_status, window_days, paid_at, created_at, updated_at)
    VALUES ('drp_watch1', 'job-application-operator', 'Career', 'Buyer', 'b@example.com', 'Buyer', 'details', 500000, 'NGN', 'hash', 'queued', 'Successful', 'complete', 7,
    datetime('now', '-2 hours'), datetime('now', '-2 hours'), datetime('now', '-2 hours'))`).run();
  const alerts = await runWatchdog(env);
  assert.ok(alerts.some((a) => a.kind === "eligible_work_unclaimed"));
  assert.ok(alerts.some((a) => a.kind === "no_connected_agent"));
  const again = await runWatchdog(env);
  assert.equal(again.length, 0, "alerts deduplicate per day bucket");
});
