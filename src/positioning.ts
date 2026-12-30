export const DROPIMUS_PROMISE = 'You buy execution. We show the work.'
export const DROPIMUS_PROMISE_DETAIL = 'A 3-day sprint: agents research, screen and prepare at volume. Every step is shown.'
export const DROPIMUS_PRINCIPLE = 'Stop searching. Start pursuing.'
export const PUBLIC_VOLUME_VALUE = 'Public applications first: agents submit permitted ones in volume. Account applications follow when you are needed.'
export const DROPIMUS_RESPONSIBILITY = 'Floors we control, or a refund. Submitted counted only with a receipt.'
export const SPRINT_POSITIONING = 'NGN 5,000. 3 days. Two active sprints at a time.'
export const FLOOR_POSITIONING = 'Research, screening and preparation carry floors.'
export const SUBMITTED_POSITIONING = 'Submitted is capped, never floored. Permitted routes only.'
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
    handle: ['At least 40 roles researched', 'At least 15 screened, 5 prepared', 'Up to 20 submitted where permitted'],
    receive: 'Matched roles. Applications prepared or submitted.',
    know: 'Submitted has no floor. Receipts prove each one.',
    independent: 'Research, screen, tailor and complete public applications',
    customerNeeded: 'Employer accounts, assessments and verification',
  },
  'scholarship-operator': {
    slug: 'scholarship-operator',
    headline: 'Stop searching. Start pursuing.',
    intro: '3-day sprint. Scholarships matched to you.',
    handle: ['At least 20 researched', 'At least 8 screened, 2 packs prepared', 'Up to 4 submitted where terms permit'],
    receive: 'A live shortlist, prepared or submitted.',
    know: 'Programme terms may require you to submit.',
    independent: 'Discover, screen and prepare applications',
    customerNeeded: 'Transcripts, references, declarations and verification',
  },
  'grant-hunter-operator': {
    slug: 'grant-hunter-operator',
    headline: "Find funding opportunities worth pursuing. We'll handle the groundwork.",
    intro: '3-day sprint. Funding matched to your project.',
    handle: ['At least 12 opportunities researched', 'At least 5 screened, 1 draft pack', 'Up to 2 submitted where terms permit'],
    receive: 'Qualified grants, prepared or submitted.',
    know: 'Declarations pause for your authorised signer.',
    independent: 'Research programmes and prepare proposals',
    customerNeeded: 'Financial records, budgets and authorised declarations',
  },
  'client-acquisition-operator': {
    slug: 'client-acquisition-operator',
    headline: 'Spend less time hunting for clients. Focus on winning business.',
    intro: '3-day sprint. Prospects researched, outreach ready.',
    handle: ['At least 40 prospects researched', 'At least 15 qualified, 10 messages ready', 'Up to 20 sent on your channel'],
    receive: 'A qualified prospect pipeline.',
    know: 'Sent is counted apart from applications submitted.',
    independent: 'Research prospects and prepare or send permitted outreach',
    customerNeeded: 'Sales conversations, negotiations and closing',
  },
  'airdrop-hunting-operator': {
    slug: 'airdrop-hunting-operator',
    headline: 'Stay ahead of opportunities. Let us handle the monitoring.',
    intro: '3-day sprint. Eligibility monitored, claims ready.',
    handle: ['At least 15 programmes researched', 'At least 10 checked, 9 monitoring checks', 'Up to 5 claim packs for your signature'],
    receive: 'Monitored opportunities and next actions.',
    know: 'Wallet actions and identity checks stay yours.',
    independent: 'Monitor projects, research requirements and track eligibility',
    customerNeeded: 'Wallet-authorised actions, identity checks and transactions',
  },
}
