import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { attachedDocumentNames, dedupeApprovalOrders, dedupeLinkableDocuments, needsInfoStorageKey, parseNeedsInfo } from "../src/needs-info.js";

const ui = readFileSync(new URL("../src/executions.tsx", import.meta.url), "utf8");
const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/v94.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");

test("one structured template: CV asked in intro and numbered list is one field", () => {
  const note = "Please upload your current CV so applications use real history. Also confirm: 1) Upload your CV or paste profile links. 2) Your primary stack and years with it. 3) Your primary stack and years with it. 4) Countries you can work from remotely.";
  const { fields } = parseNeedsInfo(note, []);
  assert.deepEqual(fields.map((f) => f.label), ["CV and profile links", "Primary stack", "Countries you can work from"]);
  assert.equal(fields.filter((f) => f.kind === "upload").length, 1);
});

test("attached CV satisfies the upload field, deduped by content and name", () => {
  const docs = [
    { fileName: "Victor_Uko_CV.pdf", contentSha256: "abc", fileSizeBytes: 100 },
    { fileName: "Victor_Uko_CV.pdf", contentSha256: "abc", fileSizeBytes: 100 },
    { fileName: "victor_uko_cv.pdf", contentSha256: "def", fileSizeBytes: 100 },
  ];
  assert.deepEqual(attachedDocumentNames(docs), ["Victor_Uko_CV.pdf"]);
  const { fields } = parseNeedsInfo("Please upload your CV. Also confirm: 1) Your primary stack.", attachedDocumentNames(docs));
  assert.deepEqual(fields[0].satisfiedBy, ["Victor_Uko_CV.pdf"]);
  assert.match(fields[0].question, /No re-upload needed/);
});

test("linkable documents exclude already attached and duplicate copies", () => {
  const linkable = dedupeLinkableDocuments([
    { id: "1", fileName: "Victor_Uko_CV.pdf", contentSha256: "x" },
    { id: "2", fileName: "Transcript.pdf", contentSha256: "y" },
    { id: "3", fileName: "Transcript.pdf", contentSha256: "y" },
  ], ["Victor_Uko_CV.pdf"]);
  assert.deepEqual(linkable.map((d) => d.id), ["2"]);
});

test("one template per pursuit and drafts keyed to the exact ask", () => {
  const orders = [
    { id: "drp_1", status: "needs_info", updatedAt: "2026-12-29T10:00:00Z", operatorNote: "old ask" },
    { id: "drp_1", status: "needs_info", updatedAt: "2026-12-29T11:00:00Z", operatorNote: "fresh ask" },
    { id: "drp_2", status: "needs_info", updatedAt: "2026-12-29T10:00:00Z", operatorNote: "other" },
  ];
  const deduped = dedupeApprovalOrders(orders);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].operatorNote, "fresh ask");
  assert.notEqual(needsInfoStorageKey(orders[0]), needsInfoStorageKey(orders[1]));
  assert.match(ui, /dedupeApprovalOrders\(orders\)\.filter/);
  assert.match(ui, /Needed from you · \{entry\.offerName\}/);
});

test("custom upload: no native file text can render", () => {
  assert.match(ui, /className="needs-info-file-input" type="file" aria-label="Upload CV"/);
  assert.match(css, /input\[type="file"\]::file-selector-button/);
  assert.match(css, /color:transparent!important;font-size:0!important/);
  assert.match(css, /clip-path:inset\(50%\)!important/);
  assert.ok(main.indexOf("v94.css") > main.indexOf("v93.css"), "v94 must import after v93");
  assert.doesNotMatch(ui, /No file chosen/);
});

test("worker supersedes stale needs-info asks and dedupes documents", () => {
  assert.match(worker, /needs_info: \[[^\]]*"needs_info"\]/);
  assert.match(worker, /supersedingAsk/);
  assert.match(worker, /duplicate: true, superseded: false/);
  assert.match(worker, /Previous needs-info ask superseded/);
  assert.match(worker, /seen\.has\(identity\)/);
  assert.match(worker, /attachedIdentities\.has\(nameKey\)/);
  assert.match(worker, /Never ask again for a document already in entry\.inputDocuments/);
});
