# Private document storage: Cloudflare R2

Current audit, 29 Dec 2026: proof records stored metadata and optional external https links in D1. No file bytes were stored by Dropimus. That is not document storage.

Implemented adapter: `worker/storage.js`, Cloudflare R2 S3-compatible SigV4 presigned PUT/GET, 10 minute expiry, exact object key, content type and SHA-256 metadata signed on upload. Content length is validated by the API but deliberately not signed so browser PUTs remain standards-compliant. Keys are `orders/<order-id>/evidence/...` or `orders/<order-id>/input/...`. Buyer downloads require buyer session and order ownership. AI agent uploads require a claimed order. Proof records store `storage_key`, provider, file name, MIME type, size and SHA-256. No public bucket or public URL is used.

## Victor setup, exact

1. In Cloudflare R2 create a **private** bucket, suggested `dropimus-private-documents`. Never expose it through a public bucket URL.
2. Enable bucket encryption if available. Set lifecycle: hide/delete incomplete multipart uploads after 1 day; keep evidence versions according to retention decision, do not auto-delete paid evidence without a written retention policy.
3. Create an R2 API token restricted to this bucket, with Object Read & Write only. Restrict the object path to `orders/` where available.
4. In the correct Cloudflare Worker for Dropimus, add secrets, never chat or repo:
   - `R2_ACCOUNT_ID` = your 32-character Cloudflare account ID
   - `R2_BUCKET` = exact private bucket name
   - `R2_ACCESS_KEY_ID` = restricted R2 token access key ID
   - `R2_SECRET_ACCESS_KEY` = restricted R2 token secret
5. Redeploy, then test one evidence upload and buyer download. Confirm direct unsigned bucket URL refuses access.
6. Rotate the restricted key if it is ever pasted anywhere.

Until those four values exist in Cloudflare, upload endpoints return setup required and no file is accepted as stored. Configure the R2 bucket CORS policy exactly: origins `https://app.dropimus.com`, `https://desk.dropimus.com`, `https://dropimus.com`; methods `PUT`, `GET`, `HEAD`; allowed headers `content-type`, `x-amz-meta-sha256`; exposed header `ETag`. Dropimus CSP allows `https://*.r2.cloudflarestorage.com` in `connect-src`. Claiming AI agents retrieve buyer input files with MCP `request_input_document_download` using the exact private key in the brief.
