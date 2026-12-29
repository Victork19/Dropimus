import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const ui=readFileSync(new URL("../src/executions.tsx",import.meta.url),"utf8");
test("completion stays selected and overview names every pursuit state",()=>{
 for(const text of ["drp_selected_pursuit","lastSavedPursuitId","is staying selected","Next, open","cmd-pursuit-states","<dt>Payment</dt>","<dt>Brief</dt>","<dt>Work</dt>","Switch pursuit","You are staying on this pursuit"]) assert.ok(ui.includes(text),text);
 assert.doesNotMatch(ui,/sort\(\(a, b\) => orderRank/);
});
