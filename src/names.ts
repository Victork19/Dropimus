// Single source for customer-facing execution names (Victor approved
// 29 Dec 2026). Server mirror: worker/pricing.js offers. Slugs never change.
export const EXECUTION_NAMES: Record<string, string> = {
  'job-application-operator': 'Job Search & Applications',
  'scholarship-operator': 'Scholarship Pursuit',
  'grant-hunter-operator': 'Funding & Grant Pursuit',
  'client-acquisition-operator': 'Client Acquisition',
  'airdrop-hunting-operator': 'Airdrop Eligibility & Monitoring',
}
export const MARKETED_EXECUTION_NAME_LIST = ['Job Search & Applications','Scholarship Pursuit','Funding & Grant Pursuit','Client Acquisition']
export const EXECUTION_NAME_LIST = MARKETED_EXECUTION_NAME_LIST
export const executionName = (slug: string, fallback?: string) => EXECUTION_NAMES[slug] || fallback || slug
