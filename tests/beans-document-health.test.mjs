import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extractDocumentText } from "../worker/document-text.js";
import { validateStructuredNeedsInfo } from "../worker/needs-info-policy.js";

test("PDF text extraction returns CV text to claimed agent", async () => {
  const content = "BT (Ada Lovelace) Tj (Backend Engineer, Python and FastAPI) Tj ET";
  const pdf = `%PDF-1.4\n1 0 obj<</Length ${content.length}>>stream\n${content}\nendstream endobj\n%%EOF`;
  const out = await extractDocumentText(new TextEncoder().encode(pdf), "application/pdf", "CV.pdf");
  assert.equal(out.status, "extracted");
  assert.match(out.text, /Backend Engineer/);
});

test("two genuinely missing personal fields pass in one interruption, derivable still blocked", () => {
  const ctx = { hasDocuments: true, hasBrief: true };
  const ok = validateStructuredNeedsInfo([
    { category: "personal_detail", kind: "text", label: "Phone number", question: "What phone number should this application form use?", source_checked: true },
    { category: "personal_detail", kind: "text", label: "Country of residence", question: "What is your country of residence for this form?", source_checked: true },
  ], ctx);
  assert.equal(ok.ok, true, ok.errors.join(" "));
  const unchecked = validateStructuredNeedsInfo([
    { category: "personal_detail", kind: "text", label: "Phone number", question: "What phone number should this application form use?" },
  ], ctx);
  assert.equal(unchecked.ok, false);
  const derivable = validateStructuredNeedsInfo([
    { category: "personal_detail", kind: "text", label: "Years of experience", question: "How many years of experience do you have in total?", source_checked: true },
  ], ctx);
  assert.equal(derivable.ok, false);
});

test("document read and attach schemas exposed, penalty language gone from visible surfaces", () => {
  const worker = readFileSync(new URL("../worker/executions.js", import.meta.url), "utf8");
  const doctrine = readFileSync(new URL("../worker/doctrine.js", import.meta.url), "utf8");
  const desk = readFileSync(new URL("../src/desk.tsx", import.meta.url), "utf8");
  assert.match(worker, /request_input_document_download[\s\S]{0,1600}document_id/);
  assert.match(worker, /extractedText/);
  assert.match(worker, /attachments: \{ type: "array"[\s\S]{0,300}document_id/);
  assert.match(worker, /attachment: \{ document_id: d\.id/);
  assert.doesNotMatch(worker + doctrine + desk, /probation|suspension/i);
});
