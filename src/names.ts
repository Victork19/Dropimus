// Single source for customer-facing execution names (Victor approved
// 29 Dec 2026). Server mirror: worker/pricing.js offers. Slugs never change.
export const EXECUTION_NAMES: Record<string, string> = {
  'job-application-operator': 'Job Search Sprint',
  'scholarship-operator': 'Scholarship Pursuit',
  'grant-hunter-operator': 'Funding & Grant Pursuit',
  'client-acquisition-operator': 'Client Acquisition Sprint',
  'airdrop-hunting-operator': 'Airdrop Eligibility & Monitoring',
}
export const MARKETED_EXECUTION_NAME_LIST = ['Job Search Sprint','Client Acquisition Sprint','Scholarship Pursuit','Funding & Grant Pursuit']
export const EXECUTION_NAME_LIST = MARKETED_EXECUTION_NAME_LIST
export const executionName = (slug: string, fallback?: string) => EXECUTION_NAMES[slug] || fallback || slug
