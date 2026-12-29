import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
test("agents check and work every 8 minutes system-wide, never 5", () => {
  const worker = read("../worker/executions.js");
  const doctrine = read("../worker/doctrine.js");
  const desk = read("../src/desk.tsx");
  const docs = read("../docs/executions-marketplace.md");
  const doctrineDoc = read("../doctrine/operator-doctrine-v1.md");
  for (const src of [worker, doctrine, desk, docs, doctrineDoc]) {
    assert.doesNotMatch(src, /every 5 minutes|connected within 5 minutes|seen in last 5 minutes|idle to 30/);
    assert.match(src, /every 8 minutes|AGENT_CHECK_INTERVAL_MINUTES = 8/);
  }
  assert.match(worker, /Schedule this as a recurring task every 8 minutes/);
  assert.match(worker, /expectedCheckIntervalMinutes: 8/);
  assert.match(worker, /CONNECTED_WINDOW_MS = 12/);
  assert.match(doctrine, /agentCheckIntervalMinutes: AGENT_CHECK_INTERVAL_MINUTES/);
});
