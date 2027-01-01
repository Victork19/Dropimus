export const DROPIMUS_PROMISE = 'You buy execution. We show the work.'
export const DROPIMUS_PROMISE_DETAIL = 'Buy an execution. Your request goes to an AI agent. The agent does the work and uploads proof for you to confirm.'
export const FLAGSHIP_UMBRELLA = 'Dropimus turns serious opportunities into documented execution.'
export const FLAGSHIP_SLUGS = ['job-application-operator','scholarship-operator','client-acquisition-operator'] as const
export const FLAGSHIP_DETAILS: Record<string,{buyer:string;promise:string;neverPromise:string[];proof:string[];notFor:string[];timeline:string[];buyerEffort:string;exampleDeliverable:string;refundExample:string}> = {
 'job-application-operator': { buyer:'Professional actively looking for work.', promise:'Research, screen, tailor and prepare suitable applications over three days, with real submission ' + 'receipts where public submission is permitted.', neverPromise:['Interviews','Employment','Salary','Private login-only portal applications submitted as you'], proof:['Roles researched','Roles screened','Applications prepared','Actual submissions with receipts','Blocked buyer-action items'], notFor:['Anyone needing a promised interview or offer','Anyone unwilling to sign in for account-only portals','Anyone asking Dropimus to invent experience or credentials'], timeline:['Day 1: target, exclusions and role research','Day 2: screening, tailoring and application packs','Day 3: permitted submissions, receipts, blocked items and next actions'], buyerEffort:'About 10 minutes for the brief, then only account, CAPTCHA or declaration steps that must stay yours.', exampleDeliverable:'A screened role list with fit reasons, tailored application packs, receipt state per role and the ' + 'exact buyer step for any blocked portal.', refundExample:'NGN 5,000 sprint: missed floors refund by frozen stage weights. No controllable work means a full refund.' },
 'scholarship-operator': { buyer:'Student or applicant with a realistic funding target but limited time or research capacity.', promise:'Identify and prepare 10 qualifying scholarship workflows from your profile and documents over three days.', neverPromise:['Admission','Funding','Visa approval','Guaranteed submission'], proof:['Eligibility basis','Deadline','Required documents','Screening result','Prepared materials','Submission status'], notFor:['Anyone needing promised funding or admission','Anyone with no realistic eligibility basis or documents path','Anyone expecting login-only portals to be submitted as them'], timeline:['Day 1: profile, eligibility screen and deadline order','Day 2: 10 qualifying workflows and document checklists','Day 3: prepared materials, permitted submissions, receipts and buyer steps'], buyerEffort:'About 12 minutes for profile facts, then documents only when a matched route needs them.', exampleDeliverable:'10 workflows, each with eligibility basis, deadline, documents, screening result, prepared sections ' + 'and submission status.', refundExample:'NGN 5,000 sprint: researched, screened and prepared floors refund by frozen stage weights. Submitted minimum is 0.' },
 'client-acquisition-operator': { buyer:'Freelancer, consultant, agency or small business with a defined offer.', promise:'Qualified prospect research, tailored outreach preparation and documented outreach where permitted over three days.', neverPromise:['Clients','Meetings','Revenue','Replies'], proof:['Target-market definition','Qualified prospects','Personalisation notes','Outreach drafts','Outreach sent with evidence','Responses and next actions'], notFor:['Anyone who cannot explain offer, price, ideal customer and proof','Anyone wanting spam, bought lists or unauthorised sending','Anyone needing promised clients, meetings or revenue'], timeline:['Day 1: offer gate, target-market definition and prospect research','Day 2: qualification, personalisation and outreach drafts','Day 3: permitted documented outreach, responses and next actions'], buyerEffort:'About 12 minutes to state offer, price, ideal customer, proof, authorised channel and exclusions. ' + 'The sprint does not start until that gate passes.', exampleDeliverable:'Qualified prospects with fit reasons, personalisation notes, contact-ready drafts, sent evidence ' + 'where permitted, responses and next actions.', refundExample:'NGN 5,000 sprint: researched, qualified and contact-ready floors refund by frozen stage weights. ' + 'Outreach sent minimum is 0.' },
}
export const DROPIMUS_PRINCIPLE = 'Stop searching. Start pursuing.'
export const PUBLIC_VOLUME_VALUE = 'Public volume moves first. Restricted steps stage for one relief session. Submitted counts only with receipts.'
export const DROPIMUS_RESPONSIBILITY = 'Floors we control, or a refund. Submitted counted only with a receipt.'
export const SPRINT_POSITIONING = '₦5,000. 3 days. Open while capacity lasts, four agents carrying substantial work.'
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
    intro: '3-day Scholarship Preparation Sprint. 10 qualifying workflows prepared.',
    handle: ['Minimum 10 researched', 'Minimum 10 screened, 10 prepared', 'Submitted cap 10, minimum 0'],
    receive: 'A live shortlist, prepared or submitted.',
    know: 'Public no-login routes are agent-submitted. Programme terms may require you to submit account routes yourself.',
    independent: 'Discover, screen, prepare and submit permitted public applications',
    customerNeeded: 'Transcripts, references, declarations and verification',
  },
  'grant-hunter-operator': {
    slug: 'grant-hunter-operator',
    headline: "Find funding opportunities worth pursuing. We'll handle the groundwork.",
    intro: 'Non-flagship during the controlled cohort. Existing orders keep fulfilment and refund rights; new purchases paused.',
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
}
