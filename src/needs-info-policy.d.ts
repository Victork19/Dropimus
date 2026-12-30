export function needsInfoCategories(note: string): string[]
export function validateNeedsInfo(note: string, context?: any): { ok: boolean; categories: string[]; errors: string[] }
export function suppressDerivableNeedsFields(fields: any[], context?: any): any[]
