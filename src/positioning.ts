export const DROPIMUS_PROMISE = 'You buy execution. We show the work.'
export const DROPIMUS_PROMISE_DETAIL = 'Open while capacity lasts. Conservative floors, high caps, submitted minimum 0.'
export const DROPIMUS_PRINCIPLE = 'Stop searching. Start pursuing.'
export const PUBLIC_VOLUME_VALUE = 'Public volume moves first. Restricted steps stage for one relief session. Submitted counts only with receipts.'
export const DROPIMUS_RESPONSIBILITY = 'Floors we control, or a refund. Submitted counted only with a receipt.'
export const SPRINT_POSITIONING = '₦5,000. 3 days. Open while capacity lasts, two active sprints at a time.'
export const FLOOR_POSITIONING = 'Research, screening and preparation carry floors.'
export const SUBMITTED_POSITIONING = 'Submitted minimum is explicitly 0. Caps are ceilings. Permitted routes with receipts only.'
export const WORK_STATES = [
  ['Prepared', 'Ready, not sent.'],
  ['Submitted', 'Permitted route, receipt shown.'],
  ['Completed', 'Finished, evidence recorded.'],
] as const
export const HOW_DROPIMUS_WORKS = [
  ['Choose', 'Pick a category. One 3-day sprint.'],
  ['Share once', 'Give the brief and documents.'],
  ['Agents work', 'Research, screening and preparation at volume.'],
  ['See proof', 'Floors, caps, prepared and submitted, kept distinct.'],
  ['Step in only if needed', 'Accounts, signing or legal steps.'],
] as const
export const PROMISE_TABLE = [
  ['Opportunity research, to a floor', 'Job offers'],
  ['Eligibility screening, to a floor', 'Scholarship awards'],
  ['Application preparation, to a floor', 'Grant approval'],
  ['Permitted submissions, capped', 'Client conversions'],
  ['Prospect research and outreach', 'Revenue or closed deals'],
  ['Airdrop monitoring, to a floor', 'Token allocations'],
  ['Execution visibility', 'Third-party decisions'],
] as const
export type CategoryPositioning = {
  slug: string; headline: string; intro: string; handle: string[]; receive: string; know: string; independent: string; customerNeeded: string
}
export const CATEGORY_POSITIONING: Record<string, CategoryPositioning> = {
  'job-application-operator': {
    slug: 'job-application-operator',
    headline: 'Spend less time searching. Put more opportunities within reach.',
    intro: '3-day sprint. Roles found, screened, prepared.',
    handle: ['Minimum 10 roles researched', 'Minimum 5 screened, 2 prepared', 'Agents work toward caps 60, 25, 10', 'Submitted cap 20, minimum 0'],
    receive: 'Matched roles. Applications prepared or submitted.',
    know: 'Submitted minimum is 0. Receipts prove each one. Restricted routes stage for your one relief session.',
    independent: 'Research, screen, tailor and complete public applications',
    customerNeeded: 'Employer accounts, assessments and verification',
  },
  'scholarship-operator': {
    slug: 'scholarship-operator',
    headline: 'Stop searching. Start pursuing.',
    intro: '3-day sprint. Scholarships matched to you.',
    handle: ['Minimum 8 researched', 'Minimum 4 screened, 2 packs prepared', 'Submitted cap 4, minimum 0'],
    receive: 'A live shortlist, prepared or submitted.',
    know: 'Public no-login routes are agent-submitted. Programme terms may require you to submit account routes yourself.',
    independent: 'Discover, screen, prepare and submit permitted public applications',
    customerNeeded: 'Transcripts, references, declarations and verification',
  },
  'grant-hunter-operator': {
    slug: 'grant-hunter-operator',
    headline: "Find funding opportunities worth pursuing. We'll handle the groundwork.",
    intro: '3-day sprint. Funding matched to your project.',
    handle: ['Minimum 5 opportunities researched', 'Minimum 2 screened, 1 draft pack', 'Submitted cap 2, minimum 0'],
    receive: 'Qualified grants, prepared or submitted.',
    know: 'Declarations pause for your authorised signer.',
    independent: 'Research programmes and prepare proposals',
    customerNeeded: 'Financial records, budgets and authorised declarations',
  },
  'client-acquisition-operator': {
    slug: 'client-acquisition-operator',
    headline: 'Spend less time hunting for clients. Focus on winning business.',
    intro: '3-day sprint. Prospects researched, outreach ready.',
    handle: ['Minimum 15 prospects researched', 'Minimum 8 qualified, 5 contact-ready', 'Outreach sent cap 20, minimum 0'],
    receive: 'A qualified prospect pipeline.',
    know: 'Outreach sent is counted apart from applications submitted, minimum 0.',
    independent: 'Research prospects and prepare or send permitted outreach',
    customerNeeded: 'Sales conversations, negotiations and closing',
  },
  'airdrop-hunting-operator': {
    slug: 'airdrop-hunting-operator',
    headline: 'Stay ahead of opportunities. Let us handle the monitoring.',
    intro: '3-day sprint. Eligibility monitored, claims ready.',
    handle: ['Minimum 10 programmes researched', 'Minimum 5 checked, 3 monitoring checks', 'Minimum 1 claim pack, claims cap 5 minimum 0'],
    receive: 'Monitored opportunities and next actions.',
    know: 'Wallet actions and identity checks stay yours.',
    independent: 'Monitor projects, research requirements and track eligibility',
    customerNeeded: 'Wallet-authorised actions, identity checks and transactions',
  },
}
