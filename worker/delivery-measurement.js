// Paid-delivery measurement. Sandbox and test orders prove the journey,
// never revenue or buyer demand. Unknown token/support cost stays null,
// never zero. A delivery score above 8 requires real paid windows.
import { sprintEconomics, sprintRefund } from "./pricing.js";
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
    await env.DB.prepare("CREATE TRIGGER IF NOT EXISTS delivery_events_no_update BEFORE UPDATE ON delivery_events BEGIN SELECT RAISE(ABORT,'delivery events are append-only'); END").run().catch(()=>{});
    await env.DB.prepare("CREATE TRIGGER IF NOT EXISTS delivery_events_no_delete BEFORE DELETE ON delivery_events BEGIN SELECT RAISE(ABORT,'delivery events are append-only'); END").run().catch(()=>{});
    return true;
  })().catch(() => false);
  schemaReady = { db: env.DB, ready }; return ready;
}
const cleanNumber = (value) => value == null || value === "" || !Number.isFinite(Number(value)) ? null : Math.max(0, Number(value));
export async function recordDeliveryEvent(env, { orderId, type, environment = null, isTest = false, idempotencyKey = null, metadata = {}, measurement = {} } = {}) {
  if (!orderId || !DELIVERY_EVENT_TYPES.includes(type) || !(await ensureDeliverySchema(env))) return false;
  const now = new Date().toISOString(); const envName = ["live","sandbox"].includes(environment) ? environment : null;
  await env.DB.prepare(`INSERT INTO delivery_measurements (order_id, environment, is_test, created_at, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(order_id) DO UPDATE SET environment = COALESCE(excluded.environment, delivery_measurements.environment), is_test = MAX(delivery_measurements.is_test, excluded.is_test), updated_at = excluded.updated_at`).bind(orderId, envName, isTest ? 1 : 0, now, now).run();
  const inserted = await env.DB.prepare(`INSERT OR IGNORE INTO delivery_events (id, order_id, event_type, environment, is_test, idempotency_key, metadata_json, occurred_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(crypto.randomUUID(), orderId, type, envName, isTest ? 1 : 0, idempotencyKey || `${orderId}:${type}`, JSON.stringify(metadata || {}).slice(0,1000), now).run();
  const column = EVENT_COLUMN[type];
  if (column) await env.DB.prepare(`UPDATE delivery_measurements SET ${column} = COALESCE(${column}, ?), updated_at = ? WHERE order_id = ?`).bind(now, now, orderId).run();
  const fields=[]; const values=[];
  for (const [keyName,columnName] of [["tokenInput","token_input"],["tokenOutput","token_output"],["tokenCostMinor","token_cost_minor"],["supportMinutes","support_minutes"],["refundMinor","refund_minor"]]) {
    const value=cleanNumber(measurement?.[keyName]); if(value!=null){fields.push(`${columnName} = ?`);values.push(keyName==="supportMinutes"?value:Math.round(value));}
  }
  if(measurement?.tokenCostCurrency){fields.push("token_cost_currency = ?");values.push(String(measurement.tokenCostCurrency).slice(0,8).toUpperCase());}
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
  const rows=((await env.DB.prepare(`SELECT o.*, m.proof_recorded_at, m.evidence_viewed_at, m.completed_at AS measurement_completed_at, m.floor_met, m.token_cost_minor, m.support_minutes, m.refund_minor AS measurement_refund_minor FROM outcome_orders o LEFT JOIN delivery_measurements m ON m.order_id=o.id`).all().catch(()=>({results:[]}))).results||[]).map(o=>({...o,completed_at:o.measurement_completed_at||o.completed_at,refund_minor:o.measurement_refund_minor??o.refunded_minor}));
  return {...summariseDeliveryOrders(rows),source:"outcome_orders joined to delivery measurement; sandbox never counts as paid"};
}
export function summariseDeliveryOrders(orders=[]) {
  const real = orders.filter(o=>o.payment_environment==="live" && !o.is_test && ["Successful","Refunded"].includes(o.payment_status));
  const sandbox = orders.filter(o=>o.payment_environment==="sandbox");
  const completed = real.filter(o=>o.completed_at || o.status==="completed");
  const renewed = real.filter(o=>o.parent_order_id);
  const refunded = real.filter(o=>Number(o.refunded_minor||o.refund_minor||0)>0);
  const measured = completed.filter(o=>o.token_cost_minor!=null && o.support_minutes!=null);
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
    positiveStressedEconomics: completed.length>=2 && completed.every(o=>sprintEconomics({priceMinor:Number(o.deposit_minor||0),currency:o.checkout_currency||"NGN",tokenCostMinor:o.token_cost_minor,supportMinutes:o.support_minutes,supportRateMinorPerMinute:o.support_rate_minor_per_minute??null,paymentFeeMinor:o.payment_fee_minor??null,refundMinor:Number(o.refunded_minor||o.refund_minor||0)}).stressedContributionMinor>0),
  };
  // Hard cap: no real completed paid window means delivery readiness
  // cannot honestly exceed 4, however good the sandbox journey is.
  let score = gates.sandboxJourney?4:3.1;
  if(completed.length>=1) score=5.5;
  if(gates.twoPaidWindows) score=6.5;
  if(gates.twoPaidWindows&&gates.floorAttainment&&gates.measuredCosts) score=7.5;
  if(gates.twoPaidWindows&&gates.floorAttainment&&gates.measuredCosts&&gates.supportUnder60&&gates.refundUnder10&&gates.renewal) score=8.2;
  return {score,realPaidOrders:real.length,completedPaidWindows:completed.length,renewals:renewed.length,sandboxOrders:sandbox.length,refundRate:real.length?refunded.length/real.length:null,averageSupportMinutes:avg(measured,"support_minutes"),averageTokenCostMinor:avg(measured,"token_cost_minor"),measuredCompleted:measured.length,gates,weakest:!gates.twoPaidWindows?"completed_paid_windows":!gates.measuredCosts?"measured_token_support_cost":!gates.renewal?"renewal_proof":"floor_support_refund_quality"};
}
export function deliveryEventCountsAsPaid(event){return event?.event_type==="payment_verified"&&event?.environment==="live"&&!event?.is_test;}
