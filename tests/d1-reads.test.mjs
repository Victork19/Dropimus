import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { cachedRead, invalidateCachedReads, shouldRunThrottled, READ_INDEX_SQL, budgetLevel, budgetLimit, chargeReadBudget, readBudget, groupRowsBy } from "../worker/d1-reads.js";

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
  const env = fakeEnv(); const now = Date.now();
  assert.equal(shouldRunThrottled(env, "heal", 60000, now), true);
  assert.equal(shouldRunThrottled(env, "heal", 60000, now + 1000), false);
  assert.equal(shouldRunThrottled(env, "heal", 60000, now + 61000), true);
});

test("budget guard levels degrade nonessential limits before 5m cap", async () => {
  assert.equal(budgetLevel(0), "normal");
  assert.equal(budgetLevel(2200000), "conserve");
  assert.equal(budgetLevel(3000000), "critical");
  assert.equal(budgetLevel(3500000), "emergency");
  assert.equal(budgetLimit("emergency", 200, 100, 50, 20), 20);
  const env = fakeEnv();
  const state = await chargeReadBudget(env, 3500000);
  assert.equal(state.level, "emergency");
  assert.equal(state.budget, 3800000);
  assert.equal((await readBudget(env)).estimatedRows, 3500000);
});

test("migration carries every runtime index plus budget table", async () => {
  const sql = await readFile(new URL("../migrations/0054_d1_read_indexes.sql", import.meta.url), "utf8");
  assert.equal(READ_INDEX_SQL.length, 32);
  for (const stmt of READ_INDEX_SQL) assert.ok(sql.includes(stmt), stmt);
  assert.ok(sql.includes("d1_read_budget"));
});

test("polling is throttled: desk/dashboard 60s, payment 30s", async () => {
  const desk = await readFile(new URL("../src/desk.tsx", import.meta.url), "utf8");
  const app = await readFile(new URL("../src/executions.tsx", import.meta.url), "utf8");
  assert.ok(desk.includes("setInterval(tick, 60000)"));
  assert.ok(app.includes("setInterval(tick, 60000)"));
  assert.ok(app.includes("void load(true) }, 30000)"));
  assert.ok(!desk.includes("setInterval(tick, 15000)"));
});

test("groupRowsBy groups bulk child rows", () => {
  const grouped = groupRowsBy([{ order_id: "a" }, { order_id: "b" }, { order_id: "a" }], "order_id");
  assert.equal(grouped.get("a").length, 2);
});
