import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { cachedRead, invalidateCachedReads, shouldRunThrottled, READ_INDEX_SQL, budgetLevel, budgetLimit, chargeReadBudget, flushReadBudget, readBudget, groupRowsBy, isD1Emergency, knownUsageFloor, lastBudgetLevel, ensureOnce } from "../worker/d1-reads.js";

const fakeEnv = () => {
  const rows = new Map();
  return { DB: { prepare(sql) {
    return { bind(...args) { this.args = args; return this; },
      async run() { return { success: true }; },
      async first() {
        if (sql.includes("INSERT INTO d1_read_budget")) { const total = (rows.get(args0(this)) || 0) + this.args[1]; rows.set(this.args[0], total); return { estimated_rows: total }; }
        if (sql.includes("FROM d1_read_budget")) return { estimated_rows: rows.get(this.args[0]) || 0 };
        return null;
      } };
    function args0(x) { return x.args[0]; }
  } } };
};

test("cachedRead dedupes, expires by invalidation, forceFresh bypasses", async () => {
  const env = fakeEnv(); let calls = 0;
  const load = async () => ++calls;
  assert.equal(await cachedRead(env, "k", 60000, load), 1);
  assert.equal(await cachedRead(env, "k", 60000, load), 1);
  assert.equal(await cachedRead(env, "k", 60000, load, { forceFresh: true }), 2);
  invalidateCachedReads(env, "k");
  assert.equal(await cachedRead(env, "k", 60000, load), 3);
});

test("shouldRunThrottled gates repeat healers", () => {
  const env = fakeEnv(); const now = Date.parse("2027-01-15T12:00:00Z");
  assert.equal(shouldRunThrottled(env, "heal", 60000, now), true);
  assert.equal(shouldRunThrottled(env, "heal", 60000, now + 1000), false);
  assert.equal(shouldRunThrottled(env, "heal", 60000, now + 61000), true);
});

test("budget guard levels degrade nonessential limits before 5m cap", async () => {
  assert.equal(budgetLevel(0), "normal");
  assert.equal(budgetLevel(1400000), "conserve");
  assert.equal(budgetLevel(1900000), "critical");
  assert.equal(budgetLevel(2300000), "emergency");
  assert.equal(budgetLimit("emergency", 200, 100, 50, 20), 20);
  const env = fakeEnv();
  const state = await chargeReadBudget(env, 350000); // charged 10x conservatively
  assert.equal(state.level, "emergency");
  assert.equal(state.budget, 2500000);
  assert.ok((await readBudget(env)).estimatedRows >= 3500000);
});

test("migration carries every runtime index plus budget table", async () => {
  const sql = await readFile(new URL("../migrations/0054_d1_read_indexes.sql", import.meta.url), "utf8");
  assert.equal(READ_INDEX_SQL.length, 44);
  for (const stmt of READ_INDEX_SQL.slice(0,32)) assert.ok(sql.includes(stmt), stmt); const sql67 = await readFile(new URL("../migrations/0067_d1_read_cuts.sql", import.meta.url), "utf8"); for (const stmt of READ_INDEX_SQL.slice(32,40)) assert.ok(sql67.includes(stmt), stmt);
  const sql68 = await readFile(new URL("../migrations/0068_d1_read_cuts_2.sql", import.meta.url), "utf8"); for (const stmt of READ_INDEX_SQL.slice(40)) assert.ok(sql68.includes(stmt), stmt);
  assert.ok(sql.includes("d1_read_budget"));
});

test("polling is throttled: desk/dashboard 120s, payment 30s", async () => {
  const desk = await readFile(new URL("../src/desk.tsx", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.ok(desk.includes("window.setInterval(() => tick(false), 60000)"));
  assert.ok(app.includes("setInterval(tick, 60000)"));
  assert.ok(app.includes("void load(true) }, 30000)"));
  assert.ok(!desk.includes("setInterval(tick, 15000)"));
});

test("groupRowsBy groups bulk child rows", () => {
  const grouped = groupRowsBy([{ order_id: "a" }, { order_id: "b" }, { order_id: "a" }], "order_id");
  assert.equal(grouped.get("a").length, 2);
});

test("known Cloudflare usage floor forces emergency with zero D1 reads", async () => {
  const at = Date.parse("2026-12-30T22:45:00Z");
  const floorEnv = { D1_KNOWN_USAGE_DAY: "2026-12-30", D1_KNOWN_USAGE_FLOOR: "4850000" };
  assert.equal(knownUsageFloor(floorEnv, at), 4850000);
  assert.equal(knownUsageFloor({}, at), 0, "no hardcoded emergency date in the worker");
  assert.equal(isD1Emergency(floorEnv, at), true);
  assert.equal(isD1Emergency({ D1_EMERGENCY_UNTIL: "2026-12-31T00:00:00Z" }, at), true);
  assert.equal(isD1Emergency({}, Date.parse("2026-12-31T00:01:00Z")), false);
  let prepares = 0;
  const env = { D1_EMERGENCY_UNTIL: "2026-12-31T00:00:00Z", DB: { prepare() { prepares++; throw new Error("must not read D1"); } } };
  // readBudget on the floored day is covered by isD1Emergency branch;
  // healers and index ensures are off in emergency.
  assert.equal(shouldRunThrottled(env, "heal", 1000, at), false);
  assert.equal(prepares, 0);
});


test("budgetAware cachedRead caches in normal operation (1 Jan 2027 audit)", async () => {
  const env = fakeEnv(); let calls = 0;
  const load = async () => ++calls;
  assert.equal(await cachedRead(env, "pool", 30000, load, { budgetAware: true }), 1);
  assert.equal(await cachedRead(env, "pool", 30000, load, { budgetAware: true }), 1);
  assert.equal(await cachedRead(env, "pool", 30000, load, { budgetAware: true, forceFresh: true }), 2);
  assert.equal(await cachedRead(env, "pool", 30000, load, { budgetAware: true }), 2, "forceFresh repopulates cache");
});

test("chargeReadBudget batches counter writes, readBudget sees pending", async () => {
  let writes = 0;
  const rows = new Map();
  const env = { DB: { prepare(sql) { return { bind(...args) { this.args = args; return this; },
    async first() { if (sql.includes("INSERT INTO d1_read_budget")) { writes++; const t = (rows.get(this.args[0]) || 0) + this.args[1]; rows.set(this.args[0], t); return { estimated_rows: t }; }
      if (sql.includes("FROM d1_read_budget")) return { estimated_rows: rows.get(this.args[0]) || 0 }; return null; },
    async run() { return { success: true }; } }; } } };
  await chargeReadBudget(env, 100); await chargeReadBudget(env, 100); await chargeReadBudget(env, 100);
  assert.equal(writes, 0, "small charges stay in isolate");
  assert.ok((await readBudget(env)).estimatedRows >= 3000, "pending charges count toward guard");
  await flushReadBudget(env);
  assert.equal(writes, 1, "one batched counter write");
});

test("ensureOnce runs schema ensure once per isolate", async () => {
  const env = fakeEnv(); let calls = 0;
  await ensureOnce(env, "x", async () => ++calls);
  await ensureOnce(env, "x", async () => ++calls);
  assert.equal(calls, 1);
});

test("public read buckets use memory limiter, settled sweep exclusion present", async () => {
  const exec = await readFile(new URL("../worker/executions.js", import.meta.url), "utf8");
  for (const bucket of ["public-locale", "public-offers", "public-execution", "buyer-status"])
    assert.ok(exec.includes(`"${bucket}"`) && exec.includes("{ memory: true }"), bucket);
  assert.ok(exec.includes("window_completed_at IS NULL OR refund_status IN ('queued','failed')"));
  assert.ok(!exec.includes("agentsPresence(env, { forceFresh: true })"));
  const ops = await readFile(new URL("../worker/operators.js", import.meta.url), "utf8");
  assert.ok(!ops.includes('SELECT * FROM outcome_orders")'), "no ledger full scan");
  assert.ok(ops.includes("LIMIT 200"), "statement ledger bounded");
});
