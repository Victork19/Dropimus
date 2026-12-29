import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const ui=readFileSync(new URL("../src/executions.tsx",import.meta.url),"utf8");
const css=readFileSync(new URL("../src/v81.css",import.meta.url),"utf8");
test("toast auto-dismisses, pauses, closes, button owns loading",()=>{
 for(const text of ["toastPaused","onMouseEnter","onFocus","8000 : 5000","Dismiss notification","CircleHelp","Saving your brief..."]) assert.ok(ui.includes(text),text);
 assert.doesNotMatch(ui,/packNotice.*loading|cmd-save-card|cmd-save-mark/);
 assert.match(css,/border-radius:50%/); assert.match(css,/bottom:92px/);
});
