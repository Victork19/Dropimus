export type ApprovalCategory = 'pending' | 'decided' | 'expired' | 'superseded'
export type ApprovalFilter = ApprovalCategory | 'history' | 'all'
export type ApprovalRecord = {
  key: string
  entry: any
  batch: any
  category: ApprovalCategory
  label: string
  sortAt: number
  searchText: string
}
export function isCurrentApproval(entry: any, now?: number): boolean
export function approvalCategory(entry: any, batch: any, now?: number): ApprovalCategory
export function approvalCategoryLabel(category: ApprovalCategory, batch: any): string
export function approvalRecords(orders: any[], now?: number): ApprovalRecord[]
export function approvalCounts(records: ApprovalRecord[], orders?: any[]): { pending: number; decided: number; expired: number; superseded: number; history: number; needsInfo: number }
export function filterApprovalRecords(records: ApprovalRecord[], options?: { filter?: ApprovalFilter; query?: string; pursuitId?: string }): ApprovalRecord[]
export function entryMatchesApprovalSearch(entry: any, query?: string, pursuitId?: string): boolean
