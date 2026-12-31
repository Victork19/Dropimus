// Execution cleanup instruments (31 Dec 2026). Honest capacity only:
// a place clears on terminal proof, refund initiation, expired pending
// checkout/reservation, or window close assessed for refund. Nothing
// here completes, expires or deletes paid work to manufacture capacity.
const ms = (v) => { const t = v ? Date.parse(String(v).includes("T") ? v : `${String(v).replace(" ", "T")}Z`) : NaN; return Number.isFinite(t) ? t : null; };
export const CLEANUP_POLICY = { preparedStaleHours: 8, preparedReplaceHours: 24, heartbeatMinutes: 8, meaningfulMinutes: 45 };

export function classifyCapacityRow(row = {}, now = Date.now()) {
  const status = String(row.status || "");
  const paid = ["Successful", "Free"].includes(row.payment_status || row.paymentStatus);
  const due = ms(row.due_at || row.dueAt);
  const started = ms(row.execution_started_at || row.executionStartedAt || row.paid_at || row.paidAt);
  const days = [3,7,14,30].includes(Number(row.window_days || row.windowDays)) ? Number(row.window_days || row.windowDays) : 7;
  const ends = due || (started ? started + days * 86400000 : null);
  if (row.is_test || row.isTest || row.payment_environment === "sandbox" || row.paymentEnvironment === "sandbox")
    return { consuming: false, reason: "test_or_sandbox", clearableBy: "not_in_pool", owner: "system", nextAction: "No capacity action. Test work never consumes a buyer place." };
  if (status === "proof_ready" && !(row.window_completed_at || row.windowCompletedAt))
    return { consuming: true, reason: "proof_ready_window_open", clearableBy: "window_completed_marker", owner: "AI agent", nextAction: "Proof is recorded but the window is not completed. Capacity clears only when window_completed_at is stamped by window completion or the window-close sweep." };
  if (["proof_ready", "closed", "completed"].includes(status))
    return { consuming: false, reason: "terminal_proof", clearableBy: "window_completed_marker", owner: "system", nextAction: "Window completed marker recorded. Capacity clear. Keep proof and refund state visible." };
  if (["initiating", "processing", "paid"].includes(String(row.refund_status || row.refundStatus || "")))
    return { consuming: false, reason: "refund_in_progress", clearableBy: "refund_state", owner: "Dropimus", nextAction: "Finish refund reconciliation. Do not reopen the window." };
  if (status === "awaiting_payment") {
    const exp = ms(row.reservation_expires_at || row.expires_at || row.expiresAt);
    return exp && exp <= now
      ? { consuming: false, reason: "pending_checkout_expired", clearableBy: "expiry_sweep", owner: "system", nextAction: "Expire the pending session and reservation." }
      : { consuming: true, reason: "pending_checkout_reserved", clearableBy: "payment_or_expiry", owner: "buyer", nextAction: "Buyer pays or the reservation expires. No manual clearing." };
  }
  if (!paid) return { consuming: false, reason: "unpaid", clearableBy: "payment", owner: "buyer", nextAction: "No paid obligation yet." };
  if (ends && ends <= now)
    return { consuming: false, reason: "window_ended", clearableBy: "window_close_refund_assessment", owner: "AI agent", nextAction: "Assess floors, queue any refund due, keep receipts visible." };
  if (!started)
    return { consuming: true, reason: "brief_blocked_not_started", clearableBy: "brief_completion_inside_dropimus", owner: "buyer", nextAction: "Complete the structured brief inside Dropimus. Clock has not started, place stays honestly reserved." };
  if (status === "rejected_by_user")
    return { consuming: true, reason: "revision_owed", clearableBy: "replacement_batch_or_refund", owner: "AI agent", nextAction: "Prepare replacement batch or assess refund. Rejection never silently clears capacity." };
  if (status === "needs_info")
    return { consuming: true, reason: "buyer_ask_open", clearableBy: "buyer_answer_inside_dropimus", owner: "buyer", nextAction: "Answer the one structured ask inside Dropimus." };
  return { consuming: true, reason: "active_window", clearableBy: "terminal_proof_or_window_close", owner: row.assigned_agent_id || row.assignedAgentId ? "AI agent" : "assignment_pool",
    nextAction: row.assigned_agent_id || row.assignedAgentId ? "Agent delivers, records receipts, or records exact blocker and replacement." : "Assign an eligible connected agent." };
}

export function briefAsksFromMissing(missing = [], slug = "") {
  const labels = { citizenship: "Citizenship", english_test: "English test", documents: "Documents", constraints: "Constraints" };
  return [...new Set((missing || []).map(String).filter(Boolean))].slice(0, 3).map((key) => ({
    category: /document|certificate|transcript|passport/i.test(key) ? "specific_document" : "genuine_confirmation",
    kind: /document|certificate|transcript|passport/i.test(key) ? "upload" : "text",
    label: labels[key] || key.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    question: `Complete ${labels[key] || key.replaceAll("_", " ")} inside Dropimus so ${slug || "this pursuit"} can start.`,
    source_checked: true, channel: "dropimus_only",
  }));
}

export function preparedReplacementPlan(items = [], now = Date.now()) {
  return (items || []).filter((i) => ["prepared", "approved"].includes(i.status || i.item_status)).map((item) => {
    const at = ms(item.preparedAt || item.prepared_at || item.outcome_at);
    const ageHours = at ? Math.max(0, Math.round(((now - at) / 3600000) * 10) / 10) : null;
    const prohibited = item.destinationTermsStatus === "prohibited" || item.destination_terms_status === "prohibited";
    const deadline = ms(item.deadline_at || item.deadlineAt);
    const expired = Boolean(deadline && deadline <= now);
    const idleState = prohibited || expired ? "replace_now"
      : ageHours === null ? "age_unrecorded"
      : ageHours >= CLEANUP_POLICY.preparedReplaceHours ? "replace_or_submit"
      : ageHours >= CLEANUP_POLICY.preparedStaleHours ? "stale" : "fresh";
    return { itemId: item.itemId || item.id || null, title: item.title || "Prepared item", ageHours, idleState,
      owner: "AI agent",
      nextAction: idleState === "replace_now" ? "Record replaced with reason and prepare a replacement in the next batch."
        : idleState === "replace_or_submit" ? "Submit and record receipt now, or record blocker and prepare replacement."
        : idleState === "age_unrecorded" ? "Stamp prepared time, then submit or replace. Age unknown never reads as fresh."
        : "Submit and record receipt, or record exact blocker." };
  }).sort((a, b) => (b.ageHours ?? 9999) - (a.ageHours ?? 9999));
}

export function heartbeatRecovery(agent = {}, now = Date.now()) {
  const seen = ms(agent.lastSeenAt || agent.last_seen_at);
  const meaningful = ms(agent.lastMeaningfulAt || agent.last_work_at);
  const heartbeatAgeMinutes = seen ? Math.max(0, Math.round((now - seen) / 60000)) : null;
  const meaningfulAgeMinutes = meaningful ? Math.max(0, Math.round((now - meaningful) / 60000)) : null;
  const connected = heartbeatAgeMinutes !== null && heartbeatAgeMinutes <= 12;
  return { connected, heartbeatAgeMinutes, meaningfulAgeMinutes,
    recoveryPoints: 0,
    recoveryRule: "Heartbeat alone earns no health points. Score recovers only through meaningful tool work, receipt-bound proof, and time without new strikes.",
    nextAction: !connected ? "Reconnect and heartbeat, then claim or resume assigned work."
      : meaningfulAgeMinutes === null || meaningfulAgeMinutes > CLEANUP_POLICY.meaningfulMinutes
        ? "Do meaningful work now: prepare, submit with receipt, record blocker, or release for reassignment."
        : "Keep 8-minute heartbeat and meaningful work inside deadline." };
}

export function receiptRefundProof(order = {}, proofs = [], refund = null) {
  const submissionProofs = (proofs || []).filter((p) => (p.proofKind || p.proof_kind) === "submission" && (p.submissionId || p.submission_id));
  const attested = (proofs || []).filter((p) => (p.proofKind || p.proof_kind) === "customer_attested");
  const refundState = refund?.status || order.refund_status || order.refundStatus || "none";
  return {
    receiptBoundSubmitted: submissionProofs.length,
    customerAttestedSeparate: attested.length,
    refundStatus: refundState,
    instruments: [
      { id: "receipt_invariant", state: submissionProofs.length ? "proven" : "no_agent_receipt_yet", proof: "Submitted counts only with distinct submission_id bound to item proof." },
      { id: "refund_state", state: refundState === "none" ? "no_refund_due_recorded" : refundState, proof: "Queued, initiating, processing, paid and SLA stay server state, never email request." },
      { id: "window_close", state: order.due_at || order.dueAt ? "clock_recorded" : "clock_not_started", proof: "Window close sweep assesses floors and queues refund due idempotently." },
    ],
  };
}
