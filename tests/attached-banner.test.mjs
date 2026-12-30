import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
const needsInfo = readFileSync(new URL("../src/needs-info.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/v89.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");

test("attached banner dedupes duplicate CV filenames", () => {
  assert.match(needsInfo, /function attachedDocumentNames/);
  assert.match(needsInfo, /contentSha256/);
  assert.match(needsInfo, /name:\$\{name\.toLowerCase\(\)\}/);
  assert.doesNotMatch(ui, /inputDocuments\.map\(\(doc: any\) => doc\.fileName/);
  assert.match(ui, /Already attached\.<\/strong>/);
  assert.match(ui, /No re-upload needed/);
});

test("attached banner owns dark text on white, compact, imported last", () => {
  assert.match(css, /\.needs-info-attached\{[^}]*background:#FFFFFF!important;color:#090A0D!important/);
  assert.match(css, /\.needs-info-attached p\{[^}]*color:#090A0D!important/);
  assert.doesNotMatch(css, /border-left:(?:[3-9]|[0-9]{2,})px/, 'no colored side strips ever');
  assert.match(css, /\.needs-info-flow\{gap:10px!important\}/);
  assert.ok(main.indexOf("v89.css") > main.indexOf("v88.css"), "v89 must import after v88");
});
