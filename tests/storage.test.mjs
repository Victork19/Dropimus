import test from "node:test"; import assert from "node:assert/strict";
import { storageConfig, documentKey, validDocumentKey, presignR2 } from "../worker/storage.js";
test("R2 private storage presigns exact key and refuses unconfigured/public endpoint", async () => {
  assert.equal(storageConfig({}).configured, false);
  const env={R2_ACCOUNT_ID:"0123456789abcdef0123456789abcdef",R2_BUCKET:"dropimus-private",R2_ACCESS_KEY_ID:"keyid",R2_SECRET_ACCESS_KEY:"secret"};
  const key=documentKey("drp_abcdef0123456789","evidence","Proof File.pdf");
  assert.match(key,/^orders\/drp_abcdef0123456789\/evidence\/.+-Proof-File\.pdf$/);
  assert.equal(validDocumentKey("drp_abcdef0123456789",key),true);
  assert.equal(validDocumentKey("drp_other000000000",key),false);
  const signed=await presignR2(env,{method:"PUT",key,contentType:"application/pdf",contentLength:123,sha256Hex:"a".repeat(64)});
  assert.equal(signed.ok,true); assert.match(signed.url,/X-Amz-Signature=[a-f0-9]{64}/); assert.equal(signed.headers["content-type"],"application/pdf"); assert.equal(signed.headers["content-length"],undefined); assert.doesNotMatch(signed.url,/content-length/);
  assert.equal((await presignR2({...env,R2_ACCOUNT_ID:"not-an-account"},{method:"GET",key})).ok,false);
});

test("verifyStoredObject signs HEAD, not GET, so confirm accepts a real PUT", async () => {
  const { verifyStoredObject } = await import("../worker/storage.js");
  const env={R2_ACCOUNT_ID:"0123456789abcdef0123456789abcdef",R2_BUCKET:"dropimus-private",R2_ACCESS_KEY_ID:"keyid",R2_SECRET_ACCESS_KEY:"secret"};
  const head=await presignR2(env,{method:"HEAD",key:"orders/drp_12345678/input/a-CV.pdf"});
  assert.equal(head.ok,true);
  const get=await presignR2(env,{method:"GET",key:"orders/drp_12345678/input/a-CV.pdf"});
  assert.notEqual(head.url.split("X-Amz-Signature=")[1], get.url.split("X-Amz-Signature=")[1]);
  const originalFetch=globalThis.fetch; let seenMethod="";
  globalThis.fetch=async (url, init) => { seenMethod=init.method; return new Response(null,{status:200,headers:{"content-length":"123","content-type":"application/pdf","x-amz-meta-sha256":"a".repeat(64)}}); };
  try {
    const verified=await verifyStoredObject(env,{key:"orders/drp_12345678/input/a-CV.pdf",fileSizeBytes:123,mimeType:"application/pdf",contentSha256:"a".repeat(64)});
    assert.equal(verified.ok,true);
    assert.equal(seenMethod,"HEAD");
  } finally { globalThis.fetch=originalFetch; }
});
