// Legacy simulated-receipt detection only (Victor, 30 Dec 2026).
//
// Simulated receipts are retired permanently. Production code contains
// no builder and no creation path: sandbox checkout tests payment and
// brief flow only, and buyer Evidence shows real submissions only.
// These predicates exist solely so legacy simulated rows are stripped
// from every buyer payload and count, on sandbox and live orders alike.
export const SANDBOX_LABEL = "SANDBOX SIMULATED";
const SIM_TEXT = /SANDBOX[ -]SIMULATED|sandbox\.example\.org|SANDBOX-SIM-/i;

export function isSandboxOrder(row) {
  return String(row?.payment_environment || row?.paymentEnvironment || "").toLowerCase() === "sandbox";
}
export function isSimulatedText(value) {
  return SIM_TEXT.test(String(value || ""));
}
export function isSimulatedItem(item) {
  return item?.simulation?.simulated === true
    || String(item?.simulation?.label || "") === SANDBOX_LABEL
    || /^SANDBOX-SIM-/.test(String(item?.simulation?.submissionId || item?.submission_id || item?.submissionId || ""))
    || isSimulatedText(item?.title) || isSimulatedText(item?.detail)
    || isSimulatedText(item?.destination) || isSimulatedText(item?.source_url)
    || isSimulatedText(item?.outcome_reason);
}
export function isSimulatedProof(proof) {
  return proof?.verificationState === "sandbox_simulated"
    || proof?.verification_state === "sandbox_simulated"
    || /^SANDBOX-SIM-/.test(String(proof?.submissionId || proof?.submission_id || ""))
    || String(proof?.sourceLabel || proof?.source_label || "") === SANDBOX_LABEL
    || isSimulatedText(proof?.title) || isSimulatedText(proof?.detail) || isSimulatedText(proof?.link);
}
