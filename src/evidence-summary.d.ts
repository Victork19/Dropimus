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
  submittedAt: string | null
  proof: any | null
  proofCount: number
}

export type EvidenceSummary = {
  submitted: EvidenceSubmittedItem[]
  submittedCount: number
  preparedCount: number
  completedCount: number
  proofRecordCount: number
}

export function evidenceSummary(orders?: any[]): EvidenceSummary
