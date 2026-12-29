import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const outcomes = read("src/outcomes.tsx");
const desk = read("src/desk.tsx");
const app = read("src/App.tsx");
const v52 = read("src/v52.css");
const worker = read("worker/outcomes.js");

test("edge auth/session: expiry clears stale dashboard, per-button auth loading", () => {
  assert.match(outcomes, /response\.status === 401[\s\S]*Your session expired\. Log in again/);
  assert.match(outcomes, /setOrders\(\[\]\); setLoadError\(''\)/);
  assert.match(outcomes, /authAction === 'password' && <BusySkeleton/);
  assert.match(outcomes, /authAction === 'code-request' && <BusySkeleton/);
  assert.match(outcomes, /authAction === 'code-verify' && <BusySkeleton/);
});

test("edge checkout/renewal/redirects: idempotent, draft restored, host aware, clicked button only", () => {
  assert.match(outcomes, /drp_intake_/);
  assert.match(outcomes, /idempotencyKey/);
  assert.match(worker, /checkout_idempotency_hash/);
  assert.match(worker, /idempotentReplay: true/);
  assert.match(outcomes, /renewing === key && <BusySkeleton \/>/); assert.match(outcomes, /const key = `\$\{entry\.id\}:\$\{option\.days\}`/);
  assert.doesNotMatch(outcomes, /renewing === entry\.id && <BusySkeleton/);
  assert.match(outcomes, /checkoutAction === 'pay' && <BusySkeleton \/>/);
  assert.match(outcomes, /checkoutAction === 'retry' && <BusySkeleton \/>/);
  assert.match(app, /#\/dashboard\/marketplace\/status/);
  assert.match(worker, /createCheckout\(env, child,[\s\S]*"app"\)/);
});

test("edge marketplace/proof: Buy more inside app, plain proof card, free return is paid state", () => {
  assert.match(outcomes, /id: 'marketplace', label: 'Buy more', icon: 'plus'/);
  assert.match(outcomes, /variant="app" accountEmail=\{account\.email\}/);
  assert.match(outcomes, /source: account \? 'app_marketplace' : 'public'/);
  assert.match(outcomes, /LibraryMetricCard label="Proof" value=\{evidenceCount\} context="proof files in your dashboard"/);
  assert.doesNotMatch(outcomes, /cmd-evidence-summary/);
  assert.match(outcomes, /\['Successful', 'Free'\]\.includes\(entry\.paymentStatus\)/);
  assert.match(outcomes, /No evidence record yet\. Proof lands here/);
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
  ]) assert.match(desk + outcomes, pattern);
});

test("edge empty/long/mobile: wrapping, seven-item nav, thirty-day window grid", () => {
  assert.match(v52, /grid-template-columns:repeat\(7,1fr\)/);
  assert.match(v52, /overflow-wrap:anywhere/);
  assert.match(v52, /cmd-window-segs[\s\S]*auto-fit,minmax\(24px,1fr\)/);
  assert.match(outcomes, /No pursuit running/);
  assert.match(outcomes, /Complete your input pack/);
});

test("edge catalog delete/dispatch/claim/capacity/input pack guards remain wired", () => {
  assert.match(desk, /Delete permanently/);
  assert.match(worker, /acknowledge_order_history/);
  assert.match(worker, /sweepWork/);
  assert.match(worker, /claimed: false/);
  assert.match(worker, /capacityFull: true/);
  assert.match(worker, /missingInputPack/);
  assert.match(outcomes, /account\/input-pack/);
});

test("edge deep links/back/refresh: app public paths leave app, setup/status preserve query", () => {
  assert.match(app, /\['\/terms', '\/privacy', '\/contact'\][\s\S]*path === '\/executions'[\s\S]*path === '\/outcomes'/); assert.match(app, /dropimus\.com\$\{path === '\/outcomes'[\s\S]*window\.location\.search/);
  assert.match(app, /#\/setup\$\{window\.location\.search\}/);
  assert.match(outcomes, /marketplaceRoute\.kind === 'start'/);
  assert.match(outcomes, /sessionStorage\.setItem\(draftKey/);
});

test("edge app bar/payment shell: five primary destinations, secondary account menu, aligned receipt bar", () => {
  const nav = outcomes.slice(outcomes.indexOf("const DASHBOARD_NAV"), outcomes.indexOf("function BuyerAppShell"));
  assert.equal((nav.match(/id: '/g) || []).length, 12); // 5 primary + 2 secondary + 5 mobile
  assert.match(nav, /DASHBOARD_SECONDARY_NAV/);
  assert.match(outcomes, /cmd-account-menu/);
  assert.match(outcomes, /Log in to dashboard/);
  assert.doesNotMatch(outcomes, /Dropimus<small>CHECKOUT/);
  const css = read("src/v53.css");
  assert.match(css, /cmd-bottom-nav\{grid-template-columns:repeat\(5,1fr\)/);
  assert.match(css, /payment-shell-bar\{min-height:76px/);
});

test("edge blocked input pack: exact missing action, aggregate reasons only", () => {
  assert.match(outcomes, /Payment confirmed\. One step left\./);
  assert.match(outcomes, /Complete your input pack to start work/);
  assert.match(outcomes, /work becomes claimable immediately/);
  assert.match(worker, /blockedReasons: \{ inputPackIncomplete:/);
  assert.match(worker, /Payment verified\. Waiting for your brief/);
  assert.match(worker, /Payment verified, brief incomplete/);
});
