// Scholarship data refresh audit (loop 3). Read-only: it never edits
// the shipped dataset, docs or counts. It measures how far the shipped
// snapshot has decayed so a refresh is triggered by evidence, not by
// someone noticing a stale claim. Exit 1 when the snapshot is older
// than --max-age-days (default 14) or decay crosses --max-decay-pct
// (default 5 percent of the buyer set), so CI or a cron can gate on it.
// The refresh procedure itself is docs/data-refresh.md.
import { scholarshipRecords, scholarshipDataMetrics } from '../worker/scholarships.js'
import { SCHOLARSHIP_SNAPSHOT } from '../worker/scholarship-data.js'

export function snapshotDecay({ snapshot, atSnapshot, now }) {
  const ageDays = Math.max(0, Math.floor((now.asOfMs - snapshot.asOfMs) / 86400000))
  const buyerLost = atSnapshot.buyerRouteCount - now.buyerRouteCount
  const strictLost = atSnapshot.strictCoreCount - now.strictCoreCount
  const pct = (lost, base) => (base > 0 ? Math.round((lost / base) * 10000) / 100 : 0)
  return {
    snapshot: snapshot.label,
    ageDays,
    shippedRecords: now.shippedRecords,
    verifiedCount: now.verifiedCount,
    buyerAtSnapshot: atSnapshot.buyerRouteCount,
    buyerNow: now.buyerRouteCount,
    buyerLost,
    buyerDecayPct: pct(buyerLost, atSnapshot.buyerRouteCount),
    strictBuyerAtSnapshot: atSnapshot.strictCoreCount,
    strictBuyerNow: now.strictCoreCount,
    strictLost,
    strictDecayPct: pct(strictLost, atSnapshot.strictCoreCount),
    futureExactDeadlineCount: now.futureExactDeadlineCount,
    strictFutureExactDeadlineCount: now.strictFutureExactDeadlineCount,
  }
}

export function decayVerdict(decay, { maxAgeDays = 14, maxDecayPct = 5 } = {}) {
  const reasons = []
  if (decay.ageDays > maxAgeDays) reasons.push(`snapshot age ${decay.ageDays}d exceeds ${maxAgeDays}d`)
  if (decay.buyerDecayPct > maxDecayPct) reasons.push(`buyer decay ${decay.buyerDecayPct}% exceeds ${maxDecayPct}%`)
  if (decay.strictDecayPct > maxDecayPct) reasons.push(`strict decay ${decay.strictDecayPct}% exceeds ${maxDecayPct}%`)
  return { refreshDue: reasons.length > 0, reasons }
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href
if (isMain) {
  const arg = (name, fallback) => {
    const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
    return hit ? Number(hit.split('=')[1]) : fallback
  }
  const records = await scholarshipRecords()
  const snapshotDate = new Date(`${SCHOLARSHIP_SNAPSHOT}T12:00:00Z`)
  const nowDate = new Date()
  const decay = snapshotDecay({
    snapshot: { label: SCHOLARSHIP_SNAPSHOT, asOfMs: snapshotDate.getTime() },
    atSnapshot: scholarshipDataMetrics(records, snapshotDate),
    now: { ...scholarshipDataMetrics(records, nowDate), asOfMs: nowDate.getTime() },
  })
  const verdict = decayVerdict(decay, {
    maxAgeDays: arg('max-age-days', 14),
    maxDecayPct: arg('max-decay-pct', 5),
  })
  console.log(JSON.stringify({ ...decay, ...verdict }, null, 2))
  if (verdict.refreshDue) {
    console.error(`WARN snapshot decay: refresh due. ${verdict.reasons.join('; ')}. `
      + 'Do not quote snapshot counts as current. Follow docs/data-refresh.md.')
    process.exit(1)
  }
  console.log(`OK snapshot ${decay.snapshot} is ${decay.ageDays}d old, buyer decay `
    + `${decay.buyerDecayPct}%, strict decay ${decay.strictDecayPct}%.`)
}
