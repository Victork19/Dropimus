// Private document storage via Cloudflare R2's S3-compatible API.
// Bucket must be private. Browsers/operators only receive short-lived
// presigned URLs for one exact object key. No public bucket, no listing.
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function sha256(text) { return hex(await crypto.subtle.digest("SHA-256", enc.encode(text))); }
async function hmac(key, text) {
  const cryptoKey = await crypto.subtle.importKey("raw", typeof key === "string" ? enc.encode(key) : key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", cryptoKey, enc.encode(text));
}
export function storageConfig(env) {
  const accountId = String(env.R2_ACCOUNT_ID || "").trim();
  const cfg = {
    endpoint: accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "",
    region: "auto",
    bucket: String(env.R2_BUCKET || "").trim(),
    keyId: String(env.R2_ACCESS_KEY_ID || "").trim(),
    applicationKey: String(env.R2_SECRET_ACCESS_KEY || "").trim(),
  };
  cfg.configured = Boolean(cfg.endpoint && cfg.bucket && cfg.keyId && cfg.applicationKey && /^[a-f0-9]{32}$/.test(accountId) && /^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(cfg.endpoint));
  return cfg;
}
export function safeDocumentName(name) {
  const clean = String(name || "document").normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
  return clean || "document";
}
export function documentKey(orderId, kind, fileName) {
  if (!/^(?:drp|vo)_[a-z0-9]{8,32}$/.test(orderId || "")) return null;
  if (!["evidence", "input"].includes(kind)) return null;
  return `orders/${orderId}/${kind}/${crypto.randomUUID()}-${safeDocumentName(fileName)}`;
}
export function validDocumentKey(orderId, key, kind = null) {
  if (typeof key !== "string" || key.includes("..") || key.length >= 500) return false;
  if (kind && !["evidence", "input"].includes(kind)) return false;
  const prefix = kind ? `orders/${orderId}/${kind}/` : `orders/${orderId}/`;
  return key.startsWith(prefix) && key.length > prefix.length;
}
export async function presignR2(env, { method, key, expiresSeconds = 600, contentType = "", contentLength = null, sha256Hex = "" }) {
  const cfg = storageConfig(env);
  if (!cfg.configured) return { ok: false, error: "Private document storage is not configured yet." };
  if (!["GET", "PUT", "HEAD"].includes(method) || !key || key.includes("..")) return { ok: false, error: "Invalid storage request." };
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const host = new URL(cfg.endpoint).host;
  const canonicalUri = `/${cfg.bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const headers = { host };
  if (method === "PUT") {
    if (contentType) headers["content-type"] = contentType;
    // Content length is validated by the API, never signed: browsers
    // forbid setting it, so signing it breaks standards-compliant PUTs.
    if (sha256Hex) headers["x-amz-meta-sha256"] = sha256Hex;
  }
  const signedHeaders = Object.keys(headers).sort().join(";");
  const canonicalHeaders = Object.keys(headers).sort().map((h) => `${h}:${headers[h]}\n`).join("");
  const params = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${cfg.keyId}/${date}/${cfg.region}/s3/aws4_request`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(Math.min(900, Math.max(60, expiresSeconds))),
    "X-Amz-SignedHeaders": signedHeaders,
  });
  const canonicalRequest = [method, canonicalUri, params.toString(), canonicalHeaders, signedHeaders, "UNSIGNED-PAYLOAD"].join("\n");
  const scope = `${date}/${cfg.region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, await sha256(canonicalRequest)].join("\n");
  let signingKey = await hmac(`AWS4${cfg.applicationKey}`, date);
  signingKey = await hmac(signingKey, cfg.region);
  signingKey = await hmac(signingKey, "s3");
  signingKey = await hmac(signingKey, "aws4_request");
  const signature = hex(await hmac(signingKey, stringToSign));
  return { ok: true, url: `${cfg.endpoint}${canonicalUri}?${params}&X-Amz-Signature=${signature}`, headers, expiresSeconds: Math.min(900, Math.max(60, expiresSeconds)) };
}

// Server-side existence and metadata check before a storage key can be
// presented as proof. A guessed or never-uploaded key is not evidence.
export async function verifyStoredObject(env, { key, fileSizeBytes = null, mimeType = null, contentSha256 = null }) {
  // Sign for HEAD itself: a GET-signed URL rejects a HEAD request with a
  // signature mismatch, which made every successful browser PUT fail the
  // confirm step as "did not reach private storage" (29 Dec 2026).
  const signed = await presignR2(env, { method: "HEAD", key, expiresSeconds: 60 });
  if (!signed.ok) return { ok: false, error: signed.error, setupRequired: true };
  let response;
  try {
    response = await fetch(signed.url, { method: "HEAD", signal: AbortSignal.timeout(8000) });
  } catch {
    return { ok: false, error: "Stored evidence could not be verified. Try again." };
  }
  if (!response.ok) return { ok: false, status: response.status, error: "Stored evidence file was not found. Upload the file first, then record proof." };
  const actualSize = Number(response.headers.get("content-length") || 0);
  if (!Number.isInteger(actualSize) || actualSize <= 0) return { ok: false, error: "Stored evidence file is empty." };
  if (fileSizeBytes !== null && Number(fileSizeBytes) !== actualSize) return { ok: false, error: "Stored evidence size does not match file_size_bytes." };
  const actualType = String(response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (mimeType && actualType && actualType !== String(mimeType).toLowerCase()) return { ok: false, error: "Stored evidence type does not match mime_type." };
  const actualSha = String(response.headers.get("x-amz-meta-sha256") || "").toLowerCase();
  if (contentSha256 && actualSha && actualSha !== String(contentSha256).toLowerCase()) return { ok: false, error: "Stored evidence SHA-256 does not match content_sha256." };
  return { ok: true, fileSizeBytes: actualSize, mimeType: actualType || mimeType, contentSha256: actualSha || contentSha256 };
}
