import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { siteHostOf, siteRouteDecision, partitionBySiteApproval, deskSiteApprovalContract } from "../worker/site-approval-registry.js";

const item = (over = {}) => ({ id: "i1", title: "Role", destination: "https://boards.example.com/apply/1", source_url: "https://boards.example.com/apply/1", access_scenario: "public_no_login", ...over });

test("host extraction normalises www and bare hosts", () => {
  assert.equal(siteHostOf("https://www.Example.com/apply"), "example.com");
  assert.equal(siteHostOf("boards.example.com/x"), "boards.example.com");
  assert.equal(siteHostOf("not a host"), null);
});

test("always_allow routes paid work, pending skips in parallel", () => {
  assert.equal(siteRouteDecision({ host: "boards.example.com", approval_status: "always_allow" }, item()).route, "proceed");
  for (const status of ["pending", "never", "unknown_needs_approval"]) {
    const d = siteRouteDecision({ host: "boards.example.com", approval_status: status }, item());
    assert.equal(d.route, "skip_parallel", status);
  }
});

test("approve_once only routes before expiry", () => {
  const now = new Date("2026-12-30T15:00:00Z");
  assert.equal(siteRouteDecision({ approval_status: "approve_once", expires_at: "2026-12-30T16:00:00Z" }, item(), now).route, "proceed");
  assert.equal(siteRouteDecision({ approval_status: "approve_once", expires_at: "2026-12-30T14:00:00Z" }, item(), now).route, "skip_parallel");
});

test("unknown site proceeds by default, flagged site registers pending and skips", () => {
  assert.equal(siteRouteDecision(null, item()).route, "proceed");
  const d = siteRouteDecision(null, item({ requires_runtime_approval: true }));
  assert.equal(d.route, "skip_parallel");
  assert.equal(d.registerPending, true);
});

test("partition never stalls order: blocked item parks, rest routable", () => {
  const items = [
    item({ id: "a", source_url: "https://pending.example.com/apply", destination: "https://pending.example.com/apply" }),
    item({ id: "b", source_url: "https://allowed.example.com/apply", destination: "https://allowed.example.com/apply" }),
    item({ id: "c", source_url: "https://fresh.example.com/apply", destination: "https://fresh.example.com/apply" }),
  ];
  const entries = [
    { host: "pending.example.com", approval_status: "pending" },
    { host: "allowed.example.com", approval_status: "always_allow" },
  ];
  const { routable, skipped } = partitionBySiteApproval(items, entries);
  assert.deepEqual(routable.map((i) => i.id), ["b", "c"]);
  assert.equal(skipped.length, 1);
  assert.equal(skipped[0].item_status, "awaiting_site_approval");
  assert.match(skipped[0].next_action, /never stalls|replacement route/i);
});

test("desk contract counts preapproved sites", () => {
  const contract = deskSiteApprovalContract([
    { host: "a.example.com", approval_status: "always_allow", seen_count: 3 },
    { host: "b.example.com", approval_status: "pending", seen_count: 1 },
  ]);
  assert.equal(contract.totals.preapproved, 1);
  assert.equal(contract.sites.find((s) => s.host === "a.example.com").preapproved, true);
  assert.equal(contract.sites.find((s) => s.host === "b.example.com").preapproved, false);
});

test("wiring: MCP tools, Desk panel, migration, doctrine rule", () => {
  const executions = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  const security = readFileSync(new URL("../worker/security.js", import.meta.url), "utf8");
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  const doctrine = readFileSync(new URL("../worker/doctrine.js", import.meta.url), "utf8");
  const migration = readFileSync(new URL("../migrations/0050_site_approval_registry.sql", import.meta.url), "utf8");
  for (const needle of ["list_site_approvals", "record_site_approval", "partitionBySiteApproval", "awaiting_site_approval"]) assert.ok(executions.includes(needle), needle);
  assert.ok(security.includes("list_site_approvals") && security.includes("record_site_approval"));
  assert.ok(desk.includes("Site approval registry") && desk.includes("/api/desk/site-approvals") && desk.includes("Always allow"));
  assert.ok(doctrine.includes("Site approval registry: runtime browser approval cards never stall"));
  assert.ok(migration.includes("site_approval_registry") && migration.includes("always_allow"));
});
