export type EvidenceSubmittedItem = {
  key: string
  orderId: string
  pursuitName: string
  batchId: string | null
  batchSeq: number
  itemId: string | null
  title: string
  destination: string
  destinationLabel: string
  status: string
  submitted: boolean
  completed: boolean
  accessScenario: string
  submissionSource: string
  submissionActor: string
  customerConfirmation: string
  destinationTermsStatus: string
  submittedAt: string | null
  proof: any | null
  proofCount: number
  preparedAt: string | null
  nextAction: string
  owner: string
  ageMs: number | null
  ageHours: number | null
}

export type EvidenceCounts = {
  submitted: EvidenceSubmittedItem[]
  submittedCount: number
  agentSubmittedCount: number
  customerAttestedCount: number
  unrecordedSubmitted: EvidenceSubmittedItem[]
  unrecordedSubmittedCount: number
  prepared: EvidenceSubmittedItem[]
  realSubmittedCount: number
  simulatedSubmittedCount: number
  preparedCount: number
  waitingOnYouCount: number
  completedCount: number
  proofRecordCount: number
  publicReadyCount: number
  termsCheckCount: number
  accountWaitingCount: number
  blockedCount: number
}

export type EvidenceSummary = EvidenceCounts & {
  byOrder: Record<string, EvidenceCounts>
}

export function evidenceSummary(orders?: any[], options?: { now?: number }): EvidenceSummary
export function proofKindOf(proof: any): string
export function itemSubmissionSource(item: any, proof?: any): string
export function itemIsSubmitted(item: any, proof?: any): boolean
