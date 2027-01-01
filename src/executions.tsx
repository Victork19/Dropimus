import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { PasswordInput } from './password-input'
import { clearPiiStorage, readExpiring, sweepExpiredPiiStorage, writeExpiring, PII_SESSION_TTL_MS } from './storage-privacy'
import { SCHOLARSHIP_COUNTS, shippedRoutesLabel, verifiedShippedLabel } from './scholarship-counts'
import { CustomSelect } from './custom-select'
import { BusySkeleton, DashboardSkeleton, PaymentSkeleton, QueueSkeleton, Sk } from './skeleton'
import { GridBackground } from './library-components'
import { GrainientBackground } from './grainient-background'
import { approvalCounts, approvalRecords, entryMatchesApprovalSearch, filterApprovalRecords, isCurrentApproval, type ApprovalFilter } from './approval-records.js'
import { attachedDocumentNames, dedupeApprovalOrders, dedupeLinkableDocuments, genuineNeedsInfo, needsInfoStorageKey, parseNeedsInfo } from './needs-info.js'
import { suppressDerivableNeedsFields } from './needs-info-policy.js'
import { evidenceSummary } from './evidence-summary.js'
import { waitingActionsFromOrders } from './waiting-actions.js'
import { LazyMotion, MotionConfig, m } from 'motion/react'
const loadMotionFeatures = () => import('./motion-features').then((mod) => mod.domAnimation)
import { Activity, Check, Copy, CircleCheck, CircleHelp, CircleUserRound, Clock3, Download, FileText, Layers3, LayoutGrid, LogOut, Plus, ReceiptText, RotateCcw, ShieldCheck, Target } from 'lucide-react'

const PlasmaOrb = lazy(() => import('./vendor/horizonx/plasma-orb'))

function SixDigitCode({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const inputs = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length: 6 }, (_, index) => /\d/.test(value[index] || '') ? value[index] : '')
  const focusBox = (index: number) => requestAnimationFrame(() => { const input = inputs.current[Math.max(0, Math.min(5, index))]; input?.focus(); input?.select() })
  const commit = (next: string[]) => onChange(next.map((digit) => digit || ' ').join('').trimEnd())
  const fillFrom = (index: number, raw: string) => {
    const incoming = raw.replace(/\D/g, '').slice(0, 6 - index)
    if (!incoming) { const next = [...digits]; next[index] = ''; commit(next); return }
    const next = [...digits]
    incoming.split('').forEach((digit, offset) => { next[index + offset] = digit })
    commit(next)
    focusBox(index + incoming.length)
  }
  const handleChange = (index: number, raw: string) => {
    const incoming = raw.replace(/\D/g, '')
    if (!incoming) { const next = [...digits]; next[index] = ''; commit(next); return }
    if (incoming.length === 2 && digits[index] && incoming[0] === digits[index] && index < 5) { fillFrom(index + 1, incoming[1]); return }
    fillFrom(index, incoming)
  }
  const handleKeyDown = (index: number, event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault(); const next = [...digits]; next[index - 1] = ''; commit(next); focusBox(index - 1)
    } else if (event.key === 'ArrowLeft' && index > 0) { event.preventDefault(); focusBox(index - 1) }
    else if (event.key === 'ArrowRight' && index < 5) { event.preventDefault(); focusBox(index + 1) }
    else if (event.key === 'Home') { event.preventDefault(); focusBox(0) }
    else if (event.key === 'End') { event.preventDefault(); focusBox(5) }
  }
  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault(); fillFrom(index, event.clipboardData.getData('text'))
  }
  return <fieldset className="login-code-field">
    <legend>6 digit code</legend>
    <div className="login-code-boxes">
      {digits.map((digit, index) => <input
        key={index}
        ref={(element) => { inputs.current[index] = element }}
        className="login-code-box"
        value={digit}
        onChange={(event) => handleChange(index, event.target.value)}
        onKeyDown={(event) => handleKeyDown(index, event)}
        onPaste={(event) => handlePaste(index, event)}
        onFocus={(event) => event.currentTarget.select()}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete={index === 0 ? 'one-time-code' : 'off'}
        aria-label={`Digit ${index + 1} of 6`}
        disabled={disabled}
        required
      />)}
    </div>
  </fieldset>
}
import { Mark } from './logo'
import { StatusPill } from './status-pill'
import { EXECUTION_NAMES, executionName } from './names'
import { CATEGORY_POSITIONING, DROPIMUS_PRINCIPLE, DROPIMUS_PROMISE, DROPIMUS_PROMISE_DETAIL, FLAGSHIP_DETAILS, FLAGSHIP_SLUGS, FLAGSHIP_UMBRELLA, PUBLIC_VOLUME_VALUE, WORK_STATES } from './positioning'
import './positioning.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'


type OfferScope = { id: string; name: string; kind: string; pilot?: boolean; upsell?: boolean; purchasable: boolean; quoteOnly?: boolean; renewable?: boolean; days: number; ngn: number; usd: number; display?: string; localDisplay?: string; chargeDisplay?: string; chargeCurrency?: string; displayCurrency?: string; indicative?: boolean; priceLabel?: string; priceType?: string; caps: Record<string, number>; floors?: Record<string, number> | null; buyerVolumeDisplay?: string; deliverable?: string; accessMode?: string; accessModeDetail?: string; accessDays?: number; recordCount?: number; shippedRecordCount?: number; capacity?: number; purchasePath?: string }
type OfferWindow = OfferScope
type Offer = {
  slug: string; rank: number; name: string; execution: string; outcome?: string; canonicalUrl?: string; shareUrl?: string; active?: boolean; availability?: { available?: boolean; purchasable: boolean; waitlist?: boolean; reason?: string; label: string; queueEtaLabel?: string | null; queueEtaHours?: number | null }; buyer: string; pain: string; scope: string
  pilotDisplay: string; depositDisplay: string; subDisplay: string; subNote: string; localDisplay?: string; chargeDisplay?: string; chargeCurrency?: string; displayCurrency?: string; indicative?: boolean
  category?: string; positioning?: string; scopes?: OfferScope[]; defaultScopeId?: string; accessModes?: { id: string; label: string; detail: string }[]; lowSupplyPolicy?: string; clockPolicy?: string
  windows?: OfferWindow[]; capText?: string; inputPack?: string[]; capacity?: { mode?: string; maxActiveSprints?: number; activeWindows?: number; demand?: number; queueEtaLabel?: string | null }
  flagship?: boolean; flagshipName?: string; umbrella?: string; cohort?: any; cohortState?: string; cohortPlaces?: any; promise?: string; neverPromise?: string[]; databaseRole?: string; intakeGate?: string; included: string[]; notIncluded: string[]; proof: string[]; youSupply: string; alternative?: string; bundle: boolean; saleMode?: string; contractVersion?: string; contractStages?: { id: string; label: string; definition: string }[]; zeroSubmittedAcknowledgement?: string; refundPolicy?: string
}

/* Four marketed executions. Paid Airdrop closed 31 Dec 2026; existing orders retain rights. Slugs/API paths stable. */
const OFFERS: Offer[] = [
  {"slug":"job-application-operator","rank":1,"name":"Job Search Sprint","execution":"3 days of focused job-search execution: roles researched, screened for fit, tailored and prepared through the sprint, with permitted public submissions and receipts where available. The agent keeps working through the window and your dashboard shows the actual work and proof. Submitted minimum is explicitly 0, permitted routes with receipts only.","buyer":"People pursuing matched roles without daily application fatigue","pain":"Everyone applying manually stops. Forms eat hours, deadlines pass, momentum dies.","scope":"Job Search Sprint, ₦5,000, 3 days. 3 days of focused job-search execution: roles researched, screened for fit, tailored and prepared through the sprint, with permitted public submissions and receipts where available. The agent keeps working through the window and your dashboard shows the actual work and proof. Submitted minimum is explicitly 0, permitted routes with receipts only.","pilotDisplay":"₦5,000","depositDisplay":"₦5,000","subDisplay":"₦5,000","subNote":"3-day sprint, agent works through the window, submitted minimum 0, clock after payment and complete accepted brief","included":["Roles researched and screened for fit","Applications tailored and prepared","Agent works through the full sprint","Permitted public submissions with receipts, submitted minimum 0","Evidence and status in your dashboard","Four agents, max 4 active executions across all categories"],"notIncluded":["Inventing experience or credentials","Applying outside your agreed target","Guaranteeing interviews or offers"],"proof":["Roles researched and screened","Recommended roles with fit notes","Applications prepared","Submission evidence received"],"youSupply":"Your CV or brief. Matched to ready public inventory, work starts immediately. Never password or OTP.","bundle":false,"alternative":"Open while capacity lasts, four agents, max 4 active executions.","windows":[{"id":"job-sprint-3d","name":"Job Search Sprint","kind":"sprint","pilot":true,"purchasable":true,"renewable":true,"days":3,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{},"floors":null,"buyerVolumeDisplay":"actual_counts_only","deliverable":"3 days of focused job-search execution: roles researched, screened for fit, tailored and prepared through the sprint, with permitted public submissions and receipts where available. The agent keeps working through the window and your dashboard shows the actual work and proof. Submitted minimum is explicitly 0, permitted routes with receipts only.","accessMode":"customer_account","display":"₦5,000","accessModeDetail":"Public no-login items are agent-submitted under your standing authorisation. Account items pause for you: sign in yourself, handle OTPs, review the prepared materials and submit those items. Never share your password or OTP."}],"capText":"Job Search Sprint, ₦5,000, 3 days: roles researched, screened, tailored and prepared through the sprint. Actual work and proof in your dashboard. Submitted minimum 0. Four agents, max 4 active executions.","inputPack":["target_role","target_location","experience_context"],"capacity":{"mode":"controlled_sprint","maxActiveSprints":4},"category":"Career applications","positioning":"Find relevant roles and prepare targeted applications.","scopes":[{"id":"job-sprint-3d","name":"Job Search Sprint","kind":"sprint","pilot":true,"purchasable":true,"renewable":true,"days":3,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{},"floors":null,"buyerVolumeDisplay":"actual_counts_only","deliverable":"3 days of focused job-search execution: roles researched, screened for fit, tailored and prepared through the sprint, with permitted public submissions and receipts where available. The agent keeps working through the window and your dashboard shows the actual work and proof. Submitted minimum is explicitly 0, permitted routes with receipts only.","accessMode":"customer_account","display":"₦5,000","accessModeDetail":"Public no-login items are agent-submitted under your standing authorisation. Account items pause for you: sign in yourself, handle OTPs, review the prepared materials and submit those items. Never share your password or OTP."}],"defaultScopeId":"job-sprint-3d","accessModes":[{"id":"public_form","label":"Public form","detail":"No customer login is needed. Agents submit permitted public no-login work under your standing authorisation; an explicit prohibition, CAPTCHA or restricted step pauses or replaces that item."},{"id":"customer_account","label":"Customer account required","detail":"Public no-login items are agent-submitted under your standing authorisation. Account items pause for you: sign in yourself, handle OTPs, review the prepared materials and submit those items. Never share your password or OTP."},{"id":"organisation_authorised","label":"Organisation authorised representative","detail":"Public no-login items are agent-submitted under your standing authorisation. An authorised representative approves declarations and restricted actions; Dropimus prepares the application and supporting documents."}],"lowSupplyPolicy":"The agent works through the full sprint and your dashboard shows the actual work and proof. Submitted minimum is 0: only permitted routes with buyer authorisation and a receipt count as submitted. Prepared, buyer-submitted and outreach sent are counted separately, never blended into submitted.","clockPolicy":"The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy."},
  {"slug":"scholarship-operator","rank":3,"name":"Scholarship Pursuit","execution":"Database only, or Full Access + Preparation Workflows: 90 days database access plus 10 qualifying preparation workflows over 14 days. Submitted cap 10, minimum explicitly 0, permitted routes with receipts only.","buyer":"Students and applicants pursuing personal education funding","pain":"Scholarships reward whoever finishes every application before every deadline. Most people stop.","scope":"Database only ₦4,900, or Full Access + Preparation Workflows ₦14,900","pilotDisplay":"₦14,900","depositDisplay":"₦14,900","subDisplay":"₦14,900","subNote":"database and bundle, submitted minimum 0, clock after payment and complete accepted brief","included":["Minimum 10 researched","Minimum 10 screened","Minimum 10 prepared","Submitted cap 10, minimum 0, permitted routes with receipts only","Evidence and status in your dashboard","Four agents, max 4 active executions across all categories"],"notIncluded":["Project or business funding, which belongs to Funding & Grant Pursuit","Ghostwriting your personal story or fabricating transcripts","Applying where you are not eligible","Guaranteeing an award"],"proof":["Scholarships researched and screened","Prioritised deadlines","Applications prepared","Submission evidence received"],"youSupply":"Your profile and brief. Matched to ready public inventory, work starts immediately. Never password or OTP.","bundle":false,"alternative":"Open while capacity lasts, four agents, max 4 active executions.","windows":[{"id":"scholarship-full-access-applications","name":"Scholarship Pursuit: Full Access + Preparation Workflows","kind":"execution_bundle","purchasable":true,"renewable":false,"days":14,"accessDays":90,"recordCount":SCHOLARSHIP_COUNTS.shippedRoutes,"shippedRecordCount":SCHOLARSHIP_COUNTS.shippedRoutes,"capacity":10,"purchasePath":"/scholarships","ngn":14900,"usd":12,"priceLabel":"₦14,900","display":"₦14,900","caps":{"researched":10,"screened":10,"prepared":10,"submitted":10},"floors":{"researched":10,"screened":10,"prepared":10,"submitted":0},"deliverable":"Inside your Scholarship Pursuit execution: 90 days access to ${shippedRoutesLabel} non-closed labelled scholarship routes (${verifiedShippedLabel} verified, strict core count live on the scholarships page), saved routes, plus a guaranteed minimum of 10 preparation workflows over 14 days, submitted minimum 0. Direct payment first, brief in dashboard, refund or reduced scope if fewer than 10 qualify after complete brief.","accessMode":"customer_account","accessModeDetail":"Public no-login items are agent-submitted under your standing authorisation. Account items pause for you: sign in yourself, handle OTPs, review the prepared materials and submit those items. Never share your password or OTP."}],"capText":"Database only ₦4,900. Full Access + Preparation Workflows ₦14,900: 90 days database access plus 10 qualifying preparation workflows over 14 days. Submitted minimum 0. Four agents, max 4 active executions.","inputPack":["study_level","intended_field","destination_countries","current_qualification","citizenship","english_test_status","documents_ready_status","constraints_or_none"],"capacity":{"mode":"controlled_sprint","maxActiveSprints":4},"category":"Personal education funding","positioning":"Discover relevant scholarships and prepare applications.","scopes":[{"id":"scholarship-full-access-applications","name":"Scholarship Pursuit: Full Access + Preparation Workflows","kind":"execution_bundle","purchasable":true,"renewable":false,"days":14,"accessDays":90,"recordCount":SCHOLARSHIP_COUNTS.shippedRoutes,"shippedRecordCount":SCHOLARSHIP_COUNTS.shippedRoutes,"capacity":10,"purchasePath":"/scholarships","ngn":14900,"usd":12,"priceLabel":"₦14,900","display":"₦14,900","caps":{"researched":10,"screened":10,"prepared":10,"submitted":10},"floors":{"researched":10,"screened":10,"prepared":10,"submitted":0},"deliverable":"Inside your Scholarship Pursuit execution: 90 days access to ${shippedRoutesLabel} non-closed labelled scholarship routes (${verifiedShippedLabel} verified, strict core count live on the scholarships page), saved routes, plus a guaranteed minimum of 10 preparation workflows over 14 days, submitted minimum 0. Direct payment first, brief in dashboard, refund or reduced scope if fewer than 10 qualify after complete brief.","accessMode":"customer_account","accessModeDetail":"Public no-login items are agent-submitted under your standing authorisation. Account items pause for you: sign in yourself, handle OTPs, review the prepared materials and submit those items. Never share your password or OTP."}],"defaultScopeId":"scholarship-full-access-applications","accessModes":[{"id":"public_form","label":"Public form","detail":"No customer login is needed. Agents submit permitted public no-login work under your standing authorisation; an explicit prohibition, CAPTCHA or restricted step pauses or replaces that item."},{"id":"customer_account","label":"Customer account required","detail":"Public no-login items are agent-submitted under your standing authorisation. Account items pause for you: sign in yourself, handle OTPs, review the prepared materials and submit those items. Never share your password or OTP."},{"id":"organisation_authorised","label":"Organisation authorised representative","detail":"Public no-login items are agent-submitted under your standing authorisation. An authorised representative approves declarations and restricted actions; Dropimus prepares the application and supporting documents."}],"lowSupplyPolicy":"The agent works through the full sprint and your dashboard shows the actual work and proof. Submitted minimum is 0: only permitted routes with buyer authorisation and a receipt count as submitted. Prepared, buyer-submitted and outreach sent are counted separately, never blended into submitted.","clockPolicy":"The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy."},
  {"slug":"client-acquisition-operator","rank":2,"name":"Client Acquisition Sprint","execution":"3 days of focused client-acquisition execution: prospects researched, qualified and personalised outreach prepared through the sprint, with documented outreach where permitted. The agent keeps working through the window and your dashboard shows the actual work and proof. Outreach sent minimum is explicitly 0, authorised channel with delivery records, never counted as applications submitted.","buyer":"Businesses and freelancers who need a worked client pipeline","pain":"Prospecting stops the moment delivery gets busy, so pipeline dies in cycles.","scope":"Client Acquisition Sprint, ₦5,000, 3 days. 3 days of focused client-acquisition execution: prospects researched, qualified and personalised outreach prepared through the sprint, with documented outreach where permitted. The agent keeps working through the window and your dashboard shows the actual work and proof. Outreach sent minimum is explicitly 0, authorised channel with delivery records, never counted as applications submitted.","pilotDisplay":"₦5,000","depositDisplay":"₦5,000","subDisplay":"₦5,000","subNote":"3-day sprint, agent works through the window, submitted minimum 0, clock after payment and complete accepted brief","included":["Prospects researched and qualified","Personalisation notes and contact-ready outreach prepared","Agent works through the full sprint","Documented outreach where permitted, outreach sent minimum 0","Evidence and status in your dashboard","Four agents, max 4 active executions across all categories"],"notIncluded":["Spam blasts or bought lists","Promising clients or revenue","Discounting in your name without approval"],"proof":["Prospects qualified","Messages prepared and approved","Delivery record","Replies received"],"youSupply":"Required before hunting begins: service offer, ideal client, target market, proof and pricing. The only execution that needs your data first. Never email passwords.","bundle":false,"alternative":"Open while capacity lasts, four agents, max 4 active executions.","windows":[{"id":"client-sprint-3d","name":"Client Acquisition Sprint","kind":"sprint","pilot":true,"purchasable":true,"renewable":true,"days":3,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{},"floors":null,"buyerVolumeDisplay":"actual_counts_only","deliverable":"3 days of focused client-acquisition execution: prospects researched, qualified and personalised outreach prepared through the sprint, with documented outreach where permitted. The agent keeps working through the window and your dashboard shows the actual work and proof. Outreach sent minimum is explicitly 0, authorised channel with delivery records, never counted as applications submitted.","accessMode":"organisation_authorised","display":"₦5,000","accessModeDetail":"Public no-login items are agent-submitted under your standing authorisation. An authorised representative approves declarations and restricted actions; Dropimus prepares the application and supporting documents."}],"capText":"Client Acquisition Sprint, ₦5,000, 3 days: prospects researched, qualified and personalised outreach prepared through the sprint. Actual work and proof in your dashboard. Outreach sent minimum 0. Four agents, max 4 active executions.","inputPack":["service_offered","ideal_client","target_market","proof_or_assets","offer_pricing","channel","exclusions"],"capacity":{"mode":"controlled_sprint","maxActiveSprints":4},"category":"Client pipeline","positioning":"Find potential customers and help businesses start conversations.","scopes":[{"id":"client-sprint-3d","name":"Client Acquisition Sprint","kind":"sprint","pilot":true,"purchasable":true,"renewable":true,"days":3,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{},"floors":null,"buyerVolumeDisplay":"actual_counts_only","deliverable":"3 days of focused client-acquisition execution: prospects researched, qualified and personalised outreach prepared through the sprint, with documented outreach where permitted. The agent keeps working through the window and your dashboard shows the actual work and proof. Outreach sent minimum is explicitly 0, authorised channel with delivery records, never counted as applications submitted.","accessMode":"organisation_authorised","display":"₦5,000","accessModeDetail":"Public no-login items are agent-submitted under your standing authorisation. An authorised representative approves declarations and restricted actions; Dropimus prepares the application and supporting documents."}],"defaultScopeId":"client-sprint-3d","accessModes":[{"id":"public_form","label":"Public form","detail":"No customer login is needed. Agents submit permitted public no-login work under your standing authorisation; an explicit prohibition, CAPTCHA or restricted step pauses or replaces that item."},{"id":"customer_account","label":"Customer account required","detail":"Public no-login items are agent-submitted under your standing authorisation. Account items pause for you: sign in yourself, handle OTPs, review the prepared materials and submit those items. Never share your password or OTP."},{"id":"organisation_authorised","label":"Organisation authorised representative","detail":"Public no-login items are agent-submitted under your standing authorisation. An authorised representative approves declarations and restricted actions; Dropimus prepares the application and supporting documents."}],"lowSupplyPolicy":"The agent works through the full sprint and your dashboard shows the actual work and proof. Submitted minimum is 0: only permitted routes with buyer authorisation and a receipt count as submitted. Prepared, buyer-submitted and outreach sent are counted separately, never blended into submitted.","clockPolicy":"The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy."},
  {"slug":"grant-hunter-operator","rank":4,"name":"Funding & Grant Pursuit","execution":"3 days: guaranteed minimum 5 funding opportunities researched, 2 eligibility-screened and 1 application draft pack prepared; agents work toward caps of 20, 8 and 2. Submitted cap 2, minimum explicitly 0, permitted routes with receipts only.","buyer":"Founders, projects, businesses and nonprofits pursuing grant funding","pain":"Grant money exists. Finding fit, proving eligibility and finishing before deadlines is the whole job.","scope":"3-Day Funding Sprint, ₦5,000, 3 days. 3 days: guaranteed minimum 5 funding opportunities researched, 2 eligibility-screened and 1 application draft pack prepared; agents work toward caps of 20, 8 and 2. Submitted cap 2, minimum explicitly 0, permitted routes with receipts only.","pilotDisplay":"₦5,000","depositDisplay":"₦5,000","subDisplay":"₦5,000","subNote":"3-day sprint, agent works through the window, submitted minimum 0, clock after payment and complete accepted brief","included":["Minimum 5 researched","Minimum 2 screened","Minimum 1 prepared","Submitted cap 2, minimum 0, permitted routes with receipts only","Evidence and status in your dashboard","Four agents, max 4 active executions across all categories"],"notIncluded":["Personal scholarships or study funding, which belongs to Scholarship Pursuit","Inventing impact, budgets, traction or registration","Applying where you are not eligible","Guaranteeing an award"],"proof":["Grants researched and screened","Eligibility record","Applications prepared","Submission evidence received"],"youSupply":"Your project brief. Matched to ready public inventory, work starts immediately.","bundle":false,"alternative":"Open while capacity lasts, four agents, max 4 active executions.","windows":[{"id":"grant-sprint-3d","name":"Funding & Grant Pursuit","kind":"sprint","pilot":true,"purchasable":false,"renewable":false,"days":3,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{"researched":20,"screened":8,"prepared":2,"submitted":2},"floors":{"researched":5,"screened":2,"prepared":1,"submitted":0},"deliverable":"3 days: guaranteed minimum 5 funding opportunities researched, 2 eligibility-screened and 1 application draft pack prepared; agents work toward caps of 20, 8 and 2. Submitted cap 2, minimum explicitly 0, permitted routes with receipts only.","accessMode":"organisation_authorised","display":"₦5,000","accessModeDetail":"Public no-login items are agent-submitted under your standing authorisation. An authorised representative approves declarations and restricted actions; Dropimus prepares the application and supporting documents."}],"capText":"3-Day Funding Sprint, ₦5,000: 3 days: guaranteed minimum 5 funding opportunities researched, 2 eligibility-screened and 1 application draft pack prepared; agents work toward caps of 20, 8 and 2. Submitted cap 2, minimum explicitly 0, permitted routes with receipts only. Four agents, max 4 active executions.","inputPack":["applicant_type","funding_purpose","sector","operating_country"],"capacity":{"mode":"controlled_sprint","maxActiveSprints":4},"category":"Project and business funding","positioning":"Find funding opportunities and prepare funding applications.","scopes":[{"id":"grant-sprint-3d","name":"Funding & Grant Pursuit","kind":"sprint","pilot":true,"purchasable":false,"renewable":false,"days":3,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{"researched":20,"screened":8,"prepared":2,"submitted":2},"floors":{"researched":5,"screened":2,"prepared":1,"submitted":0},"deliverable":"3 days: guaranteed minimum 5 funding opportunities researched, 2 eligibility-screened and 1 application draft pack prepared; agents work toward caps of 20, 8 and 2. Submitted cap 2, minimum explicitly 0, permitted routes with receipts only.","accessMode":"organisation_authorised","display":"₦5,000","accessModeDetail":"Public no-login items are agent-submitted under your standing authorisation. An authorised representative approves declarations and restricted actions; Dropimus prepares the application and supporting documents."}],"defaultScopeId":"grant-sprint-3d","accessModes":[{"id":"public_form","label":"Public form","detail":"No customer login is needed. Agents submit permitted public no-login work under your standing authorisation; an explicit prohibition, CAPTCHA or restricted step pauses or replaces that item."},{"id":"customer_account","label":"Customer account required","detail":"Public no-login items are agent-submitted under your standing authorisation. Account items pause for you: sign in yourself, handle OTPs, review the prepared materials and submit those items. Never share your password or OTP."},{"id":"organisation_authorised","label":"Organisation authorised representative","detail":"Public no-login items are agent-submitted under your standing authorisation. An authorised representative approves declarations and restricted actions; Dropimus prepares the application and supporting documents."}],"lowSupplyPolicy":"The agent works through the full sprint and your dashboard shows the actual work and proof. Submitted minimum is 0: only permitted routes with buyer authorisation and a receipt count as submitted. Prepared, buyer-submitted and outreach sent are counted separately, never blended into submitted.","clockPolicy":"The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy."},
  {"slug":"airdrop-hunting-operator","rank":5,"name":"Airdrop Eligibility & Monitoring","execution":"Closed to new buyers. Existing orders keep their rights.","buyer":"","pain":"","scope":"Closed. Existing orders keep their rights.","pilotDisplay":"Closed","depositDisplay":"Closed","subDisplay":"Closed","subNote":"Closed to new buyers","included":[],"notIncluded":[],"proof":[],"youSupply":"","bundle":false,"windows":[],"scopes":[],"inputPack":[],"availability":{"purchasable":false,"waitlist":false,"label":"Closed"}},
]

/* Stale-fallback guard: the bundled catalogue is identity and copy only.
   Scopes, prices and checkout appear only after the live catalogue
   verifies, so a failed fetch can never sell yesterday's structure. */
const FALLBACK_OFFERS: Offer[] = OFFERS.map((offer) => ({
  // counts come from scholarship-counts.ts; fallback scopes are stripped below
  ...offer,
  pilotDisplay: 'Live scopes and prices',
  depositDisplay: 'Live scopes and prices',
  subDisplay: 'Live scopes and prices',
  scopes: [],
  windows: [],
  availability: { purchasable: false, label: 'Checking live catalogue' },
}))

function normalizeOffer(offer: Offer): Offer {
  const included = offer.included?.length ? offer.included : [
    'Set up once from what you supply',
    'Worked daily across your operating window',
    'Prepared, submitted and completed shown separately',
    'Replies and responses tracked',
    'Evidence recorded for submitted and completed work',
  ]
  const proof = offer.proof?.length ? offer.proof : [
    'Work prepared, with dates',
    'Restricted-step decisions recorded',
    'Submissions and replies received',
    'Next actions queued',
  ]
  const notIncluded = offer.notIncluded?.length ? offer.notIncluded : [
    'Restricted, signing, spending or outside-brief action without your decision',
    'Inventing facts, documents or credentials',
    'Guaranteeing a result nobody can guarantee',
  ]
  return { ...offer,
    buyer: offer.buyer || 'Anyone who wants this execution worked daily',
    pain: offer.pain || offer.execution,
    included, proof, notIncluded,
    youSupply: offer.youSupply || 'What you are pursuing, your profile or list, and the boundaries the AI agent must respect.',
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '')
const api = (path: string) => API_BASE + path
sweepExpiredPiiStorage()
const cleanRef = (value: string | null | undefined) => {
  const ref = String(value || '').trim().slice(0, 64)
  return /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(ref) ? ref : ''
}
const attributionRef = () => {
  try {
    const fromSearch = cleanRef(new URLSearchParams(window.location.search).get('ref'))
    const fromHash = cleanRef(new URLSearchParams(window.location.hash.split('?')[1] || '').get('ref'))
    const ref = fromSearch || fromHash || cleanRef(localStorage.getItem('drp_attribution_ref'))
    if (ref) localStorage.setItem('drp_attribution_ref', ref)
    return ref
  } catch { return '' }
}
const shareRef = () => {
  const existing = attributionRef()
  if (existing) return existing
  try {
    const stored = cleanRef(localStorage.getItem('drp_share_ref'))
    if (stored) return stored
  } catch { /* storage unavailable */ }
  const generated = `share-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`
  try { localStorage.setItem('drp_share_ref', generated) } catch { /* storage unavailable */ }
  return generated
}
const canonicalExecutionUrl = (offer: Offer, source?: string) => {
  const host = window.location.hostname
  const base = host === 'dropimus.com' || host.endsWith('.dropimus.com')
    ? `https://dropimus.com/executions/${offer.slug}`
    : `${window.location.origin}/executions/${offer.slug}`
  const params = new URLSearchParams()
  const ref = attributionRef()
  if (ref) params.set('ref', ref)
  if (source) params.set('source', source)
  return params.toString() ? `${base}?${params.toString()}` : base
}
const recordExecutionEvent = (type: 'share' | 'view', offer: Offer, ref: string) => {
  void fetch(api('/api/executions/event'), {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type, slug: offer.slug, ref, source: 'web' }),
  }).catch(() => undefined)
}
function ShareExecution({ offer, compact = false }: { offer: Offer; compact?: boolean }) {
  const [message, setMessage] = useState('')
  const share = async () => {
    const ref = shareRef()
    const url = `${canonicalExecutionUrl(offer).split('?')[0]}?ref=${encodeURIComponent(ref)}`
    try {
      if (navigator.share) {
        await navigator.share({ title: `${offer.name} execution`, text: 'Execution over a paid period, with approval and evidence.', url })
        recordExecutionEvent('share', offer, ref)
        setMessage('Shared.')
        return
      }
      throw new Error('native-share-unavailable')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(url)
        recordExecutionEvent('share', offer, ref)
        setMessage('Link copied.')
      } catch { setMessage(url) }
    }
  }
  return <span className={`share-execution${compact ? ' share-execution--compact' : ''}`}>
    <button type="button" className="share-icon-button" onClick={() => void share()} aria-label={`Share ${offer.name} execution`} title="Share execution"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg></button>
    {message && <small role="status">{message}</small>}
  </span>
}

function useMotion(hash: string) {
  useEffect(() => {
    document.querySelectorAll('.scroll-reveal').forEach(el=>el.classList.add('is-in'))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.registerPlugin(ScrollTrigger)
    /* Mobile URL bar show/hide must not refresh pins mid-scroll: that
       refresh was a visible jump in the process stage (Victor, 29 Dec). */
    ScrollTrigger.config({ ignoreMobileResize: true })
    gsap.ticker.lagSmoothing(500, 33)
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.from('.executions-nav', { y: -12, opacity: .72, duration: .55 })
        .from('.execution-hero-copy > *', { y: 24, opacity: .72, duration: .75, stagger: .08 }, '-=.3')
      /* No hero pin (Victor, 29 Dec 2026): pinning inserted a dead
         scroll stretch and a white gap before the next section.
         The hero simply scrolls away over its Grainient field. */
      gsap.to('.scroll-progress span', { scaleX: 1, ease: 'none',
        scrollTrigger: { start: 0, end: 'max', scrub: .3 } })
      gsap.utils.toArray<HTMLElement>('.scroll-reveal').forEach(el => {
        gsap.from(el, { y: 64, opacity: 0, duration: 1.05, ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 88%' } })
      })
      /* Supplied execution images stay untransformed. Parallax scale cropped
         the Airdrop parachute on Victor's phone despite object-fit contain. */
      gsap.utils.toArray<HTMLElement>('.op-word').forEach(word => {
        gsap.from(word, { x: -70, opacity: 0, duration: 1, ease: 'power3.out',
          scrollTrigger: { trigger: word.closest('.op-row'), start: 'top 72%' } })
      })
      gsap.fromTo('.approval-doc', { rotate: 2.2, y: 50 }, { rotate: -1.2, y: -30, ease: 'none',
        scrollTrigger: { trigger: '.approval-scene', start: 'top bottom', end: 'bottom top', scrub: 1 } })
      if (document.querySelector('.guardrail-giant')) gsap.to('.guardrail-giant', { xPercent: -18, ease: 'none',
        scrollTrigger: { trigger: '.execution-guardrail', start: 'top bottom', end: 'bottom top', scrub: 1 } })
      gsap.utils.toArray<HTMLElement>('.execution-tile').forEach((row, i) => {
        gsap.from(row, { y: 36, opacity: 0, duration: .8, delay: (i % 5) * .06, ease: 'power3.out',
          scrollTrigger: { trigger: row, start: 'top 94%' } })
      })
    })
    const refresh = window.setTimeout(() => ScrollTrigger.refresh(), 350)
    return () => { window.clearTimeout(refresh); ctx.revert() }
  },[hash])
}

function ExecutionShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [mastheadScrolled, setMastheadScrolled] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    const onPointer = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('.executions-nav')) setMenuOpen(false) }
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        setMastheadScrolled(window.scrollY > 28)
      })
    }
    onScroll()
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])
  // Cross-domain navigation (Victor, 28 Dec 2026): on app.dropimus.com
  // relative links stay trapped in dashboard mode, because the app host
  // renders the dashboard for every path. Marketing links must be
  // absolute to dropimus.com; dashboard links absolute to the app host.
  // Local preview keeps relative links so it stays testable.
  const host = window.location.hostname
  const onDropimus = host === 'dropimus.com' || host.endsWith('.dropimus.com')
  const site = onDropimus ? 'https://dropimus.com' : ''
  const app = onDropimus ? 'https://app.dropimus.com' : ''
  const onDashboard = host === 'app.dropimus.com' || window.location.hash.startsWith('#/dashboard')
  const logout = async () => {
    try { await fetch(api('/api/executions/account/logout'), { method: 'POST', credentials: 'include', headers: { 'x-dropimus-buyer': '1' } }) } catch { /* still leave */ }
    clearPiiStorage()
    window.location.assign(`${app}/`)
  }
  const item = (href: string, num: string, label: string, cta = false) => (
    <a key={label} className={cta ? 'nav-cta' : undefined} href={href} tabIndex={menuOpen ? 0 : -1}><small>{num}</small>{label}</a>
  )
  return <div className="executions-shell"><div className="scroll-progress" aria-hidden="true"><span /></div>
    <header className={`nav executions-nav ${menuOpen ? 'nav-open' : ''} ${mastheadScrolled ? 'nav-scrolled' : ''}`}>
      <a className="brand" href={`${site}/`} aria-label="Dropimus home"><Mark tone="light" /><span className="brand-word">Dropimus</span></a>
      <nav className="masthead-inline" aria-label="Primary">
        <a href={`${site}/executions/`}>Executions</a>
        <a href={`${site}/#how`}>How it works</a>
        <a href={`${app}/`}>Dashboard</a>
      </nav>
      <div className="masthead-actions">
        <button className="nav-menu-btn" aria-expanded={menuOpen} aria-controls="masthead-menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen((v) => !v)}><span className="menu-word">{menuOpen ? 'CLOSE' : 'MENU'}</span><span className="menu-divider" aria-hidden="true" /><span className="menu-lines" aria-hidden="true"><i /><i /></span></button>
      </div>
      <nav className="nav-links" id="masthead-menu" aria-label="Main navigation" aria-hidden={!menuOpen} onClick={() => setMenuOpen(false)}>
        {item(`${site}/`, '01', 'Home')}
        {item(`${site}/executions/`, '02', 'Executions')}
        {item(`${site}/#how`, '03', 'How it works')}
        {item(`${app}/`, '04', 'Dashboard')}
        {item(`${site}/contact`, '05', 'Contact')}
        {item(`${site}/privacy`, '06', 'Privacy')}
        {item(`${site}/terms`, '07', 'Terms')}
        {item(`${site}/refunds`, '08', 'Refunds')}
        {item(`${site}/data-methodology`, '09', 'Data methodology')}
        {onDashboard && <button type="button" className="nav-logout" tabIndex={menuOpen ? 0 : -1} onClick={(e) => { e.stopPropagation(); void logout() }}><small>10</small>Logout</button>}
      </nav>
    </header>
    {children}
    <footer className="ledger-footer ledger-footer--simple">
      <a className="brand" href={`${site}/`} aria-label="Dropimus home"><Mark tone="light" /><span className="brand-word">Dropimus</span></a>
      <nav aria-label="Footer">
        <a href={`${site}/executions/`}>Executions</a>
        <a href={`${app}/`}>Dashboard</a>
        <a href={`${site}/privacy`}>Privacy</a>
        <a href={`${site}/terms`}>Terms</a>
        <a href={`${site}/refunds`}>Refunds</a>
        <a href={`${site}/csv-licence`}>CSV licence</a>
        <a href={`${site}/data-methodology`}>Data methodology</a>
        <a href={`${site}/contact`}>Contact</a>
        <a href="mailto:contact@dropimus.com">contact@dropimus.com</a>
      </nav>
      <span>© 2026 Dropimus</span>
    </footer>
  </div>
}


/* Buyer app shell (Victor, 28 Dec 2026): app.dropimus.com is a separate
   product surface like Desk. Own sidebar/header/navigation, no landing
   masthead, no AI agent Ledger footer, no marketing sections. */
type DashboardPageId = 'overview' | 'pursuit' | 'approvals' | 'evidence' | 'activity' | 'marketplace' | 'account'
const DASHBOARD_NAV: { id: DashboardPageId; label: string; icon: 'grid' | 'target' | 'shield' | 'doc' | 'activity' | 'plus' | 'user' }[] = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'pursuit', label: 'Pursuit', icon: 'target' },
  { id: 'approvals', label: 'Decisions', icon: 'shield' },
  { id: 'evidence', label: 'Evidence', icon: 'doc' },
  { id: 'marketplace', label: 'Buy more', icon: 'plus' },
]
const DASHBOARD_SECONDARY_NAV: { id: DashboardPageId; label: string; icon: 'activity' | 'user' }[] = [
  { id: 'activity', label: 'Activity', icon: 'activity' },
  { id: 'account', label: 'Account', icon: 'user' },
]
const DASHBOARD_MOBILE_NAV: { id: DashboardPageId; label: string; icon: 'grid' | 'target' | 'shield' | 'doc' | 'user' }[] = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'pursuit', label: 'Pursuit', icon: 'target' },
  { id: 'approvals', label: 'Decisions', icon: 'shield' },
  { id: 'evidence', label: 'Evidence', icon: 'doc' },
  { id: 'account', label: 'Account', icon: 'user' },
]
function BuyerAppShell({ children, route, page = 'overview' }: { children: React.ReactNode; route: 'dashboard' | 'setup'; page?: DashboardPageId }) {
  const host = window.location.hostname
  const site = host.endsWith('dropimus.com') ? 'https://dropimus.com' : ''
  const [authed, setAuthed] = useState<boolean | null>(route === 'dashboard' ? null : false)
  const [approvalCount, setApprovalCount] = useState(0)
  useEffect(() => { const onCount = (event: Event) => setApprovalCount(Number((event as CustomEvent).detail) || 0); window.addEventListener('dropimus-approvals', onCount); return () => window.removeEventListener('dropimus-approvals', onCount) }, [])
  useEffect(() => {
    const onAuth = (event: Event) => setAuthed((event as CustomEvent).detail as boolean | null)
    window.addEventListener('dropimus-auth', onAuth)
    return () => window.removeEventListener('dropimus-auth', onAuth)
  }, [])
  const showNav = route === 'dashboard' && authed === true
  return <div className="buyer-app">
    <GrainientBackground className="dashboard-grainient" variant="light" />
    <header className="cmd-bar">
      <a className="cmd-brand" href="#/dashboard/overview" aria-label="Dropimus app home"><Mark tone="dark" /><span>Dropimus<small>APP</small></span></a>
      {showNav ? <nav className="cmd-links" aria-label="Dashboard">
        {DASHBOARD_NAV.map((item) => <m.a key={item.id} href={`#/dashboard/${item.id}`} className={page === item.id ? 'active' : ''} aria-current={page === item.id ? 'page' : undefined} whileTap={{ scale: 0.97 }} transition={{ duration: 0.16 }}><CmdIcon name={item.icon} /><span>{item.label}</span>{item.id === 'approvals' && approvalCount > 0 && <b className="cmd-nav-count" aria-label={`${approvalCount} decisions waiting`}>{approvalCount}</b>}</m.a>)}
        <details className="cmd-account-menu">
          <summary className={DASHBOARD_SECONDARY_NAV.some((item) => item.id === page) ? 'active' : ''}><CmdIcon name="user" /><span>Account</span></summary>
          <div className="cmd-account-menu-panel">
            {DASHBOARD_SECONDARY_NAV.map((item) => <a key={item.id} href={`#/dashboard/${item.id}`} className={page === item.id ? 'active' : ''} aria-current={page === item.id ? 'page' : undefined}><CmdIcon name={item.icon} /><span>{item.label}</span>{item.id === 'approvals' && approvalCount > 0 && <b className="cmd-nav-count" aria-label={`${approvalCount} decisions waiting`}>{approvalCount}</b>}</a>)}
            <a href={`${site}/contact`} target="_blank" rel="noopener noreferrer"><CmdIcon name="help" /><span>Help</span></a>
          </div>
        </details>
      </nav> : authed === null ? <nav className="cmd-links cmd-links--skeleton" aria-hidden="true">{DASHBOARD_NAV.map((item) => <span key={item.id} className="cmd-nav-skeleton" />)}</nav> : <nav className="cmd-links cmd-links--quiet" aria-label="Account help"><a href={`${site}/contact`} target="_blank" rel="noopener noreferrer"><CmdIcon name="help" /><span>Help</span></a></nav>}
    </header>
    <div className="buyer-app-main">{children}</div>
    {showNav && <nav className="cmd-bottom-nav" aria-label="Dashboard mobile">
      {DASHBOARD_MOBILE_NAV.map((item) => <m.a key={item.id} href={`#/dashboard/${item.id}`} className={page === item.id ? 'active' : ''} aria-current={page === item.id ? 'page' : undefined} whileTap={{ scale: 0.97 }} transition={{ duration: 0.16 }}><CmdIcon name={item.icon} /><span>{item.label}</span>{item.id === 'approvals' && approvalCount > 0 && <b className="cmd-nav-count" aria-label={`${approvalCount} decisions waiting`}>{approvalCount}</b>}</m.a>)}
    </nav>}
  </div>
}

/* Payment return is a transaction receipt, not a second dashboard:
   compact header, no landing footer, then straight to the app. */
function PaymentShell({ children }: { children: React.ReactNode }) {
  const host = window.location.hostname
  const site = host.endsWith('dropimus.com') ? 'https://dropimus.com' : ''
  return <div className="payment-shell">
    <GrainientBackground className="page-grainient" variant="light" />
    <header className="payment-shell-bar">
      <a className="cmd-brand payment-brand" href="https://app.dropimus.com/" aria-label="Dropimus app home"><Mark tone="light" /><span>Dropimus<small>APP</small></span></a>
      <a className="payment-dashboard-cta" href="https://app.dropimus.com/">Log in to dashboard</a>
    </header>
    {children}
  </div>
}

function path0(hash: string) { const p = hash.replace(/^#/, '').split('?')[0] || '/'; return p.startsWith('/execution/') || p.startsWith('/outcome/') || p.startsWith('/start/') || p === '/status' || p === '/AI agent' || p.startsWith('/dashboard') || p === '/setup' ? p : 'home' }

export function ExecutionsPage({ mode = 'catalog' }: { mode?: 'landing' | 'catalog' | 'dashboard' } = {}) {
  const [hash, setHash] = useState(window.location.hash || (mode === 'dashboard' ? '#/dashboard' : '#/'))
  const [offers, setOffers] = useState(FALLBACK_OFFERS.map(normalizeOffer))
  const [currencyNote, setCurrencyNote] = useState('One 3-day sprint. Price and charge currency are verified from your country in the live catalogue before checkout.')
  useEffect(() => { try { const promo = new URLSearchParams(window.location.search).get('promo') || new URLSearchParams(window.location.hash.split('?')[1] || '').get('promo'); if (promo) { localStorage.setItem('drp_promo', promo.trim().toUpperCase().slice(0, 32)); localStorage.setItem('drp_promo_saved_at', String(Date.now())) } } catch { /* storage unavailable */ } }, [])
  useEffect(() => { const onHash = () => setHash(window.location.hash || '#/'); window.addEventListener('hashchange', onHash); return () => window.removeEventListener('hashchange', onHash) }, [])
  const [offersLoaded, setOffersLoaded] = useState(false)
  const [offersError, setOffersError] = useState('')
  useEffect(() => {
    attributionRef()
    const executionSlug = window.location.pathname.match(/^\/executions\/([a-z0-9][a-z0-9-]{2,63})\/?$/)?.[1]
    const load = executionSlug
      ? fetch(api(`/api/executions/executions/${executionSlug}`)).then(async (r) => {
          const data = await r.json().catch(() => ({}))
          if (!data.offer) throw new Error(data.error || 'Execution unavailable.')
          setCurrencyNote(data.note || currencyNote)
          setOffers([normalizeOffer({ ...OFFERS.find((offer) => offer.slug === executionSlug), ...data.offer } as Offer)])
          recordExecutionEvent('view', data.offer as Offer, attributionRef())
        })
      : fetch(api('/api/executions/offers')).then(async (r) => {
          const data = await r.json().catch(() => ({}))
          if (!r.ok || !Array.isArray(data.offers)) throw new Error('Live executions could not be loaded.')
          setCurrencyNote(data.note)
          setOffers(data.offers.map((offer: Offer) => normalizeOffer({ ...OFFERS.find((item) => item.slug === offer.slug), ...offer } as Offer)))
        })
    load.then(() => { setOffersLoaded(true); setOffersError('') })
      .catch(() => { setOffersLoaded(true); setOffersError('Live catalogue could not be verified, so scopes, prices and checkout are hidden rather than showing stale structure. Refresh to try again.') })
  }, [])
  const motionKey = path0(hash)
  useMotion(motionKey)
  /* Route scroll and focus (Victor bug, 28 Dec 2026): hash routes
     must land at the top of the new page. Without this the browser
     keeps the catalog scroll position and the shorter intake page
     opens at the footer. Section anchors keep smooth scrolling. */
  const firstRoute = useRef(true)
  useEffect(() => { try { window.history.scrollRestoration = 'manual' } catch { /* older browser */ } }, [])
  useEffect(() => {
    const section = hash.match(/#(executions|executions|how|contact|demo|story|start)$/)?.[1]
    if (section) {
      firstRoute.current = false
      const timer = window.setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
      return () => window.clearTimeout(timer)
    }
    const isFirst = firstRoute.current
    firstRoute.current = false
    /* GSAP pin cleanup and ScrollTrigger.refresh can re-assert the
       old scroll position a few hundred ms after the route swap.
       Hold the top briefly, but yield instantly to real user intent. */
    let userIntent = false
    const markIntent = () => { userIntent = true }
    window.addEventListener('wheel', markIntent, { passive: true, once: true })
    window.addEventListener('touchmove', markIntent, { passive: true, once: true })
    window.addEventListener('keydown', markIntent, { once: true })
    const timers = [0, 60, 220, 460, 900].map((delay) => window.setTimeout(() => {
      if (userIntent && !isFirst && mode !== 'dashboard') return
      window.scrollTo(0, 0)
      if (delay === 460) {
        const heading = document.querySelector<HTMLElement>('main h1')
        if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }) }
        window.scrollTo(0, 0)
      }
    }, delay))
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      window.removeEventListener('wheel', markIntent)
      window.removeEventListener('touchmove', markIntent)
      window.removeEventListener('keydown', markIntent)
    }
  }, [hash])
  const navigate = (next: string) => {
    if (window.location.hash === next) {
      // The URL may already carry the target hash because a flow
      // rewrote it with replaceState (create-password success did
      // exactly this). React state still has to move, or the click
      // appears to do nothing.
      setHash(next)
      window.scrollTo(0, 0)
      return
    }
    window.location.hash = next
  }
  const rawPath = hash.replace(/^#/, '').split('?')[0] || (mode === 'dashboard' ? '/dashboard' : '/')
  const host = window.location.hostname
  const isMarketingHost = host === 'dropimus.com' || host === 'www.dropimus.com'
  const isAppRoute = mode === 'dashboard' || rawPath.startsWith('/dashboard') || rawPath === '/setup'
  // Marketing-host dashboard/setup hash routes belong to the app host.
  useEffect(() => {
    if (isMarketingHost && (rawPath.startsWith('/dashboard') || rawPath === '/setup')) {
      window.location.replace(`https://app.dropimus.com/${window.location.hash}`)
    }
  }, [isMarketingHost, rawPath])
  // The app host never renders marketing: unknown hashes land on the
  // dashboard, setup links keep their token.
  const path = mode === 'dashboard' && rawPath !== '/setup' && !rawPath.startsWith('/dashboard') ? '/dashboard/overview' : rawPath
  const dashboardPage = (['overview', 'pursuit', 'approvals', 'evidence', 'activity', 'marketplace', 'account'].includes(path.split('/')[2]) ? path.split('/')[2] : 'overview') as DashboardPageId
  const marketplaceRoute = path.startsWith('/dashboard/marketplace/start/') ? { kind: 'start' as const, slug: path.split('/')[4] } : path.startsWith('/dashboard/marketplace/execution/') ? { kind: 'detail' as const, slug: path.split('/')[4] } : path === '/dashboard/marketplace/status' ? { kind: 'status' as const } : { kind: 'catalog' as const }
  const executionSlug = window.location.pathname.match(/^\/executions\/([a-z0-9][a-z0-9-]{2,63})\/?$/)?.[1]
  const selected = offers.find((offer) => offer.slug !== 'airdrop-hunting-operator' && (offer.slug === executionSlug || `/execution/${offer.slug}` === path || `/outcome/${offer.slug}` === path))
  let content: React.ReactNode
  if (path.startsWith('/dashboard')) content = <DashboardPage page={dashboardPage} offers={offers} currencyNote={currencyNote} marketplaceRoute={marketplaceRoute} onNavigate={navigate} />
  else if (path === '/setup') content = <SetupPage onNavigate={navigate} />
  else if (path === '/status') content = <PaymentReturnPage onNavigate={navigate} />
  else if (path === '/AI agent') content = <OperatorPage />
  else if (path.startsWith('/start/')) { const slug = path.split('/')[2]; const offer = offers.find((o) => o.slug === slug && o.slug !== 'airdrop-hunting-operator'); content = offer ? <StartPage offer={offer} currencyNote={currencyNote} onNavigate={navigate} /> : <main className="execution-page detail-page"><div className="execution-page-inner"><a className="execution-back" href="/executions/">← All executions</a><h1>Execution unavailable.</h1><p>This execution is archived or does not exist. Historical orders are preserved in the dashboard.</p></div></main> }
  else if (selected) content = <DetailPage offer={selected} currencyNote={currencyNote} onNavigate={navigate} />
  else content = executionSlug && offersLoaded && !selected ? <main className="execution-page detail-page"><div className="execution-page-inner"><a className="execution-back" href="/executions/">← All executions</a><h1>Execution unavailable.</h1><p>This execution is archived or does not exist. Historical orders are preserved in the dashboard.</p></div></main> : mode === 'landing' && !window.location.pathname.startsWith('/executions') ? <LandingPage offers={offers} /> : <CatalogPage offers={offers} onNavigate={navigate} offersError={offersError} />
  const shell = isAppRoute ? <BuyerAppShell route={path === '/setup' ? 'setup' : 'dashboard'} page={dashboardPage}>{content}</BuyerAppShell> : path === '/status' ? <PaymentShell>{content}</PaymentShell> : <ExecutionShell>{content}</ExecutionShell>
  return <LazyMotion features={loadMotionFeatures} strict><MotionConfig reducedMotion="user">{shell}</MotionConfig></LazyMotion>
}


/* v11 library-derived elements, original code, licences in report:
   Aceternity Background Beams + Spotlight, Magic UI Marquee + Border Beam
   + Animated Shiny Text (MIT), React Bits Aurora/Silk/BlurText
   (MIT+Commons, own product), 21st.dev aurora/spotlight concepts. */

/* Magic UI Noise Texture adapted, MIT, Copyright Magic UI, credit @chishiyac.
   Source retrieved https://magicui.design/r/noise-texture.json Docs https://magicui.design/docs/components/noise-texture */
function NoiseTexture(){const id='dropimus-noise';return <svg className="noise-texture" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><filter id={id}><feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="4" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="0.55"/><feFuncG type="linear" slope="0.55"/><feFuncB type="linear" slope="0.55"/></feComponentTransfer></filter><rect width="100%" height="100%" filter={`url(#${id})`} opacity="0.5"/></svg>}
/* Combined library-derived layers: Aceternity Dotted Glow + Beams Collision,
   Magic UI Flickering Grid + Retro Grid + Dither, React Bits Letter Glitch. */
function SignalLayers(){return <><div className="dotted-glow" aria-hidden="true"/><div className="flicker-grid" aria-hidden="true"/><div className="retro-floor" aria-hidden="true"/><div className="crt-vignette" aria-hidden="true"/><NoiseTexture/></>}

function Beams(){return <svg className="beams" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
 {[80,220,390,560,730,900,1070,1240,1380].map((x,i)=><path key={x} className="beam" style={{animationDelay:`${i*0.55}s`}} d={`M ${x} -120 C ${x+70} 240, ${x-60} 560, ${x+40} 980`} />)}
</svg>}

const OPERATOR_FOCUS: { slug: string; variant: 'jobs' | 'grant' | 'opportunity'; tag: string; image?: string; alt?: string; record: string[]; title: React.ReactNode }[] = [
  { slug: 'job-application-operator', variant: 'jobs', tag: '01 · Flagship sprint · Career applications', image: '/img/career-application.svg', alt: 'Career application checklist, briefcase, magnifying glass and rising chart', record: ['Role matched', 'CV tailored', 'Submitted where permitted'], title: <>{EXECUTION_NAMES['job-application-operator']}</> },
  { slug: 'client-acquisition-operator', variant: 'opportunity', tag: '02 · Flagship sprint · Client pipeline', image: '/img/client-pipeline.svg', alt: 'Client funnel, prospect checklist and rising pipeline chart', record: ['Offer gate first', 'Prospect qualified', 'Outreach documented'], title: <>{EXECUTION_NAMES['client-acquisition-operator']}</> },
  { slug: 'scholarship-operator', variant: 'grant', tag: '03 · Pursuit · Database + preparation', image: '/img/scholarship-checklist.svg', alt: 'Graduation cap, books, diploma and scholarship checklist', record: ['Database routes', '10 bundle workflows', 'Deadline tracked'], title: <>{EXECUTION_NAMES['scholarship-operator']}</> },
  { slug: 'grant-hunter-operator', variant: 'grant', tag: '04 · Pursuit · Paused for new purchases', image: '/img/grant-proposal.svg', alt: 'Grant proposal document with coins, approval seal and rising arrow', record: ['Existing orders protected', 'New purchases paused', 'Cohort focus first'], title: <>{EXECUTION_NAMES['grant-hunter-operator']}</> },
]

function CategoryImage({ slug }: { slug: string }) {
  const focus = OPERATOR_FOCUS.find((item) => item.slug === slug)
  if (!focus?.image) return null
  return <figure className={`category-image category-image--${slug}`}><img src={focus.image} alt={focus.alt || ''} loading="lazy" /></figure>
}
function WorkStates() {
  return <div className="work-state-grid" aria-label="Prepared submitted completed distinction">{WORK_STATES.map(([title, detail]) => <article key={title}><h3>{title}</h3><p>{detail}</p></article>)}</div>
}
function PromiseBand() {
  return <section className="positioning-band" aria-label="Dropimus promise">
    <h2>{FLAGSHIP_UMBRELLA}</h2><p>{DROPIMUS_PROMISE}</p>
    <p className="public-volume-line"><strong>{PUBLIC_VOLUME_VALUE}</strong></p>
    <WorkStates />
    <p className="promise-note">Execution is promised. Third-party outcomes are not.</p>
  </section>
}
function CategoryPositioning({ slug }: { slug: string }) {
  const c = CATEGORY_POSITIONING[slug]
  if (!c) return null
  return <section className="category-positioning" aria-label="What agents handle">
    <div><h2>Agents handle</h2><ul>{c.handle.map((item) => <li key={item}>{item}</li>)}</ul></div>
    <div><h2>You receive</h2><p>{c.receive}</p><p className="category-know">{c.know}</p></div>
  </section>
}
function DashboardPromise() {
  return <section className="dashboard-promise" aria-label="Work states"><strong>Prepared is not submitted.</strong><span>Public applications move first. Account steps pause for you.</span><WorkStates /></section>
}

function ScholarshipChoices({ offer, detailHref }: { offer?: Offer; detailHref: string }) {
  /* Bundle first, database second. Prices render only from the live
     catalogue scholarshipPrices; before that verifies the card shows
     a checking state, never a bundled price. */
  const prices = (offer as any)?.scholarshipPrices
  const checking = 'Checking live price'
  return <div className="scholarship-choices" aria-label="Scholarship database and preparation choices">
    <a className="scholarship-choice scholarship-choice--featured" href={`${detailHref}${detailHref.includes('?') ? '&' : '?'}scope=scholarship-full-access-applications`}>
      <span>Full Access + Preparation Workflows</span>
      <strong aria-busy={!prices?.bundle?.display}>{prices?.bundle?.display || checking}</strong>
      <small>90 days database access · 10 workflows · submitted minimum 0</small>
    </a>
    <a className="scholarship-choice" href={`${detailHref}${detailHref.includes('?') ? '&' : '?'}scope=database-only`}>
      <span>Database only</span>
      <strong aria-busy={!prices?.database?.display}>{prices?.database?.display || checking}</strong>
      <small>{shippedRoutesLabel} routes · watermarked CSV</small>
    </a>
  </div>
}

function LandingPursuits({ offers }: { offers: Offer[] }) {
  return <div className="landing-pursuits">
    {OPERATOR_FOCUS.map((focus, index) => {
      const offer = offers.find((item) => item.slug === focus.slug)
      if (!offer) return null
      const allScopes = offer.scopes?.length ? offer.scopes : offer.windows || []
      const scopes = allScopes.filter((scope) => scope.purchasable)
      const scope = scopes[0] || allScopes[0]
      const flagship = (FLAGSHIP_SLUGS as readonly string[]).includes(offer.slug)
      const cohortPlaces = offer.cohortPlaces?.placesRemaining
      return <article className={`landing-pursuit-card${flagship ? ' is-flagship' : ' is-pursuit'}`} key={offer.slug}>
        <div className="landing-pursuit-media">
          {focus.image && <img src={focus.image} alt={focus.alt} loading="lazy" />}
          <div className="landing-pursuit-record">{focus.record.map((item, i) => <span key={item}><b>{String(i + 1).padStart(2, '0')}</b>{item}</span>)}</div>
        </div>
        <div className="landing-pursuit-copy">
          <div className="landing-pursuit-meta"><span>{String(index + 1).padStart(2, '0')}</span><small>{focus.tag.split(' · ')[1]}</small></div>
          <h3>{offer.name}</h3>
          <p>{SIMPLE_RELIEF[offer.slug]}</p>
          {scope && <SimpleBullets slug={offer.slug} scope={scope} />}
          {flagship && cohortPlaces !== undefined && cohortPlaces !== null && <p className="cohort-places">Controlled cohort: {cohortPlaces} of 5 places left for this offer.</p>}
          <div className="landing-pursuit-foot"><span>{offer.slug === 'grant-hunter-operator' ? 'Paused' : offer.slug === 'scholarship-operator' ? `From ${(offer as any).scholarshipPrices?.database?.display || 'Checking live price'}` : (scope?.display || 'Checking live price')}</span><a href={canonicalExecutionUrl(offer)}>{offer.slug === 'grant-hunter-operator' ? 'View status' : offer.slug === 'scholarship-operator' ? 'Choose access' : 'Start execution'}</a></div>
        </div>
      </article>
    })}
  </div>
}

const HOW_STAGE_WORDS = ['Brief', 'Classify', 'Submit', 'Step in', 'Evidence'] as const
const HOW_OUTPUTS = ['Target locked', 'Routes classified', 'Public volume moves', 'Only restricted steps', 'Every destination listed'] as const
const HOW_CONCRETE: [string, string][] = [
  ['Brief once', 'Target, exclusions, documents and boundaries in one guided pack. The clock starts only after payment and a complete brief.'],
  ['Every destination is classified', 'Public no-login, account-based or restricted identity. Public no-login work is permitted by default and moves; only an explicit prohibition, a CAPTCHA or a restricted step pauses that item.'],
  ['Agents submit public work by default', 'That is the volume an agent can actually complete for you: public applications inside your paid scope, submitted through the browser, no per-batch approval, each one listed with date and proof.'],
  ['Account work pauses for you', 'Agents prepare it, you sign in, handle codes and press submit. Prepared account work is never counted as agent-submitted, and no password or code is ever shared.'],
  ['Counts you can audit', 'Overview, Pursuit, Evidence and Desk read one submitted count. Prepared, submitted and completed stay separate, and proof files are receipts, not extra submissions.'],
]

function HowItWorks() {
  const acts = [
    {
      number: '01', label: 'Act one', title: 'Brief once.', copy: 'One target. One guided brief.', image: '/img/scholarship-checklist.svg', alt: 'Scholarship checklist artwork',
      pills: ['Target', 'Documents', 'Boundaries'], artefact: 'brief',
    },
    {
      number: '02', label: 'Act two', title: 'We work.', copy: 'Agents research, screen and prepare daily.', image: '/img/career-application.svg', alt: 'Career application artwork',
      pills: ['Researched', 'Screened', 'Prepared'], artefact: 'work',
    },
    {
      number: '03', label: 'Act three', title: 'You see proof.', copy: 'Every step. Every receipt. One dashboard.', image: '/img/grant-proposal.svg', alt: 'Grant proposal artwork',
      pills: ['Submitted', 'Receipt', 'Evidence'], artefact: 'proof',
    },
  ] as const
  return <section className="landing-section landing-how simple-how cinematic-how" id="how" aria-labelledby="how-title">
    <GrainientBackground className="cinematic-how-grainient" />
    <div className="cinematic-how-shade" aria-hidden="true" />
    <div className="cinematic-how-inner">
      <header className="simple-how-head cinematic-how-head">
        <p className="cinematic-how-kicker">The operating film</p>
        <h2 id="how-title">How it<br /><span>works.</span></h2>
        <p>One brief. Daily work. Proof you can check.</p>
      </header>
      <ol className="cinematic-how-acts">
        {acts.map((act) => <li key={act.number} className={`cinematic-act cinematic-act--${act.artefact}`}>
          <div className="cinematic-act-copy">
            <span className="simple-how-number" aria-hidden="true">{act.number}</span>
            <small>{act.label}</small>
            <strong>{act.title}</strong>
            <p>{act.copy}</p>
          </div>
          <div className="cinematic-artefact" aria-hidden="true">
            <img src={act.image} alt="" loading="lazy" />
            <div className="cinematic-pills">{act.pills.map((pill) => <span key={pill}>{pill}</span>)}</div>
            {act.artefact === 'work' && <div className="cinematic-dashboard"><b>Today</b><span>Researching</span><span>Screening</span><span>Preparing</span></div>}
            {act.artefact === 'proof' && <div className="cinematic-receipt"><b>Receipt recorded</b><span>Prepared is not submitted.</span></div>}
          </div>
        </li>)}
      </ol>
    </div>
  </section>
}

function LandingPage({ offers }: { offers: Offer[] }) {
  return <main className="landing-page">
    <section className="execution-hero">
      <GrainientBackground className="hero-section-grainient" />
      <div className="hero-flow-dissolve" aria-hidden="true" />
      <div className="execution-hero-copy">
        <h1><span className="hero-line-a">You buy execution.</span><span className="hero-line-b">We show the work.</span></h1>
        <p className="execution-lede"><span>{FLAGSHIP_UMBRELLA} {DROPIMUS_PROMISE_DETAIL}</span></p>
        <div className="execution-actions">
          <a className="button button-dark" href="#executions">Start execution</a>
          <a className="hero-text-link" href="#how">How it works</a>
        </div>
      </div>
      <m.aside className="hero-record" aria-label="How an operating window runs" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
        <div className="hero-record-orb" aria-hidden="true"><Suspense fallback={null}><PlasmaOrb state="idle" size={0.8} background="#090A0D" center="#4055E8" glass="#FFFFFF" rim="#D7E64B" plasma="#4055E8" accent="#D7E64B" energy={0.54} swirl={0.4} glow={0.44} speed={0.72} detail="balanced" interactive={false} /></Suspense></div>
        <div className="hero-record-copy">
          <p>What happens next</p>
          <h2>The agent<br />completes the task.</h2>
        </div>
        <ol className="hero-record-rows">
          <li><span>01</span><div><b>Brief once</b><small>Tell the agent what you need</small></div></li>
          <li><span>02</span><div><b>Dashboard access</b><small>Watch the work and proof land</small></div></li>
          <li><span>03</span><div><b>You confirm</b><small>The agent carries the work</small></div></li>
        </ol>
        <p className="hero-record-note">Minimal work for you. Proof in your dashboard.</p>
      </m.aside>
    </section>

    <div className="landing-flow landing-flow--clean">
      <GrainientBackground className="flow-grainient" variant="light" />
      <section className="landing-section" id="executions">
        <header className="landing-section-head"><h2>Choose your pursuit.</h2><p>{FLAGSHIP_UMBRELLA} Job Search and Client Acquisition are the two flagship sprints. Scholarship Pursuit offers database access, with preparation workflows in the bundle.</p></header>
        <LandingPursuits offers={offers} />
        
      </section>

      <HowItWorks />

      <section className="landing-section landing-proof"><SampleProof /></section>
      <section className="landing-section landing-final" id="start"><div><h2>Hand over the work.</h2><p>Brief once. The agent completes the task. Proof lands in your dashboard.</p><a className="button button-dark" href="#executions">Start execution</a></div></section>

    </div>
  </main>
}

const RELIEF: Record<string, { pain: string; relief: string }> = {
  'job-application-operator': { pain: 'Everyone applying manually stops. Forms eat hours, deadlines pass, momentum dies.', relief: '3-Day Job Sprint for ₦5,000: roles researched, screened, tailored and prepared through the sprint. Actual work and proof in your dashboard. Submitted minimum 0.' },
  'scholarship-operator': { pain: 'Scholarships reward whoever finishes every application before every deadline.', relief: 'Scholarship Pursuit: database only, or Full Access + Preparation Workflows with 10 qualifying workflows over 14 days. Submitted minimum 0.' },
  'grant-hunter-operator': { pain: 'Grant money exists. Finding fit and finishing before deadlines is the whole job.', relief: 'Existing Grant orders keep fulfilment and refund rights; new purchases and renewals are paused.' },
  'client-acquisition-operator': { pain: 'Prospecting stops when delivery gets busy, so pipeline dies in cycles.', relief: '3-Day Client Sprint for ₦5,000: prospects researched, qualified and personalised outreach prepared through the sprint. Actual work and proof in your dashboard. Outreach sent minimum 0.' },
}

function Accordion({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return <details className="acc" open={open}><summary><span>{title}</span><i aria-hidden="true" /></summary><div className="acc-body">{children}</div></details>
}

function OfferAccordions({ offer }: { offer: Offer }) {
  return <div className="acc-stack">
    {offer.alternative && <Accordion title="What the alternative costs"><p>{offer.alternative}</p></Accordion>}
    <Accordion title="What we do"><ul>{offer.included.map((item) => <li key={item}>{item}</li>)}</ul></Accordion>
    <Accordion title="Evidence in your dashboard"><ul>{offer.proof.map((item) => <li key={item}>{item}</li>)}</ul><p>Your list stays yours. Activity, approvals, evidence and downloads live in your dashboard at app.dropimus.com.</p></Accordion>
    <Accordion title="What we never do"><ul className="negative">{offer.notIncluded.map((item) => <li key={item}>{item}</li>)}</ul></Accordion>
    <Accordion title="What you supply"><p>{offer.youSupply}</p></Accordion>
  </div>
}

const CAP_LABELS: Record<string, string> = {
  researched: 'researched', screened: 'screened', prepared: 'prepared', reviewed: 'reviewed', submitted: 'submitted',
  initialOutreach: 'initial messages', followups: 'follow-ups', publicWallets: 'public wallet', recommended: 'recommended', prioritised: 'prioritised', qualified: 'qualified',
  programmes: 'programmes', monitoringBatches: 'monitoring batches', eligibilityChecked: 'eligibility-checked',
}
const capLine = (caps?: Record<string, number>) => Object.entries(caps || {})
  .filter(([, value]) => value !== null && value !== undefined)
  .map(([key, value]) => `${Number(value).toLocaleString()} ${CAP_LABELS[key] || key}`).join(' · ')
/* Buyer volume display (Victor, 1 Jan 2027): Job and Client show
   full-sprint actual counts only, never numeric researched or
   prepared minimums or caps that make the sprint look capped.
   Internal floors still govern refunds and cohort measurement.
   Scholarship bundle keeps its 10-workflow terms visible. */
const floorLine = (floors?: Record<string, number> | null) => {
  const entries = Object.entries(floors || {})
  if (!entries.length) return 'No guaranteed floor in this scope'
  return entries.map(([stage, floor]) => `${Number(floor).toLocaleString()} ${CAP_LABELS[stage] || stage} minimum`).join(' · ')
}
const scopeCapText = (scope: OfferScope) => scope.recordCount
  ? `${Number(scope.recordCount).toLocaleString()} records database access ceiling, not researched for you${capLine({ ...scope.caps, researched: undefined as unknown as number }) ? ` · ${capLine({ ...scope.caps, researched: undefined as unknown as number })}` : ''}`
  : capLine(scope.caps)
function ScopeFloorCap({ scope }: { scope: OfferScope }) {
  return <span className="scope-floor-cap">
    <strong>Minimums: {floorLine(scope.floors)}</strong>
  </span>
}
const isFlagship = (slug: string) => (FLAGSHIP_SLUGS as readonly string[]).includes(slug)
const SIMPLE_RELIEF: Record<string, string> = {
  'scholarship-operator': 'Database only, or database access plus 10 qualifying preparation workflows.',
  'job-application-operator': 'We find matched roles and prepare your applications.',
  'grant-hunter-operator': 'Existing orders are protected; new purchases are paused.',
  'client-acquisition-operator': 'For a defined offer: qualified prospects, tailored outreach and documented sending where permitted.',
}
const simpleBullets = (slug: string, scope: OfferScope) => {
  if (slug === 'job-application-operator') return ['Roles researched and screened for fit', 'Applications tailored and prepared', 'Agent works through the full sprint, submitted minimum 0']
  if (slug === 'client-acquisition-operator') return ['Prospects researched and qualified', 'Personalised outreach prepared', 'Agent works through the full sprint, outreach sent minimum 0']
  if (scope.id === 'scholarship-full-access-applications') return [`${Number(scope.recordCount || SCHOLARSHIP_COUNTS.shippedRoutes).toLocaleString()} records, 90 days access`, '10 applications prepared', 'Direct payment, brief in dashboard']
  const labels: Record<string, string> = { researched: 'researched', screened: 'screened', prepared: slug === 'client-acquisition-operator' ? 'contact-ready' : 'prepared', qualified: 'qualified' }
  const bullets = Object.entries(scope.floors || {}).filter(([stage, floor]) => stage !== 'submitted' && Number(floor) > 0).slice(0, 3).map(([stage, floor]) => `${Number(floor).toLocaleString()} ${labels[stage] || CAP_LABELS[stage] || stage}`)
  if (bullets.length === 3) bullets[2] += slug === 'client-acquisition-operator' ? ', outreach sent minimum 0' : ', submitted minimum 0'
  return bullets
}
function SimpleBullets({ slug, scope }: { slug: string; scope: OfferScope }) {
  return <ul className="simple-bullets">{simpleBullets(slug, scope).map((item) => <li key={item}>{item}</li>)}</ul>
}
function TermsDisclosure({ offer, scope, currencyNote }: { offer: Offer; scope?: OfferScope; currencyNote?: string }) {
  const flagship = isFlagship(offer.slug)
  return <details className="terms-disclosure">
    <summary>Terms, clock and refunds</summary>
    <div>
      <p>{offer.clockPolicy}</p>
      <p>{flagship ? 'The agent works through the full three-day sprint. Your dashboard shows the actual researched, screened or qualified, prepared and submitted work as it lands, with proof for each item.' : offer.lowSupplyPolicy}</p>
      {scope && !flagship && <p>Minimums: {floorLine(scope.floors)}. Caps are ceilings, not quotas: {scopeCapText(scope)}.</p>}
      <p>{flagship ? 'If controllable work falls short of the frozen scope, the shortfall refunds by frozen stage weights. No controllable work delivered means a full refund. Submitted and outreach sent minimum is 0.' : (offer.refundPolicy || 'Missed minimums refund against their frozen stage weights. No controllable work delivered means a full refund.')}</p>
      <p>Public no-login work inside your brief proceeds under your standing authorisation. Account, CAPTCHA, signing, spending and legal steps pause for you. Never share a password or code.</p>
      <p>{currencyNote} Exact charge currency and amount are shown before payment. Indicative local figures are not the charge; your bank may convert and add fees. The price is locked once the checkout session is created.</p><p>Prepared means a checked pack ready for the next step: application pack for jobs, scholarships and funding, contact-ready outreach pack for clients, Prepared is not submitted. Submitted counts only with a recorded receipt.</p><p>Scholarship Pursuit offers database only, or Full Access + Preparation Workflows. The standalone sprint is closed to new purchases and renewals; existing paid orders keep fulfilment and refund rights. The execution clock starts only after payment, complete intake, required documents, authorisation and accepted brief. If you delay intake or a required buyer step, the clock pauses or starts later under the disclosed policy; renewal is manual and unused time does not roll over.</p><p>No admission code. No result is guaranteed.</p>
      <p><a href="https://dropimus.com/terms">Terms</a> · <a href="https://dropimus.com/privacy">Privacy</a> · <a href="https://dropimus.com/refunds">Refunds</a> · <a href="https://dropimus.com/data-methodology">Data methodology</a></p>
    </div>
  </details>
}

/* Public redacted sample proof (audit P0): the strongest buyer feature,
   prepared answers in copyable sections, shown publicly with an honest
   sample label. Redacted structure only. Not a customer, not traction,
   no completed paid window is claimed. Prepared is not submitted. */
const SAMPLE_SECTIONS: [string, string][] = [
  ['Why this fits', '[Programme redacted] matches [level redacted] and [field redacted]. Official deadline and eligibility were rechecked before preparation.'],
  ['Prepared answer', 'I am applying because [reason in buyer voice, redacted]. My background is [qualification redacted], and the documents named in the checklist are ready to upload.'],
  ['Check before submitting', 'Sign-in route: you sign in on the official site, paste each section into its field, and submit there. Never share a password or code.'],
  ['Receipt state', 'Prepared, not submitted. It counts as submitted only when a permitted route is submitted and the receipt is recorded in Evidence.'],
]
export function SampleProof() {
  const [copied, setCopied] = useState('')
  const copySection = async (label: string, text: string) => {
    try { await navigator.clipboard.writeText(text) } catch {
      const area = document.createElement('textarea'); area.value = text; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove()
    }
    setCopied(label); window.setTimeout(() => setCopied(''), 1800)
  }
  return <section className="sample-proof" aria-label="Redacted sample prepared pack">
    <header>
      <p>Sample · redacted</p>
      <h2>Prepared, ready to copy.</h2>
      <span>Sample only. Not a customer pack.</span>
    </header>
    <div className="sample-proof-sections">
      {SAMPLE_SECTIONS.map(([label, text]) => <article key={label}>
        <header><h3>{label}</h3><button type="button" className={copied === label ? 'is-copied' : ''} aria-label={`Copy sample ${label}`} onClick={() => void copySection(label, text)}>{copied === label ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}<span aria-live="polite">{copied === label ? 'Copied' : 'Copy'}</span></button></header>
        <p>{text}</p>
      </article>)}
    </div>
    <p className="sample-proof-note">Prepared is not submitted. Sample rows, sample pack and sample receipt state only. Published case studies appear only from real paid cohort customers who gave permission and a quote.</p>
  </section>
}

/* One catalog system, two surfaces (Victor, 29 Dec 2026): the public
   executions page and dashboard Buy more render this same component with
   the same card anatomy in v60.css. Only the route, checkout return and
   account line differ by variant. */
function RequestExecutionForm({ offer, scope, accountEmail }: { offer: Offer; scope?: OfferScope; accountEmail?: string }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState(accountEmail || '')
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (state === 'busy' || !scope) return
    setState('busy'); setMessage('')
    try {
      const response = await fetch(api('/api/executions/waitlist'), { method: 'POST', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ slug: offer.slug, scopeId: scope.id, name, email, attributionRef: attributionRef() || undefined }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Request could not be saved.')
      setState('done'); setMessage(data.next || 'Saved. Payment opens when an agent place frees.')
    } catch (error) { setState('error'); setMessage(error instanceof Error ? error.message : 'Request could not be saved.') }
  }
  return <form className="execution-waitlist" onSubmit={submit} aria-label={`${scope?.quoteOnly ? 'Request quote' : 'Request execution'} for ${scope?.name || offer.name}`}>
    <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} /></label>
    <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
    <button type="submit" className="button button-dark" disabled={state === 'busy' || state === 'done'}>{state === 'busy' ? 'Saving...' : state === 'done' ? 'Saved' : scope?.quoteOnly ? 'Request quote' : 'Request execution'}</button>
    <p className="request-note">All four agent places are busy. No payment is taken while full.</p>
    {message && <p role={state === 'error' ? 'alert' : 'status'}>{message}</p>}
  </form>
}

function DirectScholarshipCheckout({ product, price, accountEmail }: { product: 'database' | 'bundle'; price?: string; accountEmail?: string }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState(accountEmail || '')
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (state === 'busy') return
    setState('busy'); setMessage('')
    try {
      const response = await fetch(api('/api/scholarships/checkout'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ product, name, email, partnerCode: attributionRef() || undefined }) })
      const data = await response.json().catch(() => ({}))
      if (data.checkout_url) { window.location.assign(data.checkout_url); return }
      if (!response.ok || !data.ok) throw new Error(data.error || 'Checkout could not start. Nothing was charged.')
      setMessage(data.next || 'Check your email for dashboard access.')
      setState('idle')
    } catch (error) { setState('error'); setMessage(error instanceof Error ? error.message : 'Checkout could not start. Nothing was charged.') }
  }
  return <form className="execution-waitlist direct-checkout" onSubmit={submit} aria-label={product === 'database' ? 'Buy database only' : 'Buy database plus preparation'}>
    {product === 'bundle' && <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} /></label>}
    <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
    <button type="submit" className="button button-dark" disabled={state === 'busy'}>{state === 'busy' ? 'Paying...' : `Pay ${price || ''}`.trim()}</button>
    <p className="request-note">{product === 'database' ? 'Pay now. CSV and dashboard access are emailed after payment.' : 'Pay now. Dashboard access is emailed after payment, brief continues there. No request, no place confirmation.'}</p>
    {message && <p role={state === 'error' ? 'alert' : 'status'}>{message}</p>}
  </form>
}

function CatalogPage({ offers, onNavigate, variant = 'public', accountEmail, offersError = '' }: { offers: Offer[]; onNavigate: (hash: string) => void; variant?: 'public' | 'app'; accountEmail?: string; offersError?: string }) {
  const marketed = OPERATOR_FOCUS.map((focus) => offers.find((offer) => offer.slug === focus.slug)).filter(Boolean) as Offer[]
  const Root = variant === 'app' ? 'section' : 'main'
  const capacityFull = marketed.length > 0 && marketed.every((offer) => offer.availability?.purchasable === false)
  return <Root className={`catalog-page catalog-v3 catalog-v4 simple-catalog${variant === 'app' ? ' catalog-app' : ' catalog-public'}`}>
    {offersError && <p className="catalog-note" role="alert">{offersError}</p>}
    <section className="catalog-intro simple-intro">
      <h1>Choose your execution.</h1>
      {capacityFull && <p className="capacity-state" role="status">Tell the agent what you need. Proof lands in your dashboard.</p>}
    </section>
    <section className="catalog-list simple-list" id="executions" aria-label="Dropimus executions">
      {marketed.map((offer) => {
        const allScopes = offer.scopes?.length ? offer.scopes : offer.windows || []
        const scopes = allScopes.filter((scope) => scope.purchasable)
        const scope = scopes[0] || allScopes[0]
        const focus = OPERATOR_FOCUS.find((item) => item.slug === offer.slug)
        return <article className={`catalog-operator simple-offer${isFlagship(offer.slug) ? ' is-flagship' : ' is-pursuit'}`} key={offer.slug}>
          <div className="landing-pursuit-media catalog-media">
            {focus?.image && <img src={focus.image} alt={focus.alt} loading="lazy" />}
            <div className="landing-pursuit-record">{focus?.record.map((item, i) => <span key={item}><b>{String(i + 1).padStart(2, '0')}</b>{item}</span>)}</div>
          </div>
          <div className="simple-offer-copy">
            <div className="landing-pursuit-meta"><span>{focus?.tag.split(' · ')[0]}</span><small>{focus?.tag.split(' · ')[1]}</small></div>
            <h2>{offer.name}</h2>
            <p>{SIMPLE_RELIEF[offer.slug]}</p>
            {offer.slug === 'scholarship-operator' ? <ScholarshipChoices offer={offer} detailHref={variant === 'app' ? `#/dashboard/marketplace/execution/${offer.slug}` : canonicalExecutionUrl(offer)} /> : scope && <SimpleBullets slug={offer.slug} scope={scope} />}
            {isFlagship(offer.slug) && offer.cohortPlaces?.placesRemaining !== undefined && offer.cohortPlaces?.placesRemaining !== null && <p className="cohort-places">Controlled cohort: {offer.cohortPlaces.placesRemaining} of 5 places left.</p>}
            {!isFlagship(offer.slug) && offer.slug !== 'scholarship-operator' && <p className="cohort-places">New purchases paused during cohort.</p>}
          </div>
          <div className="simple-offer-action">
            <strong aria-busy={!scope?.display}>{offer.slug === 'grant-hunter-operator' ? 'Paused' : (scope?.display || 'Checking live price')}</strong>
            <a className="button catalog-hire" href={variant === 'app' ? `#/dashboard/marketplace/execution/${offer.slug}` : canonicalExecutionUrl(offer)} onClick={variant === 'app' ? (event) => { event.preventDefault(); onNavigate(`#/dashboard/marketplace/execution/${offer.slug}`) } : undefined}>View</a>
          </div>
        </article>
      })}
    </section>
  </Root>
}

function FlagshipDetail({ offer }: { offer: Offer }) {
  const detail = FLAGSHIP_DETAILS[offer.slug]
  const [caseStudies, setCaseStudies] = useState<any[]>([])
  useEffect(() => { let live = true; fetch(api('/api/outcomes/case-studies')).then((r) => r.json()).then((d) => { if (live) setCaseStudies((d.caseStudies || []).filter((c: any) => c.slug === offer.slug)) }).catch(() => {}); return () => { live = false } }, [offer.slug])
  if (!detail && offer.slug === 'scholarship-operator') return <section className="flagship-detail pursuit-detail-note" aria-label="Scholarship Pursuit options">
    <h2>Database, or database + preparation</h2>
    <ul>
      <li><b>Database only:</b> watermarked CSV with signed download.</li>
      <li><b>Full Access + Preparation:</b> 90 days database access, 10 preparation workflows over 14 days.</li>
      <li><b>Never promised:</b> admission, funding, visa approval or guaranteed submission.</li>
    </ul>
  </section>
  if (!detail) return <section className="flagship-detail pursuit-detail-note" aria-label="Cohort status">
    <h2>Paused during the controlled cohort</h2>
    <p>Existing Grant orders keep fulfilment and refund rights. New purchases and renewals are paused while Job Search and Client Acquisition proof runs.</p>
  </section>
  return <section className="flagship-detail" aria-label={`${offer.name} detail`}>
    <div className="flagship-grid">
      <article><h2>Who it is for</h2><p>{detail.buyer}</p><h3>Promise</h3><p>{detail.promise}</p></article>
      <article><h2>Proof you receive</h2><ul>{detail.proof.map((x) => <li key={x}>{x}</li>)}</ul></article>
      <article><h2>Three days</h2><ol>{detail.timeline.map((x) => <li key={x}>{x}</li>)}</ol><p><b>Your effort:</b> {detail.buyerEffort}</p></article>
    </div>
    <details className="flagship-more">
      <summary>Limits, refund and cohort</summary>
      <div className="flagship-more-grid">
        <article><h2>Never promised</h2><ul>{detail.neverPromise.map((x) => <li key={x}>{x}</li>)}</ul><h3>Not for</h3><ul>{detail.notFor.map((x) => <li key={x}>{x}</li>)}</ul></article>
        <article><h2>Example deliverable</h2><p>{detail.exampleDeliverable}</p><h3>Refund example</h3><p>{detail.refundExample}</p></article>
        <article><h2>Controlled cohort</h2><p>Capped at 5 unique paid customers for this offer. {offer.cohortPlaces?.placesRemaining !== undefined && offer.cohortPlaces?.placesRemaining !== null ? `${offer.cohortPlaces.placesRemaining} places left.` : 'Places are checked before payment.'}</p>{offer.slug === 'client-acquisition-operator' && <p><b>Intake gate:</b> offer, price, ideal customer, proof, authorised channel and exclusions must be clear before the sprint starts.</p>}</article>
      </div>
    </details>
    {caseStudies.length > 0 && <div className="case-studies"><h2>Published cohort case studies</h2>{caseStudies.map((c: any) => <article key={c.id}><h3>{c.offerName}</h3><p>{c.startingBrief}</p><p>{c.workPerformed}</p><p>{c.evidence}</p>{c.blockedItems && <p>Blocked: {c.blockedItems}</p>}<p>{c.buyerReceived}</p><blockquote>{c.quote}</blockquote></article>)}</div>}
  </section>
}
function DetailPage({ offer, currencyNote, onNavigate, variant = 'public', accountEmail }: { offer: Offer; currencyNote: string; onNavigate: (hash: string) => void; variant?: 'public' | 'app'; accountEmail?: string }) {
  const inApp = variant === 'app'
  const source = new URLSearchParams(window.location.search).get('source')
  const scopes = (offer.scopes?.length ? offer.scopes : offer.windows || []).filter((scope) => scope.id !== 'scholarship-sprint-3d' && (scope.purchasable || (scope as any).catalogPurchasable)).sort((a, b) => Number(b.id === 'scholarship-full-access-applications') - Number(a.id === 'scholarship-full-access-applications'))
  const requestedScope = new URLSearchParams(window.location.hash.split('?')[1] || window.location.search).get('scope')
  const initialScope = requestedScope && requestedScope !== 'scholarship-sprint-3d' ? requestedScope : scopes[0]?.id || ''
  const [selectedScopeId, setSelectedScopeId] = useState(initialScope)
  const isDatabase = selectedScopeId === 'database-only'
  const selectedScope = isDatabase ? undefined : scopes.find((scope) => scope.id === selectedScopeId) || scopes[0]
  const query = new URLSearchParams(); if (selectedScope) { query.set('scope', selectedScope.id); query.set('window', String(selectedScope.days)) } if (attributionRef()) query.set('ref', attributionRef())
  const startHash = `#/start/${offer.slug}?${query.toString()}`
  const capacityClosed = offer.availability?.purchasable === false
  const isBundle = selectedScope?.id === 'scholarship-full-access-applications'
  const sprintScopeIds: Record<string, string> = { 'job-application-operator': 'job-sprint-3d', 'scholarship-operator': 'scholarship-full-access-applications', 'grant-hunter-operator': 'grant-sprint-3d', 'client-acquisition-operator': 'client-sprint-3d' }
  const buy = isDatabase
    ? <DirectScholarshipCheckout product="database" price={(offer as any).scholarshipPrices?.database?.display} accountEmail={accountEmail} />
    : !selectedScope
    ? offer.availability?.label === 'Checking live catalogue'
      ? <p className="capacity-state" role="status" aria-busy="true">Checking live scopes and prices...</p>
      : <RequestExecutionForm offer={offer} scope={{ id: sprintScopeIds[offer.slug] || '', name: '3-Day Sprint' } as OfferScope} accountEmail={accountEmail} />
    : selectedScope.quoteOnly
    ? <RequestExecutionForm offer={offer} scope={selectedScope} accountEmail={accountEmail} />
    : capacityClosed && !isBundle
    ? <RequestExecutionForm offer={offer} scope={selectedScope} accountEmail={accountEmail} />
    : isBundle
    ? <DirectScholarshipCheckout product="bundle" price={selectedScope.display} accountEmail={accountEmail} />
    : <a className="button button-dark execution-buy" href={inApp || source === 'app_marketplace' ? `#/dashboard/marketplace/start/${offer.slug}?${query.toString()}` : startHash} onClick={(event) => { event.preventDefault(); onNavigate(inApp || source === 'app_marketplace' ? `#/dashboard/marketplace/start/${offer.slug}?${query.toString()}` : startHash) }}>Start · {selectedScope.display}</a>
  const Root = inApp ? 'section' : 'main'
  return <Root className={`execution-detail simple-detail${inApp ? ' execution-detail--app' : ''}`}><div className="execution-inner">
    <a className="execution-back" href={inApp ? '#/dashboard/marketplace' : '/executions/'} onClick={inApp ? (event) => { event.preventDefault(); onNavigate('#/dashboard/marketplace') } : undefined}>← Executions</a>
    <header className="execution-head simple-head">
      <div><h1>{offer.name}</h1><p>{SIMPLE_RELIEF[offer.slug]}</p></div>
      <CategoryImage slug={offer.slug} />
    </header>
    <section className="execution-dashboard-access" aria-label="Dashboard access after purchase">
      <div><span>01</span><b>Buy execution</b><small>Pay securely</small></div>
      <div><span>02</span><b>Check your email</b><small>Dashboard access inside</small></div>
      <div><span>03</span><b>Agent does the work</b><small>Minimal work for you</small></div>
      <div><span>04</span><b>Confirm proof</b><small>Receipts uploaded for you</small></div>
    </section>
    <FlagshipDetail offer={offer} />
    <section className="execution-price simple-buybox" aria-label="Choose scope">
      <div className="execution-windows execution-scopes simple-scopes" role="radiogroup" aria-label="Choose scope">{scopes.map((scope) => <label key={scope.id} className={selectedScope?.id === scope.id ? 'selected' : ''}>
        <input type="radio" name={`scope-${offer.slug}`} value={scope.id} checked={selectedScope?.id === scope.id} onChange={() => setSelectedScopeId(scope.id)} />
        <span className="simple-scope-top"><b>{scope.id === 'scholarship-full-access-applications' ? 'Full Access + Preparation Workflows' : scope.name}</b><strong>{scope.display || scope.priceLabel}</strong></span>
        <SimpleBullets slug={offer.slug} scope={scope} />
      </label>)}{offer.slug === 'scholarship-operator' && <label className={`database-scope-card${isDatabase ? ' selected' : ''}`}>
        <input type="radio" name={`scope-${offer.slug}`} value="database-only" checked={isDatabase} onChange={() => setSelectedScopeId('database-only')} />
        <span className="simple-scope-top"><b>Database only</b><strong aria-busy={!(offer as any).scholarshipPrices?.database?.display}>{(offer as any).scholarshipPrices?.database?.display || 'Checking live price'}</strong></span>
        <span className="database-scope-lines"><span>{shippedRoutesLabel} routes</span><span>Watermarked CSV, signed download</span><span>No preparation workflows</span></span>
      </label>}</div>
      
      
      {capacityClosed && !isBundle && !isDatabase && selectedScope && !selectedScope.quoteOnly && <p className="capacity-state" role="status">All four agent places are busy right now. No payment is taken while full.</p>}
      <div className="execution-actions">{buy}</div>
      <TermsDisclosure offer={offer} scope={selectedScope} currencyNote={currencyNote} />
    </section>
  </div></Root>
}

function DetailBlock({ title, children }: { title: string; children: React.ReactNode }) { return <section className="detail-block"><h3 className="detail-title">{title}</h3>{children}</section> }

const INTAKE: Record<string, { goalQ: string; goals: [string, string][]; readyQ: string; ready: [string, string][]; volumeQ: string; volumes: string[]; example: string }> = {
  'job-application-operator': { goalQ: 'What job are you pursuing?', goals: [['Remote roles in my field', 'Example: remote Python or support roles'], ['Local roles near me', 'Jobs you can attend in person'], ['Any good fit, AI agent decides', 'Widest search, strongest matches first']], readyQ: 'What do you already have ready?', ready: [['CV ready', 'AI agent tailors it per role'], ['CV needs work', 'AI agent fixes it first'], ['Starting from scratch', 'AI agent builds from your history']], volumeQ: 'How hard should we push this sprint?', volumes: ['Work through the full sprint', 'Prioritise strongest matches first', 'Prioritise deadlines first'], example: 'Example: 3 years support experience, avoid night shifts, salary floor matters.' },
  'grant-hunter-operator': { goalQ: 'What should the grant fund?', goals: [['My business or project', 'Growth, equipment or programme costs'], ['Community or nonprofit work', 'Impact funding'], ['Research project or organisation', 'Project funding, not personal study']], readyQ: 'What do you already have ready?', ready: [['Proposal ready', 'AI agent matches and submits'], ['Idea only', 'AI agent shapes the case'], ['Registered organisation', 'More grants open to you']], volumeQ: 'How wide should we search?', volumes: ['Use the cumulative cap for my window', 'Best fits first inside the cap', 'Urgent deadlines first inside the cap'], example: 'Example: registered 2024, seeking equipment funding, no grants won yet.' },
  'client-acquisition-operator': { goalQ: 'Who should enter your pipeline?', goals: [['Businesses like my current clients', 'Proven buyer profile'], ['A new market', 'AI agent tests the angle'], ['Anyone with the problem I solve', 'Widest prospecting']], readyQ: 'What can the AI agent use?', ready: [['Offer and price ready', 'Outreach can start fast'], ['Offer needs sharpening', 'AI agent drafts it first'], ['Past clients or proof', 'Strongest outreach angle']], volumeQ: 'How should we push this sprint?', volumes: ['Work through the full sprint', 'Highest intent first', 'Follow-ups first'], example: 'Example: I sell websites to clinics, average deal ₦300,000.' },
  'scholarship-operator': { goalQ: 'What personal education funding are you pursuing?', goals: [['Undergraduate degree', 'Full or partial funding'], ['Masters or PhD', 'Research and taught routes'], ['Short course or fellowship', 'Faster funded programmes']], readyQ: 'Which documents can you supply once?', ready: [['Transcripts, CV and documents ready', 'Multiple applications can start fast'], ['Documents ready, essays need work', 'AI agent prepares with you'], ['Starting from scratch', 'AI agent lists and builds your pack']], volumeQ: 'How many scholarships should we pursue?', volumes: ['Use the cumulative cap for my window', 'Best eligibility fit first', 'Nearest deadlines first'], example: 'Example: second class upper, want data science masters, open to any country.' },
}

type GuidedQuestion = { key: string; label: string; why: string; example: string; placeholder: string; choices?: (string | { value: string; label: string })[]; min?: number; optional?: boolean; upload?: boolean; long?: boolean; kind?: 'wallet' | 'link' | 'email' }
const GUIDED_PACKS: Record<string, { questions: GuidedQuestion[]; later: string }> = {
  'job-application-operator': { later: 'Agents match your CV and brief to ready public inventory and start immediately. Specific documents only if a matched role needs them.', questions: [
    { key: 'target_role', label: 'What role should we target?', why: 'This unlocks focused role research.', example: 'Remote Python developer, customer support lead, product designer', placeholder: 'Type the role you want', min: 3 },
    { key: 'target_location', label: 'Where should we search?', why: 'Location decides which roles you are eligible for.', example: 'Remote worldwide, United Kingdom, Lagos hybrid', placeholder: 'Country, city or remote', choices: ['Remote worldwide', 'Remote, my country only', 'Hybrid near me', 'Open to relocation'], min: 2 },
    { key: 'experience_context', long: true, label: 'What experience should we lead with?', why: 'A short honest summary is enough to start matching.', example: '3 years building web apps with React and Python. Strongest proof is a payments dashboard I shipped.', placeholder: 'Your experience, strongest skills and proof', min: 12 },
    { key: 'budget', label: 'What salary floor must we respect?', why: 'Deciding fact. Roles below this floor waste your window, so agents screen them out first.', example: '₦800,000 monthly minimum, or USD 2,500 monthly for remote roles', placeholder: 'Salary floor with currency and period', min: 3 },
    { key: 'exclusions', long: true, label: 'Work authorisation and deal-breakers?', why: 'Deciding fact. Authorisation, location, shift and industry limits decide which roles are real for you.', example: 'Authorised to work remotely for US companies. No on-site roles. No gambling or crypto casinos.', placeholder: 'Authorisation status and hard exclusions', min: 8 },
    { key: 'documents', long: true, kind: 'link', label: 'Add your CV or profile link', why: 'Deciding fact for tailoring quality. Add a link now if ready. Private CV upload opens after payment on this pursuit.', example: 'Paste a LinkedIn or portfolio link, or write CV ready to upload after payment.', placeholder: 'CV or profile link, or CV status', optional: true, upload: true },
  ]},
  'scholarship-operator': { later: 'Agents match your profile and brief to ready public inventory and start immediately. Documents only when a matched scholarship needs them.', questions: [
    { key: 'study_level', label: 'What level do you want to study?', why: 'This filters scholarships you can actually enter.', example: 'Undergraduate, Masters, PhD, short course', placeholder: 'Choose or type your level', choices: ['Undergraduate degree', 'Masters degree', 'PhD', 'Short course or fellowship'], min: 3 },
    { key: 'intended_field', label: 'What do you want to study?', why: 'Field decides most scholarship eligibility.', example: 'Computer Science, Public Health, Business Administration', placeholder: 'Course or field', min: 3 },
    { key: 'destination_countries', label: 'Which countries are you open to?', why: 'Write open if you want the widest search.', example: 'United Kingdom, Canada, Germany, or open worldwide', placeholder: 'Countries, or open worldwide', choices: ['Open worldwide', 'United Kingdom', 'Canada', 'United States', 'Europe'], min: 3 },
    { key: 'current_qualification', label: 'What is your current qualification?', why: 'This prevents wasted applications you cannot enter yet.', example: 'Secondary school certificate, BSc Computer Science 2024, final year undergraduate', placeholder: 'Highest qualification or current stage', min: 4 },
    { key: 'citizenship', label: 'What is your citizenship?', why: 'Deciding fact. Citizenship restrictions decide eligibility before any pack is prepared.', example: 'Nigeria', placeholder: 'Citizenship country', min: 2 },
    { key: 'english_test_status', label: 'English test or medium status?', why: 'Deciding fact. English evidence decides which routes can move before their deadlines.', example: 'IELTS 7.0, English medium of instruction letter, or none yet', placeholder: 'IELTS, TOEFL, medium of instruction, or none yet', min: 3 },
    { key: 'documents_ready_status', label: 'Are core documents ready?', why: 'Deciding fact. Documents decide deadline feasibility, especially inside 30 days.', example: 'Core documents ready', placeholder: 'Choose one', choices: [{ value: 'ready', label: 'Core documents ready' }, { value: 'not_ready', label: 'Documents not ready yet' }], min: 3 },
    { key: 'constraints_or_none', long: true, label: 'Hard constraints, or none?', why: 'Deciding fact. Write none if there are none. Fully funded only, no portal, and fee limits change the screen.', example: 'None, or fully funded only and cannot pay application fees', placeholder: 'None, or your hard constraints', min: 3 },
    { key: 'notes', label: 'Grade, GPA or degree class?', why: 'Deciding fact. Grade thresholds quietly disqualify more routes than field does.', example: 'Second Class Upper, 3.77 CGPA, or WAEC with 5 distinctions', placeholder: 'Your grade, GPA or class', min: 3 },
    { key: 'budget', label: 'What fees budget can you cover?', why: 'Deciding fact. Partial funding only helps if the remaining fees are actually payable.', example: 'Full funding only, or up to ₦2,000,000 a year for fees and living costs', placeholder: 'Full funding only, or your yearly budget', min: 3 },
    { key: 'documents', long: true, kind: 'link', label: 'Add documents or links, if ready', why: 'Transcript, CV and passport status decide deadline feasibility. Add links now, private upload opens after payment.', example: 'Upload transcript or CV, or paste a profile link.', placeholder: 'Optional link or note', optional: true, upload: true },
  ]},
  'grant-hunter-operator': { later: 'Agents match your project brief to ready public inventory and start immediately. Files only when a matched grant needs them.', questions: [
    { key: 'applicant_type', label: 'Who is applying?', why: 'Applicant type decides which grants are open to you.', example: 'Registered business, nonprofit, community project, research team', placeholder: 'Business, nonprofit, project or team', choices: ['Business', 'Nonprofit', 'Community project', 'Research team'], min: 3 },
    { key: 'funding_purpose', long: true, label: 'What should the grant fund?', why: 'A clear purpose makes fit screening fast and honest.', example: 'Equipment and training for a youth coding programme serving 200 learners.', placeholder: 'What the money will do', min: 12 },
    { key: 'sector', label: 'What sector is this in?', why: 'Most grants are sector specific.', example: 'Education, health, climate, agriculture, technology', placeholder: 'Your sector', min: 3 },
    { key: 'operating_country', label: 'Where do you operate?', why: 'Country decides geographic eligibility.', example: 'Nigeria, Kenya, Ghana, United Kingdom', placeholder: 'Operating country', min: 2 },
    { key: 'registration_status', label: 'Registration status?', why: 'Deciding fact. Many grants are closed to unregistered applicants, and agents must not prepare those packs.', example: 'CAC registered business since 2024, registered nonprofit, or not registered yet', placeholder: 'Registered, registering, or not registered', min: 3 },
    { key: 'funding_amount', label: 'How much funding do you need?', why: 'Deciding fact. Amount range decides which grants are worth a draft pack.', example: '₦5,000,000 to ₦20,000,000, or USD 10,000 to USD 50,000', placeholder: 'Amount range with currency', min: 3 },
    { key: 'exclusions', long: true, label: 'Who can sign, and what is excluded?', why: 'Deciding fact. Declarations pause for an authorised signer, and exclusions stop wasted eligibility work.', example: 'Director signs declarations. No loans, no equity, no grants requiring 50 percent match.', placeholder: 'Authorised signer and hard exclusions', min: 8 },
    { key: 'documents', long: true, kind: 'link', label: 'Add a profile, proposal or link, if ready', why: 'Optional now. Research can start without the full file pack.', example: 'Upload a pitch deck or paste your website.', placeholder: 'Optional link or note', optional: true, upload: true },
  ]},
  'client-acquisition-operator': { later: 'Client Acquisition is the only execution that needs your data before hunting begins. Hunting starts once offer, ideal client, market, proof and pricing are complete.', questions: [
    { key: 'service_offered', label: 'What exact service are you selling?', why: 'Strongest gate: name the service, who it helps and the outcome. Vague offers cannot start.', example: 'Website redesign for private clinics that lifts bookings', placeholder: 'Exact service, buyer and outcome', min: 24 },
    { key: 'ideal_client', label: 'Who is your ideal client?', why: 'Name a specific segment. Everyone, anyone, businesses or people alone cannot start.', example: 'Private clinics with 10 plus staff and online booking', placeholder: 'Specific buyer segment', min: 12 },
    { key: 'target_market', label: 'Which market should we target?', why: 'Name geography, channel or sector. Worldwide or everywhere alone cannot start.', example: 'Private clinics in Lagos and Abuja, English speaking', placeholder: 'Geography, channel or sector', min: 8 },
    { key: 'proof_or_assets', long: true, label: 'What concrete proof can we cite?', why: 'Required before hunting. Give a number, link, client, result, testimonial, portfolio, case study, sample, credential or demo. No proof cannot start.', example: '12 clinic websites delivered, portfolio link, bookings up 31 percent for one client', placeholder: 'Concrete proof with number or link', min: 16 },
    { key: 'offer_pricing', label: 'What does the offer cost?', why: 'Required before hunting. State an amount or clear range, retainer, hourly rate or project fee. Negotiable or depends alone cannot start.', example: 'NGN 450,000 per website project, or USD 500 monthly retainer', placeholder: 'Amount, range, retainer or hourly rate', min: 8 },
    { key: 'channel', long: true, label: 'Authorised channel and sending identity?', why: 'Deciding fact. Outreach only moves through a channel and identity you authorise. Contact-ready means named prospect, verified route, fit reason, personalised message and authorised channel.', example: 'WhatsApp from our business number and email from hello at our domain. No cold calls.', placeholder: 'Authorised channel, sending identity and limits', min: 12 },
    { key: 'exclusions', long: true, label: 'Who must we never contact?', why: 'Deciding fact. Exclusions and compliance limits protect your sender reputation.', example: 'No current clients, no competitors, no businesses under 10 staff, no purchased lists.', placeholder: 'Do-not-contact rules and compliance limits', min: 12 },
    { key: 'documents', long: true, kind: 'link', label: 'Add extra proof files, if ready', why: 'Optional extra files. The proof answer above is what starts the hunt.', example: 'Upload a case study or paste another link.', placeholder: 'Optional link or note', optional: true, upload: true },
  ]},
  'airdrop-hunting-operator': { later: 'Agents match your brief to ready programme inventory and start monitoring immediately. A public wallet address only when a programme needs it. Never a seed phrase, private key or password.', questions: [
    { key: 'ecosystem_preference', label: 'Which ecosystems should we watch?', why: 'Write open for the widest safe search.', example: 'Base, Solana, Ethereum, or open', placeholder: 'Chains or ecosystems, or open', choices: ['Open', 'Base', 'Solana', 'Ethereum', 'Multiple chains'], min: 3 },
    { key: 'participation_profile', long: true, label: 'How do you want to participate?', why: 'This sets task limits and risk boundaries.', example: 'Free tasks only, no spending, 30 minutes a day, testnets welcome.', placeholder: 'Time, spending limit and task preferences', min: 8 },
    { key: 'region_country', label: 'Which country are you participating from?', why: 'Some programmes restrict regions.', example: 'Nigeria, Ghana, Kenya, United Kingdom', placeholder: 'Your country', min: 2 },
    { key: 'budget', label: 'Spend limit for tasks?', why: 'Deciding fact. Agents never spend past this limit, and zero is a valid limit.', example: 'Zero spend only, or up to USD 20 total for gas across the window', placeholder: 'Zero, or exact spend limit', min: 3 },
    { key: 'exclusions', long: true, label: 'Tasks and checks you will not do?', why: 'Deciding fact. KYC, capital lockups and social tasks decide which programmes are real for your wallet.', example: 'No KYC, no capital lockup, no buying tokens. Testnets and free tasks only.', placeholder: 'Hard exclusions for programmes and tasks', min: 8 },
    { key: 'public_wallet', kind: 'wallet', label: 'Public wallet address, if ready', why: 'Deciding fact when a programme checks eligibility on-chain. Public address only, never seed phrase or private key.', example: '0x followed by 40 characters', placeholder: 'Optional public wallet address', optional: true },
  ]},
}
// Application execution pack: agents run applications, so every brief
// carries the application email, profile links, account-creation
// consent and staged identity documents. Approval always comes before
// account creation or submission. Never passwords, OTPs or keys.
const APPLICATION_QUESTIONS: GuidedQuestion[] = [
  { key: 'access_mode', label: 'How will final submission work?', why: 'Choose the access mode. Never share a password or OTP. Login-only actions stay with you, declarations stay with an authorised representative.', example: 'Customer account required is safest for portals', placeholder: 'Choose access mode', choices: [{ value: 'public_form', label: 'Public form' }, { value: 'customer_account', label: 'Customer account required' }, { value: 'organisation_authorised', label: 'Organisation authorised representative' }], optional: true },
  { key: 'existing_accounts', long: true, label: 'Existing accounts or authorised channel, if any', why: 'Name platforms or channels only. Never enter passwords, OTPs or private keys.', example: 'LinkedIn, university portal, business email domain', placeholder: 'Optional platform names or links', optional: true },
  { key: 'application_email', kind: 'email', label: 'Which email should applications use?', why: 'The AI agent applies in your name, so replies and account links must land in an inbox you control. Confirm this email or change it.', example: 'The email you check every day', placeholder: 'Application email', optional: true },
  { key: 'profile_links', long: true, kind: 'link', label: 'Add profile links, if ready', why: 'LinkedIn, GitHub, portfolio or organisation pages the AI agent may cite. One full https link per line.', example: 'https://linkedin.com/in/your-name', placeholder: 'Optional https links, one per line', optional: true },
  { key: 'account_creation_consent', label: 'How should account-based applications be handled?', why: 'Agents prepare account-based work, but they never sign in as you. You sign in, handle codes and press submit, so it counts as submitted only once that is recorded. Never share a password or code.', example: 'Prepare them for me is the safest default', placeholder: 'Choose one', choices: ['Use only accounts I already have', 'Ask me before creating any account'], optional: true },
  { key: 'identity_documents_status', label: 'Identity documents, when needed?', why: 'Deciding fact. Passport, transcript, registration or tax files are requested only when a specific application needs them, never upfront for research.', example: 'Ask me when a specific application needs them', placeholder: 'Choose one', choices: ['Ready to upload when a specific application needs them', 'Ask me when a specific application needs them', 'Not ready yet, research first'] },
]
for (const [slug, pack] of Object.entries(GUIDED_PACKS)) { if (slug !== 'client-acquisition-operator') pack.questions.splice(Math.max(0, pack.questions.length - 1), 0, ...APPLICATION_QUESTIONS) }
function GuidedInputPack({ slug, values, onChange, onComplete, completeLabel, supplied, applicationEmail, onUpload, busy, uploadUnavailableReason, initialReview, focusKey, focusNonce, onBack }: {
  slug: string; values: Record<string, string>; onChange: (values: Record<string, string>) => void; onComplete: () => void; completeLabel: string; initialReview?: boolean; focusKey?: string; focusNonce?: number;
  supplied?: string; applicationEmail?: string; onUpload?: (file: File, progress: (percent: number) => void) => Promise<string>; busy?: boolean; uploadUnavailableReason?: string; onBack?: () => void
}) {
  const pack = GUIDED_PACKS[slug] || GUIDED_PACKS['job-application-operator']
  const [index, setIndex] = useState(() => { const qs = (GUIDED_PACKS[slug] || GUIDED_PACKS['job-application-operator']).questions; if (initialReview) return qs.length; const focused = focusKey ? qs.findIndex((q) => q.key === focusKey) : -1; if (focused >= 0) return focused; const missing = qs.findIndex((q) => !q.optional && (values[q.key] || '').trim().length < (q.min || 3)); return missing >= 0 ? missing : 0 })
  const valuesRef = useRef(values); valuesRef.current = values
  const [returnToReview, setReturnToReview] = useState(false); const [uploadNotice, setUploadNotice] = useState(''); const headingRef = useRef<HTMLHeadingElement>(null); const [uploads, setUploads] = useState<{ id: string; name: string; percent: number; status: 'uploading' | 'done' | 'error'; error?: string; file: File }[]>([])
  const review = index >= pack.questions.length
  const question = pack.questions[Math.min(index, pack.questions.length - 1)]
  const value = values[question.key] || (question.key === 'application_email' ? applicationEmail || '' : '')
  const secretLike = /\b(seed phrase|private key|password|mnemonic)\b/i.test(value) || /\b(?:[a-z]+\s+){11,23}[a-z]+\b/i.test(value.trim()) && question.kind === 'wallet'
  const walletValid = question.kind !== 'wallet' || !value.trim() || /^0x[a-fA-F0-9]{40}$/.test(value.trim()) || /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value.trim())
  const emailValid = question.kind !== 'email' || !value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  const linksValid = question.key !== 'profile_links' || !value.trim() || value.trim().split(/\s+/).every((link) => /^https:\/\/[^\s]+\.[^\s]+$/i.test(link))
  const valid = !secretLike && walletValid && emailValid && linksValid && (question.optional || value.trim().length >= (question.min || 3))
  const answered = pack.questions.filter((q) => !q.optional && (values[q.key] || '').trim().length >= (q.min || 3)).length
  const required = pack.questions.filter((q) => !q.optional).length
  const setValue = (key: string, next: string) => onChange({ ...values, [key]: next })
  useEffect(() => { headingRef.current?.focus({ preventScroll: true }) }, [index])
  useEffect(() => { if (!focusKey || !focusNonce) return; const at = pack.questions.findIndex((q) => q.key === focusKey); if (at >= 0) { setReturnToReview(false); setIndex(at) } }, [focusKey, focusNonce])
  const runUpload = async (item: { id: string; file: File }) => {
    if (!onUpload) return
    setUploads((items) => items.map((x) => x.id === item.id ? { ...x, status: 'uploading', percent: 0, error: undefined } : x))
    try {
      const line = await onUpload(item.file, (percent) => setUploads((items) => items.map((x) => x.id === item.id ? { ...x, percent } : x)))
      const latest = valuesRef.current; onChange({ ...latest, documents: [latest.documents, line].filter(Boolean).join('\n') })
      setUploads((items) => items.map((x) => x.id === item.id ? { ...x, status: 'done', percent: 100 } : x))
    } catch (error) {
      setUploads((items) => items.map((x) => x.id === item.id ? { ...x, status: 'error', error: error instanceof Error ? error.message : 'Upload failed. Try again.' } : x))
    }
  }
  const addFiles = (files: FileList | null) => {
    if (!files || !onUpload) return
    const all = Array.from(files); const accepted = all.filter((file) => file.size > 0 && file.size <= 25 * 1024 * 1024 && /\.(pdf|doc|docx|txt|csv|png|jpe?g|webp)$/i.test(file.name)); setUploadNotice(all.length > 10 ? 'Only the first 10 files were added.' : accepted.length < all.length ? 'Some files were skipped. Use PDF, Word, text, CSV or image files up to 25 MB.' : ''); const items = accepted.slice(0, 10).map((file) => ({ id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`, name: file.name, percent: 0, status: 'uploading' as const, file }))
    setUploads((current) => [...current, ...items])
    items.forEach((item) => { void runUpload(item) })
  }
  return <div className="guided-pack">
    <div className="guided-pack-head"><span>{review ? 'Review' : question.optional ? 'Optional' : `Step ${index + 1} of ${required}`}</span><b>{answered === required ? 'Ready to review' : `${required - answered} answer${required - answered === 1 ? '' : 's'} left`}</b></div>
    <div className="guided-progress" role="progressbar" aria-label="Brief progress" aria-valuemin={0} aria-valuemax={required} aria-valuenow={answered}><i style={{ width: `${review ? 100 : (answered / required) * 100}%` }} /></div>
    {supplied && index === 0 && !review && <p className="guided-supplied">Using {supplied}</p>}
    {!review ? <>
      <h3 className="guided-question" ref={headingRef} tabIndex={-1}>{question.label}</h3>
      {question.choices && <div className="guided-choices">{question.choices.map((choice) => { const option = typeof choice === 'string' ? { value: choice, label: choice } : choice; return <button type="button" key={option.value} className={value === option.value ? 'selected' : ''} aria-pressed={value === option.value} onClick={() => setValue(question.key, option.value)}>{option.label}</button> })}</div>}
      {question.long || question.choices ? <textarea className="guided-answer guided-answer--custom" rows={3} value={value} onChange={(e) => setValue(question.key, e.target.value)} placeholder={question.placeholder} aria-label={question.label} aria-describedby="guided-answer-help" /> : <input className="guided-answer" value={value} onChange={(e) => setValue(question.key, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && valid) { e.preventDefault(); setIndex(returnToReview ? pack.questions.length : index + 1); setReturnToReview(false) } }} placeholder={question.placeholder} aria-label={question.label} aria-describedby="guided-answer-help" autoComplete="off" />}<span id="guided-answer-help" className="guided-help">{question.optional ? 'Optional' : ''}</span>
      {question.upload && <div className="guided-upload">
        {onUpload ? <label className="guided-drop"><input className="needs-info-file-input" type="file" aria-label="Add documents" multiple accept=".pdf,.doc,.docx,.txt,.csv,.png,.jpg,.jpeg,.webp" onChange={(e) => { addFiles(e.currentTarget.files); e.currentTarget.value = '' }} /><strong>Add documents</strong><span>Tap to choose up to 10 files. Private upload, 25 MB each. Your typed answer stays.</span></label>
        : <p className="guided-upload-note" role="status">{uploadUnavailableReason || 'This new pursuit is not paid yet, so there is nowhere private to attach a file. Paste a link above or skip. After checkout and payment verification, upload opens on this pursuit in Pursuit.'}</p>}
        {uploadNotice && <p className="guided-error" role="status">{uploadNotice}</p>}{uploads.map((item) => <div className={`guided-file ${item.status}`} key={item.id}><div><strong>{item.name}</strong><span>{item.status === 'done' ? 'Uploaded privately' : item.status === 'error' ? item.error : `Uploading ${item.percent}%`}</span></div>{item.status === 'uploading' && <progress value={item.percent} max={100} />}{item.status === 'error' && <button type="button" onClick={() => void runUpload(item)}>Retry</button>}{item.status !== 'uploading' && <button type="button" className="guided-remove" onClick={() => setUploads((items) => items.filter((x) => x.id !== item.id))}>Remove</button>}</div>)}
      </div>}
      {!valid && value.trim() && <p className="guided-error" role="alert">{secretLike ? 'Never enter a seed phrase, private key, password or code.' : !walletValid ? 'Enter a public wallet address only, or skip this step.' : !emailValid ? 'That email does not look complete. Applications need an inbox you control.' : !linksValid ? 'Use full https links, one per line, or skip this step.' : `Add at least ${question.min || 3} characters so research starts in the right place.`}</p>}
      <div className="guided-nav">
        {(index > 0 || onBack) && <button type="button" className="guided-back" onClick={() => index > 0 ? setIndex(index - 1) : onBack?.()}>Back</button>}
        <button type="button" className="cmd-approve guided-next" disabled={!valid || uploads.some((x) => x.status === 'uploading')} onClick={() => { if (question.key === 'application_email' && value.trim() && !values.application_email) setValue('application_email', value.trim()); setIndex(returnToReview ? pack.questions.length : index + 1); setReturnToReview(false) }}>{returnToReview ? 'Back to review' : question.optional && !value.trim() ? 'Skip' : index === pack.questions.length - 1 ? 'Review' : 'Continue'}</button>
      </div>
    </> : <>
      <h3 className="guided-question" ref={headingRef} tabIndex={-1}>Check your brief</h3>
      
      <dl className="guided-review">{pack.questions.map((q, i) => <div key={q.key}><dt>{q.label}</dt><dd>{values[q.key]?.trim() || (q.key === 'application_email' ? applicationEmail || 'Not supplied yet' : 'Not supplied yet')}</dd><button type="button" onClick={() => { setReturnToReview(true); setIndex(i) }}>Edit</button></div>)}</dl>
      <div className="guided-nav"><button type="button" className="guided-back" onClick={() => setIndex(pack.questions.length - 1)}>Back</button><button type="button" className="cmd-approve guided-next" disabled={busy || answered < required} aria-busy={Boolean(busy)} onClick={onComplete}>{busy ? 'Saving your brief...' : completeLabel}</button></div>
    </>}
  </div>
}

function StartPage({ offer, currencyNote, onNavigate, account }: { offer: Offer; currencyNote: string; onNavigate: (hash: string) => void; account?: { email: string; name?: string } }) {
  const script = INTAKE[offer.slug] || INTAKE['job-application-operator']
  const draftKey = `drp_intake_${account ? 'app' : 'public'}_${offer.slug}`
  const draft = readExpiring<any>(sessionStorage, draftKey, {})
  const [step, setStep] = useState(() => Math.min(8, Math.max(0, Number(draft.step) || 0)))
  const [answers, setAnswers] = useState<{ goal: string; readiness: string; volume: string; notes: string; name: string; email: string }>({ goal: '', readiness: '', volume: '', notes: '', name: account?.name || '', email: account?.email || '', ...(draft.answers || {}), ...(account ? { email: account.email, name: draft.answers?.name || account.name || '' } : {}) })
  const purchasableScopes = (offer.scopes?.length ? offer.scopes : offer.windows || []).filter((scope) => scope.purchasable && scope.id !== 'scholarship-sprint-3d')
  const [scopeId, setScopeId] = useState(() => { const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] || window.location.search).get('scope'); return purchasableScopes.some((scope) => scope.id === fromUrl) ? fromUrl : purchasableScopes.some((scope) => scope.id === draft.scopeId) ? draft.scopeId : offer.defaultScopeId || purchasableScopes[0]?.id || '' })
  const selectedScope = purchasableScopes.find((scope) => scope.id === scopeId) || purchasableScopes[0]
  const windowDays = selectedScope?.days || 7
  const [inputPack, setInputPack] = useState<Record<string, string>>(draft.inputPack || {})
  const [idempotencyKey] = useState(() => draft.idempotencyKey || (crypto.randomUUID ? crypto.randomUUID() : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`))
  useEffect(() => { writeExpiring(sessionStorage, draftKey, { step, answers, scopeId, windowDays, inputPack, idempotencyKey }, PII_SESSION_TTL_MS) }, [draftKey, step, answers, scopeId, windowDays, inputPack, idempotencyKey])
  useEffect(() => { setInputPack((pack) => ({ ...pack, ...(offer.slug === 'scholarship-operator' && !pack.study_level && answers.goal ? { study_level: answers.goal } : {}), ...(offer.slug === 'job-application-operator' && !pack.target_location && /remote|local/i.test(answers.goal) ? { target_location: answers.goal } : {}) })) }, [answers.goal, offer.slug])
  const [brief, setBrief] = useState<any>(null)
  const [consent, setConsent] = useState(false); const [marketingConsent, setMarketingConsent] = useState(false); const [buyerConfirmationCapacity, setBuyerConfirmationCapacity] = useState(5)
  const [consentError, setConsentError] = useState(false)
  const consentRef = useRef<HTMLInputElement>(null)
  const promoRef = useRef<HTMLInputElement>(null)
  const promoDetailsRef = useRef<HTMLDetailsElement>(null)
  const [state, setState] = useState<{ type: 'idle' | 'loading' | 'error' | 'success'; message: string }>({ type: 'idle', message: '' })
  const [checkoutAction, setCheckoutAction] = useState<'pay' | 'retry' | ''>('')
  const [checkoutRetry, setCheckoutRetry] = useState<{ id: string; token: string } | null>(null)
  const retryCheckout = async () => {
    if (!checkoutRetry || checkoutAction) return
    setCheckoutAction('retry')
    setState({ type: 'loading', message: '' })
    try {
      const response = await fetch(api('/api/executions/checkout/resume'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ ...checkoutRetry, source: account ? 'app_marketplace' : 'public' }) })
      const data = await response.json()
      if (!response.ok || !data.ok || !data.checkout_url) throw new Error(data.error || 'Checkout did not open.')
      window.location.assign(data.checkout_url)
    } catch (error) { setState({ type: 'error', message: error instanceof Error ? error.message : 'Checkout did not open.' }) } finally { setCheckoutAction('') }
  }
  const [promo, setPromo] = useState<any>(null)
  const [promoCode, setPromoCode] = useState(() => { try { const savedAt = Number(localStorage.getItem('drp_promo_saved_at') || 0); if (savedAt && Date.now() - savedAt > 7 * 86400000) { localStorage.removeItem('drp_promo'); localStorage.removeItem('vo_promo'); return '' } return (localStorage.getItem('drp_promo') || localStorage.getItem('vo_promo') || '').trim().toUpperCase().slice(0, 32) } catch { return '' } })
  const total = account ? 7 : 9
  const selectedWindow = selectedScope
  const priceKnown = Boolean(selectedWindow?.display)
  const dueDisplay = promo?.ok ? promo.depositDisplay : selectedWindow?.chargeDisplay || offer.chargeDisplay || selectedWindow?.display || offer.depositDisplay
  useEffect(() => { if (!promoCode) { setPromo(null); return } const t = setTimeout(async () => { try { const r = await fetch(api('/api/executions/promo/validate'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: offer.slug, promoCode, scopeId, windowDays }) }); const d = await r.json(); setPromo(d.ok ? d : { ok: false }) } catch { setPromo({ ok: false }) } }, 500); return () => clearTimeout(t) }, [promoCode, offer.slug, scopeId, windowDays])
  const pick = (key: string, value: string) => { setAnswers((a) => ({ ...a, [key]: value })); setStep((v) => v + 1) }
  const firstStep = useRef(true)
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return }
    const question = document.querySelector<HTMLElement>('.chat-intake .chat-q')
    if (question) { question.tabIndex = -1; question.focus({ preventScroll: true }) }
  }, [step])
  const parseBrief = async (finalAnswers = answers) => {
    try {
      const response = await fetch(api('/api/executions/intake/parse'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: offer.slug, answers: finalAnswers }) })
      const data = await response.json(); if (data.ok) setBrief(data.brief)
    } catch { setBrief({ ...finalAnswers, summary: [finalAnswers.goal, finalAnswers.readiness, finalAnswers.volume, finalAnswers.notes].filter(Boolean).join('. ') }) }
  }
  const submit = async () => {
    if (checkoutAction) return
    if (!consent) { setConsentError(true); consentRef.current?.focus(); consentRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return }
    if (promoCode && !promo?.ok) { if (promoDetailsRef.current) promoDetailsRef.current.open = true; promoRef.current?.focus(); promoRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return }
    setCheckoutAction('pay')
    setState({ type: 'loading', message: '' })
    const details = `Goal: ${answers.goal}. Readiness: ${answers.readiness}. Volume: ${answers.volume}. Notes: ${answers.notes || 'none'}. Brief: ${brief?.summary || ''}`
    try {
      const response = await fetch(api('/api/executions/checkout'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ slug: offer.slug, scopeId, windowDays, inputPack: { access_mode: selectedScope?.accessMode, ...inputPack }, name: answers.name, email: account?.email || answers.email, business: `${answers.name} pursuit`, role: '', listSize: answers.volume, details, consent, marketingConsent, contractAcknowledgement: offer.contractVersion || 'open-sprint-v1', buyerConfirmationCapacity, promoCode: promoCode || undefined, source: account ? 'app_marketplace' : 'public', attributionRef: attributionRef() || undefined, attributionSource: attributionRef() ? 'share' : undefined, idempotencyKey }) })
      const data = await response.json(); if (!response.ok || !data.ok) throw new Error(data.error || 'Checkout could not be started.')
      sessionStorage.setItem('drp_payment_return', JSON.stringify({ id: data.id, token: data.statusToken }))
      if (data.checkout_url) { try { sessionStorage.removeItem(draftKey) } catch { /* storage unavailable */ } window.location.assign(data.checkout_url); return }
      if (data.status === 'queued' || data.idempotentReplay) {
        try { sessionStorage.removeItem(draftKey) } catch { /* storage unavailable */ }
        setCheckoutRetry(null)
        setState({ type: 'success', message: data.next || (account ? `Order ${data.id} is confirmed and added to your dashboard.` : `Order ${data.id} is confirmed. Check ${answers.email} for your order confirmation email with a create-password link, then log in at app.dropimus.com.`) })
        return
      }
      /* Checkout failed after the order saved: say so plainly with
         the provider reason and a retry, never a false success. */
      setCheckoutRetry({ id: data.id, token: data.statusToken })
      setState({ type: 'error', message: `${data.checkout_error || 'Checkout did not open.'} Order ${data.id} is saved and unpaid. Retry checkout below, no need to answer again.` })
    } catch (error) { setState({ type: 'error', message: error instanceof Error ? error.message : 'Checkout could not be started.' }) } finally { setCheckoutAction('') }
  }
  const choices = (items: [string, string][] | string[], key: string) => <div className="chat-choices">{items.map((item) => { const [label, help] = Array.isArray(item) ? item : [item, '']; return <button type="button" className={`chat-choice${(answers as any)[key] === label ? ' selected' : ''}`} aria-pressed={(answers as any)[key] === label} key={label} onClick={() => pick(key, label)}>{label}{help && <small>{help}</small>}</button> })}</div>
  const Root = account ? 'section' : 'main'
  return <Root className={`execution-page${account ? ' execution-page--app' : ''}`}><div className="execution-page-inner">
    <a className="execution-back" href={account ? '#/dashboard/marketplace' : `/executions/${offer.slug}`} onClick={() => onNavigate(account ? '#/dashboard/marketplace' : '#/')}>{account ? 'Back to Buy more' : 'Back to scopes'}</a>
    <div className="execution-detail-head start-head simple-start-head"><h1>{offer.name}</h1><p>{selectedScope?.display || purchasableScopes[0]?.display || offer.pilotDisplay} · Brief once, then pay.</p></div>
    <section className="chat-intake" aria-label="Conversational intake">
      <div className="chat-progress"><i style={{ width: `${Math.min(100, (((account && step === 8 ? 6 : step) + 1) / total) * 100)}%` }} /></div>
      {step === 0 && <><h2 className="chat-q">{script.goalQ}</h2>{choices(script.goals, 'goal')}</>}
      {step === 1 && <><h2 className="chat-q">{script.readyQ}</h2>{choices(script.ready, 'readiness')}</>}
      {step === 2 && <><h2 className="chat-q">{script.volumeQ}</h2>{choices(script.volumes, 'volume')}</>}
      {step === 3 && <><h2 className="chat-q">Anything we must know?</h2><div className="chat-input"><textarea value={answers.notes} onChange={(e) => setAnswers((a) => ({ ...a, notes: e.target.value }))} placeholder={script.example} rows={4} /><div className="chat-nav"><button className="button button-dark" onClick={() => setStep(4)}>Continue</button></div></div></>}
      {step === 4 && <><h2 className="chat-q">Your brief</h2><GuidedInputPack slug={offer.slug} values={{ ...inputPack, ...(offer.slug === 'scholarship-operator' && !inputPack.study_level ? { study_level: answers.goal } : {}), ...(offer.slug === 'job-application-operator' && !inputPack.target_location && /remote|local/i.test(answers.goal) ? { target_location: answers.goal } : {}) }} onChange={setInputPack} onComplete={() => setStep(5)} completeLabel="Continue" supplied={account ? `${account.name || 'Your account'} · ${account.email}` : answers.email || undefined} applicationEmail={account?.email || answers.email || undefined} onBack={() => setStep(3)} /></>}
      {step === 5 && <><h2 className="chat-q">Choose scope</h2>{purchasableScopes.length === 0 && <p className="capacity-state" role="status">Tell the agent what you need. <a href="/contact">Request execution</a></p>}<div className="window-choices scope-choices simple-scopes">{purchasableScopes.map((scope) => <button type="button" key={scope.id} className={scopeId === scope.id ? 'selected' : ''} aria-pressed={scopeId === scope.id} onClick={() => { if (scope.purchasePath) { window.location.href = scope.purchasePath; return } setScopeId(scope.id); if (account) { setStep(8); void parseBrief() } else setStep(6) }}><span className="simple-scope-top"><strong>{scope.id === 'scholarship-full-access-applications' ? 'Full Access + Preparation Workflows' : scope.name}</strong><span>{scope.display}</span></span><SimpleBullets slug={offer.slug} scope={scope} /></button>)}</div></>}
      {step === 6 && <><h2 className="chat-q">What is your name?</h2><div className="chat-input"><input value={answers.name} onChange={(e) => setAnswers((a) => ({ ...a, name: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter' && answers.name.trim().length >= 2) setStep(7) }} autoComplete="name" placeholder="Your full name" /><div className="chat-nav"><button className="button button-dark" disabled={answers.name.trim().length < 2} onClick={() => setStep(7)}>Continue</button></div></div></>}
      {step === 7 && <><h2 className="chat-q">Your email</h2><div className="chat-input"><input type="email" value={answers.email} onChange={(e) => setAnswers((a) => ({ ...a, email: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(answers.email)) { setStep(8); void parseBrief() } }} autoComplete="email" placeholder="you@example.com" /><div className="chat-nav"><button className="button button-dark" disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(answers.email)} onClick={() => { setStep(8); void parseBrief() }}>Continue</button></div></div></>}
      {step === 8 && <><h2 className="chat-q">Confirm</h2>
        <div className="chat-summary confirm-summary simple-confirm">
          <h3>{selectedScope?.name}</h3>
          {selectedScope && <SimpleBullets slug={offer.slug} scope={selectedScope} />}
          <dl>
            <div><dt>For</dt><dd>{answers.name} · {account?.email || answers.email}</dd></div>
            <div className="confirm-total"><dt>Due today</dt><dd>{priceKnown ? dueDisplay : <Sk className="sk-inline" />}{promo?.ok ? ` (promo saves ${promo.discountDisplay})` : ''}</dd></div>
          </dl>
        </div>
        <div className="simple-confirmations"><span>Confirmations you can do</span><div className="chat-choices">{[0,1,5,10].map((value) => <button type="button" key={value} className={`chat-choice${buyerConfirmationCapacity === value ? ' selected' : ''}`} aria-pressed={buyerConfirmationCapacity === value} onClick={() => setBuyerConfirmationCapacity(value)}>{value}</button>)}</div></div>
        <TermsDisclosure offer={offer} scope={selectedScope} currencyNote={currencyNote} />
        <label className={`execution-consent${consent ? ' checked' : ''}${consentError && !consent ? ' consent-error' : ''}`}><input ref={consentRef} type="checkbox" checked={consent} aria-invalid={consentError && !consent} onChange={(e) => { setConsent(e.target.checked); if (e.target.checked) setConsentError(false) }} /><span>I approve this brief and standing authorisation for public no-login work in scope. Restricted steps pause for me. Submitted minimum 0. No result guaranteed.</span></label>
        <label className={`execution-consent${marketingConsent ? ' checked' : ''}`}><input type="checkbox" checked={marketingConsent} onChange={(e) => setMarketingConsent(e.target.checked)} /><span>Optional marketing updates.</span></label>
        {consentError && !consent && <p className="consent-helper" role="alert">Tick approval above, then pay.</p>}
        <p className="intake-note"><a href="https://dropimus.com/terms" target="_blank" rel="noopener noreferrer">Terms</a> · <a href="https://dropimus.com/privacy" target="_blank" rel="noopener noreferrer">Privacy</a> · <a href="https://dropimus.com/refunds" target="_blank" rel="noopener noreferrer">Refunds</a></p>
        <details ref={promoDetailsRef} className="promo-details" open={Boolean(promoCode && promo && !promo.ok)}><summary>Have a promo code?</summary><label>Promo code<input ref={promoRef} value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="Enter code" autoComplete="off" /></label>{promoCode && <p role="status">{promo?.ok ? `Promo applied. Due today ${promo.depositDisplay}.` : promo ? 'That code is not valid for this execution. Clear it to pay the normal price.' : <Sk className="sk-inline" />}</p>}{promoCode && <button type="button" className="button button-quiet" onClick={() => { setPromoCode(''); setPromo(null); try { localStorage.removeItem('drp_promo'); localStorage.removeItem('vo_promo'); localStorage.removeItem('drp_promo_saved_at') } catch { /* storage unavailable */ } }}>Clear promo code</button>}</details>
        {state.type === 'loading' ? <div className="sk-card" aria-busy="true" aria-label="Checkout"><Sk className="sk-line sk-w-55" /><Sk className="sk-line sk-w-80" /></div> : state.message && <p className={`execution-message ${state.type}`} role={state.type === 'error' ? 'alert' : 'status'}>{state.message}</p>}
        {checkoutRetry && state.type === 'error' && <div className="chat-nav"><button className="button button-dark" disabled={Boolean(checkoutAction)} onClick={retryCheckout}>{'Retry checkout'}{checkoutAction === 'retry' && <BusySkeleton />}</button><a className="button button-quiet" href={account ? `#/dashboard/marketplace/status?id=${checkoutRetry.id}&token=${checkoutRetry.token}` : `#/status?id=${checkoutRetry.id}&token=${checkoutRetry.token}`}>Finish payment</a></div>}
        <div className="chat-nav confirm-actions"><button className="button button-dark" disabled={!priceKnown || Boolean(checkoutAction)} aria-describedby={!consent ? 'pay-consent-hint' : undefined} onClick={submit}>{priceKnown ? `Pay ${dueDisplay}` : 'Pay for scope'}{checkoutAction === 'pay' && <BusySkeleton />}</button><button className="button button-quiet" disabled={Boolean(checkoutAction)} onClick={() => { setConsent(false); setBrief(null); setStep(0) }}>Edit brief</button></div>
        {!consent && <p className="consent-helper" id="pay-consent-hint">Tick approval above to pay.</p>}</>}
      {step > 0 && step !== 4 && step !== 8 && <div className="chat-nav"><button className="button button-quiet" disabled={Boolean(checkoutAction)} onClick={() => setStep(account && step === 8 ? 5 : step - 1)}>Back</button></div>}
    </section>
  </div></Root>
}

/* Payment return only (Victor, 28 Dec 2026): the old My AI agent /
   status page duplicated the dashboard and is removed. This page
   exists solely for Bachs success/cancel returns and unpaid retry.
   Activity, approvals, evidence and files live in the dashboard at
   app.dropimus.com; email only notifies. */
function PaymentReturnPage({ onNavigate, inApp = false }: { onNavigate: (hash: string) => void; inApp?: boolean }) {
  const saved = useMemo(() => { try { return JSON.parse(sessionStorage.getItem('drp_payment_return') || sessionStorage.getItem('vo_status') || 'null') as { id?: string; token?: string } | null } catch { return null } }, [])
  const params = new URLSearchParams(window.location.hash.split('?')[1] || '')
  const [id, setId] = useState(params.get('id') || saved?.id || '')
  const [token, setToken] = useState(params.get('token') || saved?.token || '')
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [payError, setPayError] = useState('')
  const load = useCallback(async (quiet = false) => {
    if (!id || !token) { if (!quiet) setError('This payment link is incomplete. Use the link from checkout, or log in at app.dropimus.com with your email.'); return }
    try {
      const response = await fetch(api(`/api/executions/status?id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`))
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok) throw new Error(payload.error || `We could not load this order (HTTP ${response.status}).`)
      setData(payload); setError('')
      try { sessionStorage.setItem('drp_payment_return', JSON.stringify({ id, token })); sessionStorage.removeItem('vo_status') } catch { /* storage unavailable */ }
    } catch (e) { if (!quiet) setError(e instanceof Error ? e.message : 'We could not load this order.') }
  }, [id, token])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!data || ['Successful', 'Free'].includes(data.entry?.paymentStatus)) return
    const timer = setInterval(() => { if (!document.hidden) void load(true) }, 30000)
    return () => clearInterval(timer)
  }, [data, load])
  const payNow = async () => {
    setBusy(true); setPayError('')
    try {
      const response = await fetch(api('/api/executions/checkout/resume'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id, token, source: inApp ? 'app_marketplace' : 'public' }) })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload.ok || !payload.checkout_url) throw new Error(payload.error || `Checkout did not open (HTTP ${response.status}). Nothing was charged.`)
      window.location.assign(payload.checkout_url)
    } catch (e) { setPayError(e instanceof Error ? e.message : 'Checkout did not open. Nothing was charged.'); setBusy(false) }
  }
  if (error && !data) return <section className="execution-page payment-return"><div className="execution-page-inner payment-return-inner">
    <p className="execution-kicker">Payment</p><h1>We could not load this order.</h1>
    <p className="execution-lede" role="alert">{error}</p>
    <div className="execution-actions">{inApp ? <a className="button button-dark" href="#/dashboard/overview">Open Overview</a> : <a className="button button-dark" href="https://app.dropimus.com/">Log in at app.dropimus.com</a>}<button type="button" className="execution-text-link" onClick={() => void load()}>Try again</button></div>
  </div></section>
  if (!data) return <PaymentSkeleton />
  const entry = data.entry || {}
  const setup = data.accountSetup || {}
  const paid = ['Successful', 'Free'].includes(entry.paymentStatus)
  const missingInputPack: string[] = entry.missingInputPack || []
  const waitingInputPack = paid && !(entry.states?.brief?.complete ?? entry.inputPackStatus === 'complete') && missingInputPack.length > 0
  return <section className="execution-page payment-return"><div className="execution-page-inner payment-return-inner">
    <p className="execution-kicker">{paid ? 'Payment confirmed' : 'Payment not completed'}</p>
    <h1>{waitingInputPack ? 'Payment verified' : paid ? 'Agent queued' : 'Finish payment'}</h1>
    <div className="payment-summary">
      <div><span>Outcome</span><strong>{entry.offerName}</strong></div>
      <div><span>Order</span><strong>{entry.id}</strong></div>
      <div><span>Amount</span><strong>{entry.depositDisplay || entry.pilotDisplay}</strong></div>
      <div><span>Status</span><strong>{entry.statusLabel}</strong></div>
    </div>
    {paid ? <>
      {waitingInputPack && <div className="payment-next-action" role="alert"><strong>Complete brief to start.</strong><p>Missing: {missingInputPack.map((field) => field.replaceAll('_', ' ')).join(' · ')}</p></div>}
      {setup.hasAccount
        ? <p className="execution-lede">{inApp ? (waitingInputPack ? 'Complete brief to start.' : 'Decisions and evidence live here.') : <>Your account is ready. Log in at <strong>app.dropimus.com</strong> with your email and password{waitingInputPack ? ', then open Pursuit to complete the missing input pack' : ''}. AI agent activity, decisions, evidence and files live in that dashboard. Email only notifies you.</>}</p>
        : setup.confirmationEmailSent
          ? <p className="execution-lede">Your order confirmation email was sent to <strong>{setup.email}</strong> with a create-password link. Open that email, create your password, then log in at <strong>app.dropimus.com</strong> with the same email and password. AI agent activity, decisions, evidence and files live in that dashboard. Email only notifies you; proof is not sent by email.</p>
          : <p className="execution-lede">Check <strong>{setup.email}</strong> for your order confirmation email with a create-password link, then log in at <strong>app.dropimus.com</strong>. If it has not arrived, use an email login code there instead. AI agent activity, decisions, evidence and files live in that dashboard. Email only notifies you.</p>}
      <div className="execution-actions">{inApp ? <><a className="button button-dark" href={waitingInputPack ? "#/dashboard/pursuit" : "#/dashboard/overview"}>{waitingInputPack ? "Complete brief" : "Open Overview"}</a><a className="button button-quiet" href="#/dashboard/marketplace">Buy more executions</a></> : <a className="button button-dark" href={waitingInputPack ? "https://app.dropimus.com/#/dashboard/pursuit" : "https://app.dropimus.com/"}>{waitingInputPack ? "Log in and complete brief" : "Log in to dashboard"}</a>}</div>
    </> : <>
      <p className="execution-lede">{inApp ? 'This order is saved in your account and unpaid. Nothing has been charged and work has not started. Pay now and payment returns to this dashboard.' : <>This order is saved and unpaid. Nothing has been charged and work has not started. After payment is verified, your order confirmation email will be sent to your checkout email with a create-password link. Create your password, then log in at <strong>app.dropimus.com</strong>. AI agent activity, decisions, evidence and files live in that dashboard. Email only notifies you.</>}</p>
      {payError && <p className="form-error" role="alert">{payError}</p>}
      <div className="execution-actions"><button type="button" className="button button-dark" disabled={busy} onClick={() => void payNow()}>{'Pay now'}{busy && <BusySkeleton />}</button>{inApp ? <a className="execution-text-link" href="#/dashboard/marketplace">Back to Buy more</a> : <a className="execution-text-link" href="https://app.dropimus.com/">Log in at app.dropimus.com</a>}</div>
    </>}
  </div></section>
}

/* Create password (Victor live bug, 28 Dec 2026): every click shows
   loading, success or a plain error. Nothing is swallowed. */
function SetupPage({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const params = new URLSearchParams(window.location.hash.split('?')[1] || window.location.search)
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(token ? '' : 'This create-password link is missing its token. Open the link from your order confirmation email, or log in at app.dropimus.com with an email code.')
  const [success, setSuccess] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (!token) { setError('This create-password link is missing its token. Open the link from your order confirmation email, or log in at app.dropimus.com with an email code.'); return }
    if (password.length < 10) { setError('Use a password of at least 10 characters.'); return }
    if (password !== confirm) { setError('The two passwords do not match. Enter the same password twice.'); return }
    setBusy(true); setError(''); setSuccess('')
    try {
      const response = await fetch(api('/api/executions/account/setup'), {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
        credentials: 'include', body: JSON.stringify({ token, password }),
        signal: AbortSignal.timeout(15000),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || `Password creation failed (HTTP ${response.status}). Try again, or log in at app.dropimus.com with an email code.`)
      setSuccess('Password created.')
      window.history.replaceState(null, '', `${window.location.pathname}#/dashboard`)
      setTimeout(() => onNavigate('#/dashboard'), 700)
    } catch (e) {
      const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')
      setError(timedOut ? 'That took too long and may not have saved. Try once more, or log in at app.dropimus.com with an email code.' : e instanceof Error ? e.message : 'Password creation failed. Try again.')
      setBusy(false)
    }
  }
  return <main className="execution-page app-auth"><div className="execution-page-inner app-auth-inner">
    <p className="execution-kicker">Your dashboard account</p>
    <h1>Create your password.</h1>
    <p className="execution-lede">This password logs you in at <strong>app.dropimus.com</strong> with your checkout email. AI agent activity, decisions, evidence and files live in that dashboard.</p>
    <form className="auth-form" onSubmit={(e) => void submit(e)} noValidate>
      <PasswordInput label="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus disabled={busy || Boolean(success)} />
      <p className="auth-hint">At least 10 characters.</p>
      <PasswordInput label="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" disabled={busy || Boolean(success)} />
      {error && <p className="form-error" role="alert">{error}</p>}
      {success && <p className="auth-success" role="status">{success}</p>}
      <button type="submit" className="button button-dark" disabled={busy || Boolean(success)}>{success ? 'Password created' : 'Create password'}{busy && <BusySkeleton />}</button>
    </form>
    <p className="auth-alt">Link expired or already used? <a href="#/dashboard" onClick={(e) => { e.preventDefault(); onNavigate('#/dashboard') }}>Log in with an email code instead</a>.</p>
  </div></main>
}

const fmtDate = (value?: string | null) => {
  if (!value) return ''
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date)
}
const humanStatus = (status?: string) => String(status || '').replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
function evidenceMeta(proof: any) {
  const link = String(proof.link || '')
  const thumbnail = String(proof.thumbnailUrl || '')
  const mime = String(proof.mimeType || '').toLowerCase()
  const ext = link.split('?')[0].split('.').pop()?.toLowerCase() || ''
  const typeByMime: Record<string, string> = {
    'application/pdf': 'PDF', 'image/png': 'PNG image', 'image/jpeg': 'JPEG image',
    'image/webp': 'WebP image', 'image/gif': 'GIF image', 'text/csv': 'CSV',
    'text/plain': 'Text file', 'application/json': 'JSON', 'application/zip': 'ZIP archive',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Spreadsheet',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Document',
  }
  const typeByExt: Record<string, string> = { pdf: 'PDF', png: 'PNG image', jpg: 'JPEG image', jpeg: 'JPEG image', webp: 'WebP image', gif: 'GIF image', csv: 'CSV', txt: 'Text file', json: 'JSON', zip: 'ZIP archive', xlsx: 'Spreadsheet', docx: 'Document' }
  const imageMime = mime.startsWith('image/')
  const imageExt = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)
  const thumbnailUrl = thumbnail || (imageMime || imageExt ? link : '')
  let host = ''
  try { host = link ? new URL(link).hostname.replace(/^www\./, '') : '' } catch { host = '' }
  const sourceLabel = String(proof.sourceLabel || '').trim()
  const size = proof.fileSizeBytes === null || proof.fileSizeBytes === undefined ? '' : formatBytes(Number(proof.fileSizeBytes))
  return {
    type: typeByMime[mime] || typeByExt[ext] || (link ? 'Source link' : 'Dashboard record'),
    mimeType: mime, fileName: String(proof.fileName || '').trim(), size,
    source: sourceLabel && host ? `${sourceLabel} · ${host}` : sourceLabel || host || 'Dropimus dashboard',
    sourceLabel, host, thumbnailUrl, isImage: Boolean(thumbnailUrl),
    capturedAt: proof.sourceCapturedAt || '', sha256: String(proof.contentSha256 || ''),
  }
}
function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
function downloadText(filename: string, lines: string[]) {
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
function proofPackLines(entry: any): string[] {
  const lines = [`Dropimus evidence file`, `Order: ${entry.id}`, `Outcome: ${entry.offerName}`, `Status: ${entry.statusLabel}`, '']
  for (const batch of entry.batches || []) lines.push(`Batch ${batch.seq}: ${batch.title} (${humanStatus(batch.status)})`, batch.summary || '', '')
  for (const proof of entry.proof || []) {
    const meta = evidenceMeta(proof)
    lines.push(`Evidence: ${proof.title}`, `Type: ${meta.type}${meta.mimeType ? ` (${meta.mimeType})` : ''}`, `Source: ${meta.source}`, `Uploaded: ${proof.uploadedAt}`)
    if (meta.fileName) lines.push(`File: ${meta.fileName}${meta.size ? ` · ${meta.size}` : ''}`)
    if (meta.capturedAt) lines.push(`Source captured: ${meta.capturedAt}`)
    if (meta.sha256) lines.push(`SHA-256: ${meta.sha256}`)
    lines.push(proof.detail || '', proof.link || '', '')
  }
  return lines
}
function actionTimeline(entry: any): { at: string; label: string; detail?: string }[] {
  const events: { at: string; label: string; detail?: string }[] = []
  if (entry.createdAt) events.push({ at: entry.createdAt, label: 'Order created' })
  if (entry.paymentStatus === 'Successful' && entry.paidAt) events.push({ at: entry.paidAt, label: 'Payment verified' })
  for (const batch of entry.batches || []) {
    if (batch.preparedAt) events.push({ at: batch.preparedAt, label: `Batch ${batch.seq} prepared`, detail: batch.title })
    if (batch.decidedAt) events.push({ at: batch.decidedAt, label: `Batch ${batch.seq} ${humanStatus(batch.status).toLowerCase()}` })
    if (batch.proofAt) events.push({ at: batch.proofAt, label: `Batch ${batch.seq} evidence uploaded` })
  }
  for (const proof of entry.proof || []) if (proof.uploadedAt) events.push({ at: proof.uploadedAt, label: 'Evidence uploaded', detail: proof.title })
  return events.sort((a, b) => String(a.at).localeCompare(String(b.at)))
}

function CmdIcon({ name }: { name: 'target' | 'shield' | 'stack' | 'doc' | 'receipt' | 'clock' | 'check' | 'grid' | 'activity' | 'plus' | 'user' | 'help' }) {
  const icons = { target: Target, shield: ShieldCheck, stack: Layers3, doc: FileText, receipt: ReceiptText, clock: Clock3, check: CircleCheck, grid: LayoutGrid, activity: Activity, plus: Plus, user: CircleUserRound, help: CircleHelp }
  const Icon = icons[name]
  return <Icon className="cmd-icon" strokeWidth={1.9} aria-hidden="true" />
}
function OperatorIndicator({ entry }: { entry: any }) {
  const state = entry.operatorState || { state: 'continue_shortly', label: 'Agent queued', detail: 'Work saved.', lastActivityAt: entry.updatedAt }
  const ago = (() => { if (!state.lastActivityAt) return ''; const t = new Date(String(state.lastActivityAt).includes('T') ? state.lastActivityAt : `${String(state.lastActivityAt).replace(' ', 'T')}Z`).getTime(); if (Number.isNaN(t)) return ''; const mins = Math.max(0, Math.round((Date.now() - t) / 60000)); return mins < 1 ? 'Updated just now' : mins < 60 ? `Updated ${mins} min ago` : `Updated ${fmtDate(state.lastActivityAt)}` })()
  const orbState = state.state === 'working' ? 'thinking' : state.state === 'waiting_approval' ? 'listening' : state.state === 'evidence_ready' ? 'speaking' : 'idle'
  // The shell stays fixed. Only the plasma inside moves: calm at idle,
  // visibly stronger and faster only on a truthful working heartbeat.
  const orbMotion = state.state === 'working'
    ? { energy: 0.86, swirl: 1, glow: 0.58, speed: 1.35, center: '#4055E8', glass: '#FFFFFF', plasma: '#D7E64B', accent: '#FFFFFF', rim: '#D7E64B' }
    : state.state === 'waiting_approval'
      ? { energy: 0.56, swirl: 0.34, glow: 0.4, speed: 0.68, center: '#4055E8', glass: '#FFFFFF', plasma: '#4055E8', accent: '#D7E64B', rim: '#D7E64B' }
      : state.state === 'evidence_ready'
        ? { energy: 0.64, swirl: 0.5, glow: 0.46, speed: 0.8, center: '#4055E8', glass: '#FFFFFF', plasma: '#4055E8', accent: '#FFFFFF', rim: '#FFFFFF' }
        : { energy: 0.52, swirl: 0.38, glow: 0.42, speed: 0.66, center: '#4055E8', glass: '#FFFFFF', plasma: '#4055E8', accent: '#D7E64B', rim: '#D7E64B' }
  return <div className={`cmd-operator ${state.state}`} role="status" aria-live="polite">
    <span className="cmd-operator-orb" aria-hidden="true">
      <Suspense fallback={<span className="cmd-operator-fallback" aria-hidden="true" />}>
        <PlasmaOrb state={orbState} size={0.72} background="#090A0D" {...orbMotion} detail="balanced" interactive={false} />
      </Suspense>
    </span>
    <div><small>AI agent status</small><b>{state.label}</b><p>{state.detail}</p>{entry.itemTruth?.metrics && <p>{entry.itemTruth.metrics.publicSubmitted} public submitted total</p>}{ago && <StatusPill tone="muted" size="compact" className="cmd-operator-ago"><CmdIcon name="clock" />{ago}</StatusPill>}</div>
  </div>
}

function NeedsInfoForm({ entry, busy, onSend, onUpload }: { entry: any; busy: boolean; onSend: (message: string) => Promise<boolean>; onUpload?: (file: File, progress: (percent: number) => void) => Promise<string> }) {
  const attached = attachedDocumentNames(entry.inputDocuments)
  const parsed = parseNeedsInfo(entry.operatorNote || '', attached)
  const why = parsed.why; const outro = parsed.outro
  const genuine = genuineNeedsInfo(entry); const fields = genuine.fields
  const linkable = dedupeLinkableDocuments(entry.linkableDocuments, attached)
  const hasUploadField = fields.some((field) => field.kind === 'upload')
  const storageKey = needsInfoStorageKey(entry)
  const [answers, setAnswers] = useState<string[]>(() => { const saved = readExpiring<string[]>(localStorage, storageKey, []); return fields.map((_, i) => saved[i] || '') })
  const [uploadState, setUploadState] = useState<{ name: string; percent: number; error: string }>({ name: '', percent: 0, error: '' })
  useEffect(() => { writeExpiring(localStorage, storageKey, answers) }, [answers, storageKey])
  const isAnswered = (field: (typeof fields)[number], i: number) => field.satisfiedBy.length > 0 || Boolean(answers[i]?.trim())
  const answered = fields.filter(isAnswered).length
  const complete = answered === fields.length
  const send = async () => { const message = fields.map((f, i) => `${i + 1}. ${f.label}\n${[f.satisfiedBy.length ? `Already attached: ${f.satisfiedBy.join(', ')}` : '', answers[i] || ''].filter(Boolean).join('\n')}`).join('\n\n'); const sent = await onSend(message); if (sent) { try { for (const key of Object.keys(localStorage)) if (key.startsWith(`drp_needs_info_${entry.id}_`)) localStorage.removeItem(key) } catch { /* ignore */ } } }
  const pickFile = async (file: File | undefined, index: number) => {
    if (!file || !onUpload) return
    setUploadState({ name: file.name, percent: 0, error: '' })
    try {
      const result = await onUpload(file, (percent) => setUploadState((cur) => ({ ...cur, percent })))
      setAnswers((all) => all.map((a, i) => i === index ? [a.trim(), result].filter(Boolean).join('\n') : a))
      setUploadState({ name: file.name, percent: 100, error: '' })
    } catch (error) { setUploadState({ name: file.name, percent: 0, error: error instanceof Error ? error.message : 'Upload failed. Retry.' }) }
  }
  if (!genuine.genuine || fields.length === 0) return null
  return <div className="needs-info-flow">
    {why && <p className="needs-info-why-line">{why}</p>}
    <p className="needs-info-progress">{answered} of {fields.length} answered · Saved on this device</p>
    {linkable.length > 0 && <div className="needs-info-attached" role="status"><p><strong>Documents on another pursuit.</strong> Link only what this pursuit needs: {linkable.map((doc: any) => <button key={doc.id} type="button" className="button button-quiet" onClick={async () => { await fetch(api('/api/executions/account/document-link'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ documentId: doc.id, orderId: entry.id }) }); window.location.reload() }}>Link {doc.fileName}</button>)}</p></div>}
    {!hasUploadField && attached.length > 0 && <div className="needs-info-attached" role="status"><span aria-hidden="true">✓</span><p><strong>Already attached.</strong> {attached.join(', ')} · No re-upload needed.</p></div>}
    <ol className="needs-info-fields">
      {fields.map((field, i) => <li key={field.key} className={isAnswered(field, i) ? 'done' : ''}>
        <span className="needs-info-num" aria-hidden="true">{isAnswered(field, i) ? '✓' : i + 1}</span>
        <div>
          <label htmlFor={`needs-${entry.id}-${i}`}>{field.label}</label>
          <p>{field.question}</p>
          {field.kind === 'upload' && field.satisfiedBy.length > 0 && <p className="needs-info-attached-state" role="status"><span aria-hidden="true">✓</span> Attached: {field.satisfiedBy.join(', ')}</p>}
          {field.kind === 'upload' && field.satisfiedBy.length === 0 && onUpload && <label className="needs-info-upload">
            <input className="needs-info-file-input" type="file" aria-label="Upload CV" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg" onChange={(event) => { void pickFile(event.target.files?.[0], i); event.currentTarget.value = '' }} />
            <span>{uploadState.percent === 100 ? `Uploaded ${uploadState.name}` : uploadState.error ? `Retry upload: ${uploadState.name}` : uploadState.name ? `Uploading ${uploadState.name} ${uploadState.percent}%` : 'Upload CV'}</span>
          </label>}
          {field.kind === 'upload' && field.satisfiedBy.length === 0 && !onUpload && <p className="needs-info-upload-note">Upload opens after payment is verified. Paste links below for now.</p>}
          {uploadState.error && field.kind === 'upload' && <p role="alert" className="needs-info-error">{uploadState.error}</p>}
          <textarea id={`needs-${entry.id}-${i}`} value={answers[i] || ''} onChange={(event) => setAnswers((all) => all.map((a, j) => j === i ? event.target.value : a))} rows={2} placeholder={field.satisfiedBy.length ? 'Optional: add LinkedIn, GitHub or portfolio links' : field.kind === 'upload' ? 'Or paste LinkedIn, GitHub or portfolio links' : 'Short answer is fine'} />
        </div>
      </li>)}
    </ol>
    {outro && <p className="needs-info-outro">{outro}</p>}
    <div className="needs-info-actions">
      <button type="button" className="cmd-approve" disabled={busy || !complete} onClick={send}>{busy ? 'Sending' : complete ? 'Send answers to AI agent' : `Answer ${fields.length - answered} more`}</button>
    </div>
  </div>
}

function ScholarshipBundleCard({ entry }: { entry: any }) {
  const bundle = entry.scholarshipBundle
  if (!bundle) return null
  return <section className="cmd-pursuit-card cmd-volume-card" aria-label="Scholarship database lead product access">
    <header><small>Scholarship database lead product</small><a href="/scholarships">Open database</a></header>
    <dl>
      <div className="is-submitted"><dd>{Number(bundle.recordCount || SCHOLARSHIP_COUNTS.shippedRoutes).toLocaleString()}</dd><dt>Records in dated snapshot</dt></div>
      <div><dd>{bundle.savedCount || 0}</dd><dt>Saved routes</dt></div>
      <div><dd>{bundle.alerts?.length || 0}</dd><dt>Deadline alerts</dt></div>
    </dl>
    <p>{bundle.accessStatus === 'active' && bundle.accessExpiresAt ? `Access active until ${fmtDate(bundle.accessExpiresAt)}. ` : 'Access opens when payment is verified. '}Routes are rechecked before preparation.</p>
    {bundle.dataMetrics ? <details className="cmd-snapshot-details"><summary>Snapshot details</summary><p className="cmd-meta"> {bundle.dataMetrics.deadline?.futureExact} future exact deadlines, {Number(bundle.dataMetrics.deadline?.noExactDate || 0).toLocaleString()} with no exact date, {bundle.dataMetrics.level?.empty} with no level, {Number(bundle.dataMetrics.field?.empty || 0).toLocaleString()} with no field, {Number(bundle.dataMetrics.dependency?.accountOrPortal || 0).toLocaleString()} account-or-portal dependent, {bundle.dataMetrics.dependency?.noAccountStated} stating no account.</p></details> : null}
    {!!bundle.alerts?.length && <ul>{bundle.alerts.slice(0, 3).map((alert: any) => <li key={alert.id}><b>{alert.title}</b> · {alert.deadlineDate} · {alert.daysLeft} day{alert.daysLeft === 1 ? '' : 's'} left</li>)}</ul>}
    {!!bundle.topMatches?.length && <><p><strong>Your top matches</strong></p><ol>{bundle.topMatches.slice(0, 10).map((record: any) => <li key={record.id}><b>{record.title}</b> · {record.institution}{record.deadlineRaw ? ` · ${record.deadlineRaw}` : ''}</li>)}</ol></>}
  </section>
}
/* Overview value surface (audit P0): one strip per pursuit answering
   what was guaranteed, what is done, what the clock says, who owns the
   next action and how old it is, and what refund exposure the frozen
   floors carry. Refund renders server state only: absent server
   refund shows frozen floors and no invented amount or promise.
   Submitted reads the same Evidence
   count as the rest of the dashboard, never the ledger alone. */
const parseDateMs = (value?: string | null) => {
  if (!value) return NaN
  return new Date(String(value).includes('T') ? value : `${String(value).replace(' ', 'T')}Z`).getTime()
}
const ageLabel = (value?: string | null) => {
  const at = parseDateMs(value)
  if (Number.isNaN(at)) return 'age not recorded'
  const mins = Math.max(0, Math.round((Date.now() - at) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min old`
  const hours = Math.floor(mins / 60)
  if (hours < 48) return `${hours}h old`
  return `${Math.floor(hours / 24)}d old`
}
const moneyMinorLabel = (minor: number, currency?: string | null) => {
  const amount = Math.round(minor) / 100
  if ((currency || 'NGN') === 'NGN') return `₦${amount.toLocaleString('en-NG', { maximumFractionDigits: amount % 1 ? 2 : 0 })}`
  return `${currency || ''} ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`.trim()
}
function CohortFeedback({ entry }: { entry: any }) {
  const existing = entry.cohortFeedback || {}
  const [wouldBuyAgain, setWouldBuyAgain] = useState(existing.wouldBuyAgain === true ? 'yes' : existing.wouldBuyAgain === false ? 'no' : '')
  const [outcome, setOutcome] = useState(existing.outcome?.result || '')
  const [referralStatus, setReferralStatus] = useState(existing.referralStatus || 'none')
  const [upgradeStatus, setUpgradeStatus] = useState(existing.upgradeStatus || 'none')
  const [permission, setPermission] = useState(Boolean(existing.caseStudyPermission))
  const [quote, setQuote] = useState(existing.buyerQuote || '')
  const [state, setState] = useState('')
  const submit = async (event: FormEvent) => { event.preventDefault(); setState('Saving...')
    try { const r = await fetch(api('/api/outcomes/account/feedback'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id: entry.id, wouldBuyAgain: wouldBuyAgain ? wouldBuyAgain === 'yes' : null, outcome, referralStatus, upgradeStatus, caseStudyPermission: permission, buyerQuote: quote }) })
      const d = await r.json().catch(() => ({})); if (!r.ok || !d.ok) throw new Error(d.error || 'Feedback could not be saved.')
      setState('Saved. Thank you. Case studies publish only with your permission and quote, after Desk approval.')
    } catch (e) { setState(e instanceof Error ? e.message : 'Feedback could not be saved.') } }
  return <form className="cohort-feedback" onSubmit={submit} aria-label="Cohort feedback">
    <h3>How did this sprint land?</h3><p>Your answers measure the controlled cohort. Nothing publishes without permission.</p>
    <CustomSelect label="Would you buy again?" value={wouldBuyAgain} onChange={setWouldBuyAgain} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
    <label>Outcome so far<input value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Interview, decision, reply, meeting, or still waiting" /></label>
    <CustomSelect label="Referral" value={referralStatus} onChange={setReferralStatus} options={[{ value: 'none', label: 'Not yet' }, { value: 'invited', label: 'I invited someone' }, { value: 'referred_paid', label: 'Someone I referred paid' }, { value: 'declined', label: 'No' }]} />
    <CustomSelect label="Next sprint or upgrade" value={upgradeStatus} onChange={setUpgradeStatus} options={[{ value: 'none', label: 'Not yet' }, { value: 'interested', label: 'Interested' }, { value: 'upgraded', label: 'Already bought again or upgraded' }, { value: 'declined', label: 'No' }]} />
    <label><input type="checkbox" checked={permission} onChange={(e) => setPermission(e.target.checked)} /> Dropimus may publish an anonymised case study with my quote</label>
    {permission && <label>Your quote<textarea value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="One honest sentence about the work and proof" /></label>}
    <button type="submit" className="button button-dark">Save feedback</button>{state && <p role="status">{state}</p>}
  </form>
}
function OverviewValue({ entry, submittedCount, waitingCount, preparedItems = [] }: { entry: any; submittedCount: number; waitingCount: number; preparedItems?: any[] }) {
  const flagship = isFlagship(entry.slug)
  const snapshot = entry.scopeSnapshot || {}
  const floors: Record<string, number> = snapshot.floors || {}
  const caps: Record<string, number> = snapshot.caps || entry.caps || {}
  const funnel = entry.workLedger?.funnel || {}
  const delivered: Record<string, number> = {
    researched: Number(funnel.researched || 0),
    screened: Number(funnel.screened || 0),
    qualified: Number(funnel.qualified || 0),
    eligibilityChecked: Number(funnel.eligibilityChecked || 0),
    prepared: Number(funnel.prepared || 0),
    monitoringBatches: Number(funnel.monitoringBatches || 0),
    submitted: Number(submittedCount || 0),
  }
  const paid = ['Successful', 'Free'].includes(entry.paymentStatus) || entry.states?.payment?.verified
  const briefDone = entry.states?.brief?.complete ?? entry.inputPackStatus === 'complete'
  const missing = (entry.states?.brief?.missing || entry.missingInputPack || []) as string[]
  const win = entry.window || {}
  const clock = win.state === 'active'
    ? `Day ${win.day || 1} of ${win.days || snapshot.days || entry.windowDays || 3}${win.endsAt ? `, ends ${fmtDate(win.endsAt)}` : ''}`
    : win.state === 'ended'
      ? `Window ended${win.endsAt ? ` ${fmtDate(win.endsAt)}` : ''}`
      : paid && !briefDone
        ? 'Clock not started. It starts after your complete brief is accepted.'
        : !paid
          ? 'Clock not started. It starts after payment and a complete accepted brief.'
          : 'Clock starts when Dropimus accepts the brief as executable.'
  const next = isCurrentApproval(entry)
    ? { owner: 'You', action: 'Review the restricted step in Decisions. Public no-login work continues.', since: entry.currentBatch?.preparedAt || entry.operatorState?.lastActivityAt || entry.updatedAt }
    : genuineNeedsInfo(entry).genuine
      ? { owner: 'You', action: 'Answer the fields the AI agent asked for in Decisions.', since: entry.operatorState?.lastActivityAt || entry.updatedAt }
      : waitingCount > 0
        ? { owner: 'You', action: `Complete ${waitingCount} sign-in ${waitingCount === 1 ? 'step' : 'steps'} in Decisions with the prepared answers, then tap Done, I submitted.`, since: entry.operatorState?.lastActivityAt || entry.updatedAt }
        : !paid
          ? { owner: 'You', action: 'Finish payment to start. No work is promised before payment is verified.', since: entry.createdAt }
          : !briefDone
            ? { owner: 'You', action: `Answer ${String(missing[0] || 'brief').replaceAll('_', ' ')} to start the clock.`, since: entry.updatedAt || entry.createdAt }
            : win.state === 'ended'
              ? { owner: 'Dropimus', action: flagship ? 'Window closed. Work counts, proof and refund state below are final on the current count.' : 'Window closed. Floor result and refund state below are final on the current count.', since: win.endsAt || entry.updatedAt }
              : { owner: 'AI agent', action: entry.operatorState?.detail || entry.operatorState?.label || 'Working or queued on this pursuit.', since: entry.operatorState?.lastActivityAt || entry.updatedAt }
  // Buyer refund state wiring (value fix, 31 Dec 2026): entry.refund is
  // the server buyerRefund state. Queued, initiating, processing,
  // partially paid, paid and manual states render from that object,
  // never from a client recompute or an email request. The floor
  // absent server state shows frozen floors only, never an estimate.
  const serverRefund = entry.refund || null
  const positiveFloors = Object.entries(floors).filter(([, floor]) => Number(floor) > 0)
  const refund = (() => {
    const currency = serverRefund?.currency || entry.payment?.currency || entry.currency
    const outstanding = Number(serverRefund?.outstandingMinor || 0)
    const refunded = Number(serverRefund?.refundedMinor || 0)
    const slaBy = serverRefund?.sla?.initiateBy
    const slaText = slaBy ? ` Initiation due by ${fmtDate(slaBy)}${serverRefund?.sla?.breached ? ' (overdue, Dropimus must initiate now)' : ''}.` : ''
    switch (serverRefund?.status) {
      case 'queued':
        return { label: `Refund queued: ${moneyMinorLabel(outstanding, currency)} due on the shortfall against the frozen scope.${slaText} No email or request is needed from you.`, missed: [] as string[] }
      case 'initiating':
      case 'processing':
        return { label: `Refund initiated: ${moneyMinorLabel(outstanding || Number(serverRefund?.dueMinor || 0), currency)} is being sent back.${serverRefund?.initiatedAt ? ` Initiated ${fmtDate(serverRefund.initiatedAt)}.` : ''} ${serverRefund?.sla?.providerWindowLabel || ''}`, missed: [] as string[] }
      case 'partially_paid':
        return { label: `Refund partially paid: ${moneyMinorLabel(refunded, currency)} returned, ${moneyMinorLabel(outstanding, currency)} still outstanding.${slaText}`, missed: [] as string[] }
      case 'paid':
        return { label: `Refund paid: ${moneyMinorLabel(refunded, currency)} returned${serverRefund?.refundedAt ? ` on ${fmtDate(serverRefund.refundedAt)}` : ''}.`, missed: [] as string[] }
      case 'manual_required':
      case 'failed':
        return { label: `Refund needs Dropimus reconciliation: ${moneyMinorLabel(outstanding, currency)} due.${slaText} You do not need to chase by email; the state stays here until it moves.`, missed: [] as string[] }
      default:
        break
    }
    // Server refund absent (or status none): render frozen floors only.
    // No client recompute, no invented amount, no automatic queueing
    // promise. The server refund state is the only refund truth.
    return { label: flagship ? 'Actual work counts are shown below. Refund state appears here at window close.' : 'Frozen floors are shown below. Refund state appears here at window close.', missed: [] as string[] }
  })()
  const floorRows = [...positiveFloors.map(([stage, floor]) => ({ stage, floor: Number(floor) })), ...(caps.submitted !== undefined || floors.submitted !== undefined ? [{ stage: 'submitted', floor: 0 }] : [])]
  const day = Number(win.day || 0); const days = Number(win.days || snapshot.days || entry.windowDays || 0)
  const dayPct = day > 0 && days > 0 ? Math.min(100, Math.round((day / days) * 100)) : 0
  const nextShort = waitingCount > 0 ? `${waitingCount} sign-in ${waitingCount === 1 ? 'step needs' : 'steps need'} you.` : next.action
  const nextHref = waitingCount > 0 || isCurrentApproval(entry) || genuineNeedsInfo(entry).genuine ? '#/dashboard/approvals' : '#/dashboard/pursuit'
  const nextButton = waitingCount > 0 ? 'Complete sign-ins' : isCurrentApproval(entry) || genuineNeedsInfo(entry).genuine ? 'Open Decisions' : !briefDone ? 'Answer brief' : 'Open pursuit'
  return <section className="cmd-overview-value" aria-label={`${entry.offerName} progress, next action and refund`}>
    <div className="cmd-day-row"><strong>{day > 0 && days > 0 ? `Day ${day} of ${days}` : clock}</strong>{win.endsAt && <span>Ends {fmtDate(win.endsAt)}</span>}</div>
    <div className="cmd-day-bar" role="progressbar" aria-label="Window progress" aria-valuemin={0} aria-valuemax={days || 1} aria-valuenow={Math.min(day, days || 1)}><i style={{ width: `${dayPct}%` }} /></div>
    <dl className="cmd-count-tiles">
      <div><dd>{Number(submittedCount || 0).toLocaleString()}</dd><dt>{entry.slug === 'client-acquisition-operator' ? 'Outreach sent, evidence recorded' : 'Submitted'}</dt></div>
      <div><dd>{preparedItems.length.toLocaleString()}</dd><dt>Prepared, not sent</dt></div>
      <div className={waitingCount > 0 ? 'needs-you' : ''}><dd>{Number(waitingCount || 0).toLocaleString()}</dd><dt>Waiting on you</dt></div>
    </dl>
    <div className="cmd-next-action">
      <div><span>Next action · {next.owner} · {ageLabel(next.since)}</span><strong>{nextShort}</strong></div>
      <a href={nextHref}>{nextButton}</a>
    </div>
    {preparedItems.length > 0 && (() => { const oldest = preparedItems[0]; return <p className="cmd-prepared-idle">Oldest prepared: {oldest.title} · {ageLabel(oldest.preparedAt)} · Owner: {oldest.owner} · Next: {oldest.nextAction}</p> })()}
    <p className="cmd-refund-line">{refund.label}</p>
    {(isFlagship(entry.slug) || entry.scopeSnapshot?.scopeId === 'scholarship-sprint-3d' || entry.scopeId === 'scholarship-sprint-3d') && (entry.status === 'proof_ready' || win.state === 'ended') && <CohortFeedback entry={entry} />}
    <details className="cmd-terms">
      <summary>{flagship ? 'Work and refund terms' : 'Floor and refund terms'}</summary>
      {flagship ? <><ol className="cmd-floor-rows">
        {(entry.slug === 'client-acquisition-operator'
          ? [['researched', 'Prospects researched'], ['qualified', 'Qualified'], ['prepared', 'Outreach prepared'], ['submitted', 'Outreach sent, evidence recorded']]
          : [['researched', 'Roles researched'], ['screened', 'Screened for fit'], ['prepared', 'Applications prepared'], ['submitted', 'Submitted, receipt recorded']]
        ).map(([stage, label]) => <li key={stage}><span>{label}</span><strong>{Number(delivered[stage] || 0).toLocaleString()} actual</strong><small>{stage === 'submitted' ? 'Minimum 0. Receipt or delivery record only.' : 'Actual count so far. The agent works through the full sprint.'}</small></li>)}
      </ol><p>Shortfall against the frozen scope refunds by frozen stage weights. No controllable work delivered means a full refund. <a href="https://dropimus.com/refunds" target="_blank" rel="noopener noreferrer">Refund policy</a></p></>
      : floorRows.length ? <ol className="cmd-floor-rows">
        {floorRows.map(({ stage, floor }) => {
          const got = Number(delivered[stage] || 0); const cap = caps[stage]
          const pct = floor > 0 ? Math.min(100, Math.round((got / floor) * 100)) : 100
          return <li key={stage} className={floor > 0 && got >= floor ? 'is-met' : ''}>
            <span>{CAP_LABELS[stage] || stage}</span><strong>{got.toLocaleString()} of {floor.toLocaleString()} floor</strong>
            <span className="cmd-floor-bar" role="progressbar" aria-label={`${CAP_LABELS[stage] || stage} floor progress`} aria-valuemin={0} aria-valuemax={floor} aria-valuenow={Math.min(got, floor)}><i style={{ width: `${pct}%` }} /></span>
            <small>{stage === 'submitted' ? `Submitted floor 0, cap ${cap ?? 0} ceiling, receipt recorded only` : cap !== undefined ? `Cap ${Number(cap).toLocaleString()} ceiling` : 'No cap recorded'}{floor > 0 && got >= floor ? ' · floor met' : ''}</small>
          </li>
        })}
      </ol> : <p className="cmd-meta">Frozen floors are not in this record. Caps are ceilings only: {capLine(caps) || 'not recorded'}.</p>}
      {!flagship && refund.missed.length > 0 && <p>Short now: {refund.missed.join(' · ')}</p>}
      {!flagship && <p>Floors are refundable minimums. Caps are ceilings. Submitted minimum is 0. <a href="https://dropimus.com/refunds" target="_blank" rel="noopener noreferrer">Refund policy</a></p>}
    </details>
  </section>
}

function SupportThread({ item, onReplied }: { item: any; onReplied: (reply: any) => void }) {
  const [draft, setDraft] = useState(''); const [busy, setBusy] = useState(false); const [note, setNote] = useState('')
  const reply = async (event: FormEvent) => {
    event.preventDefault(); if (busy || draft.trim().length < 2) return
    setBusy(true); setNote('')
    try {
      const response = await fetch(api('/api/executions/account/support-cases/reply'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id: item.id, message: draft.trim() }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Reply could not be saved.')
      onReplied(data.reply); setDraft(''); setNote(data.next || 'Reply saved on your case.')
    } catch (e) { setNote(e instanceof Error ? e.message : 'Reply could not be saved.') } finally { setBusy(false) }
  }
  return <article className="support-case">
    <strong>{item.category} · {String(item.status).replaceAll('_', ' ')}{item.unread ? ` · ${item.unread} new` : ''}</strong>
    <p>{item.message}</p>
    <small>{item.id}{item.orderId ? ` · execution ${item.orderId}` : ''}{item.scholarshipOrderId ? ` · scholarship ${item.scholarshipOrderId}` : ''}</small>
    {(item.replies || []).map((entry: any) => <div className="support-reply" key={entry.id}><strong>{entry.author === 'desk' ? 'Dropimus support' : 'You'}</strong><p>{entry.message}</p></div>)}
    <form className="inline-form" onSubmit={reply} aria-label={`Reply on case ${item.id}`}>
      <label>Reply<textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={4000} placeholder="Add detail. Never send passwords, codes, seed phrases or card details." /></label>
      <button type="submit" className="button button-quiet" disabled={busy || draft.trim().length < 2}>Send reply</button>
      {note && <p role="status">{note}</p>}
    </form>
  </article>
}

function DashboardPage({ page, offers, currencyNote, marketplaceRoute, onNavigate }: { page: DashboardPageId; offers: Offer[]; currencyNote: string; marketplaceRoute: { kind: 'catalog' | 'detail' | 'start' | 'status'; slug?: string }; onNavigate: (hash: string) => void }) {
  const [account, setAccount] = useState<any>(null); const [orders, setOrders] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [loadError, setLoadError] = useState(''); const [deciding, setDeciding] = useState(''); const [waitingConfirmations, setWaitingConfirmations] = useState<Record<string, string>>({}); const [copiedWaiting, setCopiedWaiting] = useState('')
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({})
  const [needsInfoReplies, setNeedsInfoReplies] = useState<Record<string, string>>({})
  const [renewalConfirm, setRenewalConfirm] = useState(''); const [renewing, setRenewing] = useState(''); const [authAction, setAuthAction] = useState<'password' | 'code-request' | 'code-verify' | ''>(''); const [packDrafts, setPackDrafts] = useState<Record<string, Record<string, string>>>(() => readExpiring(localStorage, 'drp_pursuit_drafts', {})); useEffect(() => { writeExpiring(localStorage, 'drp_pursuit_drafts', packDrafts) }, [packDrafts]); const [packAction, setPackAction] = useState(''); const [packError, setPackError] = useState(''); const [packNotice, setPackNotice] = useState<{ type: 'success' | 'error'; orderId: string; title: string; detail: string; nextLabel?: string; nextHref?: string; payOrderId?: string } | null>(null); const [payAction, setPayAction] = useState(''); const [renewError, setRenewError] = useState(''); const [loginMode, setLoginMode] = useState<'password' | 'code'>('password'); const [code, setCode] = useState(''); const [codeSent, setCodeSent] = useState(''); const [loginCodeCooldownUntil, setLoginCodeCooldownUntil] = useState(0); const [loginCodeNow, setLoginCodeNow] = useState(Date.now()); const [selectedPursuitId, setSelectedPursuitId] = useState(() => { try { return localStorage.getItem('drp_selected_pursuit') || '' } catch { return '' } }); const [lastSavedPursuitId, setLastSavedPursuitId] = useState(''); const [currentPassword, setCurrentPassword] = useState(''); const [newPassword, setNewPassword] = useState(''); const [accountAction, setAccountAction] = useState(''); const [accountMessage, setAccountMessage] = useState(''); const [supportCases, setSupportCases] = useState<any[]>([]); const [supportCategory, setSupportCategory] = useState('general'); const [supportMessage, setSupportMessage] = useState(''); const [supportOrderId, setSupportOrderId] = useState(''); const [supportNote, setSupportNote] = useState('')
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>('pending'); const [overviewFilter, setOverviewFilter] = useState<'all'|'action'|'working'|'brief'>('all'); const [overviewQuery, setOverviewQuery] = useState(''); const [overviewSearchOpen, setOverviewSearchOpen] = useState(false); const overviewSearchRef = useRef<HTMLInputElement>(null); const [overviewType, setOverviewType] = useState('')
  const [approvalQuery, setApprovalQuery] = useState('')
  const [approvalPursuitId, setApprovalPursuitId] = useState('')
  const [approvalHistoryOpen, setApprovalHistoryOpen] = useState(false); const [briefFocus, setBriefFocus] = useState<{ orderId: string; field: string; nonce: number }>({ orderId: '', field: '', nonce: 0 })
  const [toastPaused, setToastPaused] = useState(false)
  useEffect(() => {
    if (!overviewSearchOpen) return
    let frame = 0
    const keepSearchVisible = () => {
      const input = overviewSearchRef.current
      const row = input?.closest('.cmd-overview-controls') as HTMLElement | null
      if (!input || !row) return
      const viewportHeight = window.visualViewport?.height || window.innerHeight
      const rect = row.getBoundingClientRect()
      const stickyTop = 68
      if (rect.top < stickyTop || rect.bottom > viewportHeight - 104) {
        window.scrollBy({ top: rect.top - stickyTop, behavior: 'auto' })
      }
    }
    frame = window.requestAnimationFrame(() => {
      overviewSearchRef.current?.focus({ preventScroll: true })
      keepSearchVisible()
    })
    const timers = [80, 320].map((delay) => window.setTimeout(keepSearchVisible, delay))
    window.visualViewport?.addEventListener('resize', keepSearchVisible)
    window.addEventListener('resize', keepSearchVisible)
    return () => {
      window.cancelAnimationFrame(frame)
      timers.forEach((timer) => window.clearTimeout(timer))
      window.visualViewport?.removeEventListener('resize', keepSearchVisible)
      window.removeEventListener('resize', keepSearchVisible)
    }
  }, [overviewSearchOpen])
  useEffect(() => { if (loginCodeCooldownUntil <= Date.now()) return; const timer = window.setInterval(() => setLoginCodeNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [loginCodeCooldownUntil])
  useEffect(() => { if (!packNotice || toastPaused) return; const timer = window.setTimeout(() => setPackNotice(null), packNotice.type === 'error' ? 8000 : 5000); return () => window.clearTimeout(timer) }, [packNotice, toastPaused])
  useEffect(() => { try { if (selectedPursuitId) localStorage.setItem('drp_selected_pursuit', selectedPursuitId) } catch { /* storage unavailable */ } }, [selectedPursuitId])
  const load = async (silent = false, attempt = 0) => { if (!silent) setLoading(true); try { const response = await fetch(api('/api/executions/account/me'), { credentials: 'include', signal: AbortSignal.timeout(30000) }); const data = await response.json().catch(() => ({})); if (response.ok && data.ok) { setAccount(data.account); setOrders(data.orders || []); setLoadError('') } else if (response.status === 401) { setAccount((current: any) => { if (current) setError('Your session expired. Log in again to continue.'); return null }); setOrders([]); setLoadError('') } else if (!silent && attempt < 1) { await new Promise((resolve) => setTimeout(resolve, 1200)); return load(silent, attempt + 1) } else if (!silent) setLoadError('Your dashboard could not load. Check your connection and try again.') } catch { if (!silent && attempt < 1) { await new Promise((resolve) => setTimeout(resolve, 1200)); return load(silent, attempt + 1) } if (!silent) setLoadError('Your dashboard could not load. Check your connection and try again.') } finally { if (!silent && attempt >= 1) setLoading(false); if (!silent && attempt === 0) setLoading(false) } }
  useEffect(() => { void load() }, [])
  useEffect(() => { if (!account || page !== 'account') return; fetch(api('/api/executions/account/support-cases'), { credentials: 'include' }).then((r) => r.json()).then((d) => setSupportCases(Array.isArray(d.cases) ? d.cases : [])).catch(() => setSupportCases([])) }, [account?.email, page])
  useEffect(() => { window.dispatchEvent(new CustomEvent('dropimus-auth', { detail: account ? true : loading ? null : false })) }, [account, loading])
  useEffect(() => { const count = orders.filter((o) => isCurrentApproval(o) || genuineNeedsInfo(o).genuine || (['Successful', 'Free'].includes(o.paymentStatus) && !(o.states?.brief?.complete ?? o.inputPackStatus === 'complete'))).length; window.dispatchEvent(new CustomEvent('dropimus-approvals', { detail: count })) }, [orders])
  useEffect(() => { if (!loading) { window.scrollTo(0, 0); requestAnimationFrame(() => window.scrollTo(0, 0)) } }, [loading, account?.email])
  useEffect(() => { if (!account) return; let lastPoll = 0; const tick = () => { const now = Date.now(); if (!document.hidden && now - lastPoll >= 120000) { lastPoll = now; void load(true) } }; const timer = setInterval(tick, 60000); window.addEventListener('focus', tick); document.addEventListener('visibilitychange', tick); return () => { clearInterval(timer); window.removeEventListener('focus', tick); document.removeEventListener('visibilitychange', tick) } }, [account?.email])
  // Pin the pursuit the buyer is looking at. Ranking must never swap
  // the page to a different incomplete duplicate after a brief save.
  // This hook must stay above every early return: below them it changed
  // hook count when the account loaded and blanked the dashboard.
  useEffect(() => {
    if (!orders.length || orders.some((o) => o.id === selectedPursuitId)) return
    setSelectedPursuitId([...orders].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0].id)
  }, [orders, selectedPursuitId])
  const login = async (event: FormEvent) => { event.preventDefault(); if (authAction) return; setAuthAction('password'); try { const response = await fetch(api('/api/executions/account/login'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ email, password }) }); const data = await response.json(); if (!response.ok || !data.ok) { setError(data.error || 'Invalid email or password.'); return } setAccount(data.account); setOrders(data.orders || []); setError('') } finally { setAuthAction('') } }
  const loginCodeCooldown = Math.max(0, Math.ceil((loginCodeCooldownUntil - loginCodeNow) / 1000))
  const requestCode = async () => { if (authAction || loginCodeCooldown > 0) return; setAuthAction('code-request'); setCodeSent('Sending your login code...'); try { const response = await fetch(api('/api/executions/account/code/request'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ email }), signal: AbortSignal.timeout(15000) }); const data = await response.json().catch(() => ({})); const retryAfterSeconds = Math.min(60, Math.max(0, Number(data.retryAfterSeconds) || 0)); if (retryAfterSeconds > 0) { setLoginCodeNow(Date.now()); setLoginCodeCooldownUntil(Date.now() + retryAfterSeconds * 1000) } if (!response.ok) throw new Error(data.error || `Login code failed (HTTP ${response.status}).`); setCodeSent(data.emailConfigured === false ? 'Email sending is not configured yet. Use your password, or the create-password link in your order confirmation email.' : (data.message || 'Code sent. Check your email.')) } catch (e) { setCodeSent(e instanceof Error ? e.message : 'Login code failed. Try again.') } finally { setAuthAction('') } }
  const verifyCode = async (event: FormEvent) => { event.preventDefault(); if (authAction) return; setAuthAction('code-verify'); try { const response = await fetch(api('/api/executions/account/code/verify'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ email, code }) }); const data = await response.json(); if (!response.ok || !data.ok) { setError(data.error || 'Code invalid or expired.'); return } setAccount(data.account); setOrders(data.orders || []); setError('') } finally { setAuthAction('') } }
  const renew = async (id: string, windowDays = 7, scopeId?: string) => { if (renewing) return; setRenewing(`${id}:${scopeId || windowDays}`); setRenewError(''); try { const response = await fetch(api('/api/executions/account/renew'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id, windowDays, scopeId, contractAcknowledgement: 'renewal_terms_acknowledged' }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) throw new Error(data.error || 'Renewal checkout could not start. Nothing was charged.'); if (data.checkout_url) { window.location.href = data.checkout_url; return } await load(true) } catch (e) { setRenewError(e instanceof Error ? e.message : 'Renewal checkout could not start. Nothing was charged.') } finally { setRenewing('') } }
  // Saved briefs from before the storage-key fix can carry the private
  // key in their text. Strip it wherever a saved brief renders or saves.
  const stripPrivateStorageKey = (value: unknown) => String(value || '').replace(/\s*\(private R2 key:[^)]*\)/g, '')
  const briefValues = (entry: any) => { const merged = { ...(entry.inputPack || {}) }; for (const [key, value] of Object.entries(packDrafts[entry.id] || {})) if (String(value || '').trim()) merged[key] = value; for (const key of Object.keys(merged)) merged[key] = stripPrivateStorageKey(merged[key]); return merged }
  const completeInputPack = async (entry: any) => {
    if (packAction) return
    setSelectedPursuitId(entry.id)
    setPackAction(entry.id); setPackError('')
    setPackNotice(null)
    try {
      const response = await fetch(api('/api/executions/account/input-pack'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id: entry.id, inputPack: briefValues(entry) }), signal: AbortSignal.timeout(20000) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || `Brief could not be saved (HTTP ${response.status}). Your answers are still in this form.`)
      const saved = (data.orders || []).find((order: any) => order.id === entry.id)
      if (!saved || !(saved.states?.brief?.complete ?? saved.inputPackStatus === 'complete')) throw new Error('Dropimus did not confirm this brief as saved. Your answers are still in this form. Try again.')
      setSelectedPursuitId(entry.id)
      setOrders(data.orders || []); setSelectedPursuitId(entry.id); setLastSavedPursuitId(entry.id)
      setPackDrafts((current) => { const next = { ...current }; delete next[entry.id]; return next })
      setError('')
      const paid = ['Successful', 'Free'].includes(saved.paymentStatus)
      setPackNotice(paid
        ? { type: 'success', orderId: entry.id, title: 'Brief saved. Work can start.', detail: 'You are staying on this pursuit. Public no-login work proceeds under standing authorization.', nextLabel: 'Open Activity', nextHref: '#/dashboard/activity' }
        : { type: 'success', orderId: entry.id, title: 'Brief saved. Payment pending.', detail: saved.paymentStatus === 'Pending' ? 'Finish payment to start.' : 'Pay to start.', payOrderId: entry.id })
    } catch (e) {
      const message = e instanceof Error && e.name === 'TimeoutError' ? 'Saving timed out. Your answers are still in this form. Check your connection and try again.' : e instanceof Error ? e.message : 'Brief could not be saved. Your answers are still in this form.'
      setPackError(message)
      setPackNotice({ type: 'error', orderId: entry.id, title: 'Brief not saved', detail: message })
    } finally { setPackAction('') }
  }
  const payForOrder = async (entry: any) => {
    if (payAction) return
    setPayAction(entry.id)
    try {
      const response = await fetch(api('/api/executions/checkout/resume'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id: entry.id, source: 'app_dashboard' }), signal: AbortSignal.timeout(20000) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok || !data.checkout_url) throw new Error(data.error || `Checkout did not open (HTTP ${response.status}). Nothing was charged.`)
      window.location.assign(data.checkout_url)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Checkout did not open. Nothing was charged.'
      setPackNotice({ type: 'error', orderId: entry.id, title: 'Checkout did not open', detail: message, payOrderId: entry.id })
      setPayAction('')
    }
  }
  const uploadInputDocument = async (entry: any, file: File, onProgress: (percent: number) => void) => {
    if (file.size > 25 * 1024 * 1024) throw new Error('Keep each document under 25 MB.')
    const bytes = await file.arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
    const ext = file.name.toLowerCase().split('.').pop() || ''; const mimeType = file.type || ({ pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', txt: 'text/plain', csv: 'text/csv', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' } as Record<string, string>)[ext] || 'application/octet-stream'
    let lastError = 'Your document did not reach private storage. Tap Upload CV to retry. Your typed answers are saved in this form.'
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        onProgress(5)
        const response = await fetch(api('/api/executions/account/document-upload'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id: entry.id, fileName: file.name, mimeType, fileSizeBytes: file.size, contentSha256: hash }) })
        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.ok) throw new Error(data.setupRequired ? 'Private document storage is not configured yet. Your typed brief can still unlock research.' : data.error || 'The document upload could not be prepared. Retry.')
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest(); xhr.open('PUT', data.uploadUrl)
          Object.entries(data.headers || {}).forEach(([name, value]) => { if (!['host', 'content-length'].includes(name.toLowerCase())) xhr.setRequestHeader(name, String(value)) })
          xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.max(5, Math.min(95, Math.round((event.loaded / event.total) * 100)))) }
          xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status}). Check connection and retry.`))
          xhr.onerror = () => reject(new Error('Upload was blocked or connection dropped. Retry, your typed answer is saved in this form.'))
          xhr.send(file)
        })
        onProgress(95)
        const confirmResponse = await fetch(api('/api/executions/account/document-upload/confirm'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ documentId: data.documentId, storageKey: data.storageKey }) })
        const confirmData = await confirmResponse.json().catch(() => ({}))
        if (!confirmResponse.ok || !confirmData.ok) throw new Error(confirmData.error || 'Your document reached storage but could not be confirmed for the AI agent. Retry.')
        onProgress(100)
        return `Uploaded document: ${file.name}`
      } catch (error) { lastError = error instanceof Error ? error.message : lastError }
    }
    throw new Error(lastError)
  }
  const changePassword = async (event: FormEvent) => { event.preventDefault(); if (accountAction) return; setAccountAction('password'); setAccountMessage(''); try { const response = await fetch(api('/api/executions/account/password'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ currentPassword, newPassword }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) throw new Error(data.error || 'Password could not be changed.'); setCurrentPassword(''); setNewPassword(''); setAccountMessage('Password changed. Other sessions were signed out.') } catch (e) { setAccountMessage(e instanceof Error ? e.message : 'Password could not be changed.') } finally { setAccountAction('') } }
  const revokeSessions = async () => { if (accountAction) return; setAccountAction('sessions'); setAccountMessage(''); try { const response = await fetch(api('/api/executions/account/sessions/revoke'), { method: 'POST', credentials: 'include', headers: { 'x-dropimus-buyer': '1' } }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) throw new Error(data.error || 'Sessions could not be revoked.'); setAccountMessage('All sessions revoked. Log in again.') ; clearPiiStorage(); setAccount(null); setOrders([]) } catch (e) { setAccountMessage(e instanceof Error ? e.message : 'Sessions could not be revoked.') } finally { setAccountAction('') } }
  const revokeOtherSessions = async () => { if (accountAction) return; setAccountAction('sessions-other'); setAccountMessage(''); try { const response = await fetch(api('/api/executions/account/sessions/revoke-all'), { method: 'POST', credentials: 'include', headers: { 'x-dropimus-buyer': '1' } }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) throw new Error(data.error || 'Other sessions could not be revoked.'); setAccountMessage(`Other sessions revoked (${data.revoked || 0}). This session stays signed in.`) } catch (e) { setAccountMessage(e instanceof Error ? e.message : 'Other sessions could not be revoked.') } finally { setAccountAction('') } }
  const createSupportCase = async (event: FormEvent) => { event.preventDefault(); if (accountAction) return; setAccountAction('support'); setSupportNote(''); try { const response = await fetch(api('/api/executions/account/support-cases'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ category: supportCategory, message: supportMessage, orderId: supportOrderId || undefined }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) throw new Error(data.error || 'Support case could not be created.'); setSupportMessage(''); setSupportNote(data.next || `Support case ${data.case?.id || ''} created. No response-time promise is published.`); if (data.case) setSupportCases((current) => [data.case, ...current]) } catch (e) { setSupportNote(e instanceof Error ? e.message : 'Support case could not be created.') } finally { setAccountAction('') } }
  const logout = async () => { await fetch(api('/api/executions/account/logout'), { method: 'POST', credentials: 'include', headers: { 'x-dropimus-buyer': '1' } }); clearPiiStorage(); setAccount(null); setOrders([]); setSupportCases([]) }
  const downloadStored = async (proofId: string) => { const response = await fetch(api('/api/executions/account/document-download'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ proofId }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) { setError(data.error || 'Stored file could not be opened.'); return } window.open(data.downloadUrl, '_blank', 'noopener,noreferrer') }
  const resetScope = async (id: string) => { if (deciding) return; setDeciding(id + 'reset'); try { const response = await fetch(api('/api/executions/account/scope-reset'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id, confirm: true }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) { setError(data.error || 'Scope could not be reset.'); return } setOrders(data.orders || []); setError('') } finally { setDeciding('') } }
  const decide = async (entry: any, decision: string) => { if (deciding) return false; const id = entry.id; const batch = entry.currentBatch || entry.preparedBatch; const reason = decision === 'reject' ? (rejectReasons[id] || '').trim() : ''; if (!Array.isArray(batch?.items) || !batch.items.length || !batch.itemsHash) { setError('Exact batch items and batch hash are required before you can approve or reject. The agent must prepare a structured batch first.'); return false } if (decision === 'reject' && reason.length < 3) { setError('Tell the AI agent what to change before rejecting this batch.'); return false } setDeciding(id + decision); try { const response = await fetch(api('/api/executions/account/decide'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id, decision, reason, batchId: batch?.id, itemsHash: batch?.itemsHash }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) { setError(data.error || 'Could not record decision.'); return false } setOrders(data.orders || []); setError(''); setPackNotice({ type: 'success', orderId: id, title: decision === 'approve' ? 'Approved' : 'Sent back', detail: decision === 'approve' ? 'The AI agent can send this exact batch.' : 'The AI agent has your revision notes.' }); return true } finally { setDeciding('') } }
  const decideProfileFact = async (factId: string, decision: string) => { try { const response = await fetch(api('/api/executions/account/profile-fact'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ factId, decision }) }); const data = await response.json(); if (response.ok && data.ok) setOrders(data.orders || []); else setError(data.error || 'Could not record fact decision.') } catch { setError('Could not record fact decision.') } }
  const waitingItemAction = async (card: any, action: 'done' | 'skip' | 'customer_submitted') => { if (deciding) return; setDeciding(card.key + action); try { const confirmation = action === 'customer_submitted' ? (waitingConfirmations[card.key] || '').trim() : ''; const response = await fetch(api('/api/executions/account/item-action'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id: card.orderId, batchId: card.batchId, itemId: card.itemId, action, confirmation: confirmation || undefined }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) { setError(data.error || 'That step could not be updated.'); return } setOrders(data.orders || []); setError(''); setPackNotice({ type: 'success', orderId: card.orderId, title: action === 'customer_submitted' ? 'Recorded as customer submitted.' : action === 'done' ? 'Done. Agent picking this up.' : 'Skipped. Replacement queued.', detail: action === 'customer_submitted' ? 'Evidence shows it as customer submitted. The agent moves to the next item and will not resubmit this one.' : action === 'done' ? 'The agent picks this up next, then submits or returns the exact next step.' : 'The agent will prepare a replacement route.' }) } catch { setError('That step could not be updated. Try again.') } finally { setDeciding('') } }
  const copyPrepared = async (card: any, text: string, sectionKey: string) => {
    const markCopied = () => { setCopiedWaiting(sectionKey); window.setTimeout(() => setCopiedWaiting((current) => current === sectionKey ? '' : current), 2200) }
    try { await navigator.clipboard.writeText(text); markCopied(); return } catch { /* clipboard API blocked, fall through to legacy copy */ }
    try {
      const area = document.createElement('textarea'); area.value = text; area.setAttribute('readonly', ''); area.style.position = 'fixed'; area.style.opacity = '0'
      document.body.appendChild(area); area.select(); area.setSelectionRange(0, text.length)
      const copied = document.execCommand('copy'); document.body.removeChild(area)
      if (!copied) throw new Error('copy rejected')
      markCopied()
    } catch { setError('Copy failed. Select that section and copy it manually.') }
  }
  const sendNeedsInfo = async (entry: any, provided?: string) => { const message = (provided || needsInfoReplies[entry.id] || '').trim(); if (message.length < 3 || deciding) return false; setDeciding(entry.id + 'message'); try { const response = await fetch(api('/api/executions/account/message'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id: entry.id, message }) }); const data = await response.json(); if (!response.ok || !data.ok) { setError(data.error || 'Could not send your reply.'); return false } setOrders(data.orders || []); setNeedsInfoReplies((current) => ({ ...current, [entry.id]: '' })); setError(''); setPackNotice({ type: 'success', orderId: entry.id, title: 'Sent', detail: 'The AI agent has your details.' }); return true } catch { setError('Could not send your reply. Draft kept.'); return false } finally { setDeciding('') } }
  if (loading && !account) return <DashboardSkeleton page={page} />
  if (loadError && !account) return <main className="execution-page app-auth"><div className="execution-page-inner"><div className="execution-state error" role="alert">{loadError}<button className="button button-dark" onClick={() => void load()}>Try again</button></div></div></main>
  if (!account) return <main className="login-page">
    <section className="login-identity" aria-label="Dropimus dashboard">
      <GrainientBackground />
      <div className="login-orb" aria-hidden="true">
        <Suspense fallback={null}>
          <PlasmaOrb state="idle" size={0.8} background="#090A0D" center="#4055E8" glass="#FFFFFF" rim="#D7E64B" plasma="#4055E8" accent="#D7E64B" energy={0.54} swirl={0.4} glow={0.44} speed={0.72} detail="balanced" interactive={false} />
        </Suspense>
      </div>
      <p className="login-kicker">AI agent workspace</p>
      <h1>Your work,<br />under your<br />approval.</h1>
      <p className="login-identity-copy">Decisions, evidence and activity live here. Email only notifies you.</p>
      <ul className="login-records">
        <li><CmdIcon name="shield" /><span><b>Decisions</b><small>Only restricted steps pause</small></span></li>
        <li><CmdIcon name="doc" /><span><b>Evidence</b><small>Files you can inspect and keep</small></span></li>
        <li><CmdIcon name="activity" /><span><b>Activity</b><small>Every recorded step, in order</small></span></li>
      </ul>
    </section>
    <section className="login-panel" aria-label="Log in"><div className="login-card">
      <div className="login-panel-head">
        <p>{page === 'approvals' ? 'Sign-in required' : 'Welcome back'}</p>
        <h2>{page === 'approvals' ? 'Sign in to decide' : 'Log in to your dashboard'}</h2>
        <span>{page === 'approvals' ? 'Restricted decisions need your signed-in session. Public no-login work proceeds under your paid brief. Use the email you paid with, password or email code.' : 'Use the email you paid with.'}</span>
      </div>
      <div className="login-tabs" role="tablist" aria-label="Login method"><button type="button" role="tab" aria-selected={loginMode === 'password'} onClick={() => setLoginMode('password')}>Password</button><button type="button" role="tab" aria-selected={loginMode === 'code'} onClick={() => setLoginMode('code')}>Email code</button></div>
      {loginMode === 'password'
        ? <form className="buyer-auth" onSubmit={login}><label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label><PasswordInput label="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />{error && <p role="alert" className="buyer-error">{error}</p>}
    <button className="button button-dark" disabled={Boolean(authAction)}>{'Login to dashboard'}{authAction === 'password' && <BusySkeleton />}</button><p>No password yet? Use the confirmation link emailed after payment, or the Email code tab.</p></form>
        : <form className="buyer-auth" onSubmit={verifyCode}><label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label><button type="button" className="button button-quiet" disabled={!email || Boolean(authAction) || loginCodeCooldown > 0} aria-live="polite" onClick={requestCode}>{loginCodeCooldown > 0 ? `Send another code in ${loginCodeCooldown}s` : 'Email me a login code'}{authAction === 'code-request' && <BusySkeleton />}</button><p>Up to 3 login code requests per day, with a 60 second wait between requests. The response is the same whether or not the email has an account.</p>{codeSent && <p role="status">{codeSent}</p>}<SixDigitCode value={code} onChange={setCode} disabled={Boolean(authAction)} />{error && <p role="alert" className="buyer-error">{error}</p>}
    <button className="button button-dark" disabled={!/^\d{6}$/.test(code) || Boolean(authAction)}>{'Login with code'}{authAction === 'code-verify' && <BusySkeleton />}</button><p>Code expires in 10 minutes and works once.</p></form>}
    </div></section>
  </main>
  const briefComplete = (entry: any) => entry.states?.brief?.complete ?? entry.inputPackStatus === 'complete'
  const orderRank = (entry: any) => isCurrentApproval(entry) ? 0 : genuineNeedsInfo(entry).genuine ? 1 : ['Successful', 'Free'].includes(entry.paymentStatus) && !briefComplete(entry) ? 2 : ['Successful', 'Free'].includes(entry.paymentStatus) ? 3 : entry.paymentStatus === 'Pending' ? 4 : 5
  const primary = orders.find((entry) => entry.id === selectedPursuitId) || [...orders].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0]
  const nextIncomplete = orders.find((entry) => entry.id !== primary?.id && !briefComplete(entry))
  const missingFields = (entry: any) => (entry.states?.brief?.missing || entry.missingInputPack || []) as string[]
  const stateChips = (entry: any) => { const st = entry.states || { payment: { label: ['Successful', 'Free'].includes(entry.paymentStatus) ? 'Payment verified' : 'Payment pending', verified: ['Successful', 'Free'].includes(entry.paymentStatus) }, brief: { label: briefComplete(entry) ? 'Brief complete' : 'Brief incomplete', complete: briefComplete(entry) }, work: { label: entry.operatorState?.label || humanStatus(entry.status), started: ['agent_working', 'awaiting_approval', 'approved', 'in_delivery', 'proof_ready'].includes(entry.status) } }
    return <div className="cmd-state-chips" aria-label="Payment, brief and work state"><StatusPill tone={st.payment.verified ? 'ok' : 'wait'} size="compact">{st.payment.label}</StatusPill><StatusPill tone={st.brief.complete ? 'ok' : 'wait'} size="compact">{st.brief.label}</StatusPill><StatusPill tone={st.work.started ? 'ok' : 'wait'} size="compact">{st.work.label}</StatusPill></div> }
  const pursuitStates = (entry: any) => { const st = entry.states || {}; return <dl className="cmd-pursuit-states"><div><dt>Payment</dt><dd>{st.payment?.label || humanStatus(entry.paymentStatus)}</dd></div><div><dt>Brief</dt><dd>{briefComplete(entry) ? 'Complete' : `Incomplete, answer ${fieldLabel(missingFields(entry)[0] || 'brief')}`}</dd></div><div><dt>Work</dt><dd>{st.work?.label || humanStatus(entry.status)}</dd></div></dl> }
  const fieldLabel = (field: string) => ({ study_level: 'Study level', intended_field: 'Field', destination_countries: 'Countries', current_qualification: 'Qualification', target_role: 'Target role', target_location: 'Location', experience_context: 'Experience', applicant_type: 'Applicant type', funding_purpose: 'Funding purpose', sector: 'Sector', operating_country: 'Country', service_offered: 'Service', ideal_client: 'Ideal client', target_market: 'Market', proof_or_assets: 'Proof', offer_pricing: 'Pricing', ecosystem_preference: 'Ecosystems', participation_profile: 'Participation', region_country: 'Country', budget: 'Budget or floor', constraints: 'Constraints', citizenship: 'Citizenship', english_test_status: 'English status', documents_ready_status: 'Documents ready', constraints_or_none: 'Constraints', exclusions: 'Exclusions', notes: 'Grade or class', registration_status: 'Registration', funding_amount: 'Funding amount', channel: 'Authorised channel' } as Record<string, string>)[field] || field.replaceAll('_', ' ')
  const jumpToBriefField = (entry: any, field: string) => { setSelectedPursuitId(entry.id); setBriefFocus({ orderId: entry.id, field, nonce: Date.now() }); if (page !== 'pursuit') window.location.hash = '#/dashboard/pursuit' }
  const missingBrief = (entry: any) => !briefComplete(entry) && missingFields(entry).length ? <div className="cmd-missing-brief"><span>Answer next</span><ul>{missingFields(entry).map((field) => <li key={field}><button type="button" onClick={() => jumpToBriefField(entry, field)} aria-label={`Answer ${fieldLabel(field)}`}>{fieldLabel(field)}</button></li>)}</ul></div> : null
  const allApprovalRecords = approvalRecords(orders)
  const approvalRecordCounts = approvalCounts(allApprovalRecords, orders)
  const pendingCount = approvalRecordCounts.pending
  const waitingCardCount = waitingActionsFromOrders(orders).length
  const pendingActionCount = pendingCount + approvalRecordCounts.needsInfo + waitingCardCount
  const visibleApprovalHistory = filterApprovalRecords(allApprovalRecords, { filter: approvalFilter === 'pending' ? 'history' : approvalFilter, query: approvalQuery, pursuitId: approvalPursuitId })
  const approvalHistoryVisible = approvalHistoryOpen || approvalFilter !== 'pending' || Boolean(approvalQuery.trim() && visibleApprovalHistory.length)
  const approvalPursuits = orders.filter((entry) => (entry.batches?.length || 0) > 0 || genuineNeedsInfo(entry).genuine)
  const evidenceCount = orders.reduce((n, entry) => n + Number(entry.records?.evidence ?? entry.proof?.length ?? 0), 0)
  const evidenceTruth = evidenceSummary(orders)
  const waitingCards = waitingActionsFromOrders(orders)
  // Evidence ready needs a bound receipt, never a stored status alone:
  // submitted is receipt-bound and completed is a subset of submitted.
  const isEvidenceReady = (entry: any) => entry.status === 'proof_ready'
    && (evidenceTruth.byOrder[entry.id]?.submittedCount || 0) > 0
  const isPaidOrder = (entry: any) => ['Successful', 'Free'].includes(entry.paymentStatus) || Boolean(entry.states?.payment?.verified)
  // Approve and Reject need the exact structured items plus their hash
  // on the same batch decide() will send. Missing either blocks both.
  const decisionReady = (entry: any) => { const batch = entry.currentBatch || entry.preparedBatch; return Array.isArray(batch?.items) && batch.items.length > 0 && Boolean(batch.itemsHash) }
  const finishPaymentButton = (entry: any) => !isPaidOrder(entry) && <button type="button" className="cmd-approve cmd-finish-payment t-press" disabled={payAction === entry.id} onClick={() => void payForOrder(entry)}>{payAction === entry.id ? 'Opening checkout' : 'Finish payment'}{payAction === entry.id && <BusySkeleton />}</button>
  const batchCount = orders.reduce((n, entry) => n + Number(entry.records?.batches ?? entry.batches?.length ?? 0), 0)
  const windowLabel = (entry: any) => entry.window?.state === 'active' ? `Day ${entry.window.day} of ${entry.window.days || 7}` : entry.window?.state === 'ended' ? 'Window ended' : entry.window?.state === 'waiting_brief' ? 'Clock waiting for complete brief' : 'Clock starts after payment and complete brief'
  const moneyLabel = (entry: any) => entry.payment?.display || entry.depositDisplay || entry.pilotDisplay || 'Recorded at checkout'
  const pageCopy: Record<DashboardPageId, { kicker: string; title: string; sub: string }> = {
    overview: { kicker: '', title: 'Overview', sub: '' },
    pursuit: { kicker: 'Selected pursuit', title: 'Pursuit', sub: 'Brief, status and one next step.' },
    approvals: { kicker: '', title: 'Decisions', sub: pendingActionCount ? 'Only restricted steps wait.' : 'Nothing waiting.' },
    evidence: { kicker: '', title: 'Evidence', sub: '' },
    activity: { kicker: '', title: 'Activity', sub: '' },
    marketplace: { kicker: '', title: 'Buy more executions', sub: 'Four categories.' },
    account: { kicker: '', title: 'Account', sub: '' },
  }

  const approvalFilters: { id: ApprovalFilter; label: string; count: number }[] = [
    { id: 'pending', label: 'Pending', count: pendingActionCount },
    { id: 'decided', label: 'Decided', count: approvalRecordCounts.decided },
    { id: 'expired', label: 'Expired', count: approvalRecordCounts.expired },
    { id: 'superseded', label: 'Superseded', count: approvalRecordCounts.superseded },
    { id: 'history', label: 'History', count: approvalRecordCounts.history },
  ]
  const approvalsToolbar = page === 'approvals' && orders.length > 0 ? <section className="cmd-approvals-toolbar" aria-label="Filter decisions">
    <div className="cmd-approval-filters" role="group" aria-label="Decision status">
      {approvalFilters.map((filter) => <button key={filter.id} type="button" aria-pressed={approvalFilter === filter.id} onClick={() => { setApprovalFilter(filter.id); if (filter.id !== 'pending') setApprovalHistoryOpen(true); requestAnimationFrame(() => document.getElementById('cmd-approval-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }}>{filter.label}<b>{filter.count}</b></button>)}
    </div>
    <details className="cmd-approval-more"><summary>Search and pursuit filter</summary><label className="cmd-approval-search"><span>Search decisions</span><input type="search" value={approvalQuery} onChange={(event) => setApprovalQuery(event.target.value)} placeholder="Title, pursuit or item" />{approvalQuery && <button type="button" onClick={() => setApprovalQuery('')} aria-label="Clear decision search">Clear</button>}</label>
    <div className="cmd-approval-pursuits" role="group" aria-label="Filter by pursuit">
      <button type="button" aria-pressed={!approvalPursuitId} onClick={() => setApprovalPursuitId('')}>All pursuits</button>
      {approvalPursuits.map((entry) => <button key={entry.id} type="button" aria-pressed={approvalPursuitId === entry.id} onClick={() => setApprovalPursuitId(approvalPursuitId === entry.id ? '' : entry.id)}>{entry.offerName}<small>{fmtDate(entry.createdAt)}</small></button>)}
    </div></details>
  </section> : null
  const approvalsHistory = page === 'approvals' && orders.length > 0 ? <section className="cmd-approval-history" id="cmd-approval-results" aria-label="Decision history">
    <button type="button" className="cmd-approval-history-toggle" aria-expanded={approvalHistoryVisible} onClick={() => {
      if (approvalHistoryVisible) { setApprovalHistoryOpen(false); setApprovalFilter('pending'); setApprovalQuery('') }
      else setApprovalHistoryOpen(true)
    }}>
      <span><small>Archive</small><strong>Decision history</strong></span>
      <b>{visibleApprovalHistory.length} of {approvalRecordCounts.history}</b>
      <em>{approvalHistoryVisible ? 'Hide' : 'Show'}</em>
    </button>
    {approvalHistoryVisible && <div className="cmd-approval-history-list">
      {visibleApprovalHistory.length ? visibleApprovalHistory.map(({ key, entry, batch, category, label }) => <article className="cmd-approval-history-row" key={key}>
        <span className="cmd-row-num">{String(batch.seq || 0).padStart(2, '0')}</span>
        <div>
          <p className="cmd-approval-history-pursuit">{entry.offerName} · {fmtDate(entry.createdAt)}</p>
          <h4>{batch.title}</h4>
          <p className="cmd-meta">Prepared {batch.preparedAt ? fmtDate(batch.preparedAt) : 'not recorded'}{batch.decidedAt ? ` · decided ${fmtDate(batch.decidedAt)}` : ''}{batch.approvalExpiresAt && category === 'expired' ? ` · expired ${fmtDate(batch.approvalExpiresAt)}` : ''}{batch.proofAt ? ` · evidence ${fmtDate(batch.proofAt)}` : ''}</p>
          {(batch.summary || batch.decisionReason || batch.items?.length) && <details><summary>Record details</summary>{batch.summary && <p>{batch.summary}</p>}{batch.decisionReason && <p><b>Decision note:</b> {batch.decisionReason}</p>}{batch.decisionSource === 'desk_emergency_override' && <p>Emergency Desk override, not your decision.</p>}{batch.items?.length > 0 && <ul>{batch.items.map((item: any, index: number) => <li key={item.id || index}>{item.title}{item.destination ? ` · ${item.destination}` : ''}{item.access_label ? ` · ${item.access_label}` : ''}{item.item_status ? ` · ${String(item.item_status).replaceAll('_', ' ')}` : ''}</li>)}</ul>}</details>}
        </div>
        <StatusPill tone={category === 'decided' ? 'ok' : category === 'expired' ? 'primary' : 'muted'} size="compact" className="cmd-history-state">{label}{batch.count != null ? ` · ${batch.count} items` : ''}</StatusPill>
      </article>) : <p className="cmd-empty">No archived decisions match. Clear search or choose another filter.</p>}
    </div>}
  </section> : null
  return <m.main key={page} className={`cmd-page cmd-page--${page}`} initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
    <div className="cmd-head">
      <div>
        {pageCopy[page].kicker && <p className="cmd-kicker">{pageCopy[page].kicker}</p>}
        <h1>{pageCopy[page].title}</h1>
        {pageCopy[page].sub && <p className="cmd-sub">{pageCopy[page].sub}</p>}
      </div>
        <div className="cmd-head-actions">
          {page === 'overview' && <StatusPill tone="primary" href="#/dashboard/marketplace">Buy more</StatusPill>}
          {page === 'pursuit' && (pendingActionCount ? <StatusPill tone="action" href="#/dashboard/approvals">{pendingActionCount} waiting on you</StatusPill> : <StatusPill>Agent working or queued</StatusPill>)}
          {page === 'approvals' && <StatusPill tone={pendingActionCount ? 'action' : 'neutral'}>{pendingActionCount ? `${pendingActionCount} waiting` : 'All clear'}</StatusPill>}
          {page === 'evidence' && <StatusPill tone="primary">{evidenceTruth.submittedCount} submitted</StatusPill>}
          {page === 'activity' && <StatusPill>{orders.length} pursuit{orders.length === 1 ? '' : 's'} tracked</StatusPill>}
          {page === 'marketplace' && <StatusPill>2 flagship sprints</StatusPill>}
          {page === 'account' && <StatusPill tone="primary" href="#/dashboard/marketplace">Buy more</StatusPill>}
      </div>
    </div>
    {error && <p role="alert" className="buyer-error">{error}</p>}
    {page === 'evidence' && orders.length > 0 && <section className="cmd-evidence-hero" aria-label="Submitted applications">
      <div className="cmd-evidence-hero-main">
        <p>Applications submitted for you</p>
        <div className="cmd-evidence-hero-count"><strong>{evidenceTruth.submittedCount}</strong><span>{evidenceTruth.submittedCount === 1 ? 'application submitted' : 'applications submitted'}</span></div>
        <h2>{evidenceTruth.submittedCount ? 'Submitted work, recorded honestly.' : 'No submissions yet.'}</h2>
      </div>
      <dl className="cmd-evidence-states" aria-label="Submitted completed prepared">
        <div className="is-submitted"><dt>Submitted</dt><dd>{evidenceTruth.submittedCount}</dd><span>Sent, receipt recorded · {evidenceTruth.agentSubmittedCount} agent receipt{evidenceTruth.customerAttestedCount ? ` · ${evidenceTruth.customerAttestedCount} customer submitted` : ''}</span></div>
        <div><dt>Completed</dt><dd>{evidenceTruth.completedCount}</dd><span>Evidence recorded</span></div>
        <div><dt>Prepared</dt><dd>{evidenceTruth.preparedCount}</dd><span>Not sent yet, agent to send next{evidenceTruth.waitingOnYouCount ? ` · ${evidenceTruth.waitingOnYouCount} waiting on you` : ''}</span></div>
      </dl>
      {evidenceTruth.submitted.length ? <ol className="cmd-submitted-list" aria-label="Submitted applications list">
        {evidenceTruth.submitted.map((item) => <li key={item.key}>
          <div className="cmd-submitted-main">
            <p>{item.pursuitName}</p>
            <h3>{item.title}</h3>
            <span>{item.destinationLabel}</span>
          </div>
          <div className="cmd-submitted-meta">
            <span>{item.submittedAt ? fmtDate(item.submittedAt) : 'Date not recorded'}</span>
            <b>{item.submissionSource === 'customer_attested' ? 'Customer submitted' : item.completed ? 'Completed, evidence recorded' : 'Submitted'}</b>
          </div>
          <div className="cmd-submitted-proof">
            {item.proof?.hasStoredFile ? <button type="button" onClick={() => void downloadStored(item.proof.id)}>Open proof</button>
              : item.proof?.link ? <a href={item.proof.link} target="_blank" rel="noreferrer">Open proof</a>
              : item.destination.startsWith('http') ? <a href={item.destination} target="_blank" rel="noreferrer">Open destination</a>
              : <span>Receipt pending</span>}
            {item.submissionSource === 'customer_attested' && <small>Source: customer submitted, attested in Dropimus</small>}{item.proof?.submissionId && <small>Submission {item.proof.submissionId}</small>}
          </div>
        </li>)}
      </ol> : <div className="cmd-submitted-empty"><p>Submitted destinations will be listed here with date and proof.</p><a className="cmd-approve" href="#/dashboard/pursuit">Open Pursuit</a></div>}
      {evidenceTruth.prepared.length > 0 && <div className="cmd-prepared-idle-list" aria-label="Prepared, not sent yet">
        <h3>Prepared, not sent yet</h3>
        <ol>{evidenceTruth.prepared.map((item) => <li key={item.key}>
          <strong>{item.title}</strong><span>{item.destinationLabel} · {ageLabel(item.preparedAt)}</span>
          <small>Owner: {item.owner} · Next: {item.nextAction}</small>
        </li>)}</ol>
      </div>}
      {evidenceTruth.unrecordedSubmittedCount > 0 && <p className="cmd-unrecorded-note">{evidenceTruth.unrecordedSubmittedCount} item{evidenceTruth.unrecordedSubmittedCount === 1 ? '' : 's'} marked submitted without a bound receipt. Not counted as submitted until the receipt is recorded.</p>}
    </section>}
    {page === 'approvals' && waitingCards.length > 0 && <section className="cmd-waiting" aria-label="Waiting on you, actionable steps">
      <header><h2>Waiting on you: {waitingCards.length} quick {waitingCards.length === 1 ? 'step' : 'steps'}</h2><span>Only you can do these. Everything else is prepared.</span></header>
      <ol className="cmd-waiting-list">{waitingCards.map((card) => <li key={card.key} className="cmd-waiting-card">
        <p className="cmd-waiting-pursuit">{card.pursuitName} · {card.host}</p>
        <h3>{card.title}</h3>
        <div className="cmd-waiting-step"><span>Your one step</span><p>{card.step}</p></div>
        {card.hasPrepared ? <details className="cmd-waiting-prepared"><summary>View prepared answers<span>{card.preparedSections.length} {card.preparedSections.length === 1 ? 'section' : 'sections'}</span></summary>
          <div className="cmd-prepared-head"><p>Copy each section into its field on the site.</p><button type="button" className="cmd-prepared-copy-all" aria-label="Copy all prepared answers" onClick={() => void copyPrepared(card, card.prepared, card.key + ':all')}>{copiedWaiting === card.key + ':all' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copiedWaiting === card.key + ':all' ? 'Copied all' : 'Copy all'}</button></div>
          <div className="cmd-prepared-sections">{card.preparedSections.map((section: any, sectionIndex: number) => { const sectionKey = `${card.key}:${sectionIndex}`; const copied = copiedWaiting === sectionKey; return <article className="cmd-prepared-section" key={sectionKey}>
            <header><h4>{section.label}</h4><button type="button" className={copied ? 'cmd-prepared-copy is-copied' : 'cmd-prepared-copy'} aria-label={`Copy ${section.label}`} title={`Copy ${section.label}`} onClick={() => void copyPrepared(card, section.text, sectionKey)}>{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}<span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span></button></header>
            <p>{section.text}</p>
          </article> })}</div>
        </details> : <p className="cmd-waiting-note">No prepared answers are recorded for this item yet. This goes back to the agent to prepare before you submit.</p>}
        {card.needsConfirmation && <label className="cmd-waiting-confirm"><span>Confirmation text or reference (optional)</span><input type="text" value={waitingConfirmations[card.key] || ''} onChange={(e) => setWaitingConfirmations((current) => ({ ...current, [card.key]: e.target.value }))} placeholder="Paste it only if the site gave you one" autoComplete="off" /></label>}
        <p className="cmd-waiting-after"><b>After Done:</b> {card.after}</p>
        <p className="cmd-waiting-meta">{card.estimate}{card.deadline ? ` · Deadline ${fmtDate(card.deadline)}` : ''}</p>
        <div className="cmd-waiting-actions">
          {card.link && <a className="cmd-waiting-primary" href={card.link} target="_blank" rel="noreferrer">{card.linkLabel}</a>}
          <button type="button" className={card.link ? 'cmd-waiting-done' : 'cmd-waiting-primary'} disabled={Boolean(deciding)} onClick={() => void waitingItemAction(card, card.action)}>{deciding === card.key + card.action ? 'Sending' : card.doneLabel}</button>
          <button type="button" className="cmd-waiting-skip" disabled={Boolean(deciding)} onClick={() => void waitingItemAction(card, 'skip')}>{card.skipLabel}</button>
        </div>
        <p className="cmd-waiting-note">Never share your password or OTP. You sign in and submit on the site itself.</p>
      </li>)}</ol>
    </section>}
    {page === 'approvals' && orders.length > 0 && approvalFilter === 'pending' && !approvalQuery && pendingActionCount === 0 && <section className="cmd-approvals-clear" aria-label="Nothing waiting"><small>All clear</small><h3>Nothing waiting.</h3><p>Old decisions are in history.</p></section>}
    {page === 'overview' && <dl className="cmd-metrics" aria-label="Workspace records">
      <div><dt><CmdIcon name="shield" />Decisions</dt><dd>{pendingActionCount}</dd><span>{pendingActionCount ? 'waiting' : 'nothing waiting'}</span></div>
      <div><dt><CmdIcon name="stack" />Submitted</dt><dd>{evidenceTruth.submittedCount}</dd><span>receipt recorded</span></div>
      <div><dt><CmdIcon name="doc" />Proof</dt><dd>{evidenceCount}</dd><span>records ready</span></div>
    </dl>}
    {page === 'overview' && orders.length > 0 && <><div className="cmd-current-head"><h2>Current executions</h2><span>{orders.length} {orders.length === 1 ? 'pursuit' : 'pursuits'}</span></div>
    <div className="cmd-overview-controls"><div className="cmd-overview-filters" role="group" aria-label="Filter current executions">
      {([['all','All',orders.length],['action','Needs you',orders.filter((o) => isCurrentApproval(o) || genuineNeedsInfo(o).genuine).length],['working','Working',orders.filter((o) => ['Successful','Free'].includes(o.paymentStatus) && briefComplete(o)).length],['brief','Brief needed',orders.filter((o) => !briefComplete(o)).length]] as const).map(([id,label,count]) => <button key={id} type="button" aria-pressed={overviewFilter === id} onClick={() => setOverviewFilter(id)}>{label}<b>{count}</b></button>)}
      <button type="button" className="cmd-overview-search-toggle" aria-label={overviewSearchOpen ? 'Close search' : 'Search current executions'} aria-expanded={overviewSearchOpen} aria-controls="overview-execution-search" aria-pressed={Boolean(overviewQuery)} onClick={() => setOverviewSearchOpen((open) => !open)}>⌕</button>
      {<details className="cmd-overview-type"><summary>{overviewType || 'Type'} ▾</summary><div><button type="button" aria-pressed={!overviewType} onClick={() => setOverviewType('')}>All types</button>{[...new Set(orders.map((o) => o.offerName))].map((name) => <button key={name} type="button" aria-pressed={overviewType === name} onClick={() => setOverviewType(overviewType === name ? '' : name)}>{name}</button>)}</div></details>}
    </div>
    {overviewSearchOpen && <div className="cmd-overview-search" id="overview-execution-search" role="search"><span aria-hidden="true">⌕</span><input ref={overviewSearchRef} type="search" inputMode="search" autoComplete="off" value={overviewQuery} onChange={(e) => setOverviewQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setOverviewQuery(''); setOverviewSearchOpen(false) } }} placeholder="Search executions" aria-label="Search current executions" />{overviewQuery && <button type="button" aria-label="Clear search" onClick={() => { setOverviewQuery(''); overviewSearchRef.current?.focus({ preventScroll: true }) }}>×</button>}</div>}</div></>}
    {page === 'marketplace' ? (marketplaceRoute.kind === 'status'
      ? <PaymentReturnPage onNavigate={onNavigate} inApp />
      : marketplaceRoute.kind === 'detail'
        ? (() => { const offer = offers.find((item) => item.slug === marketplaceRoute.slug && item.slug !== 'airdrop-hunting-operator'); return offer ? <DetailPage offer={offer} currencyNote={currencyNote} onNavigate={onNavigate} variant="app" accountEmail={account.email} /> : <CatalogPage offers={offers} onNavigate={onNavigate} variant="app" accountEmail={account.email} /> })()
      : marketplaceRoute.kind === 'start'
        ? (() => { const offer = offers.find((item) => item.slug === marketplaceRoute.slug && item.slug !== 'airdrop-hunting-operator'); return offer ? <StartPage offer={offer} currencyNote={currencyNote} onNavigate={onNavigate} account={{ email: account.email, name: orders[0]?.name || account.name || '' }} /> : <CatalogPage offers={offers} onNavigate={onNavigate} variant="app" accountEmail={account.email} /> })()
        : <CatalogPage offers={offers} onNavigate={onNavigate} variant="app" accountEmail={account.email} />)
    : orders.length && page !== 'account' ? <>{approvalsToolbar}{page === 'pursuit' && orders.length > 1 && <nav className="cmd-pursuit-switcher" aria-label="Switch pursuit"><span className="cmd-switch-label">Switch pursuit</span>{orders.map((item) => <button key={item.id} type="button" aria-pressed={(orders.find((o) => o.id === selectedPursuitId) || primary || orders[0]).id === item.id} onClick={() => setSelectedPursuitId(item.id)}><span>{item.offerName}</span><small>{fmtDate(item.createdAt)} · {item.states?.payment?.label || humanStatus(item.status)} · {item.states?.brief?.label || ''} · {String(item.id).slice(-6)}</small></button>)}</nav>}{(page === 'pursuit' ? [orders.find((o) => o.id === selectedPursuitId) || primary || orders[0]] : page === 'overview' ? [...orders].filter((o) => (overviewFilter === 'all' || (overviewFilter === 'action' ? isCurrentApproval(o) || genuineNeedsInfo(o).genuine : overviewFilter === 'working' ? ['Successful','Free'].includes(o.paymentStatus) && briefComplete(o) : !briefComplete(o))) && (!overviewType || o.offerName === overviewType) && (!overviewQuery || `${o.offerName} ${o.scopeName || ''} ${o.slug || ''} ${o.id} ${o.status || ''} ${o.paymentStatus || ''} ${o.states?.payment?.label || ''} ${o.states?.brief?.label || ''} ${o.states?.work?.label || ''}`.toLowerCase().includes(overviewQuery.trim().toLowerCase()))).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))) : page === 'evidence' ? orders.filter((entry) => entry.proof?.length || evidenceTruth.submitted.some((item) => item.orderId === entry.id)) : page === 'approvals' ? (approvalFilter === 'pending' ? dedupeApprovalOrders(orders).filter((entry) => (isCurrentApproval(entry) || genuineNeedsInfo(entry).genuine) && entryMatchesApprovalSearch(entry, approvalQuery, approvalPursuitId)) : []) : orders).map((entry, orderIndex) => { const day = entry.window?.day; return <section className={`cmd-order cmd-order--${page}`} key={entry.id}>
      {page === 'pursuit' && <aside className={`cmd-dossier cmd-dossier--${page}`} aria-label="Pursuit record">
        <div className="cmd-identity">
          <h2>{entry.offerName}</h2>
          <div className="cmd-identity-meta"><span>Started {fmtDate(entry.createdAt)}</span><span>{windowLabel(entry)}</span><span className="cmd-mono">{String(entry.id).slice(-6)}</span></div><p className="cmd-scope-line"><strong>{entry.scopeName || 'Scope'}</strong>{isFlagship(entry.slug) ? ' · Agent works through the full sprint, actual work and proof below' : ` · Minimums: ${floorLine(entry.scopeSnapshot?.floors)}`}</p>
        </div>
        <OperatorIndicator entry={entry} />
        {stateChips(entry)}
      </aside>}
      <div className="cmd-stream">
        {page === 'overview' && <section className="cmd-overview-pursuit" aria-label={`${entry.offerName} pursuit`}>
          <div className="cmd-overview-pursuit-head"><div><p>{entry.id === selectedPursuitId ? 'Selected pursuit' : 'Pursuit'}</p><h3>{entry.offerName}</h3><span>Started {fmtDate(entry.createdAt)} · {windowLabel(entry)} · {String(entry.id).slice(-6)}</span></div></div>
          {entry.lowSupply?.state && entry.lowSupply.state !== 'not_reported' && <p className="cmd-scope-line">Low supply: {entry.lowSupply.state.replaceAll('_', ' ')}{entry.lowSupply.remedy ? ` · ${entry.lowSupply.remedy}` : ''}</p>}
          <OverviewValue entry={entry} submittedCount={evidenceTruth.byOrder[entry.id]?.submittedCount || 0} waitingCount={waitingCards.filter((card) => card.orderId === entry.id).length} preparedItems={evidenceTruth.byOrder[entry.id]?.prepared || []} />
          {finishPaymentButton(entry)}
          <ScholarshipBundleCard entry={entry} />
          {!briefComplete(entry) && missingBrief(entry)}
        </section>}
        {page === 'approvals' && !isCurrentApproval(entry) && !genuineNeedsInfo(entry).genuine ? null : page === 'approvals' && (isCurrentApproval(entry) ? <section className="cmd-decision t-panel-slide" role="alert" aria-label="Decision needed">
          <div className="cmd-decision-top"><p className="cmd-decision-label">Decision needed</p><span className="cmd-decision-agent">{entry.offerName}</span>{entry.preparedBatch?.count != null && <span className="cmd-decision-count">{entry.preparedBatch.count} items</span>}</div>
          <h3>{entry.preparedBatch?.title || 'Decide this restricted step'}</h3>
          <p>{entry.preparedBatch?.summary || 'The AI agent prepared work for your decision.'}</p>
          <div className="cmd-decision-preview" aria-label="Prepared batch record">
            <span className="cmd-preview-icon"><CmdIcon name="shield" /></span>
            <dl>
              <div><dt>Record</dt><dd>{entry.currentBatch?.seq ? `Batch ${String(entry.currentBatch.seq).padStart(2, '0')}` : 'Prepared batch'}</dd></div>
              <div><dt>Items</dt><dd>{entry.preparedBatch?.count ?? entry.currentBatch?.count ?? 'As prepared'}</dd></div>
              <div><dt>Prepared</dt><dd>{entry.currentBatch?.preparedAt ? fmtDate(entry.currentBatch.preparedAt) : 'Recorded in dashboard'}</dd></div>
              <div><dt>State</dt><dd>Restricted step paused</dd></div>
            </dl>
          </div>
          {entry.currentBatch?.noAccountSummary && <p className="cmd-meta">{entry.currentBatch.noAccountSummary.label}. Account-required work waits until no-account routes are exhausted.</p>}{entry.currentBatch?.accessSummary?.mixed && <p className="cmd-meta">Mixed batch: {Object.entries(entry.currentBatch.accessSummary.byScenario).map(([k, v]: any) => `${v} ${String(k).replaceAll('_', ' ')}`).join(' · ')}. Each item keeps its own status.</p>}{(entry.currentBatch?.items || entry.preparedBatch?.items)?.length ? <ol className="cmd-batch-items" aria-label="Exact batch items">{(entry.currentBatch?.items || entry.preparedBatch?.items).map((item: any, index: number) => <li key={item.id || index}><b>{item.title}</b><span>{item.destination}</span>{item.access_label && <span>{item.queue_position ? `#${item.queue_position} · ` : ''}{item.access_label} · {String(item.item_status || 'prepared').replaceAll('_', ' ')}{item.agent_submit_allowed ? ' · submits under standing authorization' : item.customer_action ? ` · ${item.customer_action}` : ''}</span>}{item.outcome_reason && <p><b>{String(item.item_status).replaceAll('_',' ')}:</b> {item.outcome_reason}{item.next_action ? ` Next: ${item.next_action}` : ''}{item.outcome_at ? ` · ${fmtDate(item.outcome_at)}` : ''}</p>}{item.access_basis && <p>Access basis: {item.access_basis}</p>}{item.recipient && <span>Recipient: {item.recipient}</span>}{item.deadline_at && <span>Deadline: {fmtDate(item.deadline_at)}</span>}{item.eligibility_basis && <p>Eligibility: {item.eligibility_basis}</p>}{item.attachments?.length > 0 && <p>Attachments: {item.attachments.map((a: any) => a.file_name).join(', ')}</p>}{item.risk && (item.risk.level !== 'low' || item.risk.account_creation || item.risk.identity_documents || item.risk.signing || item.risk.spending_amount_minor > 0) && <p role="alert">Risk {item.risk.level}{item.risk.account_creation ? ', creates an account with your application email' : ''}{item.risk.identity_documents ? ', uses identity documents' : ''}{item.risk.signing ? ', involves signing' : ''}{item.risk.spending_amount_minor > 0 ? `, spending ${(item.risk.spending_amount_minor / 100).toLocaleString()} ${item.risk.currency || ''}` : ''}{item.risk.consequence ? `. ${item.risk.consequence}` : ''}</p>}<p>{item.detail}</p></li>)}</ol> : <p role="alert">Exact batch items are missing from this record. Do not decide until the AI agent prepares a structured batch.</p>}
          {entry.currentBatch?.approvalExpiresAt && <p className="cmd-meta">Decision expires {fmtDate(entry.currentBatch.approvalExpiresAt)}.</p>}
          {entry.workLedger?.funnel && <p className="cmd-meta">Work ledger: {entry.workLedger.funnel.researched} researched, {entry.workLedger.funnel.screened} screened, {entry.workLedger.funnel.qualified || 0} qualified, {entry.workLedger.funnel.eligibilityChecked || 0} eligibility-checked, {entry.workLedger.funnel.monitoringBatches || 0} monitoring checks, {entry.workLedger.funnel.prepared} prepared, {evidenceTruth.byOrder[entry.id]?.preparedCount || 0} prepared not sent, {entry.workLedger.funnel.approved} ready, {evidenceTruth.byOrder[entry.id]?.submittedCount || 0} submitted (same count as Evidence), {entry.workLedger.funnel.replied} replied.</p>}
          {entry.inboxEvents?.length > 0 && <div className="cmd-inbox"><h4>Replies routed to this pursuit</h4><ul>{entry.inboxEvents.map((e: any) => <li key={e.id}><b>{e.subject}</b><span>{e.classification} from {e.sender || e.channel}</span></li>)}</ul></div>}
          {entry.profileFacts?.filter((f: any) => f.status === 'proposed').length > 0 && <div className="cmd-profile-facts"><h4>Confirm facts from your documents</h4><p>Nothing here is used until you confirm it.</p><ul>{entry.profileFacts.filter((f: any) => f.status === 'proposed').map((f: any) => <li key={f.id}><b>{f.factKey}:</b> {f.factValue} <span>({f.source})</span> <button type="button" onClick={() => decideProfileFact(f.id, 'confirm')}>Confirm</button> <button type="button" onClick={() => decideProfileFact(f.id, 'reject')}>Reject</button></li>)}</ul></div>}
          {(entry.currentBatch?.itemsHash || entry.preparedBatch?.itemsHash) && <p className="cmd-meta">Batch hash: <code>{entry.currentBatch?.itemsHash || entry.preparedBatch?.itemsHash}</code></p>}
          <label className="cmd-reject-reason">If rejecting, what must change?<textarea value={rejectReasons[entry.id] || ''} onChange={(event) => setRejectReasons((current) => ({ ...current, [entry.id]: event.target.value }))} rows={3} placeholder="Exact change needed" /></label>
          <dl className="cmd-authority">
            <div><dt>Approving authorises</dt><dd>This restricted batch only, exactly as prepared.</dd></div>
            <div><dt>Public work</dt><dd>Continues under standing authorization.</dd></div>
            <div><dt>Rejecting</dt><dd>Uses 1 revision round. {entry.revisionPolicy?.remaining ?? 3} of 3 remain before this decision.</dd></div>
          </dl>
          <div className="cmd-revision-policy" aria-label="Revision rounds remaining"><span>Revision rounds</span><div>{[1,2,3].map((round) => <i key={round} className={round <= (entry.revisionPolicy?.remaining ?? 3) ? 'available' : 'used'} />)}</div><b>{entry.revisionPolicy?.remaining ?? 3} of 3 remaining</b><small>After the third rejection, work pauses until you reset the scope.</small></div>
          <div className="cmd-decision-actions">
            {!decisionReady(entry) && <p role="alert">Exact batch items and batch hash are required before you can approve or reject. The agent must prepare a structured batch first.</p>}
            <m.button type="button" className="cmd-approve t-press" disabled={Boolean(deciding) || !decisionReady(entry)} onClick={() => decide(entry, 'approve')} whileTap={{ scale: 0.98 }}><Check aria-hidden="true" />{'Approve restricted step'}{deciding === entry.id + 'approve' && <BusySkeleton />}</m.button>
            <m.button type="button" className="cmd-reject t-press" disabled={Boolean(deciding) || !decisionReady(entry)} onClick={() => decide(entry, 'reject')} whileTap={{ scale: 0.98 }}><RotateCcw aria-hidden="true" />{'Reject and revise'}{deciding === entry.id + 'reject' && <BusySkeleton />}</m.button>
          </div>
        </section> : genuineNeedsInfo(entry).genuine ? <section className="cmd-decision dark t-panel-slide" role="alert" aria-label="Information needed">
          <p className="cmd-decision-label">Needed from you · {entry.offerName}</p>
          <h3>{entry.revisionPolicy?.exhausted ? 'Scope reset needed' : 'Answer these fields'}</h3>
          <p className="cmd-meta">{[entry.scopeName, `Started ${fmtDate(entry.createdAt)}`, String(entry.id).slice(-6)].filter(Boolean).join(' · ')}</p>
          <p>{entry.revisionPolicy?.exhausted ? 'Reset scope to resume.' : 'Short answers are fine. Public work continues while this item waits.'}</p>
          {!entry.revisionPolicy?.exhausted && <NeedsInfoForm entry={entry} busy={Boolean(deciding)} onSend={(message) => sendNeedsInfo(entry, message)} onUpload={['Successful', 'Free'].includes(entry.paymentStatus) ? (file, progress) => uploadInputDocument(entry, file, progress) : undefined} />}{entry.revisionPolicy?.exhausted && <div className="cmd-decision-actions"><button type="button" className="cmd-approve t-press" disabled={Boolean(deciding)} onClick={() => void resetScope(entry.id)}>{'Reset scope and resume'}{deciding === entry.id + 'reset' && <BusySkeleton />}</button></div>}
        </section> : <section className="cmd-decision dark t-panel-slide" aria-label="Next AI agent action">
          <p className="cmd-decision-label">Next AI agent action</p>
          <h3>{isEvidenceReady(entry) ? 'Review the evidence record' : entry.operatorActivity?.doing || 'Working your window'}</h3>
          <p>{entry.operatorActivity?.updatedAt ? `Last record update ${fmtDate(entry.operatorActivity.updatedAt)}. ` : ''}Email only notifies you when a decision is needed or evidence lands.</p>
        </section>)}
        {page === 'pursuit' && <div className="cmd-pursuit-detail">{!isPaidOrder(entry) && <section className="cmd-pursuit-card cmd-payment-next"><small>Next step</small><h3>Finish payment</h3><p>Payment must be verified before work starts. No work is promised before payment is verified.</p>{finishPaymentButton(entry)}</section>}{lastSavedPursuitId === entry.id && briefComplete(entry) && <section className="cmd-stay-success" role="status"><p>Brief complete</p><h3>{entry.offerName} is staying selected.</h3><span>{['Successful', 'Free'].includes(entry.paymentStatus) ? 'The AI agent is working or queued. Public no-login work proceeds under standing authorization.' : 'Payment must be verified before work starts.'}</span>{nextIncomplete && <button type="button" onClick={() => jumpToBriefField(nextIncomplete, missingFields(nextIncomplete)[0] || '')}>Next, open {nextIncomplete.offerName} and answer {fieldLabel(missingFields(nextIncomplete)[0] || 'brief')}</button>}</section>}          {!briefComplete(entry) ? <section className="cmd-pursuit-card cmd-input-pack-card cmd-pursuit-action"><small>Next step</small><h3>Answer {fieldLabel(missingFields(entry)[0] || 'brief')}.</h3>{missingBrief(entry)}<p>Documents optional. Never enter passwords or keys.</p><GuidedInputPack focusKey={briefFocus.orderId === entry.id ? briefFocus.field : missingFields(entry)[0]} focusNonce={briefFocus.orderId === entry.id ? briefFocus.nonce : 0} slug={entry.slug} values={briefValues(entry)} onChange={(values) => setPackDrafts((current) => ({ ...current, [entry.id]: values }))} onComplete={() => void completeInputPack(entry)} completeLabel={['Successful', 'Free'].includes(entry.paymentStatus) ? 'Save brief and start work' : 'Save brief'} supplied={account ? `${account.name || 'Your account'} · ${account.email}` : undefined} applicationEmail={entry.inputPack?.application_email || account?.email || entry.email} busy={packAction === entry.id} onUpload={['Successful', 'Free'].includes(entry.paymentStatus) ? (file, progress) => uploadInputDocument(entry, file, progress) : undefined} uploadUnavailableReason="This selected pursuit is not paid yet. Upload opens here after payment is verified. Finish payment from Overview, or switch above to a paid pursuit to upload now." />{packError && <p role="alert" className="buyer-error">{packError}</p>}</section>
          : isCurrentApproval(entry) || genuineNeedsInfo(entry).genuine ? <section className="cmd-pursuit-card cmd-pursuit-action"><small>Next step</small><h3>{isCurrentApproval(entry) ? (entry.preparedBatch?.title || 'Review batch') : 'Fields needed from you'}</h3>{genuineNeedsInfo(entry).genuine && !isCurrentApproval(entry) && !entry.revisionPolicy?.exhausted ? <><p>{genuineNeedsInfo(entry).fields.length} short fields: {genuineNeedsInfo(entry).fields.map((f: any) => f.label).join(', ')}.</p></> : <p>{isCurrentApproval(entry) ? 'Only this restricted step waits.' : 'Reset scope to resume.'}</p>}<a className="cmd-approve" href="#/dashboard/approvals">{genuineNeedsInfo(entry).genuine ? 'Answer in Decisions' : 'Open Decisions'}</a></section>
          : isEvidenceReady(entry) ? <section className="cmd-pursuit-card cmd-pursuit-action"><small>Next step</small><h3>Evidence ready</h3><p>Proof is in Evidence.</p><a className="cmd-approve" href="#/dashboard/evidence">Open Evidence</a></section> : null}
          {briefComplete(entry) && (() => { const own = evidenceTruth.byOrder[entry.id]; return <section className="cmd-pursuit-card cmd-volume-card" aria-label="Submitted volume"><header><small>Submitted volume</small><a href="#/dashboard/evidence">Open Evidence</a></header><dl><div className="is-submitted"><dd>{own?.submittedCount || 0}</dd><dt>Submitted</dt></div><div><dd>{own?.completedCount || 0}</dd><dt>Completed</dt></div><div><dd>{own?.preparedCount || 0}</dd><dt>Prepared, not sent yet</dt></div></dl></section> })()}
          <ScholarshipBundleCard entry={entry} />
          {briefComplete(entry) && <details className="cmd-pursuit-card cmd-input-pack-card cmd-brief-details"><summary><span>Brief</span><b>Review or update</b></summary><p>{['Successful', 'Free'].includes(entry.paymentStatus) ? 'Add documents anytime.' : 'Pay to start.'}</p><GuidedInputPack slug={entry.slug} values={briefValues(entry)} onChange={(values) => setPackDrafts((current) => ({ ...current, [entry.id]: values }))} onComplete={() => void completeInputPack(entry)} completeLabel="Save updated brief" initialReview supplied={account ? `${account.name || 'Your account'} · ${account.email}` : undefined} applicationEmail={entry.inputPack?.application_email || account?.email || entry.email} busy={packAction === entry.id} onUpload={['Successful', 'Free'].includes(entry.paymentStatus) ? (file, progress) => uploadInputDocument(entry, file, progress) : undefined} uploadUnavailableReason="This selected pursuit is not paid yet. Upload opens here after payment is verified. Finish payment from Overview, or switch above to a paid pursuit to upload now." />{packError && <p role="alert" className="buyer-error">{packError}</p>}</details>}
        </div>}
        {page === 'evidence' && <section className="cmd-ledger cmd-ledger--evidence" aria-label="Evidence records">
          <header><span className="cmd-evidence-count">{entry.proof?.length || 0}</span><div><h3>{entry.offerName}</h3><p>Evidence and files · {fmtDate(entry.createdAt)}</p></div>
            {entry.proof?.length ? <button type="button" className="cmd-download-all" onClick={() => downloadText(`dropimus-evidence-${entry.id}.txt`, proofPackLines(entry))}><Download aria-hidden="true" />Download evidence record</button> : null}
          </header>
          {entry.proof?.length ? <div className="cmd-evidence-grid">{entry.proof.map((proof: any, i: number) => { const meta = evidenceMeta(proof); return <article className="cmd-evidence-doc t-row-flash" key={`${entry.id}-${i}-${proof.title}-${proof.uploadedAt}`}>
            {meta.isImage && <img className="cmd-doc-thumb" src={meta.thumbnailUrl} alt={`Evidence thumbnail: ${proof.title}`} loading="lazy" />}
            <div className="cmd-doc-body"><p className="cmd-doc-state-text">{proof.hasStoredFile ? 'Stored file verified' : proof.link ? 'Source link, metadata unverified' : 'Dashboard record'}</p><h4>{proof.title}</h4>{proof.detail && <p>{proof.detail}</p>}
            {meta.fileName && <p className="cmd-doc-file">{meta.fileName}</p>}
            <dl className="cmd-doc-meta">
              <div><dt>Type</dt><dd>{meta.type}{meta.mimeType ? ` · ${meta.mimeType}` : ''}</dd></div>
              {meta.size && <div><dt>Size</dt><dd>{meta.size}</dd></div>}
              <div><dt>Source receipt</dt><dd>{meta.source}</dd></div>
              {meta.capturedAt && <div><dt>Captured</dt><dd>{fmtDate(meta.capturedAt)}</dd></div>}
              <div><dt>Uploaded</dt><dd>{fmtDate(proof.uploadedAt) || 'Not recorded'}</dd></div>
              {meta.sha256 && <div><dt>SHA-256</dt><dd className="cmd-mono">{meta.sha256}</dd></div>}
            </dl>
            <span className="cmd-file-actions">{proof.hasStoredFile && <button type="button" onClick={() => void downloadStored(proof.id)}>Download stored file</button>}{proof.link && <a href={proof.link} target="_blank" rel="noreferrer">Open source</a>}<button type="button" onClick={() => downloadText(`dropimus-evidence-${entry.id}-${i + 1}.txt`, [`${proof.title}`, `Type: ${meta.type}${meta.mimeType ? ` (${meta.mimeType})` : ''}`, ...(meta.fileName ? [`File: ${meta.fileName}${meta.size ? ` · ${meta.size}` : ''}`] : []), `Source receipt: ${meta.source}`, ...(meta.capturedAt ? [`Source captured: ${meta.capturedAt}`] : []), ...(meta.sha256 ? [`SHA-256: ${meta.sha256}`] : []), `Uploaded: ${proof.uploadedAt}`, '', proof.detail || '', proof.link || ''])}>Download record</button></span></div>
          </article> })}</div> : <p className="cmd-empty">No proof yet.</p>}
        </section>}
        {page === 'activity' && <section className="cmd-ledger cmd-ledger--activity" aria-label="Activity record">
          <header><span>03</span><h3>Activity record</h3><b>{actionTimeline(entry).length}</b></header>
          {actionTimeline(entry).length ? <ol className="cmd-timeline">{actionTimeline(entry).map((e, i) => <li key={`${e.at}-${i}`}><span className="cmd-time">{fmtDate(e.at)}</span><div><b>{e.label}</b>{e.detail && <p>{e.detail}</p>}</div><em>{String(i + 1).padStart(2, '0')}</em></li>)}</ol> : <p className="cmd-empty">No activity recorded yet.</p>}
        </section>}
      </div>
    </section> })}{approvalsHistory}</> : page !== 'account' ? <div className="cmd-empty-state">
      <p className="cmd-kicker">No pursuit running</p>
      <h2>{page === 'overview' ? 'Pick an execution. An AI agent starts.' : `No ${page} yet.`}</h2>
      <p>Choose an execution to start.</p>
      {page !== 'overview' && <a className="cmd-approve" href="#/dashboard/marketplace">Buy an execution</a>}
      <div className="cmd-empty-records"><span>Decisions</span><span>Evidence</span><span>Activity</span></div>
    </div> : null}
    {page === 'account' && <section className="cmd-account" aria-label="Account and help">
      <div><p className="cmd-dossier-label">Account</p><h2>{account.email}</h2><p>Records stay in this dashboard.</p></div>
      <div className="cmd-account-top-actions">
        <a href="https://dropimus.com/contact" target="_blank" rel="noopener noreferrer">Get help</a>
      </div>
      {orders.length ? <div className="cmd-account-payments">{orders.map((entry) => <div key={entry.id}><p className="cmd-account-payment-title">{entry.offerName}{entry.scopeName ? ` · ${entry.scopeName}` : ''}</p>
        <section className="cmd-paywindow cmd-account-payment" aria-label="Payment and operating window">
          <header><span><CmdIcon name="receipt" />Payment details</span><StatusPill tone={['Successful', 'Free'].includes(entry.payment?.status || entry.paymentStatus) ? 'dark' : 'action'} size="compact">{humanStatus(entry.payment?.status || entry.paymentStatus)}</StatusPill></header>
          <div className="cmd-pay-amount"><small>Amount</small><strong>{moneyLabel(entry)}</strong>{entry.payment?.promoCode && <em>Promo {entry.payment.promoCode}</em>}</div>
          <dl>
            {entry.payment?.paidAt && <div><dt>Paid</dt><dd>{fmtDate(entry.payment.paidAt)}</dd></div>}
            {entry.window?.startsAt && <div><dt>Starts</dt><dd>{fmtDate(entry.window.startsAt)}</dd></div>}
            {entry.window?.endsAt && <div><dt>Ends</dt><dd>{fmtDate(entry.window.endsAt)}</dd></div>}
            <div><dt>Scope</dt><dd>{entry.scopeName || 'Legacy operating window'}</dd></div>{isFlagship(entry.slug) ? <div><dt>Work shown</dt><dd>Actual counts and proof</dd></div> : <div><dt>Caps, ceilings only</dt><dd>{capLine(entry.caps)}</dd></div>}<div><dt>Window</dt><dd>{windowLabel(entry)}</dd></div>
          </dl>
          {finishPaymentButton(entry)}
          {entry.window?.day ? <div className="cmd-window" aria-label={`Day ${entry.window.day} of ${entry.window.days || 7} in this operating window`}>
            <div className="cmd-window-segs">{Array.from({ length: entry.window.days || 7 }, (_, index) => index + 1).map((d) => <i key={d} className={d < entry.window.day ? 'done' : d === entry.window.day ? 'today' : ''}><span>{d}</span></i>)}</div>
            <p>Elapsed time only. Day <b>{entry.window.day}</b> of {entry.window.days || 7}{entry.window?.endsAt ? ` · ends ${fmtDate(entry.window.endsAt)}` : ''}</p>
          </div> : <p className="cmd-pay-note">The execution clock starts after payment, complete intake, required documents, authorisation and accepted brief.</p>}
        </section>
        {entry.renewal?.eligible ? <section className="cmd-renewal" aria-label="Renew monitoring or managed scope">
          <div><p>Next scope</p><h3>Renew manually</h3><span>Manual only. No rollover. Clock after payment and complete brief.</span></div>
          <div className="cmd-renewal-options">{(entry.renewal.options || []).filter((option: any) => option.scopeId !== 'scholarship-sprint-3d').map((option: any) => { const key = `${entry.id}:${option.scopeId}`; return renewalConfirm === key
            ? <span key={option.scopeId} className="cmd-renewal-confirm"><b>{option.scopeName} · {option.display}</b><small>Clock after payment and complete brief. No rollover.</small><button type="button" className="cmd-approve t-press" disabled={Boolean(renewing)} onClick={() => void renew(entry.id, option.days, option.scopeId)}>{'Confirm and pay'}{renewing === key && <BusySkeleton />}</button><button type="button" className="button button-quiet" onClick={() => setRenewalConfirm('')}>Cancel</button></span>
            : <button key={option.scopeId} type="button" className="cmd-approve t-press" disabled={Boolean(renewing)} onClick={() => setRenewalConfirm(key)}>{`${option.scopeName} · ${option.display}`}</button> })}</div>
        </section> : ['Successful', 'Free'].includes(entry.paymentStatus) && <section className="cmd-renewal" aria-label="Next scope or upsell"><div><p>Next scope</p><h3>Preparation or repeat discovery</h3><span>Discovery and preparation are separate purchases, not renewals.</span></div><a className="cmd-approve" href={`#/dashboard/marketplace/execution/${entry.slug}`}>View scopes and upsells</a></section>}
      </div>)}</div> : null}
      {renewError && <p role="alert" className="buyer-error">{renewError}</p>}
      <section className="cmd-help" aria-label="Account security">
        <h3>Account security</h3>
        <form onSubmit={changePassword}>
          <PasswordInput label="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
          <PasswordInput label="New password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" required />
          <p className="auth-hint">At least 10 characters.</p>
          <button type="submit" className="cmd-approve" disabled={Boolean(accountAction) || newPassword.length < 10}>{'Change password'}{accountAction === 'password' && <BusySkeleton />}</button>
        </form>
        <button type="button" className="button button-quiet" disabled={Boolean(accountAction)} onClick={() => void revokeOtherSessions()}>{'Sign out other sessions'}{accountAction === 'sessions-other' && <BusySkeleton />}</button><button type="button" className="button button-quiet" disabled={Boolean(accountAction)} onClick={() => void revokeSessions()}>{'Sign out all sessions'}{accountAction === 'sessions' && <BusySkeleton />}</button>
        {accountMessage && <p role="status">{accountMessage}</p>}
      </section>
      <section className="cmd-help" aria-label="Privacy and documents">
        <h3>Privacy and documents</h3>
        <p>Documents are per-order. Another order document is used only if you explicitly link it. Public no-login, account-based and restricted identity items are labelled on every approval batch. Agents submit public no-login work for you by default. Account-based work is prepared for you to sign in and submit yourself, and counts as submitted only once recorded. Never share a password or code.</p>
        <p>Input documents are kept up to 90 days after completion, evidence up to 365 days, audit and consent records up to 730 days. Payment and legal records may be kept longer.</p>
        <div className="cmd-account-top-actions">
          <button type="button" className="button button-quiet" onClick={async () => { const r = await fetch(api('/api/executions/account/retention-request'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ requestType: 'export' }) }); const d = await r.json().catch(() => ({})); setAccountMessage(d.note || d.error || 'Export request recorded.') }}>Request data export</button>
          <button type="button" className="button button-quiet" onClick={async () => { const r = await fetch(api('/api/executions/account/retention-request'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ requestType: 'deletion' }) }); const d = await r.json().catch(() => ({})); setAccountMessage(d.note || d.error || 'Deletion request recorded.') }}>Request deletion</button>
          <button type="button" className="button button-quiet" onClick={async () => { const r = await fetch(api('/api/executions/account/consent/revoke'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ consentType: 'document_access' }) }); const d = await r.json().catch(() => ({})); setAccountMessage(d.note || d.error || 'Document access revoked.') }}>Revoke document access</button>
        </div>
      </section>
      <div className="cmd-help">
        <h3>Help</h3>
        <p>Decisions and proof stay here. Create a support case in Dropimus so it stays tied to your account. Dropimus does not publish a response-time SLA yet. Email remains a fallback for people who cannot sign in.</p>
        <form className="inline-form" onSubmit={createSupportCase} aria-label="Create support case">
          <CustomSelect label="Category" value={supportCategory} onChange={setSupportCategory} options={[{value:'general',label:'General'},{value:'payment',label:'Payment'},{value:'csv',label:'CSV'},{value:'execution',label:'Execution'},{value:'account',label:'Account'},{value:'refund',label:'Refund'}]} />
          <CustomSelect label="Order, optional" value={supportOrderId} onChange={setSupportOrderId} options={[{value:'',label:'No specific order'},...orders.map((entry) => ({value:entry.id,label:`${entry.offerName} · ${entry.id}`}))]} />
          <label>What went wrong?<textarea value={supportMessage} onChange={(e) => setSupportMessage(e.target.value)} required minLength={10} maxLength={4000} placeholder="Order reference, what happened, and what you need. Never send passwords, codes, seed phrases or card details." /></label>
          <button type="submit" className="cmd-approve" disabled={Boolean(accountAction) || supportMessage.trim().length < 10}>{'Create support case'}{accountAction === 'support' && <BusySkeleton />}</button>
          {supportNote && <p role="status">{supportNote}</p>}
        </form>
        {supportCases.length > 0 && <div className="support-case-list" aria-label="Your support cases">{supportCases.map((item: any) => <SupportThread key={item.id} item={item} onReplied={(reply: any) => setSupportCases((current) => current.map((entry: any) => entry.id === item.id ? { ...entry, status: ['resolved','closed'].includes(entry.status) ? 'open' : entry.status, replies: [...(entry.replies || []), reply] } : entry))} />)}</div>}
        <div className="cmd-account-top-actions"><a href="https://dropimus.com/contact" target="_blank" rel="noopener noreferrer">Contact</a><a href="https://dropimus.com/refunds" target="_blank" rel="noopener noreferrer">Refunds</a><a href="https://dropimus.com/terms" target="_blank" rel="noopener noreferrer">Terms</a><a href="https://dropimus.com/privacy" target="_blank" rel="noopener noreferrer">Privacy</a><a href="https://dropimus.com/data-methodology" target="_blank" rel="noopener noreferrer">Data methodology</a></div>
      </div>
      <div className="cmd-account-actions cmd-account-logout">
        <m.button type="button" onClick={logout} whileTap={{ scale: 0.98 }}><LogOut aria-hidden="true" />Log out</m.button>
      </div>
    </section>}
    {packNotice && <div className={`dropimus-toast ${packNotice.type}`} role={packNotice.type === 'error' ? 'alert' : 'status'} aria-live="polite" onMouseEnter={() => setToastPaused(true)} onMouseLeave={() => setToastPaused(false)} onFocus={() => setToastPaused(true)} onBlur={() => setToastPaused(false)}><span className="dropimus-toast-mark" aria-hidden="true">{packNotice.type === 'success' ? <Check /> : <CircleHelp />}</span><div><strong>{packNotice.title}</strong><p>{packNotice.detail}</p>{packNotice.nextHref && <a href={packNotice.nextHref} onClick={() => setPackNotice(null)}>{packNotice.nextLabel}</a>}{packNotice.payOrderId && <button type="button" disabled={Boolean(payAction)} onClick={() => { const target = orders.find((order) => order.id === packNotice.payOrderId); if (target) void payForOrder(target) }}>{payAction ? 'Opening checkout...' : 'Finish payment'}</button>}</div><button type="button" className="dropimus-toast-close" aria-label="Dismiss notification" onClick={() => setPackNotice(null)}><Plus aria-hidden="true" /></button></div>}
  </m.main>
}

function OperatorPage() {
  const [key, setKey] = useState(''); const [entries, setEntries] = useState<any[]>([]); const [message, setMessage] = useState('')
  const load = async (event: FormEvent) => { event.preventDefault(); setMessage('__skeleton__'); try { const response = await fetch(api('/api/executions/operator/queue'), { headers: { Authorization: `Bearer ${key}` } }); const data = await response.json(); if (!response.ok || !data.ok) throw new Error(data.error || 'Could not load the queue.'); setEntries(data.entries); setMessage('') } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not load the queue.') } }
  const update = async (id: string, payload: Record<string, unknown>) => { const response = await fetch(api('/api/executions/operator/update'), { method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ id, ...payload }) }); const data = await response.json(); setMessage(response.ok && data.ok ? `Saved. Status: ${data.entry.statusLabel}` : data.error || 'Update failed.') }
  return <main className="execution-page"><div className="execution-page-inner"><div className="execution-detail-head"><h1>AI agent<br /><em>queue.</em></h1><p>Human fallback for the same approval-gated workflow used by MCP.</p></div><form className="operator-login" onSubmit={load}><PasswordInput label="AI agent credential" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" placeholder="drp_agent_…" /><button className="button button-dark">Load queue</button>{message === '__skeleton__' ? <QueueSkeleton /> : message && <p role="alert">{message}</p>}</form><div className="operator-list">{entries.map((entry) => <article className="operator-entry" key={entry.id}><div><h3>{entry.offerName} · {entry.business}</h3><p>{entry.name} · {entry.email}</p><details><summary>Buyer details</summary><p>{entry.details}</p></details></div><div className="operator-actions"><button className="button button-dark" onClick={() => update(entry.id, { status: 'agent_working', note: 'The AI agent is working your list now.' })}>Mark working</button><span>Prepare exact batches through MCP with structured items.</span></div></article>)}</div></div></main>
}
