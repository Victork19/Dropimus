// Agent health hard gates (Victor, 29 Dec 2026): a claimed execution can
// never freeze behind an agent that only reconnects, heartbeats or
// re-claims. Doctrine plus confidentiality NDA acknowledgement is due in
// one 8-minute agent cycle. Meaningful tool work is due inside 20
// minutes on approved delivery and 45 minutes on general actionable
// work. Misses force release, escalate the order back to the pool,
// cool the same agent off that order, record a strike and raise a Desk
// ops alert. Three strikes in 7 days place the agent on probation for
// 24 hours; five in 30 days for 7 days. Probation never blocks claiming
// or customer work: it lowers assignment priority and needs Desk review.
// Buyer-waiting states are exempt
// from the meaningful-work deadline. Heartbeat, notifications, claim
// and queue reads never reset either deadline.
import { DOCTRINE_VERSION, DOCTRINE_HASH, CONFIDENTIALITY_NDA_VERSION } from "./doctrine-identity.js";

export const AGENT_HEALTH_POLICY = {
  ackDeadlineMinutes: 8,
  preexistingAckGraceMinutes: 16,
  approvedMeaningfulDeadlineMinutes: 20,
  generalMeaningfulDeadlineMinutes: 45,
  focusSliceExtensionMinutes: 25,
  cooldownMinutes: 30,
  busyCooldownMinutes: 8,
  strikesForProbation7d: 3,
  probation7dHours: 24,
  strikesForProbation30d: 5,
  probation30dDays: 7,
  probationPriorityPenalty: 1000,
  suspensionBlocksWork: false,
  points: { ack_deadline_missed: -15, meaningful_work_deadline_missed: -20, stale_claim_takeover: -25 },
};
const ACTIONABLE = new Set(["queued", "agent_working", "approved", "in_delivery", "rejected_by_user"]);
const BUYER_WAITING = new Set(["awaiting_approval", "needs_info", "proof_ready"]);
const STRIKE_KINDS = ["ack_deadline_missed", "meaningful_work_deadline_missed", "stale_claim_takeover"];
const parseMs = (value) => {
  if (!value) return null;
  const text = String(value);
  const parsed = Date.parse(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text) ? `${text.replace(" ", "T")}Z` : text);
  return Number.isFinite(parsed) ? parsed : null;
};
const iso = (ms) => new Date(ms).toISOString();

let ready; let readyFor;
export async function ensureAgentHealthSchema(env) {
  if (!env?.DB) return false;
  if (ready && readyFor === env.DB) return ready;
  readyFor = env.DB;
  ready = (async () => {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_health_policy (
      id INTEGER PRIMARY KEY CHECK (id = 1), started_at TEXT NOT NULL)`).run();
    await env.DB.prepare("INSERT OR IGNORE INTO agent_health_policy (id, started_at) VALUES (1, ?)")
      .bind(new Date().toISOString()).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_health_events (
      id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, order_id TEXT, claim_id TEXT,
      kind TEXT NOT NULL, points INTEGER NOT NULL DEFAULT 0, detail TEXT,
      dedupe_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL)`).run();
    await env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_agent_health_events_agent_time
      ON agent_health_events(agent_id, created_at DESC)`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_health_state (
      agent_id TEXT PRIMARY KEY, suspended_until TEXT, suspension_reason TEXT,
      last_strike_at TEXT, updated_at TEXT NOT NULL)`).run();
    const healthCols = new Set(((await env.DB.prepare("PRAGMA table_info(agent_health_state)").all().catch(() => ({ results: [] }))).results || []).map((c) => c.name));
    for (const column of ["probation_until", "probation_reason", "probation_reviewed_at"]) {
      if (healthCols.size && !healthCols.has(column))
        await env.DB.prepare(`ALTER TABLE agent_health_state ADD COLUMN ${column} TEXT`).run().catch(() => {});
    }
    // Victor, 30 Dec 2026: suspension must never remove customer-work
    // capacity. Convert every legacy suspension into probation on first
    // touch after deploy, clearing the block while keeping Desk review.
    await env.DB.prepare(`UPDATE agent_health_state
      SET probation_until = COALESCE(probation_until, suspended_until),
          probation_reason = COALESCE(probation_reason, suspension_reason),
          suspended_until = NULL, suspension_reason = NULL
      WHERE suspended_until IS NOT NULL`).run().catch(() => {});
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_order_cooldowns (
      agent_id TEXT NOT NULL, order_id TEXT NOT NULL, until_at TEXT NOT NULL,
      reason TEXT, created_at TEXT NOT NULL, PRIMARY KEY (agent_id, order_id))`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS ops_alerts (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, entity_id TEXT NOT NULL, bucket TEXT NOT NULL,
      detail TEXT, notified_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(kind, entity_id, bucket))`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS agent_work_events (
      id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, order_id TEXT NOT NULL,
      action TEXT NOT NULL, signal_type TEXT NOT NULL,
      credited_minutes REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`).run().catch(() => {});
    const agentCols = new Set(((await env.DB.prepare("PRAGMA table_info(mcp_agents)").all().catch(() => ({ results: [] }))).results || []).map((c) => c.name));
    for (const column of ["last_work_action", "last_work_order_id", "last_work_at"]) {
      if (agentCols.size && !agentCols.has(column))
        await env.DB.prepare(`ALTER TABLE mcp_agents ADD COLUMN ${column} TEXT`).run().catch(() => {});
    }
    return true;
  })().catch((error) => { ready = undefined; readyFor = undefined; throw error; });
  return ready;
}

async function policyStartedMs(env) {
  await ensureAgentHealthSchema(env);
  const row = await env.DB.prepare("SELECT started_at FROM agent_health_policy WHERE id = 1").first().catch(() => null);
  return parseMs(row?.started_at) || Date.now();
}

function statusPriority(status) {
  return { approved: 0, in_delivery: 1, rejected_by_user: 2, agent_working: 3, queued: 4 }[status] ?? 9;
}

async function claimedRows(env, orderIds = null) {
  await ensureAgentHealthSchema(env);
  const ids = orderIds ? [...new Set(orderIds.filter(Boolean))].slice(0, 200) : null;
  if (ids && !ids.length) return [];
  const idClause = ids ? ` AND o.id IN (${ids.map(() => "?").join(", ")})` : "";
  const rows = await env.DB.prepare(`SELECT o.id, o.slug, o.status, o.payment_status,
      o.assigned_agent_id, o.assigned_agent_name, o.claimed_at, o.lease_expires_at, o.last_progress_at,
      c.id AS claim_id, c.state AS claim_state, c.loaded_at AS claim_loaded_at,
      c.acknowledged_at, c.confidentiality_ack_at, c.confidentiality_nda_version,
      c.doctrine_version, c.doctrine_hash,
      b.status AS batch_status, b.decided_at AS batch_decided_at, b.prepared_at AS batch_prepared_at,
      (SELECT MAX(w.created_at) FROM agent_work_events w
        WHERE w.agent_id = o.assigned_agent_id AND w.order_id = o.id
          AND w.signal_type = 'meaningful_tool') AS last_meaningful_at,
      (SELECT MAX(w.created_at) FROM agent_work_events w
        WHERE w.agent_id = o.assigned_agent_id AND w.order_id != o.id
          AND w.signal_type = 'meaningful_tool') AS last_other_meaningful_at,
      m.last_work_order_id, m.last_work_at, m.revoked_at AS agent_revoked_at,
      s.probation_until, s.probation_reason
    FROM outcome_orders o
    LEFT JOIN doctrine_claims c ON c.id = (
      SELECT dc.id FROM doctrine_claims dc
      WHERE dc.order_id = o.id AND dc.agent_id = o.assigned_agent_id
        AND dc.state IN ('loaded', 'acknowledged')
      ORDER BY dc.loaded_at DESC LIMIT 1)
    LEFT JOIN outcome_batches b ON b.id = (
      SELECT ob.id FROM outcome_batches ob WHERE ob.order_id = o.id
      ORDER BY ob.seq DESC, ob.prepared_at DESC LIMIT 1)
    LEFT JOIN mcp_agents m ON m.id = o.assigned_agent_id
    LEFT JOIN agent_health_state s ON s.agent_id = o.assigned_agent_id
    WHERE o.assigned_agent_id IS NOT NULL AND o.assigned_agent_id != ''
      AND o.payment_status IN ('Successful', 'Free')${idClause}
    ORDER BY o.assigned_agent_id ASC, o.claimed_at ASC, o.id ASC`)
    .bind(...(ids || [])).all().catch(() => ({ results: [] }));
  return rows.results || [];
}

function evaluateRow(row, nowMs, policyStartMs, focusRank = 0) {
  const ackCurrent = row.claim_state === "acknowledged"
    && row.doctrine_version === DOCTRINE_VERSION
    && row.doctrine_hash === DOCTRINE_HASH
    && Boolean(row.confidentiality_ack_at)
    && row.confidentiality_nda_version === CONFIDENTIALITY_NDA_VERSION;
  const claimedMs = parseMs(row.claimed_at);
  const loadedMs = parseMs(row.claim_loaded_at);
  const ackBaselineRaw = loadedMs || claimedMs || policyStartMs;
  const preexisting = ackBaselineRaw < policyStartMs;
  const ackBaseline = Math.max(ackBaselineRaw, policyStartMs);
  const ackMinutes = preexisting ? AGENT_HEALTH_POLICY.preexistingAckGraceMinutes : AGENT_HEALTH_POLICY.ackDeadlineMinutes;
  const ackDeadlineMs = ackCurrent ? null : ackBaseline + ackMinutes * 60000;

  const ackMs = parseMs(row.acknowledged_at);
  const decidedMs = ["approved", "in_delivery", "rejected_by_user"].includes(row.status)
    ? parseMs(row.batch_decided_at || row.batch_prepared_at) : null;
  const meaningfulEventMs = parseMs(row.last_meaningful_at);
  const agentWorkMs = row.last_work_order_id === row.id ? parseMs(row.last_work_at) : null;
  const lastMeaningfulMs = Math.max(meaningfulEventMs || 0, agentWorkMs || 0) || null;
  const meaningfulBaseline = Math.max(ackMs || 0, decidedMs || 0, lastMeaningfulMs || 0, policyStartMs, claimedMs || 0);
  const urgent = ["approved", "in_delivery"].includes(row.status);
  const baseMinutes = urgent
    ? AGENT_HEALTH_POLICY.approvedMeaningfulDeadlineMinutes
    : AGENT_HEALTH_POLICY.generalMeaningfulDeadlineMinutes;
  const extension = urgent ? 0 : focusRank * AGENT_HEALTH_POLICY.focusSliceExtensionMinutes;
  const meaningfulDeadlineMs = ACTIONABLE.has(row.status) && ackCurrent
    ? meaningfulBaseline + (baseMinutes + extension) * 60000 : null;
  const probationUntilMs = parseMs(row.probation_until);
  const probation = Boolean(probationUntilMs && probationUntilMs > nowMs);

  let violation = null;
  if (!ackCurrent && ackDeadlineMs !== null && nowMs >= ackDeadlineMs
    && (ACTIONABLE.has(row.status) || BUYER_WAITING.has(row.status)))
    violation = { kind: "ack_deadline_missed", deadlineMs: ackDeadlineMs, strike: true };
  else if (meaningfulDeadlineMs !== null && nowMs >= meaningfulDeadlineMs) {
    const otherMs = parseMs(row.last_other_meaningful_at);
    const busyElsewhere = Boolean(otherMs && otherMs > meaningfulBaseline);
    violation = busyElsewhere
      ? { kind: "capacity_release", deadlineMs: meaningfulDeadlineMs, strike: false }
      : { kind: "meaningful_work_deadline_missed", deadlineMs: meaningfulDeadlineMs, strike: true };
  }
  return {
    orderId: row.id, slug: row.slug, status: row.status, agentId: row.assigned_agent_id,
    agentName: row.assigned_agent_name || row.assigned_agent_id, claimId: row.claim_id || null,
    claimedAt: row.claimed_at || null, ackCurrent,
    ackDeadlineAt: ackDeadlineMs ? iso(ackDeadlineMs) : null,
    meaningfulDeadlineAt: meaningfulDeadlineMs ? iso(meaningfulDeadlineMs) : null,
    lastMeaningfulAt: lastMeaningfulMs ? iso(lastMeaningfulMs) : null,
    buyerWaitingExempt: BUYER_WAITING.has(row.status),
    probation, probationUntil: probation ? row.probation_until : null,
    probationReason: probation ? row.probation_reason : null,
    suspended: false, suspendedUntil: null,
    violation: violation ? { ...violation, deadlineAt: iso(violation.deadlineMs) } : null,
    row,
  };
}

export async function evaluateAgentHealthGates(env, { now = new Date(), orderIds = null } = {}) {
  if (!env?.DB) return [];
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const policyStartMs = await policyStartedMs(env);
  const rows = await claimedRows(env, orderIds);
  const byAgent = new Map();
  for (const row of rows) {
    if (!byAgent.has(row.assigned_agent_id)) byAgent.set(row.assigned_agent_id, []);
    byAgent.get(row.assigned_agent_id).push(row);
  }
  const ranks = new Map();
  for (const agentRows of byAgent.values()) {
    [...agentRows].filter((row) => ACTIONABLE.has(row.status))
      .sort((a, b) => statusPriority(a.status) - statusPriority(b.status)
        || String(a.claimed_at || "").localeCompare(String(b.claimed_at || "")) || a.id.localeCompare(b.id))
      .forEach((row, index) => ranks.set(row.id, index));
  }
  return rows.map((row) => evaluateRow(row, nowMs, policyStartMs, ranks.get(row.id) || 0));
}

export async function healthGateForOrder(env, orderId, now = new Date()) {
  const [gate] = await evaluateAgentHealthGates(env, { now, orderIds: [orderId] }).catch(() => []);
  if (!gate) return null;
  const { row, ...safe } = gate;
  return safe;
}

export async function healthGatesForOrders(env, orderIds, now = new Date()) {
  const gates = await evaluateAgentHealthGates(env, { now, orderIds }).catch(() => []);
  return new Map(gates.map((gate) => {
    const { row, ...safe } = gate;
    return [gate.orderId, safe];
  }));
}

async function raiseOpsAlert(env, kind, entityId, detail, bucket) {
  await env.DB.prepare(`INSERT OR IGNORE INTO ops_alerts (id, kind, entity_id, bucket, detail)
    VALUES (?, ?, ?, ?, ?)`).bind(crypto.randomUUID(), kind, String(entityId), String(bucket), detail).run().catch(() => {});
}

async function recordHealthEvent(env, event) {
  const id = "ahe_" + crypto.randomUUID().replaceAll("-", "").slice(0, 24);
  const inserted = await env.DB.prepare(`INSERT OR IGNORE INTO agent_health_events
    (id, agent_id, order_id, claim_id, kind, points, detail, dedupe_key, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id, event.agentId, event.orderId || null, event.claimId || null, event.kind,
      Number(event.points || 0), String(event.detail || "").slice(0, 1000),
      event.dedupeKey, event.createdAt || new Date().toISOString()).run().catch(() => null);
  return Boolean(inserted?.meta?.changes);
}

export async function agentHealthSummary(env, agentIds = null, now = new Date()) {
  if (!env?.DB) return new Map();
  await ensureAgentHealthSchema(env);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const ids = agentIds ? [...new Set(agentIds.filter(Boolean))].slice(0, 200) : null;
  const clause = ids?.length ? ` WHERE agent_id IN (${ids.map(() => "?").join(", ")})` : "";
  const events = await env.DB.prepare(`SELECT agent_id, kind, points, order_id, detail, created_at
    FROM agent_health_events${clause} ORDER BY created_at DESC LIMIT 1000`)
    .bind(...(ids || [])).all().catch(() => ({ results: [] }));
  const states = await env.DB.prepare(`SELECT * FROM agent_health_state${clause}`)
    .bind(...(ids || [])).all().catch(() => ({ results: [] }));
  const batchClause = ids?.length ? ` WHERE agent_id IN (${ids.map(() => "?").join(", ")})` : "";
  const batches = await env.DB.prepare(`SELECT agent_id,
      SUM(CASE WHEN status IN ('approved','in_delivery','proof_ready') THEN 1 ELSE 0 END) AS good
    FROM outcome_batches${batchClause} GROUP BY agent_id`)
    .bind(...(ids || [])).all().catch(() => ({ results: [] }));
  const goodByAgent = new Map((batches.results || []).map((row) => [row.agent_id, Number(row.good || 0)]));
  const stateByAgent = new Map((states.results || []).map((row) => [row.agent_id, row]));
  const byAgent = new Map();
  const ensure = (agentId) => {
    if (!byAgent.has(agentId)) {
      const state = stateByAgent.get(agentId);
      byAgent.set(agentId, {
        agentId, score: 100, strikes7d: 0, strikes30d: 0, ackMisses: 0,
        meaningfulMisses: 0, staleTakeovers: 0, lastStrikeAt: state?.last_strike_at || null,
        probationUntil: state?.probation_until && parseMs(state.probation_until) > nowMs ? state.probation_until : null,
        probationReason: state?.probation_until && parseMs(state.probation_until) > nowMs ? state.probation_reason : null,
        probationReviewedAt: state?.probation_reviewed_at || null,
        suspendedUntil: null, suspensionReason: null,
        recentEvents: [],
      });
    }
    return byAgent.get(agentId);
  };
  for (const agentId of ids || []) ensure(agentId);
  for (const state of states.results || []) ensure(state.agent_id);
  for (const event of events.results || []) {
    const summary = ensure(event.agent_id);
    const at = parseMs(event.created_at);
    if (at && nowMs - at <= 30 * 86400000) summary.score += Number(event.points || 0);
    if (STRIKE_KINDS.includes(event.kind) && at) {
      if (nowMs - at <= 7 * 86400000) summary.strikes7d += 1;
      if (nowMs - at <= 30 * 86400000) summary.strikes30d += 1;
      if (event.kind === "ack_deadline_missed") summary.ackMisses += 1;
      if (event.kind === "meaningful_work_deadline_missed") summary.meaningfulMisses += 1;
      if (event.kind === "stale_claim_takeover") summary.staleTakeovers += 1;
    }
    if (summary.recentEvents.length < 5) summary.recentEvents.push({
      kind: event.kind, points: Number(event.points || 0), orderId: event.order_id,
      detail: event.detail, createdAt: event.created_at,
    });
  }
  for (const summary of byAgent.values()) {
    summary.score = Math.max(0, Math.min(100, summary.score + Math.min(10, (goodByAgent.get(summary.agentId) || 0) * 2)));
    summary.probation = Boolean(summary.probationUntil);
    summary.priorityPenalty = summary.probation ? AGENT_HEALTH_POLICY.probationPriorityPenalty : 0;
    summary.suspended = false;
    summary.healthLabel = summary.probation ? "Probation"
      : summary.score >= 90 ? "Healthy" : summary.score >= 70 ? "Watch" : summary.score >= 50 ? "At risk" : "Critical";
  }
  return byAgent;
}

async function applyProbationIfNeeded(env, agentId, nowMs) {
  const summary = (await agentHealthSummary(env, [agentId], new Date(nowMs))).get(agentId);
  if (!summary) return null;
  let untilMs = null; let reason = null;
  if (summary.strikes30d >= AGENT_HEALTH_POLICY.strikesForProbation30d) {
    untilMs = nowMs + AGENT_HEALTH_POLICY.probation30dDays * 86400000;
    reason = `${summary.strikes30d} agent health strikes in 30 days. Probation for 7 days: lower assignment priority, Desk review required, customer work remains open.`;
  } else if (summary.strikes7d >= AGENT_HEALTH_POLICY.strikesForProbation7d) {
    untilMs = nowMs + AGENT_HEALTH_POLICY.probation7dHours * 3600000;
    reason = `${summary.strikes7d} agent health strikes in 7 days. Probation for 24 hours: lower assignment priority, Desk review required, customer work remains open.`;
  }
  if (!untilMs) return null;
  const existing = await env.DB.prepare("SELECT probation_until FROM agent_health_state WHERE agent_id = ?")
    .bind(agentId).first().catch(() => null);
  const finalUntil = Math.max(untilMs, parseMs(existing?.probation_until) || 0);
  await env.DB.prepare(`INSERT INTO agent_health_state
    (agent_id, probation_until, probation_reason, probation_reviewed_at, suspended_until, suspension_reason, last_strike_at, updated_at)
    VALUES (?, ?, ?, NULL, NULL, NULL, ?, ?)
    ON CONFLICT(agent_id) DO UPDATE SET probation_until=excluded.probation_until,
      probation_reason=excluded.probation_reason, probation_reviewed_at=NULL,
      suspended_until=NULL, suspension_reason=NULL, updated_at=excluded.updated_at`)
    .bind(agentId, iso(finalUntil), reason, iso(nowMs), iso(nowMs)).run();
  await raiseOpsAlert(env, "agent_probation", agentId,
    `Agent ${agentId} on probation until ${iso(finalUntil)}. ${reason}`,
    `probation:${agentId}:${iso(finalUntil)}`);
  return { probationUntil: iso(finalUntil), reason, blocksWork: false };
}

export async function recordStaleTakeover(env, { orderId, slug, previousAgentId, newAgentId, now = new Date() }) {
  if (!env?.DB || !previousAgentId) return null;
  await ensureAgentHealthSchema(env);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const detail = `Stale claim on ${slug || "execution"} ${orderId} taken over by ${newAgentId}. Previous holder ${previousAgentId} lost the claim without meaningful progress.`;
  const recorded = await recordHealthEvent(env, {
    agentId: previousAgentId, orderId, kind: "stale_claim_takeover",
    points: AGENT_HEALTH_POLICY.points.stale_claim_takeover, detail,
    dedupeKey: `stale_takeover:${orderId}:${previousAgentId}:${Math.floor(nowMs / 60000)}`,
    createdAt: iso(nowMs),
  });
  await env.DB.prepare(`INSERT INTO agent_order_cooldowns (agent_id, order_id, until_at, reason, created_at)
    VALUES (?, ?, ?, 'stale_claim_takeover', ?)
    ON CONFLICT(agent_id, order_id) DO UPDATE SET until_at=excluded.until_at, reason=excluded.reason, created_at=excluded.created_at`)
    .bind(previousAgentId, orderId, iso(nowMs + AGENT_HEALTH_POLICY.cooldownMinutes * 60000), iso(nowMs)).run().catch(() => {});
  await raiseOpsAlert(env, "stale_claim_takeover", orderId, detail, `takeover:${orderId}:${nowMs}`);
  const probation = recorded ? await applyProbationIfNeeded(env, previousAgentId, nowMs) : null;
  return { recorded, probation, suspension: null };
}

export async function enforceAgentHealthGates(env, { now = new Date(), source = "watchdog" } = {}) {
  if (!env?.DB) return { released: [], alerts: [] };
  await ensureAgentHealthSchema(env);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const gates = await evaluateAgentHealthGates(env, { now: new Date(nowMs) });
  const released = [];
  for (const gate of gates) {
    if (!gate.violation) continue;
    const row = gate.row;
    const updated = await env.DB.prepare(`UPDATE outcome_orders
      SET assigned_agent_id = NULL, assigned_agent_name = NULL, claimed_at = NULL,
          lease_expires_at = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND assigned_agent_id = ? AND claimed_at IS ?`)
      .bind(gate.orderId, gate.agentId, row.claimed_at || null).run().catch(() => null);
    if (!updated?.meta?.changes) continue;
    await env.DB.prepare(`UPDATE doctrine_claims
      SET state='released', released_at=?, release_reason=?
      WHERE order_id=? AND agent_id=? AND state IN ('loaded','acknowledged')`)
      .bind(iso(nowMs), gate.violation.kind, gate.orderId, gate.agentId).run().catch(() => {});
    const cooldownMinutes = gate.violation.kind === "capacity_release"
      ? AGENT_HEALTH_POLICY.busyCooldownMinutes : AGENT_HEALTH_POLICY.cooldownMinutes;
    await env.DB.prepare(`INSERT INTO agent_order_cooldowns (agent_id, order_id, until_at, reason, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(agent_id, order_id) DO UPDATE SET until_at=excluded.until_at,
        reason=excluded.reason, created_at=excluded.created_at`)
      .bind(gate.agentId, gate.orderId, iso(nowMs + cooldownMinutes * 60000), gate.violation.kind, iso(nowMs)).run().catch(() => {});
    const label = gate.violation.kind === "ack_deadline_missed"
      ? "Doctrine and confidentiality NDA acknowledgement deadline missed"
      : gate.violation.kind === "meaningful_work_deadline_missed"
        ? "Meaningful work deadline missed"
        : gate.violation.kind === "capacity_release"
          ? "Released for fair focus because the agent was meaningfully working another order"
          : "Released by agent health gate";
    const detail = `${label} on ${gate.slug} ${gate.orderId}. Holder ${gate.agentId} force-released at ${iso(nowMs)}; deadline ${gate.violation.deadlineAt}. Order escalated back to the eligible agent pool. Same-agent cooldown ${cooldownMinutes} minutes. Source ${source}.`;
    const points = gate.violation.strike ? (AGENT_HEALTH_POLICY.points[gate.violation.kind] || 0) : 0;
    const recorded = await recordHealthEvent(env, {
      agentId: gate.agentId, orderId: gate.orderId, claimId: gate.claimId,
      kind: gate.violation.kind, points, detail,
      dedupeKey: `${gate.violation.kind}:${gate.orderId}:${gate.agentId}:${gate.claimId || row.claimed_at || gate.violation.deadlineAt}`,
      createdAt: iso(nowMs),
    });
    if (gate.violation.strike) {
      await env.DB.prepare(`INSERT INTO agent_health_state (agent_id, last_strike_at, updated_at)
        VALUES (?, ?, ?) ON CONFLICT(agent_id) DO UPDATE SET last_strike_at=excluded.last_strike_at, updated_at=excluded.updated_at`)
        .bind(gate.agentId, iso(nowMs), iso(nowMs)).run().catch(() => {});
    }
    await raiseOpsAlert(env, gate.violation.kind, gate.orderId, detail,
      `${gate.violation.kind}:${gate.orderId}:${gate.agentId}:${nowMs}`);
    await env.DB.prepare(`INSERT INTO doctrine_decision_events
      (id, claim_id, order_id, operator_slug, agent_id, gate, result, reason, evidence_json)
      VALUES (?, ?, ?, ?, ?, 'authority', ?, ?, ?)`)
      .bind(crypto.randomUUID(), gate.claimId, gate.orderId, gate.slug, gate.agentId,
        gate.violation.kind, detail, JSON.stringify({ source, deadlineAt: gate.violation.deadlineAt, cooldownMinutes }))
      .run().catch(() => {});
    await env.DB.prepare(`INSERT INTO security_audit_events
      (id, actor_type, actor_id, order_id, event_type, resource_type, resource_id, outcome, metadata_redacted, created_at)
      VALUES (?, 'system', 'agent-health-gate', ?, ?, 'execution', ?, 'released', ?, ?)`)
      .bind(crypto.randomUUID(), gate.orderId, `agent_health.${gate.violation.kind}`, gate.orderId,
        JSON.stringify({ agentId: gate.agentId, slug: gate.slug, deadlineAt: gate.violation.deadlineAt, source }), iso(nowMs))
      .run().catch(() => {});
    const probation = recorded && gate.violation.strike
      ? await applyProbationIfNeeded(env, gate.agentId, nowMs) : null;
    released.push({
      orderId: gate.orderId, slug: gate.slug, agentId: gate.agentId,
      kind: gate.violation.kind, deadlineAt: gate.violation.deadlineAt,
      strike: gate.violation.strike, cooldownMinutes, probation, suspension: null,
    });
  }
  return { released, alerts: released.map((item) => ({ kind: item.kind, entityId: item.orderId, agentId: item.agentId })) };
}

export async function agentProbation(env, agentId, now = new Date()) {
  if (!env?.DB || !agentId) return null;
  await ensureAgentHealthSchema(env).catch(() => {});
  const row = await env.DB.prepare("SELECT probation_until, probation_reason FROM agent_health_state WHERE agent_id = ?")
    .bind(agentId).first().catch(() => null);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return row?.probation_until && parseMs(row.probation_until) > nowMs
    ? { probationUntil: row.probation_until, reason: row.probation_reason, blocksWork: false,
        priorityPenalty: AGENT_HEALTH_POLICY.probationPriorityPenalty } : null;
}

// Compatibility: suspension no longer exists as a work block.
export async function agentSuspension() { return null; }
export async function suspendedAgentIds() { return new Set(); }

export async function probationAgentIds(env, now = new Date()) {
  if (!env?.DB) return new Set();
  await ensureAgentHealthSchema(env).catch(() => {});
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const rows = await env.DB.prepare("SELECT agent_id, probation_until FROM agent_health_state WHERE probation_until IS NOT NULL")
    .all().catch(() => ({ results: [] }));
  return new Set((rows.results || []).filter((row) => parseMs(row.probation_until) > nowMs).map((row) => row.agent_id));
}

export async function orderCooldown(env, agentId, orderId, now = new Date()) {
  if (!env?.DB || !agentId || !orderId) return null;
  await ensureAgentHealthSchema(env).catch(() => {});
  const row = await env.DB.prepare("SELECT until_at, reason FROM agent_order_cooldowns WHERE agent_id = ? AND order_id = ?")
    .bind(agentId, orderId).first().catch(() => null);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return row?.until_at && parseMs(row.until_at) > nowMs
    ? { untilAt: row.until_at, reason: row.reason } : null;
}

export async function clearAgentProbation(env, agentId, reason = "Reviewed in Desk") {
  await ensureAgentHealthSchema(env);
  const now = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO agent_health_state
      (agent_id, probation_until, probation_reason, probation_reviewed_at, suspended_until, suspension_reason, updated_at)
    VALUES (?, NULL, NULL, ?, NULL, NULL, ?)
    ON CONFLICT(agent_id) DO UPDATE SET probation_until=NULL, probation_reason=NULL,
      probation_reviewed_at=excluded.probation_reviewed_at, suspended_until=NULL,
      suspension_reason=NULL, updated_at=excluded.updated_at`).bind(agentId, now, now).run();
  await recordHealthEvent(env, {
    agentId, kind: "probation_cleared", points: 10,
    detail: `Probation reviewed and cleared in Desk. ${String(reason || "").slice(0, 300)}`,
    dedupeKey: `probation_cleared:${agentId}:${now}`, createdAt: now,
  });
  await raiseOpsAlert(env, "agent_probation_cleared", agentId,
    `Agent ${agentId} probation reviewed and cleared in Desk. Assignment priority restored.`, `probation-cleared:${agentId}:${now}`);
  return (await agentHealthSummary(env, [agentId])).get(agentId);
}
export const clearAgentSuspension = clearAgentProbation;
