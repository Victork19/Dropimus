import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { PasswordInput } from './password-input'
import { BusySkeleton, DashboardSkeleton, PaymentSkeleton, QueueSkeleton, Sk } from './skeleton'
import { GridBackground } from './library-components'
import { GrainientBackground } from './grainient-background'
import { approvalCounts, approvalRecords, entryMatchesApprovalSearch, filterApprovalRecords, isCurrentApproval, type ApprovalFilter } from './approval-records.js'
import { LazyMotion, MotionConfig, m } from 'motion/react'
const loadMotionFeatures = () => import('./motion-features').then((mod) => mod.domAnimation)
import { Activity, Check, CircleCheck, CircleHelp, CircleUserRound, Clock3, Download, FileText, Layers3, LayoutGrid, LogOut, Plus, ReceiptText, RotateCcw, ShieldCheck, Target } from 'lucide-react'

const PlasmaOrb = lazy(() => import('./vendor/horizonx/plasma-orb'))
import { Mark } from './logo'
import { StatusPill } from './status-pill'
import { EXECUTION_NAMES, executionName } from './names'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'


type OfferScope = { id: string; name: string; kind: string; pilot?: boolean; upsell?: boolean; purchasable: boolean; quoteOnly?: boolean; renewable?: boolean; days: number; ngn: number; usd: number; display?: string; priceLabel?: string; priceType?: string; caps: Record<string, number>; deliverable?: string; accessMode?: string; accessModeDetail?: string }
type OfferWindow = OfferScope
type Offer = {
  slug: string; rank: number; name: string; execution: string; outcome?: string; canonicalUrl?: string; shareUrl?: string; active?: boolean; availability?: { available?: boolean; purchasable: boolean; waitlist?: boolean; reason?: string; label: string }; buyer: string; pain: string; scope: string
  pilotDisplay: string; depositDisplay: string; subDisplay: string; subNote: string
  category?: string; positioning?: string; scopes?: OfferScope[]; defaultScopeId?: string; accessModes?: { id: string; label: string; detail: string }[]; lowSupplyPolicy?: string; clockPolicy?: string
  windows?: OfferWindow[]; capText?: string; inputPack?: string[]; capacity?: { activeWindows: number; clientPipeline: number; scholarshipGrant: number }
  included: string[]; notIncluded: string[]; proof: string[]; youSupply: string; alternative?: string; bundle: boolean
}

/* Victor 29 Dec 2026: exactly five marketed executions. Slugs and API paths stay stable. Prices API-only. */
const OFFERS: Offer[] = [
  {"slug":"job-application-operator","rank":1,"name":"Job Search & Applications","execution":"Find relevant roles and prepare targeted applications. Job Search Shortlist researches up to 30 roles, screens 10 and recommends 5. Application Preparation is a separate upsell for up to 3 selected applications.","buyer":"People pursuing matched roles without daily application fatigue","pain":"Everyone applying manually stops. Forms eat hours, deadlines pass, momentum dies.","scope":"Job Search Shortlist: up to 30 researched, 10 screened and 5 recommended. Application Preparation is a separate upsell for up to 3 selected applications.","pilotDisplay":"₦5,000","depositDisplay":"₦5,000","subDisplay":"₦12,500","subNote":"scope-led execution, clock after complete accepted brief","included":["Up to 30 roles researched and 10 screened","5 recommended with fit notes and links","Application Preparation upsell for up to 3","Prepared and submitted kept distinct"],"notIncluded":["Inventing experience or credentials","Applying outside your agreed target","Guaranteeing interviews or offers"],"proof":["Roles researched and screened","Recommended roles with fit notes","Applications prepared","Submission evidence received"],"youSupply":"Target role, location, experience, CV or profile if ready, exclusions and existing accounts. Never password or OTP.","bundle":false,"alternative":"Discovery, preparation, managed execution and monitoring are separate scopes. Caps are ceilings, not quotas.","windows":[{"id":"job-search-shortlist","name":"Job Search Shortlist","kind":"discovery","pilot":true,"purchasable":true,"days":7,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{"researched":30,"screened":10,"recommended":5},"deliverable":"Up to 30 roles researched, 10 screened and 5 recommended with fit notes and application links.","accessMode":"customer_account","display":"₦5,000","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"job-application-preparation","name":"Application Preparation","kind":"preparation","upsell":true,"purchasable":true,"days":7,"ngn":12500,"usd":10,"priceLabel":"₦12,500","caps":{"prepared":3},"deliverable":"Up to 3 selected applications with tailored CV content, cover letters and draft answers. Prepared is not submitted.","accessMode":"customer_account","display":"₦12,500","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."}],"capText":"Job Search Shortlist: up to 30 researched, 10 screened and 5 recommended. Application Preparation is a separate upsell for up to 3 selected applications.","inputPack":["target_role","target_location","experience_context"],"capacity":{"activeWindows":5,"clientPipeline":2,"scholarshipGrant":2},"category":"Career applications","positioning":"Find relevant roles and prepare targeted applications.","scopes":[{"id":"job-search-shortlist","name":"Job Search Shortlist","kind":"discovery","pilot":true,"purchasable":true,"days":7,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{"researched":30,"screened":10,"recommended":5},"deliverable":"Up to 30 roles researched, 10 screened and 5 recommended with fit notes and application links.","accessMode":"customer_account","display":"₦5,000","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"job-application-preparation","name":"Application Preparation","kind":"preparation","upsell":true,"purchasable":true,"days":7,"ngn":12500,"usd":10,"priceLabel":"₦12,500","caps":{"prepared":3},"deliverable":"Up to 3 selected applications with tailored CV content, cover letters and draft answers. Prepared is not submitted.","accessMode":"customer_account","display":"₦12,500","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."}],"defaultScopeId":"job-search-shortlist","accessModes":[{"id":"public_form","label":"Public form","detail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"customer_account","label":"Customer account required","detail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"organisation_authorised","label":"Organisation authorised representative","detail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."}],"lowSupplyPolicy":"Caps are maximum ceilings, not guaranteed quantities. If eligible supply is below the cap, Dropimus reports what was found and why other options did not qualify. If more time is likely to help, an extended search is offered at no extra charge. If the contracted work cannot reasonably be delivered, an appropriate partial refund or another clearly agreed remedy is offered.","clockPolicy":"The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy."},
  {"slug":"scholarship-operator","rank":2,"name":"Scholarship Pursuit","execution":"Discover relevant scholarships and prepare applications. Scholarship Discovery researches up to 15, screens 5 and prioritises 3. Preparation is separate.","buyer":"Students and applicants pursuing personal education funding","pain":"Scholarships reward whoever finishes every application before every deadline. Most people stop.","scope":"Scholarship Discovery: up to 15 researched, 5 screened and 3 prioritised. Preparation is separate: one application from ₦15,000, two or three from ₦25,000.","pilotDisplay":"₦5,000","depositDisplay":"₦5,000","subDisplay":"From ₦25,000","subNote":"scope-led execution, clock after complete accepted brief","included":["Up to 15 researched and 5 screened","3 prioritised with deadlines and links","One application from ₦15,000","Two or three from ₦25,000"],"notIncluded":["Project or business funding, which belongs to Funding & Grant Pursuit","Ghostwriting your personal story or fabricating transcripts","Applying where you are not eligible","Guaranteeing an award"],"proof":["Scholarships researched and screened","Prioritised deadlines","Applications prepared","Submission evidence received"],"youSupply":"Study level, field, countries, qualification, documents if ready and existing accounts. Never password or OTP.","bundle":false,"alternative":"Discovery, preparation, managed execution and monitoring are separate scopes. Caps are ceilings, not quotas.","windows":[{"id":"scholarship-discovery","name":"Scholarship Discovery","kind":"discovery","pilot":true,"purchasable":true,"days":7,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{"researched":15,"screened":5,"prioritised":3},"deliverable":"Up to 15 opportunities researched, 5 eligibility-screened and 3 prioritised with deadlines, requirements and links.","accessMode":"customer_account","display":"₦5,000","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"scholarship-application-preparation","name":"Scholarship Application Preparation","kind":"preparation","upsell":true,"purchasable":true,"days":7,"ngn":15000,"usd":12,"priceLabel":"From ₦15,000","priceType":"from","caps":{"prepared":1},"deliverable":"One application prepared with requirements checklist, document review and tailored responses in your voice.","accessMode":"customer_account","display":"From ₦15,000","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"scholarship-multiple-applications","name":"Multiple Applications","kind":"preparation","upsell":true,"purchasable":true,"days":14,"ngn":25000,"usd":20,"priceLabel":"From ₦25,000","priceType":"from","caps":{"prepared":3},"deliverable":"Two or three applications prepared, subject to essay and document complexity confirmed before work starts.","accessMode":"customer_account","display":"From ₦25,000","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."}],"capText":"Scholarship Discovery: up to 15 researched, 5 screened and 3 prioritised. Preparation is separate: one application from ₦15,000, two or three from ₦25,000.","inputPack":["study_level","intended_field","destination_countries","current_qualification"],"capacity":{"activeWindows":5,"clientPipeline":2,"scholarshipGrant":2},"category":"Personal education funding","positioning":"Discover relevant scholarships and prepare applications.","scopes":[{"id":"scholarship-discovery","name":"Scholarship Discovery","kind":"discovery","pilot":true,"purchasable":true,"days":7,"ngn":5000,"usd":4,"priceLabel":"₦5,000","caps":{"researched":15,"screened":5,"prioritised":3},"deliverable":"Up to 15 opportunities researched, 5 eligibility-screened and 3 prioritised with deadlines, requirements and links.","accessMode":"customer_account","display":"₦5,000","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"scholarship-application-preparation","name":"Scholarship Application Preparation","kind":"preparation","upsell":true,"purchasable":true,"days":7,"ngn":15000,"usd":12,"priceLabel":"From ₦15,000","priceType":"from","caps":{"prepared":1},"deliverable":"One application prepared with requirements checklist, document review and tailored responses in your voice.","accessMode":"customer_account","display":"From ₦15,000","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"scholarship-multiple-applications","name":"Multiple Applications","kind":"preparation","upsell":true,"purchasable":true,"days":14,"ngn":25000,"usd":20,"priceLabel":"From ₦25,000","priceType":"from","caps":{"prepared":3},"deliverable":"Two or three applications prepared, subject to essay and document complexity confirmed before work starts.","accessMode":"customer_account","display":"From ₦25,000","accessModeDetail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."}],"defaultScopeId":"scholarship-discovery","accessModes":[{"id":"public_form","label":"Public form","detail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"customer_account","label":"Customer account required","detail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"organisation_authorised","label":"Organisation authorised representative","detail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."}],"lowSupplyPolicy":"Caps are maximum ceilings, not guaranteed quantities. If eligible supply is below the cap, Dropimus reports what was found and why other options did not qualify. If more time is likely to help, an extended search is offered at no extra charge. If the contracted work cannot reasonably be delivered, an appropriate partial refund or another clearly agreed remedy is offered.","clockPolicy":"The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy."},
  {"slug":"grant-hunter-operator","rank":3,"name":"Funding & Grant Pursuit","execution":"Find funding opportunities and prepare funding applications. Grant Discovery researches up to 10 and screens 3. Preparation is quoted by complexity.","buyer":"Founders, projects, businesses and nonprofits pursuing grant funding","pain":"Grant money exists. Finding fit, proving eligibility and finishing before deadlines is the whole job.","scope":"Grant Discovery: up to 10 researched and 3 screened for ₦15,000. Grant preparation is quoted by complexity: ₦30,000 to ₦50,000 for one straightforward application, custom for complex proposals.","pilotDisplay":"₦15,000","depositDisplay":"₦15,000","subDisplay":"₦15,000","subNote":"scope-led execution, clock after complete accepted brief","included":["Up to 10 researched and 3 screened","Deadlines and requirements","Preparation ₦30,000 to ₦50,000 by quote","Complex proposal custom quote"],"notIncluded":["Personal scholarships or study funding, which belongs to Scholarship Pursuit","Inventing impact, budgets, traction or registration","Applying where you are not eligible","Guaranteeing an award"],"proof":["Grants researched and screened","Eligibility record","Applications prepared","Submission evidence received"],"youSupply":"Applicant type, purpose, sector, country, registration, amount and authorised representative.","bundle":false,"alternative":"Discovery, preparation, managed execution and monitoring are separate scopes. Caps are ceilings, not quotas.","windows":[{"id":"grant-discovery","name":"Grant Discovery Report","kind":"discovery","purchasable":true,"days":7,"ngn":15000,"usd":12,"priceLabel":"₦15,000","caps":{"researched":10,"screened":3},"deliverable":"Up to 10 opportunities researched and 3 eligibility-screened with deadlines and funding requirements.","accessMode":"organisation_authorised","display":"₦15,000","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."}],"capText":"Grant Discovery: up to 10 researched and 3 screened for ₦15,000. Grant preparation is quoted by complexity: ₦30,000 to ₦50,000 for one straightforward application, custom for complex proposals.","inputPack":["applicant_type","funding_purpose","sector","operating_country"],"capacity":{"activeWindows":5,"clientPipeline":2,"scholarshipGrant":2},"category":"Project and business funding","positioning":"Find funding opportunities and prepare funding applications.","scopes":[{"id":"grant-discovery","name":"Grant Discovery Report","kind":"discovery","purchasable":true,"days":7,"ngn":15000,"usd":12,"priceLabel":"₦15,000","caps":{"researched":10,"screened":3},"deliverable":"Up to 10 opportunities researched and 3 eligibility-screened with deadlines and funding requirements.","accessMode":"organisation_authorised","display":"₦15,000","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."},{"id":"grant-application-preparation","name":"Grant Application Preparation","kind":"preparation","upsell":true,"purchasable":false,"quoteOnly":true,"days":14,"ngn":30000,"usd":24,"priceLabel":"₦30,000 to ₦50,000","priceType":"range","caps":{"prepared":1},"deliverable":"One straightforward application including narrative, required responses and basic budget preparation. Exact quote after complexity review.","accessMode":"organisation_authorised","display":"₦30,000 to ₦50,000","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."},{"id":"complex-grant-proposal","name":"Complex Grant Proposal","kind":"custom","purchasable":false,"quoteOnly":true,"days":30,"ngn":0,"usd":0,"priceLabel":"Custom quote","priceType":"custom","caps":{"prepared":1},"deliverable":"Detailed proposal, financial model, supporting documentation and funder-specific requirements by custom quote.","accessMode":"organisation_authorised","display":"Custom quote","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."}],"defaultScopeId":"grant-discovery","accessModes":[{"id":"public_form","label":"Public form","detail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"customer_account","label":"Customer account required","detail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"organisation_authorised","label":"Organisation authorised representative","detail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."}],"lowSupplyPolicy":"Caps are maximum ceilings, not guaranteed quantities. If eligible supply is below the cap, Dropimus reports what was found and why other options did not qualify. If more time is likely to help, an extended search is offered at no extra charge. If the contracted work cannot reasonably be delivered, an appropriate partial refund or another clearly agreed remedy is offered.","clockPolicy":"The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy."},
  {"slug":"client-acquisition-operator","rank":4,"name":"Client Acquisition","execution":"Find potential customers and start conversations. Prospect Discovery researches 25 and qualifies up to 10. Outreach is separate.","buyer":"Businesses and freelancers who need a worked client pipeline","pain":"Prospecting stops the moment delivery gets busy, so pipeline dies in cycles.","scope":"Client Prospect Discovery: 25 researched and up to 10 qualified for ₦7,500. Outreach Preparation is ₦12,500. Managed Outreach starts at ₦20,000 for 14 days or ₦30,000 for 30 days.","pilotDisplay":"₦7,500","depositDisplay":"₦7,500","subDisplay":"From ₦30,000","subNote":"scope-led execution, clock after complete accepted brief","included":["25 researched and up to 10 qualified","Outreach Preparation ₦12,500","Managed Outreach from ₦20,000","Delivery and response tracking"],"notIncluded":["Spam blasts or bought lists","Promising clients or revenue","Discounting in your name without approval"],"proof":["Prospects qualified","Messages prepared and approved","Delivery record","Replies received"],"youSupply":"Service, ideal client, market, exclusions, authorised channel and proof. Never email passwords.","bundle":false,"alternative":"Discovery, preparation, managed execution and monitoring are separate scopes. Caps are ceilings, not quotas.","windows":[{"id":"client-prospect-discovery","name":"Client Prospect Discovery","kind":"discovery","pilot":true,"purchasable":true,"days":7,"ngn":7500,"usd":6,"priceLabel":"₦7,500","caps":{"researched":25,"qualified":10},"deliverable":"25 prospects researched and up to 10 qualified against your criteria, with fit notes and exclusions applied.","accessMode":"public_form","display":"₦7,500","accessModeDetail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"client-outreach-preparation","name":"Outreach Preparation","kind":"preparation","upsell":true,"purchasable":true,"days":7,"ngn":12500,"usd":10,"priceLabel":"₦12,500","caps":{"qualified":10,"initialOutreach":10,"followups":10},"deliverable":"10 qualified prospects, personalised initial messages and one follow-up draft per prospect. Drafts are not sends.","accessMode":"organisation_authorised","display":"₦12,500","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."},{"id":"client-managed-outreach-14","name":"Managed Outreach, 14 days","kind":"managed","upsell":true,"purchasable":true,"renewable":true,"days":14,"ngn":20000,"usd":16,"priceLabel":"From ₦20,000","priceType":"from","caps":{"initialOutreach":20,"followups":20},"deliverable":"Approved messages sent through an authorised channel over 14 days, with delivery and response tracking.","accessMode":"organisation_authorised","display":"From ₦20,000","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."},{"id":"client-managed-outreach-30","name":"Managed Outreach, 30 days","kind":"managed","upsell":true,"purchasable":true,"renewable":true,"days":30,"ngn":30000,"usd":24,"priceLabel":"From ₦30,000","priceType":"from","caps":{"initialOutreach":40,"followups":40},"deliverable":"Approved messages sent through an authorised channel over 30 days, with delivery and response tracking.","accessMode":"organisation_authorised","display":"From ₦30,000","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."}],"capText":"Client Prospect Discovery: 25 researched and up to 10 qualified for ₦7,500. Outreach Preparation is ₦12,500. Managed Outreach starts at ₦20,000 for 14 days or ₦30,000 for 30 days.","inputPack":["service_offered","ideal_client","target_market"],"capacity":{"activeWindows":5,"clientPipeline":2,"scholarshipGrant":2},"category":"Client pipeline","positioning":"Find potential customers and help businesses start conversations.","scopes":[{"id":"client-prospect-discovery","name":"Client Prospect Discovery","kind":"discovery","pilot":true,"purchasable":true,"days":7,"ngn":7500,"usd":6,"priceLabel":"₦7,500","caps":{"researched":25,"qualified":10},"deliverable":"25 prospects researched and up to 10 qualified against your criteria, with fit notes and exclusions applied.","accessMode":"public_form","display":"₦7,500","accessModeDetail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"client-outreach-preparation","name":"Outreach Preparation","kind":"preparation","upsell":true,"purchasable":true,"days":7,"ngn":12500,"usd":10,"priceLabel":"₦12,500","caps":{"qualified":10,"initialOutreach":10,"followups":10},"deliverable":"10 qualified prospects, personalised initial messages and one follow-up draft per prospect. Drafts are not sends.","accessMode":"organisation_authorised","display":"₦12,500","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."},{"id":"client-managed-outreach-14","name":"Managed Outreach, 14 days","kind":"managed","upsell":true,"purchasable":true,"renewable":true,"days":14,"ngn":20000,"usd":16,"priceLabel":"From ₦20,000","priceType":"from","caps":{"initialOutreach":20,"followups":20},"deliverable":"Approved messages sent through an authorised channel over 14 days, with delivery and response tracking.","accessMode":"organisation_authorised","display":"From ₦20,000","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."},{"id":"client-managed-outreach-30","name":"Managed Outreach, 30 days","kind":"managed","upsell":true,"purchasable":true,"renewable":true,"days":30,"ngn":30000,"usd":24,"priceLabel":"From ₦30,000","priceType":"from","caps":{"initialOutreach":40,"followups":40},"deliverable":"Approved messages sent through an authorised channel over 30 days, with delivery and response tracking.","accessMode":"organisation_authorised","display":"From ₦30,000","accessModeDetail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."}],"defaultScopeId":"client-prospect-discovery","accessModes":[{"id":"public_form","label":"Public form","detail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"customer_account","label":"Customer account required","detail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"organisation_authorised","label":"Organisation authorised representative","detail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."}],"lowSupplyPolicy":"Caps are maximum ceilings, not guaranteed quantities. If eligible supply is below the cap, Dropimus reports what was found and why other options did not qualify. If more time is likely to help, an extended search is offered at no extra charge. If the contracted work cannot reasonably be delivered, an appropriate partial refund or another clearly agreed remedy is offered.","clockPolicy":"The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy."},
  {"slug":"airdrop-hunting-operator","rank":5,"name":"Airdrop Eligibility & Monitoring","execution":"Research programmes, check eligibility and monitor one public wallet three times daily for 7, 14 or 30 days.","buyer":"Crypto users who want eligible programmes, tasks, deadlines and claims worked daily","pain":"Airdrops reward daily consistency. Most people miss eligibility windows, then stop.","scope":"One public wallet. 7 days: up to 10 programmes and 21 checks for ₦6,500. 14 days: up to 15 programmes and 42 checks for ₦10,000. 30 days: up to 20 programmes and 90 checks for ₦18,000.","pilotDisplay":"₦6,500","depositDisplay":"₦6,500","subDisplay":"₦18,000","subNote":"scope-led execution, clock after complete accepted brief","included":["One public wallet","Up to 10, 15 or 20 programmes","Three checks daily","Approval before signing or spending"],"notIncluded":["Guaranteeing any airdrop, token or reward","Treating points as money: points are worth zero until paid","Ever asking for or holding your seed phrase or private key","Signing or spending without your approval","Sybil farming or breaking programme rules"],"proof":["Programmes monitored","Eligibility checks","Deadlines and claims","Rewards received"],"youSupply":"Ecosystem, participation profile, region and public wallet if ready. Never seed or private key.","bundle":false,"alternative":"Discovery, preparation, managed execution and monitoring are separate scopes. Caps are ceilings, not quotas.","windows":[{"id":"airdrop-monitoring-7","name":"7-day monitoring","kind":"monitoring","purchasable":true,"renewable":true,"days":7,"ngn":6500,"usd":5.2,"priceLabel":"₦6,500","caps":{"publicWallets":1,"programmes":10,"monitoringBatches":21},"deliverable":"One public wallet, up to 10 programmes, three monitoring checks daily for 7 days.","accessMode":"public_form","display":"₦6,500","accessModeDetail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"airdrop-monitoring-14","name":"14-day monitoring","kind":"monitoring","purchasable":true,"renewable":true,"days":14,"ngn":10000,"usd":8,"priceLabel":"₦10,000","caps":{"publicWallets":1,"programmes":15,"monitoringBatches":42},"deliverable":"One public wallet, up to 15 programmes, three monitoring checks daily for 14 days.","accessMode":"public_form","display":"₦10,000","accessModeDetail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"airdrop-monitoring-30","name":"30-day monitoring","kind":"monitoring","purchasable":true,"renewable":true,"days":30,"ngn":18000,"usd":14.4,"priceLabel":"₦18,000","caps":{"publicWallets":1,"programmes":20,"monitoringBatches":90},"deliverable":"One public wallet, up to 20 programmes, three monitoring checks daily for 30 days.","accessMode":"public_form","display":"₦18,000","accessModeDetail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."}],"capText":"One public wallet. 7 days: up to 10 programmes and 21 checks for ₦6,500. 14 days: up to 15 programmes and 42 checks for ₦10,000. 30 days: up to 20 programmes and 90 checks for ₦18,000.","inputPack":["ecosystem_preference","participation_profile","region_country"],"capacity":{"activeWindows":5,"clientPipeline":2,"scholarshipGrant":2},"category":"Eligible programmes and rewards","positioning":"Research programmes, check eligibility and monitor public wallet activity.","scopes":[{"id":"airdrop-monitoring-7","name":"7-day monitoring","kind":"monitoring","purchasable":true,"renewable":true,"days":7,"ngn":6500,"usd":5.2,"priceLabel":"₦6,500","caps":{"publicWallets":1,"programmes":10,"monitoringBatches":21},"deliverable":"One public wallet, up to 10 programmes, three monitoring checks daily for 7 days.","accessMode":"public_form","display":"₦6,500","accessModeDetail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"airdrop-monitoring-14","name":"14-day monitoring","kind":"monitoring","purchasable":true,"renewable":true,"days":14,"ngn":10000,"usd":8,"priceLabel":"₦10,000","caps":{"publicWallets":1,"programmes":15,"monitoringBatches":42},"deliverable":"One public wallet, up to 15 programmes, three monitoring checks daily for 14 days.","accessMode":"public_form","display":"₦10,000","accessModeDetail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"airdrop-monitoring-30","name":"30-day monitoring","kind":"monitoring","purchasable":true,"renewable":true,"days":30,"ngn":18000,"usd":14.4,"priceLabel":"₦18,000","caps":{"publicWallets":1,"programmes":20,"monitoringBatches":90},"deliverable":"One public wallet, up to 20 programmes, three monitoring checks daily for 30 days.","accessMode":"public_form","display":"₦18,000","accessModeDetail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."}],"defaultScopeId":"airdrop-monitoring-7","accessModes":[{"id":"public_form","label":"Public form","detail":"No customer login is needed. Dropimus prepares the work and may submit only where permitted and explicitly authorised."},{"id":"customer_account","label":"Customer account required","detail":"You own the account, sign in yourself, handle OTPs, review the prepared materials and submit. Never share your password or OTP."},{"id":"organisation_authorised","label":"Organisation authorised representative","detail":"An authorised representative approves declarations and restricted actions. Dropimus prepares the application and supporting documents."}],"lowSupplyPolicy":"Caps are maximum ceilings, not guaranteed quantities. If eligible supply is below the cap, Dropimus reports what was found and why other options did not qualify. If more time is likely to help, an extended search is offered at no extra charge. If the contracted work cannot reasonably be delivered, an appropriate partial refund or another clearly agreed remedy is offered.","clockPolicy":"The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Customer delay pauses or delays the clock under this disclosed policy."},
]

function normalizeOffer(offer: Offer): Offer {
  const included = offer.included?.length ? offer.included : [
    'Set up once from what you supply',
    'Worked daily across your operating window',
    'Batches prepared for your approval before anything sends',
    'Replies and responses tracked',
    'Evidence of every action, yours to keep',
  ]
  const proof = offer.proof?.length ? offer.proof : [
    'Work prepared, with dates',
    'Batches you approved',
    'Submissions and replies received',
    'Next actions queued',
  ]
  const notIncluded = offer.notIncluded?.length ? offer.notIncluded : [
    'Sending anything in your name without approval',
    'Inventing facts, documents or credentials',
    'Guaranteeing a result nobody can guarantee',
  ]
  return { ...offer,
    buyer: offer.buyer || 'Anyone who wants this execution worked daily',
    pain: offer.pain || offer.execution,
    included, proof, notIncluded,
    youSupply: offer.youSupply || 'What you are pursuing, your profile or list, and the boundaries your AI agent must respect.',
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '')
const api = (path: string) => API_BASE + path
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
    document.querySelectorAll('.scroll-reveal,.execution-step').forEach(el=>el.classList.add('is-in'))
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
      if (document.querySelector('.process-scene')) {
        const process = document.querySelector<HTMLElement>('.process-scene')
        const steps = document.querySelector<HTMLElement>('.process-scene .execution-steps')
        if (process && steps) {
          /* Cinematic horizontal narrative (Victor, 29 Dec 2026): pinned
             scrub with snap, per-panel depth, ghost numeral parallax and
             a live counter. Works on mobile too; reduced motion keeps
             the stacked fallback above. */
          const panels = gsap.utils.toArray<HTMLElement>('.process-scene .execution-step')
          const counter = process.querySelector<HTMLElement>('.process-count b')
          /* Mobile smoothness (Victor, 29 Dec 2026): full-viewport blur
             plus seven CSS vars per panel per frame repainted the whole
             stage and made the scroll jumpy. On mobile paint only GPU
             compositor properties, transform and opacity, set directly
             with no custom-property invalidation, no blur, no rotateY,
             gentler depth. Desktop keeps the full film-frame treatment. */
          const mobileStage = window.matchMedia('(max-width: 760px)').matches
          const copies = panels.map(panel => panel.querySelector<HTMLElement>(':scope > div'))
          const paint = (progress: number) => {
            const pos = progress * (panels.length - 1)
            panels.forEach((panel, i) => {
              const offset = i - pos
              const depth = Math.min(Math.abs(offset), 1)
              if (mobileStage) {
                panel.style.transform = `translate3d(0,0,0) scale(${1 - depth * 0.05})`
                panel.style.opacity = String(1 - depth * 0.45)
                const copy = copies[i]
                if (copy) copy.style.transform = `translate3d(${offset * -28}px,0,0)`
                return
              }
              panel.style.setProperty('--panel-scale', String(1 - depth * 0.14))
              panel.style.setProperty('--panel-opacity', String(1 - depth * 0.55))
              panel.style.setProperty('--panel-rotate', `${offset * -11}deg`)
              panel.style.setProperty('--panel-blur', `${depth * 9}px`)
              panel.style.setProperty('--ghost-x', `${offset * 140}px`)
              panel.style.setProperty('--ring-x', `${offset * 70}px`)
              panel.style.setProperty('--copy-x', `${offset * -64}px`)
            })
            if (counter) counter.textContent = String(Math.round(pos) + 1).padStart(2, '0')
          }
          paint(0)
          const scrub = mobileStage ? 0.45 : 0.6
          gsap.to(steps, {
            xPercent: -66.6667,
            ease: 'none',
            scrollTrigger: {
              trigger: process,
              start: 'top top',
              end: () => `+=${window.innerHeight * 1.9}`,
              scrub,
              pin: true,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              /* Mobile snap waits for momentum to die (delay) and lands
                 faster, so it never fights the finger. */
              snap: mobileStage
                ? { snapTo: 1 / (panels.length - 1), duration: { min: 0.18, max: 0.45 }, delay: 0.12, ease: 'power2.out', directional: false, inertia: false }
                : { snapTo: 1 / (panels.length - 1), duration: { min: 0.25, max: 0.7 }, ease: 'power2.inOut', directional: false, inertia: false },
              onUpdate: (self) => paint(self.progress),
            },
          })
          gsap.fromTo('.process-progress span', { scaleX: 0 }, { scaleX: 1, ease: 'none',
            scrollTrigger: { trigger: process, start: 'top top', end: () => `+=${window.innerHeight * 1.9}`, scrub } })
        }
      }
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
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKey)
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
    window.location.assign(`${app}/`)
  }
  const item = (href: string, num: string, label: string, cta = false) => (
    <a key={label} className={cta ? 'nav-cta' : undefined} href={href} tabIndex={menuOpen ? 0 : -1}><small>{num}</small>{label}</a>
  )
  return <div className="executions-shell"><div className="scroll-progress" aria-hidden="true"><span /></div>
    <header className={`nav executions-nav ${menuOpen ? 'nav-open' : ''} ${mastheadScrolled ? 'nav-scrolled' : ''}`}>
      <a className="brand" href={`${site}/`} aria-label="Dropimus home"><Mark tone="light" /><span className="brand-word">Dropimus<small>EXECUTIONS</small></span></a>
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
        {onDashboard && <button type="button" className="nav-logout" tabIndex={menuOpen ? 0 : -1} onClick={(e) => { e.stopPropagation(); void logout() }}><small>08</small>Logout</button>}
      </nav>
    </header>
    {children}
    <footer className="ledger-footer">
      <div className="ledger-grid">
        <div className="ledger-brand">
          <a className="brand" href={`${site}/`} aria-label="Dropimus home"><Mark tone="light" /><span className="brand-word">Dropimus<small>EXECUTIONS</small></span></a>
          <p className="ledger-statement">Nothing moves<br />without your <em>approval.</em></p>
          <p className="ledger-sub">You buy execution. We show the work, in your dashboard, before anything sends in your name.</p>
        </div>
        <nav className="ledger-index" aria-label="Footer">
          {[[`${site}/`, '01', 'Home'], [`${site}/executions/`, '02', 'Executions'], [`${site}/#how`, '03', 'How it works'], [`${app}/`, '04', 'Dashboard'], [`${site}/contact`, '05', 'Contact'], [`${site}/privacy`, '06', 'Privacy'], [`${site}/terms`, '07', 'Terms']].map(([href, num, label]) => (
            <a key={label} href={href}><small>{num}</small><span>{label}</span></a>
          ))}
          <a href="mailto:contact@dropimus.com"><small>08</small><span>contact@dropimus.com</span></a>
        </nav>
        <div className="ledger-note">
          <span className="ledger-note-label">The ledger</span>
          <p>Every batch, decision, evidence file and action is recorded in your dashboard. Email only notifies you. The record itself lives there.</p>
          <a href={`${app}/`}>Open your dashboard</a>
        </div>
      </div>
      <div className="ledger-colophon">
        <span className="ledger-wordmark" aria-hidden="true">DROPIMUS</span>
        <div className="ledger-legal">
          <span>© 2026 Dropimus</span>
          <a href={`${site}/privacy`}>Privacy</a>
          <a href={`${site}/terms`}>Terms</a>
          <a href={`${site}/contact`}>Contact</a>
        </div>
      </div>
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
  { id: 'approvals', label: 'Approvals', icon: 'shield' },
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
  { id: 'approvals', label: 'Approvals', icon: 'shield' },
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
        {DASHBOARD_NAV.map((item) => <m.a key={item.id} href={`#/dashboard/${item.id}`} className={page === item.id ? 'active' : ''} aria-current={page === item.id ? 'page' : undefined} whileTap={{ scale: 0.97 }} transition={{ duration: 0.16 }}><CmdIcon name={item.icon} /><span>{item.label}</span>{item.id === 'approvals' && approvalCount > 0 && <b className="cmd-nav-count" aria-label={`${approvalCount} approvals waiting`}>{approvalCount}</b>}</m.a>)}
        <details className="cmd-account-menu">
          <summary className={DASHBOARD_SECONDARY_NAV.some((item) => item.id === page) ? 'active' : ''}><CmdIcon name="user" /><span>Account</span></summary>
          <div className="cmd-account-menu-panel">
            {DASHBOARD_SECONDARY_NAV.map((item) => <a key={item.id} href={`#/dashboard/${item.id}`} className={page === item.id ? 'active' : ''} aria-current={page === item.id ? 'page' : undefined}><CmdIcon name={item.icon} /><span>{item.label}</span>{item.id === 'approvals' && approvalCount > 0 && <b className="cmd-nav-count" aria-label={`${approvalCount} approvals waiting`}>{approvalCount}</b>}</a>)}
            <a href={`${site}/contact`} target="_blank" rel="noopener noreferrer"><CmdIcon name="help" /><span>Help</span></a>
          </div>
        </details>
      </nav> : authed === null ? <nav className="cmd-links cmd-links--skeleton" aria-hidden="true">{DASHBOARD_NAV.map((item) => <span key={item.id} className="cmd-nav-skeleton" />)}</nav> : <nav className="cmd-links cmd-links--quiet" aria-label="Account help"><a href={`${site}/contact`} target="_blank" rel="noopener noreferrer"><CmdIcon name="help" /><span>Help</span></a></nav>}
    </header>
    <div className="buyer-app-main">{children}</div>
    {showNav && <nav className="cmd-bottom-nav" aria-label="Dashboard mobile">
      {DASHBOARD_MOBILE_NAV.map((item) => <m.a key={item.id} href={`#/dashboard/${item.id}`} className={page === item.id ? 'active' : ''} aria-current={page === item.id ? 'page' : undefined} whileTap={{ scale: 0.97 }} transition={{ duration: 0.16 }}><CmdIcon name={item.icon} /><span>{item.label}</span>{item.id === 'approvals' && approvalCount > 0 && <b className="cmd-nav-count" aria-label={`${approvalCount} approvals waiting`}>{approvalCount}</b>}</m.a>)}
    </nav>}
  </div>
}

/* Payment return is a transaction receipt, not a second dashboard:
   compact header, no landing footer, then straight to the app. */
function PaymentShell({ children }: { children: React.ReactNode }) {
  const host = window.location.hostname
  const site = host.endsWith('dropimus.com') ? 'https://dropimus.com' : ''
  return <div className="payment-shell">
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
  const [offers, setOffers] = useState(OFFERS.map(normalizeOffer))
  const [currencyNote, setCurrencyNote] = useState('One payment covers the full 7-day operating window. Renew only if the dashboard evidence earns it.')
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
      .catch(() => { setOffersLoaded(true); setOffersError('Live availability could not be verified. Prices shown are the last published structure; checkout will refuse if capacity or catalog state changed.') })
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
  const selected = offers.find((offer) => offer.slug === executionSlug || `/execution/${offer.slug}` === path || `/outcome/${offer.slug}` === path)
  let content: React.ReactNode
  if (path.startsWith('/dashboard')) content = <DashboardPage page={dashboardPage} offers={offers} currencyNote={currencyNote} marketplaceRoute={marketplaceRoute} onNavigate={navigate} />
  else if (path === '/setup') content = <SetupPage onNavigate={navigate} />
  else if (path === '/status') content = <PaymentReturnPage onNavigate={navigate} />
  else if (path === '/AI agent') content = <OperatorPage />
  else if (path.startsWith('/start/')) { const slug = path.split('/')[2]; const offer = offers.find((o) => o.slug === slug); content = offer ? <StartPage offer={offer} currencyNote={currencyNote} onNavigate={navigate} /> : <CatalogPage offers={offers} onNavigate={navigate} /> }
  else if (selected) content = <DetailPage offer={selected} currencyNote={currencyNote} onNavigate={navigate} />
  else content = executionSlug && offersLoaded && !selected ? <main className="execution-page detail-page"><div className="execution-page-inner"><a className="execution-back" href="/executions/">← All executions</a><h1>Execution unavailable.</h1><p>This execution is archived or does not exist. Historical orders are preserved in the dashboard.</p></div></main> : mode === 'landing' && !window.location.pathname.startsWith('/executions') ? <LandingPage offers={offers} onNavigate={navigate} /> : <CatalogPage offers={offers} onNavigate={navigate} offersError={offersError} />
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
  { slug: 'job-application-operator', variant: 'jobs', tag: '01 · Career applications', image: '/img/career-application.svg', alt: 'Career application checklist, briefcase, magnifying glass and rising chart', record: ['Role matched', 'CV tailored', 'Approval first'], title: <>{EXECUTION_NAMES['job-application-operator']}</> },
  { slug: 'scholarship-operator', variant: 'grant', tag: '02 · Personal education funding', image: '/img/scholarship-checklist.svg', alt: 'Graduation cap, books, diploma and scholarship checklist', record: ['Documents once', 'Multiple scholarships', 'Deadline tracked'], title: <>{EXECUTION_NAMES['scholarship-operator']}</> },
  { slug: 'grant-hunter-operator', variant: 'grant', tag: '03 · Project and business funding', image: '/img/grant-proposal.svg', alt: 'Grant proposal document with coins, approval seal and rising arrow', record: ['Fit checked', 'Budget prepared', 'Approval first'], title: <>{EXECUTION_NAMES['grant-hunter-operator']}</> },
  { slug: 'client-acquisition-operator', variant: 'opportunity', tag: '04 · Client pipeline', image: '/img/client-pipeline.svg', alt: 'Client funnel, prospect checklist and rising pipeline chart', record: ['Prospect researched', 'Outreach approved', 'Reply worked'], title: <>{EXECUTION_NAMES['client-acquisition-operator']}</> },
  { slug: 'airdrop-hunting-operator', variant: 'opportunity', tag: '05 · Eligible programmes and rewards', image: '/img/airdrop-wallet-v2.svg', alt: 'Airdrop parachutes, wallet and eligibility checklist', record: ['Eligibility checked', 'Task approved', 'Claim tracked'], title: <>{EXECUTION_NAMES['airdrop-hunting-operator']}</> },
]

function OperatorCard({ offer, focus, onNavigate, showSuppliedImage = false }: { offer: Offer; focus: typeof OPERATOR_FOCUS[number]; onNavigate: (hash: string) => void; showSuppliedImage?: boolean }) {
  return <article className={`op-row op-${focus.variant} scroll-reveal`} onPointerMove={(e)=>{const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--rx',String(-((e.clientY-r.top)/r.height-.5)*5));e.currentTarget.style.setProperty('--ry',String(((e.clientX-r.left)/r.width-.5)*7))}} onPointerLeave={(e)=>{e.currentTarget.style.setProperty('--rx','0');e.currentTarget.style.setProperty('--ry','0')}}>
    <div className="op-evidence" aria-label={`${offer.name} evidence structure`}>
      {showSuppliedImage && focus.image && <div className={`op-supplied-visual op-supplied-${focus.slug}`}>
        <img src={focus.image} alt={focus.alt} loading="lazy" />
        <span className="op-record-lines">{focus.record.map((line, i) => <span key={line}><b>{String(i + 1).padStart(2, '0')}</b>{line}</span>)}</span>
      </div>}
      <div className="op-ev-head"><span>{focus.tag}</span><span>Evidence record structure</span></div>
      {offer.proof.map((item, i) => <div className="op-ev-row" key={item}><span className="op-ev-no">{String(i + 1).padStart(2, '0')}</span><span>{item}</span><span className="op-ev-state">{i === offer.proof.length - 1 ? 'Tracked' : 'Shown'}</span></div>)}
      <div className="op-ev-foot"><span>Structure only, not a buyer result</span><strong>Nothing sends without you</strong></div>
    </div>
    <div className="op-row-copy">
      <span className="op-index">{focus.tag}</span>
      <h3>{focus.title}</h3>
      <p>{offer.execution || offer.outcome}</p>
      <ul>{offer.included.slice(0,3).map(i=><li key={i}>{i}</li>)}</ul>
      <div className="op-row-foot">
        <div className="op-price"><strong>{offer.pilotDisplay}</strong><span>{offer.scope}</span></div>
        <div className="op-row-actions">
          <a className="button button-dark" href={canonicalExecutionUrl(offer)}>View execution</a>
          <ShareExecution offer={offer} compact />

        </div>
      </div>
    </div>
  </article>
}

function OperatorGrid({ offers, onNavigate, showSuppliedImages = false }: { offers: Offer[]; onNavigate: (hash: string) => void; showSuppliedImages?: boolean }) {
  return <div className="operator-grid">
    {OPERATOR_FOCUS.map((focus) => {
      const offer = offers.find((o) => o.slug === focus.slug)
      return offer ? <OperatorCard key={focus.slug} offer={offer} focus={focus} onNavigate={onNavigate} showSuppliedImage={showSuppliedImages} /> : null
    })}
  </div>
}

function LandingPage({ offers, onNavigate }: { offers: Offer[]; onNavigate: (hash: string) => void }) {
  return <main>
    <section className="execution-hero">
      <GrainientBackground className="hero-section-grainient" />
      <div className="hero-flow-dissolve" aria-hidden="true" />
      <div className="execution-hero-copy">
        <h1><span className="hero-line-a">Choose an</span><span className="hero-line-b">EXECUTION.</span></h1>
        <p className="execution-lede"><span>An AI agent executes over your paid period.</span><span>You review the work. You approve what happens next.</span></p>
        <div className="execution-actions">
          <a className="button button-dark" href="/executions/">Explore executions</a>
          <a className="hero-text-link" href="#how">Discover how it works</a>
        </div>
      </div>
      <m.aside className="hero-record" aria-label="How an operating window runs" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
        <div className="hero-record-copy">
          <p>Illustrative operating window</p>
          <h2>Work prepared.<br />You approve.</h2>
        </div>
        <ol className="hero-record-rows">
          <li><span>01</span><div><b>AI agent works daily</b><small>Search, preparation and follow-through</small></div></li>
          <li><span>02</span><div><b>Batch waits for you</b><small>Nothing sends in your name first</small></div></li>
          <li><span>03</span><div><b>Evidence stays yours</b><small>Files and activity in your dashboard</small></div></li>
        </ol>
        <p className="hero-record-note">Sample structure only. Your dashboard shows only work and evidence from your own window.</p>
      </m.aside>
    </section>

    <div className="landing-flow">
      <GrainientBackground className="flow-grainient" variant="light" />
    <section className="scene operators-scene" id="executions">
      <div className="scene-head scroll-reveal">
        <div><h2>AI agents, not<br />another app.</h2></div>
        <p>Five distinct pursuits. Scholarship is personal education funding. Grant is project or business funding. Each is worked daily, with your approval gate and evidence at every step.</p>
      </div>
      <OperatorGrid offers={offers} onNavigate={onNavigate} showSuppliedImages />
      <p className="scene-more"><a className="execution-text-link" href="/executions/">Compare all five executions</a></p>
    </section>

    <section className="scene process-scene" id="how">
      <div className="scene-head scroll-reveal">
        <div><h2>How it works.</h2></div>
        <p>Simple enough to explain in one breath. That is the point.</p>
      </div>
      <div className="process-progress" aria-hidden="true"><span /></div>
      <div className="process-hint" aria-hidden="true">Scroll</div>
      <div className="process-count" aria-hidden="true"><b>01</b><span>/ 03</span></div>
      <div className="process-rail">
        <div className="execution-steps">
          <article className="execution-step" data-ghost="01" ><span className="stage-number" data-kicker="Set up">01</span><div><h3>We set up your AI agent</h3><p>You explain the pursuit once: CV, profile or objective, plus the boundaries we must respect.</p></div></article>
          <article className="execution-step" data-ghost="02" ><span className="stage-number" data-kicker="Worked daily">02</span><div><h3>Your AI agent works</h3><p>Daily search, eligibility checks, preparation and execution across your operating window.</p></div></article>
          <article className="execution-step" data-ghost="03" ><span className="stage-number" data-kicker="Evidence">03</span><div><h3>You see the evidence</h3><p>Every submission, reply and next action in your dashboard at app.dropimus.com. Yours to inspect and keep.</p></div></article>
        </div>
      </div>
    </section>

    <section className="scene approval-scene" id="demo">
      <div className="approval-grid">
        <div className="approval-copy scroll-reveal">
          <h2>Approval before anything is sent in your name.</h2>
          <p>Your AI agent prepares the batch. You review it. Nothing is submitted, sent or spent until you approve. That gate is the product, not a feature.</p>
          <div className="execution-actions"><a className="button button-dark" href="/executions/">Hire an AI agent</a><a className="execution-text-link" href="https://app.dropimus.com/">Open your dashboard</a></div>
        </div>
        <div className="approval-doc scroll-reveal" aria-label="Example approval batch structure">
          <div className="approval-doc-head"><span>Prepared batch</span><span>Awaiting you</span></div>
          <h3>Ready for your review</h3>
          <div className="approval-doc-lines">
            <div><span>What was found</span><b>Matched</b></div>
            <div><span>What was prepared</span><b>Drafted</b></div>
            <div><span>What sends next</span><b>Only if approved</b></div>
            <div><span>Evidence after</span><b>Shown to you</b></div>
          </div>
          <span className="approval-stamp">Your approval first</span>
        </div>
      </div>
    </section>

    <section className="scene faq-scene" id="story">
      <div className="scene-head scroll-reveal">
        <div><h2>Before you hand it over.</h2></div>
        <p>Straight answers. If an AI agent does not fit your pursuit, we say so plainly.</p>
      </div>
      <div className="acc-stack">
        <Accordion title="What exactly am I buying?" open><p>An operating window: a set period where your AI agent researches, prepares and executes across your paid period. Not software access, not a course, not a list of links.</p></Accordion>
        <Accordion title="What happens after checkout?"><p>After payment is verified, we send your order confirmation email with a create-password link. Create your password, then log in at app.dropimus.com. AI agent activity, approvals, evidence and files live in that dashboard. Email only notifies you.</p></Accordion>
        <Accordion title="Do I approve everything?"><p>Anything sent in your name or spending your money waits for your approval. Research and preparation happen without bothering you.</p></Accordion>
        <Accordion title="What if it does not work?"><p>No result is guaranteed, and anyone promising one is lying. What you buy is properly worked execution, your approval gate, and evidence you own. Renew only if the evidence earns it.</p></Accordion>
      </div>
    </section>

    <section className="scene final-scene" id="start">
      <div className="final-copy scroll-reveal">
        <h2>Tell us where work gets stuck.</h2>
        <p>Not sure which outcome fits? Describe what you are pursuing and we will point you to the right scope.</p>
        <a className="button button-dark" href="mailto:contact@dropimus.com">contact@dropimus.com</a>
      </div>
    </section>
    </div>
  </main>
}

const RELIEF: Record<string, { pain: string; relief: string }> = {
  'job-application-operator': { pain: 'Everyone applying manually stops. Forms eat hours, deadlines pass, momentum dies.', relief: 'Job Search Shortlist: up to 30 researched, 10 screened and 5 recommended for ₦5,000. Preparation is a separate upsell.' },
  'scholarship-operator': { pain: 'Scholarships reward whoever finishes every application before every deadline.', relief: 'Scholarship Discovery: up to 15 researched, 5 screened and 3 prioritised for ₦5,000. Preparation is separate.' },
  'grant-hunter-operator': { pain: 'Grant money exists. Finding fit and finishing before deadlines is the whole job.', relief: 'Grant Discovery: up to 10 researched and 3 screened for ₦15,000. Preparation is quoted by complexity.' },
  'client-acquisition-operator': { pain: 'Prospecting stops when delivery gets busy, so pipeline dies in cycles.', relief: 'Client Prospect Discovery: 25 researched and up to 10 qualified for ₦7,500. Outreach is a separate scope.' },
  'airdrop-hunting-operator': { pain: 'Airdrops reward daily consistency. Most people miss eligibility windows, then stop.', relief: 'One public wallet monitored three times daily. 7 days ₦6,500, 14 days ₦10,000, 30 days ₦18,000.' },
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
  researched: 'researched', screened: 'screened', prepared: 'prepared', reviewed: 'reviewed',
  initialOutreach: 'initial messages', followups: 'follow-ups', publicWallets: 'public wallet', recommended: 'recommended', prioritised: 'prioritised', qualified: 'qualified',
  programmes: 'programmes', monitoringBatches: 'monitoring batches',
}
const capLine = (caps?: Record<string, number>) => Object.entries(caps || {})
  .map(([key, value]) => `${value} ${CAP_LABELS[key] || key}`).join(' · ')

/* One catalog system, two surfaces (Victor, 29 Dec 2026): the public
   executions page and dashboard Buy more render this same component with
   the same card anatomy in v60.css. Only the route, checkout return and
   account line differ by variant. */
function WaitlistForm({ offer, scope, accountEmail }: { offer: Offer; scope?: OfferScope; accountEmail?: string }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState(accountEmail || '')
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (state === 'busy' || !scope) return
    setState('busy'); setMessage('')
    try {
      const response = await fetch(api('/api/executions/waitlist'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: offer.slug, scopeId: scope.id, name, email, attributionRef: attributionRef() || undefined }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Waitlist could not be saved.')
      setState('done'); setMessage(data.next || 'Saved. No payment was taken.')
    } catch (error) { setState('error'); setMessage(error instanceof Error ? error.message : 'Waitlist could not be saved.') }
  }
  return <form className="execution-waitlist" onSubmit={submit} aria-label={`${scope?.quoteOnly ? 'Request quote' : 'Join waitlist'} for ${scope?.name || offer.name}`}>
    <strong>{scope?.quoteOnly ? 'Request an exact quote' : 'Join the waitlist'}</strong>
    <p>{scope?.quoteOnly ? 'Complexity decides the exact price. No payment is taken now.' : 'Capacity is full. No payment is taken and no place is guaranteed.'}</p>
    <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} /></label>
    <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label>
    <button type="submit" className="button button-dark" disabled={state === 'busy' || state === 'done'}>{state === 'busy' ? 'Saving...' : state === 'done' ? 'Saved' : scope?.quoteOnly ? 'Request quote' : 'Join waitlist'}</button>
    {message && <p role={state === 'error' ? 'alert' : 'status'}>{message}</p>}
  </form>
}

function CatalogPage({ offers, onNavigate, variant = 'public', accountEmail, offersError = '' }: { offers: Offer[]; onNavigate: (hash: string) => void; variant?: 'public' | 'app'; accountEmail?: string; offersError?: string }) {
  const focusBySlug = Object.fromEntries(OPERATOR_FOCUS.map((focus) => [focus.slug, focus]))
  const five = OPERATOR_FOCUS.map((focus) => offers.find((offer) => offer.slug === focus.slug)).filter(Boolean) as Offer[]
  const Root = variant === 'app' ? 'section' : 'main'
  return <Root className={`catalog-page catalog-v3 catalog-v4${variant === 'app' ? ' catalog-app' : ' catalog-public'}`}>
    {variant === 'app' && <p className="catalog-app-account">Added to {accountEmail || 'your signed-in account'}. Execution details stay inside your dashboard.</p>}
    {offersError && <p className="catalog-note" role="alert">{offersError}</p>}
    {variant !== 'app' && <section className="catalog-intro">
      <div className="catalog-intro-copy">
        <p className="catalog-kicker">Five outcome categories</p>
        <h1>Choose the outcome. Pick the scope.</h1>
        <p>Discovery, preparation, managed execution and monitoring are separate scopes. The execution window and caps sit underneath, with approval and evidence in your dashboard.</p>
      </div>
      <p className="catalog-rule-line">Pilot discovery from ₦5,000 <span>·</span> Clock after complete brief <span>·</span> No result guaranteed</p>
    </section>}
    <section className="catalog-list" id="executions" aria-label="The five Dropimus outcome categories">
      {five.map((offer, i) => <article className="catalog-operator" key={offer.slug}>
        <div className="catalog-operator-main">
          <span className="catalog-index">{String(i + 1).padStart(2, '0')}</span>
          <div>
            <p className="catalog-tag">{offer.category || focusBySlug[offer.slug]?.tag.split('· ')[1]}</p>
            <h2>{offer.name}</h2>
            <p className="catalog-operator-execution">{offer.positioning || RELIEF[offer.slug]?.relief || offer.execution || offer.outcome}</p>
          </div>
        </div>
        <div className="catalog-prices catalog-scopes" aria-label={`${offer.name} scope tiers`}>
          {(offer.scopes || offer.windows || []).map((scope) => <span key={scope.id}><small>{scope.pilot ? 'Pilot · ' : scope.upsell ? 'Upsell · ' : scope.quoteOnly ? 'Quote · ' : ''}{scope.name} · {scope.days} days</small><b>{scope.display || scope.priceLabel}</b><em>{capLine(scope.caps)}</em></span>)}
        </div>
        <div className="catalog-actions">
          <a className="button catalog-hire" href={variant === 'app' ? `#/dashboard/marketplace/execution/${offer.slug}` : canonicalExecutionUrl(offer)} onClick={variant === 'app' ? (event) => { event.preventDefault(); onNavigate(`#/dashboard/marketplace/execution/${offer.slug}`) } : undefined}>{offer.availability?.purchasable === false ? 'View waitlist' : 'View scopes'}</a>
          <ShareExecution offer={offer} compact />
          {offer.availability && <small className={offer.availability.purchasable === false ? 'catalog-capacity-chip' : undefined}>{offer.availability.purchasable === false ? 'Capacity full · waitlist open' : offer.availability.label}</small>}
        </div>
      </article>)}
    </section>
    <p className="catalog-note">Caps are maximum ceilings, not quotas or guaranteed quantities. If eligible supply is short, Dropimus reports what was found and why other options did not qualify, extends the search where useful, or offers a partial refund or agreed remedy where the contracted work cannot reasonably be delivered.</p>
  </Root>
}

function DetailPage({ offer, currencyNote, onNavigate, variant = 'public', accountEmail }: { offer: Offer; currencyNote: string; onNavigate: (hash: string) => void; variant?: 'public' | 'app'; accountEmail?: string }) {
  const r = RELIEF[offer.slug] || { pain: offer.pain, relief: offer.execution }
  const inApp = variant === 'app'
  const source = new URLSearchParams(window.location.search).get('source')
  const scopes = offer.scopes?.length ? offer.scopes : offer.windows || []
  const initialScope = new URLSearchParams(window.location.hash.split('?')[1] || window.location.search).get('scope') || offer.defaultScopeId || scopes[0]?.id || ''
  const [selectedScopeId, setSelectedScopeId] = useState(initialScope)
  const selectedScope = scopes.find((scope) => scope.id === selectedScopeId) || scopes[0]
  const query = new URLSearchParams(); if (selectedScope) { query.set('scope', selectedScope.id); query.set('window', String(selectedScope.days)) } if (attributionRef()) query.set('ref', attributionRef())
  const startHash = `#/start/${offer.slug}?${query.toString()}`
  const capacityClosed = offer.availability?.purchasable === false
  const buy = selectedScope?.quoteOnly
    ? <WaitlistForm offer={offer} scope={selectedScope} accountEmail={accountEmail} />
    : capacityClosed
    ? <div className="execution-capacity-banner" role="status" aria-label="Capacity full, waitlist open">
        <p className="execution-capacity-title"><span aria-hidden="true">!</span>Capacity full right now</p>
        <p className="execution-capacity-copy">Checkout is closed until capacity changes. Join the waitlist for {selectedScope?.name}. No payment will be taken and no place is guaranteed.</p>
        <button type="button" className="button execution-buy execution-buy--disabled" disabled aria-disabled="true">Buy {selectedScope?.name} · {selectedScope?.display} · Closed</button>
        <WaitlistForm offer={offer} scope={selectedScope} accountEmail={accountEmail} />
        <a className="execution-capacity-alt" href={inApp ? '#/dashboard/marketplace' : '/executions/'} onClick={inApp ? (event) => { event.preventDefault(); onNavigate('#/dashboard/marketplace') } : undefined}>See other executions</a>
      </div>
    : <a className="button button-dark execution-buy" href={inApp || source === 'app_marketplace' ? `#/dashboard/marketplace/start/${offer.slug}?${query.toString()}` : startHash} onClick={(event) => { event.preventDefault(); onNavigate(inApp || source === 'app_marketplace' ? `#/dashboard/marketplace/start/${offer.slug}?${query.toString()}` : startHash) }}>Buy {selectedScope?.name} · {selectedScope?.display}</a>
  const Root = inApp ? 'section' : 'main'
  return <Root className={`execution-detail${inApp ? ' execution-detail--app' : ''}`}><div className="execution-inner">
    <div className="execution-top-row"><a className="execution-back" href={inApp ? '#/dashboard/marketplace' : '/executions/'} onClick={inApp ? (event) => { event.preventDefault(); onNavigate('#/dashboard/marketplace') } : undefined}>{inApp ? '← Back to Buy more' : '← All executions'}</a><ShareExecution offer={offer} /></div>
    <header className="execution-head">
      <p className="execution-eyebrow">{offer.category || 'Execution'} · scope-led</p>
      <h1>{offer.name}</h1>
      <p className="execution-value">{offer.positioning || r.relief}</p>
      <p className="execution-for">For {offer.buyer.toLowerCase()}. {r.pain}</p>
    </header>
    <section className="execution-price" aria-label="Scope and price">
      <div className="execution-price-head"><div><span>From</span><strong>{scopes.find((scope) => scope.purchasable)?.display || offer.pilotDisplay}</strong></div>{capacityClosed ? <p className="execution-capacity-chip">Capacity full · waitlist open</p> : <p>{offer.availability?.label || 'Availability checked at checkout'}</p>}</div>
      <div className="execution-windows execution-scopes" role="radiogroup" aria-label="Choose execution scope">{scopes.map((scope) => <label key={scope.id} className={selectedScope?.id === scope.id ? 'selected' : ''}><input type="radio" name={`scope-${offer.slug}`} value={scope.id} checked={selectedScope?.id === scope.id} onChange={() => setSelectedScopeId(scope.id)} /><b>{scope.pilot ? 'Pilot · ' : scope.upsell ? 'Upsell · ' : ''}{scope.name}</b><strong>{scope.display || scope.priceLabel}</strong><span>{scope.deliverable}</span><span>{scope.days} day execution window · {capLine(scope.caps)}</span>{selectedScope?.id === scope.id && <em>Selected</em>}</label>)}</div>
      <p className="execution-selected-summary" role="status">Selected: {selectedScope?.name} for {selectedScope?.display}. {selectedScope?.deliverable} Caps: {capLine(selectedScope?.caps)}.</p>
      <p className="execution-cap-note">{offer.clockPolicy}</p>
      <p className="execution-cap-note">{offer.lowSupplyPolicy}</p>
      <div className="execution-actions">{buy}</div>
      <p className="execution-trust">{currencyNote} {selectedScope?.priceType === 'from' ? 'Base scope price is charged now. Complexity is confirmed before work starts; any balance is quoted and agreed before work, never charged silently. ' : ''}You approve every batch before anything sends in your name. No result is guaranteed.</p>
    </section>
    <section className="execution-section"><h2>Access mode</h2><p><strong>{offer.accessModes?.find((mode) => mode.id === selectedScope?.accessMode)?.label || selectedScope?.accessMode}</strong></p><p>{selectedScope?.accessModeDetail}</p><ul className="execution-list">{(offer.accessModes || []).map((mode) => <li key={mode.id}><strong>{mode.label}:</strong> {mode.detail}</li>)}</ul></section>
    <section className="execution-section"><h2>What you get</h2><ul className="execution-list">{offer.included.map((item) => <li key={item}>{item}</li>)}</ul></section>
    <section className="execution-section"><h2>What you supply</h2><p className="execution-supply">{offer.youSupply}</p><p>Give it once. Work starts only after payment and a complete accepted brief.</p></section>
    <section className="execution-section"><h2>Proof you keep</h2><div className="execution-proof">{offer.proof.map((item, i) => <div key={item}><span>{String(i + 1).padStart(2, '0')}</span><strong>{item}</strong></div>)}</div><p>Prepared, awaiting customer action, submitted and submission evidence received stay distinct. Activity and evidence live in your dashboard.</p></section>
    <section className="execution-section"><h2>How it works</h2><ol className="execution-process">
      <li><div><b>Choose a scope</b><span>Discovery, preparation, managed execution or monitoring.</span></div></li>
      <li><div><b>Complete the brief</b><span>Payment plus complete accepted brief starts the clock.</span></div></li>
      <li><div><b>Work is executed</b><span>Research and preparation stay inside snapshot caps.</span></div></li>
      <li><div><b>You approve and act</b><span>Login-only actions and declarations stay with you or your authorised representative.</span></div></li>
      <li><div><b>Evidence lands</b><span>Deliverables, dates, replies and downloads stay in your dashboard.</span></div></li>
    </ol></section>
    <section className="execution-section"><h2>What we never do</h2><ul className="execution-list negative">{offer.notIncluded.map((item) => <li key={item}>{item}</li>)}</ul></section>
    <section className="execution-section execution-faq"><h2>Questions</h2><div className="acc-stack">
      <Accordion title="When does the clock start?"><p>{offer.clockPolicy}</p></Accordion>
      <Accordion title="What if eligible supply is low?"><p>{offer.lowSupplyPolicy}</p></Accordion>
      <Accordion title="Do I approve everything?"><p>Anything sent in your name or spending your money waits for your approval. Login-only submission stays with you.</p></Accordion>
      <Accordion title="What happens after the scope ends?"><p>Monitoring and managed outreach can renew manually. Discovery and preparation are repeat purchases or upsells. Nothing auto-charges and unused cap does not roll over.</p></Accordion>
    </div></section>
    <section className="execution-final"><div><span>{selectedScope?.name} · {selectedScope?.display}</span><h2>{capacityClosed && !selectedScope?.quoteOnly ? 'Capacity is full. Waitlist is open.' : `Start ${offer.name}.`}</h2></div>{buy}</section>
    <p className="execution-contact">Questions first? <a href="mailto:contact@dropimus.com">contact@dropimus.com</a></p>
  </div></Root>
}

function DetailBlock({ title, children }: { title: string; children: React.ReactNode }) { return <section className="detail-block"><h3 className="detail-title">{title}</h3>{children}</section> }

const INTAKE: Record<string, { goalQ: string; goals: [string, string][]; readyQ: string; ready: [string, string][]; volumeQ: string; volumes: string[]; example: string }> = {
  'job-application-operator': { goalQ: 'What job are you pursuing?', goals: [['Remote roles in my field', 'Example: remote Python or support roles'], ['Local roles near me', 'Jobs you can attend in person'], ['Any good fit, AI agent decides', 'Widest search, strongest matches first']], readyQ: 'What do you already have ready?', ready: [['CV ready', 'AI agent tailors it per role'], ['CV needs work', 'AI agent fixes it first'], ['Starting from scratch', 'AI agent builds from your history']], volumeQ: 'How hard should we push this week?', volumes: ['Use the cumulative cap for my window', 'Prioritise strongest matches inside the cap', 'Prioritise deadlines inside the cap'], example: 'Example: 3 years support experience, avoid night shifts, salary floor matters.' },
  'grant-hunter-operator': { goalQ: 'What should the grant fund?', goals: [['My business or project', 'Growth, equipment or programme costs'], ['Community or nonprofit work', 'Impact funding'], ['Research project or organisation', 'Project funding, not personal study']], readyQ: 'What do you already have ready?', ready: [['Proposal ready', 'AI agent matches and submits'], ['Idea only', 'AI agent shapes the case'], ['Registered organisation', 'More grants open to you']], volumeQ: 'How wide should we search?', volumes: ['Use the cumulative cap for my window', 'Best fits first inside the cap', 'Urgent deadlines first inside the cap'], example: 'Example: registered 2024, seeking equipment funding, no grants won yet.' },
  'client-acquisition-operator': { goalQ: 'Who should enter your pipeline?', goals: [['Businesses like my current clients', 'Proven buyer profile'], ['A new market', 'AI agent tests the angle'], ['Anyone with the problem I solve', 'Widest prospecting']], readyQ: 'What can the AI agent use?', ready: [['Offer and price ready', 'Outreach can start fast'], ['Offer needs sharpening', 'AI agent drafts it first'], ['Past clients or proof', 'Strongest outreach angle']], volumeQ: 'How many prospects this week?', volumes: ['Use the cumulative cap for my window', 'Highest intent first inside the cap', 'Follow-ups first inside the cap'], example: 'Example: I sell websites to clinics, average deal NGN 300,000.' },
  'scholarship-operator': { goalQ: 'What personal education funding are you pursuing?', goals: [['Undergraduate degree', 'Full or partial funding'], ['Masters or PhD', 'Research and taught routes'], ['Short course or fellowship', 'Faster funded programmes']], readyQ: 'Which documents can you supply once?', ready: [['Transcripts, CV and documents ready', 'Multiple applications can start fast'], ['Documents ready, essays need work', 'AI agent prepares with you'], ['Starting from scratch', 'AI agent lists and builds your pack']], volumeQ: 'How many scholarships should we pursue?', volumes: ['Use the cumulative cap for my window', 'Best eligibility fit first', 'Nearest deadlines first'], example: 'Example: second class upper, want data science masters, open to any country.' },
  'airdrop-hunting-operator': { goalQ: 'Which reward programmes should the AI agent work?', goals: [['Biggest potential rewards', 'Quality over quantity'], ['Daily eligibility and tasks', 'Consistency every day'], ['Both, AI agent balances it', 'Recommended for most wallets']], readyQ: 'What is your wallet situation?', ready: [['Public wallet address ready', 'Never share seed phrase or private key'], ['New wallet, need guidance', 'AI agent tells you safe setup steps'], ['One public wallet only', 'Required. Never share seed phrase or private key']], volumeQ: 'How active should reward work be?', volumes: ['Use the cumulative cap for my window', 'Deadlines first inside the cap', 'Lowest risk first inside the cap'], example: 'Example: Base and Solana wallets, 30 minutes a day max, no paid mints.' },
}

type GuidedQuestion = { key: string; label: string; why: string; example: string; placeholder: string; choices?: (string | { value: string; label: string })[]; min?: number; optional?: boolean; upload?: boolean; long?: boolean; kind?: 'wallet' | 'link' | 'email' }
const GUIDED_PACKS: Record<string, { questions: GuidedQuestion[]; later: string }> = {
  'job-application-operator': { later: 'CV file, references and work authorisation documents only if a specific role needs them.', questions: [
    { key: 'target_role', label: 'What role should we target?', why: 'This unlocks focused role research.', example: 'Remote Python developer, customer support lead, product designer', placeholder: 'Type the role you want', min: 3 },
    { key: 'target_location', label: 'Where should we search?', why: 'Location decides which roles you are eligible for.', example: 'Remote worldwide, United Kingdom, Lagos hybrid', placeholder: 'Country, city or remote', choices: ['Remote worldwide', 'Remote, my country only', 'Hybrid near me', 'Open to relocation'], min: 2 },
    { key: 'experience_context', long: true, label: 'What experience should we lead with?', why: 'A short honest summary is enough to start matching.', example: '3 years building web apps with React and Python. Strongest proof is a payments dashboard I shipped.', placeholder: 'Your experience, strongest skills and proof', min: 12 },
    { key: 'documents', long: true, kind: 'link', label: 'Add your CV or profile link, if ready', why: 'Optional now. You can add it later in your dashboard.', example: 'Paste a LinkedIn or portfolio link, or upload your CV.', placeholder: 'Optional link or note', optional: true, upload: true },
  ]},
  'scholarship-operator': { later: 'Transcripts, passport, recommendation letters and certificates only when a specific scholarship needs them.', questions: [
    { key: 'study_level', label: 'What level do you want to study?', why: 'This filters scholarships you can actually enter.', example: 'Undergraduate, Masters, PhD, short course', placeholder: 'Choose or type your level', choices: ['Undergraduate degree', 'Masters degree', 'PhD', 'Short course or fellowship'], min: 3 },
    { key: 'intended_field', label: 'What do you want to study?', why: 'Field decides most scholarship eligibility.', example: 'Computer Science, Public Health, Business Administration', placeholder: 'Course or field', min: 3 },
    { key: 'destination_countries', label: 'Which countries are you open to?', why: 'Write open if you want the widest search.', example: 'United Kingdom, Canada, Germany, or open worldwide', placeholder: 'Countries, or open worldwide', choices: ['Open worldwide', 'United Kingdom', 'Canada', 'United States', 'Europe'], min: 3 },
    { key: 'current_qualification', label: 'What is your current qualification?', why: 'This prevents wasted applications you cannot enter yet.', example: 'Secondary school certificate, BSc Computer Science 2024, final year undergraduate', placeholder: 'Highest qualification or current stage', min: 4 },
    { key: 'documents', long: true, kind: 'link', label: 'Add documents or links, if ready', why: 'Optional now. Research can start before documents are complete.', example: 'Upload transcript or CV, or paste a profile link.', placeholder: 'Optional link or note', optional: true, upload: true },
  ]},
  'grant-hunter-operator': { later: 'Registration, tax, audited accounts and detailed budget files only when a specific grant needs them.', questions: [
    { key: 'applicant_type', label: 'Who is applying?', why: 'Applicant type decides which grants are open to you.', example: 'Registered business, nonprofit, community project, research team', placeholder: 'Business, nonprofit, project or team', choices: ['Business', 'Nonprofit', 'Community project', 'Research team'], min: 3 },
    { key: 'funding_purpose', long: true, label: 'What should the grant fund?', why: 'A clear purpose makes fit screening fast and honest.', example: 'Equipment and training for a youth coding programme serving 200 learners.', placeholder: 'What the money will do', min: 12 },
    { key: 'sector', label: 'What sector is this in?', why: 'Most grants are sector specific.', example: 'Education, health, climate, agriculture, technology', placeholder: 'Your sector', min: 3 },
    { key: 'operating_country', label: 'Where do you operate?', why: 'Country decides geographic eligibility.', example: 'Nigeria, Kenya, Ghana, United Kingdom', placeholder: 'Operating country', min: 2 },
    { key: 'documents', long: true, kind: 'link', label: 'Add a profile, proposal or link, if ready', why: 'Optional now. Research can start without the full file pack.', example: 'Upload a pitch deck or paste your website.', placeholder: 'Optional link or note', optional: true, upload: true },
  ]},
  'client-acquisition-operator': { later: 'Case studies, testimonials and detailed proof only when outreach needs them.', questions: [
    { key: 'service_offered', label: 'What service are you selling?', why: 'One clear offer keeps outreach focused.', example: 'Website redesign for clinics, bookkeeping for restaurants, Meta ads for shops', placeholder: 'Your offer in one sentence', min: 8 },
    { key: 'ideal_client', label: 'Who is your ideal client?', why: 'This is who your AI agent will research.', example: 'Private schools with 200 plus students, Shopify stores doing regular sales', placeholder: 'Describe the buyer', min: 4 },
    { key: 'target_market', label: 'Which market should we target?', why: 'Market decides language, channel and price fit.', example: 'Nigeria, United Kingdom, remote English speaking businesses', placeholder: 'Country, city or market', min: 3 },
    { key: 'documents', long: true, kind: 'link', label: 'Add proof or a link, if ready', why: 'Optional now, useful before outreach is approved.', example: 'Portfolio, case study, testimonial or website link.', placeholder: 'Optional link or note', optional: true, upload: true },
  ]},
  'airdrop-hunting-operator': { later: 'A public wallet address only when a programme needs it. Never a seed phrase, private key or password.', questions: [
    { key: 'ecosystem_preference', label: 'Which ecosystems should we watch?', why: 'Write open for the widest safe search.', example: 'Base, Solana, Ethereum, or open', placeholder: 'Chains or ecosystems, or open', choices: ['Open', 'Base', 'Solana', 'Ethereum', 'Multiple chains'], min: 3 },
    { key: 'participation_profile', long: true, label: 'How do you want to participate?', why: 'This sets task limits and risk boundaries.', example: 'Free tasks only, no spending, 30 minutes a day, testnets welcome.', placeholder: 'Time, spending limit and task preferences', min: 8 },
    { key: 'region_country', label: 'Which country are you participating from?', why: 'Some programmes restrict regions.', example: 'Nigeria, Ghana, Kenya, United Kingdom', placeholder: 'Your country', min: 2 },
    { key: 'public_wallet', kind: 'wallet', label: 'Public wallet address, if ready', why: 'Optional now. Public address only, never seed phrase or private key.', example: '0x followed by 40 characters', placeholder: 'Optional public wallet address', optional: true },
  ]},
}
// Application execution pack: agents run applications, so every brief
// carries the application email, profile links, account-creation
// consent and staged identity documents. Approval always comes before
// account creation or submission. Never passwords, OTPs or keys.
const APPLICATION_QUESTIONS: GuidedQuestion[] = [
  { key: 'access_mode', label: 'How will final submission work?', why: 'Choose the access mode. Never share a password or OTP. Login-only actions stay with you, declarations stay with an authorised representative.', example: 'Customer account required is safest for portals', placeholder: 'Choose access mode', choices: [{ value: 'public_form', label: 'Public form' }, { value: 'customer_account', label: 'Customer account required' }, { value: 'organisation_authorised', label: 'Organisation authorised representative' }], optional: true },
  { key: 'existing_accounts', long: true, label: 'Existing accounts or authorised channel, if any', why: 'Name platforms or channels only. Never enter passwords, OTPs or private keys.', example: 'LinkedIn, university portal, business email domain', placeholder: 'Optional platform names or links', optional: true },
  { key: 'application_email', kind: 'email', label: 'Which email should applications use?', why: 'Your AI agent applies in your name, so replies and account links must land in an inbox you control. Confirm this email or change it.', example: 'The email you check every day', placeholder: 'Application email', optional: true },
  { key: 'profile_links', long: true, kind: 'link', label: 'Add profile links, if ready', why: 'LinkedIn, GitHub, portfolio or organisation pages your AI agent may cite. One full https link per line.', example: 'https://linkedin.com/in/your-name', placeholder: 'Optional https links, one per line', optional: true },
  { key: 'account_creation_consent', label: 'May your AI agent create application accounts?', why: 'Some applications need an account first. Nothing is created or submitted before you approve the exact batch. You set any password yourself from the email link, Dropimus never asks for passwords or codes.', example: 'Ask me first is the safest default', placeholder: 'Choose one', choices: ['Ask me before creating any account', 'Create application accounts with my application email after I approve the batch', 'Use only accounts I already have'], optional: true },
  { key: 'identity_documents_status', label: 'Identity documents, when needed?', why: 'Passport, transcript, registration or tax files are requested only when a specific application needs them, never upfront for research.', example: 'Ask me when a specific application needs them', placeholder: 'Choose one', choices: ['Ready to upload when a specific application needs them', 'Ask me when a specific application needs them', 'Not ready yet, research first'], optional: true },
]
for (const pack of Object.values(GUIDED_PACKS)) pack.questions.splice(Math.max(0, pack.questions.length - 1), 0, ...APPLICATION_QUESTIONS)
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
      <p className="guided-why">{question.why}</p>
      <p className="guided-example">Example: {question.example}</p>
      {question.choices && <div className="guided-choices">{question.choices.map((choice) => { const option = typeof choice === 'string' ? { value: choice, label: choice } : choice; return <button type="button" key={option.value} className={value === option.value ? 'selected' : ''} aria-pressed={value === option.value} onClick={() => setValue(question.key, option.value)}>{option.label}</button> })}</div>}
      {question.long || question.choices ? <textarea className="guided-answer guided-answer--custom" rows={3} value={value} onChange={(e) => setValue(question.key, e.target.value)} placeholder={question.placeholder} aria-label={question.label} aria-describedby="guided-answer-help" /> : <input className="guided-answer" value={value} onChange={(e) => setValue(question.key, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && valid) { e.preventDefault(); setIndex(returnToReview ? pack.questions.length : index + 1); setReturnToReview(false) } }} placeholder={question.placeholder} aria-label={question.label} aria-describedby="guided-answer-help" autoComplete="off" />}<span id="guided-answer-help" className="guided-help">{question.choices ? 'Tap one, or type your own.' : question.optional ? 'Optional. Skip it if not ready.' : 'Short answer is fine.'}</span>
      {question.upload && <div className="guided-upload">
        {onUpload ? <label className="guided-drop"><input type="file" multiple accept=".pdf,.doc,.docx,.txt,.csv,.png,.jpg,.jpeg,.webp" onChange={(e) => { addFiles(e.currentTarget.files); e.currentTarget.value = '' }} /><strong>Add documents</strong><span>Tap to choose up to 10 files. Private upload, 25 MB each. Your typed answer stays.</span></label>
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
      <p className="guided-why">Edit anything. Research unlocks when you save this minimum brief.</p>
      <dl className="guided-review">{pack.questions.map((q, i) => <div key={q.key}><dt>{q.label}</dt><dd>{values[q.key]?.trim() || (q.key === 'application_email' ? applicationEmail || 'Not supplied yet' : 'Not supplied yet')}</dd><button type="button" onClick={() => { setReturnToReview(true); setIndex(i) }}>Edit</button></div>)}</dl>
      <p className="guided-later"><strong>Needed later only:</strong> {pack.later}</p>
      <div className="guided-nav"><button type="button" className="guided-back" onClick={() => setIndex(pack.questions.length - 1)}>Back</button><button type="button" className="cmd-approve guided-next" disabled={busy || answered < required} aria-busy={Boolean(busy)} onClick={onComplete}>{busy ? 'Saving your brief...' : completeLabel}</button></div>
    </>}
  </div>
}

function StartPage({ offer, currencyNote, onNavigate, account }: { offer: Offer; currencyNote: string; onNavigate: (hash: string) => void; account?: { email: string; name?: string } }) {
  const script = INTAKE[offer.slug] || INTAKE['job-application-operator']
  const draftKey = `drp_intake_${account ? 'app' : 'public'}_${offer.slug}`
  const draft = (() => { try { return JSON.parse(sessionStorage.getItem(draftKey) || 'null') || {} } catch { return {} } })()
  const [step, setStep] = useState(() => Math.min(8, Math.max(0, Number(draft.step) || 0)))
  const [answers, setAnswers] = useState<{ goal: string; readiness: string; volume: string; notes: string; name: string; email: string }>({ goal: '', readiness: '', volume: '', notes: '', name: account?.name || '', email: account?.email || '', ...(draft.answers || {}), ...(account ? { email: account.email, name: draft.answers?.name || account.name || '' } : {}) })
  const purchasableScopes = (offer.scopes?.length ? offer.scopes : offer.windows || []).filter((scope) => scope.purchasable)
  const [scopeId, setScopeId] = useState(() => { const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] || window.location.search).get('scope'); return purchasableScopes.some((scope) => scope.id === fromUrl) ? fromUrl : purchasableScopes.some((scope) => scope.id === draft.scopeId) ? draft.scopeId : offer.defaultScopeId || purchasableScopes[0]?.id || '' })
  const selectedScope = purchasableScopes.find((scope) => scope.id === scopeId) || purchasableScopes[0]
  const windowDays = selectedScope?.days || 7
  const [inputPack, setInputPack] = useState<Record<string, string>>(draft.inputPack || {})
  const [idempotencyKey] = useState(() => draft.idempotencyKey || (crypto.randomUUID ? crypto.randomUUID() : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`))
  useEffect(() => { try { sessionStorage.setItem(draftKey, JSON.stringify({ step, answers, scopeId, windowDays, inputPack, idempotencyKey })) } catch { /* storage unavailable */ } }, [draftKey, step, answers, scopeId, windowDays, inputPack, idempotencyKey])
  useEffect(() => { setInputPack((pack) => ({ ...pack, ...(offer.slug === 'scholarship-operator' && !pack.study_level && answers.goal ? { study_level: answers.goal } : {}), ...(offer.slug === 'job-application-operator' && !pack.target_location && /remote|local/i.test(answers.goal) ? { target_location: answers.goal } : {}) })) }, [answers.goal, offer.slug])
  const [brief, setBrief] = useState<any>(null)
  const [consent, setConsent] = useState(false); const [marketingConsent, setMarketingConsent] = useState(false)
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
  const dueDisplay = promo?.ok ? promo.depositDisplay : selectedWindow?.display || offer.depositDisplay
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
      const response = await fetch(api('/api/executions/checkout'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ slug: offer.slug, scopeId, windowDays, inputPack: { access_mode: selectedScope?.accessMode, ...inputPack }, name: answers.name, email: account?.email || answers.email, business: `${answers.name} pursuit`, role: '', listSize: answers.volume, details, consent, marketingConsent, promoCode: promoCode || undefined, source: account ? 'app_marketplace' : 'public', attributionRef: attributionRef() || undefined, attributionSource: attributionRef() ? 'share' : undefined, idempotencyKey }) })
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
    <div className="execution-detail-head start-head"><h1>Start<br /><em>{offer.name}.</em></h1><p>From {purchasableScopes[0]?.display || offer.pilotDisplay}. Choose a scope, complete the brief once, confirm, then pay. Clock starts after payment and complete accepted brief.{account ? ` This order will be added to ${account.email}.` : ''}</p></div>
    <section className="chat-intake" aria-label="Conversational intake">
      <div className="chat-progress"><i style={{ width: `${Math.min(100, (((account && step === 8 ? 6 : step) + 1) / total) * 100)}%` }} /></div>
      {step === 0 && <><h2 className="chat-q">{script.goalQ}</h2><p className="chat-help">Tap one. You can add detail later.</p>{choices(script.goals, 'goal')}</>}
      {step === 1 && <><h2 className="chat-q">{script.readyQ}</h2><p className="chat-help">Honest answer, AI agent adapts.</p>{choices(script.ready, 'readiness')}</>}
      {step === 2 && <><h2 className="chat-q">{script.volumeQ}</h2><p className="chat-help">Your AI agent works daily inside the window.</p>{choices(script.volumes, 'volume')}</>}
      {step === 3 && <><h2 className="chat-q">Anything the AI agent must know?</h2><p className="chat-help">Optional. {script.example}</p><div className="chat-input"><textarea value={answers.notes} onChange={(e) => setAnswers((a) => ({ ...a, notes: e.target.value }))} placeholder={script.example} rows={4} /><div className="chat-nav"><button className="button button-dark" onClick={() => setStep(4)}>{answers.notes.trim() ? 'Continue to input pack' : 'Skip to input pack'}</button></div></div></>}
      {step === 4 && <><h2 className="chat-q">Tell your AI agent where to start.</h2><p className="chat-help">Only the minimum needed to unlock research. Documents and sensitive files come later, only if a specific pursuit needs them.</p><GuidedInputPack slug={offer.slug} values={{ ...inputPack, ...(offer.slug === 'scholarship-operator' && !inputPack.study_level ? { study_level: answers.goal } : {}), ...(offer.slug === 'job-application-operator' && !inputPack.target_location && /remote|local/i.test(answers.goal) ? { target_location: answers.goal } : {}) }} onChange={setInputPack} onComplete={() => setStep(5)} completeLabel="Brief ready, choose scope" supplied={account ? `${account.name || 'Your account'} · ${account.email}` : answers.email || undefined} applicationEmail={account?.email || answers.email || undefined} onBack={() => setStep(3)} /></>}
      {step === 5 && <><h2 className="chat-q">Choose your scope.</h2><p className="chat-help">{offer.capText} Caps are ceilings, not quotas. {offer.clockPolicy}</p><div className="window-choices scope-choices">{purchasableScopes.map((scope) => <button type="button" key={scope.id} className={scopeId === scope.id ? 'selected' : ''} aria-pressed={scopeId === scope.id} onClick={() => { setScopeId(scope.id); if (account) { setStep(8); void parseBrief() } else setStep(6) }}><strong>{scope.pilot ? 'Pilot · ' : scope.upsell ? 'Upsell · ' : ''}{scope.name}</strong><span>{scope.display}</span><small>{scope.deliverable} {scope.days} day execution window · {capLine(scope.caps)}</small></button>)}</div></>}
      {step === 6 && <><h2 className="chat-q">What is your name?</h2><p className="chat-help">The name that approves the work.</p><div className="chat-input"><input value={answers.name} onChange={(e) => setAnswers((a) => ({ ...a, name: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter' && answers.name.trim().length >= 2) setStep(7) }} autoComplete="name" placeholder="Your full name" /><div className="chat-nav"><button className="button button-dark" disabled={answers.name.trim().length < 2} onClick={() => setStep(7)}>Continue</button></div></div></>}
      {step === 7 && <><h2 className="chat-q">Where do we send your dashboard link?</h2><p className="chat-help">Order confirmation, create-password link and login codes go to this email.</p><div className="chat-input"><input type="email" value={answers.email} onChange={(e) => setAnswers((a) => ({ ...a, email: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(answers.email)) { setStep(8); void parseBrief() } }} autoComplete="email" placeholder="you@example.com" /><div className="chat-nav"><button className="button button-dark" disabled={!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(answers.email)} onClick={() => { setStep(8); void parseBrief() }}>See my summary</button></div></div></>}
      {step === 8 && <><p className="confirm-kicker">Check before you pay</p><h2 className="chat-q">Confirm this is exactly what you want.</h2>
        <div className="chat-summary confirm-summary">
          <div className="confirm-operator"><span>{offer.category || 'Execution'}</span><h3>{offer.name}</h3></div>
          <dl>
            <div><dt>Your pursuit</dt><dd>{answers.goal}</dd></div>
            <div><dt>Starting point</dt><dd>{answers.readiness}</dd></div>
            <div><dt>Pace</dt><dd>{answers.volume}</dd></div>
            {answers.notes.trim() && <div><dt>AI agent must know</dt><dd>{answers.notes.trim()}</dd></div>}
            <div><dt>Name</dt><dd>{answers.name}</dd></div>
            <div><dt>{account ? 'Account email' : 'Dashboard email'}</dt><dd>{account?.email || answers.email}</dd></div>
            <div><dt>Scope</dt><dd>{selectedScope?.name}</dd></div><div><dt>Deliverable</dt><dd>{selectedScope?.deliverable}</dd></div><div><dt>Execution window</dt><dd>{windowDays} days, clock after payment and complete accepted brief</dd></div><div><dt>Caps</dt><dd>{capLine(selectedScope?.caps)}</dd></div><div><dt>Access mode</dt><dd>{offer.accessModes?.find((mode) => mode.id === (inputPack.access_mode || selectedScope?.accessMode))?.label || selectedScope?.accessMode}</dd></div><div><dt>Input pack</dt><dd>Complete</dd></div>
            <div className="confirm-total"><dt>Due today</dt><dd>{priceKnown ? dueDisplay : <Sk className="sk-inline" />}{promo?.ok ? ` (promo saves ${promo.discountDisplay})` : ''}</dd></div>
          </dl>
          <p className="confirm-brief"><span>Brief for your AI agent</span>{brief?.summary || [answers.goal, answers.readiness, answers.volume, answers.notes].filter(Boolean).join('. ')}</p>
        </div>
        <div className="confirm-next"><strong>What happens next</strong><ol>
          <li>You pay {priceKnown ? dueDisplay : 'the amount above'} for {selectedScope?.name}. The {windowDays}-day clock starts after payment and complete accepted brief. {offer.lowSupplyPolicy}</li>
          {account ? <>
            <li>Payment returns to your signed-in dashboard at <strong>app.dropimus.com</strong>. No new password is needed.</li>
            <li>This scope is added to <strong>{account.email}</strong> beside your existing pursuits.</li>
          </> : <>
            <li>After payment is verified, your order confirmation email is sent to <strong>{answers.email}</strong> with a create-password link.</li>
            <li>Create your password from that email, then log in at <strong>app.dropimus.com</strong> with the same email and password.</li>
          </>}
          <li>AI agent activity, approvals, evidence and downloads live in that dashboard. Email only notifies you; proof is not sent by email.</li>
        </ol></div>
        <label className={`execution-consent${consent ? ' checked' : ''}${consentError && !consent ? ' consent-error' : ''}`}><input ref={consentRef} type="checkbox" checked={consent} aria-invalid={consentError && !consent} onChange={(e) => { setConsent(e.target.checked); if (e.target.checked) setConsentError(false) }} /><span>I approve this brief and the approval gate. Nothing sends or submits in my name until I approve the exact batch. Public no-login items may be agent-submitted only where destination terms permit it. Account-based and restricted identity items pause for me to sign in or complete the restricted step. Never share a password or code. An approved external operator may process only documents linked to this order.</span></label><label className={`execution-consent${marketingConsent ? ' checked' : ''}`}><input type="checkbox" checked={marketingConsent} onChange={(e) => setMarketingConsent(e.target.checked)} /><span>Optional: send me marketing updates. Separate from this execution.</span></label>{consentError && !consent && <p className="consent-helper" role="alert">Tick the approval above, then pay. One tap, nothing sends without your later approval.</p>}
        <p className="intake-note">By paying you agree to the <a href="https://dropimus.com/terms" target="_blank" rel="noopener noreferrer">terms</a> and <a href="https://dropimus.com/privacy" target="_blank" rel="noopener noreferrer">privacy policy</a>. No result is guaranteed; you buy execution, approval and evidence.</p>
        <details ref={promoDetailsRef} className="promo-details" open={Boolean(promoCode && promo && !promo.ok)}><summary>Have a promo code?</summary><label>Promo code<input ref={promoRef} value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="Enter code" autoComplete="off" /></label>{promoCode && <p role="status">{promo?.ok ? `Promo applied. Due today ${promo.depositDisplay}.` : promo ? 'That code is not valid for this execution. Clear it to pay the normal price.' : <Sk className="sk-inline" />}</p>}{promoCode && <button type="button" className="button button-quiet" onClick={() => { setPromoCode(''); setPromo(null); try { localStorage.removeItem('drp_promo'); localStorage.removeItem('vo_promo'); localStorage.removeItem('drp_promo_saved_at') } catch { /* storage unavailable */ } }}>Clear promo code</button>}</details>
        {state.type === 'loading' ? <div className="sk-card" aria-busy="true" aria-label="Checkout"><Sk className="sk-line sk-w-55" /><Sk className="sk-line sk-w-80" /></div> : state.message && <p className={`execution-message ${state.type}`} role={state.type === 'error' ? 'alert' : 'status'}>{state.message}</p>}
        {checkoutRetry && state.type === 'error' && <div className="chat-nav"><button className="button button-dark" disabled={Boolean(checkoutAction)} onClick={retryCheckout}>{'Retry checkout'}{checkoutAction === 'retry' && <BusySkeleton />}</button><a className="button button-quiet" href={account ? `#/dashboard/marketplace/status?id=${checkoutRetry.id}&token=${checkoutRetry.token}` : `#/status?id=${checkoutRetry.id}&token=${checkoutRetry.token}`}>Finish payment</a></div>}
        <div className="chat-nav confirm-actions"><button className="button button-dark" disabled={!priceKnown || Boolean(checkoutAction)} aria-describedby={!consent ? 'pay-consent-hint' : undefined} onClick={submit}>{priceKnown ? `Pay ${dueDisplay} for ${selectedScope?.name || 'scope'}` : 'Pay for scope'}{checkoutAction === 'pay' && <BusySkeleton />}</button><button className="button button-quiet" disabled={Boolean(checkoutAction)} onClick={() => { setConsent(false); setBrief(null); setStep(0) }}>Change my answers</button></div>
        {!consent && <p className="consent-helper" id="pay-consent-hint">Tick approval above to pay.</p>}<p className="intake-note">{currencyNote}</p></>}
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
    const timer = setInterval(() => { void load(true) }, 15000)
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
        ? <p className="execution-lede">{inApp ? (waitingInputPack ? 'Complete brief to start.' : 'Approvals and evidence live here.') : <>Your account is ready. Log in at <strong>app.dropimus.com</strong> with your email and password{waitingInputPack ? ', then open Pursuit to complete the missing input pack' : ''}. AI agent activity, approvals, evidence and files live in that dashboard. Email only notifies you.</>}</p>
        : setup.confirmationEmailSent
          ? <p className="execution-lede">Your order confirmation email was sent to <strong>{setup.email}</strong> with a create-password link. Open that email, create your password, then log in at <strong>app.dropimus.com</strong> with the same email and password. AI agent activity, approvals, evidence and files live in that dashboard. Email only notifies you; proof is not sent by email.</p>
          : <p className="execution-lede">Check <strong>{setup.email}</strong> for your order confirmation email with a create-password link, then log in at <strong>app.dropimus.com</strong>. If it has not arrived, use an email login code there instead. AI agent activity, approvals, evidence and files live in that dashboard. Email only notifies you.</p>}
      <div className="execution-actions">{inApp ? <><a className="button button-dark" href={waitingInputPack ? "#/dashboard/pursuit" : "#/dashboard/overview"}>{waitingInputPack ? "Complete brief" : "Open Overview"}</a><a className="button button-quiet" href="#/dashboard/marketplace">Buy more executions</a></> : <a className="button button-dark" href={waitingInputPack ? "https://app.dropimus.com/#/dashboard/pursuit" : "https://app.dropimus.com/"}>{waitingInputPack ? "Log in and complete brief" : "Log in to dashboard"}</a>}</div>
    </> : <>
      <p className="execution-lede">{inApp ? 'This order is saved in your account and unpaid. Nothing has been charged and work has not started. Pay now and payment returns to this dashboard.' : <>This order is saved and unpaid. Nothing has been charged and work has not started. After payment is verified, your order confirmation email will be sent to your checkout email with a create-password link. Create your password, then log in at <strong>app.dropimus.com</strong>. AI agent activity, approvals, evidence and files live in that dashboard. Email only notifies you.</>}</p>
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
    if (password.length < 8) { setError('Use a password of at least 8 characters.'); return }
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
    <p className="execution-lede">This password logs you in at <strong>app.dropimus.com</strong> with your checkout email. AI agent activity, approvals, evidence and files live in that dashboard.</p>
    <form className="auth-form" onSubmit={(e) => void submit(e)} noValidate>
      <PasswordInput label="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus disabled={busy || Boolean(success)} />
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
    <div><small>AI agent status</small><b>{state.label}</b><p>{state.detail}</p>{ago && <StatusPill tone="muted" size="compact" className="cmd-operator-ago"><CmdIcon name="clock" />{ago}</StatusPill>}</div>
  </div>
}

type NeedsField = { label: string; question: string; kind: 'upload' | 'text' }
function needsLabel(q: string): string {
  const t = q.toLowerCase()
  if (/stack|languages|frameworks/.test(t)) return 'Primary stack'
  if (/countr|region|authorised|authorized|work remotely/.test(t)) return 'Countries you can work from'
  if (/salary|contract/.test(t)) return 'Salary and contract type'
  if (/notice|start date/.test(t)) return 'Notice period and start date'
  if (/exclude|companies|role types/.test(t)) return 'Exclusions'
  if (/cv|resume/.test(t)) return 'CV and profile links'
  if (/english|language test|ielts|toefl/.test(t)) return 'English test'
  if (/funded|funding|partial/.test(t)) return 'Funding level'
  if (/grade|cgpa|qualification/.test(t)) return 'Qualification and grade'
  if (/bachelor|masters|study level/.test(t)) return 'Study level'
  const clean = q.replace(/^(your|the|any)\s+/i, '').split(/[.,(]/)[0].trim()
  return clean.length > 42 ? clean.slice(0, 42).trim() + '...' : clean.charAt(0).toUpperCase() + clean.slice(1)
}
function parseNeedsInfo(note: string): { why: string; outro: string; fields: NeedsField[] } {
  const text = String(note || '').trim().replace(/\s+/g, ' ')
  const parts = text.split(/(?:^|\s)(?:\(\d+\)|\d+\))\s*/).map((part) => part.trim()).filter(Boolean)
  if (parts.length < 3) {
    const wantsCv = /\bcv\b|resume|upload/i.test(text)
    return { why: '', outro: '', fields: [{ label: wantsCv ? 'CV and profile links' : 'Missing detail', question: text || 'Send the missing detail.', kind: wantsCv ? 'upload' : 'text' }] }
  }
  let why = parts[0].replace(/also confirm:?$/i, '').replace(/please confirm:?$/i, '').trim()
  let questions = parts.slice(1)
  let outro = ''
  const lastQ = questions[questions.length - 1]
  const outroMatch = lastQ.match(/^(.*?)\.\s+((?:Once|After|Then|I will|Your AI agent will)\b.*)$/i)
  if (outroMatch) { questions[questions.length - 1] = outroMatch[1].trim(); outro = outroMatch[2].trim() }
  const fields: NeedsField[] = []
  if (/\bcv\b|resume|upload/i.test(why)) {
    fields.push({ label: 'CV and profile links', question: 'Upload your current CV, or paste LinkedIn, GitHub or portfolio links. Applications use only your real employers, dates, stack and metrics.', kind: 'upload' })
    why = why.replace(/please upload[^.]*\./i, '').trim()
  }
  for (const q of questions) fields.push({ label: needsLabel(q), question: q.replace(/\.$/, '') + '.', kind: 'text' })
  return { why, outro, fields }
}
function attachedDocumentNames(docs: any[]): string[] {
  const seen = new Set<string>(); const names: string[] = []
  for (const doc of Array.isArray(docs) ? docs : []) {
    const name = String(doc?.fileName || 'document').trim() || 'document'
    const identity = String(doc?.contentSha256 || '').trim().toLowerCase() || `${name.toLowerCase()}|${Number(doc?.fileSizeBytes || 0)}`
    if (seen.has(identity) || seen.has(`name:${name.toLowerCase()}`)) continue
    seen.add(identity); seen.add(`name:${name.toLowerCase()}`); names.push(name)
  }
  return names
}
function NeedsInfoForm({ entry, busy, onSend, onUpload }: { entry: any; busy: boolean; onSend: (message: string) => void; onUpload?: (file: File, progress: (percent: number) => void) => Promise<string> }) {
  const { why, outro, fields } = parseNeedsInfo(entry.operatorNote || '')
  const storageKey = `drp_needs_info_${entry.id}`
  const [answers, setAnswers] = useState<string[]>(() => { try { const saved = JSON.parse(localStorage.getItem(storageKey) || '[]'); return fields.map((_, i) => saved[i] || '') } catch { return fields.map(() => '') } })
  const [uploadState, setUploadState] = useState<{ name: string; percent: number; error: string }>({ name: '', percent: 0, error: '' })
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(answers)) } catch { /* storage unavailable */ } }, [answers, storageKey])
  const answered = fields.filter((f, i) => answers[i]?.trim().length > 0).length
  const complete = answered === fields.length
  const send = () => { const message = fields.map((f, i) => `${i + 1}. ${f.label}\n${answers[i] || ''}`).join('\n\n'); try { localStorage.removeItem(storageKey) } catch { /* ignore */ } onSend(message) }
  const pickFile = async (file: File | undefined, index: number) => {
    if (!file || !onUpload) return
    setUploadState({ name: file.name, percent: 0, error: '' })
    try {
      const result = await onUpload(file, (percent) => setUploadState((cur) => ({ ...cur, percent })))
      setAnswers((all) => all.map((a, i) => i === index ? [a.trim(), result].filter(Boolean).join('\n') : a))
      setUploadState({ name: file.name, percent: 100, error: '' })
    } catch (error) { setUploadState({ name: file.name, percent: 0, error: error instanceof Error ? error.message : 'Upload failed. Retry.' }) }
  }
  return <div className="needs-info-flow">
    {why && <p className="needs-info-why-line">{why}</p>}
    <p className="needs-info-progress">{answered} of {fields.length} answered · Saved on this device</p>
    {entry.linkableDocuments?.length > 0 && <div className="needs-info-attached" role="status"><p><strong>Documents on another pursuit.</strong> Link only what this pursuit needs: {entry.linkableDocuments.map((doc: any) => <button key={doc.id} type="button" className="button button-quiet" onClick={async () => { await fetch(api('/api/executions/account/document-link'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ documentId: doc.id, orderId: entry.id }) }); window.location.reload() }}>Link {doc.fileName}</button>)}</p></div>}{attachedDocumentNames(entry.inputDocuments).length > 0 && <div className="needs-info-attached" role="status"><span aria-hidden="true">✓</span><p><strong>Already attached.</strong> {attachedDocumentNames(entry.inputDocuments).join(', ')} · No re-upload needed.</p></div>}
    <ol className="needs-info-fields">
      {fields.map((field, i) => <li key={i} className={answers[i]?.trim() ? 'done' : ''}>
        <span className="needs-info-num" aria-hidden="true">{i + 1}</span>
        <div>
          <label htmlFor={`needs-${entry.id}-${i}`}>{field.label}</label>
          <p>{field.question}</p>
          {field.kind === 'upload' && onUpload && <label className="needs-info-upload">
            <input type="file" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg" onChange={(event) => void pickFile(event.target.files?.[0], i)} />
            <span>{uploadState.percent === 100 ? `Uploaded ${uploadState.name}` : uploadState.error ? `Retry upload: ${uploadState.name}` : uploadState.name ? `Uploading ${uploadState.name} ${uploadState.percent}%` : 'Upload CV'}</span>
          </label>}
          {field.kind === 'upload' && !onUpload && <p className="needs-info-upload-note">Upload opens after payment is verified. Paste links below for now.</p>}
          {uploadState.error && field.kind === 'upload' && <p role="alert" className="needs-info-error">{uploadState.error}</p>}
          <textarea id={`needs-${entry.id}-${i}`} value={answers[i] || ''} onChange={(event) => setAnswers((all) => all.map((a, j) => j === i ? event.target.value : a))} rows={field.kind === 'upload' ? 2 : 2} placeholder={field.kind === 'upload' ? 'Or paste LinkedIn, GitHub or portfolio links' : 'Short answer is fine'} />
        </div>
      </li>)}
    </ol>
    {outro && <p className="needs-info-outro">{outro}</p>}
    <div className="needs-info-actions">
      <button type="button" className="cmd-approve" disabled={busy || !complete} onClick={send}>{busy ? 'Sending' : complete ? 'Send answers to AI agent' : `Answer ${fields.length - answered} more`}</button>
    </div>
  </div>
}

function DashboardPage({ page, offers, currencyNote, marketplaceRoute, onNavigate }: { page: DashboardPageId; offers: Offer[]; currencyNote: string; marketplaceRoute: { kind: 'catalog' | 'detail' | 'start' | 'status'; slug?: string }; onNavigate: (hash: string) => void }) {
  const [account, setAccount] = useState<any>(null); const [orders, setOrders] = useState<any[]>([]); const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [loadError, setLoadError] = useState(''); const [deciding, setDeciding] = useState('')
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({})
  const [needsInfoReplies, setNeedsInfoReplies] = useState<Record<string, string>>({})
  const [renewalConfirm, setRenewalConfirm] = useState(''); const [renewing, setRenewing] = useState(''); const [authAction, setAuthAction] = useState<'password' | 'code-request' | 'code-verify' | ''>(''); const [packDrafts, setPackDrafts] = useState<Record<string, Record<string, string>>>(() => { try { return JSON.parse(localStorage.getItem('drp_pursuit_drafts') || '{}') } catch { return {} } }); useEffect(() => { try { localStorage.setItem('drp_pursuit_drafts', JSON.stringify(packDrafts)) } catch { /* storage unavailable */ } }, [packDrafts]); const [packAction, setPackAction] = useState(''); const [packError, setPackError] = useState(''); const [packNotice, setPackNotice] = useState<{ type: 'success' | 'error'; orderId: string; title: string; detail: string; nextLabel?: string; nextHref?: string; payOrderId?: string } | null>(null); const [payAction, setPayAction] = useState(''); const [renewError, setRenewError] = useState(''); const [loginMode, setLoginMode] = useState<'password' | 'code'>('password'); const [code, setCode] = useState(''); const [codeSent, setCodeSent] = useState(''); const [selectedPursuitId, setSelectedPursuitId] = useState(() => { try { return localStorage.getItem('drp_selected_pursuit') || '' } catch { return '' } }); const [lastSavedPursuitId, setLastSavedPursuitId] = useState(''); const [currentPassword, setCurrentPassword] = useState(''); const [newPassword, setNewPassword] = useState(''); const [accountAction, setAccountAction] = useState(''); const [accountMessage, setAccountMessage] = useState('')
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>('pending'); const [overviewFilter, setOverviewFilter] = useState<'all'|'action'|'working'|'brief'>('all'); const [overviewQuery, setOverviewQuery] = useState(''); const [overviewSearchOpen, setOverviewSearchOpen] = useState(false); const overviewSearchRef = useRef<HTMLInputElement>(null); const [overviewType, setOverviewType] = useState('')
  const [approvalQuery, setApprovalQuery] = useState('')
  const [approvalPursuitId, setApprovalPursuitId] = useState('')
  const [approvalHistoryOpen, setApprovalHistoryOpen] = useState(false); const [approvalReauth, setApprovalReauth] = useState<{ entryId: string; method: 'password' | 'email_code'; password: string; code: string; message: string; busy: string }>({ entryId: '', method: 'password', password: '', code: '', message: '', busy: '' }); const [briefFocus, setBriefFocus] = useState<{ orderId: string; field: string; nonce: number }>({ orderId: '', field: '', nonce: 0 })
  const [toastPaused, setToastPaused] = useState(false); const [approvalCodeCooldowns, setApprovalCodeCooldowns] = useState<Record<string, number>>({}); const [approvalCodeNow, setApprovalCodeNow] = useState(Date.now())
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
  useEffect(() => { if (!Object.values(approvalCodeCooldowns).some((until) => until > Date.now())) return; const timer = window.setInterval(() => setApprovalCodeNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [approvalCodeCooldowns])
  useEffect(() => { if (!packNotice || toastPaused) return; const timer = window.setTimeout(() => setPackNotice(null), packNotice.type === 'error' ? 8000 : 5000); return () => window.clearTimeout(timer) }, [packNotice, toastPaused])
  useEffect(() => { try { if (selectedPursuitId) localStorage.setItem('drp_selected_pursuit', selectedPursuitId) } catch { /* storage unavailable */ } }, [selectedPursuitId])
  const load = async (silent = false) => { if (!silent) setLoading(true); try { const response = await fetch(api('/api/executions/account/me'), { credentials: 'include' }); const data = await response.json().catch(() => ({})); if (response.ok && data.ok) { setAccount(data.account); setOrders(data.orders || []); setLoadError('') } else if (response.status === 401) { setAccount((current: any) => { if (current) setError('Your session expired. Log in again to continue.'); return null }); setOrders([]); setLoadError('') } else setLoadError('Your dashboard could not load. Check your connection and try again.') } catch { setLoadError('Your dashboard could not load. Check your connection and try again.') } finally { if (!silent) setLoading(false) } }
  useEffect(() => { void load() }, [])
  useEffect(() => { window.dispatchEvent(new CustomEvent('dropimus-auth', { detail: account ? true : loading ? null : false })) }, [account, loading])
  useEffect(() => { const count = orders.filter((o) => o.status === 'awaiting_approval' || o.status === 'needs_info').length; window.dispatchEvent(new CustomEvent('dropimus-approvals', { detail: count })) }, [orders])
  useEffect(() => { if (!loading) { window.scrollTo(0, 0); requestAnimationFrame(() => window.scrollTo(0, 0)) } }, [loading, account?.email])
  useEffect(() => { if (!account) return; const tick = () => { if (!document.hidden) void load(true) }; const timer = setInterval(tick, 15000); window.addEventListener('focus', tick); document.addEventListener('visibilitychange', tick); return () => { clearInterval(timer); window.removeEventListener('focus', tick); document.removeEventListener('visibilitychange', tick) } }, [account?.email])
  // Pin the pursuit the buyer is looking at. Ranking must never swap
  // the page to a different incomplete duplicate after a brief save.
  // This hook must stay above every early return: below them it changed
  // hook count when the account loaded and blanked the dashboard.
  useEffect(() => {
    if (!orders.length || orders.some((o) => o.id === selectedPursuitId)) return
    setSelectedPursuitId([...orders].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0].id)
  }, [orders, selectedPursuitId])
  const login = async (event: FormEvent) => { event.preventDefault(); if (authAction) return; setAuthAction('password'); try { const response = await fetch(api('/api/executions/account/login'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ email, password }) }); const data = await response.json(); if (!response.ok || !data.ok) { setError(data.error || 'Invalid email or password.'); return } setAccount(data.account); setOrders(data.orders || []); setError('') } finally { setAuthAction('') } }
  const requestCode = async () => { if (authAction) return; setAuthAction('code-request'); setCodeSent('Sending your login code...'); try { const response = await fetch(api('/api/executions/account/code/request'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ email }), signal: AbortSignal.timeout(15000) }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || `Login code failed (HTTP ${response.status}).`); setCodeSent(data.emailConfigured === false ? 'Email sending is not configured yet. Use your password, or the create-password link in your order confirmation email.' : (data.message || 'Code sent. Check your email.')) } catch (e) { setCodeSent(e instanceof Error ? e.message : 'Login code failed. Try again.') } finally { setAuthAction('') } }
  const verifyCode = async (event: FormEvent) => { event.preventDefault(); if (authAction) return; setAuthAction('code-verify'); try { const response = await fetch(api('/api/executions/account/code/verify'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ email, code }) }); const data = await response.json(); if (!response.ok || !data.ok) { setError(data.error || 'Code invalid or expired.'); return } setAccount(data.account); setOrders(data.orders || []); setError('') } finally { setAuthAction('') } }
  const renew = async (id: string, windowDays = 7, scopeId?: string) => { if (renewing) return; setRenewing(`${id}:${scopeId || windowDays}`); setRenewError(''); try { const response = await fetch(api('/api/executions/account/renew'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id, windowDays, scopeId }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) throw new Error(data.error || 'Renewal checkout could not start. Nothing was charged.'); if (data.checkout_url) { window.location.href = data.checkout_url; return } await load(true) } catch (e) { setRenewError(e instanceof Error ? e.message : 'Renewal checkout could not start. Nothing was charged.') } finally { setRenewing('') } }
  const briefValues = (entry: any) => { const merged = { ...(entry.inputPack || {}) }; for (const [key, value] of Object.entries(packDrafts[entry.id] || {})) if (String(value || '').trim()) merged[key] = value; return merged }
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
        ? { type: 'success', orderId: entry.id, title: 'Brief saved. Work can start.', detail: 'You are staying on this pursuit. Nothing sends without your approval.', nextLabel: 'Open Activity', nextHref: '#/dashboard/activity' }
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
        if (!confirmResponse.ok || !confirmData.ok) throw new Error(confirmData.error || 'Your document reached storage but could not be confirmed for your AI agent. Retry.')
        onProgress(100)
        return `Uploaded document: ${file.name} (private R2 key: ${data.storageKey})`
      } catch (error) { lastError = error instanceof Error ? error.message : lastError }
    }
    throw new Error(lastError)
  }
  const changePassword = async (event: FormEvent) => { event.preventDefault(); if (accountAction) return; setAccountAction('password'); setAccountMessage(''); try { const response = await fetch(api('/api/executions/account/password'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ currentPassword, newPassword }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) throw new Error(data.error || 'Password could not be changed.'); setCurrentPassword(''); setNewPassword(''); setAccountMessage('Password changed. Other sessions were signed out.') } catch (e) { setAccountMessage(e instanceof Error ? e.message : 'Password could not be changed.') } finally { setAccountAction('') } }
  const revokeSessions = async () => { if (accountAction) return; setAccountAction('sessions'); setAccountMessage(''); try { const response = await fetch(api('/api/executions/account/sessions/revoke'), { method: 'POST', credentials: 'include', headers: { 'x-dropimus-buyer': '1' } }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) throw new Error(data.error || 'Sessions could not be revoked.'); setAccountMessage('All sessions revoked. Log in again.') ; setAccount(null); setOrders([]) } catch (e) { setAccountMessage(e instanceof Error ? e.message : 'Sessions could not be revoked.') } finally { setAccountAction('') } }
  const logout = async () => { await fetch(api('/api/executions/account/logout'), { method: 'POST', credentials: 'include', headers: { 'x-dropimus-buyer': '1' } }); setAccount(null); setOrders([]) }
  const downloadStored = async (proofId: string) => { const response = await fetch(api('/api/executions/account/document-download'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ proofId }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) { setError(data.error || 'Stored file could not be opened.'); return } window.open(data.downloadUrl, '_blank', 'noopener,noreferrer') }
  const resetScope = async (id: string) => { if (deciding) return; setDeciding(id + 'reset'); try { const response = await fetch(api('/api/executions/account/scope-reset'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id, confirm: true }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) { setError(data.error || 'Scope could not be reset.'); return } setOrders(data.orders || []); setError('') } finally { setDeciding('') } }
  const decide = async (entry: any, decision: string, reauthToken = '') => { if (deciding) return false; const id = entry.id; const batch = entry.currentBatch || entry.preparedBatch; const reason = decision === 'reject' ? (rejectReasons[id] || '').trim() : ''; if (decision === 'reject' && reason.length < 3) { setError('Tell your AI agent what to change before rejecting this batch.'); return false } setDeciding(id + decision); try { const response = await fetch(api('/api/executions/account/decide'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id, decision, reason, batchId: batch?.id, itemsHash: batch?.itemsHash, reauthToken: reauthToken || undefined }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok) { setError(data.error || 'Could not record decision.'); return false } setOrders(data.orders || []); setError(''); setApprovalReauth({ entryId: '', method: 'password', password: '', code: '', message: '', busy: '' }); setPackNotice({ type: 'success', orderId: id, title: decision === 'approve' ? 'Approved' : 'Sent back', detail: decision === 'approve' ? 'Your AI agent can send this exact batch.' : 'Your AI agent has your revision notes.' }); return true } finally { setDeciding('') } }
  const approvalBindingBody = (entry: any) => { const batch = entry.currentBatch || entry.preparedBatch; return { id: entry.id, batchId: batch?.id, itemsHash: batch?.itemsHash } }
  const approvalCodeCooldown = (entryId: string) => Math.max(0, Math.ceil(((approvalCodeCooldowns[entryId] || 0) - approvalCodeNow) / 1000))
  const requestApprovalCode = async (entry: any) => { if (approvalReauth.busy || approvalCodeCooldown(entry.id) > 0) return; setApprovalReauth((current) => ({ ...current, entryId: entry.id, method: 'email_code', busy: 'request', message: 'Sending approval code...' })); try { const response = await fetch(api('/api/executions/account/approval-reauth/request'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify(approvalBindingBody(entry)) }); const data = await response.json().catch(() => ({})); const retryAfterSeconds = Math.min(60, Math.max(0, Number(data.retryAfterSeconds) || 0)); if (retryAfterSeconds > 0) { setApprovalCodeNow(Date.now()); setApprovalCodeCooldowns((current) => ({ ...current, [entry.id]: Date.now() + retryAfterSeconds * 1000 })) } if (!response.ok || !data.ok) throw new Error(data.error || 'Approval code could not be sent.'); setApprovalReauth((current) => ({ ...current, busy: '', message: data.message || 'Approval code sent.' })) } catch (e) { setApprovalReauth((current) => ({ ...current, busy: '', message: e instanceof Error ? e.message : 'Approval code could not be sent.' })) } }
  const confirmApproval = async (entry: any) => { if (approvalReauth.busy || deciding) return; const method = approvalReauth.method; if (method === 'password' && approvalReauth.password.length < 1) { setApprovalReauth((current) => ({ ...current, message: 'Enter your password to confirm approval.' })); return } if (method === 'email_code' && !/^\d{6}$/.test(approvalReauth.code.trim())) { setApprovalReauth((current) => ({ ...current, message: 'Enter the 6 digit approval code.' })); return } setApprovalReauth((current) => ({ ...current, busy: 'verify', message: 'Confirming approval...' })); try { const response = await fetch(api('/api/executions/account/approval-reauth/verify'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ ...approvalBindingBody(entry), method, password: method === 'password' ? approvalReauth.password : undefined, code: method === 'email_code' ? approvalReauth.code.trim() : undefined }) }); const data = await response.json().catch(() => ({})); if (!response.ok || !data.ok || !data.reauthToken) throw new Error(data.error || 'Approval confirmation failed. Nothing was approved.'); setApprovalReauth((current) => ({ ...current, busy: '', password: '', code: '', message: 'Confirmed. Approving this exact batch...' })); await decide(entry, 'approve', data.reauthToken) } catch (e) { setApprovalReauth((current) => ({ ...current, busy: '', message: e instanceof Error ? e.message : 'Approval confirmation failed. Nothing was approved.' })) } }
  const decideProfileFact = async (factId: string, decision: string) => { try { const response = await fetch(api('/api/executions/account/profile-fact'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ factId, decision }) }); const data = await response.json(); if (response.ok && data.ok) setOrders(data.orders || []); else setError(data.error || 'Could not record fact decision.') } catch { setError('Could not record fact decision.') } }
  const sendNeedsInfo = async (entry: any, provided?: string) => { const message = (provided || needsInfoReplies[entry.id] || '').trim(); if (message.length < 3 || deciding) return; setDeciding(entry.id + 'message'); try { const response = await fetch(api('/api/executions/account/message'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ id: entry.id, message }) }); const data = await response.json(); if (!response.ok || !data.ok) { setError(data.error || 'Could not send your reply.'); return } setOrders(data.orders || []); setNeedsInfoReplies((current) => ({ ...current, [entry.id]: '' })); setError(''); setPackNotice({ type: 'success', orderId: entry.id, title: 'Sent', detail: 'Your AI agent has your details.' }) } finally { setDeciding('') } }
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
      <p className="login-identity-copy">Approvals, evidence and activity live here. Email only notifies you.</p>
      <ul className="login-records">
        <li><CmdIcon name="shield" /><span><b>Approvals</b><small>Nothing sends without you</small></span></li>
        <li><CmdIcon name="doc" /><span><b>Evidence</b><small>Files you can inspect and keep</small></span></li>
        <li><CmdIcon name="activity" /><span><b>Activity</b><small>Every recorded step, in order</small></span></li>
      </ul>
    </section>
    <section className="login-panel" aria-label="Log in">
      <div className="login-panel-head">
        <p>{page === 'approvals' ? 'Sign-in required' : 'Welcome back'}</p>
        <h2>{page === 'approvals' ? 'Sign in to approve' : 'Log in to your dashboard'}</h2>
        <span>{page === 'approvals' ? 'Approval needs your signed-in session, so only you can authorise work in your name. Use the email you paid with, password or email code.' : 'Use the email you paid with.'}</span>
      </div>
      <div className="login-tabs" role="tablist" aria-label="Login method"><button type="button" role="tab" aria-selected={loginMode === 'password'} onClick={() => setLoginMode('password')}>Password</button><button type="button" role="tab" aria-selected={loginMode === 'code'} onClick={() => setLoginMode('code')}>Email code</button></div>
      {loginMode === 'password'
        ? <form className="buyer-auth" onSubmit={login}><label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label><PasswordInput label="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />{error && <p role="alert" className="buyer-error">{error}</p>}<button className="button button-dark" disabled={Boolean(authAction)}>{'Login to dashboard'}{authAction === 'password' && <BusySkeleton />}</button><p>No password yet? Use the confirmation link emailed after payment, or the Email code tab.</p></form>
        : <form className="buyer-auth" onSubmit={verifyCode}><label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></label><button type="button" className="button button-quiet" disabled={!email || Boolean(authAction)} onClick={requestCode}>{'Email me a login code'}{authAction === 'code-request' && <BusySkeleton />}</button>{codeSent && <p role="status">{codeSent}</p>}<label>6 digit code<input value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" required /></label>{error && <p role="alert" className="buyer-error">{error}</p>}
    <button className="button button-dark" disabled={code.length !== 6 || Boolean(authAction)}>{'Login with code'}{authAction === 'code-verify' && <BusySkeleton />}</button><p>Code expires in 10 minutes and works once.</p></form>}
    </section>
  </main>
  const briefComplete = (entry: any) => entry.states?.brief?.complete ?? entry.inputPackStatus === 'complete'
  const orderRank = (entry: any) => entry.status === 'awaiting_approval' ? 0 : entry.status === 'needs_info' ? 1 : ['Successful', 'Free'].includes(entry.paymentStatus) && !briefComplete(entry) ? 2 : ['Successful', 'Free'].includes(entry.paymentStatus) ? 3 : entry.paymentStatus === 'Pending' ? 4 : 5
  const primary = orders.find((entry) => entry.id === selectedPursuitId) || [...orders].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0]
  const nextIncomplete = orders.find((entry) => entry.id !== primary?.id && !briefComplete(entry))
  const missingFields = (entry: any) => (entry.states?.brief?.missing || entry.missingInputPack || []) as string[]
  const stateChips = (entry: any) => { const st = entry.states || { payment: { label: ['Successful', 'Free'].includes(entry.paymentStatus) ? 'Payment verified' : 'Payment pending', verified: ['Successful', 'Free'].includes(entry.paymentStatus) }, brief: { label: briefComplete(entry) ? 'Brief complete' : 'Brief incomplete', complete: briefComplete(entry) }, work: { label: entry.operatorState?.label || humanStatus(entry.status), started: ['agent_working', 'awaiting_approval', 'approved', 'in_delivery', 'proof_ready'].includes(entry.status) } }
    return <div className="cmd-state-chips" aria-label="Payment, brief and work state"><StatusPill tone={st.payment.verified ? 'ok' : 'wait'} size="compact">{st.payment.label}</StatusPill><StatusPill tone={st.brief.complete ? 'ok' : 'wait'} size="compact">{st.brief.label}</StatusPill><StatusPill tone={st.work.started ? 'ok' : 'wait'} size="compact">{st.work.label}</StatusPill></div> }
  const pursuitStates = (entry: any) => { const st = entry.states || {}; return <dl className="cmd-pursuit-states"><div><dt>Payment</dt><dd>{st.payment?.label || humanStatus(entry.paymentStatus)}</dd></div><div><dt>Brief</dt><dd>{briefComplete(entry) ? 'Complete' : `Incomplete, answer ${fieldLabel(missingFields(entry)[0] || 'brief')}`}</dd></div><div><dt>Work</dt><dd>{st.work?.label || humanStatus(entry.status)}</dd></div></dl> }
  const fieldLabel = (field: string) => ({ study_level: 'Study level', intended_field: 'Field', destination_countries: 'Countries', current_qualification: 'Qualification', target_role: 'Target role', target_location: 'Location', experience_context: 'Experience', applicant_type: 'Applicant type', funding_purpose: 'Funding purpose', sector: 'Sector', operating_country: 'Country', service_offered: 'Service', ideal_client: 'Ideal client', target_market: 'Market', ecosystem_preference: 'Ecosystems', participation_profile: 'Participation', region_country: 'Country' } as Record<string, string>)[field] || field.replaceAll('_', ' ')
  const jumpToBriefField = (entry: any, field: string) => { setSelectedPursuitId(entry.id); setBriefFocus({ orderId: entry.id, field, nonce: Date.now() }); if (page !== 'pursuit') window.location.hash = '#/dashboard/pursuit' }
  const missingBrief = (entry: any) => !briefComplete(entry) && missingFields(entry).length ? <div className="cmd-missing-brief"><span>Answer next</span><ul>{missingFields(entry).map((field) => <li key={field}><button type="button" onClick={() => jumpToBriefField(entry, field)} aria-label={`Answer ${fieldLabel(field)}`}>{fieldLabel(field)}</button></li>)}</ul></div> : null
  const allApprovalRecords = approvalRecords(orders)
  const approvalRecordCounts = approvalCounts(allApprovalRecords, orders)
  const pendingCount = approvalRecordCounts.pending
  const pendingActionCount = pendingCount + approvalRecordCounts.needsInfo
  const visibleApprovalHistory = filterApprovalRecords(allApprovalRecords, { filter: approvalFilter === 'pending' ? 'history' : approvalFilter, query: approvalQuery, pursuitId: approvalPursuitId })
  const approvalHistoryVisible = approvalHistoryOpen || approvalFilter !== 'pending' || Boolean(approvalQuery.trim() && visibleApprovalHistory.length)
  const approvalPursuits = orders.filter((entry) => (entry.batches?.length || 0) > 0 || entry.status === 'needs_info')
  const evidenceCount = orders.reduce((n, entry) => n + Number(entry.records?.evidence ?? entry.proof?.length ?? 0), 0)
  const batchCount = orders.reduce((n, entry) => n + Number(entry.records?.batches ?? entry.batches?.length ?? 0), 0)
  const windowLabel = (entry: any) => entry.window?.state === 'active' ? `Day ${entry.window.day} of ${entry.window.days || 7}` : entry.window?.state === 'ended' ? 'Window ended' : entry.window?.state === 'waiting_brief' ? 'Clock waiting for complete brief' : 'Clock starts after payment and complete brief'
  const moneyLabel = (entry: any) => entry.payment?.display || entry.depositDisplay || entry.pilotDisplay || 'Recorded at checkout'
  const pageCopy: Record<DashboardPageId, { kicker: string; title: string; sub: string }> = {
    overview: { kicker: 'Operating workspace', title: 'Overview', sub: 'Your pursuits and next steps.' },
    pursuit: { kicker: 'Selected pursuit', title: 'Pursuit', sub: 'Brief, status and one next step.' },
    approvals: { kicker: 'Your word first', title: 'Approvals', sub: pendingActionCount ? 'Nothing sends without you.' : 'Old decisions stay in history.' },
    evidence: { kicker: 'Proof home', title: 'Evidence', sub: 'Receipts and files, grouped by pursuit.' },
    activity: { kicker: 'Recorded in order', title: 'Activity', sub: 'Every recorded step.' },
    marketplace: { kicker: 'Execution catalog', title: 'Buy more executions', sub: 'Add another pursuit.' },
    account: { kicker: 'Your account', title: 'Account', sub: 'Payment and operating window.' },
  }

  const approvalFilters: { id: ApprovalFilter; label: string; count: number }[] = [
    { id: 'pending', label: 'Pending', count: pendingActionCount },
    { id: 'decided', label: 'Decided', count: approvalRecordCounts.decided },
    { id: 'expired', label: 'Expired', count: approvalRecordCounts.expired },
    { id: 'superseded', label: 'Superseded', count: approvalRecordCounts.superseded },
    { id: 'history', label: 'History', count: approvalRecordCounts.history },
  ]
  const approvalsToolbar = page === 'approvals' && orders.length > 0 ? <section className="cmd-approvals-toolbar" aria-label="Filter approvals">
    <div className="cmd-approval-filters" role="group" aria-label="Approval status">
      {approvalFilters.map((filter) => <button key={filter.id} type="button" aria-pressed={approvalFilter === filter.id} onClick={() => { setApprovalFilter(filter.id); if (filter.id !== 'pending') setApprovalHistoryOpen(true); requestAnimationFrame(() => document.getElementById('cmd-approval-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }}>{filter.label}<b>{filter.count}</b></button>)}
    </div>
    <details className="cmd-approval-more"><summary>Search and pursuit filter</summary><label className="cmd-approval-search"><span>Search approvals</span><input type="search" value={approvalQuery} onChange={(event) => setApprovalQuery(event.target.value)} placeholder="Title, pursuit or item" />{approvalQuery && <button type="button" onClick={() => setApprovalQuery('')} aria-label="Clear approval search">Clear</button>}</label>
    <div className="cmd-approval-pursuits" role="group" aria-label="Filter by pursuit">
      <button type="button" aria-pressed={!approvalPursuitId} onClick={() => setApprovalPursuitId('')}>All pursuits</button>
      {approvalPursuits.map((entry) => <button key={entry.id} type="button" aria-pressed={approvalPursuitId === entry.id} onClick={() => setApprovalPursuitId(approvalPursuitId === entry.id ? '' : entry.id)}>{entry.offerName}<small>{fmtDate(entry.createdAt)}</small></button>)}
    </div></details>
  </section> : null
  const approvalsHistory = page === 'approvals' && orders.length > 0 ? <section className="cmd-approval-history" id="cmd-approval-results" aria-label="Approval history">
    <button type="button" className="cmd-approval-history-toggle" aria-expanded={approvalHistoryVisible} onClick={() => {
      if (approvalHistoryVisible) { setApprovalHistoryOpen(false); setApprovalFilter('pending'); setApprovalQuery('') }
      else setApprovalHistoryOpen(true)
    }}>
      <span><small>Archive</small><strong>Approval history</strong></span>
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
          {(batch.summary || batch.decisionReason || batch.items?.length) && <details><summary>Record details</summary>{batch.summary && <p>{batch.summary}</p>}{batch.decisionReason && <p><b>Decision note:</b> {batch.decisionReason}</p>}{batch.decisionSource === 'desk_emergency_override' && <p>Emergency Desk override, not buyer approval.</p>}{batch.items?.length > 0 && <ul>{batch.items.map((item: any, index: number) => <li key={item.id || index}>{item.title}{item.destination ? ` · ${item.destination}` : ''}{item.access_label ? ` · ${item.access_label}` : ''}{item.item_status ? ` · ${String(item.item_status).replaceAll('_', ' ')}` : ''}</li>)}</ul>}</details>}
        </div>
        <StatusPill tone={category === 'decided' ? 'ok' : category === 'expired' ? 'primary' : 'muted'} size="compact" className="cmd-history-state">{label}{batch.count != null ? ` · ${batch.count} items` : ''}</StatusPill>
      </article>) : <p className="cmd-empty">No archived approvals match. Clear search or choose another filter.</p>}
    </div>}
  </section> : null
  return <m.main key={page} className={`cmd-page cmd-page--${page}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}>
    <div className="cmd-head">
      <div>
        <p className="cmd-kicker">{pageCopy[page].kicker}</p>
        <h1>{pageCopy[page].title}</h1>
        <p className="cmd-sub">{pageCopy[page].sub}</p>
      </div>
        <div className="cmd-head-actions">
          {page === 'overview' && <StatusPill tone="primary" href="#/dashboard/marketplace">Buy more</StatusPill>}
          {page === 'pursuit' && (pendingActionCount ? <StatusPill tone="action" href="#/dashboard/approvals">{pendingActionCount} waiting on you</StatusPill> : <StatusPill>Agent working or queued</StatusPill>)}
          {page === 'approvals' && <StatusPill tone={pendingActionCount ? 'action' : 'neutral'}>{pendingActionCount ? `${pendingActionCount} waiting` : 'All clear'}</StatusPill>}
          {page === 'evidence' && <StatusPill>{evidenceCount} proof record{evidenceCount === 1 ? '' : 's'}</StatusPill>}
          {page === 'activity' && <StatusPill>{orders.length} pursuit{orders.length === 1 ? '' : 's'} tracked</StatusPill>}
          {page === 'marketplace' && <StatusPill>5 pursuits available</StatusPill>}
          {page === 'account' && <StatusPill tone="primary" href="#/dashboard/marketplace">Buy more</StatusPill>}
      </div>
    </div>
    {error && <p role="alert" className="buyer-error">{error}</p>}
    {page === 'evidence' && orders.length > 0 && !orders.some((o) => o.proof?.length) && <section className="cmd-evidence-empty"><h3>No evidence yet.</h3><p>When your AI agent submits approved work, receipts and files land here grouped by pursuit.</p><a className="cmd-approve" href="#/dashboard/pursuit">Open Pursuit</a></section>}
    {page === 'approvals' && orders.length > 0 && approvalFilter === 'pending' && !approvalQuery && pendingActionCount === 0 && <section className="cmd-approvals-clear" aria-label="Nothing waiting"><small>All clear</small><h3>Nothing waiting.</h3><p>Old decisions are in history.</p></section>}
    {page === 'overview' && <dl className="cmd-metrics" aria-label="Workspace records">
      <div><dt><CmdIcon name="shield" />Approvals</dt><dd>{pendingActionCount}</dd><span>{pendingActionCount ? 'waiting' : 'nothing waiting'}</span></div>
      <div><dt><CmdIcon name="stack" />Batches</dt><dd>{batchCount}</dd><span>prepared</span></div>
      <div><dt><CmdIcon name="doc" />Proof</dt><dd>{evidenceCount}</dd><span>records ready</span></div>
    </dl>}
    {page === 'overview' && orders.length > 0 && <><div className="cmd-current-head"><h2>Current executions</h2><span>{orders.length} {orders.length === 1 ? 'pursuit' : 'pursuits'}</span></div>
    <div className="cmd-overview-controls"><div className="cmd-overview-filters" role="group" aria-label="Filter current executions">
      {([['all','All',orders.length],['action','Needs you',orders.filter((o) => o.status === 'awaiting_approval' || o.status === 'needs_info').length],['working','Working',orders.filter((o) => ['Successful','Free'].includes(o.paymentStatus) && briefComplete(o)).length],['brief','Brief needed',orders.filter((o) => !briefComplete(o)).length]] as const).map(([id,label,count]) => <button key={id} type="button" aria-pressed={overviewFilter === id} onClick={() => setOverviewFilter(id)}>{label}<b>{count}</b></button>)}
      <button type="button" className="cmd-overview-search-toggle" aria-label={overviewSearchOpen ? 'Close search' : 'Search current executions'} aria-expanded={overviewSearchOpen} aria-controls="overview-execution-search" aria-pressed={Boolean(overviewQuery)} onClick={() => setOverviewSearchOpen((open) => !open)}>⌕</button>
      {<details className="cmd-overview-type"><summary>{overviewType || 'Type'} ▾</summary><div><button type="button" aria-pressed={!overviewType} onClick={() => setOverviewType('')}>All types</button>{[...new Set(orders.map((o) => o.offerName))].map((name) => <button key={name} type="button" aria-pressed={overviewType === name} onClick={() => setOverviewType(overviewType === name ? '' : name)}>{name}</button>)}</div></details>}
    </div>
    {overviewSearchOpen && <div className="cmd-overview-search" id="overview-execution-search" role="search"><span aria-hidden="true">⌕</span><input ref={overviewSearchRef} type="search" inputMode="search" autoComplete="off" value={overviewQuery} onChange={(e) => setOverviewQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { setOverviewQuery(''); setOverviewSearchOpen(false) } }} placeholder="Search executions" aria-label="Search current executions" />{overviewQuery && <button type="button" aria-label="Clear search" onClick={() => { setOverviewQuery(''); overviewSearchRef.current?.focus({ preventScroll: true }) }}>×</button>}</div>}</div></>}
    {page === 'marketplace' ? (marketplaceRoute.kind === 'status'
      ? <PaymentReturnPage onNavigate={onNavigate} inApp />
      : marketplaceRoute.kind === 'detail'
        ? (() => { const offer = offers.find((item) => item.slug === marketplaceRoute.slug); return offer ? <DetailPage offer={offer} currencyNote={currencyNote} onNavigate={onNavigate} variant="app" accountEmail={account.email} /> : <CatalogPage offers={offers} onNavigate={onNavigate} variant="app" accountEmail={account.email} /> })()
      : marketplaceRoute.kind === 'start'
        ? (() => { const offer = offers.find((item) => item.slug === marketplaceRoute.slug); return offer ? <StartPage offer={offer} currencyNote={currencyNote} onNavigate={onNavigate} account={{ email: account.email, name: orders[0]?.name || account.name || '' }} /> : <CatalogPage offers={offers} onNavigate={onNavigate} variant="app" accountEmail={account.email} /> })()
        : <CatalogPage offers={offers} onNavigate={onNavigate} variant="app" accountEmail={account.email} />)
    : orders.length && page !== 'account' ? <>{approvalsToolbar}{page === 'pursuit' && orders.length > 1 && <nav className="cmd-pursuit-switcher" aria-label="Switch pursuit"><span className="cmd-switch-label">Switch pursuit</span>{orders.map((item) => <button key={item.id} type="button" aria-pressed={(orders.find((o) => o.id === selectedPursuitId) || primary || orders[0]).id === item.id} onClick={() => setSelectedPursuitId(item.id)}><span>{item.offerName}</span><small>{fmtDate(item.createdAt)} · {item.states?.payment?.label || humanStatus(item.status)} · {item.states?.brief?.label || ''} · {String(item.id).slice(-6)}</small></button>)}</nav>}{(page === 'pursuit' ? [orders.find((o) => o.id === selectedPursuitId) || primary || orders[0]] : page === 'overview' ? [...orders].filter((o) => (overviewFilter === 'all' || (overviewFilter === 'action' ? o.status === 'awaiting_approval' || o.status === 'needs_info' : overviewFilter === 'working' ? ['Successful','Free'].includes(o.paymentStatus) && briefComplete(o) : !briefComplete(o))) && (!overviewType || o.offerName === overviewType) && (!overviewQuery || `${o.offerName} ${o.scopeName || ''} ${o.slug || ''} ${o.id} ${o.status || ''} ${o.paymentStatus || ''} ${o.states?.payment?.label || ''} ${o.states?.brief?.label || ''} ${o.states?.work?.label || ''}`.toLowerCase().includes(overviewQuery.trim().toLowerCase()))).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))) : page === 'evidence' ? orders.filter((entry) => entry.proof?.length) : page === 'approvals' ? (approvalFilter === 'pending' ? orders.filter((entry) => (isCurrentApproval(entry) || entry.status === 'needs_info') && entryMatchesApprovalSearch(entry, approvalQuery, approvalPursuitId)) : []) : orders).map((entry, orderIndex) => { const day = entry.window?.day; return <section className={`cmd-order cmd-order--${page}`} key={entry.id}>
      {page === 'pursuit' && <aside className={`cmd-dossier cmd-dossier--${page}`} aria-label="Pursuit record">
        <div className="cmd-identity">
          <h2>{entry.offerName}</h2>
          <div className="cmd-identity-meta"><span>Started {fmtDate(entry.createdAt)}</span><span>{windowLabel(entry)}</span><span className="cmd-mono">{String(entry.id).slice(-6)}</span></div>{entry.scopeName && <p className="cmd-scope-line"><strong>{entry.scopeName}</strong> · {entry.scopeSnapshot?.deliverable} · {capLine(entry.caps)}</p>}
        </div>
        <OperatorIndicator entry={entry} />
        {stateChips(entry)}
      </aside>}
      <div className="cmd-stream">
        {page === 'overview' && <section className="cmd-overview-pursuit" aria-label={`${entry.offerName} pursuit`}>
          <div className="cmd-overview-pursuit-head"><div><p>{entry.id === selectedPursuitId ? 'Selected pursuit' : 'Pursuit'}</p><h3>{entry.offerName}</h3><span>Started {fmtDate(entry.createdAt)} · {windowLabel(entry)} · {String(entry.id).slice(-6)}</span></div></div>
          {entry.scopeName && <p className="cmd-scope-line"><strong>{entry.scopeName}</strong>{entry.caps ? ` · ${capLine(entry.caps)}` : ''}{entry.accessMode ? ` · Access: ${String(entry.accessMode).replaceAll('_', ' ')}` : ''}</p>}
          {entry.lowSupply?.state && entry.lowSupply.state !== 'not_reported' && <p className="cmd-scope-line">Low supply: {entry.lowSupply.state.replaceAll('_', ' ')}{entry.lowSupply.remedy ? ` · ${entry.lowSupply.remedy}` : ''}</p>}
          {pursuitStates(entry)}
          <p className="cmd-overview-explain">{!briefComplete(entry) ? `This pursuit cannot start until you answer ${fieldLabel(missingFields(entry)[0] || 'brief')}.` : isCurrentApproval(entry) ? 'Your AI agent prepared work and is waiting for your approval. Nothing sends without you.' : entry.status === 'needs_info' ? 'Your AI agent needs one detail from you before work continues.' : entry.status === 'proof_ready' ? 'Evidence is ready for this pursuit.' : ['Successful', 'Free'].includes(entry.paymentStatus) ? 'Brief complete. Your AI agent is working or queued on this pursuit.' : 'Brief complete. Payment must be verified before work starts.'}</p>
          {!briefComplete(entry) && missingBrief(entry)}
          <a className="cmd-approve" onClick={() => !briefComplete(entry) ? jumpToBriefField(entry, missingFields(entry)[0] || '') : setSelectedPursuitId(entry.id)} href={!briefComplete(entry) ? '#/dashboard/pursuit' : isCurrentApproval(entry) || entry.status === 'needs_info' ? '#/dashboard/approvals' : entry.status === 'proof_ready' ? '#/dashboard/evidence' : '#/dashboard/pursuit'}>{!briefComplete(entry) ? `Open ${entry.offerName}, answer ${fieldLabel(missingFields(entry)[0] || 'brief')}` : isCurrentApproval(entry) ? `Review ${entry.offerName} approval` : entry.status === 'proof_ready' ? `Open ${entry.offerName} evidence` : `Open ${entry.offerName} pursuit`}</a>
        </section>}
        {page === 'approvals' && !isCurrentApproval(entry) && entry.status !== 'needs_info' ? null : page === 'approvals' && (isCurrentApproval(entry) ? <section className="cmd-decision t-panel-slide" role="alert" aria-label="Approval needed">
          <div className="cmd-decision-top"><p className="cmd-decision-label">Approval needed</p><span className="cmd-decision-agent">{entry.offerName}</span>{entry.preparedBatch?.count != null && <span className="cmd-decision-count">{entry.preparedBatch.count} items</span>}</div>
          <h3>{entry.preparedBatch?.title || 'Approve or reject this batch'}</h3>
          <p>{entry.preparedBatch?.summary || 'Your AI agent prepared work for your decision.'}</p>
          <div className="cmd-decision-preview" aria-label="Prepared batch record">
            <span className="cmd-preview-icon"><CmdIcon name="shield" /></span>
            <dl>
              <div><dt>Record</dt><dd>{entry.currentBatch?.seq ? `Batch ${String(entry.currentBatch.seq).padStart(2, '0')}` : 'Prepared batch'}</dd></div>
              <div><dt>Items</dt><dd>{entry.preparedBatch?.count ?? entry.currentBatch?.count ?? 'As prepared'}</dd></div>
              <div><dt>Prepared</dt><dd>{entry.currentBatch?.preparedAt ? fmtDate(entry.currentBatch.preparedAt) : 'Recorded in dashboard'}</dd></div>
              <div><dt>State</dt><dd>Prepared, not sent</dd></div>
            </dl>
          </div>
          {entry.currentBatch?.accessSummary?.mixed && <p className="cmd-meta">Mixed batch: {Object.entries(entry.currentBatch.accessSummary.byScenario).map(([k, v]: any) => `${v} ${String(k).replaceAll('_', ' ')}`).join(' · ')}. Each item keeps its own status.</p>}{(entry.currentBatch?.items || entry.preparedBatch?.items)?.length ? <ol className="cmd-batch-items" aria-label="Exact batch items">{(entry.currentBatch?.items || entry.preparedBatch?.items).map((item: any, index: number) => <li key={item.id || index}><b>{item.title}</b><span>{item.destination}</span>{item.access_label && <span>{item.access_label} · {String(item.item_status || 'prepared').replaceAll('_', ' ')}{item.agent_submit_allowed ? ' · agent may submit after approval' : item.customer_action ? ` · ${item.customer_action}` : ''}</span>}{item.access_basis && <p>Access basis: {item.access_basis}</p>}{item.recipient && <span>Recipient: {item.recipient}</span>}{item.deadline_at && <span>Deadline: {fmtDate(item.deadline_at)}</span>}{item.eligibility_basis && <p>Eligibility: {item.eligibility_basis}</p>}{item.attachments?.length > 0 && <p>Attachments: {item.attachments.map((a: any) => a.file_name).join(', ')}</p>}{item.risk && (item.risk.level !== 'low' || item.risk.account_creation || item.risk.identity_documents || item.risk.signing || item.risk.spending_amount_minor > 0) && <p role="alert">Risk {item.risk.level}{item.risk.account_creation ? ', creates an account with your application email' : ''}{item.risk.identity_documents ? ', uses identity documents' : ''}{item.risk.signing ? ', involves signing' : ''}{item.risk.spending_amount_minor > 0 ? `, spending ${(item.risk.spending_amount_minor / 100).toLocaleString()} ${item.risk.currency || ''}` : ''}{item.risk.consequence ? `. ${item.risk.consequence}` : ''}</p>}<p>{item.detail}</p></li>)}</ol> : <p role="alert">Exact batch items are missing from this record. Do not approve until the AI agent prepares a structured batch.</p>}
          {entry.currentBatch?.approvalExpiresAt && <p className="cmd-meta">Approval expires {fmtDate(entry.currentBatch.approvalExpiresAt)}.</p>}
          {entry.workLedger?.funnel && <p className="cmd-meta">Work ledger: {entry.workLedger.funnel.researched} researched, {entry.workLedger.funnel.screened} screened, {entry.workLedger.funnel.prepared} prepared, {entry.workLedger.funnel.approved} approved, {entry.workLedger.funnel.submitted} submitted, {entry.workLedger.funnel.replied} replied.</p>}
          {entry.inboxEvents?.length > 0 && <div className="cmd-inbox"><h4>Replies routed to this pursuit</h4><ul>{entry.inboxEvents.map((e: any) => <li key={e.id}><b>{e.subject}</b><span>{e.classification} from {e.sender || e.channel}</span></li>)}</ul></div>}
          {entry.profileFacts?.filter((f: any) => f.status === 'proposed').length > 0 && <div className="cmd-profile-facts"><h4>Confirm facts from your documents</h4><p>Nothing here is used until you confirm it.</p><ul>{entry.profileFacts.filter((f: any) => f.status === 'proposed').map((f: any) => <li key={f.id}><b>{f.factKey}:</b> {f.factValue} <span>({f.source})</span> <button type="button" onClick={() => decideProfileFact(f.id, 'confirm')}>Confirm</button> <button type="button" onClick={() => decideProfileFact(f.id, 'reject')}>Reject</button></li>)}</ul></div>}
          {(entry.currentBatch?.itemsHash || entry.preparedBatch?.itemsHash) && <p className="cmd-meta">Batch hash: <code>{entry.currentBatch?.itemsHash || entry.preparedBatch?.itemsHash}</code></p>}
          <label className="cmd-reject-reason">If rejecting, what must change?<textarea value={rejectReasons[entry.id] || ''} onChange={(event) => setRejectReasons((current) => ({ ...current, [entry.id]: event.target.value }))} rows={3} placeholder="Exact change needed" /></label>
          <dl className="cmd-authority">
            <div><dt>Approving authorises</dt><dd>This batch only, exactly as prepared.</dd></div>
            <div><dt>Before approval</dt><dd>Nothing sends in your name.</dd></div>
            <div><dt>Rejecting</dt><dd>Uses 1 revision round. {entry.revisionPolicy?.remaining ?? 3} of 3 remain before this decision.</dd></div>
          </dl>
          <div className="cmd-revision-policy" aria-label="Revision rounds remaining"><span>Revision rounds</span><div>{[1,2,3].map((round) => <i key={round} className={round <= (entry.revisionPolicy?.remaining ?? 3) ? 'available' : 'used'} />)}</div><b>{entry.revisionPolicy?.remaining ?? 3} of 3 remaining</b><small>After the third rejection, work pauses until you reset the scope.</small></div>
          {approvalReauth.entryId === entry.id && <section className="cmd-approval-reauth" aria-label="Confirm approval">
            <div><p>Confirm approval</p><h4>Authentication needed</h4><span>Confirm it is you before this exact batch can send.</span></div>
            <div className="cmd-reauth-methods" role="group" aria-label="Confirmation method">
              <button type="button" aria-pressed={approvalReauth.method === 'password'} onClick={() => setApprovalReauth((current) => ({ ...current, method: 'password', message: '' }))}>Password</button>
              <button type="button" aria-pressed={approvalReauth.method === 'email_code'} onClick={() => setApprovalReauth((current) => ({ ...current, method: 'email_code', message: '' }))}>Email code</button>
            </div>
            {approvalReauth.method === 'password'
              ? <PasswordInput label="Account password" autoComplete="current-password" value={approvalReauth.password} onChange={(event) => setApprovalReauth((current) => ({ ...current, password: event.target.value }))} placeholder="Your Dropimus password" />
              : <><label>Approval code<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={approvalReauth.code} onChange={(event) => setApprovalReauth((current) => ({ ...current, code: event.target.value.replace(/\D/g, '').slice(0, 6) }))} placeholder="6 digit code" /></label><button type="button" className="button button-quiet" disabled={Boolean(approvalReauth.busy || approvalCodeCooldown(entry.id) > 0)} aria-live="polite" onClick={() => void requestApprovalCode(entry)}>{approvalReauth.busy === 'request' ? 'Sending code' : approvalCodeCooldown(entry.id) > 0 ? `Send fresh code in ${approvalCodeCooldown(entry.id)}s` : 'Send fresh code'}</button></>}
            {approvalReauth.message && <p role="status">{approvalReauth.message}</p>}
            <div className="cmd-reauth-actions"><button type="button" className="cmd-approve t-press" disabled={Boolean(approvalReauth.busy || deciding)} onClick={() => void confirmApproval(entry)}><ShieldCheck aria-hidden="true" />Confirm and approve{(approvalReauth.busy === 'verify' || deciding === entry.id + 'approve') && <BusySkeleton />}</button><button type="button" className="button button-quiet" disabled={Boolean(approvalReauth.busy || deciding)} onClick={() => setApprovalReauth({ entryId: '', method: 'password', password: '', code: '', message: '', busy: '' })}>Cancel</button></div>
          </section>}
          <div className="cmd-decision-actions">
            {approvalReauth.entryId !== entry.id && <m.button type="button" className="cmd-approve t-press" disabled={Boolean(deciding)} aria-expanded={false} onClick={() => setApprovalReauth({ entryId: entry.id, method: 'password', password: '', code: '', message: '', busy: '' })} whileTap={{ scale: 0.98 }}><Check aria-hidden="true" />{'Approve this batch'}</m.button>}
            <m.button type="button" className="cmd-reject t-press" disabled={Boolean(deciding)} onClick={() => decide(entry, 'reject')} whileTap={{ scale: 0.98 }}><RotateCcw aria-hidden="true" />{'Reject and revise'}{deciding === entry.id + 'reject' && <BusySkeleton />}</m.button>
          </div>
        </section> : entry.status === 'needs_info' ? <section className="cmd-decision dark t-panel-slide" role="alert" aria-label="Information needed">
          <p className="cmd-decision-label">Needed from you</p>
          <h3>{entry.revisionPolicy?.exhausted ? 'Scope reset needed' : 'Answer these fields'}</h3>
          <p>{entry.revisionPolicy?.exhausted ? 'Reset scope to resume.' : 'Short answers are fine. Nothing sends without your approval.'}</p>
          {!entry.revisionPolicy?.exhausted && <NeedsInfoForm entry={entry} busy={Boolean(deciding)} onSend={(message) => void sendNeedsInfo(entry, message)} onUpload={['Successful', 'Free'].includes(entry.paymentStatus) ? (file, progress) => uploadInputDocument(entry, file, progress) : undefined} />}{entry.revisionPolicy?.exhausted && <div className="cmd-decision-actions"><button type="button" className="cmd-approve t-press" disabled={Boolean(deciding)} onClick={() => void resetScope(entry.id)}>{'Reset scope and resume'}{deciding === entry.id + 'reset' && <BusySkeleton />}</button></div>}
        </section> : <section className="cmd-decision dark t-panel-slide" aria-label="Next AI agent action">
          <p className="cmd-decision-label">Next AI agent action</p>
          <h3>{entry.status === 'proof_ready' ? 'Review the evidence record' : entry.operatorActivity?.doing || 'Working your window'}</h3>
          <p>{entry.operatorActivity?.updatedAt ? `Last record update ${fmtDate(entry.operatorActivity.updatedAt)}. ` : ''}Email only notifies you when a decision is needed or evidence lands.</p>
        </section>)}
        {page === 'pursuit' && <div className="cmd-pursuit-detail">{lastSavedPursuitId === entry.id && briefComplete(entry) && <section className="cmd-stay-success" role="status"><p>Brief complete</p><h3>{entry.offerName} is staying selected.</h3><span>{['Successful', 'Free'].includes(entry.paymentStatus) ? 'Your AI agent is working or queued on this pursuit. Nothing sends without your approval.' : 'Payment must be verified before work starts.'}</span>{nextIncomplete && <button type="button" onClick={() => jumpToBriefField(nextIncomplete, missingFields(nextIncomplete)[0] || '')}>Next, open {nextIncomplete.offerName} and answer {fieldLabel(missingFields(nextIncomplete)[0] || 'brief')}</button>}</section>}          {!briefComplete(entry) ? <section className="cmd-pursuit-card cmd-input-pack-card cmd-pursuit-action"><small>Next step</small><h3>Answer {fieldLabel(missingFields(entry)[0] || 'brief')}.</h3>{missingBrief(entry)}<p>Documents optional. Never enter passwords or keys.</p><GuidedInputPack focusKey={briefFocus.orderId === entry.id ? briefFocus.field : missingFields(entry)[0]} focusNonce={briefFocus.orderId === entry.id ? briefFocus.nonce : 0} slug={entry.slug} values={briefValues(entry)} onChange={(values) => setPackDrafts((current) => ({ ...current, [entry.id]: values }))} onComplete={() => void completeInputPack(entry)} completeLabel={['Successful', 'Free'].includes(entry.paymentStatus) ? 'Save brief and start work' : 'Save brief'} supplied={account ? `${account.name || 'Your account'} · ${account.email}` : undefined} applicationEmail={entry.inputPack?.application_email || account?.email || entry.email} busy={packAction === entry.id} onUpload={['Successful', 'Free'].includes(entry.paymentStatus) ? (file, progress) => uploadInputDocument(entry, file, progress) : undefined} uploadUnavailableReason="This selected pursuit is not paid yet. Upload opens here after payment is verified. Finish payment from Overview, or switch above to a paid pursuit to upload now." />{packError && <p role="alert" className="buyer-error">{packError}</p>}</section>
          : entry.status === 'awaiting_approval' || entry.status === 'needs_info' ? <section className="cmd-pursuit-card cmd-pursuit-action"><small>Next step</small><h3>{isCurrentApproval(entry) ? (entry.preparedBatch?.title || 'Review batch') : 'Fields needed from you'}</h3>{entry.status === 'needs_info' && !isCurrentApproval(entry) && !entry.revisionPolicy?.exhausted ? <><p>{parseNeedsInfo(entry.operatorNote || '').fields.length} short fields: {parseNeedsInfo(entry.operatorNote || '').fields.map((f) => f.label).join(', ')}.</p></> : <p>{isCurrentApproval(entry) ? 'Nothing sends without you.' : 'Reset scope to resume.'}</p>}<a className="cmd-approve" href="#/dashboard/approvals">{entry.status === 'needs_info' ? 'Answer in Approvals' : 'Open Approvals'}</a></section>
          : entry.status === 'proof_ready' ? <section className="cmd-pursuit-card cmd-pursuit-action"><small>Next step</small><h3>Evidence ready</h3><p>Proof is in Evidence.</p><a className="cmd-approve" href="#/dashboard/evidence">Open Evidence</a></section> : null}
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
      <div className="cmd-empty-records"><span>Approvals</span><span>Evidence</span><span>Activity</span></div>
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
            <div><dt>Scope</dt><dd>{entry.scopeName || 'Legacy operating window'}</dd></div><div><dt>Caps</dt><dd>{capLine(entry.caps)}</dd></div><div><dt>Window</dt><dd>{windowLabel(entry)}</dd></div>
          </dl>
          {entry.window?.day ? <div className="cmd-window" aria-label={`Day ${entry.window.day} of ${entry.window.days || 7} in this operating window`}>
            <div className="cmd-window-segs">{Array.from({ length: entry.window.days || 7 }, (_, index) => index + 1).map((d) => <i key={d} className={d < entry.window.day ? 'done' : d === entry.window.day ? 'today' : ''}><span>{d}</span></i>)}</div>
            <p>Elapsed time only. Day <b>{entry.window.day}</b> of {entry.window.days || 7}{entry.window?.endsAt ? ` · ends ${fmtDate(entry.window.endsAt)}` : ''}</p>
          </div> : <p className="cmd-pay-note">The execution clock starts after payment, complete intake, required documents, authorisation and accepted brief.</p>}
        </section>
        {entry.renewal?.eligible ? <section className="cmd-renewal" aria-label="Renew monitoring or managed scope">
          <div><p>Next scope</p><h3>Renew manually</h3><span>Manual only. No rollover. Clock after payment and complete brief.</span></div>
          <div className="cmd-renewal-options">{(entry.renewal.options || []).map((option: any) => { const key = `${entry.id}:${option.scopeId}`; return renewalConfirm === key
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
          <button type="submit" className="cmd-approve" disabled={Boolean(accountAction) || newPassword.length < 10}>{'Change password'}{accountAction === 'password' && <BusySkeleton />}</button>
        </form>
        <button type="button" className="button button-quiet" disabled={Boolean(accountAction)} onClick={() => void revokeSessions()}>{'Sign out all sessions'}{accountAction === 'sessions' && <BusySkeleton />}</button>
        {accountMessage && <p role="status">{accountMessage}</p>}
      </section>
      <section className="cmd-help" aria-label="Privacy and documents">
        <h3>Privacy and documents</h3>
        <p>Documents are per-order. Another order document is used only if you explicitly link it. Public no-login, account-based and restricted identity items are labelled on every approval batch.</p>
        <p>Input documents are kept up to 90 days after completion, evidence up to 365 days, audit and consent records up to 730 days. Payment and legal records may be kept longer.</p>
        <div className="cmd-account-top-actions">
          <button type="button" className="button button-quiet" onClick={async () => { const r = await fetch(api('/api/executions/account/retention-request'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ requestType: 'export' }) }); const d = await r.json().catch(() => ({})); setAccountMessage(d.note || d.error || 'Export request recorded.') }}>Request data export</button>
          <button type="button" className="button button-quiet" onClick={async () => { const r = await fetch(api('/api/executions/account/retention-request'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ requestType: 'deletion' }) }); const d = await r.json().catch(() => ({})); setAccountMessage(d.note || d.error || 'Deletion request recorded.') }}>Request deletion</button>
          <button type="button" className="button button-quiet" onClick={async () => { const r = await fetch(api('/api/executions/account/consent/revoke'), { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ consentType: 'document_access' }) }); const d = await r.json().catch(() => ({})); setAccountMessage(d.note || d.error || 'Document access revoked.') }}>Revoke document access</button>
        </div>
      </section>
      <div className="cmd-help">
        <h3>Help</h3>
        <p>Decisions and proof stay here.</p>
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
  return <main className="execution-page"><div className="execution-page-inner"><div className="execution-detail-head"><h1>AI agent<br /><em>queue.</em></h1><p>Human fallback for the same approval-gated workflow used by MCP.</p></div><form className="operator-login" onSubmit={load}><PasswordInput label="AI agent credential" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" placeholder="drp_agent_…" /><button className="button button-dark">Load queue</button>{message === '__skeleton__' ? <QueueSkeleton /> : message && <p role="alert">{message}</p>}</form><div className="operator-list">{entries.map((entry) => <article className="operator-entry" key={entry.id}><div><h3>{entry.offerName} · {entry.business}</h3><p>{entry.name} · {entry.email}</p><details><summary>Buyer details</summary><p>{entry.details}</p></details></div><div className="operator-actions"><button className="button button-dark" onClick={() => update(entry.id, { status: 'agent_working', note: 'Your AI agent is working your list now.' })}>Mark working</button><span>Prepare exact batches through MCP with structured items.</span></div></article>)}</div></div></main>
}
