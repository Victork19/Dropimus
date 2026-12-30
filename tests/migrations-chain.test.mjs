// Scar gate, 29 Dec 2026: production deploy died at migration 0008
// with "duplicate column name: client_info" because the squashed
// 0001 baseline already contains the 0008 presence columns, and the
// deploy command chains migrations && wrangler deploy, so the Worker
// never shipped. Local tests passed because the local folder held a
// different, pre-baseline chain that was never what deployed.
// This test applies the exact migrations/ folder, in filename order,
// to a fresh database: the same sequence Cloudflare runs.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const MIGRATIONS = readdirSync(new URL("../migrations/", import.meta.url))
  .filter((name) => name.endsWith(".sql"))
  .sort();

test("migration chain applies cleanly to a fresh database", () => {
  assert.equal(MIGRATIONS[0], "0001_dropimus_baseline.sql");
  const db = new DatabaseSync(":memory:");
  for (const name of MIGRATIONS) {
    db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
  }
  const columns = (table) =>
    db.prepare(`PRAGMA table_info(${table})`).all().map((row) => row.name);
  // The exact columns that duplicated, each exactly once.
  for (const col of ["client_info", "last_method", "current_order_id", "calls"]) {
    assert.equal(columns("mcp_agents").filter((c) => c === col).length, 1, col);
  }
  assert.equal(columns("invoices").filter((c) => c === "client_id").length, 1);
  // Latest migration landed too, so the chain runs end to end.
  assert.ok(columns("outcome_orders").includes("acquired_by_operator_id"));
  assert.ok(columns("buyer_accounts").includes("attribution_ref"));
  // 31 Dec 2026 scar: product_id duplicated (SQLite 7500) when the
  // runtime PRAGMA-guarded ensure added it before migration 0056 ran.
  assert.equal(columns("scholarship_orders").filter((c) => c === "product_id").length, 1);
  assert.equal(columns("scholarship_orders").filter((c) => c === "base_order_id").length, 1);
  assert.equal(columns("scholarship_entitlements").filter((c) => c === "product_id").length, 1);
});

test("0056 is safe when runtime ensure already added product_id", () => {
  const db = new DatabaseSync(":memory:");
  // Production shape before 0056: tables exist and the Worker's
  // PRAGMA table_info-guarded ensure has already added the columns.
  db.exec(`
    CREATE TABLE scholarship_orders (
      id TEXT PRIMARY KEY, status TEXT, reservation_expires_at TEXT,
      account_id TEXT, created_at TEXT,
      product_id TEXT NOT NULL DEFAULT 'bundle', base_order_id TEXT
    );
    CREATE TABLE scholarship_entitlements (
      id TEXT PRIMARY KEY, product_id TEXT NOT NULL DEFAULT 'bundle'
    );
  `);
  const sql = readFileSync(
    new URL("../migrations/0056_scholarship_database_standalone.sql", import.meta.url),
    "utf8",
  );
  db.exec(sql);
  db.exec(sql); // indexes are IF NOT EXISTS, so a rerun is also safe
});
