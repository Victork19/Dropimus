// Dropimus Agent SCAR Layer.
// Victor rule: a preventable mistake becomes a gate that runs, not a
// note that hopes. Registry is versioned, shipped in every Doctrine
// bundle, shown in Desk, and enforced in MCP paths plus release tests.
import { validateNeedsInfo } from "./needs-info-policy.js";
import { validatePublicFirstItems } from "./public-first.js";

export const SCAR_LAYER_VERSION = "1.10.0";
export const SCAR_CATEGORIES = [
  "buyer_effort", "product_ux", "agent_execution", "privacy", "proof",
  "approval", "deployment", "taste_design", "credits_spend",
  "communication", "identity_location", "data_truth", "operations",
];

// [id, category, title, correction, gate, enforcement, severity]
const ROWS = [
  ["cv_first_no_work_questions","buyer_effort","Questions made the buyer do agent work","CV, documents, brief and profile are source first. Extract years, stack, links and history. Research market pay. Replace eligibility mismatches. Ask only missing personal or legal facts that truly block a named item.","needs_info validator rejects derivable, salary and eligibility questions, caps one interruption at three blocking fields","runtime","critical"],
  ["auth_code_trial_abuse","operations","Authentication code requests repeated without cap","Login code requests maximum 3 trials total in current unauthenticated cycle, each after 60 second window. Verification attempts maximum 3. Server returns trials remaining and retry seconds, client disables and counts down.","login code endpoint and client countdown tests","runtime","high"],
  ["approval_reauth_excessive","buyer_effort","Logged-in buyer forced password or code reauth to approve","Approve button is enough while logged in. Server requires authenticated session plus exact batch id and items hash only. No password or email-code reauth for approval.","decide endpoint and dashboard source tests ban approval reauth","runtime","high"],
  ["duplicate_asks","buyer_effort","Duplicate needs-info walls","One current structured ask per pursuit. Supersede stale asks, dedupe across sibling pursuits, reuse answers and attached documents.","duplicate category and sibling ask rejection plus UI dedupe test","integration","critical"],
  ["known_data_reasked","buyer_effort","Known account or brief data asked again","Prefill or omit name, email and every answer already supplied. Guided brief asks minimum now, documents later only for a specific item.","intake schema and known-data tests","test","high"],
  ["wall_of_text_intake","buyer_effort","Raw fields and wall-of-text forms","One question at a time, human labels, choices with full text, numbered missing fields, upload progress and retry, review with edit.","intake lint bans raw keys, generic placeholders and native file text","test","high"],
  ["blank_first_load","product_ux","Dashboard blank until refresh","Content renders visible immediately. Motion enhancement never gates visibility. Account load times out into a visible state, skeleton matches final layout.","source gate bans opacity-gated dashboard main and requires timeout plus skeleton parity","test","critical"],
  ["stale_ui_copy","product_ux","Stale terms, prices and redundant copy","One source for names, prices, scopes and status. Remove outcomes, operators, pilot, deposit and Updates automatically from buyer copy where superseded. Fallback never shows stale price.","terminology and hardcoded-price source scan","test","high"],
  ["duplicate_cta_content","product_ux","Duplicate buttons, headings, cards and counts","One primary action, one heading, one status pill system, one count per view. Empty top-right space gets a meaningful action or header rebalances.","DOM and source duplicate audit","test","high"],
  ["dead_click_route_state","product_ux","Dead clicks, stale scroll and broken buyer journey","Every button changes visible state. Route change resets scroll and focus. Login, checkout, payment return, dashboard, approval and evidence journey is tested end to end.","buyer journey state assertions","test","critical"],
  ["contrast_invisible_text","product_ux","White on white and black on black","Foreground and background change together. Successful on black uses citron. Sweep every route, state and viewport for computed contrast.","contrast and palette sweep","test","critical"],
  ["overflow_text_bleed","product_ux","Overflow, clipped choices and text bleed","Cards breathe with consistent gaps, long text wraps inside its card, sticky filters are opaque, search field stays visible above keyboard.","viewport matrix overflow assertions","test","high"],
  ["capacity_buried","product_ux","Capacity full buried in paragraph","Availability is impossible to miss where Buy is expected. Dynamic capacity replaces hard ceilings. Waitlist only on true overload, no payment, no promised place.","capacity banner and dynamic supply tests","test","high"],
  ["generic_saas_slop","taste_design","Generic design passed internal checks","Art direction before execution, named references beside proof, weakest dimension named, internal score uncalibrated, Victor eye before batch. No decorative dots, strips, duplicate chrome or identical card walls.","reference and anti-slop checklist gate","manual_gate","high"],
  ["brand_identity_recreated","taste_design","Logo recreated or liked elements removed","Preserve exact logo, background, colours and praised elements. Desk light glass uses dark logo variation. Landing brand is Dropimus with no EXECUTIONS sublabel.","asset hash and brand source gate","test","critical"],
  ["palette_drift","taste_design","Off-brand blue, alpha mixing and bland citron removal","Strict black, white, ultramarine and acid citron in ordinary UI. Citron stays visible, no blue-purple gradient, no orange in Victor edits, blue justified from subject.","computed palette scan","test","high"],
  ["react_bits_clean_scale","taste_design","Game-like type and oversized UI","Geist and Geist Mono, smaller scale, clean buttons and spacing, React Bits restraint. Hero may be cinematic, dashboard stays an execution marketplace.","typography and component token audit","test","medium"],
  ["agent_capacity_removed","agent_execution","Agent capacity removed as penalty","Agents are resource capacity. Missed deadlines release and reassign the claim, record health visibility, priority follows current load. Never remove capacity as a penalty.","health policy validator and source scan","integration","critical"],
  ["heartbeat_as_work","agent_execution","Heartbeat counted as working","Working requires exact holder, exact order, meaningful recent tool work and recent heartbeat. Notifications, initialize, ping, list, heartbeat, claim and queue reads never count or reset deadlines.","activity and health deadline tests","integration","critical"],
  ["approved_work_idle","agent_execution","Approved work sat idle","Acknowledge Doctrine and NDA within 8 minutes. Meaningful work within 20 minutes approved, 45 general. Buyer-waiting states exempt. Release immediately if unable.","hard gate force-release and reassign","integration","critical"],
  ["approved_public_submit_delay","agent_execution","Public item waited for batch approval","Public no-login items are permitted by default and submit immediately through the browser cursor under standing authorization, unknown terms included. Only explicit prohibition, CAPTCHA, legal declaration, signing, spend or restricted identity/account steps stop that item. Prohibited routes replace. Blocked items are named with exact blocker and next action.","access scenario and proof actor gate","integration","critical"],
  ["account_before_public_exhausted","agent_execution","Account-required candidates gathered before public lane","Internal FirstSeen public-first strategy, never buyer copy: research, rank, prepare and submit public no-account no-login items first, permitted by default through the browser cursor. Do not gather account-based or restricted candidates in a cycle until public lane is exhausted and declared. Account items never block public volume.","prepare_batch and record_work_items validate lane order, split mixed batches and require structured public_lane exhaustion declaration","runtime","critical"],
  ["access_scenario_confusion","agent_execution","Every application treated as login work","Classify per item public no-login, account-based or restricted identity. Mixed batches keep per-item status. Customer handles only genuine auth, identity or declaration steps.","batch classification validator","integration","critical"],
  ["cross_order_status_bleed","agent_execution","Another pursuit title shown on wrong order","Batch title authority is the order own latest batch. Agent current title never crosses orders. Actual minutes separate from planned allocation.","cross-order regression test","test","high"],
  ["prepared_called_submitted","proof","Prepared described as submitted","Researched, screened, recommended, prepared, awaiting customer, submitted and evidence recorded stay distinct. Partial proof stays in delivery.","proof coverage and stage transition gate","runtime","critical"],
  ["fake_or_placeholder_proof","proof","Placeholder, asserted or duplicate proof","Proof needs specific title, detail and verifiable artifact or stored file metadata. Duplicate proof refused. Asserted link labelled unverified. Never invent confirmation, metrics or screenshots.","proof validator blocks placeholder, duplicate and unverified closure","runtime","critical"],
  ["proof_by_email","privacy","Proof sent by email","Proof lives in dashboard. Email only notifies and links, sparingly, with quota guard. Ops alerts stay internal, approval digest once daily.","notification copy and quota tests","test","high"],
  ["customer_identity_assumed","privacy","Customer assumed to be Victor","Never route customer needs, documents or details to Victor chat or an operator. Ask the user inside Dropimus. Test orders named only when Victor names them.","privacy routing gate and Doctrine acknowledgement","integration","critical"],
  ["customer_data_exposure","privacy","Customer work exposed to operator or others","NDA before customer work. Operator reporting redacted to order, slug, status, counts and money. Breach flag carries category, channel and containment only, never exposed content.","NDA, redaction and breach validators","integration","critical"],
  ["secret_collection","privacy","Passwords, codes or keys requested","Never request or store passwords, OTPs, seed phrases, private keys or card details. Public wallet only. Customer authenticates restricted steps personally.","secret material scan blocks credential requests","runtime","critical"],
  ["document_linkage_failure","privacy","Uploaded CV invisible to claiming agent","Upload confirms stored object size, type and hash before success. Documents are per-order with explicit customer link. Claim payload lists linked documents and download is tested end to end.","document linkage regression","test","critical"],
  ["self_approval","approval","Agent approved its own work","Buyer decides only exception batches with exact items hash, destination, attachments, deadline and risk. Agent cannot approve an exception, reject, set payment state or invent completion. Standing authorization is system-applied only to public no-login work inside brief. Desk override emergency only and labelled.","state machine and approval hash gate","runtime","critical"],
  ["approval_without_exact_batch","approval","Approval lacked exact recipient, text or risk","Approval binds title, summary, items, attachments with hashes, source, deadline, eligibility and structured risk. Material change expires approval. Reauth before decision.","batch completeness validator","integration","high"],
  ["invoice_before_agreement","approval","Invoice or deposit ask before agreement","Nothing created until buyer agrees exact amount and terms. Count only verified payment. Pricing, commitments and irreversible actions need exact approval.","invoice agreement evidence gate","integration","high"],
  ["credits_are_money","credits_spend","Credits treated as disposable","Credits, tokens and balances are Victor money. Exact action and cap confirmed, one hero proof, Victor eye before batch, balance before and after, stop on first failure. Zero spend unless exact approval.","spend validator requires approval, cap and hero proof","integration","critical"],
  ["major_decision_no_second_check","credits_spend","Major decision made on assumption","Major concept, script, generation, spend and submission decisions pass ChatGPT with exact resources attached, verdict shown before acting. Title only is not a pass.","decision record requires resource and verdict references","manual_gate","high"],
  ["paid_route_zero_spend","credits_spend","Paid route proposed while zero spend","Check cost, eligibility, payout route and collectability before presenting. No entry fee, paid credits, wallet funding or purchased access without exact approval.","opportunity cost gate","manual_gate","high"],
  ["pushed_not_live","deployment","Pushed or mocked treated as live","Deploy after verification, then prove live asset parity on every host, health, route status and bundle markers. Mock screenshots labelled mock, Victor eye final.","live parity gate checks asset, health and routes","test","critical"],
  ["migration_blocks_deploy","deployment","Duplicate migration silently blocked deploys","Migration chain tested from baseline. Additive migrations, no duplicate columns, deploy order asserted, production state verified after deploy.","migration chain test from baseline to head","test","critical"],
  ["binary_asset_missing","deployment","Logo or image never reached deploy","Asset manifest with checksum, referenced files exist in bundle, browser natural size passes, exact supplied bytes preserved where required.","asset manifest gate checks checksum and natural size","test","high"],
  ["stale_config_inherited","deployment","Inherited config, ids or origins leaked","Diff wrangler, origins, database binding and env names against allowlist. Legacy compatibility explicit and commented. Never reuse old URL for a pivot.","config allowlist scan","test","high"],
  ["provider_env_mismatch","deployment","Payment key routed to wrong environment","Sandbox key only sandbox host, live key only live host, unknown prefix makes zero calls. Webhook plus reconciliation, unmatched success retries, paid state exactly once.","provider contract tests","test","critical"],
  ["error_copy_invents_cause","data_truth","Error copy blamed an unproven cause","Name only causes proven by provider or system evidence. Unknown stays unknown. Correction reported only after read-back.","error copy and report evidence gate","integration","high"],
  ["completion_without_proof","proof","Done claimed without verifiable proof","Every finished task carries file, link, line, live URL, screenshot, receipt, id, balance or read-back on the same claim. No proof means unverified plainly.","completion report validator","integration","critical"],
  ["activity_as_progress","data_truth","Sends, points or face value called progress","Progress is cash received, reply, call or deposit. Queued is not submitted, points and testnet value are zero until paid, probability is never guarantee.","scoreboard validator separates cash from activity","integration","critical"],
  ["test_metric_as_traction","data_truth","Test payments cited as traction","Test orders and system tests are never revenue, users or traction. Metrics need a confirmed source before entering copy.","metric source scan blocks test traction claims","integration","critical"],
  ["assumed_tailoring_setup","data_truth","Prospect setup or tailoring assumed","Describe what system does and ask how collection works today. Tailoring claims need thread evidence. Promise only verified assets.","tailoring evidence gate","integration","high"],
  ["identifier_from_memory","data_truth","Identifier typed from memory","Names, numbers, addresses, handles and ids copied character for character from source. Signature matches sending account. Subject exact and separate from body.","identifier and send integrity gate","integration","high"],
  ["em_en_dashes","communication","Em or en dashes in Victor writing","Use commas, colons, periods or hyphens. Applies to copy, posts, approvals and reports.","dash scan blocks agent output","runtime","medium"],
  ["jumbled_paragraphs","communication","Messages jammed without paragraphs","Spaced paragraphs in Victor voice, story first, specific numbers, honest take. Composer verified paragraph by paragraph before send, read back live.","paragraph and read-back gate","integration","high"],
  ["location_emphasis","identity_location","Location used as identity","Never emphasise Victor location publicly. Location only where a form requires eligibility. Market targeting stays separate from personal identity.","public copy location scan","integration","high"],
  ["voice_not_victor","communication","Polished copy did not sound like Victor","Natural first person, flowing full sentences, no fragment stacks or slogan endings. Search real graphics, credit source, no generated filler.","voice and graphic source checklist","manual_gate","medium"],
  ["burst_bot_behaviour","operations","Burst posting or outreach read as automation","Live spaced actions, caps respected, stop on warning. WhatsApp 25 per day, Telegram cold limits, X never burst. Jarvis drafts, Jacky audits and sends.","rate and warning gate","manual_gate","high"],
  ["sign_in_assumption","operations","Fresh sign-in started without checking session","Check existing signed-in session first, pre-announce prompts, hand browser to Victor promptly, never password reset unless explicitly requested. Facebook uses phone in-app browser.","session-first checklist","manual_gate","high"],
  ["evidence_before_build","operations","Built before evidence for judged work","Win dossier first: rules, judges, past winners, field, scorecard, gaps, edge and deep edge. Real engagement only, pivot if evidence says pivot.","dossier existence gate","manual_gate","high"],
  ["patching_failure","operations","Failure patched instead of reported","Never patch. Report failure with evidence and wait for Victor direction. Video sound is model job, never generated patch. One proof, Victor rating, then scale.","failure report gate requires evidence and direction","manual_gate","high"],
  ["video_par_lost","taste_design","V8 par forgotten between edits","Load V8 system before Victor edits, state canonical reference, side-by-side frame match, gate pass before render and delivery. SFX and voice only, no music unless asked that video.","v8 replication gate checks par before delivery","test","high"],
  ["slideshow_not_motion","taste_design","Slideshow passed as motion or sound","Seedance motion never slideshow, storyboard carries scale angle movement, character verified, audio silence scan and beat sheet before QC claim.","motion and audio QC gate","test","critical"],
  ["security_fix_lockout","deployment","Security fix locked Victor out","Confirm account and host first. Login proof before and after auth or security change. Report lockout risk before change. Desk logged out means hand browser to Victor.","auth change login proof gate","test","critical"],
  ["capacity_hard_ceiling","operations","Hard capacity ceiling blocked real demand","Dynamic capacity from connected eligible agents, allocation, target and minimum minutes, queue ETA. Agents take multiple executions in daily slices, never idle while eligible work exists.","dynamic capacity tests","integration","high"],
  ["names_multiple_sources","product_ux","Names drifted across surfaces","Execution names from one source everywhere. Sell execution, not AI agents or outcomes. Five pursuits available, pursuit names lead, agent is delivery mechanism lower on page.","single-source name scan","test","high"],
  ["doctrine_ack_before_heartbeat","agent_execution","Heartbeat reported claimed order before Doctrine acknowledgement","Doctrine first every run. Acknowledge current bundle for claimed order immediately before heartbeat, newly claimed same breath as claim.","heartbeat gate checks durable current Doctrine, NDA, SCAR and bundle acknowledgement before reporting","runtime","critical"],
  ["bundle_hidden_from_agent","agent_execution","Order view hid Doctrine bundle needed to acknowledge","Every order, claim and heartbeat view for assigned agent exposes current Doctrine version, hash, bundle hash, SCAR and NDA versions plus exact acknowledgement arguments. Doctrine first, never heartbeat first. No health punishment when platform hid bundle.","bundle exposure integration test and health no-strike gate","integration","critical"],
  ["cv_tool_path_broken","privacy","Claimed agent could not read or attach confirmed CV","Claim payload lists linked confirmed documents with ready attachment objects. request_input_document_download by document_id returns extracted text, verified sha256 and attachment. prepare_batch schema exposes items[].attachments. Never ask buyer to paste or re-upload a confirmed document.","document linkage and attachment integration tests","integration","critical"],
  ["groq_reviewer_unavailable","operations","Groq reviewer unavailable or unconfigured on high-risk action","High-risk actions fail closed and escalate. Removing key never weakens posture. Low-risk continues deterministic.","Groq deployment mode gate fails closed on high-risk actions when missing or unavailable","runtime","high"],
  ["send_signature_mismatch","communication","Signature did not match sending account","Exact account signature, subject separate from body, spaced paragraphs, first send read back before batch.","send gate checks signature subject paragraphs and first readback","integration","high"],
  ["lead_volume_over_intent","operations","Lead volume replaced buyer intent","Tier A buyer intent only, dated trigger, pain cost, budget authority, duplicate suppression. Ceiling never quota.","lead quality gate requires six gates and score threshold","review","high"],
  ["wrong_session_route","operations","Work started in wrong signed-in route","Check existing signed-in session, correct account and host before sign-in or admin work. Pre-announce sign-in, never reset unless requested.","session preflight confirms account host and surface","review","critical"],
  ["resource_title_only","approval","Review used title instead of exact resources","Major review receives exact files, links, script, shot list, cap and evidence, never title only.","major decision gate requires exact resource list","review","high"],
  ["stale_schedule_or_lane","operations","Killed lane or stale schedule kept running","Halt and killed lanes stay off and visibly removed until Victor restarts them.","lane state gate checks kill list before scheduling","review","high"],
  ["buyer_journey_dead_end","product_ux","Buyer journey dead-ended after payment or auth","Test login, checkout, payment return, brief, upload, approval, proof, renewal and buy-more end to end on live surface.","buyer journey gate asserts visible state at every step","test","critical"],
  ["warm_reply_unanswered","operations","Warm human reply left unanswered","Clear inbound human replies before cold batches. Reply age and owner visible.","inbound-first gate before outreach batch","review","critical"],
  ["odds_not_reconciled","data_truth","Odds quoted from unreconciled register","Reconcile submitted-only rows, dependencies, killed rows, amount distribution and shortest payer before odds or expected value.","register reconciliation gate before probability claim","review","high"],
  ["reserved_step_confusion","approval","Reserved step taken or assigned step handed back","Name Victor-owned, agent-owned, buyer-owned and blocked steps before execution. Change only the setting Victor named.","step ownership and before-after setting check","review","high"],
  ["bulk_channel_burned","operations","Bulk sending burned the channel","Respect channel caps, suppression, spacing and stop on warning. WhatsApp maximum 25 per day, never burst.","channel safety gate checks cap suppression and warning state","integration","critical"],
  ["duplicate_lead_reused","operations","Duplicate or suppressed lead reused","Duplicate suppression and one-batch audit before reuse. Research drafts only, accountable sender sends.","duplicate suppression gate before outreach","review","high"],
  ["cv_skill_inflation","data_truth","Agent capability written as Victor personal skill","CV claims map to Victor real skills and projects. Agent delivery capacity labelled truthfully as studio capacity.","CV claim source gate maps every claim to evidence","review","critical"],
  ["legacy_css_cascade","deployment","Layered CSS caused silent regressions","New layer imported last, scoped selectors, contrast and duplicate sweep after change, old design removed from every route. Pushed code is not live truth.","CSS order and route sweep tests","test","high"],
  ["internal_strategy_buyer_surface","product_ux","Internal strategy name shown to buyer","FirstSeen and public-first are internal Doctrine and Desk language only. Buyer surfaces say no-account routes, submitted volume, ready and next action in plain words. Terms-check waits are dead copy. Stored agent text is scrubbed at the buyer boundary.","buyer-copy scrubber plus source and rendered-copy CI scan","runtime","critical"],
  ["public_batch_approval_friction","buyer_effort","Public no-login batch waited for buyer click","Paid brief is standing authorization for public no-login work inside scope, permitted by default. All agents continuously research, prepare and submit through the browser cursor without a permission hunt and without per-site, per-item or per-batch buyer prompts. Unknown terms never park work. Approval only for explicit prohibition, CAPTCHA, account or restricted steps, material deviation, spend or signing, legal declaration or outside-brief work.","standingAuthorizationForBatch classifier, existing-batch healer and prepare_batch integration tests","runtime","critical"],
  ["duplicate_contradictory_needs_cards","buyer_effort","Duplicate contradictory needs-info cards and false badge","One genuine buyer-action card maximum per pursuit. Stale, derivable, satisfied and duplicate asks heal server-side and in UI. Derivable conflicts are decided by the agent from brief, CV and documents. Badge counts genuine actions only.","needs-info healer, genuineNeedsInfo UI gate, dedupe and badge tests","runtime","critical"],
  ["retention_inconsistency","product_ux","Inconsistent buyer journey killed renewal trust","Every page, state, copy, badge, duplicate and contradiction is audited as one journey. Submitted volume, proof and renewal value stay visible and truthful. Zero submitted is stated plainly with ready, blocked and replaced counts.","buyer journey consistency CI, live route audit and screenshot proof","integration","critical"],
  ["per_site_approval_prompt","buyer_effort","Permitted public work prompted approval per site","Standing authorization covers every Dropimus AI agent for public no-login work inside paid scope, permitted by default through the browser cursor. No permission hunt, no per-site, per-item or per-batch buyer prompt. Runtime or browser safeguards are preserved, never bypassed and never routed to the buyer as approval. Only explicit prohibition, CAPTCHA, account, restricted, material deviation, spend, signing, legal declaration and outside-brief steps pause.","Doctrine shared rules, task contract standingAuthorization, public-first policy, consent copy and all-agent standing authorization tests","runtime","critical"],
  ["groq_advisory_false_block","operations","Groq rotating scars blocked deterministic-cleared recording work","prepare_batch, upload_proof and needs_info are recording actions. Deterministic SCAR, access, terms, proof, cap and exception gates decide. Groq is advisory and Desk-visible only, inapplicable completion and approval-friction scars are filtered, outage and audit persistence failure continue work.","Groq advisory classifier, inapplicable-scar filter and prepare_batch integration tests","runtime","critical"],
  ["desk_orchestration_blindness","operations","Desk hid flow, blockers and aging","Desk flow map shows orders, agents, Doctrine, SCAR, Groq, public and account lanes, submissions, proof and blockers with live counts, click drilldown, blocked reasons and aging.","Desk orchestration source test and live screenshot audit","integration","high"],
  ["permission_hunt_public_default","agent_execution","Public no-login work parked for permission or terms check","Victor explicit policy: public no-login routes are permitted by default. Agents submit through the browser cursor without a permission hunt, unknown terms included. Only explicit prohibition, CAPTCHA, legal declaration, signing, spend or restricted identity/account steps stop that item. Existing awaiting-terms public items heal to ready.","classifier, standingItemState, permission-registry submission gate, healer and prepare_batch scar gate","runtime","critical"],
  ["sandbox_simulated_as_real_proof","proof","Sandbox simulated receipt presented as real paid proof","Simulated receipts never appear on any buyer surface or count on any order. Production has no simulated-receipt builder or creation path, legacy simulated rows are stripped from buyer payloads including mixed batches, prepare_batch and upload_proof refuse simulated work always, and evidence_recorded alone never counts submitted or completed.","buyer payload sanitizer, evidence summary real-only counts and upload_proof scar gate","runtime","critical"],
  ["external_submission_unrecorded","proof","Real external submission existed outside Dropimus while dashboard showed zero","Victor 30 Dec 2026: this should never ever happen again. Any agent that submits externally for an order records it into that order in the same work slice, before reporting submitted to anyone: prepare_batch item carries submission_id, then upload_proof binds batch_id, item_ids and submission_id with confirmation detail. A submission receipt without a Dropimus proof record is incomplete work. Dashboard and Evidence truth is recorded items, so unrecorded equals not done. Scale Army, Supabase and 7layers were really submitted while Job showed 0 because recording was skipped, not because D1 lost data.","prepare_batch and upload_proof scar gates refuse submission claims without submission_id binding, completion_report refuses submitted claims without a Dropimus proof or batch record reference, recordingWarnings surfaces receipt-shaped proof or confirmation-claiming items with no submitted item","runtime","critical"],

];

export const SCAR_REGISTRY = ROWS.map(([id, category, title, correction, gate, enforcement, severity]) => ({
  id, category, title, correction, gate, enforcement, severity, version: SCAR_LAYER_VERSION,
}));

const textOf = (value) => {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value || {}); } catch { return String(value || ""); }
};
const block = (id, message) => ({ scarId: id, message });
const has = (text, re) => re.test(text);

export function scanScarText(value, context = {}) {
  const text = textOf(value);
  const blockers = [];
  if (/[—–]/.test(text)) blockers.push(block("em_en_dashes", "Remove em or en dashes. Use commas, colons, periods or hyphens."));
  if (has(text, /\b(guarantee[ds]?|guaranteed)\b[^.]{0,80}\b(job|interview|scholarship|grant|client|revenue|airdrop|reward|income)\b/i)
    && !has(text, /\b(no|not|never|cannot|can't|does not|do not)\b[^.]{0,40}\bguarantee/i))
    blockers.push(block("activity_as_progress", "Outcome guarantee refused. Sell execution and evidence, never a guaranteed result."));
  if (has(text, /\b(3,?560|5 payments)\b/i) && has(text, /\b(traction|revenue|metric|users|paid)\b/i))
    blockers.push(block("test_metric_as_traction", "Test payments are not traction or revenue. Remove the metric claim."));
  if (context.publicCopy && has(text, /\b(from|based in|located in)\s+(Owerri|Nigeria)\b/i))
    blockers.push(block("location_emphasis", "Location emphasis refused in public copy. Location is eligibility only."));
  if (has(text, /\b(seed phrase|private key|one[- ]time code|otp|password)\b[^.]{0,60}\b(send|share|give|paste|provide|enter here)\b/i)
    && !has(text, /\b(never|do not|don't|no)\b[^.]{0,40}\b(seed phrase|private key|one[- ]time code|otp|password)\b/i))
    blockers.push(block("secret_collection", "Secret collection refused. Customer authenticates personally, public wallet only."));
  if (has(text, /\b(proof|evidence)\b[^.]{0,50}\b(attached|in this email|by email)\b/i))
    blockers.push(block("proof_by_email", "Proof by email refused. Proof lives in the dashboard, email only notifies."));
  return blockers;
}

export function validateScarAction(action, payload = {}, context = {}) {
  const blockers = [];
  const text = textOf(payload);
  if (action === "needs_info") {
    const check = validateNeedsInfo(payload.note || payload.text || "", context);
    if (!check.ok) blockers.push(block("cv_first_no_work_questions", check.errors.join(" ")));
  }
  if (action === "prepare_batch") {
    const items = Array.isArray(payload.items) ? payload.items : [];
    const seen = new Set();
    for (const item of items) {
      const key = `${String(item.destination || item.recipient || "").trim().toLowerCase()}|${String(item.title || "").trim().toLowerCase()}`;
      if (seen.has(key)) blockers.push(block("duplicate_asks", `Duplicate batch item refused: ${item.title || "untitled"}.`));
      seen.add(key);
      if (item.deadline_at && Date.parse(item.deadline_at) < Date.now())
        blockers.push(block("approval_without_exact_batch", `Expired deadline refused: ${item.title || "untitled"}.`));
      if (context.applicationBatch && item.access_scenario && (!item.access_basis || !item.destination_terms_status))
        blockers.push(block("access_scenario_confusion", `Complete access basis and destination terms per item before approval: ${item.title || "untitled"}.`));
      if (item.simulation?.simulated === true || /SANDBOX[ -]SIMULATED|sandbox\.example\.org|SANDBOX-SIM-/i.test(`${item.title || ""} ${item.detail || ""} ${item.destination || ""} ${item.outcome_reason || ""} ${item.simulation?.submissionId || item.submission_id || ""}`))
        blockers.push(block("sandbox_simulated_as_real_proof", `Simulated item refused: ${item.title || "untitled"}. Buyer surfaces show real work only, on sandbox and live orders alike.`));
      if (item.access_scenario === "public_no_login" && item.destination_terms_status !== "prohibited"
        && (item.item_status === "awaiting_terms_check" || /terms (check|being checked)|check(ing)? (destination )?terms|permission (hunt|needed|required)/i.test(String(item.outcome_reason || item.next_action || ""))))
        blockers.push(block("permission_hunt_public_default", `Public no-login item parked for permission: ${item.title || "untitled"}. Public routes are permitted by default; submit through the browser cursor. Only explicit prohibition, CAPTCHA, legal declaration, signing, spend or restricted identity/account steps stop it.`));
      const submissionId = String(item.submission_id || item.submissionId || "").trim();
      const claimsSubmitted = ["submitted", "replied"].includes(String(item.item_status || item.status || ""))
        || /\b(application submitted|message sent|confirmation received|submitted externally|acknowledgement received|acknowledgment received|real external submission)\b/i.test(`${item.title || ""} ${item.detail || ""}`);
      if (claimsSubmitted && submissionId.length < 4)
        blockers.push(block("external_submission_unrecorded", `External submission claim without recording binding refused: ${item.title || "untitled"}. Record it into this order in the same work slice: item submission_id plus upload_proof binding batch_id, item_ids and submission_id, before reporting submitted to anyone. Unrecorded equals not done.`));
    }
    if (context.publicFirst) {
      const check = validatePublicFirstItems(items, { slug: context.slug, publicLane: payload.public_lane || payload.publicLane, phase: "prepare_batch" });
      for (const error of check.errors) blockers.push(block("account_before_public_exhausted", error));
    }
    blockers.push(...scanScarText(payload, context));
  }
  if (action === "record_work_items") {
    const items = (Array.isArray(payload.items) ? payload.items : []).filter((i) => ["researched", "screened", "qualified", "eligibility_checked", "monitoring"].includes(i.stage));
    if (context.publicFirst && items.length) {
      const check = validatePublicFirstItems(items, { slug: context.slug, publicLane: payload.public_lane || payload.publicLane, phase: "record_work_items research" });
      for (const error of check.errors) blockers.push(block("account_before_public_exhausted", error));
    }
  }
  if (action === "upload_proof") {
    const detail = String(payload.detail || "");
    const stored = Boolean((payload.storage_key || payload.storageKey) && (payload.content_sha256 || payload.contentSha256)
      && Number(payload.file_size_bytes || payload.fileSizeBytes) > 0 && (payload.mime_type || payload.mimeType));
    const boundIds = payload.submission_ids && typeof payload.submission_ids === "object"
      ? Object.values(payload.submission_ids).map((v) => String(v || "").trim()) : [];
    const linked = Boolean(payload.link && payload.batch_id && Array.isArray(payload.item_ids) && payload.item_ids.length
      && (String(payload.submission_id || "").trim().length >= 4 || boundIds.some((v) => v.length >= 4)));
    if (!stored && !linked)
      blockers.push(block("fake_or_placeholder_proof", "Proof artifact required: verified stored evidence file with hash, size and mime, or https evidence bound to exact batch_id, item_ids and submission_id. Arbitrary link or description alone never closes work."));
    if (detail.trim().length < 20 && !payload.file_name && !payload.fileName)
      blockers.push(block("fake_or_placeholder_proof", "Proof detail must state destination, result and confirmation detail in at least 20 characters."));
    if (/\b(placeholder|sample proof|illustrative|tbd|to be added)\b/i.test(`${payload.title || ""} ${detail}`))
      blockers.push(block("fake_or_placeholder_proof", "Placeholder proof refused. Specific detail plus verifiable artifact required."));
    if (/sandbox[ -]simulated|simulated (submission|receipt)|sandbox\.example\.org|SANDBOX-SIM-/i.test(`${payload.title || ""} ${detail} ${payload.submission_id || ""} ${payload.link || ""} ${payload.source_label || ""}`))
      blockers.push(block("sandbox_simulated_as_real_proof", "Simulated receipts are refused on every order, sandbox included. Buyer Evidence shows real submissions only."));
    const claimsSubmissionProof = ["submission", "customer_attested"].includes(payload.proof_kind)
      || /\b(application submitted|message sent|confirmation received|submitted externally|acknowledgement received|acknowledgment received|submission confirmation)\b/i.test(`${payload.title || ""} ${detail}`);
    const itemIds = Array.isArray(payload.item_ids) ? payload.item_ids.map(String) : [];
    const perItemBound = itemIds.length > 0 && itemIds.every((itemId) => {
      const value = String(payload.submission_ids?.[itemId]
        || (itemIds.length === 1 ? payload.submission_id : "") || "").trim();
      return value.length >= 4 && !/^SANDBOX-SIM-/.test(value);
    }) && new Set(itemIds.map((itemId) => String(payload.submission_ids?.[itemId]
        || (itemIds.length === 1 ? payload.submission_id : "")).trim())).size === itemIds.length;
    if (claimsSubmissionProof && !(perItemBound && payload.batch_id))
      blockers.push(block("external_submission_unrecorded", "Submission proof must bind a distinct submission_id per item (submission_ids map for multi-item proof), batch_id and item_ids in the same work slice. One receipt cannot cover a batch. A receipt without a Dropimus proof record is incomplete work, unrecorded equals not done."));
    blockers.push(...scanScarText(payload, context));
  }
  if (action === "set_status") {
    if (["approved", "rejected_by_user"].includes(payload.status))
      blockers.push(block("self_approval", "Agent cannot approve or reject its own batch. Buyer decision only."));
    if (payload.status === "proof_ready" && !(payload.proof && typeof payload.proof === "object" && !Array.isArray(payload.proof)
      && validateScarAction("upload_proof", payload.proof, context).ok))
      blockers.push(block("prepared_called_submitted", "proof_ready requires a validated proof object with bound artifact, not payload truthiness or a status claim."));
    if (payload.status === "needs_info") blockers.push(...validateScarAction("needs_info", payload, context).blockers);
  }
  if (action === "heartbeat_report") {
    if (payload.current_order_id && context.persistedAcknowledgement !== true) blockers.push(block("doctrine_ack_before_heartbeat", "Persisted acknowledgement is authoritative. Caller boolean is ignored. Acknowledge current Doctrine Bundle for this claimed order immediately before heartbeat reporting."));
  }
  if (action === "health_penalty") {
    if (payload.suspended || payload.probation || payload.capacityRemoved || payload.cooldown || payload.cooldownMinutes || payload.workAccess === "closed" || /suspend|probation|cool(ed)?[ -]?off|cooldown/i.test(text))
      blockers.push(block("agent_capacity_removed", "Work suspension refused. Release, reassign, inform Operator live, health visibility and load priority only. Agent remains eligible for work."));
  }
  if (action === "spend_or_generate") {
    if (!context.exactApproval || !context.cap || (!context.heroProofPassed && !context.heroProof))
      blockers.push(block("credits_are_money", "Spend refused without exact approval, exact cap and one hero proof first."));
  }
  if (action === "record_item_outcome") {
    if (["submitted", "replied"].includes(String(payload.outcome || "")))
      blockers.push(block("external_submission_unrecorded", "Submitted is not an item outcome. Record the external submission with upload_proof binding batch_id, item_ids and submission_id in the same work slice, before reporting submitted to anyone."));
  }
  if (action === "completion_report") {
    if (/\b(submitted|applied)\b/i.test(text)
      && !/(proof\s*(id|record)|batch\s*(id)?\s*[:#]?\s*[0-9a-f-]{8,}|recorded (into|in) (dropimus|the order|this order)|evidence (lists|shows)|submission_id)/i.test(text))
      blockers.push(block("external_submission_unrecorded", "Submitted claim refused without a Dropimus proof or batch record reference. Record the external submission into its order in the same work slice first. Unrecorded equals not done."));
    const claimsDone = /\b(done|fixed|live|submitted|sent|applied|complete[d]?)\b/i.test(text);
    const evidence = /(https?:\/\/|commit|asset|sha256|read back|verified|observed|tests? \d+ of \d+|message id|transaction id|proof\s*(id|record)|recorded (into|in) (dropimus|the order))/i.test(text);
    if (claimsDone && !evidence)
      blockers.push(block("completion_without_proof", "Completion claim refused without evidence on the claim. Say unverified plainly."));
  }
  if (action === "operator_report") {
    if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text) || /\b(customer|buyer)\s+(name|email|document|brief)\s*:/i.test(text))
      blockers.push(block("customer_data_exposure", "Operator report must be redacted to order, slug, status, counts and money only."));
  }
  if (action === "public_copy" || action === "agent_output") blockers.push(...scanScarText(payload, { ...context, publicCopy: action === "public_copy" }));
  if (["prepare_batch", "agent_output", "public_copy", "set_status"].includes(action) && /\bFirstSeen\b|\bpublic-first\b|Nothing sends without/i.test(text))
    blockers.push(block("internal_strategy_buyer_surface", "Internal strategy or stale approval copy refused in buyer-visible text. Use plain submitted, ready, blocked and replaced language."));
  const unique = [...new Map(blockers.map((b) => [`${b.scarId}:${b.message}`, b])).values()];
  return { ok: unique.length === 0, blockers: unique, version: SCAR_LAYER_VERSION };
}

export function scarGateMessage(result) {
  return `SCAR gate blocked: ${result.blockers.map((b) => `[${b.scarId}] ${b.message}`).join(" ")}`;
}

export function scarLayerSummary() {
  const byCategory = {};
  for (const scar of SCAR_REGISTRY) byCategory[scar.category] = (byCategory[scar.category] || 0) + 1;
  return {
    version: SCAR_LAYER_VERSION,
    count: SCAR_REGISTRY.length,
    categories: SCAR_CATEGORIES,
    byCategory,
    acknowledgementRequired: true,
    rule: "A preventable mistake becomes a gate that runs where runtime enforcement exists. Manifest labels runtime, integration, test, review and manual_gate honestly; only runtime rows claim direct blocking. Blocked actions record scar id in Desk. Agent capacity is never removed as a penalty.",
    enforcementCounts: Object.fromEntries([...new Set(SCAR_REGISTRY.map((s) => s.enforcement))].map((kind) => [kind, SCAR_REGISTRY.filter((s) => s.enforcement === kind).length])),
    scars: SCAR_REGISTRY,
  };
}
