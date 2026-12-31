export type WaitingAction = {
  key: string
  orderId: string
  pursuitName: string
  batchId: string | null
  itemId: string | null
  title: string
  status: string
  kind: 'sign_in' | 'confirm' | 'action'
  step: string
  host: string
  link: string
  linkLabel: string
  prepared: string
  hasPrepared: boolean
  preparedSections: { label: string; text: string }[]
  after: string
  estimate: string
  deadline: string | null
  doneLabel: string
  action: 'customer_submitted' | 'done'
  needsConfirmation: boolean
  skipLabel: string
}
export function waitingActionFor(item: any): Omit<WaitingAction, 'key' | 'orderId' | 'pursuitName' | 'batchId' | 'itemId' | 'title' | 'status'>
export function waitingActionsFromOrders(orders?: any[]): WaitingAction[]
export function parsePreparedSections(value: unknown): { label: string; text: string }[]
