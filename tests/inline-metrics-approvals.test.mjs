import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const ui=readFileSync(new URL("../src/executions.tsx",import.meta.url),"utf8");
const css=readFileSync(new URL("../src/v80.css",import.meta.url),"utf8");
test("stats and proof are inline records, approvals have no badge clutter",()=>{
 for(const text of ["cmd-metrics","cmd-doc-state-text","cmd-history-state","cmd-decision-count"]) assert.ok(ui.includes(text),text);
 assert.doesNotMatch(ui,/LibraryMetricCard|cmd-count-chip|cmd-doc-preview|cmd-state-tag/);
 for(const text of [".cmd-metrics>div+div",".cmd-evidence-doc{","border-bottom:1px solid",".cmd-approval-filters b","background:transparent!important","overflow-wrap:anywhere","grid-template-columns:1fr"]) assert.ok(css.includes(text),text);
});
