export const DROPIMUS_PROMISE = 'You buy execution. We show the work.'
export const DROPIMUS_PROMISE_DETAIL = 'Dropimus uses AI agents to research opportunities, evaluate suitability, prepare applications, conduct authorised actions and monitor progress. You bring the objective. Dropimus handles the work involved in pursuing it.'
export const DROPIMUS_PRINCIPLE = "You shouldn't have to spend all your time searching for opportunities, researching requirements, filling out forms, tracking deadlines and chasing possibilities. That's the work Dropimus is built to take on."
export const PUBLIC_VOLUME_VALUE = 'Some opportunities have public applications agents can submit directly. Agents prioritise and submit those in volume within your paid scope, so submitted work and proof become visible value. Account-based or restricted opportunities come later, only when your participation is genuinely necessary.'
export const DROPIMUS_RESPONSIBILITY = 'Our responsibility is to do the work, report what happened and make the next required action clear.'
export const WORK_STATES = [
  ['Prepared', 'Researched, screened or drafted. Not submitted.'],
  ['Submitted', 'Sent to the destination where permitted and authorised, with the record shown.'],
  ['Completed', 'The agreed execution task is finished and evidence is recorded. A third-party outcome is still not guaranteed.'],
] as const
export const HOW_DROPIMUS_WORKS = [
  ['Choose what you\u2019re pursuing', 'Select an execution category and the package that matches your objective.'],
  ['Provide your information', 'Tell us what you\u2019re looking for and provide the information required to execute the work.'],
  ['Agents get to work', 'Our agents research opportunities, evaluate requirements and carry out the agreed tasks.'],
  ['Follow the execution', 'See what has been researched, screened, prepared, submitted or completed.'],
  ['Participate when necessary', 'Some tasks require your documents, approval, verification or personal action. We\u2019ll identify those requirements rather than pretending everything can be automated.'],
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
    intro: 'Finding a job is already difficult enough. Searching through listings, checking requirements, tailoring applications and submitting them takes even more time. Dropimus handles the work involved in finding and pursuing relevant job opportunities.',
    handle: ['Discover relevant job openings across available sources.', 'Screen opportunities against your qualifications, skills, experience and preferences.', 'Identify suitable roles and prioritise the strongest matches.', 'Tailor your CV and application materials to individual opportunities.', 'Prepare application responses and supporting documents.', 'Complete and submit applications where permitted and authorised.', 'Track application progress and identify opportunities requiring your attention.'],
    receive: 'A researched and screened selection of relevant job opportunities, with applications prepared or submitted according to the requirements of each opportunity.',
    know: 'Some employers require personal accounts, verification, assessments or applicant-only actions. When your participation is necessary, we let you know.',
    independent: 'Research, screen, tailor and complete public applications',
    customerNeeded: 'Employer accounts, assessments and verification',
  },
  'scholarship-operator': {
    slug: 'scholarship-operator',
    headline: 'Stop searching. Start pursuing.',
    intro: 'Scholarship opportunities are spread across different institutions, organisations and platforms. Finding suitable ones, checking eligibility and completing applications can become a job of its own. Dropimus handles the ongoing work involved in finding and pursuing scholarships that match your academic profile.',
    handle: ['Continuously discover relevant scholarship opportunities.', 'Screen eligibility against your academic background, qualifications, location and preferences.', 'Research application requirements and deadlines.', 'Prioritise opportunities that match your profile.', 'Prepare essays, personal statements and application responses using your verified information.', 'Organise supporting documents and application requirements.', 'Complete and submit applications where permitted and authorised.', 'Monitor opportunities and keep you informed of progress.'],
    receive: 'An ongoing scholarship pursuit process that reduces the work involved in discovering, evaluating and applying for suitable opportunities.',
    know: 'Some applications require personal documents, references, identity verification or direct participation. We notify you when your involvement is necessary.',
    independent: 'Discover, screen and prepare applications',
    customerNeeded: 'Transcripts, references, declarations and verification',
  },
  'grant-hunter-operator': {
    slug: 'grant-hunter-operator',
    headline: "Find funding opportunities worth pursuing. We'll handle the groundwork.",
    intro: 'Finding funding is one challenge. Identifying programmes that actually fit your project, understanding their requirements and preparing competitive applications is another. Dropimus researches funding opportunities relevant to your objectives and handles the work involved in pursuing them.',
    handle: ['Discover relevant grants, funding programmes and financial opportunities.', 'Research eligibility criteria, requirements and deadlines.', 'Screen opportunities against your project, business, organisation or personal profile.', 'Identify and prioritise suitable funding opportunities.', 'Research application requirements and supporting information.', 'Prepare proposals, application responses and supporting documents using verified information.', 'Complete and submit applications where permitted and authorised.', 'Monitor relevant funding opportunities and application progress.'],
    receive: 'A researched pipeline of relevant funding opportunities, with eligibility assessments and application materials prepared or submitted where possible.',
    know: 'Funding applications may require financial records, business documents, budgets, references or personal declarations. We will request your participation where necessary.',
    independent: 'Research programmes and prepare proposals',
    customerNeeded: 'Financial records, budgets and authorised declarations',
  },
  'client-acquisition-operator': {
    slug: 'client-acquisition-operator',
    headline: 'Spend less time hunting for clients. Focus on winning business.',
    intro: 'Finding people who need your services, identifying the right businesses and reaching out to potential customers takes considerable time. Dropimus handles the research and outreach groundwork involved in finding potential clients for your business.',
    handle: ['Research businesses and individuals who may need your services.', 'Identify prospects matching your target market and ideal customer profile.', 'Find and verify available business contact information.', 'Screen and qualify prospects using relevant business signals.', 'Prepare personalised outreach messages.', 'Conduct authorised outreach through supported channels.', 'Organise prospects and monitor responses.', 'Identify follow-up opportunities and maintain an organised prospect pipeline.'],
    receive: 'A researched and organised pipeline of potential clients, with personalised outreach prepared or conducted according to your execution scope.',
    know: 'Finding prospects and initiating conversations does not guarantee replies, paying customers or closed deals. Outreach must comply with applicable platform rules and communication regulations.',
    independent: 'Research prospects and prepare or send permitted outreach',
    customerNeeded: 'Sales conversations, negotiations and closing',
  },
  'airdrop-hunting-operator': {
    slug: 'airdrop-hunting-operator',
    headline: 'Stay ahead of opportunities. Let us handle the monitoring.',
    intro: 'Keeping up with emerging projects, participation requirements, eligibility conditions and claim announcements can be time-consuming. Dropimus monitors relevant airdrop opportunities and handles permitted participation tasks based on your provided information.',
    handle: ['Discover and monitor relevant airdrop opportunities.', 'Research project requirements and participation criteria.', 'Evaluate potential eligibility using your provided wallet and activity information.', 'Identify required participation tasks and deadlines.', 'Monitor relevant project announcements and updates.', 'Complete permitted participation tasks where authorised.', 'Track claim announcements and eligibility changes.', 'Notify you when personal action is required.'],
    receive: 'An organised monitoring and participation process that helps you keep track of relevant opportunities without constantly following multiple projects yourself.',
    know: 'Airdrop eligibility does not guarantee token allocation or successful claims. Never share your seed phrase or private keys with Dropimus.',
    independent: 'Monitor projects, research requirements and track eligibility',
    customerNeeded: 'Wallet-authorised actions, identity checks and transactions',
  },
}
