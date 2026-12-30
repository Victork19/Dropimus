import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Victor, 30 Dec 2026: Evidence titles rendered word-per-line in a narrow
// column because the Open proof column squeezed the title on mobile.
// The card must stack in one column on mobile, title full width.
test("Evidence submitted card stacks on mobile, title never squeezed", () => {
  const css = readFileSync(new URL("../src/v100.css", import.meta.url), "utf8");
  const mobile = css.slice(css.indexOf("@media(max-width:720px)"));
  assert.match(mobile, /\.cmd-submitted-list li\{\s*grid-template-columns:minmax\(0,1fr\)/);
  assert.doesNotMatch(mobile, /\.cmd-submitted-proof\{grid-column:2/);
  assert.doesNotMatch(css, /grid-template-columns:minmax\(0,1fr\) auto;gap:14px 16px/);
  // Title wraps at word boundaries, never anywhere-breaks into a column.
  const h3 = css.match(/\.cmd-submitted-main h3\{([^}]*)\}/)[1];
  assert.match(h3, /overflow-wrap:break-word/);
  assert.doesNotMatch(h3, /overflow-wrap:anywhere/);
  // Submission ID: small mono, wraps inside its own row.
  const small = css.match(/\.cmd-submitted-proof small\{([^}]*)\}/)[1];
  assert.match(small, /Geist Mono/);
  assert.match(small, /overflow-wrap:anywhere/);
  assert.match(mobile, /\.cmd-submitted-proof small\{\s*flex:1;max-width:none;text-align:left/);
});
