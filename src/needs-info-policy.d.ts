export function needsInfoCategories(note: string): string[]
export function validateNeedsInfo(note: string, context?: any): { ok: boolean; categories: string[]; errors: string[] }
export function suppressDerivableNeedsFields(fields: any[], context?: any): any[]
export function assessNeedsInfoAsk(note: string, context?: any): { genuine: boolean; categories: string[]; blocking: string[]; derivable: string[]; questionCount: number; reasons: string[] }
