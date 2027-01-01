import { ensureOnce } from "./d1-reads.js";
// Site approval registry (Victor, 30 Dec 2026).
//
// Runtime browser approval cards ("always allow for this site" /
// "approve just once") must never stall a paying buyer order while
// Victor is unavailable. Sites known to raise a runtime approval card
// are registered here with their approval status. Paid work routes
// only through preapproved (always_allow, or unexpired approve_once)
// sites. A site that is pending, never approved, or flagged as
// needing runtime approval without an always-allow grant is skipped
// in parallel: that one item parks as awaiting_site_approval, the
// rest of the batch and order keep moving, and a replacement route
// is prepared. Unknown sites with no approval flag proceed under the
// public no-login default; if a card appears, the agent records it
// here (record_site_approval), skips that item, and continues.

export const SITE_APPROVAL_STATUSES = ["always_allow", "approve_once", "pending", "never", "unknown_needs_approval"];

export function siteHostOf(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname.replace(/^www\./, "");
    return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) ? host : null;
  } catch { return null; }
}

export function itemSiteHost(item) {
  return siteHostOf(item?.site_host || item?.siteHost || item?.source_url || item?.sourceUrl || item?.destination || item?.url);
}

export function siteRouteDecision(entry, item, now = new Date()) {
  const host = itemSiteHost(item);
  const needsApproval = item?.requires_runtime_approval === true || item?.requiresRuntimeApproval === true;
  if (!entry) {
    if (needsApproval) return { route: "skip_parallel", host, status: "unknown_needs_approval", registerPending: Boolean(host),
      reason: "Site needs a runtime approval card and has no always-allow grant. Item parks, order continues, replacement route is prepared." };
    return { route: "proceed", host, status: "unregistered", registerPending: false,
      reason: "No runtime approval known for this site. Public no-login default applies." };
  }
  const status = String(entry.approval_status || entry.approvalStatus || "pending").toLowerCase();
  if (status === "always_allow") return { route: "proceed", host, status, registerPending: false,
    reason: "Site is preapproved: always allow granted. Route paid work here without a runtime card." };
  if (status === "approve_once") {
    const expires = Date.parse(entry.expires_at || entry.expiresAt || "");
    if (!Number.isNaN(expires) && expires > now.getTime()) return { route: "proceed", host, status, registerPending: false,
      reason: "Approve-once grant still valid. Route now, re-register before expiry." };
    return { route: "skip_parallel", host, status, registerPending: false,
      reason: "Approve-once grant expired. Item parks in parallel until always-allow is granted; order continues." };
  }
  return { route: "skip_parallel", host, status, registerPending: false,
    reason: `Site approval status is ${status}, not always_allow. Item parks in parallel, never stalls the order; replacement route is prepared.` };
}

// Split a batch into routable work and parallel-skipped items.
// Skipped items are annotated, never refused wholesale.
export function partitionBySiteApproval(items = [], entries = [], now = new Date()) {
  const byHost = new Map(entries.map((e) => [String(e.host || "").toLowerCase().replace(/^www\./, ""), e]));
  const routable = [], skipped = [];
  for (const item of items) {
    const host = itemSiteHost(item);
    const decision = siteRouteDecision(host ? byHost.get(host) || null : null, item, now);
    const annotated = { ...item, site_host: host, site_approval_status: decision.status,
      requires_runtime_approval: item?.requires_runtime_approval === true || decision.status !== "unregistered" && decision.status !== "always_allow" };
    if (decision.route === "proceed") routable.push(annotated);
    else skipped.push({ ...annotated, item_status: "awaiting_site_approval", status_after_approval: "awaiting_site_approval",
      agent_submit_allowed: false, outcome_reason: decision.reason,
      next_action: "Skipped in parallel so the order never stalls. Prepare a replacement route now; revisit only when Desk shows always_allow for this site.",
      site_approval_decision: decision });
  }
  return { routable, skipped, items: [...routable, ...skipped] };
}

export function deskSiteApprovalContract(entries = [], now = new Date()) {
  const counts = Object.fromEntries(SITE_APPROVAL_STATUSES.map((s) => [s, 0]));
  for (const e of entries) if (counts[e.approval_status] !== undefined) counts[e.approval_status] += 1;
  return {
    contract: "dropimus.site_approval_registry.desk.v1",
    generatedAt: now.toISOString(),
    rule: "Paid work routes only through always_allow (or unexpired approve_once) sites. Pending, never or unknown-needs-approval items park in parallel and never stall an order. Runtime approval cards are never routed to the buyer and never wait on Victor availability.",
    totals: { sites: entries.length, ...counts, preapproved: counts.always_allow },
    sites: entries.map((e) => ({
      host: e.host, approvalStatus: e.approval_status,
      preapproved: siteRouteDecision(e, { site_host: e.host }, now).route === "proceed",
      action: e.action || null, agentId: e.agent_id || null, orderId: e.order_id || null,
      note: e.note || null, firstSeenAt: e.first_seen_at || null, lastSeenAt: e.last_seen_at || null,
      grantedAt: e.granted_at || null, expiresAt: e.expires_at || null, seenCount: Number(e.seen_count || 0),
    })),
  };
}

export async function ensureSiteApprovalSchema(env) {
  if (!env?.DB) return false;
  await ensureOnce(env, "site-approval-registry", () => env.DB.prepare(`CREATE TABLE IF NOT EXISTS site_approval_registry (
    host TEXT PRIMARY KEY,
    approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('always_allow','approve_once','pending','never','unknown_needs_approval')),
    action TEXT, agent_id TEXT, order_id TEXT, note TEXT,
    first_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    granted_at TEXT, expires_at TEXT,
    seen_count INTEGER NOT NULL DEFAULT 1
  )`).run());
  return true;
}

export async function listSiteApprovals(env) {
  if (!env?.DB) return [];
  try {
    await ensureSiteApprovalSchema(env);
    const rows = await env.DB.prepare("SELECT * FROM site_approval_registry ORDER BY approval_status, host").all();
    return rows.results || [];
  } catch { return []; }
}

// Record a runtime approval observation. A weaker observation never
// downgrades an always_allow grant; only Desk can revoke it.
export async function recordSiteApproval(env, { host, status, action = null, agentId = null, orderId = null, note = null, expiresAt = null } = {}) {
  const cleanHost = siteHostOf(host);
  const cleanStatus = SITE_APPROVAL_STATUSES.includes(status) ? status : "pending";
  if (!cleanHost || !env?.DB) return { ok: false, error: "Valid site host required." };
  await ensureSiteApprovalSchema(env);
  const now = new Date().toISOString();
  const existing = await env.DB.prepare("SELECT * FROM site_approval_registry WHERE host = ?").bind(cleanHost).first().catch(() => null);
  const keepAlways = existing?.approval_status === "always_allow" && cleanStatus !== "never";
  const nextStatus = keepAlways ? "always_allow" : cleanStatus;
  await env.DB.prepare(`INSERT INTO site_approval_registry
      (host, approval_status, action, agent_id, order_id, note, first_seen_at, last_seen_at, granted_at, expires_at, seen_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      ON CONFLICT(host) DO UPDATE SET approval_status = excluded.approval_status,
        action = COALESCE(excluded.action, site_approval_registry.action),
        agent_id = COALESCE(excluded.agent_id, site_approval_registry.agent_id),
        order_id = COALESCE(excluded.order_id, site_approval_registry.order_id),
        note = COALESCE(excluded.note, site_approval_registry.note),
        last_seen_at = excluded.last_seen_at,
        granted_at = CASE WHEN excluded.approval_status = 'always_allow' THEN excluded.granted_at ELSE site_approval_registry.granted_at END,
        expires_at = COALESCE(excluded.expires_at, site_approval_registry.expires_at),
        seen_count = site_approval_registry.seen_count + 1`)
    .bind(cleanHost, nextStatus, action ? String(action).slice(0, 200) : null, agentId, orderId,
      note ? String(note).slice(0, 500) : null, now, now,
      nextStatus === "always_allow" ? now : null, expiresAt || null).run();
  const row = await env.DB.prepare("SELECT * FROM site_approval_registry WHERE host = ?").bind(cleanHost).first();
  return { ok: true, site: row, keptAlwaysAllow: keepAlways };
}

const jsonResponse = (data, status, cors) => Response.json(data, { status, headers: { "Cache-Control": "no-store", ...(cors || {}) } });

// Desk API: visibility plus grant/revoke. Granting always_allow here
// is the one place Victor preapproves a site for every future order.
export async function handleSiteApprovals(request, env, url, cors, isAdmin) {
  if (!isAdmin) return jsonResponse({ ok: false, error: "Unauthorized" }, 401, cors);
  if (request.method === "GET" && url.pathname === "/api/desk/site-approvals") {
    return jsonResponse({ ok: true, ...deskSiteApprovalContract(await listSiteApprovals(env)) }, 200, cors);
  }
  if (request.method === "POST" && url.pathname === "/api/desk/site-approvals") {
    let body = {};
    try {
      const text = await request.text();
      if (text.length > 16384) return jsonResponse({ ok: false, error: "Request body too large" }, 413, cors);
      body = JSON.parse(text || "{}");
    } catch { return jsonResponse({ ok: false, error: "JSON body required" }, 400, cors); }
    if (!SITE_APPROVAL_STATUSES.includes(body.status)) return jsonResponse({ ok: false, error: `status must be one of: ${SITE_APPROVAL_STATUSES.join(", ")}` }, 400, cors);
    const result = await recordSiteApproval(env, { host: body.host, status: body.status, action: body.action || "desk_grant",
      note: body.note || null, expiresAt: body.expiresAt || null });
    if (!result.ok) return jsonResponse(result, 400, cors);
    return jsonResponse({ ok: true, site: result.site, ...deskSiteApprovalContract(await listSiteApprovals(env)) }, 200, cors);
  }
  return jsonResponse({ ok: false, error: "Site approval route not found" }, 404, cors);
}
