// Evidence truth for the buyer dashboard.
//
// Prepared, submitted and completed are different states and must never
// be blended into one reassuring number:
// - prepared: ready for the agent to send next, not sent yet. Items
//   waiting on the buyer and research evidence are not prepared volume:
//   counting them inflates capability while nothing moves.
// - submitted: actually sent (submitted or replied, or a legacy
//   evidence_recorded item carrying a real submission id or marker)
// - completed: submitted work whose evidence has been recorded
// evidence_recorded alone is never a submission. Research proof on a
// prepared route must not inflate submitted or completed counts.
// Proof files are receipts for work. A proof file by itself is never
// counted as a submitted application.
// Sandbox simulated receipts never appear in buyer Evidence or any
// dashboard count, on any order. Only real submissions count.

// Only agent-owned ready work counts as prepared. Awaiting buyer auth
// or action is waiting-on-you, research evidence_recorded is research,
// neither is prepared volume and neither may inflate the count.
const PREPARED_STATUSES = new Set(["prepared", "approved"]);
const WAITING_STATUSES = new Set(["awaiting_customer_auth", "awaiting_customer_action"]);
const SUBMITTED_STATUSES = new Set(["submitted", "replied"]);
function realSubmissionId(value) {
  const id = clean(value);
  return id && !/^SANDBOX-SIM-/.test(id) ? id : "";
}
export function itemIsSubmitted(item, proof = null) {
  const simText = /SANDBOX[ -]SIMULATED|sandbox\.example\.org|SANDBOX-SIM-/i;
  if (item?.simulation?.simulated === true
    || String(item?.simulation?.label || "") === "SANDBOX SIMULATED"
    || /^SANDBOX-SIM-/.test(String(item?.simulation?.submissionId || item?.submission_id || item?.submissionId || ""))
    || simText.test(String(item?.title || "")) || simText.test(String(item?.destination || ""))
    || proof?.verificationState === "sandbox_simulated"
    || /^SANDBOX-SIM-/.test(String(proof?.submissionId || proof?.submission_id || ""))) return false;
  const status = clean(item?.item_status || item?.status);
  if (SUBMITTED_STATUSES.has(status)) return true;
  if (status !== "evidence_recorded") return false;
  return Boolean(item?.submission_recorded === true || item?.submissionRecorded === true
    || realSubmissionId(item?.submission_id || item?.submissionId)
    || realSubmissionId(proof?.submissionId || proof?.submission_id));
}
const STATUS_RANK = {
  researched: 1,
  screened: 2,
  prepared: 3,
  approved: 4,
  awaiting_terms_check: 4,
  awaiting_customer_auth: 4,
  awaiting_customer_action: 4,
  blocked: 5,
  parked: 5,
  replaced: 5,
  failed: 5,
  submitted: 6,
  evidence_recorded: 4,
  replied: 8,
};

function clean(value) {
  return String(value || "").trim();
}

function destinationLabel(destination) {
  const text = clean(destination);
  if (!text) return "Destination recorded in batch";
  try {
    const url = new URL(text);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return text;
  }
}

function itemKey(order, item) {
  const id = clean(item?.id);
  if (id) return `${order.id}:id:${id}`;
  return `${order.id}:destination:${clean(item?.destination).toLowerCase()}|${clean(item?.title).toLowerCase()}`;
}

function proofMatchesItem(proof, batch, item) {
  const itemIds = Array.isArray(proof?.itemIds) ? proof.itemIds.map(String) : [];
  if (item?.id && itemIds.includes(String(item.id))) return true;
  // A batch-level receipt with a submission id can prove the batch, but
  // only attach it to an item when the batch has one submitted item.
  // Otherwise one receipt would falsely decorate every destination.
  return Boolean(
    proof?.batchId &&
    batch?.id &&
    String(proof.batchId) === String(batch.id) &&
    proof?.submissionId &&
    batch.__submittedItemCount === 1,
  );
}

export function evidenceSummary(orders = []) {
  const latestByItem = new Map();

  for (const order of orders || []) {
    const batches = [...(order?.batches || [])].sort(
      (a, b) => Number(a?.seq || 0) - Number(b?.seq || 0),
    );
    for (const batch of batches) {
      const excluded = new Set((batch?.excludedItemIds || []).map(String));
      const items = (batch?.items || []).filter((item) => !excluded.has(String(item?.id)));
      const submittedItemCount = items.filter((item) => itemIsSubmitted(item)).length;
      const batchForProof = { ...batch, __submittedItemCount: submittedItemCount };

      for (const item of items) {
        const status = clean(item?.item_status || item?.status || "prepared");
        const key = itemKey(order, item);
        const previous = latestByItem.get(key);
        const rank = STATUS_RANK[status] || 0;
        const previousRank = previous ? STATUS_RANK[previous.status] || 0 : -1;
        if (previous && previousRank > rank) continue;

        const matchedProof = (order?.proof || []).filter((proof) =>
          proofMatchesItem(proof, batchForProof, item),
        );
        const proof = matchedProof[matchedProof.length - 1] || null;
        const submittedAt =
          item?.outcome_at ||
          item?.submitted_at ||
          item?.submittedAt ||
          proof?.verifiedAt ||
          proof?.uploadedAt ||
          batch?.proofAt ||
          null;

        const simText = /SANDBOX[ -]SIMULATED|sandbox\.example\.org|SANDBOX-SIM-/i;
        const simulated = item?.simulation?.simulated === true
          || String(item?.simulation?.label || "") === "SANDBOX SIMULATED"
          || /^SANDBOX-SIM-/.test(String(item?.simulation?.submissionId || item?.submission_id || ""))
          || simText.test(String(item?.title || "")) || simText.test(String(item?.detail || ""))
          || simText.test(String(item?.destination || "")) || simText.test(String(item?.outcome_reason || ""))
          || proof?.verificationState === "sandbox_simulated"
          || /^SANDBOX-SIM-/.test(String(proof?.submissionId || ""))
          || simText.test(String(proof?.title || "")) || simText.test(String(proof?.detail || ""));
        const sandboxOrder = order?.sandbox === true
          || String(order?.paymentEnvironment || order?.payment_environment || "").toLowerCase() === "sandbox";
        latestByItem.set(key, {
          simulated,
          sandboxOrder,
          key,
          orderId: order.id,
          pursuitName: order.offerName || "Pursuit",
          batchId: batch?.id || null,
          batchSeq: Number(batch?.seq || 0),
          itemId: item?.id || null,
          title: clean(item?.title) || "Application",
          destination: clean(item?.destination),
          destinationLabel: destinationLabel(item?.destination),
          status,
          submitted: itemIsSubmitted(item, proof),
          completed: status === "replied" || (itemIsSubmitted(item, proof) && Boolean(proof)),
          accessScenario: clean(item?.access_scenario || item?.accessScenario),
          submissionSource: clean(item?.submission_source || item?.submissionSource)
            || (clean(proof?.sourceLabel) === "Customer submitted" ? "customer_attested" : ""),
          submissionActor: clean(item?.submission_actor || item?.submissionActor),
          customerConfirmation: clean(item?.customer_confirmation_reference || item?.customer_confirmation_text),
          destinationTermsStatus: clean(item?.destination_terms_status || item?.destinationTermsStatus),
          submittedAt,
          proof,
          proofCount: matchedProof.length,
        });
      }
    }
  }

  const items = [...latestByItem.values()];
  // Simulated items are excluded from every buyer-facing list and
  // count: submitted, prepared, completed and capability alike.
  const realItems = items.filter((item) => !item.simulated);
  const submitted = realItems
    .filter((item) => item.submitted)
    .sort((a, b) => String(b.submittedAt || "").localeCompare(String(a.submittedAt || "")));
  const prepared = realItems.filter((item) => PREPARED_STATUSES.has(item.status) && !item.submitted);
  const waitingOnYou = realItems.filter((item) => WAITING_STATUSES.has(item.status) && !item.submitted);
  const completed = realItems.filter((item) => item.completed);
  // Actual completion capability, from the same latest-item set as the
  // submitted count. "Can move now" is public no-login permitted by default
  // work an agent may submit without the buyer. Account and restricted
  // items are prepared work waiting on the buyer, never agent volume.
  const capabilityOf = (list) => ({
    // Public no-login is permitted by default, unknown terms included:
    // it can move now through the browser cursor. Only explicit
    // prohibition removes it. Legacy awaiting_terms_check rows heal to
    // ready server-side; until healed they still count as ready here,
    // never as a terms-check wait.
    publicReadyCount: list.filter((item) =>
      item.accessScenario === "public_no_login" &&
      item.destinationTermsStatus !== "prohibited" &&
      !item.submitted &&
      !["blocked", "replaced", "failed", "parked", "evidence_recorded"].includes(item.status)).length,
    termsCheckCount: 0,
    accountWaitingCount: list.filter((item) =>
      !item.submitted &&
      ["account_based", "restricted_identity"].includes(item.accessScenario)).length,
    blockedCount: list.filter((item) =>
      ["blocked", "awaiting_customer_auth", "awaiting_customer_action"].includes(item.status)).length,
  });
  const byOrder = {};
  for (const order of orders || []) {
    const own = realItems.filter((item) => item.orderId === order.id);
    const ownSubmitted = submitted.filter((item) => item.orderId === order.id);
    byOrder[order.id] = {
      submitted: ownSubmitted,
      submittedCount: ownSubmitted.length,
      realSubmittedCount: ownSubmitted.filter((item) => !item.simulated).length,
      simulatedSubmittedCount: ownSubmitted.filter((item) => item.simulated).length,
      sandbox: order?.sandbox === true || String(order?.paymentEnvironment || order?.payment_environment || "").toLowerCase() === "sandbox",
      preparedCount: own.filter((item) => PREPARED_STATUSES.has(item.status) && !item.submitted).length,
      waitingOnYouCount: own.filter((item) => WAITING_STATUSES.has(item.status) && !item.submitted).length,
      completedCount: own.filter((item) => item.completed).length,
      proofRecordCount: Array.isArray(order?.proof)
        ? order.proof.filter((proof) => proof?.verificationState !== "sandbox_simulated"
            && !/^SANDBOX-SIM-/.test(String(proof?.submissionId || ""))
            && String(proof?.sourceLabel || "") !== "SANDBOX SIMULATED"
            && !/SANDBOX[ -]SIMULATED|sandbox\.example\.org/i.test(`${proof?.title || ""} ${proof?.detail || ""} ${proof?.link || ""}`)).length
        : Number(order?.records?.evidence ?? 0),
      ...capabilityOf(own),
    };
  }

  return {
    submitted,
    submittedCount: submitted.length,
    realSubmittedCount: submitted.length,
    simulatedSubmittedCount: 0,
    preparedCount: prepared.length,
    waitingOnYouCount: waitingOnYou.length,
    completedCount: completed.length,
    proofRecordCount: Object.values(byOrder).reduce((count, own) => count + own.proofRecordCount, 0),
    ...capabilityOf(realItems),
    byOrder,
  };
}
