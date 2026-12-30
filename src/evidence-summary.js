// Evidence truth for the buyer dashboard.
//
// Prepared, submitted and completed are different states and must never
// be blended into one reassuring number:
// - prepared: ready or waiting, not sent
// - submitted: actually sent (submitted, evidence_recorded or replied)
// - completed: submitted work whose evidence has been recorded
// Proof files are receipts for work. A proof file by itself is never
// counted as a submitted application.
// Sandbox simulated receipts are labelled and split out: they show
// submitted volume in the sandbox paid test only, and never count as
// real paid proof. A simulated item on a non-sandbox order is excluded
// from every submitted count.

const PREPARED_STATUSES = new Set([
  "prepared",
  "approved",
  "awaiting_terms_check",
  "awaiting_customer_auth",
  "awaiting_customer_action",
]);
const SUBMITTED_STATUSES = new Set(["submitted", "evidence_recorded", "replied"]);
const COMPLETED_STATUSES = new Set(["evidence_recorded", "replied"]);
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
  evidence_recorded: 7,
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
      const submittedItemCount = items.filter((item) =>
        SUBMITTED_STATUSES.has(clean(item?.item_status || item?.status)),
      ).length;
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

        const simulated = item?.simulation?.simulated === true
          || String(item?.simulation?.label || "") === "SANDBOX SIMULATED"
          || /^SANDBOX-SIM-/.test(String(item?.simulation?.submissionId || ""))
          || proof?.verificationState === "sandbox_simulated"
          || /^SANDBOX-SIM-/.test(String(proof?.submissionId || ""));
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
          accessScenario: clean(item?.access_scenario || item?.accessScenario),
          destinationTermsStatus: clean(item?.destination_terms_status || item?.destinationTermsStatus),
          submittedAt,
          proof,
          proofCount: matchedProof.length,
        });
      }
    }
  }

  const items = [...latestByItem.values()];
  const submittedAll = items
    .filter((item) => SUBMITTED_STATUSES.has(item.status))
    .sort((a, b) => String(b.submittedAt || "").localeCompare(String(a.submittedAt || "")));
  // Simulated receipts count toward the sandbox Evidence submitted
  // count only on sandbox orders. Real submitted excludes simulation.
  const submitted = submittedAll.filter((item) => !item.simulated || item.sandboxOrder);
  const simulatedSubmitted = submitted.filter((item) => item.simulated);
  const realSubmitted = submitted.filter((item) => !item.simulated);
  const prepared = items.filter((item) => PREPARED_STATUSES.has(item.status));
  const completed = items.filter((item) => COMPLETED_STATUSES.has(item.status));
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
      !SUBMITTED_STATUSES.has(item.status) &&
      !["blocked", "replaced", "failed", "parked"].includes(item.status)).length,
    termsCheckCount: 0,
    accountWaitingCount: list.filter((item) =>
      !SUBMITTED_STATUSES.has(item.status) &&
      ["account_based", "restricted_identity"].includes(item.accessScenario)).length,
    blockedCount: list.filter((item) =>
      ["blocked", "awaiting_customer_auth", "awaiting_customer_action"].includes(item.status)).length,
  });
  const byOrder = {};
  for (const order of orders || []) {
    const own = items.filter((item) => item.orderId === order.id);
    const ownSubmitted = submitted.filter((item) => item.orderId === order.id);
    byOrder[order.id] = {
      submitted: ownSubmitted,
      submittedCount: ownSubmitted.length,
      realSubmittedCount: ownSubmitted.filter((item) => !item.simulated).length,
      simulatedSubmittedCount: ownSubmitted.filter((item) => item.simulated).length,
      sandbox: order?.sandbox === true || String(order?.paymentEnvironment || order?.payment_environment || "").toLowerCase() === "sandbox",
      preparedCount: own.filter((item) => PREPARED_STATUSES.has(item.status)).length,
      completedCount: own.filter((item) => COMPLETED_STATUSES.has(item.status)).length,
      proofRecordCount: Number(order?.records?.evidence ?? order?.proof?.length ?? 0),
      ...capabilityOf(own),
    };
  }

  return {
    submitted,
    submittedCount: submitted.length,
    realSubmittedCount: realSubmitted.length,
    simulatedSubmittedCount: simulatedSubmitted.length,
    preparedCount: prepared.length,
    completedCount: completed.length,
    proofRecordCount: (orders || []).reduce(
      (count, order) => count + Number(order?.records?.evidence ?? order?.proof?.length ?? 0),
      0,
    ),
    ...capabilityOf(items),
    byOrder,
  };
}
