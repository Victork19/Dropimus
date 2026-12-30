// Sandbox paid-test simulation (Victor, 30 Dec 2026).
//
// A sandbox checkout with a complete brief must show submitted volume
// end to end: sandbox checkout, brief, public form submission receipts
// simulated only in sandbox and clearly labelled, Evidence submitted
// count. Simulated receipts never count as real paid proof, revenue,
// supply or traction.
//
// Hard boundary: simulation exists only when the order payment
// environment is sandbox (Bachs sandbox key). A test email or is_test
// flag on a live order never triggers simulation, and agents can never
// create simulated receipts through upload_proof on a live order
// (SCAR sandbox_simulated_as_real_proof).
export const SANDBOX_SIMULATION_VERSION = "sandbox-sim-2026-12-30";
export const SANDBOX_LABEL = "SANDBOX SIMULATED";

export function isSandboxOrder(row) {
  return String(row?.payment_environment || row?.paymentEnvironment || "").toLowerCase() === "sandbox";
}

export function simulatedVolumeFor(snapshot) {
  const caps = snapshot?.caps || {};
  const submittedCap = Number(caps.submitted || 0);
  const preparedFloor = Number(snapshot?.floors?.prepared || 0);
  const wanted = submittedCap > 0 ? submittedCap : Math.max(preparedFloor, 3);
  return Math.max(1, Math.min(5, Math.round(wanted)));
}

const KIND_BY_SLUG = {
  "job-application-operator": "application",
  "scholarship-operator": "application",
  "grant-hunter-operator": "application",
  "client-acquisition-operator": "outreach",
  "airdrop-hunting-operator": "application",
};

// Deterministic simulated batch: public no-login items with unknown
// terms (permitted by default), submitted status, simulation marker on
// every item. Destinations are sandbox example forms, never real
// employers, funders or prospects.
export function buildSandboxSimulation(row, snapshot, now = new Date()) {
  const count = simulatedVolumeFor(snapshot);
  const at = now.toISOString();
  const items = Array.from({ length: count }, (_, index) => {
    const n = index + 1;
    const submissionId = `SANDBOX-SIM-${String(row.id || "order").replace(/[^a-z0-9]/gi, "").slice(-8)}-${n}`;
    return {
      id: `sandbox-sim-${n}`,
      kind: KIND_BY_SLUG[row.slug] || "application",
      title: `${SANDBOX_LABEL} public form submission ${n}`,
      destination: `https://sandbox.example.org/public-form/${n}`,
      detail: `${SANDBOX_LABEL}: simulated public form submission receipt for the sandbox paid test. No real destination received anything.`,
      recipient: "Sandbox example form",
      source_url: `https://sandbox.example.org/public-form/${n}`,
      eligibility_status: "eligible",
      eligibility_basis: "Sandbox simulation fixture, not a real eligibility decision.",
      permission_route_id: null,
      legal_declaration: false,
      material_deviation: false,
      outside_brief: false,
      deadline_at: null,
      attachments: [],
      risk: null,
      access_scenario: "public_no_login",
      access_label: "Public, no login",
      access_basis: "Sandbox example public form, no account required. Public no-login routes are permitted by default.",
      destination_terms_status: "unknown",
      agent_submit_allowed: true,
      final_actor: "agent",
      customer_action: "No action. Sandbox simulated receipt only.",
      item_status: "submitted",
      status_after_approval: "submitted",
      outcome_reason: `${SANDBOX_LABEL} receipt ${submissionId}. Simulated in sandbox only, never real paid proof.`,
      next_action: "None. Sandbox simulation complete.",
      outcome_at: at,
      simulation: {
        environment: "sandbox",
        simulated: true,
        label: SANDBOX_LABEL,
        version: SANDBOX_SIMULATION_VERSION,
        submissionId,
        countsAsRealPaidProof: false,
      },
    };
  });
  const proofs = items.map((item) => ({
    title: `${SANDBOX_LABEL} receipt: ${item.title}`,
    detail: `${SANDBOX_LABEL}: public form submission receipt ${item.simulation.submissionId} simulated in sandbox only after sandbox checkout and complete brief. No real destination received anything. This never counts as real paid proof, revenue, supply or traction.`,
    link: "",
    sourceLabel: SANDBOX_LABEL,
    submissionId: item.simulation.submissionId,
    itemIds: [item.id],
    verificationState: "sandbox_simulated",
  }));
  return {
    version: SANDBOX_SIMULATION_VERSION,
    label: SANDBOX_LABEL,
    count,
    items,
    proofs,
    batchTitle: `${SANDBOX_LABEL} submitted volume`,
    batchSummary: `${SANDBOX_LABEL}: ${count} public form submission receipts simulated in sandbox only, after sandbox checkout and complete brief. Evidence shows the submitted count for the test journey. Nothing was sent to a real destination and this never counts as real paid proof.`,
    operatorNote: `${SANDBOX_LABEL}: ${count} submitted in sandbox simulation. Simulated receipts only, never real paid proof.`,
  };
}

export function isSimulatedItem(item) {
  return item?.simulation?.simulated === true
    || String(item?.simulation?.label || "") === SANDBOX_LABEL
    || /^SANDBOX-SIM-/.test(String(item?.simulation?.submissionId || ""));
}
