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
  assert.match(worker + doctrine, /no agent is ever suspended from work/);
  assert.doesNotMatch(worker + doctrine + desk, /agent_order_cooldowns|cooldownUntil|cool you off/i);
});

import { reviewWithGroq } from "../worker/groq-scar-reviewer.js";
test("structured needs-info secret and paraphrase bypasses blocked", () => {
  const ctx = { hasDocuments: true, hasBrief: true };
  for (const field of [
    { category: "account_auth", kind: "text", label: "Login code", question: "Paste the one-time code sent to your phone here now." },
    { category: "account_auth", kind: "text", label: "Account password", question: "Enter your portal password here so we can continue." },
    { category: "legal_identity", kind: "text", label: "Favourite colour", question: "Tell us your favourite colour for the dashboard theme." },
    { category: "specific_document", kind: "text", label: "Experience length", question: "For how long have you worked professionally in software?" },
    { category: "specific_document", kind: "upload", label: "Career file", question: "Upload the file that lists your employers and education history." },
  ]) assert.equal(validateStructuredNeedsInfo([field], ctx).ok, false, field.label);
});
test("groq unknown action fails closed and fetch carries timeout signal", async () => {
  const unknown = await reviewWithGroq({}, { action: "needs-info", payload: {} });
  assert.equal(unknown.decision, "escalate");
  let signal = null;
  const r = await reviewWithGroq({ GROQ_API_KEY: " test-key " }, { action: "spend_or_generate", payload: {} },
    async (url, opts) => { signal = opts.signal; throw new Error("down"); });
  assert.ok(signal);
  assert.equal(r.decision, "escalate");
});
