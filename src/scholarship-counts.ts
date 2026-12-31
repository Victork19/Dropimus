// One frontend source for the shipped scholarship snapshot counts.
// Worker truth: worker/scholarship-data.js SCHOLARSHIP_COUNT and
// scholarshipDataMetrics in worker/scholarships.js. Live API values
// override these fallbacks; never blend shipped, buyer, inventory or
// honest-live counts.
export const SCHOLARSHIP_COUNTS = {
  shippedRoutes: 15204,
  verifiedShipped: 6004,
  inventoryTotal: 16498,
  closedExcluded: 1294,
  snapshot: '2026-12-30',
  snapshotLabel: '30 December 2026',
} as const
export const shippedRoutesLabel = SCHOLARSHIP_COUNTS.shippedRoutes.toLocaleString('en-NG')
export const verifiedShippedLabel = SCHOLARSHIP_COUNTS.verifiedShipped.toLocaleString('en-NG')
export const inventoryTotalLabel = SCHOLARSHIP_COUNTS.inventoryTotal.toLocaleString('en-NG')
export const closedExcludedLabel = SCHOLARSHIP_COUNTS.closedExcluded.toLocaleString('en-NG')
