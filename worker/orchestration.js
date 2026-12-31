import { enforceAgentHealthGates } from "./agent-health.js";
import { placeholders, groupRowsBy, shouldRunThrottled, isD1Emergency } from "./d1-reads.js";
// Orchestration layers 3-9 (Victor, 29 Dec 2026): item-level work
// ledger, ops watchdog alerts, inbox loop, buyer-confirmed profile
// facts. Migration 0029 creates the tables; ensureOrchestrationSchema
// mirrors it idempotently so a Worker deployed before the migration
// degrades instead of breaking, and never re-adds a column blindly.
let ready; let readyFor;
export async function ensureOrchestrationSchema(env) {
  if (!env?.DB) return false;
  if (isD1Emergency(env)) return true;
  if (ready && readyFor === env.DB) return ready;
  readyFor = env.DB;
  ready = (async () => {
    try {
      const [t, orderInfo, proofInfo, workInfo] = await Promise.all([
        env.DB.prepare("SELECT count(*) AS c FROM sqlite_master WHERE type='table' AND name IN ('work_items','ops_alerts','buyer_profile_facts','inbox_events')").first(),
        env.DB.prepare("PRAGMA table_info(outcome_orders)").all(),
        env.DB.prepare("PRAGMA table_info(outcome_proof)").all(),
        env.DB.prepare("PRAGMA table_info(work_items)").all(),
      ]);
      const cols = new Set((orderInfo.results || []).map((c) => c.name));
      const proofCols = new Set((proofInfo.results || []).map((c) => c.name));
      const workCols = new Set((workInfo.results || []).map((c) => c.name));
      if (Number(t?.c || 0) === 4 && cols.has("lease_expires_at") && cols.has("claim_epoch")
        && proofCols.has("proof_kind") && workCols.has("qualified_at")) return true;
    } catch { /* full ensure below */ }
    const addColumns = async (table, columns) => {
      const cols = await env.DB.prepare(`PRAGMA table_info(${table})`).all().catch(() => ({ results: [] }));
      const have = new Set((cols.results || []).map((c) => c.name));
      for (const [name, definition] of columns) {
        if (!have.has(name)) await env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`).run().catch(() => {});
      }
    };
    await addColumns("outcome_orders", [["lease_expires_at", "TEXT"], ["claim_epoch", "INTEGER NOT NULL DEFAULT 0"], ["last_progress_at", "TEXT"]]);
    await addColumns("outcome_batches", [["decided_by_account_id", "TEXT"], ["approved_items_hash", "TEXT"], ["approval_expires_at", "TEXT"], ["excluded_item_ids_json", "TEXT"]]);
    await addColumns("outcome_proof", [["verification_state", "TEXT"], ["submission_id", "TEXT"], ["item_ids_json", "TEXT"],
      ["proof_kind", "TEXT"], ["submission_source", "TEXT"], ["submission_ids_json", "TEXT"]]);
    await addColumns("work_items", [["qualified_at", "TEXT"], ["eligibility_checked_at", "TEXT"], ["monitoring_at", "TEXT"]]);
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS work_items (
      id TEXT PRIMARY KEY, order_id TEXT NOT NULL, batch_id TEXT, item_key TEXT,
      dedupe_key TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'researched',
      title TEXT NOT NULL, destination TEXT, recipient TEXT, source_url TEXT,
      deadline_at TEXT, eligibility_basis TEXT, risk_json TEXT, attachments_json TEXT,
      submission_id TEXT, proof_id TEXT, actor_agent_id TEXT, reason TEXT,
      researched_at TEXT, screened_at TEXT, qualified_at TEXT, eligibility_checked_at TEXT, monitoring_at TEXT, prepared_at TEXT, approved_at TEXT,
      submitted_at TEXT, replied_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(order_id, dedupe_key))`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS ops_alerts (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, entity_id TEXT NOT NULL, bucket TEXT NOT NULL,
      detail TEXT, notified_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(kind, entity_id, bucket))`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS buyer_profile_facts (
      id TEXT PRIMARY KEY, account_id TEXT, order_id TEXT NOT NULL, fact_key TEXT NOT NULL,
      fact_value TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'proposed',
      confidence TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, decided_at TEXT,
      UNIQUE(order_id, fact_key, fact_value))`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS inbox_events (
      id TEXT PRIMARY KEY, order_id TEXT NOT NULL, account_id TEXT, channel TEXT NOT NULL,
      sender TEXT, subject TEXT, body_excerpt TEXT, classification TEXT NOT NULL DEFAULT 'reply',
      status TEXT NOT NULL DEFAULT 'new', dedupe_key TEXT NOT NULL, received_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(order_id, dedupe_key))`).run();
    return true;
  })().catch((e) => { ready = undefined; readyFor = undefined; throw e; });
  return ready;
}

export const WORK_STAGES = ["researched", "screened", "qualified", "eligibility_checked", "monitoring", "prepared", "approved", "awaiting_terms_check", "awaiting_customer_auth", "awaiting_customer_action", "submitted", "evidence_recorded", "replied", "blocked", "replaced", "parked", "failed"];
// qualified, eligibility_checked and monitoring are distinct floor
// stages (value fix, 31 Dec 2026). Screened never implies qualified or
// eligibility-checked, and a monitoring check is its own dated event,
// never a screened item renamed. Each stamps only its own column.
const STAGE_RANK = { researched: 1, screened: 2, qualified: 2, eligibility_checked: 2, monitoring: 2, prepared: 3, approved: 4, awaiting_terms_check: 4, awaiting_customer_auth: 4, awaiting_customer_action: 4, evidence_recorded: 4, submitted: 6, replied: 8, blocked: 5, replaced: 5, parked: 0, failed: 0 };
export const FLOOR_STAGE_COLUMNS = { qualified: "qualified_at", eligibility_checked: "eligibility_checked_at", monitoring: "monitoring_at" };
export function dedupeKeyFor(item) {
  const base = String(item.destination || item.recipient || item.source_url || item.sourceUrl || "")
    .trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const title = String(item.title || "").trim().toLowerCase().replace(/\s+/g, " ");
  return `${base}::${title}`.slice(0, 300);
}

// Upsert one ledger item. Stage only moves forward unless parked or
// failed with a reason, so researched -> screened -> prepared ->
// approved -> submitted -> replied stays traceable per opportunity.
// Build (but do not run) the ledger write for one item, so proof
// recording can bind proof row, batch items, submission registry
// and ledger stamps in one atomic DB.batch. Reads only.
export async function workItemWriteStatement(env, { orderId, batchId = null, item, stage, actorAgentId = null, proofId = null, submissionId = null, reason = null }) {
  await ensureOrchestrationSchema(env);
  const now = new Date().toISOString();
  // A monitoring check is an event, not an item state: each check needs
  // its own check identity or repeat checks on one programme collapse
  // into one and the monitoring floor can never honestly be met.
  const checkId = String(item.check_id || item.checkId || item.id || "").trim();
  const dedupe = stage === "monitoring"
    ? `monitoring:${checkId || `${dedupeKeyFor(item)}:${now}`}`.slice(0, 300)
    : dedupeKeyFor(item);
  const existing = (item.id ? await env.DB.prepare("SELECT * FROM work_items WHERE order_id = ? AND item_key = ? ORDER BY updated_at DESC LIMIT 1")
    .bind(orderId, item.id).first().catch(() => null) : null)
    || await env.DB.prepare("SELECT * FROM work_items WHERE order_id = ? AND dedupe_key = ?")
    .bind(orderId, dedupe).first().catch(() => null);
  const stampColumn = { researched: "researched_at", screened: "screened_at", qualified: "qualified_at", eligibility_checked: "eligibility_checked_at", monitoring: "monitoring_at", prepared: "prepared_at", approved: "approved_at", submitted: "submitted_at", replied: "replied_at" }[stage];
  if (!existing) {
    const id = "wi_" + crypto.randomUUID().replaceAll("-", "").slice(0, 20);
    const statement = env.DB.prepare(`INSERT INTO work_items
      (id, order_id, batch_id, item_key, dedupe_key, stage, title, destination, recipient, source_url,
       deadline_at, eligibility_basis, risk_json, attachments_json, submission_id, proof_id, actor_agent_id, reason,
       researched_at, screened_at, qualified_at, eligibility_checked_at, monitoring_at, prepared_at, approved_at, submitted_at, replied_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
       CASE WHEN ? IN ('researched','screened','qualified','eligibility_checked','prepared','approved','submitted','replied') THEN ? END,
       CASE WHEN ? IN ('screened','prepared','approved','submitted','replied') THEN ? END,
       CASE WHEN ? = 'qualified' THEN ? END,
       CASE WHEN ? = 'eligibility_checked' THEN ? END,
       CASE WHEN ? = 'monitoring' THEN ? END,
       CASE WHEN ? IN ('prepared','approved','submitted','replied') THEN ? END,
       CASE WHEN ? IN ('approved','awaiting_customer_auth','awaiting_customer_action','submitted','evidence_recorded','replied') THEN ? END,
       CASE WHEN ? IN ('submitted','replied') THEN ? END,
       CASE WHEN ? = 'replied' THEN ? END, ?)`)
      .bind(id, orderId, batchId, item.id || null, dedupe, stage, String(item.title || "").slice(0, 300),
        item.destination || null, item.recipient || null, item.source_url || item.sourceUrl || null,
        item.deadline_at || item.deadlineAt || null, item.eligibility_basis || item.eligibilityBasis || null,
        item.risk ? JSON.stringify(item.risk) : null,
        item.attachments ? JSON.stringify(item.attachments) : null,
        submissionId || item.submission_id || null, proofId, actorAgentId, reason,
        stage, now, stage, now, stage, now, stage, now, stage, now, stage, now, stage, now, stage, now, stage, now, now);
    return { statement, id, dedupeKey: dedupe, stage, created: true };
  }
  const forward = (STAGE_RANK[stage] ?? 0) >= (STAGE_RANK[existing.stage] ?? 0) || ["parked", "failed", "blocked", "replaced"].includes(stage);
  const nextStage = forward ? stage : existing.stage;
  const statement = env.DB.prepare(`UPDATE work_items SET stage = ?, batch_id = COALESCE(?, batch_id),
      item_key = COALESCE(?, item_key), submission_id = COALESCE(?, submission_id),
      proof_id = COALESCE(?, proof_id), actor_agent_id = COALESCE(?, actor_agent_id),
      reason = COALESCE(?, reason),
      ${stampColumn ? `${stampColumn} = COALESCE(${stampColumn}, ?),` : ""} updated_at = ?
    WHERE id = ?`)
    .bind(nextStage, batchId, item.id || null, submissionId || item.submission_id || null, proofId,
      actorAgentId, reason, ...(stampColumn ? [now] : []), now, existing.id);
  return { statement, id: existing.id, dedupeKey: dedupe, stage: nextStage, created: false, duplicate: !forward };
}

export async function recordWorkItem(env, args) {
  const write = await workItemWriteStatement(env, args);
  await write.statement.run();
  const { statement, ...result } = write;
  return result;
}

function workLedgerFromRows(rawRows) {
  const items = (rawRows || []).map((r) => ({
    id: r.id, batchId: r.batch_id, itemKey: r.item_key, stage: r.stage, title: r.title,
    destination: r.destination, recipient: r.recipient, sourceUrl: r.source_url,
    deadlineAt: r.deadline_at, submissionId: r.submission_id, proofId: r.proof_id,
    reason: r.reason, researchedAt: r.researched_at, screenedAt: r.screened_at,
    qualifiedAt: r.qualified_at || null, eligibilityCheckedAt: r.eligibility_checked_at || null,
    monitoringAt: r.monitoring_at || null,
    preparedAt: r.prepared_at, approvedAt: r.approved_at, submittedAt: r.submitted_at,
    repliedAt: r.replied_at, updatedAt: r.updated_at,
  }));
  // Collapse historical duplicate rows (title variants of one item)
  // for buyer counts; raw rows stay in DB for audit.
  const canonical = (i) => i.itemKey || `${String(i.destination || i.sourceUrl || "").toLowerCase().replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}::${String(i.title || "").toLowerCase().split(/[—\-–]/)[0].replace(/[^a-z0-9]+/g, " ").trim()}`;
  const byKey = new Map();
  for (const item of items) { const k = canonical(item); const prev = byKey.get(k);
    if (!prev || String(item.updatedAt) >= String(prev.updatedAt)) byKey.set(k, item); }
  const dedupedItems = [...byKey.values()];
  const counts = Object.fromEntries(WORK_STAGES.map((stage) => [stage, 0]));
  for (const item of dedupedItems) if (counts[item.stage] !== undefined) counts[item.stage] += 1;
  // Cumulative funnel: an item at submitted was also researched,
  // screened, prepared and approved.
  const funnel = {
    researched: dedupedItems.filter((i) => i.researchedAt).length,
    screened: dedupedItems.filter((i) => i.screenedAt).length,
    // Distinct floor truth: qualified and eligibility-checked count
    // only their own stamps; monitoring counts dated check events.
    qualified: dedupedItems.filter((i) => i.qualifiedAt).length,
    eligibilityChecked: dedupedItems.filter((i) => i.eligibilityCheckedAt).length,
    monitoringBatches: items.filter((i) => i.monitoringAt).length,
    prepared: dedupedItems.filter((i) => i.preparedAt).length,
    approved: dedupedItems.filter((i) => i.approvedAt).length,
    submitted: dedupedItems.filter((i) => i.submittedAt).length,
    replied: dedupedItems.filter((i) => i.repliedAt).length,
  };
  return { items: dedupedItems, rawItemCount: items.length, duplicateRowsCollapsed: items.length - dedupedItems.length, counts, funnel };
}
export async function workLedgerFor(env, orderId) {
  await ensureOrchestrationSchema(env).catch(() => {});
  const rows = await env.DB.prepare("SELECT * FROM work_items WHERE order_id = ? ORDER BY created_at ASC, id ASC")
    .bind(orderId).all().catch(() => ({ results: [] }));
  return workLedgerFromRows(rows.results || []);
}
export async function workLedgersFor(env, orderIds) {
  const ids = [...new Set((orderIds || []).filter(Boolean))];
  const out = new Map(ids.map((id) => [id, workLedgerFromRows([])]));
  if (!env?.DB || !ids.length) return out;
  await ensureOrchestrationSchema(env).catch(() => {});
  for (let i = 0; i < ids.length; i += 90) {
    const chunk = ids.slice(i, i + 90);
    const rows = await env.DB.prepare(`SELECT * FROM work_items WHERE order_id IN (${placeholders(chunk)}) ORDER BY order_id, created_at ASC, id ASC`)
      .bind(...chunk).all().catch(() => ({ results: [] }));
    for (const [id, grouped] of groupRowsBy(rows.results || [], "order_id")) out.set(id, workLedgerFromRows(grouped));
  }
  return out;
}

// Watchdog: agent health hard gates enforce first, force-releasing
// acknowledgement and meaningful-work deadline misses and escalating
// those orders back to the eligible pool. Other checks detect and
// alert without mutating buyer work. Internal Desk ops only, no email.
export async function runWatchdog(env, now = new Date()) {
  if (!env?.DB) return [];
  await ensureOrchestrationSchema(env).catch(() => {});
  const enforced = await enforceAgentHealthGates(env, { now, source: "watchdog" }).catch(() => ({ released: [], alerts: [] }));
  const bucket = now.toISOString().slice(0, 10);
  const alerts = [];
  const raise = async (kind, entityId, detail) => {
    const inserted = await env.DB.prepare(`INSERT OR IGNORE INTO ops_alerts (id, kind, entity_id, bucket, detail)
      VALUES (?, ?, ?, ?, ?)`).bind(crypto.randomUUID(), kind, String(entityId), bucket, detail).run().catch(() => null);
    if (inserted?.meta?.changes) alerts.push({ kind, entityId: String(entityId), detail });
  };
  const paid = await env.DB.prepare(`SELECT id, slug, status, assigned_agent_id, lease_expires_at, last_progress_at, paid_at, window_days, created_at, updated_at FROM outcome_orders
    WHERE payment_status IN ('Successful','Free') AND input_pack_status = 'complete'
      AND status IN ('queued','agent_working','needs_info','awaiting_approval','approved','in_delivery')`).all().catch(() => ({ results: [] }));
  const agents = await env.DB.prepare("SELECT last_seen_at, revoked_at FROM mcp_agents ORDER BY last_seen_at DESC LIMIT 20").all().catch(() => ({ results: [] }));
  const connected = (agents.results || []).some((a) => !a.revoked_at && a.last_seen_at
    && now - Date.parse(String(a.last_seen_at).includes("T") ? a.last_seen_at : `${String(a.last_seen_at).replace(" ", "T")}Z`) <= 12 * 60000);
  for (const row of paid.results || []) {
    const updatedMs = Date.parse(String(row.updated_at || row.created_at || "").replace(" ", "T") + (String(row.updated_at || "").includes("T") ? "" : "Z"));
    const ageMin = Number.isFinite(updatedMs) ? (now - updatedMs) / 60000 : 0;
    if (!row.assigned_agent_id && ageMin > 12) await raise("eligible_work_unclaimed", row.id, `Paid brief-complete ${row.slug} unclaimed for ${Math.round(ageMin)} minutes.`);
    if (row.assigned_agent_id && row.lease_expires_at && Date.parse(row.lease_expires_at) < now.getTime()) await raise("lease_expired", row.id, `Claim lease expired on ${row.slug}; holder ${row.assigned_agent_id}.`);
    const progressMs = row.last_progress_at ? Date.parse(row.last_progress_at) : NaN;
    if (["approved", "in_delivery"].includes(row.status) && row.assigned_agent_id
      && row.lease_expires_at && Date.parse(row.lease_expires_at) < now.getTime()
      && (!Number.isFinite(progressMs) || now.getTime() - progressMs >= 20 * 60000))
      await raise("approved_delivery_stale", row.id, `Approved delivery stale on ${row.slug}; holder ${row.assigned_agent_id}; escalate takeover to another connected agent.`);
    if (row.status === "awaiting_approval" && ageMin > 24 * 60) await raise("approval_waiting_24h", row.id, `Exception batch awaiting buyer decision over 24 hours on ${row.slug}.`);
    if (["approved", "in_delivery"].includes(row.status) && ageMin > 24 * 60) await raise("approved_no_proof_24h", row.id, `Approved work with no proof update over 24 hours on ${row.slug}.`);
    if (row.paid_at) {
      const paidMs = Date.parse(String(row.paid_at).replace(" ", "T") + (String(row.paid_at).includes("T") ? "" : "Z"));
      const endsMs = paidMs + Number(row.window_days || 7) * 86400000;
      if (Number.isFinite(endsMs) && endsMs - now.getTime() < 24 * 3600000 && endsMs > now.getTime()) {
        await raise("window_ending_24h", row.id, `Operating window ends within 24 hours on ${row.slug}, status ${row.status}.`);
      }
    }
  }
  if ((paid.results || []).length && !connected) await raise("no_connected_agent", "fleet", "Paid brief-complete work exists and no AI agent has heartbeated in 12 minutes.");
  return [...enforced.alerts, ...alerts];
}
