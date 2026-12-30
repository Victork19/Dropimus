export type NeedsField = { key: string; label: string; question: string; kind: 'upload' | 'text'; satisfiedBy: string[] }
export function attachedDocumentNames(docs: any[]): string[]
export function dedupeLinkableDocuments(docs: any[], attachedNames?: string[]): any[]
export function dedupeApprovalOrders(orders: any[]): any[]
export function parseNeedsInfo(note: string, attachedNames?: string[]): { why: string; outro: string; fields: NeedsField[]; attached: string[] }
export function needsInfoStorageKey(entry: any): string
export function genuineNeedsInfo(entry: any): { genuine: boolean; fields: NeedsField[]; reasons: string[]; categories?: string[]; blocking?: string[]; derivable?: string[]; parsed?: { why: string; outro: string; fields: NeedsField[]; attached: string[] } }
