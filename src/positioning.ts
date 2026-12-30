export const DROPIMUS_PROMISE = 'You buy execution. We show the work.'
export const DROPIMUS_PROMISE_DETAIL = 'AI agents research, prepare, submit public applications in volume, and show every step.'
export const DROPIMUS_PRINCIPLE = 'Stop searching. Start pursuing.'
export const PUBLIC_VOLUME_VALUE = 'Public applications first: agents submit permitted ones in volume. Account applications follow when you are needed.'
export const DROPIMUS_RESPONSIBILITY = 'We do the work and show what happened.'
export const WORK_STATES = [
  ['Prepared', 'Ready, not sent.'],
  ['Submitted', 'Sent where permitted.'],
  ['Completed', 'Finished, evidence recorded.'],
] as const
export const HOW_DROPIMUS_WORKS = [
  ['Choose the work', 'Pick a category and scope. You know what you are buying before you start.'],
  ['Let the agent work', 'Share the brief once. Your AI agent researches, prepares and pursues permitted public work.'],
  ['Stay in control', 'See prepared, submitted and completed stay distinct. Step in only for accounts, signing or legal steps.'],
] as const
export const PROMISE_TABLE = [
  ['Opportunity research', 'Job offers'],
  ['Eligibility screening', 'Scholarship awards'],
  ['Application preparation', 'Grant approval'],
  ['Permitted application submissions', 'Client conversions'],
  ['Prospect research and outreach', 'Revenue or closed deals'],
  ['Airdrop monitoring', 'Token allocations'],
  ['Execution visibility', 'Third-party decisions'],
] as const
export type CategoryPositioning = {
  slug: string; headline: string; intro: string; handle: string[]; receive: string; know: string; independent: string; customerNeeded: string
}
export const CATEGORY_POSITIONING: Record<string, CategoryPositioning> = {
  'job-application-operator': {
    slug: 'job-application-operator',
    headline: 'Spend less time searching. Put more opportunities within reach.',
    intro: 'Roles found, screened and pursued for you.',
    handle: ['Find strong matches', 'Tailor each application', 'Submit public applications in volume'],
    receive: 'Matched roles. Applications prepared or submitted.',
    know: 'Employer accounts or assessments may need you.',
    independent: 'Research, screen, tailor and complete public applications',
    customerNeeded: 'Employer accounts, assessments and verification',
  },
  'scholarship-operator': {
    slug: 'scholarship-operator',
    headline: 'Stop searching. Start pursuing.',
    intro: 'Scholarships matched to your profile.',
    handle: ['Check eligibility and deadlines', 'Prepare applications and essays', 'Submit public applications in volume'],
    receive: 'A live shortlist, prepared or submitted.',
    know: 'Transcripts, references or declarations may need you.',
    independent: 'Discover, screen and prepare applications',
    customerNeeded: 'Transcripts, references, declarations and verification',
  },
  'grant-hunter-operator': {
    slug: 'grant-hunter-operator',
    headline: "Find funding opportunities worth pursuing. We'll handle the groundwork.",
    intro: 'Funding matched to your project.',
    handle: ['Check fit and deadlines', 'Prepare proposals and budgets', 'Submit public applications in volume'],
    receive: 'Qualified grants, prepared or submitted.',
    know: 'Financial records or declarations may need you.',
    independent: 'Research programmes and prepare proposals',
    customerNeeded: 'Financial records, budgets and authorised declarations',
  },
  'client-acquisition-operator': {
    slug: 'client-acquisition-operator',
    headline: 'Spend less time hunting for clients. Focus on winning business.',
    intro: 'Prospects researched. Outreach prepared.',
    handle: ['Find likely buyers', 'Qualify real signals', 'Prepare or send permitted outreach'],
    receive: 'A qualified prospect pipeline.',
    know: 'You handle calls and closing.',
    independent: 'Research prospects and prepare or send permitted outreach',
    customerNeeded: 'Sales conversations, negotiations and closing',
  },
  'airdrop-hunting-operator': {
    slug: 'airdrop-hunting-operator',
    headline: 'Stay ahead of opportunities. Let us handle the monitoring.',
    intro: 'Eligibility monitored. Deadlines tracked.',
    handle: ['Find relevant programmes', 'Check wallet eligibility', 'Track tasks and claims'],
    receive: 'Monitored opportunities and next actions.',
    know: 'Wallet actions and identity checks stay yours.',
    independent: 'Monitor projects, research requirements and track eligibility',
    customerNeeded: 'Wallet-authorised actions, identity checks and transactions',
  },
}
