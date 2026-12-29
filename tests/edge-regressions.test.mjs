import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const executions = read("src/executions.tsx");
const desk = read("src/desk.tsx");
const app = read("src/App.tsx");
const v52 = read("src/v52.css");
const worker = read("worker/executions.js");

test("edge auth/session: expiry clears stale dashboard, per-button auth loading", () => {
  assert.match(executions, /response\.status === 401[\s\S]*Your session expired\. Log in again/);
  assert.match(executions, /setOrders\(\[\]\); setLoadError\(''\)/);
  assert.match(executions, /authAction === 'password' && <BusySkeleton/);
  assert.match(executions, /authAction === 'code-request' && <BusySkeleton/);
  assert.match(executions, /authAction === 'code-verify' && <BusySkeleton/);
});

test("edge checkout/renewal/redirects: idempotent, draft restored, host aware, clicked button only", () => {
  assert.match(executions, /drp_intake_/);
  assert.match(executions, /idempotencyKey/);
  assert.match(worker, /checkout_idempotency_hash/);
  assert.match(worker, /idempotentReplay: true/);
  assert.match(executions, /renewing === key && <BusySkeleton \/>/); assert.match(executions, /const key = `\$\{entry\.id\}:\$\{option\.scopeId\}`/);
  assert.doesNotMatch(executions, /renewing === entry\.id && <BusySkeleton/);
  assert.match(executions, /checkoutAction === 'pay' && <BusySkeleton \/>/);
  assert.match(executions, /checkoutAction === 'retry' && <BusySkeleton \/>/);
  assert.match(app, /#\/dashboard\/marketplace\/status/);
  assert.match(worker, /createCheckout\(env, child,[\s\S]*"app"\)/);
});

test("edge marketplace/proof: Buy more inside app, plain proof card, free return is paid state", () => {
  assert.match(executions, /id: 'marketplace', label: 'Buy more', icon: 'plus'/);
  assert.match(executions, /variant="app" accountEmail=\{account\.email\}/);
  assert.match(executions, /source: account \? 'app_marketplace' : 'public'/);
  assert.match(executions, /cmd-metrics/);
  assert.doesNotMatch(executions, /cmd-evidence-summary/);
  assert.match(executions, /\['Successful', 'Free'\]\.includes\(entry\.paymentStatus\)/);
  assert.match(executions, /No proof yet\./);
});

test("edge duplicate clicks: repeated Desk and dashboard actions keyed by instance", () => {
  for (const pattern of [
    /invoiceAction === `\$\{invoice\.id\}:issue`/,
    /invoiceAction === `\$\{invoice\.id\}:copy`/,
    /acting === `\$\{agent\.id\}:reconnect`/,
    /acting === `\$\{agent\.id\}:delete`/,
    /busyAction === 'generate'/,
    /busyAction === 'rotate'/,
    /busyAction === 'revoke'/,
    /queueAction === `\$\{entry\.id\}:approve`/,
    /queueAction === `\$\{entry\.id\}:start`/,
    /deciding === entry\.id \+ 'approve'/,
  ]) assert.match(desk + executions, pattern);
});

test("edge empty/long/mobile: wrapping, seven-item nav, thirty-day window grid", () => {
  assert.match(v52, /grid-template-columns:repeat\(7,1fr\)/);
  assert.match(v52, /overflow-wrap:anywhere/);
  assert.match(v52, /cmd-window-segs[\s\S]*auto-fit,minmax\(24px,1fr\)/);
  assert.match(executions, /No pursuit running/);
  assert.match(executions, /Complete brief to start\./);
});

test("edge catalog delete/dispatch/claim/capacity/input pack guards remain wired", () => {
  assert.match(desk, /Delete permanently/);
  assert.match(worker, /acknowledge_order_history/);
  assert.match(worker, /sweepWork/);
  assert.match(worker, /claimed: false/);
  assert.match(worker, /capacityFull: true/);
  assert.match(worker, /missingInputPack/);
  assert.match(executions, /account\/input-pack/);
});

test("edge deep links/back/refresh: app public paths leave app, setup/status preserve query", () => {
  assert.match(app, /\['\/terms', '\/privacy', '\/contact'\][\s\S]*path === '\/executions'[\s\S]*path === '\/executions'/); assert.match(app, /dropimus\.com\$\{path === '\/executions'[\s\S]*window\.location\.search/);
  assert.match(app, /#\/setup\$\{window\.location\.search\}/);
  assert.match(executions, /marketplaceRoute\.kind === 'start'/);
  assert.match(executions, /sessionStorage\.setItem\(draftKey/);
});

test("edge app bar/payment shell: five primary destinations, secondary account menu, aligned receipt bar", () => {
  const nav = executions.slice(executions.indexOf("const DASHBOARD_NAV"), executions.indexOf("function BuyerAppShell"));
  assert.equal((nav.match(/id: '/g) || []).length, 12); // 5 primary + 2 secondary + 5 mobile
  assert.match(nav, /DASHBOARD_SECONDARY_NAV/);
  assert.match(executions, /cmd-account-menu/);
  assert.match(executions, /Log in to dashboard/);
  assert.doesNotMatch(executions, /Dropimus<small>CHECKOUT/);
  const css = read("src/v53.css");
  assert.match(css, /cmd-bottom-nav\{grid-template-columns:repeat\(5,1fr\)/);
  assert.match(css, /payment-shell-bar\{min-height:76px/);
});

test("edge blocked input pack: exact missing action, aggregate reasons only", () => {
  assert.match(executions, /Payment verified/);
  assert.match(executions, /Complete brief to start\./);
  assert.match(executions, /cmd-missing-brief/);
  assert.match(worker, /blockedReasons: \{ inputPackIncomplete:/);
  assert.match(worker, /Waiting for brief/);
  assert.match(worker, /Brief incomplete/);
});
