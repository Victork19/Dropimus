// Evidence truth for the buyer dashboard.
//
// Prepared, submitted and completed are different states and must never
// be blended into one reassuring number:
// - prepared: ready or waiting, not sent
// - submitted: actually sent (submitted, evidence_recorded or replied)
// - completed: submitted work whose evidence has been recorded
// Proof files are receipts for work. A proof file by itself is never
// counted as a submitted application.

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

        latestByItem.set(key, {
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
          submittedAt,
          proof,
          proofCount: matchedProof.length,
        });
      }
    }
  }

  const items = [...latestByItem.values()];
  const submitted = items
    .filter((item) => SUBMITTED_STATUSES.has(item.status))
    .sort((a, b) => String(b.submittedAt || "").localeCompare(String(a.submittedAt || "")));
  const prepared = items.filter((item) => PREPARED_STATUSES.has(item.status));
  const completed = items.filter((item) => COMPLETED_STATUSES.has(item.status));

  return {
    submitted,
    submittedCount: submitted.length,
    preparedCount: prepared.length,
    completedCount: completed.length,
    proofRecordCount: (orders || []).reduce(
      (count, order) => count + Number(order?.records?.evidence ?? order?.proof?.length ?? 0),
      0,
    ),
  };
}
