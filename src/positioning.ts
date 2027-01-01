export const DROPIMUS_PROMISE = 'You buy execution. We show the work.'
export const DROPIMUS_PROMISE_DETAIL = 'Buy an execution. Your request goes to an AI agent. The agent does the work and uploads proof for you to confirm.'
export const FLAGSHIP_UMBRELLA = 'Dropimus turns serious opportunities into documented execution.'
export const FLAGSHIP_SLUGS = ['job-application-operator','client-acquisition-operator'] as const
export const FLAGSHIP_DETAILS: Record<string,{buyer:string;promise:string;neverPromise:string[];proof:string[];notFor:string[];timeline:string[];buyerEffort:string;exampleDeliverable:string;refundExample:string}> = {
 'job-application-operator': { buyer:'Professional actively looking for work.', promise:'Research, screen, tailor and prepare suitable applications over three days, with real submission ' + 'receipts where public submission is permitted.', neverPromise:['Interviews','Employment','Salary','Private login-only portal applications submitted as you'], proof:['Roles researched','Roles screened','Applications prepared','Actual submissions with receipts','Blocked buyer-action items'], notFor:['Anyone needing a promised interview or offer','Anyone unwilling to sign in for account-only portals','Anyone asking Dropimus to invent experience or credentials'], timeline:['Day 1: target, exclusions and role research','Day 2: screening, tailoring and application packs','Day 3: permitted submissions, receipts, blocked items and next actions'], buyerEffort:'About 10 minutes for the brief, then only account, CAPTCHA or declaration steps that must stay yours.', exampleDeliverable:'A screened role list with fit reasons, tailored application packs, receipt state per role and the ' + 'exact buyer step for any blocked portal.', refundExample:'Shortfall refunds by frozen stage weights. No controllable work means a full refund.' },
 'client-acquisition-operator': { buyer:'Freelancer, consultant, agency or small business with a defined offer.', promise:'Qualified prospect research, tailored outreach preparation and documented outreach where permitted over three days.', neverPromise:['Clients','Meetings','Revenue','Replies'], proof:['Target-market definition','Qualified prospects','Personalisation notes','Outreach drafts','Outreach sent with evidence','Responses and next actions'], notFor:['Anyone who cannot explain offer, price, ideal customer and proof','Anyone wanting spam, bought lists or unauthorised sending','Anyone needing promised clients, meetings or revenue'], timeline:['Day 1: offer gate, target-market definition and prospect research','Day 2: qualification, personalisation and outreach drafts','Day 3: permitted documented outreach, responses and next actions'], buyerEffort:'About 12 minutes to state offer, price, ideal customer, proof, authorised channel and exclusions. ' + 'The sprint does not start until that gate passes.', exampleDeliverable:'Qualified prospects with fit reasons, personalisation notes, contact-ready drafts, sent evidence ' + 'where permitted, responses and next actions.', refundExample:'NGN 5,000 sprint: if controllable work falls short, the shortfall refunds by frozen stage weights. ' + 'Outreach is shown with delivery evidence.' },
}
export const DROPIMUS_PRINCIPLE = 'Stop searching. Start pursuing.'
export const PUBLIC_VOLUME_VALUE = 'Public volume moves first. Restricted steps stage for one relief session. Submitted counts only with receipts.'
export const DROPIMUS_RESPONSIBILITY = 'Work we control, or a refund. Submitted counted only with a receipt.'
export const SPRINT_POSITIONING = '₦5,000. 3 days. Open while capacity lasts, four agents carrying substantial work.'
export const FLOOR_POSITIONING = 'The agent works through the full sprint. Actual counts and proof land in your dashboard.'
export const SUBMITTED_POSITIONING = 'Permitted submissions are shown with receipts.'
export const WORK_STATES = [
  ['Prepared', 'Ready, not sent.'],
  ['Submitted', 'Permitted route, receipt shown.'],
  ['Completed', 'Finished, evidence recorded.'],
] as const
export const HOW_DROPIMUS_WORKS = [
  ['Choose', 'Pick a category. One 3-day sprint.'],
  ['Share once', 'Give the brief and documents.'],
  ['Agents work', 'Research, screening and preparation at volume.'],
  ['See proof', 'Actual work, prepared and submitted, kept distinct.'],
  ['Step in only if needed', 'Accounts, signing or legal steps.'],
] as const
export const PROMISE_TABLE = [
  ['Opportunity research and screening', 'Job offers'],
  ['Eligibility screening', 'Scholarship awards'],
  ['Application preparation', 'Grant approval'],
  ['Permitted submissions with receipts', 'Client conversions'],
  ['Prospect research and outreach', 'Revenue or closed deals'],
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
    handle: ['Roles researched and screened for fit', 'Applications tailored and prepared', 'Agent works through the full sprint', 'Permitted submissions, receipts shown'],
    receive: 'Matched roles. Applications prepared or submitted.',
    know: 'Receipts prove each submission. Restricted routes stage for your one relief session.',
    independent: 'Research, screen, tailor and complete public applications',
    customerNeeded: 'Employer accounts, assessments and verification',
  },
  'scholarship-operator': {
    slug: 'scholarship-operator',
    headline: 'Stop searching. Start pursuing.',
    intro: 'Database only, or Full Access + Preparation Workflows over 14 days.',
    handle: ['Database only: labelled routes, watermarked CSV', 'Bundle: 90 days database access', 'Bundle: minimum 10 researched, 10 screened, 10 prepared', 'Permitted submissions with receipts'],
    receive: 'A live shortlist, prepared or submitted.',
    know: 'Public no-login routes are agent-submitted. Programme terms may require you to submit account routes yourself.',
    independent: 'Discover, screen, prepare and submit permitted public applications',
    customerNeeded: 'Transcripts, references, declarations and verification',
  },
  'grant-hunter-operator': {
    slug: 'grant-hunter-operator',
    headline: "Find funding opportunities worth pursuing. We'll handle the groundwork.",
    intro: 'Existing orders keep fulfilment and refund rights; new purchases paused.',
    handle: ['Minimum 5 opportunities researched', 'Minimum 2 screened, 1 draft pack', 'Permitted submissions with receipts'],
    receive: 'Qualified grants, prepared or submitted.',
    know: 'Declarations pause for your authorised signer.',
    independent: 'Research programmes and prepare proposals',
    customerNeeded: 'Financial records, budgets and authorised declarations',
  },
  'client-acquisition-operator': {
    slug: 'client-acquisition-operator',
    headline: 'Spend less time hunting for clients. Focus on winning business.',
    intro: '3-day sprint. Prospects researched, outreach ready.',
    handle: ['Prospects researched and qualified', 'Personalised outreach prepared', 'Agent works through the full sprint', 'Documented outreach where permitted'],
    receive: 'A qualified prospect pipeline.',
    know: 'Outreach sent is counted apart from applications submitted and shown with delivery evidence.',
    independent: 'Research prospects and prepare or send permitted outreach',
    customerNeeded: 'Sales conversations, negotiations and closing',
  },
}
