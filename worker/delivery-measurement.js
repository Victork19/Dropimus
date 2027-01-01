// Paid-delivery measurement. Sandbox and test orders prove the journey,
// never revenue or buyer demand. Unknown token/support cost stays null,
// never zero. A delivery score above 8 requires real paid windows.
import { sprintEconomics, sprintRefund } from "./pricing.js";
import { cachedRead, invalidateCachedReads } from "./d1-reads.js";
// Economics stop gates (value P0): sales for a category pause when
// measured fulfilment proves the price cannot carry the work.
export const ECONOMICS_STOP_GATES = { medianFulfilmentMinutes: 240, medianAfterCompleted: 3, hardErrorCount: 1, startDelayHours: 48 };
export const DELIVERY_EVENT_TYPES = ["checkout_created","payment_verified","brief_accepted","agent_claimed","batch_prepared","proof_recorded","evidence_viewed","support_started","support_ended","refund_recorded","window_completed","renewal_paid"];

const EVENT_COLUMN = { checkout_created:"checkout_created_at", payment_verified:"payment_verified_at", brief_accepted:"brief_accepted_at", agent_claimed:"agent_claimed_at", batch_prepared:"batch_prepared_at", proof_recorded:"proof_recorded_at", evidence_viewed:"evidence_viewed_at", window_completed:"completed_at" };
let schemaReady;
export async function ensureDeliverySchema(env) {
  if (!env?.DB) return false;
  if (schemaReady?.db === env.DB) return schemaReady.ready;
  const ready = (async () => {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS delivery_measurements (order_id TEXT PRIMARY KEY, environment TEXT CHECK (environment IN ('live','sandbox')), is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0,1)), checkout_created_at TEXT, payment_verified_at TEXT, brief_accepted_at TEXT, agent_claimed_at TEXT, batch_prepared_at TEXT, proof_recorded_at TEXT, evidence_viewed_at TEXT, completed_at TEXT, floor_met INTEGER CHECK (floor_met IS NULL OR floor_met IN (0,1)), token_input INTEGER CHECK (token_input IS NULL OR token_input >= 0), token_output INTEGER CHECK (token_output IS NULL OR token_output >= 0), token_cost_minor INTEGER CHECK (token_cost_minor IS NULL OR token_cost_minor >= 0), token_cost_currency TEXT, support_minutes REAL CHECK (support_minutes IS NULL OR support_minutes >= 0), refund_minor INTEGER NOT NULL DEFAULT 0 CHECK (refund_minor >= 0), renewal_order_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS delivery_events (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, event_type TEXT NOT NULL CHECK (event_type IN ('checkout_created','payment_verified','brief_accepted','agent_claimed','batch_prepared','proof_recorded','evidence_viewed','support_started','support_ended','refund_recorded','window_completed','renewal_paid')), environment TEXT CHECK (environment IN ('live','sandbox')), is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0,1)), idempotency_key TEXT NOT NULL UNIQUE, metadata_json TEXT NOT NULL DEFAULT '{}', occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_delivery_events_order ON delivery_events(order_id,occurred_at)").run().catch(()=>{});
    // Migration 0055 columns, mirrored once per isolate for push-only
    // deploys. Duplicate-column failures are expected after migration.
    for (const sql of [
      "ALTER TABLE delivery_measurements ADD COLUMN fulfilment_minutes REAL",
      "ALTER TABLE delivery_measurements ADD COLUMN stage_minutes_json TEXT",
      "ALTER TABLE delivery_measurements ADD COLUMN partner_commission_minor INTEGER",
      "ALTER TABLE delivery_measurements ADD COLUMN payment_fee_minor INTEGER",
      "ALTER TABLE delivery_measurements ADD COLUMN hard_error_count INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE delivery_measurements ADD COLUMN start_delay_hours REAL",
      "ALTER TABLE delivery_measurements ADD COLUMN refund_due_minor INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE delivery_measurements ADD COLUMN support_rate_minor_per_minute INTEGER",
      "ALTER TABLE delivery_measurements ADD COLUMN fulfilment_cost_minor INTEGER",
      "ALTER TABLE delivery_measurements ADD COLUMN fulfilment_cost_currency TEXT",
      "ALTER TABLE delivery_measurements ADD COLUMN blocked_count INTEGER",
      "ALTER TABLE delivery_measurements ADD COLUMN blocked_reasons_json TEXT",
    ]) await env.DB.prepare(sql).run().catch(()=>{});
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_delivery_measurements_economics_read ON delivery_measurements(environment,is_test,completed_at DESC)").run().catch(()=>{});
    await env.DB.prepare("CREATE TRIGGER IF NOT EXISTS delivery_events_no_update BEFORE UPDATE ON delivery_events BEGIN SELECT RAISE(ABORT,'delivery events are append-only'); END").run().catch(()=>{});
    await env.DB.prepare("CREATE TRIGGER IF NOT EXISTS delivery_events_no_delete BEFORE DELETE ON delivery_events BEGIN SELECT RAISE(ABORT,'delivery events are append-only'); END").run().catch(()=>{});
    return true;
  })().catch(() => false);
  schemaReady = { db: env.DB, ready }; return ready;
}
const cleanNumber = (value) => value == null || value === "" || !Number.isFinite(Number(value)) ? null : Math.max(0, Number(value));
export function sanitiseStageMinutes(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out = {};
  for (const stage of ["researched","screened","prepared","submitted","support","other"]) {
    const minutes = cleanNumber(value[stage]);
    if (minutes != null) out[stage] = Math.round(minutes * 100) / 100;
  }
  return Object.keys(out).length ? out : null;
}
const median = (values) => {
  const sorted = [...values].sort((a,b)=>a-b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid-1] + sorted[mid]) / 2;
};
// Pure stop-gate evaluation over completed real paid windows. Rows
// completed at or before clearedAt are the cohort Desk already
// reviewed and cleared; they never re-trip the gate on their own.
export function economicsStopGates(rows = [], { clearedAt = null } = {}) {
  const clearedMs = clearedAt ? Date.parse(clearedAt) : NaN;
  const cohort = (rows || []).filter((row) => {
    if (!row?.completed_at) return false;
    const doneMs = Date.parse(String(row.completed_at).includes("T") ? row.completed_at : `${String(row.completed_at).replace(" ","T")}Z`);
    return Number.isNaN(clearedMs) || Number.isNaN(doneMs) || doneMs > clearedMs;
  });
  const fulfilment = cohort.map((r)=>cleanNumber(r.fulfilment_minutes)).filter((v)=>v!=null);
  const medianFulfilmentMinutes = median(fulfilment);
  const hardErrors = cohort.reduce((sum,r)=>sum+Number(r.hard_error_count||0),0);
  const startMisses = cohort.filter((r)=>cleanNumber(r.start_delay_hours)!=null && Number(r.start_delay_hours) > ECONOMICS_STOP_GATES.startDelayHours).length;
  const reasons = [];
  if (fulfilment.length >= ECONOMICS_STOP_GATES.medianAfterCompleted
      && medianFulfilmentMinutes > ECONOMICS_STOP_GATES.medianFulfilmentMinutes)
    reasons.push(`median_fulfilment_${Math.round(medianFulfilmentMinutes)}m_over_${ECONOMICS_STOP_GATES.medianFulfilmentMinutes}m_after_${fulfilment.length}_completed`);
  if (hardErrors >= ECONOMICS_STOP_GATES.hardErrorCount) reasons.push(`hard_errors_${hardErrors}`);
  if (startMisses > 0) reasons.push(`start_over_${ECONOMICS_STOP_GATES.startDelayHours}h_x${startMisses}`);
  return { salesPaused: reasons.length > 0, reasons,
    completedMeasured: fulfilment.length, completedInCohort: cohort.length,
    medianFulfilmentMinutes, hardErrors, startMisses,
    gates: ECONOMICS_STOP_GATES, clearedAt: clearedAt || null };
}
export function economicsBySlug(rows = [], options = {}) {
  const bySlug = {};
  for (const row of rows || []) (bySlug[row.slug || "unknown"] ||= []).push(row);
  const out = {};
  for (const [slug, slugRows] of Object.entries(bySlug)) out[slug] = economicsStopGates(slugRows, options);
  return out;
}
// Bounded, cached gate read for checkout/offers: latest 60 completed
// real measurements only, never a full orders scan.
export async function economicsGateState(env, { clearedAt = null, forceFresh = false } = {}) {
  if (!env?.DB) return { bySlug: {}, pausedSlugs: [], salesPaused: false };
  return cachedRead(env, `economics-gates:${clearedAt || ""}`, 30000, async () => {
    if (!(await ensureDeliverySchema(env))) return { bySlug: {}, pausedSlugs: [], salesPaused: false };
    const rows = ((await env.DB.prepare(`SELECT o.slug, m.completed_at, m.fulfilment_minutes,
        m.hard_error_count, m.start_delay_hours
      FROM delivery_measurements m JOIN outcome_orders o ON o.id = m.order_id
      WHERE m.environment = 'live' AND m.is_test = 0 AND m.completed_at IS NOT NULL
      ORDER BY m.completed_at DESC LIMIT 60`).all().catch(()=>({results:[]}))).results || []);
    const bySlug = economicsBySlug(rows, { clearedAt });
    const pausedSlugs = Object.entries(bySlug).filter(([,g])=>g.salesPaused).map(([slug])=>slug);
    return { bySlug, pausedSlugs, salesPaused: pausedSlugs.length > 0, clearedAt: clearedAt || null };
  }, { forceFresh, budgetAware: true });
}
export function invalidateEconomicsGates(env) { invalidateCachedReads(env, "economics-gates:"); }
export async function recordDeliveryEvent(env, { orderId, type, environment = null, isTest = false, idempotencyKey = null, metadata = {}, measurement = {} } = {}) {
  if (!orderId || !DELIVERY_EVENT_TYPES.includes(type) || !(await ensureDeliverySchema(env))) return false;
  const now = new Date().toISOString(); const envName = ["live","sandbox"].includes(environment) ? environment : null;
  await env.DB.prepare(`INSERT INTO delivery_measurements (order_id, environment, is_test, created_at, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(order_id) DO UPDATE SET environment = COALESCE(excluded.environment, delivery_measurements.environment), is_test = MAX(delivery_measurements.is_test, excluded.is_test), updated_at = excluded.updated_at`).bind(orderId, envName, isTest ? 1 : 0, now, now).run();
  const inserted = await env.DB.prepare(`INSERT OR IGNORE INTO delivery_events (id, order_id, event_type, environment, is_test, idempotency_key, metadata_json, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(crypto.randomUUID(), orderId, type, envName, isTest ? 1 : 0, idempotencyKey || `${orderId}:${type}`, JSON.stringify(metadata || {}).slice(0,1000), now).run();
  const column = EVENT_COLUMN[type];
  if (column) await env.DB.prepare(`UPDATE delivery_measurements SET ${column} = COALESCE(${column}, ?), updated_at = ? WHERE order_id = ?`).bind(now, now, orderId).run();
  const fields=[]; const values=[];
  for (const [keyName,columnName] of [["tokenInput","token_input"],["tokenOutput","token_output"],["tokenCostMinor","token_cost_minor"],["supportMinutes","support_minutes"],["refundMinor","refund_minor"],["fulfilmentMinutes","fulfilment_minutes"],["partnerCommissionMinor","partner_commission_minor"],["paymentFeeMinor","payment_fee_minor"],["hardErrorCount","hard_error_count"],["startDelayHours","start_delay_hours"],["refundDueMinor","refund_due_minor"],["supportRateMinorPerMinute","support_rate_minor_per_minute"],["fulfilmentCostMinor","fulfilment_cost_minor"],["blockedCount","blocked_count"]]) {
    const value=cleanNumber(measurement?.[keyName]); if(value!=null){fields.push(`${columnName} = ?`);values.push(["supportMinutes","fulfilmentMinutes","startDelayHours"].includes(keyName)?value:Math.round(value));}
  }
  const stageMinutes = sanitiseStageMinutes(measurement?.stageMinutes);
  if (stageMinutes) {
    fields.push("stage_minutes_json = ?"); values.push(JSON.stringify(stageMinutes));
    if (cleanNumber(measurement?.fulfilmentMinutes)==null) {
      fields.push("fulfilment_minutes = ?");
      values.push(Object.values(stageMinutes).reduce((sum,v)=>sum+v,0));
    }
  }
  if(measurement?.tokenCostCurrency){fields.push("token_cost_currency = ?");values.push(String(measurement.tokenCostCurrency).slice(0,8).toUpperCase());}
  if(measurement?.fulfilmentCostCurrency){fields.push("fulfilment_cost_currency = ?");values.push(String(measurement.fulfilmentCostCurrency).slice(0,8).toUpperCase());}
  if(Array.isArray(measurement?.blockedReasons)){fields.push("blocked_reasons_json = ?");values.push(JSON.stringify(measurement.blockedReasons.slice(0,20)).slice(0,2000));}
  if(measurement?.floorMet!=null){fields.push("floor_met = ?");values.push(measurement.floorMet?1:0);}
  if(measurement?.renewalOrderId){fields.push("renewal_order_id = ?");values.push(String(measurement.renewalOrderId).slice(0,80));}
  if(fields.length) await env.DB.prepare(`UPDATE delivery_measurements SET ${fields.join(", ")}, updated_at = ? WHERE order_id = ?`).bind(...values,now,orderId).run();
  return Boolean(inserted?.meta?.changes);
}
export function evaluateFloorDelivery({ snapshot = {}, delivered = {}, priceMinor = 0 } = {}) {
  const floors=snapshot.floors||{}; const refund=sprintRefund({priceMinor,floors,delivered,stageWeights:snapshot.refundStageWeights});
  const positive=Object.entries(floors).filter(([,floor])=>Number(floor)>0);
  return { floorMet: positive.length>0 && positive.every(([stage,floor])=>Number(delivered?.[stage]||0)>=Number(floor)), floors, delivered, refund, submittedFloor:0 };
}
export async function deliverySummary(env) {
  if(!(await ensureDeliverySchema(env))) return {...summariseDeliveryOrders([]),source:"delivery measurement unavailable"};
  const rows=((await env.DB.prepare(`SELECT o.id, o.slug, o.status, o.payment_status, o.payment_environment,
      o.is_test, o.parent_order_id, o.deposit_minor, o.checkout_currency, o.refunded_minor,
      m.proof_recorded_at, m.evidence_viewed_at, m.completed_at AS measurement_completed_at,
      m.floor_met, m.token_cost_minor, m.support_minutes, m.fulfilment_minutes, m.stage_minutes_json,
      m.partner_commission_minor, m.payment_fee_minor, m.hard_error_count, m.start_delay_hours,
      m.refund_due_minor, m.refund_minor AS measurement_refund_minor,
      m.support_rate_minor_per_minute, m.fulfilment_cost_minor, m.fulfilment_cost_currency,
      m.blocked_count, m.blocked_reasons_json
    FROM outcome_orders o LEFT JOIN delivery_measurements m ON m.order_id=o.id
    WHERE o.payment_environment IN ('live','sandbox')
    ORDER BY o.created_at DESC LIMIT 500`).all().catch(()=>({results:[]}))).results||[]).map(o=>({...o,completed_at:o.measurement_completed_at,refund_minor:o.measurement_refund_minor??o.refunded_minor}));
  return {...summariseDeliveryOrders(rows),source:"outcome_orders joined to delivery measurement; sandbox never counts as paid"};
}
export function summariseDeliveryOrders(orders=[]) {
  const real = orders.filter(o=>o.payment_environment==="live" && !o.is_test && ["Successful","Refunded"].includes(o.payment_status));
  const sandbox = orders.filter(o=>o.payment_environment==="sandbox");
  const completed = real.filter(o=>o.completed_at || o.status==="completed");
  const renewed = real.filter(o=>o.parent_order_id);
  const refunded = real.filter(o=>Number(o.refunded_minor||o.refund_minor||0)>0);
  const measured = completed.filter(o=>o.token_cost_minor!=null && o.support_minutes!=null && o.fulfilment_minutes!=null && o.support_rate_minor_per_minute!=null && o.payment_fee_minor!=null);
  const avg=(rows,key)=>rows.length?rows.reduce((s,o)=>s+Number(o[key]||0),0)/rows.length:null;
  const floorMet = completed.filter(o=>o.floor_met===1 || o.floor_met===true);
  const gates={
    sandboxJourney: sandbox.some(o=>o.evidence_viewed_at && o.proof_recorded_at),
    twoPaidWindows: completed.length>=2,
    floorAttainment: completed.length>=2 && floorMet.length/completed.length>=0.95,
    measuredCosts: completed.length>=2 && measured.length===completed.length,
    supportUnder60: measured.length>0 && avg(measured,"support_minutes")<=60,
    refundUnder10: real.length>0 && refunded.length/real.length<=0.10,
    renewal: renewed.length>0,
    positiveStressedEconomics: completed.length>=2 && completed.every(o=>sprintEconomics({priceMinor:Number(o.deposit_minor||0),currency:o.checkout_currency||"NGN",tokenCostMinor:o.token_cost_minor,supportMinutes:o.support_minutes,supportRateMinorPerMinute:o.support_rate_minor_per_minute??null,paymentFeeMinor:o.payment_fee_minor??null,operatorShareMinor:Number(o.partner_commission_minor||0),refundMinor:Number(o.refunded_minor||o.refund_minor||0)}).stressedContributionMinor>0),
  };
  // Hard cap: no real completed paid window means delivery readiness
  // cannot honestly exceed 4, however good the sandbox journey is.
  let score = gates.sandboxJourney?4:3.1;
  if(completed.length>=1) score=5.5;
  if(gates.twoPaidWindows) score=6.5;
  if(gates.twoPaidWindows&&gates.floorAttainment&&gates.measuredCosts) score=7.5;
  if(gates.twoPaidWindows&&gates.floorAttainment&&gates.measuredCosts&&gates.supportUnder60&&gates.refundUnder10&&gates.renewal&&gates.positiveStressedEconomics) score=8.2;
  const economicsRows = completed.map(o=>({slug:o.slug,completed_at:o.completed_at,fulfilment_minutes:o.fulfilment_minutes,hard_error_count:o.hard_error_count,start_delay_hours:o.start_delay_hours}));
  const economics = economicsStopGates(economicsRows);
  const economicsSlugs = economicsBySlug(economicsRows);
  return {score,realPaidOrders:real.length,completedPaidWindows:completed.length,renewals:renewed.length,sandboxOrders:sandbox.length,refundRate:real.length?refunded.length/real.length:null,averageSupportMinutes:avg(measured,"support_minutes"),averageTokenCostMinor:avg(measured,"token_cost_minor"),measuredCompleted:measured.length,gates,
    economics:{...economics,bySlug:economicsSlugs,pausedSlugs:Object.entries(economicsSlugs).filter(([,g])=>g.salesPaused).map(([slug])=>slug),
      averageFulfilmentMinutes:avg(completed.filter(o=>o.fulfilment_minutes!=null),"fulfilment_minutes"),
      partnerCommissionMinor:completed.reduce((sum,o)=>sum+Number(o.partner_commission_minor||0),0),
      paymentFeeMinor:completed.reduce((sum,o)=>sum+Number(o.payment_fee_minor||0),0),
      refundDueMinor:real.reduce((sum,o)=>sum+Number(o.refund_due_minor||0),0)},
    weakest:!gates.twoPaidWindows?"completed_paid_windows":!gates.measuredCosts?"measured_token_support_cost":!gates.renewal?"renewal_proof":"floor_support_refund_quality"};
}
export function deliveryEventCountsAsPaid(event){return event?.event_type==="payment_verified"&&event?.environment==="live"&&!event?.is_test;}
