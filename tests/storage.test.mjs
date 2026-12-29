import test from "node:test"; import assert from "node:assert/strict";
import { storageConfig, documentKey, validDocumentKey, presignB2 } from "../worker/storage.js";
test("B2 private storage presigns exact key and refuses unconfigured/public endpoint", async () => {
  assert.equal(storageConfig({}).configured, false);
  const env={B2_S3_ENDPOINT:"https://s3.us-west-004.backblazeb2.com",B2_REGION:"us-west-004",B2_BUCKET:"dropimus-private",B2_KEY_ID:"keyid",B2_APPLICATION_KEY:"secret"};
  const key=documentKey("drp_abcdef0123456789","evidence","Proof File.pdf");
  assert.match(key,/^orders\/drp_abcdef0123456789\/evidence\/.+-Proof-File\.pdf$/);
  assert.equal(validDocumentKey("drp_abcdef0123456789",key),true);
  assert.equal(validDocumentKey("drp_other000000000",key),false);
  const signed=await presignB2(env,{method:"PUT",key,contentType:"application/pdf",contentLength:123,sha256Hex:"a".repeat(64)});
  assert.equal(signed.ok,true); assert.match(signed.url,/X-Amz-Signature=[a-f0-9]{64}/); assert.equal(signed.headers["content-length"],"123");
  assert.equal((await presignB2({...env,B2_S3_ENDPOINT:"https://example.com"},{method:"GET",key})).ok,false);
});
