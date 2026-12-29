# Private document storage: Backblaze B2

Current audit, 29 Dec 2026: proof records stored metadata and optional external https links in D1. No file bytes were stored by Dropimus. That is not document storage.

Implemented adapter: `worker/storage.js`, Backblaze B2 S3-compatible SigV4 presigned PUT/GET, 10 minute expiry, exact object key, content type, content length and SHA-256 metadata signed on upload. Keys are `orders/<order-id>/evidence/...` or `orders/<order-id>/input/...`. Buyer downloads require buyer session and order ownership. Operator uploads require claimed order. Proof records store `storage_key`, provider, file name, MIME type, size and SHA-256. No public bucket or public URL is used.

## Victor setup, exact

1. In Backblaze B2 create a **private** bucket, suggested `dropimus-private-documents`. Never set Files in Bucket to Public.
2. Enable bucket encryption if available. Set lifecycle: hide/delete incomplete multipart uploads after 1 day; keep evidence versions according to retention decision, do not auto-delete paid evidence without a written retention policy.
3. Create an application key restricted to only this bucket, with read and write file capability only. Do not use the master key. If B2 offers name-prefix restriction, restrict to `orders/`.
4. In the correct Cloudflare Worker for Dropimus, add secrets, never chat or repo:
   - `B2_S3_ENDPOINT` = endpoint shown by B2, for example `https://s3.us-west-004.backblazeb2.com`
   - `B2_REGION` = region from that endpoint, for example `us-west-004`
   - `B2_BUCKET` = exact private bucket name
   - `B2_KEY_ID` = restricted application key ID
   - `B2_APPLICATION_KEY` = restricted application key secret
5. Redeploy, then test one evidence upload and buyer download. Confirm direct unsigned bucket URL refuses access.
6. Rotate the restricted key if it is ever pasted anywhere.

Until those five values exist in Cloudflare, upload endpoints return setup required and no file is accepted as stored.
