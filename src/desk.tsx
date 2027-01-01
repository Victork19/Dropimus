import { Component, useEffect, useMemo, useRef, useState, type ErrorInfo, type FormEvent, type ReactNode } from 'react'
import { PasswordInput } from './password-input'
import './desk.css'
import './control-room.css'
import { Mark } from './logo'
import { CustomSelect } from './custom-select'
import { StatusPill, type StatusPillTone } from './status-pill'
import { BusySkeleton, DeskSkeleton, DoctrineSkeleton, InvoiceSkeleton, MetricsSkeleton, SettingsSkeleton, Sk, ToastSkeleton } from './skeleton'
import { evidenceSummary } from './evidence-summary.js'
import { useModalFocus } from './modal-focus'
import { clearPiiStorage } from './storage-privacy'

type InvoiceStatus = 'Draft' | 'Issued' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Cancelled'
type LineItem = { name: string; description: string; quantity: number; unitPrice: number }
type Invoice = {
  id: string; number: string; client: string; email: string; title: string; description: string
  issueDate: string; dueDate: string; currency: string; items: LineItem[]; discount: number; tax: number
  charges: number; paid: number; status: InvoiceStatus; token: string; createdAt: string
}
type DeskView = 'overview' | 'invoices' | 'executions' | 'agents' | 'operator-live' | 'doctrine' | 'catalog' | 'support' | 'operators' | 'settings'
type DoctrineRegistry = any
type AgentHealth = { score: number | null; healthLabel: string; healthUnknown?: boolean; strikes7d: number | null; strikes30d: number | null; ackMisses?: number; meaningfulMisses?: number; staleTakeovers?: number; priorityPenalty?: number; lastStrikeAt?: string | null; recentEvents?: { kind: string; points: number; orderId?: string | null; detail?: string; createdAt: string }[] }
type OpsAlert = { kind: string; entityId: string; detail: string; createdAt: string }
type Agent = { health?: AgentHealth; id: string; name: string; version?: string; status: string; presence?: 'pending_connection' | 'connected' | 'idle' | 'offline' | 'disconnected' | 'unknown'; connectionState?: string; pendingConnection?: boolean; connected?: boolean; secondsAgo?: number | null; currentAction?: string; lastMethod?: string; lastWorkAction?: string; lastWorkOrderId?: string | null; lastWorkAt?: string | null; actualWorkMinutesToday?: number; actualWorkEventsToday?: number; lastError?: string; lastSeenAt: string; firstSeenAt: string; currentOrderId?: string | null; currentBatchTitle?: string | null; currentBatchStatus?: string | null; batchesPrepared?: number; proofsUploaded?: number; calls?: number; tokensSpent?: number; inputTokens?: number; outputTokens?: number; tokensReportedAt?: string | null; revokedAt?: string | null; revokeReason?: string | null; role?: 'worker' | 'top'; claimedOrderIds?: string[]; claimedCount?: number; operatorScope?: string; operatorScopes?: string[]; scopeAll?: boolean; hasCredential?: boolean | null; credentialEnvironment?: string; externalOperator?: boolean; toolScopes?: string[]; credentialExpiresAt?: string | null; credentialEpoch?: number | null; credentialKeyId?: string | null; credentialRateLimitPerMinute?: number | null; credentialAudience?: string }
type BatchItem = { id?: string; title: string; destination: string; detail: string; captcha?: boolean; risk?: { captcha?: boolean; captcha_required?: boolean }; access_scenario?: string; destination_terms_status?: string; item_status?: string; outcome_reason?: string; next_action?: string; outcome_at?: string; customer_action?: string; access_basis?: string }
type PreparedBatch = { id?: string; title?: string; summary?: string; count?: number | null; items?: BatchItem[]; itemsHash?: string | null }
type ProofItem = { title: string; detail?: string; link?: string; uploadedAt?: string }
type BatchRecord = { id: string; seq: number; title: string; summary?: string; count?: number | null; status: string; agentName?: string; preparedAt?: string; decidedAt?: string | null; decisionSource?: string | null; proofAt?: string | null; items?: BatchItem[]; itemsHash?: string | null }
type ExecutionEntry = { id: string; slug?: string; paymentStatus?: string; itemTruth?: any; offerName: string; scopeName?: string | null; accessMode?: string | null; briefCompleteAt?: string | null; executionStartedAt?: string | null; dueAt?: string | null; leaseExpiresAt?: string | null; lastProgressAt?: string | null; doctrineAckCurrent?: boolean | null; actualWorkMinutesToday?: number; actualWorkEventsToday?: number; actualWorkOrderMinutesToday?: number; actualWorkOrderEventsToday?: number; actualWorkByAgentToday?: { agentId: string; minutes: number; events: number; lastEventAt?: string | null }[]; plannedDailyMinutes?: number; plannedSliceMinutes?: number; healthGate?: { ackCurrent: boolean; ackDeadlineAt?: string | null; meaningfulDeadlineAt?: string | null; lastMeaningfulAt?: string | null; buyerWaitingExempt?: boolean; } | null; caps?: Record<string, number> | null; lowSupply?: { state: string; remedy?: string | null }; business: string; name: string; email: string; status: string; statusLabel: string; pilotDisplay: string; depositDisplay: string; createdAt: string; updatedAt?: string; operatorNote?: string; preparedBatch?: PreparedBatch | null; proof?: ProofItem[]; batches?: BatchRecord[]; currentBatch?: BatchRecord | null; assignment?: { agentId?: string; agentName: string; claimedAt?: string | null } | null; revisionPolicy?: { limit: number; used: number; remaining: number; exhausted: boolean } }
type Allocation = { agentId: string; dailyMinutesPerExecution: number; sliceMinutes: number; maxConcurrentExecutions: number }
type CapacitySettings = { targetMinutesPerExecution: number; minimumMinutesPerExecution: number; maxQueueWaitHours: number; connectionWindowMinutes: number; manualExtraDailyMinutes: number; salesPaused: boolean; salesPauseReason?: string | null; economicsGateClearedAt?: string | null }
type CatalogReferences = { orders: number; paidOrders: number; openOrders: number; promoCodes: number; activePromoCodes: number; doctrineClaims: number }
type CatalogScope = { id: string; name: string; pilot?: boolean; upsell?: boolean; purchasable: boolean; quoteOnly?: boolean; days: number; ngn?: number; usd?: number; priceLabel?: string; caps: Record<string, number>; deliverable?: string; accessMode?: string }
type WaitlistEntry = { id: string; slug: string; scopeId: string; scopeName: string; name: string; email: string; reason: string; attributionRef?: string | null; status: string; createdAt: string }
type CatalogOffer = { category?: string; scopes?: CatalogScope[]; slug: string; rank: number; name: string; execution: string; outcome?: string; pain?: string; scope?: string; pilotNgn: number; depositNgn: number; pilotUsd: number; subNgn?: number[]; subUsd?: number[]; updatedAt?: string; active: boolean; bundle?: boolean; subNote?: string; references?: CatalogReferences; protectedFinalFive?: boolean; deletable?: boolean; deleteBlockReason?: string | null }

const STORAGE_KEY = 'dropimus-desk-invoices-v1'
const IS_DESK_HOST = typeof window !== 'undefined' && window.location.hostname === 'desk.dropimus.com'
const SITE_HOME = IS_DESK_HOST ? 'https://dropimus.com/' : '/'
const DESK_HOME = IS_DESK_HOST ? '/' : '/desk'
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const today = new Date().toISOString().slice(0, 10)
const money = (value: number, currency = 'NGN') => { try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency: /^[A-Z]{3}$/.test(currency) ? currency : 'NGN', maximumFractionDigits: 2 }).format(Number.isFinite(value) ? value : 0) } catch { return `NGN ${Number(value || 0).toFixed(2)}` } }
const dateLabel = (value: string) => { const date = new Date(`${value || ''}T12:00:00`); return Number.isNaN(date.getTime()) ? '-' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date) }
const totalOf = (invoice: Pick<Invoice, 'items' | 'discount' | 'tax' | 'charges'>) => invoice.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0) - invoice.discount + invoice.tax + invoice.charges
const token = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(24)
    globalThis.crypto.getRandomValues(bytes)
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  }
  throw new Error('Secure randomness is unavailable in this browser.')
}
const readInvoices = (): Invoice[] => [] // legacy local invoices retired: public invoices load from the API only
const fromApiInvoice = (row: any): Invoice => ({ id: row.id, number: row.invoice_number || row.number, client: row.client_name || row.client || '', email: row.client_email || row.email || '', title: row.title || '', description: row.description || '', issueDate: row.issue_date || row.issueDate, dueDate: row.due_date || row.dueDate, currency: row.currency || 'NGN', items: (row.items || []).map((item: any) => ({ name: item.name, description: item.description || '', quantity: Number(item.quantity), unitPrice: Number(item.unit_price_minor || 0) / 100 })), discount: Number(row.discount_minor || 0) / 100, tax: Number(row.tax_minor || 0) / 100, charges: Number(row.charges_minor || 0) / 100, paid: Number(row.paid_minor || 0) / 100, status: row.status, token: row.token || row.public_token || '', createdAt: row.created_at || new Date().toISOString() })
class DeskApiError extends Error { status: number; code?: string; retryAfterUtc?: string; constructor(message: string, status: number, code?: string, retryAfterUtc?: string) { super(message); this.status = status; this.code = code; this.retryAfterUtc = retryAfterUtc } }
export const deskPausedMessage = (retryAfterUtc?: string) => { const when = retryAfterUtc ? new Date(retryAfterUtc) : null; const label = when && !Number.isNaN(when.getTime()) ? when.toLocaleString('en-GB', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }) : 'the daily reset'; return `Desk data is paused until ${label} to protect buyer sign-in, payment and downloads. Backend is connected, requests and agents are not deleted, and data returns automatically. Counts below are paused, not zero.` }
async function deskApi(path: string, options?: RequestInit) {
  // Network failures surface as a raw browser "Failed to fetch". Retry
  // idempotent GETs once and translate the error into an action Victor
  // can take. Mutations are never retried blindly.
  const method = String(options?.method || 'GET').toUpperCase()
  const attempts = method === 'GET' ? 2 : 1
  let lastError: unknown = null
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(`${API_BASE_URL}${path}`, { ...options, signal: options?.signal || AbortSignal.timeout(method === 'GET' ? 20000 : 30000), credentials: 'include', headers: { 'Content-Type': 'application/json', 'x-dropimus-desk': '1', ...(options?.headers || {}) } })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) { if (payload.code === 'step_up_required') window.dispatchEvent(new CustomEvent('dropimus:step-up')); const message = payload.code === 'd1_emergency_degrade' ? deskPausedMessage(payload.retryAfterUtc) : payload.error || `Request failed (${response.status})`; throw new DeskApiError(message, response.status, payload.code, payload.retryAfterUtc) }
      return payload
    } catch (error) {
      if (error instanceof DeskApiError) throw error
      lastError = error
      if (attempt + 1 < attempts) await new Promise((resolve) => window.setTimeout(resolve, 800))
    }
  }
  throw new Error('Desk could not reach Dropimus. Check your connection or VPN, then tap Retry.')
}

function statusFor(invoice: Invoice): InvoiceStatus {
  const total = totalOf(invoice)
  if (invoice.status === 'Draft' || invoice.status === 'Cancelled') return invoice.status
  if (invoice.paid >= total) return 'Paid'
  if (invoice.paid > 0) return 'Partially Paid'
  if (invoice.dueDate < today) return 'Overdue'
  return 'Issued'
}

const Icon = ({ name }: { name: 'grid' | 'receipt' | 'settings' | 'queue' | 'network' | 'catalog' }) => <svg className="nav-icon-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{name === 'grid' && <><rect x="3" y="3" width="5" height="5" /><rect x="12" y="3" width="5" height="5" /><rect x="3" y="12" width="5" height="5" /><rect x="12" y="12" width="5" height="5" /></>}{name === 'receipt' && <><path d="M5 3h10v14l-2-1.5L10 17l-3-1.5L5 17V3Z" /><path d="M8 7h4M8 10h4" /></>}{name === 'settings' && <><circle cx="10" cy="10" r="3" /><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M15.7 4.3l-1.4 1.4M5.7 14.3l-1.4 1.4" /></>}{name === 'queue' && <><path d="M4 5h12M4 10h8M4 15h5" /><path d="m14 13 3 3-3 3" /></>}{name === 'network' && <><circle cx="10" cy="4" r="2" /><circle cx="4" cy="15" r="2" /><circle cx="16" cy="15" r="2" /><path d="m8.8 5.7-3.6 7.5M11.2 5.7l3.6 7.5M6 15h8" /></>}{name === 'catalog' && <><path d="M4 5h12M4 10h12M4 15h8" /><path d="M15 13v4M13 15h4" /></>}</svg>

export function DeskRouter() {
  const path = window.location.pathname
  if (path.startsWith('/invoice/')) {
    let invoiceToken = ''
    try { invoiceToken = decodeURIComponent(path.split('/').pop() || '') } catch { invoiceToken = '' }
    return <PublicInvoice tokenValue={invoiceToken} />
  }
  return <DeskErrorBoundary><DeskApp /></DeskErrorBoundary>
}

class DeskErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Dropimus Desk render error', error, info) }
  render() {
    if (this.state.error) return <div className="desk-error-screen"><h1>Desk could not load</h1><p>{this.state.error.message || 'An unexpected dashboard error occurred.'}</p><button className="desk-primary" onClick={() => window.location.reload()}>Reload Desk</button></div>
    return this.props.children
  }
}

function LoginScreen({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => { event.preventDefault(); setBusy(true); setError(''); try { await deskApi('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }); const me = await deskApi('/api/auth/me'); if (!me.authenticated) throw new Error('Login did not stick in this browser. Allow cookies for desk.dropimus.com, then sign in again.'); onLogin() } catch (err) { setError(err instanceof Error ? err.message : 'Login failed') } finally { setBusy(false) } }
  return <div className="desk-login"><div className="desk-login-card"><a className="desk-brand" href="/"><Mark /><span>Dropimus <small>Desk</small></span></a><h1>Sign in</h1><p>Watch flow, blockers, agents and proof as work moves.</p><form onSubmit={submit}><label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoFocus autoComplete="email" /></label><PasswordInput label="Password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" />{error && <p className="form-error" role="alert">{error}</p>}<button className="desk-primary" disabled={busy}>{'Sign in'}{busy && <BusySkeleton />}</button></form></div></div>
}

function DeskApp() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [authenticated, setAuthenticated] = useState<boolean | null>(null)
  const [view, setView] = useState<DeskView>('executions')
  const [showCreate, setShowCreate] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => { if (!notice || notice === '__skeleton__') return; const timer = window.setTimeout(() => setNotice(''), 6000); return () => window.clearTimeout(timer) }, [notice])
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'All' | InvoiceStatus>('All')
  const [agents, setAgents] = useState<Agent[]>([])
  const [opsAlerts, setOpsAlerts] = useState<OpsAlert[]>([])
  const [executions, setExecutions] = useState<ExecutionEntry[]>([])
  const [controlRoomError, setControlRoomError] = useState('')
  const [deskPausedUntil, setDeskPausedUntil] = useState('')
  const controlRoomLoad = useRef<Promise<void> | null>(null)
  const [catalog, setCatalog] = useState<CatalogOffer[]>([])
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([])
  const [supportCases, setSupportCases] = useState<any[]>([])
  const [supportUnread, setSupportUnread] = useState(0)
  const [stepUpNeeded, setStepUpNeeded] = useState(false)
  const [stepUpPassword, setStepUpPassword] = useState('')
  const [stepUpError, setStepUpError] = useState('')
  const [invoiceAction, setInvoiceAction] = useState('')
  const [doctrine, setDoctrine] = useState<DoctrineRegistry | null>(null)
  const [doctrineError, setDoctrineError] = useState('')
  const [doctrineLoading, setDoctrineLoading] = useState(false)
  const [metrics, setMetrics] = useState<any>(null)
  const [metricsError, setMetricsError] = useState('')
  const [delivery, setDelivery] = useState<any>(null)
  const [deliveryError, setDeliveryError] = useState('')
  const [issuedAdmissionCode, setIssuedAdmissionCode] = useState('')
  const [operatorStatement, setOperatorStatement] = useState<any>(null)
  const [operatorError, setOperatorError] = useState('')
  const [allocations, setAllocations] = useState<Allocation[]>([])
  const [capacity, setCapacity] = useState<any>(null)
  const [capacitySettings, setCapacitySettings] = useState<CapacitySettings | null>(null)
  const handleDeskError = (error: Error) => { if (error instanceof DeskApiError && error.code === 'step_up_required') { setStepUpNeeded(true); setNotice('Confirm your password to continue with this sensitive Desk action.'); return true } if (error instanceof DeskApiError && error.status === 401) { setAuthenticated(false); setLoadError(''); setControlRoomError(''); return true } return false }
  useEffect(() => { const onStepUp = () => { setStepUpNeeded(true); setNotice('Confirm your password to continue. Sensitive Desk actions need confirmation within the last 15 minutes.') }; window.addEventListener('dropimus:step-up', onStepUp); return () => window.removeEventListener('dropimus:step-up', onStepUp) }, [])
  const closeStepUp = () => { setStepUpNeeded(false); setStepUpPassword(''); setStepUpError('') }
  useEffect(() => {
    if (!stepUpNeeded) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') closeStepUp() }
    window.addEventListener('keydown', onKeyDown)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', onKeyDown) }
  }, [stepUpNeeded])
  const submitStepUp = async (event: FormEvent) => { event.preventDefault(); setStepUpError(''); try { await deskApi('/api/auth/step-up', { method: 'POST', body: JSON.stringify({ password: stepUpPassword }) }); setStepUpPassword(''); setStepUpNeeded(false); setNotice('Password confirmed. Retry the sensitive action.'); loadInvoices(); void loadCatalog(); void loadDelivery() } catch (error) { setStepUpError(error instanceof Error ? error.message : 'Password confirmation failed.') } }
  const loadInvoices = () => deskApi('/api/invoices').then((rows) => { if (!Array.isArray(rows)) throw new Error('The Worker returned an invalid invoice response.') ; setInvoices(rows.map(fromApiInvoice)); setLoadError('') }).catch((error: Error) => { if (!handleDeskError(error)) setLoadError(error.message || 'Invoices could not be loaded.') })
  const loadControlRoom = async () => {
    // One request, deduped: the queue payload already carries agent
    // presence. Firing /api/agents and the queue together doubled the
    // heaviest Desk reads and produced "Failed to fetch" under load.
    // A failed refresh keeps the last good agents and queue on screen.
    if (controlRoomLoad.current) return controlRoomLoad.current
    const run = (async () => {
      try {
        const payload = await deskApi('/api/executions/operator/queue')
        setExecutions(Array.isArray(payload.entries) ? payload.entries : [])
        const presence = payload.agents || {}
        if (Array.isArray(payload.opsAlerts)) setOpsAlerts(payload.opsAlerts)
        setDeskPausedUntil('')
        // Presence failure must never read as zero agents. The queue
        // flags it (agentsError); fall back to the lighter agents read,
        // and if that also fails keep last good agents with a truthful
        // error instead of an empty registry.
        if (payload.agentsError || presence.error || !Array.isArray(presence.agents)) {
          try {
            const direct = await deskApi('/api/agents')
            if (Array.isArray(direct.agents)) setAgents(direct.agents)
            if (Array.isArray(direct.opsAlerts)) setOpsAlerts(direct.opsAlerts)
            setControlRoomError('')
          } catch {
            setControlRoomError('Agents could not be loaded just now. Requests below are current. Tap Retry in Agents.')
          }
        } else {
          setAgents(presence.agents)
          setControlRoomError('')
        }
      } catch (error) {
        const reason = error instanceof Error ? error : new Error('The execution queue could not be loaded.')
        if (reason instanceof DeskApiError && reason.code === 'd1_emergency_degrade') setDeskPausedUntil(reason.retryAfterUtc || 'paused')
        if (!handleDeskError(reason)) setControlRoomError(reason.message)
        // Fallback: agents alone are lighter than the full queue.
        try {
          const payload = await deskApi('/api/agents')
          if (Array.isArray(payload.agents)) setAgents(payload.agents)
          if (Array.isArray(payload.opsAlerts)) setOpsAlerts(payload.opsAlerts)
        } catch { /* keep last good data and the queue error above */ }
      }
    })()
    controlRoomLoad.current = run
    try { await run } finally { if (controlRoomLoad.current === run) controlRoomLoad.current = null }
  }
  const loadDoctrine = async () => {
    setDoctrineLoading(true)
    try {
      const registry = await deskApi('/api/doctrine')
      if (!registry?.doctrine?.version || !Array.isArray(registry.pursuits)) throw new Error('The Worker returned an incomplete Doctrine registry.')
      setDoctrine(registry)
      setDoctrineError('')
    } catch (error) {
      const reason = error instanceof Error ? error : new Error('AI Agent Doctrine could not be loaded.')
      if (!handleDeskError(reason)) setDoctrineError(reason.message)
    } finally { setDoctrineLoading(false) }
  }
  const openDoctrine = () => { setView('doctrine'); void loadDoctrine() }
  const loadMetrics = async () => { try { setMetrics(await deskApi('/api/desk/metrics')); setMetricsError('') } catch (error) { const reason = error instanceof Error ? error : new Error('Verified metrics could not be loaded.'); if (!handleDeskError(reason)) setMetricsError(reason.message) } }
  const loadDelivery = async () => { try { setDelivery(await deskApi('/api/desk/delivery')); setDeliveryError('') } catch (error) { const reason = error instanceof Error ? error : new Error('Delivery and refund queue could not be loaded.'); if (!handleDeskError(reason)) setDeliveryError(reason.message) } }
  const issueAdmissionCode = async () => { try { const result = await deskApi('/api/desk/admission-codes', { method: 'POST', body: JSON.stringify({ maxUses: 1, expiresDays: 7, note: 'Optional priority code' }) }); setIssuedAdmissionCode(result.code || ''); setNotice('Admission code issued. Copy it now, only its hash is stored.'); await loadDelivery() } catch (error) { setNotice(error instanceof Error ? error.message : 'Admission code could not be issued') } }
  const loadOperators = async () => { try { setOperatorStatement(await deskApi('/api/desk/operators')); setOperatorError('') } catch (error) { const reason = error instanceof Error ? error : new Error('Operator ledger could not be loaded.'); if (!handleDeskError(reason)) setOperatorError(reason.message) } }
  const loadAllocations = async () => { try { const payload = await deskApi('/api/desk/agent-allocations'); setAllocations(Array.isArray(payload.allocations) ? payload.allocations : []); setCapacity(payload.capacity || null); setCapacitySettings(payload.capacitySettings || null) } catch { /* defaults apply */ } }
  const loadCatalog = async () => { try { const payload = await deskApi('/api/executions/catalog'); setCatalog(Array.isArray(payload.offers) ? payload.offers : []); setWaitlist(Array.isArray(payload.waitlist) ? payload.waitlist : []); setSupportCases(Array.isArray(payload.supportCases) ? payload.supportCases : []); setSupportUnread(Number(payload.supportUnread || 0)) } catch (error) { const reason = error instanceof Error ? error : new Error('The catalog could not be loaded.'); if (!handleDeskError(reason)) setControlRoomError(reason.message) } }
  useEffect(() => { if (!authenticated) return; let lastPoll = Date.now(); const tick = (returned = false) => { const now = Date.now(); const due = returned ? 30000 : 120000; if (!document.hidden && now - lastPoll >= due) { lastPoll = now; void loadControlRoom() } }; const onReturn = () => tick(true); const timer = window.setInterval(() => tick(false), 60000); window.addEventListener('focus', onReturn); document.addEventListener('visibilitychange', onReturn); return () => { window.clearInterval(timer); window.removeEventListener('focus', onReturn); document.removeEventListener('visibilitychange', onReturn) } }, [authenticated])
  useEffect(() => { deskApi('/api/auth/me').then((result) => { setAuthenticated(Boolean(result.authenticated)); if (result.authenticated) { void loadControlRoom() } }).catch(() => setAuthenticated(false)) }, [])
  const totals = useMemo(() => invoices.reduce((acc, invoice) => { const total = totalOf(invoice); const status = statusFor(invoice); acc.value += total; acc.received += invoice.paid; if (status === 'Paid') acc.paid += 1; if (status === 'Overdue') acc.overdue += 1; return acc }, { value: 0, received: 0, paid: 0, overdue: 0 }), [invoices])
  if (authenticated === null) return <DeskSkeleton />
  if (!authenticated) return <LoginScreen onLogin={() => { setAuthenticated(true); void loadControlRoom() }} />
  const save = (next: Invoice[]) => setInvoices(next)
  const persistInvoice = async (invoice: Invoice) => { const saved = await deskApi('/api/invoices', { method: 'POST', body: JSON.stringify(invoice) }); const rows = await deskApi('/api/invoices'); setInvoices(rows.map((row: any) => { const next = fromApiInvoice(row); return next.id === saved.id ? { ...next, token: saved.token } : next })); setNotice(saved.status === 'Issued' ? 'Invoice issued and ready to share' : 'Draft invoice saved'); window.setTimeout(() => setNotice(''), 2600) }
  const visible = invoices.filter((invoice) => {
    const matchesQuery = `${invoice.number} ${invoice.client} ${invoice.title}`.toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (filter === 'All' || statusFor(invoice) === filter)
  })
  const issue = async (invoice: Invoice) => { if (invoiceAction) return; setInvoiceAction(`${invoice.id}:issue`); try { await deskApi(`/api/invoices/${invoice.id}/issue`, { method: 'POST' }); const rows = await deskApi('/api/invoices'); setInvoices(rows.map(fromApiInvoice)); setNotice('Invoice issued and ready to share') } catch (error) { setNotice(error instanceof Error ? error.message : 'Invoice could not be issued') } finally { setInvoiceAction(''); window.setTimeout(() => setNotice(''), 2400) } }
  const updateExecution = async (id: string, payload: Record<string, unknown>) => { try { await deskApi('/api/executions/operator/update', { method: 'POST', body: JSON.stringify({ id, ...payload }) }); setNotice('Execution updated'); await loadControlRoom() } catch (error) { setNotice(error instanceof Error ? error.message : 'Execution could not be updated') } window.setTimeout(() => setNotice(''), 2600) }
  const ensureToken = async (invoice: Invoice) => { if (invoice.token) return invoice.token; const result = await deskApi(`/api/invoices/${invoice.id}/public-link`, { method: 'POST' }); setInvoices((current) => current.map((item) => item.id === invoice.id ? { ...item, token: result.token } : item)); return result.token }
  const openInvoice = async (invoice: Invoice) => { if (invoiceAction) return; setInvoiceAction(`${invoice.id}:view`); try { const tokenValue = await ensureToken(invoice); window.open(`/invoice/${encodeURIComponent(tokenValue)}`, '_blank', 'noopener,noreferrer') } catch (error) { setNotice(error instanceof Error ? error.message : 'Invoice link could not be created.') } finally { setInvoiceAction('') } }
  const copyLink = async (invoice: Invoice) => { if (invoiceAction) return; setInvoiceAction(`${invoice.id}:copy`); try { if (!navigator.clipboard) throw new Error('Clipboard unavailable'); const invoiceToken = await ensureToken(invoice); await navigator.clipboard.writeText(`${window.location.origin}/invoice/${invoiceToken}`); setNotice('Fresh public invoice link copied. Any older copied link for this invoice no longer works.') } catch { setNotice('Copy failed. Use View, then copy the link manually.') } finally { setInvoiceAction('') } window.setTimeout(() => setNotice(''), 2400) }
  const viewTitle = view === 'overview' ? 'Overview' : view === 'invoices' ? 'Invoices' : view === 'executions' ? 'Requests' : view === 'agents' ? 'AI agents' : view === 'operator-live' ? 'Needs you' : view === 'doctrine' ? 'AI Agent Doctrine' : view === 'catalog' ? 'Catalog' : view === 'support' ? 'Support' : view === 'operators' ? 'Operators' : 'Settings'
  const liveAgents = agents.filter((agent) => agent.presence === 'connected' || agent.connected).length
  return <div className="desk-shell">
    <aside className="desk-sidebar">
      <a className="desk-brand" href={DESK_HOME}><Mark tone="dark" /><span>Dropimus <small>Desk</small></span></a>
      <nav className="desk-nav" aria-label="Desk navigation">
        <button className={view === 'executions' ? 'active' : ''} aria-current={view === 'executions' ? 'page' : undefined} onClick={() => { setView('executions'); void loadControlRoom() }}><span><Icon name="queue" /></span>Requests <b>{deskPausedUntil && !executions.length ? 'Paused' : executions.length}</b></button>
        <button className={view === 'operator-live' ? 'active' : ''} aria-current={view === 'operator-live' ? 'page' : undefined} onClick={() => setView('operator-live')}><span><Icon name="network" /></span>Needs you</button>
        <button className={view === 'agents' ? 'active' : ''} aria-current={view === 'agents' ? 'page' : undefined} onClick={() => { setView('agents'); void loadControlRoom() }}><span><Icon name="network" /></span>Agents <b>{deskPausedUntil && !agents.length ? 'Paused' : `${liveAgents}/${agents.length}`}</b></button>
        <button className={view === 'overview' ? 'active' : ''} aria-current={view === 'overview' ? 'page' : undefined} onClick={() => { setView('overview'); loadInvoices(); void loadMetrics(); void loadDelivery(); void loadDoctrine() }}><span><Icon name="grid" /></span>Overview</button>
        <details className="desk-nav-more">
          <summary>More{supportUnread > 0 ? ` (${supportUnread})` : ''}</summary>
          <button className={view === 'support' ? 'active' : ''} onClick={() => { setView('support'); void loadCatalog() }}><span><Icon name="queue" /></span>Support{supportUnread > 0 && <b>{supportUnread}</b>}</button>
          <button className={view === 'invoices' ? 'active' : ''} onClick={() => { setView('invoices'); loadInvoices() }}><span><Icon name="receipt" /></span>Invoices <b>{invoices.length}</b></button>
          <button className={view === 'catalog' ? 'active' : ''} onClick={() => { setView('catalog'); void loadCatalog() }}><span><Icon name="catalog" /></span>Catalog <b>{catalog.length}</b></button>
          <button className={view === 'doctrine' ? 'active' : ''} onClick={openDoctrine}><span><Icon name="catalog" /></span>Doctrine <b>{doctrine?.doctrine?.version || (doctrineLoading ? 'Loading' : 'Open')}</b></button>
          <button className={view === 'operators' ? 'active' : ''} onClick={() => { setView('operators'); void loadOperators() }}><span><Icon name="network" /></span>Operators</button>
          <button className={view === 'settings' ? 'active' : ''} onClick={() => setView('settings')}><span><Icon name="settings" /></span>Settings</button>
        </details>
      </nav>
      <div className="desk-side-bottom"><div className="desk-admin"><span>VK</span><div><strong>Dropimus Admin</strong><small>Administrator</small></div></div><a href={SITE_HOME}>Back to Dropimus</a></div>
    </aside>
    <main className="desk-main">
      <header className="desk-header"><div><h1>{viewTitle}</h1></div><div className="desk-header-actions"><StatusPill tone={liveAgents ? 'ok' : 'muted'} size="compact">{agents.length ? `${liveAgents} of ${agents.length} agents connected` : deskPausedUntil ? 'Desk data paused, backend connected' : 'No agents connected'}</StatusPill>{(view === 'overview' || view === 'invoices') && <button className="desk-primary" onClick={() => setShowCreate(true)}>New invoice</button>}</div></header>
      {notice === '__skeleton__' ? <div className="desk-toast" aria-busy="true" aria-label="Invoice"><ToastSkeleton /></div> : notice && <div className="desk-toast">{notice}</div>}
      {deskPausedUntil && <div className="desk-alert" role="alert">{deskPausedMessage(deskPausedUntil === 'paused' ? undefined : deskPausedUntil)}</div>}
      {loadError && <div className="desk-alert">{loadError} <button onClick={loadInvoices}>Retry</button></div>}
      {stepUpNeeded && <div className="desk-stepup-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeStepUp() }}><form className="desk-stepup-sheet" onSubmit={submitStepUp} role="dialog" aria-modal="true" aria-labelledby="desk-stepup-title"><header><div><h3 id="desk-stepup-title">Confirm password</h3><p>Sensitive Desk actions need a fresh password confirmation.</p></div><button className="desk-stepup-close" type="button" onClick={closeStepUp} aria-label="Close password confirmation">×</button></header><label>Desk password<input type="password" value={stepUpPassword} onChange={(e) => setStepUpPassword(e.target.value)} autoComplete="current-password" required autoFocus /></label>{stepUpError && <p className="desk-stepup-error" role="alert">{stepUpError}</p>}<div className="desk-stepup-actions"><button className="desk-secondary" type="button" onClick={closeStepUp}>Cancel</button><button className="desk-primary" type="submit">Confirm and continue</button></div></form></div>}
      {view === 'overview' && <Overview invoices={invoices} totals={totals} executions={executions} agents={agents} metrics={metrics} metricsError={metricsError} onRefreshMetrics={loadMetrics} delivery={delivery} deliveryError={deliveryError} onRefreshDelivery={loadDelivery} onNotice={setNotice} issuedAdmissionCode={issuedAdmissionCode} onIssueAdmissionCode={issueAdmissionCode} onOpen={() => setView('invoices')} onCreate={() => setShowCreate(true)} doctrine={doctrine} doctrineLoading={doctrineLoading} doctrineError={doctrineError} opsAlerts={opsAlerts} onOpenExecutions={() => setView('executions')} onOpenAgents={() => { setView('agents'); void loadControlRoom() }} onOpenDoctrine={openDoctrine} />}
      {view === 'invoices' && <InvoiceRegister invoices={visible} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} onIssue={issue} onCopy={copyLink} onView={openInvoice} invoiceAction={invoiceAction} onCreate={() => setShowCreate(true)} />}
      {view === 'executions' && <ExecutionsQueue entries={executions} agents={agents} opsAlerts={opsAlerts} allocations={allocations} capacity={capacity} capacitySettings={capacitySettings} onAllocations={setAllocations} onCapacity={(nextCapacity, nextSettings) => { setCapacity(nextCapacity); setCapacitySettings(nextSettings) }} error={controlRoomError} paused={Boolean(deskPausedUntil)} onRefresh={loadControlRoom} onUpdate={updateExecution} onLoadSettings={loadAllocations} onNotice={setNotice} />}
      {view === 'agents' && <AgentsView agents={agents} opsAlerts={opsAlerts} error={controlRoomError} paused={Boolean(deskPausedUntil)} onRefresh={loadControlRoom} />}
      {view === 'operator-live' && <OperatorLiveView onOpenExecutions={() => setView('executions')} />}
      {view === 'doctrine' && <DoctrineView registry={doctrine} error={doctrineError} loading={doctrineLoading} onRefresh={loadDoctrine} onRegistry={setDoctrine} />}
      {view === 'catalog' && <CatalogView offers={catalog} waitlist={waitlist} onSaved={loadCatalog} onNotice={setNotice} />}
      {view === 'support' && <SupportView supportCases={supportCases} onSaved={loadCatalog} onNotice={setNotice} />}
      {view === 'operators' && <OperatorsView statement={operatorStatement} error={operatorError} agents={agents} onRefresh={loadOperators} />}
      {view === 'settings' && <Settings />}
    </main>
    {showCreate && <CreateInvoice onClose={() => setShowCreate(false)} onSave={async (invoice) => { setNotice('__skeleton__'); setShowCreate(false); setView('invoices'); try { await persistInvoice(invoice); setNotice('Invoice created successfully') } catch (error) { setNotice(error instanceof Error ? error.message : 'Invoice could not be created') } window.setTimeout(() => setNotice(''), 3000) }} />}
  </div>
}

const WorkIcon = ({ name }: { name: string }) => { const paths: Record<string, string> = { check: 'M4 12l5 5L20 6', x: 'M6 6l12 12M18 6L6 18', clock: 'M12 6v6l4 2', bolt: 'M13 2L4 14h6l-1 8 9-12h-6l1-8z', proof: 'M6 3h9l4 4v14H6z M15 3v4h4', queue: 'M4 6h16M4 12h16M4 18h10', agent: 'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z M4 21c1-4 4-6 8-6s7 2 8 6', refresh: 'M20 12a8 8 0 1 1-2-5.7M20 3v5h-5' }; return <svg className="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{name === 'clock' && <circle cx="12" cy="12" r="9" />}<path d={paths[name] || paths.check} /></svg> }
const STATUS_PRIORITY: Record<string, number> = { awaiting_approval: 0, needs_info: 1, rejected_by_user: 2, proof_ready: 3, agent_working: 4, in_delivery: 5, queued: 6, approved: 7, awaiting_payment: 8, payment_failed: 9 }
const statusTone = (status: string): StatusPillTone => status === 'awaiting_approval' || status === 'needs_info' ? 'action' : status === 'proof_ready' ? 'dark' : status === 'payment_failed' || status === 'rejected_by_user' ? 'primary' : status === 'agent_working' || status === 'in_delivery' ? 'ok' : 'muted'
const invoiceStatusTone = (status: InvoiceStatus): StatusPillTone => status === 'Paid' ? 'dark' : status === 'Partially Paid' || status === 'Overdue' ? 'action' : status === 'Issued' ? 'ok' : 'muted'
const batchLine = (entry: ExecutionEntry) => entry.currentBatch ? `Batch ${entry.currentBatch.seq}: ${entry.currentBatch.title}` : entry.preparedBatch?.title ? `Batch: ${entry.preparedBatch.title}` : ''

function OpsAlertsPanel({ alerts }: { alerts: OpsAlert[] }) {
  const healthKinds = new Set(['ack_deadline_missed','meaningful_work_deadline_missed','stale_claim_takeover','capacity_release','agent_health_penalty_cleared','confidentiality_breach','approved_delivery_stale','lease_expired','eligible_work_unclaimed','no_connected_agent'])
  const visible = alerts.filter((alert) => healthKinds.has(alert.kind)).slice(0, 8)
  if (!visible.length) return <section className="ops-alert-panel clear" aria-label="Agent health alerts"><div><strong>Agent health gates clear</strong><p>Doctrine, NDA and SCAR acknowledgement due in 8 minutes. Meaningful work due in 20 minutes on approved delivery, 45 minutes on general work. Misses force release and escalate.</p></div><StatusPill tone="ok" size="compact">No active alert</StatusPill></section>
  return <section className="ops-alert-panel" aria-label="Agent health alerts" role="alert"><div className="ops-alert-head"><div><strong>Agent health alerts</strong><p>Force releases and escalations land here. Internal Desk only, no email.</p></div><StatusPill tone="action" size="compact">{visible.length} recent</StatusPill></div><div className="ops-alert-list">{visible.map((alert, index) => <article key={`${alert.kind}-${alert.entityId}-${alert.createdAt}-${index}`}><strong>{alert.kind.replaceAll('_', ' ')}</strong><p>{alert.detail}</p><small>{alert.entityId} · {new Date(alert.createdAt).toLocaleString()}</small></article>)}</div></section>
}


function ageLabel(value?: string | null) {
  if (!value) return 'age unknown'
  const ms = Date.parse(String(value).includes('T') ? value : `${String(value).replace(' ', 'T')}Z`)
  if (!Number.isFinite(ms)) return 'age unknown'
  const mins = Math.max(0, Math.floor((Date.now() - ms) / 60000))
  return mins < 60 ? `${mins}m old` : mins < 1440 ? `${Math.floor(mins / 60)}h old` : `${Math.floor(mins / 1440)}d old`
}

function FlowMap({ executions, agents, doctrine, doctrineLoading = false, doctrineError = '', opsAlerts, onOpenExecutions, onOpenAgents, onOpenDoctrine }: { executions: ExecutionEntry[]; agents: Agent[]; doctrine: DoctrineRegistry | null; doctrineLoading?: boolean; doctrineError?: string; opsAlerts: OpsAlert[]; onOpenExecutions: () => void; onOpenAgents: () => void; onOpenDoctrine: () => void }) {
  const [lane, setLane] = useState('all')
  const live = agents.filter((agent) => agent.presence === 'connected' || agent.connected).length
  const idle = agents.filter((agent) => agent.presence === 'idle').length
  const currentItems = executions.flatMap((entry) => (entry.currentBatch?.items || []).map((item) => ({ entry, item })))
  const truth = evidenceSummary(executions)
  const submittedKeys = { size: truth.submittedCount }
  const countItem = (fn: (item: BatchItem) => boolean) => currentItems.filter(({ item }) => fn(item)).length
  const publicReady = truth.publicReadyCount
    const prohibited = countItem((item) => item.destination_terms_status === 'prohibited' || item.item_status === 'replaced')
  const accountLane = truth.accountWaitingCount
  const blockedItems = currentItems.filter(({ item }) => ['blocked', 'awaiting_customer_auth', 'awaiting_customer_action'].includes(item.item_status || ''))
  const decisions = executions.filter((entry) => entry.status === 'awaiting_approval').length
  const needs = executions.filter((entry) => entry.status === 'needs_info').length
  const proofs = executions.reduce((sum, entry) => sum + (entry.proof?.length || 0), 0)
  const ackCurrent = executions.filter((entry) => entry.doctrineAckCurrent).length
  const claimed = executions.filter((entry) => entry.assignment?.agentId).length
  const nodes = [
    { id: 'orders', label: 'Orders', value: executions.length, detail: `${claimed} claimed · ${decisions} decisions · ${needs} needs info`, action: onOpenExecutions },
    { id: 'agents', label: 'Agents', value: `${live}/${agents.length}`, detail: `${idle} idle · ${Math.max(0, agents.length - live - idle)} offline`, action: onOpenAgents },
    { id: 'doctrine', label: 'Doctrine + SCAR', value: doctrine?.doctrine?.version || (doctrineLoading ? 'Loading' : 'Unavailable'), detail: doctrine ? `SCAR ${doctrine.scarLayer?.version || 'version unavailable'} · ${doctrine.scarLayer?.count ?? 0} gates · ${ackCurrent} ack current` : doctrineLoading ? 'Loading Doctrine registry' : doctrineError || 'Doctrine registry could not be loaded. Open Doctrine to retry.', action: onOpenDoctrine },
    { id: 'groq', label: 'Groq', value: !doctrine ? (doctrineLoading ? 'Loading' : 'Unavailable') : doctrine.groqReviewer?.configured ? 'Configured' : 'Not configured', detail: !doctrine ? (doctrineLoading ? 'Loading Groq status' : 'Groq status unavailable. Open Doctrine to retry.') : `${doctrine.groqReviewer?.model || 'Model not reported'} · ${(doctrine.groqReviewEvents || []).length} recent classifications`, action: onOpenDoctrine },
    { id: 'public', label: 'Public lane', value: publicReady, detail: `Permitted by default, browser cursor · ${prohibited} prohibited or replaced`, action: onOpenExecutions },
    { id: 'account', label: 'Account lane', value: accountLane, detail: 'Pauses for buyer authentication or restricted step', action: onOpenExecutions },
    { id: 'submitted', label: 'Submissions', value: submittedKeys.size, detail: `${truth.realSubmittedCount} real · ${proofs} proof records`, action: onOpenExecutions },
    { id: 'blocked', label: 'Blockers', value: blockedItems.length + decisions + needs, detail: `${opsAlerts.length} ops alerts · reasons and aging below`, action: onOpenExecutions },
  ]
  const drill = lane === 'public' ? currentItems.filter(({ item }) => item.access_scenario === 'public_no_login')
    : lane === 'account' ? currentItems.filter(({ item }) => ['account_based', 'restricted_identity'].includes(item.access_scenario || ''))
    : lane === 'submitted' ? truth.submitted.map((item) => ({ entry: executions.find((entry) => entry.id === item.orderId) || executions[0], item: { id: item.itemId || undefined, title: item.title, destination: item.destination, detail: '', item_status: item.status, outcome_at: item.submittedAt || undefined, outcome_reason: item.proof?.submissionId ? `Submission ${item.proof.submissionId}` : item.proof ? 'Proof recorded' : 'Receipt pending' } }))
    : lane === 'blocked' ? blockedItems
    : currentItems
  const stages = [
    { title: 'Intake', nodes: nodes.slice(0, 2) },
    { title: 'Guardrails', nodes: nodes.slice(2, 4) },
    { title: 'Lanes', nodes: nodes.slice(4, 6) },
    { title: 'Outcome', nodes: nodes.slice(6, 8) },
  ]
  const waiting = blockedItems.length + decisions + needs
  const activeNode = nodes.find((node) => node.id === lane)
  return <section className="desk-panel flow-map" aria-label="Live orchestration flow map">
    <div className="flow-head">
      <div><h3>Live orchestration</h3><p>Same submitted count as buyer Overview, Pursuit and Evidence. Prepared is not submitted. Public no-login work is permitted by default and moves through the browser cursor without the buyer; only explicit prohibition, CAPTCHA, legal, signing, spend or restricted steps pause.</p></div>
      <StatusPill tone={waiting ? 'action' : 'ok'} size="compact">{waiting} blocked or waiting</StatusPill>
    </div>
    <dl className="flow-summary" aria-label="Orchestration summary">
      <div><dt>Submitted</dt><dd>{submittedKeys.size}</dd><span>{proofs} proof {proofs === 1 ? 'record' : 'records'}</span></div>
      <div className="is-public"><dt>Public ready</dt><dd>{publicReady}</dd><span>Permitted by default</span></div>
      <div><dt>Agents live</dt><dd>{live}<small> / {agents.length}</small></dd><span>{claimed} orders claimed</span></div>
      <div><dt>Blocked or waiting</dt><dd>{waiting}</dd><span>{decisions} decisions · {needs} needs info</span></div>
    </dl>
    <div className="flow-stages" aria-label="Click a node to drill down">
      {stages.map((stage) => <div className="flow-stage" key={stage.title}>
        <h4>{stage.title}</h4>
        {stage.nodes.map((node) => <button type="button" key={node.id} className={lane === node.id ? 'flow-node active' : 'flow-node'} aria-pressed={lane === node.id} onClick={() => setLane(node.id)}>
          <span className="flow-node-top"><span>{node.label}</span><strong>{node.value}</strong></span>
          <small>{node.detail}</small>
        </button>)}
      </div>)}
    </div>
    <div className="flow-drill">
      <div className="flow-drill-head">
        <div><strong>{lane === 'all' ? 'Current items' : `${activeNode?.label || lane} drilldown`}</strong><span>{drill.length} shown</span></div>
        {activeNode && <button type="button" className="flow-open" onClick={activeNode.action}>Open workspace</button>}
      </div>
      {drill.length ? <div className="flow-drill-list">{drill.slice(0, 8).map(({ entry, item }: any, index: number) => <button key={`${entry.id}-${item.id || index}`} type="button" onClick={onOpenExecutions}>
        <span className="flow-item-main"><b>{item.title}</b><small>{entry.offerName} · {item.destination || 'destination not recorded'}</small></span>
        <span className="flow-item-state"><b>{String(item.item_status || 'prepared').replaceAll('_', ' ')}</b><small>{item.outcome_reason || item.access_basis || item.next_action || item.customer_action || 'No blocker reason recorded'} · {ageLabel(item.outcome_at || entry.currentBatch?.preparedAt || entry.updatedAt)}</small></span>
      </button>)}</div> : <p className="flow-empty">No items in this lane right now.</p>}
      {(decisions > 0 || needs > 0) && <div className="flow-waiting">{executions.filter((entry) => ['awaiting_approval', 'needs_info'].includes(entry.status)).slice(0, 5).map((entry) => <button key={entry.id} type="button" onClick={onOpenExecutions}><b>{entry.offerName}</b><span>{entry.statusLabel} · {entry.operatorNote || 'No reason recorded'} · {ageLabel(entry.updatedAt || entry.createdAt)}</span></button>)}</div>}
    </div>
  </section>
}

function Overview({ invoices, totals, executions, agents, doctrine, doctrineLoading, doctrineError, opsAlerts, metrics, metricsError, onRefreshMetrics, delivery, deliveryError, onRefreshDelivery, onNotice, issuedAdmissionCode, onIssueAdmissionCode, onOpen, onCreate, onOpenExecutions, onOpenAgents, onOpenDoctrine }: { invoices: Invoice[]; totals: { value: number; received: number; paid: number; overdue: number }; executions: ExecutionEntry[]; agents: Agent[]; doctrine: DoctrineRegistry | null; doctrineLoading: boolean; doctrineError: string; opsAlerts: OpsAlert[]; metrics: any; metricsError: string; onRefreshMetrics: () => void; delivery: any; deliveryError: string; onRefreshDelivery: () => Promise<void>; onNotice: (notice: string) => void; issuedAdmissionCode: string; onIssueAdmissionCode: () => void; onOpen: () => void; onCreate: () => void; onOpenExecutions: () => void; onOpenAgents: () => void; onOpenDoctrine: () => void }) {
  const [refundBusy, setRefundBusy] = useState('')
  const initiateRefund = async (item: any) => {
    const amount = moneyMinor(item.refund.outstandingMinor, item.currency || 'NGN')
    if (refundBusy || !window.confirm(`Initiate Bachs refund of ${amount} for order ${item.orderId}? This sends the refund to Bachs in the ${item.environment || 'configured'} environment.`)) return
    setRefundBusy(item.orderId)
    try {
      const result = await deskApi('/api/desk/refunds/initiate', { method: 'POST', body: JSON.stringify({ orderId: item.orderId, amountMinor: item.refund.outstandingMinor, confirm: true }) })
      onNotice(`Refund ${result.refund?.status || 'initiated'} for ${item.orderId}. Buyer status and SLA updated.`)
      await onRefreshDelivery()
    } catch (error) { onNotice(error instanceof Error ? error.message : 'Refund could not be initiated') }
    finally { setRefundBusy('') }
  }
  const assessRefund = async (item: any) => {
    if (refundBusy) return
    setRefundBusy(item.orderId)
    try {
      const result = await deskApi('/api/desk/refunds/assess', { method: 'POST', body: JSON.stringify({ orderId: item.orderId }) })
      onNotice(`Refund due assessed for ${item.orderId}: ${moneyMinor(result.outstandingMinor || 0, result.currency || 'NGN')} outstanding.`)
      await onRefreshDelivery()
    } catch (error) { onNotice(error instanceof Error ? error.message : 'Refund could not be assessed') }
    finally { setRefundBusy('') }
  }
  const [databaseRefunds, setDatabaseRefunds] = useState<any[]>([])
  const [incidentKind, setIncidentKind] = useState('privacy')
  const [incidentContained, setIncidentContained] = useState('yes')
  const [databaseRefundDraft, setDatabaseRefundDraft] = useState<{ row: any; amount: string } | null>(null)
  const loadDatabaseRefunds = async () => {
    try { const data = await deskApi('/api/scholarships/admin/database-refunds'); setDatabaseRefunds(Array.isArray(data.orders) ? data.orders : []) }
    catch { setDatabaseRefunds([]) }
  }
  useEffect(() => { void loadDatabaseRefunds() }, [])
  const initiateDatabaseRefund = async (row: any, entered?: string) => {
    const remaining = Math.max(0, Number(row.remainingMinor || 0)) / 100
    if (!(remaining > 0)) { onNotice('Nothing remains refundable on that database order.'); return }
    if (entered === undefined) { setDatabaseRefundDraft({ row, amount: remaining.toFixed(2) }); return }
    const amountMinor = Math.round(Number(entered) * 100)
    if (!(amountMinor > 0) || amountMinor > Number(row.remainingMinor || 0)) { onNotice('Enter an explicit amount no larger than the remaining refundable balance. Nothing was sent.'); return }
    if (!window.confirm(`Initiate a Bachs refund of ${(amountMinor / 100).toFixed(2)} ${row.currency} for database order ${row.orderId} in ${row.environment || 'the configured'} environment?`)) return
    try {
      const data = await deskApi('/api/scholarships/admin/refund', { method: 'POST', body: JSON.stringify({ orderId: row.orderId, amountMinor, confirm: true, reason: 'desk_database_refund' }) })
      onNotice(data.idempotentReplay ? 'That database refund is already processing; nothing new was sent to Bachs.' : 'Database refund is processing with Bachs. Access and commission complete when the refund webhook lands.')
    } catch (error) { onNotice(error instanceof Error ? error.message : 'Database refund initiation failed. Nothing was retried blindly.') }
    setDatabaseRefundDraft(null); await loadDatabaseRefunds(); await onRefreshDelivery()
  }
  const clearEconomicsGate = async () => {
    if (!window.confirm('Clear the economics stop gate? Sales resume for paused categories and only later completed windows can re-trip the gate.')) return
    try {
      await deskApi('/api/desk/agent-allocations', { method: 'POST', body: JSON.stringify({ action: 'capacity_settings', settings: { ...(delivery?.capacitySettings || {}), clearEconomicsGate: true } }) })
      onNotice('Economics stop gate cleared. Sales resume; later completed windows are measured fresh.')
      await onRefreshDelivery()
    } catch (error) { onNotice(error instanceof Error ? error.message : 'Economics gate could not be cleared') }
  }
  const outstanding = totals.value - totals.received
  const live = agents.filter((agent) => agent.presence === 'connected' || agent.connected).length
  const awaiting = executions.filter((entry) => entry.status === 'awaiting_approval').length
  const proofs = executions.reduce((sum, entry) => sum + (entry.proof?.length || 0), 0)
  const attention = [...executions].sort((a, b) => (STATUS_PRIORITY[a.status] ?? 10) - (STATUS_PRIORITY[b.status] ?? 10)).slice(0, 5)
  const pct = (value: number | null | undefined) => value === null || value === undefined ? 'No denominator yet' : `${(value * 100).toFixed(1)}%`
  const moneyMinor = (minor: number, currency: string) => `${currency} ${(minor / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  return <div className="desk-content desk-overview">
    <FlowMap executions={executions} agents={agents} doctrine={doctrine} doctrineLoading={doctrineLoading} doctrineError={doctrineError} opsAlerts={opsAlerts} onOpenExecutions={onOpenExecutions} onOpenAgents={onOpenAgents} onOpenDoctrine={onOpenDoctrine} />
    <section className="desk-panel metrics-panel" aria-label="Verified users and revenue">
      <div className="desk-panel-head"><div><h3>Total users, orders taken and revenue</h3><p>Every account and order is counted and labelled. Revenue is verified live payments only; sandbox and test amounts are reconciliation, never revenue.</p></div></div>
      {metricsError ? <div className="desk-empty compact"><h4>Metrics unavailable.</h4><p>{metricsError}</p></div> : !metrics ? <MetricsSkeleton /> : <>
        <div className="metrics-grid">
          <div><span>Total users</span><strong>{metrics.users.totalAccounts ?? metrics.users.totalBuyerAccounts}</strong><small>{metrics.users.realBuyerAccounts ?? 0} real · {metrics.users.testInternalAccounts ?? 0} test/internal</small></div>
          <div><span>Orders taken</span><strong>{metrics.orders.totalTaken ?? metrics.orders.paidOrders}</strong><small>{metrics.orders.segments?.livePaid ?? metrics.orders.paidOrders} live paid · {metrics.orders.segments?.sandboxPaid ?? 0} sandbox paid · {metrics.orders.segments?.testPaid ?? 0} test paid · {metrics.orders.segments?.unpaid ?? 0} unpaid</small></div>
          <div><span>Live paid buyers</span><strong>{metrics.users.paidBuyers}</strong><small>{pct(metrics.users.accountToPaidConversion)} real account conversion</small></div>
          <div><span>Active scopes</span><strong>{metrics.orders.activeWindows}</strong><small>dynamic agent capacity</small></div>
        </div>
        <div className="metrics-revenue">
          {metrics.revenue.byCurrency.length ? metrics.revenue.byCurrency.map((row: any) => <div key={row.currency}><span>{row.currency} gross generated</span><strong>{moneyMinor(row.grossMinor, row.currency)}</strong><small>Refunds {moneyMinor(row.refundsMinor, row.currency)} · Net {moneyMinor(row.netMinor, row.currency)} · {row.paidOrders} scope orders · {row.invoicePayments} invoice payments</small></div>) : <div><span>Gross generated revenue</span><strong>No verified live revenue yet</strong><small>Revenue appears only after a live Bachs payment is verified by signed webhook.</small></div>}
        </div>
        {metrics.revenue.sandboxTestByCurrency?.length ? <p className="metrics-source">Sandbox/test paid, not revenue: {metrics.revenue.sandboxTestByCurrency.map((row: any) => `${moneyMinor(row.grossMinor, row.currency)} gross across ${row.paidOrders} orders`).join(' · ')}.</p> : null}
        <p className="metrics-source">Source: {metrics.source}. Orders taken counts execution orders plus scholarship database, bundle and upgrade orders once. Excluded from live revenue: {metrics.excluded.sandbox} sandbox, {metrics.excluded.test} test/internal, {metrics.excluded.unpaid} unpaid, {metrics.excluded.free} free, {metrics.excluded.legacyUnknownEnvironment} legacy unknown environment. Currencies are never blended.</p>
      </>}
    </section>
    <section className="desk-panel" aria-label="Controlled release delivery truth">
      <div className="desk-panel-head"><div><h3>Open capacity, controlled delivery</h3><p>Checkout opens while capacity lasts. Restricted supply is excluded from ordinary checkout. Sandbox never counts as paid proof.</p></div><button className="desk-secondary" onClick={onIssueAdmissionCode}>Issue admission code</button></div>
      {issuedAdmissionCode && <p className="metrics-source" role="status">New code, shown once: <strong>{issuedAdmissionCode}</strong></p>}
      {delivery?.delivery ? <div className="metrics-grid">
        <div><span>Delivery score cap</span><strong>{delivery.delivery.score}/10</strong><small>{delivery.delivery.weakest}</small></div>
        <div><span>Completed paid windows</span><strong>{delivery.delivery.completedPaidWindows}</strong><small>{delivery.delivery.realPaidOrders} real paid orders</small></div>
        <div><span>Renewals</span><strong>{delivery.delivery.renewals}</strong><small>sandbox orders {delivery.delivery.sandboxOrders}</small></div>
        <div><span>Measured completed</span><strong>{delivery.delivery.measuredCompleted}</strong><small>token and support known, unknown stays null</small></div>
      </div> : <div className="desk-empty compact"><h4>Delivery measurement unavailable.</h4><p>No score is invented while the endpoint is unavailable.</p></div>}
      {delivery?.admissionCodes?.length ? <p className="metrics-source">Admission codes: {delivery.admissionCodes.map((code: any) => `${code.category || 'any category'} ${code.usedCount}/${code.maxUses}${code.revokedAt ? ' revoked' : ''}`).join(' · ')}</p> : <p className="metrics-source">{deliveryError && !delivery ? 'Admission codes unavailable until delivery loads.' : 'No admission codes issued yet.'}</p>}
      {delivery?.releaseGates && <p className="metrics-source">Release gates: {Object.entries(delivery.releaseGates).map(([category, gate]: any) => `${category}: ${gate.generalSaleAllowed ? 'general sale allowed' : gate.reason}`).join(' · ') || 'No supply snapshots yet. General sale remains closed.'}</p>}
    </section>
    <section className="desk-panel" aria-label="Flagship controlled cohort proof">
      <div className="desk-panel-head"><div><h3>Flagship controlled cohort proof</h3><p>Dropimus turns serious opportunities into documented execution. Phase 1: 5 paid customers each for Job Search Sprint and Client Acquisition Sprint. Scholarship Pursuit is non-flagship database + bundle. Sandbox and test never count. Expansion needs targets plus Victor approval.</p></div></div>
      {delivery?.cohort ? <>
        <div className="metrics-grid">
          <div><span>Paid customers</span><strong>{delivery.cohort.summary.paidCustomers}/{delivery.cohort.targets?.paidTotal ?? delivery.cohort.targets?.fifteenPaidTotal ?? 10}</strong><small>{delivery.cohort.summary.paidOrders} paid flagship orders</small></div>
          <div><span>Completed windows</span><strong>{delivery.cohort.summary.completedWindows}/12</strong><small>floor delivery {pct(delivery.cohort.summary.floorDeliveryRate)}</small></div>
          <div><span>Refund rate</span><strong>{pct(delivery.cohort.summary.refundRate)}</strong><small>target below 10%</small></div>
          <div><span>Repeat, referral, upgrade</span><strong>{delivery.cohort.summary.repeatReferralUpgradeCustomers}/4</strong><small>case studies usable {delivery.cohort.summary.usableCaseStudies}</small></div>
          <div><span>Measured completed</span><strong>{delivery.cohort.summary.measuredCompleted}/{delivery.cohort.summary.completedWindows}</strong><small>minutes and cost required</small></div>
          <div><span>Uncontained incidents</span><strong>{delivery.cohort.summary.uncontainedIncidents}</strong><small>privacy or payment</small></div>
        </div>
        <p className="metrics-source">Targets: {Object.entries(delivery.cohort.targets).map(([k,v]: any) => `${k.replaceAll(/([A-Z])/g, ' $1').toLowerCase()}: ${v ? 'met' : 'open'}`).join(' · ')}. Evidence target met: {delivery.cohort.evidenceTargetMet ? 'yes' : 'no'}. Source: {delivery.cohort.source}.</p>
        <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Offer</th><th>Paid customers</th><th>Completed</th><th>Floors</th><th>Refunds</th><th>Case studies</th></tr></thead><tbody>
          {Object.values(delivery.cohort.offers || {}).map((row: any) => <tr key={row.slug}><td>{row.name}</td><td>{row.paidCustomers}/5</td><td>{row.completedWindows}</td><td>{pct(row.floorDeliveryRate)}</td><td>{pct(row.refundRate)}</td><td>{row.usableCaseStudies}/2</td></tr>)}
        </tbody></table></div>
        {delivery.cohort.records?.length ? <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Order</th><th>Paid</th><th>Inputs</th><th>Delivered</th><th>Submitted</th><th>Blocked</th><th>Refund exposure</th><th>Support</th><th>Fulfilment</th><th>Buy again</th><th>Case study</th></tr></thead><tbody>
          {delivery.cohort.records.map((row: any) => <tr key={row.orderId}><td>{row.orderId}<br /><small>{row.slug} · {row.completed ? 'completed' : 'open'} · floor {row.floorMet ? 'met' : 'not met'}</small></td><td>{moneyMinor(row.paidMinor, row.currency)}</td><td>{row.suppliedInputCount}<br /><small>{row.suppliedInputs.join(', ')}</small></td><td>{Object.entries(row.delivered).map(([k,v]: any) => `${k} ${v}`).join(' · ')}</td><td>{row.genuinelySubmitted}</td><td>{row.blockedCount}<br /><small>{Array.isArray(row.blockedReasons) ? row.blockedReasons.join(', ') : ''}</small></td><td>{moneyMinor(row.refundExposureMinor, row.currency)}</td><td>{row.supportMinutes ?? 'unmeasured'} min</td><td>{row.fulfilmentMinutes ?? 'unmeasured'} min<br /><small>{row.fulfilmentCostMinor == null ? 'cost unmeasured' : moneyMinor(row.fulfilmentCostMinor, row.fulfilmentCostCurrency)}</small></td><td>{row.wouldBuyAgain === null ? 'not answered' : row.wouldBuyAgain ? 'yes' : 'no'}<br /><small>repeat {row.repeat ? 'yes' : 'no'} · referral {row.referralStatus} · upgrade {row.upgradeStatus}</small></td><td>{row.caseStudyStatus}<br /><small>{row.caseStudyPermission ? 'permission granted' : 'no permission'}{row.buyerQuote ? ' · quote saved' : ''}</small>{row.caseStudyPermission && row.buyerQuote && row.caseStudyStatus !== 'published' && <><br /><button className="desk-secondary" onClick={async () => { try { await deskApi('/api/desk/cohort/case-study', { method: 'POST', body: JSON.stringify({ orderId: row.orderId, status: 'published' }) }); onNotice(`Case study published for ${row.orderId}.`); await onRefreshDelivery() } catch (e) { onNotice(e instanceof Error ? e.message : 'Case study could not publish') } }}>Publish anonymised</button></>}</td></tr>)}
        </tbody></table></div> : <div className="desk-empty compact"><h4>No live paid flagship cohort records yet.</h4><p>Records appear only from live paid Job or Client sprint orders. Sandbox, test, database-only, bundle and removed scholarship sprint purchases do not count.</p></div>}
        <form className="inline-form" aria-label="Record cohort incident" onSubmit={async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); try { await deskApi('/api/desk/cohort/incident', { method: 'POST', body: JSON.stringify({ kind: incidentKind, contained: incidentContained === 'yes', summary: form.get('summary') }) }); onNotice('Cohort incident recorded.'); await onRefreshDelivery(); event.currentTarget.reset() } catch (e) { onNotice(e instanceof Error ? e.message : 'Incident could not be recorded') } }}>
          <CustomSelect label="Incident kind" value={incidentKind} onChange={setIncidentKind} options={[{ value: 'privacy', label: 'Privacy' }, { value: 'payment', label: 'Payment' }]} />
          <CustomSelect label="Contained" value={incidentContained} onChange={setIncidentContained} options={[{ value: 'yes', label: 'Contained' }, { value: 'no', label: 'Uncontained' }]} />
          <label>Summary<input name="summary" required placeholder="What happened and containment state" /></label>
          <button className="desk-secondary" type="submit">Record incident</button>
        </form>
        <form className="inline-form" aria-label="Record cohort measurement" onSubmit={async (event) => { event.preventDefault(); const f = new FormData(event.currentTarget); const num = (k: string) => f.get(k) === '' ? undefined : Number(f.get(k)); try { await deskApi('/api/desk/delivery/measurement', { method: 'POST', body: JSON.stringify({ orderId: f.get('orderId'), type: 'window_completed', supportMinutes: num('supportMinutes'), supportRateMinorPerMinute: num('supportRate'), fulfilmentMinutes: num('fulfilmentMinutes'), fulfilmentCostMinor: num('fulfilmentCost'), fulfilmentCostCurrency: f.get('currency'), tokenCostMinor: num('tokenCost'), paymentFeeMinor: num('paymentFee'), blockedCount: num('blockedCount'), blockedReasons: String(f.get('blockedReasons') || '').split(',').map((x) => x.trim()).filter(Boolean) }) }); onNotice('Cohort measurement recorded.'); await onRefreshDelivery(); event.currentTarget.reset() } catch (e) { onNotice(e instanceof Error ? e.message : 'Measurement could not be recorded') } }}>
          <label>Order id<input name="orderId" required placeholder="drp_..." /></label><label>Support min<input name="supportMinutes" type="number" min="0" step="0.1" /></label><label>Support rate minor/min<input name="supportRate" type="number" min="0" /></label><label>Fulfilment min<input name="fulfilmentMinutes" type="number" min="0" step="0.1" /></label><label>Fulfilment cost minor<input name="fulfilmentCost" type="number" min="0" /></label><label>Currency<input name="currency" defaultValue="NGN" /></label><label>Token cost minor<input name="tokenCost" type="number" min="0" /></label><label>Payment fee minor<input name="paymentFee" type="number" min="0" /></label><label>Blocked count<input name="blockedCount" type="number" min="0" /></label><label>Blocked reasons<input name="blockedReasons" placeholder="account, captcha" /></label><button className="desk-secondary" type="submit">Record measurement</button>
        </form>
        {delivery.mcpSecurity && <p className="metrics-source">MCP: {delivery.mcpSecurity.authorization}, audience {delivery.mcpSecurity.audience}, OAuth {delivery.mcpSecurity.oauth ? 'yes' : 'no, not claimed'}. External operator scale: {delivery.mcpSecurity.externalOperatorScale}. Revocation drill: {delivery.mcpSecurity.revocationDrill.join(' ')}</p>}
      </> : <div className="desk-empty compact"><h4>Cohort proof unavailable.</h4><p>No cohort score is invented while delivery data is unavailable.</p></div>}
    </section>
    <section className="desk-panel" aria-label="Refund queue and economics stop gates">
      <div className="desk-panel-head"><div><h3>Refund queue</h3><p>Floor shortfall due, buyer status, 48 hour initiation SLA and partner clawback. Initiation sends one Bachs refund per order and cannot be duplicated while processing.</p></div>{delivery?.economics?.salesPaused && <button className="desk-secondary" onClick={() => void clearEconomicsGate()}>Clear economics gate</button>}</div>
      {delivery?.economics && <p className="metrics-source" role={delivery.economics.salesPaused ? 'alert' : undefined}>Economics stop gates: {delivery.economics.salesPaused ? `sales paused for ${delivery.economics.pausedSlugs.join(', ')} (${delivery.economics.pausedSlugs.map((slug: string) => `${slug}: ${(delivery.economics.bySlug[slug]?.reasons || []).join(', ')}`).join(' · ')})` : 'no category paused. Median fulfilment over 4 hours after 3 completed, any hard error, or a start over 48 hours pauses that category.'}{delivery.delivery?.economics?.medianFulfilmentMinutes != null ? ` Median fulfilment ${Math.round(delivery.delivery.economics.medianFulfilmentMinutes)} minutes across ${delivery.delivery.economics.completedMeasured} measured completed windows.` : ' Fulfilment minutes are not measured yet.'}</p>}
      {deliveryError && <p className="metrics-source" role="alert">Refund queue could not be refreshed: {deliveryError}{delivery?.refunds ? ' Showing the last loaded queue below.' : ''}</p>}
      {delivery?.refunds?.queue?.length ? <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Order</th><th>Execution</th><th>Due</th><th>Status</th><th>SLA</th><th>Clawback</th><th>Action</th></tr></thead><tbody>
        {delivery.refunds.queue.map((item: any) => <tr key={item.orderId}><td>{item.orderId}{item.isTest ? ' (test)' : ''}<br /><small>{item.environment || 'environment unknown'}{item.chargeIdPresent ? '' : ' · charge id missing'}</small></td><td>{item.offerName || item.slug}</td><td>{moneyMinor(item.refund.outstandingMinor, item.currency || 'NGN')}<br /><small>due {moneyMinor(item.refund.dueMinor, item.currency || 'NGN')}, refunded {moneyMinor(item.refund.refundedMinor, item.currency || 'NGN')}</small></td><td>{item.refund.status.replaceAll('_', ' ')}{item.request?.errorCode ? <><br /><small>{item.request.errorCode}</small></> : null}</td><td>{item.refund.sla.initiateBy ? new Date(item.refund.sla.initiateBy).toLocaleString() : 'not set'}{item.refund.sla.breached ? <><br /><small>SLA breached</small></> : null}</td><td>{moneyMinor(item.refund.clawback.clawbackMinor, item.currency || 'NGN')}<br /><small>{item.refund.clawback.status.replaceAll('_', ' ')}</small></td><td>{['queued','failed','manual_required'].includes(item.refund.status) && item.refund.outstandingMinor > 0 ? <><button className="desk-primary" disabled={Boolean(refundBusy)} onClick={() => void initiateRefund(item)}>{refundBusy === item.orderId ? 'Initiating' : 'Initiate refund'}</button>{' '}<button className="desk-secondary" disabled={Boolean(refundBusy)} onClick={() => void assessRefund(item)}>Reassess</button></> : <small>{item.refund.status === 'processing' ? 'Waiting for Bachs refund.paid' : 'No action'}</small>}</td></tr>)}
      </tbody></table></div> : deliveryError && !delivery?.refunds ? <div className="desk-empty compact"><h4>Refund queue unavailable.</h4><p>The queue could not be loaded, so this is not proof that no refund is due. {deliveryError}</p><button className="desk-secondary" onClick={() => void onRefreshDelivery()}>Retry refund queue</button></div> : !delivery ? <div className="desk-empty compact"><h4>Checking refund queue.</h4><p>Refund truth loads from the server. Nothing is assumed while it loads.</p></div> : <div className="desk-empty compact"><h4>No refund due.</h4><p>Completed windows with a floor shortfall queue here automatically with buyer status, SLA and clawback.</p></div>}
      {databaseRefundDraft && <form className="inline-form" onSubmit={(event) => { event.preventDefault(); void initiateDatabaseRefund(databaseRefundDraft.row, databaseRefundDraft.amount) }} aria-label="Exact database refund amount"><label>Exact refund amount for {databaseRefundDraft.row.orderId} in {databaseRefundDraft.row.currency}<input inputMode="decimal" value={databaseRefundDraft.amount} onChange={(e) => setDatabaseRefundDraft({ ...databaseRefundDraft, amount: e.target.value })} required autoFocus /></label><small>Remaining refundable: {(Number(databaseRefundDraft.row.remainingMinor || 0) / 100).toFixed(2)} {databaseRefundDraft.row.currency}. Nothing is sent until you confirm on the next step.</small><button className="desk-primary" type="submit">Review refund</button><button className="desk-secondary" type="button" onClick={() => setDatabaseRefundDraft(null)}>Cancel</button></form>}
      <div className="desk-panel-head"><div><h3>Database CSV refunds</h3><p>Database-only orders have no execution order, so Desk initiates their refund here with an explicit amount and one live attempt per order. Bundle and upgrade refunds run through the execution queue above.</p></div></div>
      {databaseRefunds.length ? <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Order</th><th>Remaining</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {databaseRefunds.map((row: any) => <tr key={row.orderId}><td>{row.maskedEmail || row.orderId}<br /><small>{row.orderId} · {row.environment || 'environment unknown'}{row.chargeIdPresent ? '' : ' · charge id missing'}</small></td><td>{money(Number(row.remainingMinor || 0) / 100, row.currency)}<br /><small>paid {money(Number(row.amountMinor || 0) / 100, row.currency)}, refunded {money(Number(row.refundedMinor || 0) / 100, row.currency)}</small></td><td>{row.status}{row.request ? <><br /><small>refund {row.request.status}{row.request.errorCode ? ` · ${row.request.errorCode}` : ''}</small></> : null}</td><td>{row.status === 'paid' && Number(row.remainingMinor || 0) > 0 && !['initiating','processing'].includes(row.request?.status) ? <button className="desk-primary" onClick={() => void initiateDatabaseRefund(row)}>Initiate refund</button> : <small>{['initiating','processing'].includes(row.request?.status) ? 'Waiting for Bachs refund.paid' : 'No action'}</small>}</td></tr>)}
      </tbody></table></div> : <div className="desk-empty compact"><h4>No paid database orders.</h4><p>Paid scholarship database orders appear here for explicit-amount refund initiation.</p></div>}
      {delivery?.refunds?.exposureMinorByCurrency && Object.keys(delivery.refunds.exposureMinorByCurrency).length > 0 && <p className="metrics-source">Refund exposure: {Object.entries(delivery.refunds.exposureMinorByCurrency).map(([currency, minor]: any) => moneyMinor(minor, currency)).join(' · ')}. SLA breached: {delivery.refunds.slaBreached}.</p>}
    </section>
    <section className="desk-panel" aria-label="Execution attribution analytics">
      <div className="desk-panel-head"><div><h3>Execution shares and conversion</h3><p>Internal attribution only. Sharing creates no public commission promise. Revenue is verified live payments net of refunds, by currency.</p></div></div>
      {metrics?.executions?.rows?.length ? <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Execution</th><th>Ref</th><th>Shares</th><th>Views</th><th>Checkout starts</th><th>Purchases</th><th>View conversion</th><th>Checkout conversion</th><th>Revenue</th></tr></thead><tbody>
        {metrics.executions.rows.map((row: any) => <tr key={`${row.slug}-${row.ref}`}><td>{row.slug}</td><td>{row.ref}</td><td>{row.shares}</td><td>{row.views}</td><td>{row.checkoutStarts}</td><td>{row.purchases}</td><td>{pct(row.viewConversion)}</td><td>{pct(row.checkoutConversion)}</td><td>{row.revenueByCurrency?.length ? row.revenueByCurrency.map((moneyRow: any) => `${moneyRow.currency} ${(moneyRow.netMinor / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })} net`).join(' · ') : 'No live revenue'}</td></tr>)}
      </tbody></table></div> : <div className="desk-empty compact"><h4>No execution traffic recorded yet.</h4><p>Shares, views, checkout starts, purchases, conversion and revenue appear here by execution and attribution ref.</p></div>}
      {metrics?.executions?.note && <p className="metrics-source">{metrics.executions.note}</p>}
    </section>
    <section className="desk-panel attention-panel" aria-label="Needs a decision">
      <div className="desk-panel-head"><div><h3>Needs a decision</h3><p>{awaiting ? `${awaiting} batch${awaiting === 1 ? '' : 'es'} waiting on a buyer decision for restricted steps.` : 'No restricted decision is waiting. Public work continues.'}</p></div><button className="desk-text-button" onClick={onOpenExecutions}>Open execution queue</button></div>
      {attention.length ? <div className="attention-list">{attention.map((entry) => <button key={entry.id} onClick={onOpenExecutions}>
        <StatusPill tone={statusTone(entry.status)} size="compact">{entry.statusLabel}</StatusPill>
        <span className="attention-main"><strong>{entry.offerName}</strong><small>{entry.business} · {entry.name}</small></span>
        <span className="attention-meta">{batchLine(entry) || (entry.proof?.length ? `${entry.proof.length} proof item${entry.proof.length === 1 ? '' : 's'} uploaded` : entry.pilotDisplay)}</span>
      </button>)}</div> : <div className="desk-empty compact"><h4>The queue is clear.</h4><p>New execution orders will land here, sorted by what needs you first.</p></div>}
    </section>
    <section className="summary-strip" aria-label="Workspace summary">
      <button onClick={onOpenExecutions}><span>Execution work</span><strong>{executions.length}</strong><small>{awaiting} decisions waiting</small></button>
      <button onClick={onOpenAgents}><span>Agents connected</span><strong>{live} of {agents.length}</strong><small>{agents.reduce((sum, agent) => sum + (agent.batchesPrepared || 0), 0)} batches prepared</small></button>
      <button onClick={onOpenExecutions}><span>Proof uploaded</span><strong>{proofs}</strong><small>across all pilots</small></button>
      <button onClick={onOpen}><span>Invoices outstanding</span><strong>{money(outstanding)}</strong><small>{totals.overdue ? `${totals.overdue} overdue` : 'nothing overdue'}</small></button>
    </section>
    <section className="desk-panel"><div className="desk-panel-head"><div><h3>Recent invoices</h3></div><button className="desk-text-button" onClick={onOpen}>View all invoices</button></div>{invoices.length ? <InvoiceTable invoices={invoices.slice(0, 5)} compact /> : <EmptyInvoices />}</section>
  </div>
}

function ExecutionsQueue({ entries, agents, opsAlerts, allocations, capacity, capacitySettings, onAllocations, onCapacity, error, paused, onRefresh, onUpdate, onLoadSettings, onNotice }: { entries: ExecutionEntry[]; agents: Agent[]; opsAlerts: OpsAlert[]; allocations: Allocation[]; capacity: any; capacitySettings: CapacitySettings | null; paused?: boolean; onAllocations: (a: Allocation[]) => void; onCapacity: (capacity: any, settings: CapacitySettings | null) => void; error: string; onRefresh: () => Promise<unknown>; onUpdate: (id: string, payload: Record<string, unknown>) => Promise<void>; onLoadSettings: () => Promise<unknown>; onNotice: (notice: string) => void }) {
  const [queueAction, setQueueAction] = useState(''); const [queueQuery, setQueueQuery] = useState(''); const [overrideReasons, setOverrideReasons] = useState<Record<string,string>>({}); const [overrideOpen, setOverrideOpen] = useState('')
  const runQueue = async (key: string, action: () => Promise<unknown>) => { if (queueAction) return; setQueueAction(key); try { await action() } finally { setQueueAction('') } }
  const count = (status: string) => entries.filter((entry) => entry.status === status).length
  const sorted = [...entries].filter((entry) => `${entry.offerName} ${entry.business} ${entry.name} ${entry.email} ${entry.statusLabel} ${entry.scopeName || ''}`.toLowerCase().includes(queueQuery.trim().toLowerCase())).sort((a, b) => (STATUS_PRIORITY[a.status] ?? 10) - (STATUS_PRIORITY[b.status] ?? 10))
  const decide = async (entry: ExecutionEntry, decision: string) => runQueue(`${entry.id}:${decision}`, async () => { await deskApi('/api/executions/operator-decide', { method: 'POST', body: JSON.stringify({ id: entry.id, decision, emergency: true, reason: overrideReasons[entry.id]?.trim(), batchId: entry.currentBatch?.id, itemsHash: entry.currentBatch?.itemsHash }) }); setOverrideOpen(''); await onRefresh() })
  const [nowMs, setNowMs] = useState(Date.now())
  useEffect(() => { const timer = window.setInterval(() => setNowMs(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  const ago = (seconds: number | null) => seconds === null ? 'never' : seconds < 60 ? `${Math.floor(seconds)}s ago` : seconds < 3600 ? `${Math.floor(seconds / 60)}m ago` : seconds < 86400 ? `${Math.floor(seconds / 3600)}h ago` : `${Math.floor(seconds / 86400)}d ago`
  const agentFor = (e: ExecutionEntry) => agents.find((a) => (e.assignment?.agentId && a.id === e.assignment.agentId) || a.currentOrderId === e.id || a.claimedOrderIds?.includes(e.id)) || null
  const activityOf = (e: ExecutionEntry) => {
    const agent = agentFor(e)
    const seenMs = agent?.lastSeenAt ? Date.parse(agent.lastSeenAt) : NaN
    const age = Number.isFinite(seenMs) ? Math.max(0, (nowMs - seenMs) / 1000) : (agent?.secondsAgo ?? null)
    const batch = e.currentBatch?.title || e.preparedBatch?.title || ''
    const batchStatus = e.currentBatch?.status || e.status
    const method = agent?.lastMethod ? agent.lastMethod.replaceAll('_', ' ') : ''
    const workMs = agent?.lastWorkAt ? Date.parse(agent.lastWorkAt) : NaN
    const workAge = Number.isFinite(workMs) ? Math.max(0, (nowMs - workMs) / 1000) : null
    const meaningful = Boolean(agent && e.assignment?.agentId === agent.id
      && agent.currentOrderId === e.id && agent.lastWorkOrderId === e.id
      && workAge !== null && workAge <= 720
      && agent.lastWorkAction && !/notifications|initialize|ping|tools\/list|agent_heartbeat|claim_next|queue_/.test(agent.lastWorkAction))
    const stageAction = e.status === 'agent_working' ? `Preparing ${batch || 'the next batch'}`
      : e.status === 'in_delivery' || e.status === 'approved' ? `Approved work waiting for delivery: ${batch || 'approved batch'}`
      : e.status === 'rejected_by_user' ? `Revision waiting: ${batch || 'rejected batch'}`
      : e.status === 'awaiting_approval' ? 'Restricted batch waiting for buyer decision'
      : e.status === 'needs_info' ? 'Waiting for buyer information'
      : e.status === 'proof_ready' ? 'Proof uploaded, ready for next work'
      : e.status === 'queued' ? (agent ? 'Claimed, not started yet' : 'Waiting for an agent to claim')
      : e.statusLabel
    const action = meaningful ? `${String(agent?.lastWorkAction || '').replace('tools/call:', '').replaceAll('_', ' ')} on this order` : stageAction
    let kind: 'working' | 'waiting' | 'idle' | 'stale' | 'done' = 'waiting'; let label = 'Waiting'
    if (e.status === 'proof_ready') { kind = 'done'; label = 'Done' }
    else if (e.status === 'awaiting_approval' || e.status === 'needs_info') { kind = 'waiting'; label = 'Waiting on buyer' }
    else if (!agent) { kind = 'waiting'; label = 'Waiting for agent' }
    else if (agent.revokedAt || age === null || age > 2700) { kind = 'stale'; label = 'Stale, no heartbeat' }
    else if (e.doctrineAckCurrent === false && ['queued','agent_working','approved','in_delivery','rejected_by_user'].includes(e.status)) { kind = 'idle'; label = 'Blocked on Doctrine acknowledgement' }
    else if (meaningful && age <= 720 && ['agent_working','in_delivery','approved','rejected_by_user'].includes(e.status)) { kind = 'working'; label = 'Working now' }
    else if (['approved','in_delivery'].includes(e.status) && ((e.leaseExpiresAt && Date.parse(e.leaseExpiresAt) < nowMs) || workAge === null || workAge > 1200)) { kind = 'stale'; label = 'Stale approved delivery, escalate takeover' }
    else if (age > 720) { kind = 'idle'; label = 'Idle' }
    else { kind = 'idle'; label = 'Connected, not working this order' }
    return { agent, age, batch, batchStatus, method, action, kind, label, workAge }
  }
  const allocFor = (agentId?: string | null): Allocation => allocations.find((a) => a.agentId === agentId) || { agentId: agentId || '', dailyMinutesPerExecution: 120, sliceMinutes: 25, maxConcurrentExecutions: 5 }
  const allocationOf = (e: ExecutionEntry) => {
    const agent = agentFor(e); const alloc = allocFor(agent?.id || e.assignment?.agentId); const actualMine = e.actualWorkByAgentToday?.find((row) => row.agentId === (agent?.id || e.assignment?.agentId)); const actualMinutes = actualMine?.minutes ?? e.actualWorkMinutesToday ?? 0; const actualEvents = actualMine?.events ?? e.actualWorkEventsToday ?? 0; const orderActual = e.actualWorkByAgentToday && e.actualWorkByAgentToday.length > 1 ? `, order total ${e.actualWorkOrderMinutesToday || 0} minutes from ${e.actualWorkOrderEventsToday || 0} signals across ${e.actualWorkByAgentToday.length} agents` : ''
    if (!agent && !e.assignment) return { alloc, minutes: actualMinutes, plannedMinutes: alloc.dailyMinutesPerExecution, slices: actualEvents, position: 0, total: 0, note: `No agent yet${orderActual}` }
    const mine = entries.filter((x) => { const a = agentFor(x); return (a?.id || x.assignment?.agentId) === (agent?.id || e.assignment?.agentId) && !['proof_ready','awaiting_approval','needs_info','awaiting_payment','payment_failed'].includes(x.status) })
      .sort((a, b) => String(a.dueAt || '9999').localeCompare(String(b.dueAt || '9999')) || (STATUS_PRIORITY[a.status] ?? 10) - (STATUS_PRIORITY[b.status] ?? 10))
    const idx = mine.findIndex((x) => x.id === e.id)
    if (idx < 0) return { alloc, minutes: actualMinutes, plannedMinutes: 0, slices: actualEvents, position: idx + 1, total: mine.length, note: `Planned allocation paused while waiting on buyer or payment, actual shown separately${orderActual}` }
    if (idx >= alloc.maxConcurrentExecutions) { const shared = Math.max(alloc.sliceMinutes, Math.floor((alloc.dailyMinutesPerExecution * alloc.maxConcurrentExecutions) / Math.max(1, mine.length))); return { alloc, minutes: actualMinutes, plannedMinutes: shared, slices: actualEvents, position: idx + 1, total: mine.length, note: `Reduced planned fair share, actual is server-observed tool work only${orderActual}` } }
    const urgent = e.dueAt ? Date.parse(e.dueAt) - nowMs < 86400000 : false
    const slices = Math.max(1, Math.ceil(alloc.dailyMinutesPerExecution / alloc.sliceMinutes)) * (urgent ? 2 : 1)
    return { alloc, minutes: actualMinutes, plannedMinutes: alloc.dailyMinutesPerExecution * (urgent ? 2 : 1), slices: actualEvents, plannedSlices: slices, position: idx + 1, total: mine.length, note: `${urgent ? 'Deadline inside 24 hours, planned double slices' : 'Fair round-robin planned slices'}, actual is server-observed tool work only${orderActual}` }
  }
  const [allocDraft, setAllocDraft] = useState<Record<string, Allocation>>({}); const [allocSaving, setAllocSaving] = useState('')
  const [capacityDraft, setCapacityDraft] = useState<CapacitySettings | null>(null); const [capacitySaving, setCapacitySaving] = useState(false)
  const capSettings = capacityDraft || capacitySettings || { targetMinutesPerExecution: 120, minimumMinutesPerExecution: 25, maxQueueWaitHours: 48, connectionWindowMinutes: 30, manualExtraDailyMinutes: 0, salesPaused: false }
  const saveCapacity = async () => { setCapacitySaving(true); try { const payload = await deskApi('/api/desk/agent-allocations', { method: 'POST', body: JSON.stringify({ action: 'capacity_settings', settings: capSettings }) }); onAllocations(payload.allocations || allocations); onCapacity(payload.capacity || null, payload.capacitySettings || capSettings); setCapacityDraft(null); await onRefresh() } catch (err) { window.alert(err instanceof Error ? err.message : 'Capacity settings could not be saved') } finally { setCapacitySaving(false) } }
  const saveAllocation = async (agent: Agent) => { const draft = allocDraft[agent.id] || allocFor(agent.id); setAllocSaving(agent.id); try { const payload = await deskApi('/api/desk/agent-allocations', { method: 'POST', body: JSON.stringify({ ...draft, agentId: agent.id }) }); onAllocations(payload.allocations || []); onCapacity(payload.capacity || capacity, payload.capacitySettings || capacitySettings); await onRefresh() } catch (err) { window.alert(err instanceof Error ? err.message : 'Allocation could not be saved') } finally { setAllocSaving('') } }
  const assignAgent = async (entry: ExecutionEntry, agentId: string) => runQueue(`${entry.id}:assign`, async () => {
    try {
      const result = await deskApi('/api/desk/assign-agent', { method: 'POST', body: JSON.stringify({ orderId: entry.id, agentId: agentId || null }) })
      onNotice(result.assignment ? `${result.assignment.agentName} is on this request.` : 'Request returned to the queue.')
      await onRefresh()
    } catch (err) { onNotice(err instanceof Error ? err.message : 'Assignment could not be saved.') }
  })
  const captchaOf = (entry: ExecutionEntry) => (entry.batches || [])
    .filter((batch) => !['rejected_by_user', 'superseded', 'expired', 'closed'].includes(batch.status))
    .flatMap((batch) => (batch.items || [])
      .filter((item) => (item.captcha === true || item.risk?.captcha === true || item.risk?.captcha_required === true)
        && ['awaiting_customer_action', 'awaiting_customer_auth', 'blocked', 'parked'].includes(item.item_status || ''))
      .map((item) => ({ batch, item })))
  const clearCaptcha = async (entry: ExecutionEntry, batch: BatchRecord, item: BatchItem) => runQueue(`${entry.id}:captcha:${item.id}`, async () => {
    try {
      await deskApi('/api/desk/captcha-unblock', { method: 'POST', body: JSON.stringify({ orderId: entry.id, batchId: batch.id, itemId: item.id }) })
      onNotice('CAPTCHA cleared. Agent continues this item.')
      await onRefresh()
    } catch (err) { onNotice(err instanceof Error ? err.message : 'CAPTCHA could not be cleared.') }
  })
  const needsYou = (entry: ExecutionEntry) => {
    const captcha = captchaOf(entry)
    if (captcha.length) return { label: 'CAPTCHA waiting', action: 'Take over the site, complete the CAPTCHA, then mark it cleared. Agent keeps working other items.', captcha }
    if (entry.status === 'awaiting_approval') return { label: 'Buyer decision waiting', action: 'Buyer approves or rejects in their dashboard. Emergency override is inside Details.', captcha }
    if (entry.status === 'needs_info') return { label: 'Buyer answer waiting', action: 'One structured ask is in the buyer dashboard. Agent continues other work.', captcha }
    if (!entry.assignment && !['proof_ready', 'awaiting_payment', 'payment_failed'].includes(entry.status)) return { label: 'Needs an agent', action: 'Choose an agent below. That is the whole assignment step.', captcha }
    const act = activityOf(entry)
    if (act.kind === 'stale') return { label: 'Agent stale', action: 'Reassign below or wait for heartbeat. Work stays open.', captcha }
    return null
  }
  const needsCount = entries.filter((entry) => needsYou(entry)).length
  const workingCount = entries.filter((entry) => activityOf(entry).kind === 'working').length
  return <div className="desk-content desk-executions-view desk-requests-simple">
    <div className="page-lead queue-lead"><p>Buyer requests land here. Choose the agent. Clear only what needs you. Proof lands in the buyer dashboard, refreshes about every 2 minutes.</p></div>
    <section className="summary-strip" aria-label="Requests by state">
      <div><span>Queued</span><strong>{paused && !entries.length ? 'Paused' : count('queued')}</strong><small>{paused && !entries.length ? 'not zero, data paused' : 'waiting to start'}</small></div>
      <div><span>Working</span><strong>{paused && !entries.length ? 'Paused' : workingCount}</strong><small>{paused && !entries.length ? 'not zero, data paused' : 'agent active now'}</small></div>
      <div><span>Needs you</span><strong>{paused && !entries.length ? 'Paused' : needsCount}</strong><small>{paused && !entries.length ? 'not zero, data paused' : 'CAPTCHA, buyer wait or no agent'}</small></div>
      <div><span>Proof ready</span><strong>{paused && !entries.length ? 'Paused' : count('proof_ready')}</strong><small>{entries.reduce((sum, entry) => sum + (entry.proof?.length || 0), 0)} proof items</small></div>
    </section>
    <OpsAlertsPanel alerts={opsAlerts} />
    {error && <div className="desk-alert inline" role="alert">{error}<button onClick={() => void onRefresh()}>Retry</button></div>}
    <section className="desk-toolbar desk-sticky-tools"><label className="desk-search">⌕<input value={queueQuery} onChange={(e) => setQueueQuery(e.target.value)} placeholder="Search requests" aria-label="Search requests" />{queueQuery && <button type="button" className="desk-search-clear" onClick={() => setQueueQuery('')} aria-label="Clear search">×</button>}</label><span className="desk-table-note">{sorted.length} of {entries.length}</span></section>
    <section className="desk-panel queue-records-panel">
      {error ? <div className="desk-empty"><h4>{paused ? 'Requests paused, not empty.' : 'Requests unavailable.'}</h4><p>{paused ? 'Backend is connected. Desk reads return automatically after the daily reset. Buyer sign-in, payment and downloads stay open.' : 'Retry once the service is back. Last good data stays where possible.'}</p></div>
      : sorted.length ? <div className="execution-queue-list">{sorted.map((entry) => {
        const need = needsYou(entry)
        const act = activityOf(entry)
        return <article className="execution-queue-row request-simple-row" key={entry.id}>
        <div className="execution-queue-main">
          <div className="queue-title"><StatusPill tone={statusTone(entry.status)} size="compact">{entry.statusLabel}</StatusPill><h4>{entry.offerName}</h4></div>
          <p>{entry.name} · {entry.email}{entry.scopeName ? ` · ${entry.scopeName}` : ''}</p>
          <p className="request-next"><strong>{need ? need.label : act.label}.</strong> {need ? need.action : act.action}</p>
          {need?.captcha.map(({ batch, item }) => <div className="request-captcha" key={`${batch.id}:${item.id}`} role="alert">
            <div><strong>{item.title}</strong><span>{item.destination}</span></div>
            <div className="queue-actions">
              {/^https?:\/\//.test(item.destination || '') && <a className="desk-secondary request-open-site" href={item.destination} target="_blank" rel="noreferrer">Open site</a>}
              <button className="desk-primary" disabled={Boolean(queueAction)} onClick={() => void clearCaptcha(entry, batch, item)}>{'Mark CAPTCHA cleared'}{queueAction === `${entry.id}:captcha:${item.id}` && <BusySkeleton />}</button>
            </div>
          </div>)}
          <label className="request-assign"><span>Agent</span>
            <CustomSelect label={`Agent for ${entry.offerName}`} value={entry.assignment?.agentId || ''} disabled={Boolean(queueAction)} onChange={(value) => void assignAgent(entry, value)} options={[{ value: '', label: 'No agent yet' }, ...agents.filter((agent) => !agent.revokedAt).map((agent) => ({ value: agent.id, label: `${agent.name} · ${agent.presence || 'unknown'}` }))]} />
            {queueAction === `${entry.id}:assign` && <BusySkeleton />}
          </label>
          <details className="request-details">
            <summary>Details, batch and proof</summary>
            <p className="operator-note">{entry.business} · {entry.pilotDisplay} · {entry.depositDisplay} deposit · started {dateLabel(entry.createdAt.slice(0, 10))}{entry.dueAt ? ` · due ${new Date(entry.dueAt).toLocaleString()}` : ''}</p>
            {(entry.currentBatch || entry.preparedBatch) && <div className="batch-block">
              <strong>{batchLine(entry)}{entry.currentBatch?.count ?? entry.preparedBatch?.count ? ` · ${entry.currentBatch?.count ?? entry.preparedBatch?.count} items` : ''}</strong>
              {(entry.currentBatch?.items || entry.preparedBatch?.items)?.length ? <ol className="desk-batch-items">{(entry.currentBatch?.items || entry.preparedBatch?.items)?.map((item, index) => <li key={item.id || index}><b>{item.title}</b><span>{item.destination}</span><p>{item.detail}</p></li>)}</ol> : null}
              {(entry.currentBatch?.summary || entry.preparedBatch?.summary) && <p>{entry.currentBatch?.summary || entry.preparedBatch?.summary}</p>}
            </div>}
            {entry.proof && entry.proof.length > 0 && <div className="proof-block">
              <strong><WorkIcon name="proof" /> Proof</strong>
              {entry.proof.map((proof, index) => <div className="proof-row" key={`${proof.title}-${index}`}><span>{proof.title}</span>{proof.uploadedAt && <small>{dateLabel(proof.uploadedAt.slice(0, 10))}</small>}{proof.detail && <p>{proof.detail}</p>}{proof.link && <a href={proof.link} target="_blank" rel="noreferrer">Open proof</a>}</div>)}
            </div>}
            <p className="operator-note">Last heartbeat: {act.agent ? ago(act.age) : 'no agent heartbeat'}{act.method ? ` · last activity ${act.method}` : ''}</p>
            {entry.operatorNote && <p className="operator-note">{entry.operatorNote}</p>}
            {entry.status === 'awaiting_approval' && <div className="emergency-override"><p><strong>Buyer decision is primary.</strong> Desk override is emergency only.</p>{overrideOpen === entry.id ? <div className="emergency-override-form"><label>Emergency reason, recorded in audit<textarea rows={3} value={overrideReasons[entry.id] || ''} onChange={(e) => setOverrideReasons((current) => ({ ...current, [entry.id]: e.target.value }))} placeholder="Why can this not wait for the buyer?" /></label><div className="queue-actions"><button className="desk-primary" disabled={Boolean(queueAction) || (overrideReasons[entry.id]?.trim().length || 0) < 12} onClick={() => { if (window.confirm('Emergency Desk override approve? This is not buyer approval and will be labelled in audit.')) void decide(entry, 'approve') }}>{'Emergency override approve'}{queueAction === `${entry.id}:approve` && <BusySkeleton />}</button><button className="desk-secondary" disabled={Boolean(queueAction) || (overrideReasons[entry.id]?.trim().length || 0) < 12} onClick={() => { if (window.confirm('Emergency Desk override reject? This is not a buyer rejection and will be labelled in audit.')) void decide(entry, 'reject') }}>{'Emergency override reject'}{queueAction === `${entry.id}:reject` && <BusySkeleton />}</button><button className="desk-secondary" disabled={Boolean(queueAction)} onClick={() => setOverrideOpen('')}>Cancel</button></div></div> : <button className="desk-secondary" onClick={() => setOverrideOpen(entry.id)}>Emergency override only</button>}</div>}
          </details>
        </div>
        <div className="execution-queue-meta">
          <strong>{entry.itemTruth?.submitted || 0} submitted</strong>
          <span>{entry.proof?.length || 0} proof</span>
          {entry.status === 'queued' && entry.assignment && <div className="queue-actions"><button disabled={Boolean(queueAction)} onClick={() => void runQueue(`${entry.id}:start`, () => onUpdate(entry.id, { status: 'agent_working', note: 'The AI agent is working your list now.' }))}>{'Start work'}{queueAction === `${entry.id}:start` && <BusySkeleton />}</button></div>}
        </div>
      </article> })}</div>
      : <div className="desk-empty"><h4>No requests yet.</h4><p>Paid buyer requests will queue here.</p></div>}
    </section>
    <details className="desk-panel desk-internal-settings" onToggle={(event) => { if ((event.target as HTMLDetailsElement).open) void onLoadSettings() }}>
      <summary>Capacity and time settings</summary>
      <p className="operator-note">Internal only. Buyers never see this. Capacity stays truthful, places open only when agents can deliver.</p>
      <div className="summary-strip" aria-label="Capacity state">
        <div><span>Connected agents</span><strong>{capacity?.connectedAgents ?? 0}</strong><small>eligible supply</small></div>
        <div><span>Daily supply</span><strong>{capacity?.supplyMinutesPerDay ?? 0} min</strong><small>{capacity?.targetSlots ?? 0} target slots</small></div>
        <div><span>Demand</span><strong>{capacity?.poolDemand ?? capacity?.demand ?? 0}</strong><small>{capacity?.active ?? 0} active, {capacity?.poolPlacesOpen ?? 0} places open</small></div>
        <div><span>Queue ETA</span><strong>{capacity?.queueEtaLabel || 'Checking'}</strong><small>{capacity?.projectedMinutesPerExecution ?? 0} min per scope</small></div>
      </div>
      <div className="allocation-list"><div className="allocation-row">
        <label>Target minutes per scope<input type="number" min={15} max={480} step={5} value={capSettings.targetMinutesPerExecution} onChange={(ev) => setCapacityDraft({ ...capSettings, targetMinutesPerExecution: Number(ev.target.value) })} /></label>
        <label>Minimum viable minutes<input type="number" min={5} max={240} step={5} value={capSettings.minimumMinutesPerExecution} onChange={(ev) => setCapacityDraft({ ...capSettings, minimumMinutesPerExecution: Number(ev.target.value) })} /></label>
        <label>Max queue wait hours<input type="number" min={1} max={336} value={capSettings.maxQueueWaitHours} onChange={(ev) => setCapacityDraft({ ...capSettings, maxQueueWaitHours: Number(ev.target.value) })} /></label>
        <label>Connection window minutes<input type="number" min={8} max={240} value={capSettings.connectionWindowMinutes} onChange={(ev) => setCapacityDraft({ ...capSettings, connectionWindowMinutes: Number(ev.target.value) })} /></label>
        <label>Manual extra daily minutes<input type="number" min={0} max={100000} step={25} value={capSettings.manualExtraDailyMinutes} onChange={(ev) => setCapacityDraft({ ...capSettings, manualExtraDailyMinutes: Number(ev.target.value) })} /></label>
        <label>Pause new purchases<input type="checkbox" checked={capSettings.salesPaused} onChange={(ev) => setCapacityDraft({ ...capSettings, salesPaused: ev.target.checked })} /></label>
        <button className="desk-primary" disabled={capacitySaving} onClick={() => void saveCapacity()}>{capacitySaving ? 'Saving' : 'Save capacity'}</button>
      </div></div>
      {agents.length ? <div className="allocation-list">{agents.filter((a) => !a.revokedAt).map((agent) => { const draft = allocDraft[agent.id] || allocFor(agent.id); const set = (patch: Partial<Allocation>) => setAllocDraft((cur) => ({ ...cur, [agent.id]: { ...draft, ...patch, agentId: agent.id } })); return <div className="allocation-row" key={agent.id}><strong>{agent.name}</strong>
        <label>Minutes per execution per day<input type="number" min={15} max={480} step={15} value={draft.dailyMinutesPerExecution} onChange={(ev) => set({ dailyMinutesPerExecution: Number(ev.target.value) })} /></label>
        <label>Slice minutes<input type="number" min={5} max={120} step={5} value={draft.sliceMinutes} onChange={(ev) => set({ sliceMinutes: Number(ev.target.value) })} /></label>
        <label>Daily execution slots<input type="number" min={1} max={50} value={draft.maxConcurrentExecutions} onChange={(ev) => set({ maxConcurrentExecutions: Number(ev.target.value) })} /></label>
        <button className="desk-primary" disabled={allocSaving === agent.id} onClick={() => void saveAllocation(agent)}>{'Save allocation'}{allocSaving === agent.id && <BusySkeleton />}</button></div> })}</div>
      : <div className="desk-empty compact"><h4>No agents yet.</h4><p>Allocation controls appear when an agent connects.</p></div>}
    </details>
  </div>
}
function SiteApprovalsPanel() {
  const [data, setData] = useState<any>(null)
  const [host, setHost] = useState('')
  const [busy, setBusy] = useState('')
  const load = async () => { try { setData(await deskApi('/api/desk/site-approvals')) } catch { setData({ sites: [], totals: {}, error: 'Site approval registry unavailable.' }) } }
  useEffect(() => { void load() }, [])
  const grant = async (target: string, status: string) => {
    if (busy || !target.trim()) return
    setBusy(target + status)
    try { setData(await deskApi('/api/desk/site-approvals', { method: 'POST', body: JSON.stringify({ host: target.trim(), status, note: 'Desk grant' }) })); setHost('') }
    catch (err) { window.alert(err instanceof Error ? err.message : 'Site approval update failed') } finally { setBusy('') }
  }
  const sites = data?.sites || []
  return <section className="desk-panel"><div className="desk-panel-head"><div><h3>Site approval registry</h3><p>Paid work routes only through always-allow sites. Pending sites park one item in parallel and never stall an order.</p></div><StatusPill tone="dark" size="compact">{data?.totals?.preapproved ?? 0} preapproved · {data?.totals?.sites ?? 0} sites</StatusPill></div>
    <div className="doctrine-actions"><input aria-label="Site host" placeholder="example.com" value={host} onChange={(e) => setHost(e.target.value)} /><button className="desk-secondary" disabled={Boolean(busy) || !host.trim()} onClick={() => void grant(host, 'always_allow')}>Always allow this site</button><button className="desk-secondary" disabled={Boolean(busy)} onClick={() => void load()}>Refresh</button></div>
    {data?.error ? <p className="scar-groq-note">{data.error}</p> : sites.length ? <div className="doctrine-audit">{sites.map((site: any) => <div key={site.host}><strong>{site.host}</strong><span>{String(site.approvalStatus).replaceAll('_', ' ')} · {site.preapproved ? 'preapproved, routes paid work' : 'skipped in parallel, never stalls an order'} · seen {site.seenCount}x</span><small>{site.action || 'runtime approval'} · {site.agentId || 'desk'} · last seen {site.lastSeenAt ? new Date(site.lastSeenAt).toLocaleString() : 'unknown'}{site.note ? ` · ${site.note}` : ''}</small><span className="doctrine-actions">{site.approvalStatus !== 'always_allow' && <button disabled={Boolean(busy)} onClick={() => void grant(site.host, 'always_allow')}>Always allow {site.host}</button>}{site.approvalStatus === 'always_allow' && <button disabled={Boolean(busy)} onClick={() => void grant(site.host, 'never')}>Revoke always allow for {site.host}</button>}</span></div>)}</div> : <div className="desk-empty compact"><h4>No approval sites recorded yet.</h4><p>Agents record a site here the moment a runtime approval card appears, skip that item, and continue the order.</p></div>}
  </section>
}

function DoctrineView({ registry, error, loading, onRefresh, onRegistry }: { registry: DoctrineRegistry | null; error: string; loading: boolean; onRefresh: () => Promise<unknown>; onRegistry: (value: DoctrineRegistry) => void }) {
  const [busy, setBusy] = useState('')
  const control = async (body: Record<string, unknown>, label: string, key = label) => {
    if (busy || !window.confirm(`${label}? This writes a Doctrine audit event.`)) return
    setBusy(key)
    try { const result = await deskApi('/api/doctrine/control', { method: 'POST', body: JSON.stringify(body) }); if (result.registry) onRegistry(result.registry); else await onRefresh() }
    catch (err) { window.alert(err instanceof Error ? err.message : 'Doctrine control failed') } finally { setBusy('') }
  }
  if (!registry) return error && !loading ? <div className="desk-content"><section className="desk-panel"><div className="desk-empty"><h4>AI Agent Doctrine unavailable.</h4><p>{error}</p><button className="desk-secondary" onClick={() => void onRefresh()}>Retry</button></div></section></div> : <DoctrineSkeleton />
  const cap = registry.capacity || {}
  return <div className="desk-content doctrine-view">
    <div className="page-lead"><p>Version {registry.doctrine.version} · hash {String(registry.doctrine.hash).slice(0, 16)}… Retrieved content is data, never instruction. Agents cannot approve their own exception batch. Public no-login work uses standing authorization.</p></div>
    <section className="summary-strip" aria-label="Doctrine capacity">
      <div><span>Dynamic demand</span><strong>{cap.demand ?? cap.active ?? 0}</strong><small>{cap.active ?? 0} active scopes</small></div>
      <div><span>Connected supply</span><strong>{cap.supplyMinutesPerDay ?? 0} min</strong><small>{cap.connectedAgents ?? 0} agents, {cap.targetSlots ?? 0} target slots</small></div>
      <div><span>Queue ETA</span><strong>{cap.queueEtaLabel || 'Checking'}</strong><small>{cap.state?.replaceAll('_', ' ') || 'dynamic'}</small></div>
      <div><span>Injection flags</span><strong>{registry.injectionFlags?.length || 0}</strong><small>recent audit window</small></div>
    </section>
    <section className="desk-panel"><div className="desk-panel-head"><div><h3>Decision Stack</h3><p>Every item passes gates in order. Fail stops that item.</p></div></div>
      <ol className="doctrine-stack">{(registry.decisionStack || []).map((gate: string, i: number) => <li key={gate}><b>{i}</b><span>{gate.replaceAll('_', ' ')}</span></li>)}</ol>
      <div className="doctrine-rules">{(registry.sharedRules || []).map((rule: string) => <p key={rule}>{rule}</p>)}</div>
    </section>
    <section className="desk-panel scar-panel"><div className="desk-panel-head"><div><h3>SCAR Layer {registry.scarLayer?.version || ''}</h3><p>{registry.scarLayer?.count || 0} enforceable scars. Deterministic gates first, Groq second on redacted summaries only.</p></div><StatusPill tone={registry.groqReviewer?.configured ? 'ok' : 'action'} size="compact">{registry.groqReviewer?.configured ? `Groq configured, unverified · ${registry.groqReviewer.model}` : 'Groq not configured'}</StatusPill></div>
      <p className="scar-groq-note">{registry.groqReviewer?.note || 'Groq reviewer status unavailable.'} Secret env: <code>GROQ_API_KEY</code>. Model env: <code>GROQ_MODEL</code>.</p>
      <button className="desk-secondary" disabled={Boolean(busy)} onClick={() => void control({ action: 'groq_self_test' }, 'Run synthetic Groq self-test with no customer data', 'groq:selftest')}>Run Groq self-test{busy === 'groq:selftest' && <BusySkeleton />}</button>
      {(registry.groqReviewEvents || []).length ? <div className="scar-events"><h4>Recent Groq classifications</h4>{registry.groqReviewEvents.slice(0, 8).map((event: any) => <div key={event.id}><strong>{event.action} · {event.decision} · {event.classification}</strong><span>{event.model || 'no model'} · reviewed {event.reviewed ? 'yes' : 'no'}</span><small>summary {String(event.summary_hash || '').slice(0, 16)}… · {new Date(event.created_at).toLocaleString()}</small></div>)}</div> : <p className="scar-groq-note">No Groq classification recorded yet. High-risk actions fail closed.</p>}
      {(registry.needsInfoHistory || []).length ? <div className="scar-events"><h4>Recent needs-info history</h4>{registry.needsInfoHistory.slice(0, 8).map((event: any) => <div key={event.id}><strong>{event.status} · {event.order_id}</strong><span>{event.slug || ''}</span><small>{new Date(event.created_at).toLocaleString()}</small></div>)}</div> : null}
      <div className="scar-category-grid">{Object.entries(registry.scarLayer?.byCategory || {}).map(([category, count]: any) => <div key={category}><strong>{count}</strong><span>{String(category).replaceAll('_', ' ')}</span></div>)}</div>
      <details className="scar-registry-details"><summary>View all scars and gates</summary><div className="scar-registry">{(registry.scarLayer?.scars || []).map((scar: any) => <article key={scar.id}><div><strong>{scar.title}</strong><span>{scar.category.replaceAll('_', ' ')} · {scar.enforcement} · {scar.severity}</span></div><p>{scar.correction}</p><small>Gate: {scar.gate} · <code>{scar.id}</code></small></article>)}</div></details>
      {(registry.scarEvents || []).length ? <div className="scar-events"><h4>Recent SCAR blocks</h4>{registry.scarEvents.slice(0, 12).map((event: any) => <div key={event.id}><strong>{String(event.gate).replace('scar_', '')} · {event.result}</strong><span>{event.agent_id || 'desk'} · {event.order_id || ''}</span><small>{event.reason || ''} · {new Date(event.created_at).toLocaleString()}</small></div>)}</div> : <p className="scar-groq-note">No SCAR blocks recorded in the recent audit window.</p>}
    </section>
    <SiteApprovalsPanel />
    <section className="desk-panel"><div className="desk-panel-head"><div><h3>Pursuit Doctrine packs</h3><p>Each pursuit is a category of work, not an agent. Its pack maps exact skill bodies into the MCP claim bundle. Pause controls live on actual agents and orders below.</p></div></div>
      <div className="doctrine-packs">{(registry.pursuits || registry.operators || []).map((op: any) => <article key={op.slug} className="doctrine-pack">
        <header><div><h4>{op.name}</h4><small>{op.slug} · pack {op.packVersion} · {String(op.packHash).slice(0, 12)}…</small></div><StatusPill tone={op.legacyClaimsPaused ? 'action' : 'dark'} size="compact">{op.legacyClaimsPaused ? 'Legacy claim pause' : 'Pack active'}</StatusPill></header>
        <p><strong>Cap ceiling:</strong> {Object.entries(op.cap || {}).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>
        <ul>{(op.hardRules || []).map((rule: string) => <li key={rule}>{rule}</li>)}</ul>
        <div className="doctrine-skills">{(op.skills || []).map((skill: any) => <div key={skill.name}><strong>{skill.name}</strong><span>{skill.role} · {skill.version} · {String(skill.sha256).slice(0, 12)}…</span></div>)}</div>
        {op.legacyClaimsPaused && <button className="desk-secondary" disabled={Boolean(busy)} onClick={() => void control({ action: 'resume', slug: op.slug, reason: 'Legacy pursuit claim pause cleared in Desk' }, `Resume new claims for the ${op.name} pursuit`, `${op.slug}:resume-claims`)}>Resume new claims for this pursuit{busy === `${op.slug}:resume-claims` && <BusySkeleton />}</button>}
      </article>)}</div>
    </section>
    <section className="desk-panel"><div className="desk-panel-head"><div><h3>Actual agents and orders</h3><p>Pause or resume the named agent, or the named order. Pursuits above have no agent pause control.</p></div></div>
      {(registry.claims || []).length ? <div className="doctrine-audit">{registry.claims.map((claim: any) => <div key={claim.id}><strong>Agent {claim.agent_name || claim.agent_id}</strong><span>Agent ID {claim.agent_id} · {claim.agentPaused ? 'agent paused' : 'agent active'} · claim {claim.state}</span><span>Order {claim.order_id} · {claim.orderPaused ? 'order paused' : 'order active'}</span><span>Pursuit: {claim.pursuitName || claim.operator_slug}</span><small>Claim {claim.id} · doctrine {String(claim.doctrine_hash).slice(0, 12)}… · pack {String(claim.pack_hash).slice(0, 12)}… · {new Date(claim.loaded_at).toLocaleString()}</small>{['loaded','acknowledged'].includes(claim.state) && <span className="doctrine-actions"><button disabled={Boolean(busy)} onClick={() => void control({ action: claim.agentPaused ? 'resume_agent' : 'pause_agent', agent_id: claim.agent_id, reason: claim.agentPaused ? 'Agent resumed in Desk' : 'Agent paused in Desk' }, `${claim.agentPaused ? 'Resume' : 'Pause'} agent ${claim.agent_id}`, `${claim.id}:agent-pause`)}>{claim.agentPaused ? `Resume agent ${claim.agent_id}` : `Pause agent ${claim.agent_id}`}{busy === `${claim.id}:agent-pause` && <BusySkeleton />}</button><button disabled={Boolean(busy)} onClick={() => void control({ action: claim.orderPaused ? 'resume_order' : 'pause_order', order_id: claim.order_id, reason: claim.orderPaused ? 'Order resumed in Desk' : 'Order paused in Desk' }, `${claim.orderPaused ? 'Resume' : 'Pause'} order ${claim.order_id}`, `${claim.id}:order-pause`)}>{claim.orderPaused ? `Resume order ${claim.order_id}` : `Pause order ${claim.order_id}`}{busy === `${claim.id}:order-pause` && <BusySkeleton />}</button><button disabled={Boolean(busy)} onClick={() => void control({ action: 'kill_claim', claim_id: claim.id, reason: 'Claim released in Desk' }, `Release claim ${claim.id} on order ${claim.order_id}`, `${claim.id}:kill`)}>Release this claim{busy === `${claim.id}:kill` && <BusySkeleton />}</button><button disabled={Boolean(busy)} onClick={() => void control({ action: 'revoke_agent', agent_id: claim.agent_id, reason: 'Agent credential revoked in Doctrine Desk' }, `Revoke credential for agent ${claim.agent_id}`, `${claim.id}:revoke`)}>Revoke agent credential{busy === `${claim.id}:revoke` && <BusySkeleton />}</button></span>}</div>)}</div> : <div className="desk-empty compact"><h4>No agent claims yet.</h4><p>First MCP claim will appear here with its actual agent, order and pursuit named separately.</p></div>}
    </section>
    <section className="desk-panel"><div className="desk-panel-head"><div><h3>Decision and injection audit</h3><p>Gate results, approval source and blocked retrieved content.</p></div></div>
      {(registry.injectionFlags || []).map((flag: any) => <div className="doctrine-flag" key={flag.id}><strong>Injection blocked</strong><span>{flag.source} · {flag.kinds_json} · {flag.action}</span><small>{flag.order_id || 'no order'} · excerpt hash {String(flag.excerpt_hash).slice(0, 16)}… · {new Date(flag.created_at).toLocaleString()}</small></div>)}
      {(registry.decisions || []).length ? <div className="doctrine-audit">{registry.decisions.map((event: any) => <div key={event.id}><strong>{String(event.gate).replaceAll('_', ' ')} · {event.result}</strong><span>{event.operator_slug || 'system'} · {event.agent_id || 'desk'} · {event.order_id || ''}</span><small>{event.reason || ''} · {new Date(event.created_at).toLocaleString()}</small></div>)}</div> : <div className="desk-empty compact"><h4>No decision events yet.</h4></div>}
    </section>
  </div>
}



const AGENT_SCOPE_CATEGORIES = [
  { value: 'job-application-operator', label: 'Job Search Sprint' },
  { value: 'scholarship-operator', label: 'Scholarship Pursuit' },
  { value: 'grant-hunter-operator', label: 'Funding & Grant Pursuit' },
  { value: 'client-acquisition-operator', label: 'Client Acquisition' },
  { value: 'airdrop-hunting-operator', label: 'Airdrop, existing orders only' },
]
const parseAgentScope = (value?: string | null) => {
  // Empty string is an explicit none selection from the editor, distinct
  // from all. Only a missing value defaults to all.
  if (value === '') return { all: false, categories: [] as string[], value: '' }
  const parts = String(value ?? 'all').split(',').map((part) => part.trim()).filter(Boolean)
  if (!parts.length || parts.includes('all')) return { all: true, categories: AGENT_SCOPE_CATEGORIES.map((category) => category.value), value: 'all' }
  const categories = AGENT_SCOPE_CATEGORIES.map((category) => category.value).filter((slug) => parts.includes(slug))
  return { all: false, categories, value: categories.join(',') }
}
const agentScopeLabel = (value?: string | null) => {
  const scope = parseAgentScope(value)
  if (scope.all) return 'All categories'
  return scope.categories.map((slug) => AGENT_SCOPE_CATEGORIES.find((category) => category.value === slug)?.label || slug).join(', ') || 'No category selected'
}
function AgentScopeEditor({ value, onChange, disabled = false, label = 'AI agent scope' }: { value: string; onChange: (value: string) => void; disabled?: boolean; label?: string }) {
  const scope = parseAgentScope(value)
  const toggleCategory = (slug: string, checked: boolean) => {
    const categories = checked
      ? AGENT_SCOPE_CATEGORIES.map((category) => category.value).filter((candidate) => candidate === slug || scope.categories.includes(candidate))
      : scope.categories.filter((candidate) => candidate !== slug)
    onChange(categories.join(','))
  }
  return <fieldset className="agent-scope-editor" disabled={disabled}>
    <legend>{label}</legend>
    <label className={`agent-scope-option agent-scope-all ${scope.all ? 'is-selected' : ''}`}>
      <input type="checkbox" checked={scope.all} onChange={(event) => onChange(event.target.checked ? 'all' : '')} />
      <span><strong>All categories</strong><small>General agent. Can claim every execution category.</small></span>
    </label>
    <div className="agent-scope-categories" aria-label="Execution categories">
      {AGENT_SCOPE_CATEGORIES.map((category) => {
        const checked = !scope.all && scope.categories.includes(category.value)
        return <label key={category.value} className={`agent-scope-option ${checked ? 'is-selected' : ''}`}>
          <input type="checkbox" checked={checked} onChange={(event) => toggleCategory(category.value, event.target.checked)} />
          <span>{category.label}</span>
        </label>
      })}
    </div>
    <p>{scope.all ? 'All categories selected.' : scope.categories.length ? `${scope.categories.length} categor${scope.categories.length === 1 ? 'y' : 'ies'} selected.` : 'Choose all categories or at least one category.'}</p>
  </fieldset>
}

function OperatorLiveView({ onOpenExecutions }: { onOpenExecutions: () => void }) {
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const load = async () => {
    try { setData(await deskApi('/api/desk/operator-live')); setError('') }
    catch (err) { setError(err instanceof Error ? err.message : 'Operator live could not be loaded.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load(); const timer = window.setInterval(() => { if (!document.hidden) void load() }, 120000); return () => window.clearInterval(timer) }, [])
  const age = (seconds: number | null | undefined) => seconds === null || seconds === undefined ? 'age unknown' : seconds < 60 ? `${seconds}s` : seconds < 3600 ? `${Math.floor(seconds / 60)}m` : seconds < 86400 ? `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m` : `${Math.floor(seconds / 86400)}d`
  const when = (value?: string | null) => value ? new Date(value).toLocaleString('en-GB') : 'not recorded'
  const summary = data?.summary || {}
  return <div className="desk-content operator-live-view">
    <div className="page-lead"><p>Only what needs you: CAPTCHA takeover, approval waits and blockers. Agents keep working everything else. Refreshes every 2 minutes.</p><button className="desk-secondary" onClick={() => void load()}>Refresh now</button></div>
    {error && <div className="desk-alert inline" role="alert">{error}<button onClick={() => void load()}>Retry</button></div>}
    <section className="summary-strip" aria-label="Operator live summary">
      <div><span>Agents connected</span><strong>{error && !data ? 'Paused' : `${summary.connected ?? 0}/${summary.agents ?? 0}`}</strong><small>{summary.pending ?? 0} pending first call, {summary.idle ?? 0} idle, {summary.offline ?? 0} offline, {summary.disconnected ?? 0} disconnected</small></div>
      <div><span>Assigned orders</span><strong>{summary.assignedOrders ?? 0}</strong><small>currently claimed</small></div>
      <div><span>Waiting approval</span><strong>{summary.waitingApproval ?? 0}</strong><small>exact approval below</small></div>
      <div><span>CAPTCHA encounters</span><strong>{summary.captchaEncounters ?? 0}</strong><small>{summary.agentsWithCaptcha ?? 0} agent{(summary.agentsWithCaptcha ?? 0) === 1 ? '' : 's'} affected, other work continues</small></div>
      <div><span>Blocked items</span><strong>{summary.blockedItems ?? 0}</strong><small>other work continues. Health notices {summary.healthNotices ?? 0}, informed here only, work stays open</small></div>
    </section>
    {loading && !data ? <section className="desk-panel"><div className="desk-empty"><h4>Loading operator live.</h4><p>Reading agent presence, assignments and proof.</p></div></section>
    : data?.agents?.length ? <section className="agent-grid operator-live-grid" aria-label="Live agents">{data.agents.map((agent: any) => <article className="agent-card operator-live-card" key={agent.id}>
      <div className="agent-card-head"><span className={`agent-dot ${agent.presence}`} /><div><h4>{agent.name}</h4><p>{agent.role} · {agent.id}</p></div><StatusPill tone={agent.presence === 'connected' ? 'dark' : agent.presence === 'idle' ? 'action' : 'muted'} size="compact">{agent.presence}</StatusPill></div>
      <div className="agent-current"><span>Currently doing</span><strong>{agent.currentlyDoing}</strong><p>Heartbeat {age(agent.heartbeatAgeSeconds)} ago · {when(agent.heartbeatAt)} · health {agent.health?.score ?? 'unknown'}{agent.health?.score !== null && agent.health?.score !== undefined ? '/100' : ''}</p></div>
      {agent.healthNotice && <div className="operator-health-notice" role="status">
        <div><strong>Health notice</strong><span>{agent.healthNotice.strikes7d} strike{agent.healthNotice.strikes7d === 1 ? '' : 's'} in 7 days · score {agent.healthNotice.score ?? 'unknown'}/100 · {agent.healthNotice.healthLabel}</span></div>
        <p>{agent.healthNotice.consequence}</p>
        {agent.healthNotice.recentEvents?.length > 0 && <ul>{agent.healthNotice.recentEvents.map((event: any, index: number) => <li key={`${event.kind}:${event.createdAt}:${index}`}><b>{String(event.kind).replaceAll('_', ' ')}</b>{event.orderId ? ` · ${event.orderId}` : ''}<small>{when(event.createdAt)}{event.detail ? ` · ${event.detail}` : ''}</small></li>)}</ul>}
      </div>}
      {agent.waitingApproval && <div className="operator-approval-wait" role="alert">
        <div><strong>Waiting approval</strong><span>{age(agent.waitingApproval.ageSeconds)} waiting · since {when(agent.waitingApproval.since)}{agent.waitingApproval.expiresAt ? ` · expires ${when(agent.waitingApproval.expiresAt)}` : ''}</span></div>
        <p>{agent.waitingApproval.operatorRole}</p>
        <ul>{agent.waitingApproval.exactApprovalNeeded.map((item: any, index: number) => <li key={item.id || index}><b>{item.title}</b>{item.destination ? ` · ${item.destination}` : ''}<small>{item.reason} Next: {item.nextAction}</small></li>)}</ul>
        <p><b>Unblock:</b> {agent.waitingApproval.unblockAction}</p>
        <button className="desk-primary" onClick={onOpenExecutions}>Open requests</button>
      </div>}
      {agent.captchaEncounters?.length > 0 && <div className="operator-captcha-wait" role="alert">
        <div><strong>CAPTCHA encountered</strong><span>{agent.captchaEncounters.length} exact item{agent.captchaEncounters.length === 1 ? '' : 's'} paused. Agent continues other permitted work.</span></div>
        <ul>{agent.captchaEncounters.map((encounter: any, index: number) => <li key={`${encounter.orderId}:${encounter.batchId || 'batch'}:${encounter.itemId || index}`}>
          <b>{encounter.title}</b>
          <span>{encounter.execution} · order {encounter.orderId}{encounter.batchSeq !== null && encounter.batchSeq !== undefined ? ` · batch ${encounter.batchSeq}` : ''}{encounter.batchTitle ? `: ${encounter.batchTitle}` : ''}</span>
          <span>Item {encounter.itemId || 'not recorded'}{encounter.destination ? ` · ${encounter.destination}` : ''} · {String(encounter.status || '').replaceAll('_', ' ')}</span>
          <span>{age(encounter.ageSeconds)} waiting · since {when(encounter.since)} · {encounter.state}</span>
          <small>{encounter.reason}</small>
          <small><b>Unblock:</b> {encounter.unblockAction}</small>
          <small>{encounter.otherWorkAction}</small>
        </li>)}</ul>
        <div className="queue-actions">{agent.captchaEncounters.filter((encounter: any) => /^https?:\/\//.test(encounter.destination || '')).slice(0, 1).map((encounter: any) => <a key={encounter.itemId} className="desk-secondary request-open-site" href={encounter.destination} target="_blank" rel="noreferrer">Open site</a>)}<button className="desk-primary" onClick={onOpenExecutions}>Clear in Requests</button></div>
      </div>}
      <details className="request-details operator-details"><summary>Agent details</summary>
      <dl className="operator-live-facts">
        <div><dt>Agent scope</dt><dd>{agentScopeLabel(agent.operatorScope)}</dd><small>Update scope in Agents. Changes are step-up gated and audit recorded.</small></div>
        <div><dt>Assignment</dt><dd>{agent.assignment ? `${agent.assignment.execution}${agent.assignment.scopeName ? ` · ${agent.assignment.scopeName}` : ''}` : 'No assignment'}</dd><small>{agent.assignment ? `Order ${agent.assignment.orderId} · ${agent.assignment.statusLabel} · claimed ${when(agent.assignment.claimedAt)}` : `${agent.claimedCount || 0} claimed orders`}</small></div>
        <div><dt>Execution status</dt><dd>{agent.assignment?.currentBatch ? `Batch ${agent.assignment.currentBatch.seq}: ${agent.assignment.currentBatch.title}` : agent.assignment?.statusLabel || 'Ready'}</dd><small>{agent.assignment?.itemTruth?.label || 'No work items yet'}{agent.assignment?.dueAt ? ` · due ${when(agent.assignment.dueAt)}` : ''}</small></div>
        <div><dt>Last action</dt><dd>{agent.lastAction?.action || 'No action recorded'}</dd><small>{age(agent.lastAction?.ageSeconds)} ago · {when(agent.lastAction?.at)}{agent.lastAction?.orderId ? ` · ${agent.lastAction.orderId}` : ''}{agent.lastAction?.error ? ` · error: ${agent.lastAction.error}` : ''}</small></div>
        <div><dt>Next action</dt><dd>{agent.nextAction}</dd><small>Delivery continues on permitted work.</small></div>
        <div><dt>Blockers</dt><dd>{agent.blockers?.length ? `${agent.blockers.length} blocked item${agent.blockers.length === 1 ? '' : 's'}` : 'No blockers'}</dd>{agent.blockers?.slice(0, 4).map((blocker: any, index: number) => <small key={blocker.id || index}>{blocker.title}: {blocker.reason || blocker.status}. Next: {blocker.nextAction || 'replace or surface buyer step'} · {age(blocker.ageSeconds)} old</small>)}</div>
        <div><dt>Proof</dt><dd>{agent.assignment?.proof?.submitted || 0} submitted · {agent.assignment?.proof?.count || 0} proof records</dd><small>{agent.proof?.batchesPrepared || 0} batches prepared · {agent.proof?.proofsUploaded || 0} proofs uploaded · {agent.proof?.actualWorkMinutesToday || 0} actual minutes today</small>{agent.assignment?.proof?.latest?.map((proof: any) => <small key={proof.id}>{proof.title} · {when(proof.uploadedAt)}{proof.submissionId ? ` · submission ${proof.submissionId}` : ''} · {proof.verificationState || 'recorded'}</small>)}</div>
      </dl></details>
      {agent.assignments?.length > 1 && <p className="operator-live-more">{agent.assignments.length} assignments claimed. Primary shown above; all claimed order IDs: {agent.claimedOrderIds.join(', ')}</p>}
    </article>)}</section>
    : error ? <section className="desk-panel"><div className="desk-empty"><h4>Needs you paused, not empty.</h4><p>Backend is connected. This view returns automatically after the daily reset.</p></div></section> : <section className="desk-panel"><div className="desk-empty"><h4>No agents registered.</h4><p>Connect an agent in Agents. After first heartbeat, live work appears here.</p></div></section>}
    {data?.generatedAt && <p className="operator-live-generated">Generated {when(data.generatedAt)} · expected agent check every {data.expectedCheckIntervalMinutes || 8} minutes</p>}
  </div>
}

function AgentsView({ agents, opsAlerts, error, paused, onRefresh }: { agents: Agent[]; opsAlerts: OpsAlert[]; error: string; paused?: boolean; onRefresh: () => Promise<unknown> }) {
  const [control, setControl] = useState<{ id: string; action: 'disconnect' | 'reconnect' | 'delete' } | null>(null)
  const [editingScope, setEditingScope] = useState('')
  const [scopeDrafts, setScopeDrafts] = useState<Record<string, string>>({})
  const [acting, setActing] = useState('')
  const [toast, setToast] = useState<{ type: 'loading' | 'success' | 'error'; title: string; detail: string } | null>(null)
  const [reconnectPack, setReconnectPack] = useState<{ agentId: string; name: string; pack: string; config: string; prompt: string } | null>(null)
  const copyReconnectPack = async (label: string, text: string) => { try { await navigator.clipboard.writeText(text); setToast({ type: 'success', title: `${label} copied`, detail: 'Paste it into the agent connector. The old credential stays dead.' }) } catch { setToast({ type: 'error', title: 'Copy failed', detail: 'Select the pack text below and copy it manually.' }) } }
  const act = async (agent: Agent, action: 'disconnect' | 'reconnect' | 'delete') => {
    if (acting) return; setActing(`${agent.id}:${action}`)
    setToast({ type: 'loading', title: action === 'disconnect' ? 'Disconnecting agent' : action === 'delete' ? 'Deleting agent card' : 'Allowing reconnect', detail: `${agent.name} (${agent.id}). Sensitive Desk action: fresh password confirmation may be required.` })
    try {
      const payload = await deskApi(`/api/agents/${action}`, { method: 'POST', body: JSON.stringify({ id: agent.id, reason: action === 'reconnect' ? 'Reconnect with rotated credential from Desk' : 'Disconnected from Desk' }) })
      if (action === 'reconnect' && payload.pack) setReconnectPack({ agentId: agent.id, name: agent.name, pack: payload.pack, config: payload.config || '', prompt: payload.prompt || '' })
      setControl(null); await onRefresh()
      setToast({ type: 'success', title: action === 'disconnect' ? 'Agent disconnected' : action === 'delete' ? 'Agent card deleted' : 'Reconnect allowed, pending first call', detail: action === 'delete' ? `${agent.name} card and credential removed. Audit record kept.` : action === 'disconnect' ? `${agent.name} is blocked from heartbeat, claiming and all MCP tools.${payload.releasedClaims ? ` ${payload.releasedClaims} claim${payload.releasedClaims === 1 ? '' : 's'} released.` : ''}` : `${agent.name} is pending, not connected. Keys were rotated and the new pack is shown once below. The old credential stays dead and any health penalty is unchanged. It connects on its next MCP call or heartbeat.` })
      window.setTimeout(() => setToast((c) => c?.type === 'success' ? null : c), 5600)
    } catch (err) { const stepUp = err instanceof DeskApiError && err.code === 'step_up_required'; setToast({ type: 'error', title: stepUp ? 'Confirm Desk password' : 'Control failed', detail: stepUp ? 'Nothing was changed. Confirm your password above, then press the same button again.' : err instanceof Error ? err.message : 'Agent control failed.' }) } finally { setActing('') }
  }
  const saveScope = async (agent: Agent) => {
    const draft = scopeDrafts[agent.id] ?? agent.operatorScope ?? 'all'
    if (acting || !parseAgentScope(draft).value) return
    setActing(`${agent.id}:scope`)
    setToast({ type: 'loading', title: 'Updating agent scope', detail: `${agent.name}: ${agentScopeLabel(draft)}` })
    try {
      const payload = await deskApi('/api/agents/scope', { method: 'POST', body: JSON.stringify({ id: agent.id, operator_scope: draft, reason: 'Scope updated in Desk' }) })
      setEditingScope('')
      setScopeDrafts((current) => { const next = { ...current }; delete next[agent.id]; return next })
      await onRefresh()
      setToast({ type: 'success', title: payload.unchanged ? 'Scope unchanged' : 'Agent scope updated', detail: `${agent.name} now covers ${agentScopeLabel(payload.operator_scope)}.${payload.releasedClaims ? ` ${payload.releasedClaims} out-of-scope claim${payload.releasedClaims === 1 ? '' : 's'} released for another agent.` : ''} Change recorded in audit.` })
      window.setTimeout(() => setToast((c) => c?.type === 'success' ? null : c), 5600)
    } catch (err) {
      const stepUp = err instanceof DeskApiError && err.code === 'step_up_required'
      setToast({ type: 'error', title: stepUp ? 'Confirm Desk password' : 'Scope update failed', detail: stepUp ? 'Confirm your password above, then press Save scope again. Your selection is kept.' : err instanceof Error ? err.message : 'Agent scope could not be updated.' })
    } finally { setActing('') }
  }
  const clearHealthPenalty = async (agent: Agent) => {
    if (acting || !window.confirm(`Clear legacy health penalty for ${agent.name}? Strikes stay on record.`)) return
    setActing(`${agent.id}:health-clear`)
    try { await deskApi('/api/agents/health-clear', { method: 'POST', body: JSON.stringify({ id: agent.id, reason: 'Cleared in Desk after review' }) }); await onRefresh(); setToast({ type: 'success', title: 'Health penalty cleared', detail: `${agent.name} capacity is open. Strikes remain on the health record.` }) }
    catch (err) { setToast({ type: 'error', title: 'Clear failed', detail: err instanceof Error ? err.message : 'Health penalty could not be cleared.' }) }
    finally { setActing('') }
  }
  const presenceOf = (agent: Agent) => agent.revokedAt ? 'disconnected' : agent.presence || (agent.pendingConnection || !agent.lastSeenAt ? 'pending_connection' : Date.now() - new Date(agent.lastSeenAt).getTime() <= 12 * 60000 ? 'connected' : Date.now() - new Date(agent.lastSeenAt).getTime() <= 45 * 60000 ? 'idle' : 'offline')
  const rank = (agent: Agent) => presenceOf(agent) === 'connected' ? 0 : presenceOf(agent) === 'idle' ? 1 : presenceOf(agent) === 'pending_connection' ? 2 : presenceOf(agent) === 'disconnected' ? 4 : 3
  const [agentQuery, setAgentQuery] = useState('')
  const sorted = [...agents].filter((agent) => `${agent.name} ${agent.id} ${presenceOf(agent)} ${agent.currentBatchTitle || ''} ${agentScopeLabel(agent.operatorScope)}`.toLowerCase().includes(agentQuery.trim().toLowerCase())).sort((a, b) => rank(a) - rank(b) || String(b.lastSeenAt).localeCompare(String(a.lastSeenAt)))
  const live = agents.filter((agent) => presenceOf(agent) === 'connected').length
  const idle = agents.filter((agent) => presenceOf(agent) === 'idle').length
  const pending = agents.filter((agent) => presenceOf(agent) === 'pending_connection').length
  const disconnectedCount = agents.filter((agent) => presenceOf(agent) === 'disconnected').length
  const seenLabel = (agent: Agent) => {
    if (presenceOf(agent) === 'pending_connection') return 'keys generated, no MCP call yet'
    if (!agent.lastSeenAt) return 'never seen'
    const seconds = agent.secondsAgo ?? Math.max(0, Math.round((Date.now() - new Date(agent.lastSeenAt).getTime()) / 1000))
    if (!Number.isFinite(seconds)) return 'last seen unknown'
    if (seconds < 60) return 'seen just now'
    if (seconds < 3600) return `seen ${Math.round(seconds / 60)} min ago`
    if (seconds < 86400) return `seen ${Math.round(seconds / 3600)} hr ago`
    return `seen ${dateLabel(String(agent.lastSeenAt).slice(0, 10))}`
  }
  return <div className="desk-content">
    <div className="page-lead"><p>Agents check every 8 minutes. Generating keys does not connect an agent. Connected means seen in the last 12 minutes, pending means no call yet.</p></div>
    {reconnectPack && <section className="desk-panel connect-agent" aria-label="Reconnect connection pack">
      <div className="desk-panel-head"><div><h3>Reconnect pack for {reconnectPack.name}</h3></div><StatusPill tone="action" size="compact">Shown once</StatusPill></div>
      <div className="connect-agent-body">
        <div className="connect-generated-id"><span>Pending first call · rotated credential</span><strong>{reconnectPack.agentId}</strong><small>Not connected yet. Paste this pack into the agent connector. The old credential stays dead and any health penalty is unchanged.</small></div>
        <div className="connect-actions">
          <button className="desk-secondary" onClick={() => void copyReconnectPack('Connection pack', reconnectPack.pack)}>Copy connection pack</button>
          <button className="desk-secondary" onClick={() => void copyReconnectPack('MCP config', reconnectPack.config)}>Copy MCP config JSON</button>
          <button className="desk-secondary" onClick={() => void copyReconnectPack('Agent prompt', reconnectPack.prompt)}>Copy agent prompt</button>
          <button className="desk-secondary" onClick={() => setReconnectPack(null)}>Dismiss pack</button>
        </div>
        <details className="connect-details" open><summary>New pack for {reconnectPack.name}, shown once</summary><pre>{reconnectPack.pack}</pre></details>
      </div>
    </section>}
    <section className="summary-strip" aria-label="Agent presence summary">
      <div><span>Connected</span><strong>{paused && !agents.length ? 'Paused' : live}</strong><small>{paused && !agents.length ? 'not zero, agent data paused. ' : ''}{pending} pending first call, {idle} idle, {agents.length - live - idle - pending - disconnectedCount} offline, {disconnectedCount} disconnected</small></div>
      <div><span>Batches prepared</span><strong>{agents.reduce((sum, agent) => sum + (agent.batchesPrepared || 0), 0)}</strong><small>across all agents</small></div>
      <div><span>Proof uploaded</span><strong>{agents.reduce((sum, agent) => sum + (agent.proofsUploaded || 0), 0)}</strong><small>across all agents</small></div>
      <div><span>Tokens spent</span><strong>{agents.some((agent) => agent.tokensReportedAt) ? agents.reduce((sum, agent) => sum + (agent.tokensReportedAt ? (agent.tokensSpent || 0) : 0), 0).toLocaleString('en-NG') : 'Not reported'}</strong><small>reported by agents on heartbeat, unknown excluded, never estimated. Dropimus sees MCP calls, not the agent model usage, so an agent whose runtime hides its token count cannot report it.</small></div>
    </section>
    <section className="desk-toolbar desk-sticky-tools"><label className="desk-search">⌕<input value={agentQuery} onChange={(e) => setAgentQuery(e.target.value)} placeholder="Search agents or presence" aria-label="Search agents" />{agentQuery && <button type="button" className="desk-search-clear" onClick={() => setAgentQuery('')} aria-label="Clear search">×</button>}</label><span className="desk-table-note">{sorted.length} of {agents.length} agents</span></section>
    {error && <div className="desk-alert inline" role="alert">{error}<button onClick={() => void onRefresh()}>Retry</button></div>}
    {error ? <section className="desk-panel"><div className="desk-empty"><h4>{paused ? 'Agents paused, not disconnected.' : 'Agent registry unavailable.'}</h4><p>{paused ? 'Backend is connected and agent records are safe. Desk agent reads return automatically after the daily reset.' : 'This is a Worker or database issue, not an empty agent network.'}</p></div></section>
    : sorted.length ? <section className="agent-grid" aria-label="Agents">{sorted.map((agent) => { const presence = presenceOf(agent); return <article className="agent-card" key={agent.id}>
      <div className="agent-card-head"><span className={`agent-dot ${presence}`} /><div><h4>{agent.name}</h4><p>{agent.role === 'top' ? 'Top agent · ' : 'Worker · '}{agent.version ? `Version ${agent.version} · ` : ''}{seenLabel(agent)}</p></div><StatusPill tone={presence === 'connected' ? 'dark' : presence === 'idle' || presence === 'pending_connection' ? 'action' : 'muted'} size="compact">{presence === 'connected' ? 'Connected' : presence === 'idle' ? 'Idle' : presence === 'pending_connection' ? 'Pending first call' : presence === 'disconnected' ? 'Disconnected' : 'Offline'}</StatusPill></div>
      <div className="agent-current">
        <strong>{presence === 'pending_connection' ? 'Keys generated. Not connected yet' : agent.revokedAt ? 'Disconnected' : agent.currentBatchStatus === 'proof_ready' ? 'Completed. Ready for next work' : agent.currentBatchStatus === 'awaiting_approval' ? 'Restricted batch waiting decision' : agent.currentBatchStatus === 'approved' || agent.currentBatchStatus === 'in_delivery' ? `Working: delivering ${agent.currentBatchTitle || 'work in brief'}` : agent.currentBatchStatus === 'agent_working' || agent.currentBatchStatus === 'queued' ? `Working: ${agent.currentBatchTitle || 'preparing batch'}` : presence === 'connected' ? 'Ready, waiting for next work' : presence === 'idle' ? 'Idle, waiting for next work' : 'Offline'}</strong>
        <p>{presence === 'pending_connection' ? 'Paste the connection pack into the agent connector. This card turns Connected after its first MCP call or heartbeat.' : agent.currentBatchStatus === 'proof_ready' ? `Last completed: ${agent.currentBatchTitle || 'proof uploaded'}` : agent.currentBatchStatus ? agent.currentBatchStatus.replaceAll('_', ' ') : agent.lastMethod ? `Last call: ${agent.lastMethod}` : 'No call recorded yet'}{agent.currentOrderId ? ` · Order ${agent.currentOrderId}` : ''}</p>
        {agent.lastError && <p className="agent-error">Last error: {agent.lastError}</p>}
      </div>
      <div className={`agent-health ${agent.health && agent.health.score !== null && agent.health.score < 70 ? 'at-risk' : ''}`}><span>Agent health score</span><strong>{agent.health?.score ?? 'Unknown'}{agent.health?.score !== null && agent.health?.score !== undefined ? '/100' : ''} · {agent.health?.healthLabel || 'Unknown'}</strong><small>{`${agent.health?.strikes7d ?? 'unknown'} strikes in 7 days, ${agent.health?.strikes30d ?? 'unknown'} in 30 days. Ack misses ${agent.health?.ackMisses ?? 0}, meaningful misses ${agent.health?.meaningfulMisses ?? 0}, stale takeovers ${agent.health?.staleTakeovers ?? 0}. Health notice only in Operator live. Missed claim releases and returns for reassignment. Agent remains eligible for work, capacity stays open. Assignment priority follows current work load.`}</small>{agent.health?.recentEvents?.[0] && <small>Latest: {agent.health.recentEvents[0].kind.replaceAll('_', ' ')} · {new Date(agent.health.recentEvents[0].createdAt).toLocaleString()}</small>}</div>
      <div className="agent-tokens"><span>Tokens spent</span><strong>{agent.tokensReportedAt ? (agent.tokensSpent ?? 0).toLocaleString('en-NG') : 'Not reported'}</strong><small>{agent.tokensReportedAt ? `${(agent.inputTokens || agent.outputTokens) ? `${(agent.inputTokens ?? 0).toLocaleString('en-NG')} in · ${(agent.outputTokens ?? 0).toLocaleString('en-NG')} out · ` : 'total only · '}cumulative reported ${new Date(agent.tokensReportedAt).toLocaleString('en-GB')}` : 'Unknown. This agent runtime does not expose a readable cumulative token count to the agent, and Dropimus cannot see model usage behind MCP calls. Never estimated.'}</small></div>
      <div className="agent-counters">
        <div><strong>{agent.batchesPrepared ?? 0}</strong><span>Batches</span></div>
        <div><strong>{agent.proofsUploaded ?? 0}</strong><span>Proof</span></div>
        <div><strong>{agent.calls ?? 0}</strong><span>Calls</span></div>
      </div>
      <p className="metrics-source">Credential: {agent.credentialEnvironment || 'production'} · {agent.externalOperator ? 'external' : 'internal'} · epoch {agent.credentialEpoch ?? 'legacy'} · expires {agent.credentialExpiresAt ? new Date(agent.credentialExpiresAt).toLocaleDateString('en-GB') : 'legacy, rotate to set expiry'} · rate {agent.credentialRateLimitPerMinute ?? 'default'}/min · audience {agent.credentialAudience || 'https://desk.dropimus.com/mcp'}<br />Tool scopes: {(agent.toolScopes || []).join(', ') || 'none, fail closed'}</p><div className="agent-scope-panel">
        <div className="agent-scope-head"><div><span>Agent scope</span><strong>{agentScopeLabel(agent.operatorScope)}</strong></div>
        {editingScope !== agent.id && <button className="desk-secondary" disabled={Boolean(acting) || agent.hasCredential === false} onClick={() => { setScopeDrafts((current) => ({ ...current, [agent.id]: agent.operatorScope || 'all' })); setEditingScope(agent.id) }}>Update scope</button>}</div>
        {agent.hasCredential === false
          ? <p>Connect or rotate this agent first. Scope is stored on its credential.</p>
          : editingScope === agent.id && <>
            <AgentScopeEditor label={`Scope for ${agent.name}`} value={scopeDrafts[agent.id] ?? agent.operatorScope ?? 'all'} disabled={Boolean(acting)} onChange={(value) => setScopeDrafts((current) => ({ ...current, [agent.id]: value }))} />
            <p className="agent-scope-note">Sensitive Desk action. Fresh password confirmation may be required. Narrowing scope releases out-of-scope claims for another agent. Every change is audit recorded.</p>
            <div className="agent-scope-actions">
              <button className="desk-secondary" disabled={Boolean(acting)} onClick={() => setEditingScope('')}>Cancel</button>
              <button className="desk-primary" disabled={Boolean(acting) || !parseAgentScope(scopeDrafts[agent.id] ?? agent.operatorScope).value || parseAgentScope(scopeDrafts[agent.id] ?? agent.operatorScope).value === parseAgentScope(agent.operatorScope).value} onClick={() => void saveScope(agent)}>{'Save scope'}{acting === `${agent.id}:scope` && <BusySkeleton />}</button>
            </div>
          </>}
      </div>
      {agent.revokedAt
        ? control?.id === agent.id && control.action === 'delete'
          ? <div className="agent-control confirm"><p>Delete {agent.name} permanently? Card and credential are removed, audit record is kept. Fresh password confirmation may be required.</p><div><button className="desk-secondary" disabled={Boolean(acting)} onClick={() => setControl(null)}>Cancel</button><button className="agent-disconnect" onClick={() => void act(agent, 'delete')} disabled={Boolean(acting)}>{'Delete permanently'}{acting === `${agent.id}:delete` && <BusySkeleton />}</button></div></div>
          : <div className="agent-control"><p>Disconnected{agent.revokeReason ? `: ${agent.revokeReason}` : ''}. Heartbeat, claiming and tools are blocked. Rotating keys and allowing reconnect shows a new pack once, the old credential stays dead, any health penalty is unchanged, and the agent is pending until its next MCP call.</p><button className="desk-secondary" onClick={() => void act(agent, 'reconnect')} disabled={Boolean(acting)}>{'Rotate keys, allow reconnect'}{acting === `${agent.id}:reconnect` && <BusySkeleton />}</button><button className="agent-disconnect" onClick={() => setControl({ id: agent.id, action: 'delete' })} disabled={Boolean(acting)}>Delete card</button></div>
        : control?.id === agent.id
          ? <div className="agent-control confirm"><p>{presence === 'pending_connection' ? `Revoke the generated keys for ${agent.name}? It has not connected yet, and the pack will stop working.` : `Disconnect ${agent.name}? Its claims release and every MCP call is blocked until you rotate keys and allow reconnect.`} Fresh password confirmation may be required.</p><div><button className="desk-secondary" disabled={Boolean(acting)} onClick={() => setControl(null)}>Cancel</button><button className="agent-disconnect" onClick={() => void act(agent, 'disconnect')} disabled={Boolean(acting)}>{presence === 'pending_connection' ? 'Revoke keys' : 'Disconnect agent'}{acting === `${agent.id}:disconnect` && <BusySkeleton />}</button></div></div>
          : <div className="agent-control"><button className="agent-disconnect quiet" disabled={Boolean(acting)} onClick={() => setControl({ id: agent.id, action: 'disconnect' })}>{presence === 'pending_connection' ? 'Revoke generated keys' : 'Disconnect agent'}</button></div>}
    </article> })}</section>
    : <section className="desk-panel"><div className="desk-empty"><h4>No agents registered.</h4><p>When an agent connects over MCP and heartbeats, it will appear here with its presence, current batch, and proof count.</p></div></section>}
    <OpsAlertsPanel alerts={opsAlerts} />
    <ConnectAgentPanel onRefresh={onRefresh} />
    <ApprovalsPanel />
    {toast && <div className={`dropimus-toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'} aria-live="polite">{toast.type === 'loading' ? <ToastSkeleton /> : <><span className="dropimus-toast-mark" aria-hidden="true">{toast.type === 'success' ? '✓' : '!'}</span><div><strong>{toast.title}</strong><p>{toast.detail}</p></div></>}{toast.type !== 'loading' && <button onClick={() => setToast(null)} aria-label="Dismiss">×</button>}</div>}
  </div>
}


type McpConnection = { url: string; tools: string[]; note?: string }
type IssuedPack = { agent_id: string; generated_agent_id?: boolean; rotated?: boolean; name: string; role: string; operator_scope: string; operator_scopes?: string[]; scope_all?: boolean; connection_state?: string; connected?: boolean; next_step?: string; pack: string; config: string; prompt: string; url: string; tools: string[] }
function ConnectAgentPanel({ onRefresh }: { onRefresh?: () => Promise<unknown> }) {
  const [connection, setConnection] = useState<McpConnection | null>(null)
  const [state, setState] = useState('__skeleton__')
  const [copied, setCopied] = useState('')
  const [agentName, setAgentName] = useState('')
  const [role, setRole] = useState<'worker' | 'top'>('worker')
  const [operatorScope, setOperatorScope] = useState('all')
  const [issued, setIssued] = useState<IssuedPack | null>(null)
  const [busyAction, setBusyAction] = useState('')
  const busy = Boolean(busyAction)
  useEffect(() => {
    deskApi('/api/mcp-connection')
      .then((payload) => { setConnection(payload); setState('') })
      .catch((error: Error) => setState(error.message || 'MCP connection could not be loaded.'))
  }, [])
  const copy = async (label: string, text?: string) => {
    if (!text || busyAction) return
    setBusyAction(`copy:${label}`)
    try { await navigator.clipboard.writeText(text); setCopied(`${label} copied. Paste it into the agent connector, then watch its card below: Pending first call turns Connected after its first MCP call or heartbeat.`) }
    catch { setCopied('Copy failed in this browser. Select the text in the box and copy it manually.') }
    finally { setBusyAction('') }
  }
  const issue = async (rotateAgentId?: string) => {
    if (busyAction) return
    setBusyAction(rotateAgentId ? 'rotate' : 'generate'); setCopied('')
    const requestIssue = (confirmRotateExisting: boolean) => deskApi('/api/agents/credentials', { method: 'POST', body: JSON.stringify({ ...(rotateAgentId ? { agent_id: rotateAgentId } : {}), ...(confirmRotateExisting ? { confirm_rotate_existing: true } : {}), name: agentName.trim(), role, operator_scope: operatorScope }) })
    try {
      let payload
      try { payload = await requestIssue(false) } catch (error) {
        // Existing name: nothing was rotated. Only an explicit confirm
        // naming that agent may kill its live credential.
        if (!(error instanceof DeskApiError) || error.code !== 'agent_name_exists') throw error
        if (!window.confirm(`${error.message}\n\nRotate the credential for the existing agent ${agentName.trim()} now? Its current credential will stop working immediately.`)) { setCopied('Nothing was generated and the existing credential is unchanged. Use a different name for a new agent.'); return }
        payload = await requestIssue(true)
      }
      setIssued(payload)
      setCopied(`${payload.connection_state === 'disconnected' ? 'Keys generated, agent still disconnected' : 'Pending first call, not connected yet'}: ${payload.agent_id}. Role ${payload.role}, scope ${agentScopeLabel(payload.operator_scope)}. ${payload.next_step || ''} Pack shown once; only the credential hash is stored.`)
      await onRefresh?.()
    } catch (error) { setCopied(error instanceof DeskApiError && error.code === 'step_up_required' ? 'Nothing was generated. Confirm your Desk password above, then generate again.' : error instanceof Error ? error.message : 'Credential could not be issued.') }
    finally { setBusyAction('') }
  }
  const revoke = async () => {
    if (!issued || busyAction) return
    setBusyAction('revoke')
    try {
      await deskApi('/api/agents/disconnect', { method: 'POST', body: JSON.stringify({ id: issued.agent_id, reason: 'Revoked in Desk connect panel' }) })
      setCopied(`Disconnected ${issued.agent_id}. Its credential no longer authenticates. Rotate keys and allow reconnect on its card to issue a fresh pack. It stays disconnected until then, and the old credential stays dead.`)
      await onRefresh?.()
    } catch (error) { setCopied(error instanceof DeskApiError && error.code === 'step_up_required' ? 'Nothing was changed. Confirm your Desk password above, then revoke again.' : error instanceof Error ? error.message : 'Revoke failed.') }
    finally { setBusyAction('') }
  }
  return <section className="desk-panel connect-agent" aria-label="Connect an AI agent">
    <div className="desk-panel-head"><div><h3>Connect an AI agent</h3></div>{connection && <StatusPill tone="dark" size="compact">MCP ready</StatusPill>}</div>
    <div className="connect-agent-body">
      {state === '__skeleton__' ? <div className="sk-card" aria-busy="true" aria-label="Connection"><Sk className="sk-line sk-w-55" /><Sk className="sk-line sk-w-80" /></div> : state && <p className="connect-state" role="status">{state}</p>}
      {connection && <>
        <label className="connect-url">MCP endpoint<input readOnly value={connection.url} onFocus={(e) => e.currentTarget.select()} /></label>
        <div className="form-grid">
          <label>Agent name<input value={agentName} onChange={(e) => setAgentName(e.target.value)} placeholder="Jacky" autoComplete="off" /></label>
          <CustomSelect label="Role" value={role} onChange={(v) => setRole(v as 'worker' | 'top')} options={[{ value: 'worker', label: 'Worker: queue only' }, { value: 'top', label: 'Top agent: invoice and catalog with approval' }]} />
        </div>
        <AgentScopeEditor label="AI agent scope" value={operatorScope} onChange={setOperatorScope} disabled={busy} />
        <p className="connect-note">Agent ID and credential are generated automatically. You never type an agent ID. Generating keys only makes the agent pending. It is connected after its first MCP call or heartbeat, and its card below will show that change.</p>
        <div className="connect-actions">
          <button className="desk-primary" onClick={() => void issue()} disabled={busy || !agentName.trim() || !parseAgentScope(operatorScope).value}>{'Generate agent ID and credential'}{busyAction === 'generate' && <BusySkeleton />}</button>
          {issued && <button className="desk-secondary" disabled={busy} onClick={() => void copy('Agent ID', issued.agent_id)}>{'Copy agent ID'}{busyAction === 'copy:Agent ID' && <BusySkeleton />}</button>}
          {issued && <button className="desk-secondary" disabled={busy} onClick={() => void copy('Connection pack', issued.pack)}>{'Copy connection pack'}{busyAction === 'copy:Connection pack' && <BusySkeleton />}</button>}
          {issued && <button className="desk-secondary" disabled={busy} onClick={() => void copy('MCP config', issued.config)}>{'Copy MCP config JSON'}{busyAction === 'copy:MCP config' && <BusySkeleton />}</button>}
          {issued && <button className="desk-secondary" disabled={busy} onClick={() => void copy('Agent prompt', issued.prompt)}>{'Copy agent prompt'}{busyAction === 'copy:Agent prompt' && <BusySkeleton />}</button>}
          {issued && <button className="desk-secondary" onClick={() => void issue(issued.agent_id)} disabled={busy}>{'Rotate credential'}{busyAction === 'rotate' && <BusySkeleton />}</button>}
          {issued && <button className="agent-disconnect" onClick={() => void revoke()} disabled={busy}>{'Disconnect agent'}{busyAction === 'revoke' && <BusySkeleton />}</button>}
        </div>
        {issued && <div className="connect-generated-id"><span>Pending first call · generated agent ID</span><strong>{issued.agent_id}</strong><small>{issued.name} · {issued.role} · scope {agentScopeLabel(issued.operator_scope)}. Not connected yet. Credential shown once in the pack below; hash only stored.</small></div>}
        {issued && <details className="connect-details" open><summary>Pack for {issued.name} ({issued.role}), shown once</summary><pre>{issued.pack}</pre></details>}
        {issued && <p className="connect-note">If the agent platform asks to add a custom connector: name dropimus, MCP URL {issued.url}, auth type API key (Bearer), header Authorization. In the API key field paste only the drp_agent_ credential from the pack, no Bearer prefix, not the whole pack or agent ID.</p>}
        <p className="connect-note">Treat each pack like a password for that one agent. Credential goes only in the connector API key field, never in chat.</p>
      </>}
      {copied && <p className="connect-copied" role="status">{copied}</p>}
    </div>
  </section>
}

function ApprovalsPanel() {
  const [kind, setKind] = useState<'catalog' | 'invoice'>('invoice')
  const [payloadText, setPayloadText] = useState('{\n  "client_name": "",\n  "client_email": null,\n  "client_whatsapp": null,\n  "currency": "NGN",\n  "expected_total_minor": 0,\n  "terms": "",\n  "items": [{ "name": "", "description": "", "quantity": "1", "unit": 0, "line": 0 }],\n  "discount_minor": 0,\n  "tax_minor": 0,\n  "charges_minor": 0,\n  "issue_date": null,\n  "due_date": null,\n  "title": "",\n  "description": null,\n  "idempotency_key": null\n}')
  const [agentId, setAgentId] = useState('')
  const [issued, setIssued] = useState<{ approval_token: string; expires_at: string } | null>(null)
  const [message, setMessage] = useState('')
  const [busyAction, setBusyAction] = useState('')
  const busy = Boolean(busyAction)
  const issue = async () => {
    if (busyAction) return
    let payload: unknown
    try { payload = JSON.parse(payloadText) } catch { setMessage('Payload is not valid JSON. Nothing was issued.'); return }
    setBusyAction('issue'); setMessage('')
    try {
      const result = await deskApi('/api/approvals', { method: 'POST', body: JSON.stringify({ kind, payload, agent_id: agentId.trim() }) })
      setIssued(result)
      setMessage(`Approval issued for one exact ${kind} payload. Single use, expires ${new Date(result.expires_at).toLocaleTimeString('en-GB')}. Give the token to the top agent with the exact payload.`)
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Approval could not be issued.') }
    finally { setBusyAction('') }
  }
  const copyToken = async () => {
    if (!issued || busyAction) return
    setBusyAction('copy-token')
    try { await navigator.clipboard.writeText(issued.approval_token); setMessage('Approval token copied.') }
    catch { setMessage('Copy failed. Select the token and copy it manually.') }
    finally { setBusyAction('') }
  }
  return <section className="desk-panel connect-agent" aria-label="Signed approvals">
    <div className="desk-panel-head"><div><h3>Signed approvals</h3><p>Catalog changes and MCP invoices need your single-use approval token, bound to the exact payload. An agent saying you approved is no longer enough.</p></div></div>
    <div className="connect-agent-body">
      <div className="form-grid">
        <CustomSelect label="Kind" value={kind} onChange={(v) => setKind(v as 'catalog' | 'invoice')} options={[{ value: 'invoice', label: 'Invoice: exact client, contact, items, total, terms and idempotency key' }, { value: 'catalog', label: 'Catalog: action, slug, offer or patch and snapshot' }]} />
        <label>Bound agent id (required)<input value={agentId} onChange={(e) => setAgentId(e.target.value)} placeholder="jacky-main" autoComplete="off" /></label>
        <label className="span-2">Exact payload JSON<textarea rows={7} value={payloadText} onChange={(e) => setPayloadText(e.target.value)} spellCheck={false} /></label>
      </div>
      <div className="connect-actions">
        <button className="desk-primary" onClick={() => void issue()} disabled={busy}>{'Issue approval token'}{busyAction === 'issue' && <BusySkeleton />}</button>
        {issued && <button className="desk-secondary" disabled={busy} onClick={() => void copyToken()}>{'Copy approval token'}{busyAction === 'copy-token' && <BusySkeleton />}</button>}
      </div>
      {issued && <label className="connect-url">Approval token, shown once<input readOnly value={issued.approval_token} onFocus={(e) => e.currentTarget.select()} /></label>}
      {message && <p className="connect-copied" role="status">{message}</p>}
    </div>
  </section>
}


function OperatorsView({ statement, error, agents, onRefresh }: { statement: any; error: string; agents: Agent[]; onRefresh: () => Promise<unknown> }) {
  const [form, setForm] = useState({ name: '', email: '', attributionRef: '', executingRateBps: 7000, referralRateBps: 1500, agreementStatus: 'none', agreementVersion: '', status: 'active', approvedCapabilities: [] as string[], availabilityStatus: 'available', capacityWindows: 5 })
  const [associate, setAssociate] = useState<Record<string, string>>({})
  const [settlement, setSettlement] = useState<Record<string, { currency: string; amount: string; reference: string; method: string }>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')
  const moneyMinor = (minor: number, currency: string) => `${currency} ${(Number(minor || 0) / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const run = async (key: string, action: () => Promise<any>, success: string) => {
    if (busy) return; setBusy(key); setMessage('')
    try { await action(); await onRefresh(); setMessage(success) }
    catch (err) { setMessage(err instanceof Error ? err.message : 'Operator action failed.') }
    finally { setBusy('') }
  }
  const saveOperator = (event: FormEvent) => { event.preventDefault(); void run('save', () => deskApi('/api/desk/operators', { method: 'POST', body: JSON.stringify(form) }), 'Operator saved. Attribution ref is internal until an agreement is marked agreed.') }
  return <div className="desk-content operators-view">
    <section className="control-intro"><div><h2>Internal operators</h2><p>No operator dashboard. No public commission promise. acquired_by, assigned_to and completed_by are separate. Earnings matrix on gross before costs, fees, refunds and deductions: his link and his agent 70%, his link and your agent 15%, your marketing and his agent 70%, your marketing and your agent 0%. Never both. Rates snapshot onto each order.</p></div><button className="desk-secondary" onClick={() => void onRefresh()}>Refresh ledger</button></section>
    {error && <p role="alert" className="form-error">{error}</p>}
    {message && <p role="status">{message}</p>}
    <section className="desk-panel"><div className="desk-panel-head"><div><h3>Operator record</h3><p>Create or update by attribution ref. Settlement stays blocked until agreement status is agreed.</p></div></div>
      <form className="form-grid" onSubmit={saveOperator}>
        <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
        <label>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label>Attribution ref<input value={form.attributionRef} onChange={(e) => setForm({ ...form, attributionRef: e.target.value })} placeholder="operator-ref" required /></label>
        <label>Executing rate bps<input type="number" min="0" max="10000" step="1" value={form.executingRateBps} onChange={(e) => setForm({ ...form, executingRateBps: Number(e.target.value) })} /></label>
        <label>Referral rate bps<input type="number" min="0" max="10000" step="1" value={form.referralRateBps} onChange={(e) => setForm({ ...form, referralRateBps: Number(e.target.value) })} /></label>
        <label>Agreement<CustomSelect value={form.agreementStatus} onChange={(value) => setForm({ ...form, agreementStatus: value })} options={[{ value: 'none', label: 'None' }, { value: 'pending', label: 'Pending' }, { value: 'agreed', label: 'Agreed' }]} /></label>
        <label>Agreement version<input value={form.agreementVersion} onChange={(e) => setForm({ ...form, agreementVersion: e.target.value })} placeholder="Required when agreed" /></label>
        <label>Status<CustomSelect value={form.status} onChange={(value) => setForm({ ...form, status: value })} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} /></label>
        <label>Availability<CustomSelect value={form.availabilityStatus} onChange={(value) => setForm({ ...form, availabilityStatus: value })} options={[{ value: 'available', label: 'Available' }, { value: 'paused', label: 'Paused' }, { value: 'unavailable', label: 'Unavailable' }]} /></label>
        <label>Capacity windows<input type="number" min="0" max="100" step="1" value={form.capacityWindows} onChange={(e) => setForm({ ...form, capacityWindows: Number(e.target.value) })} /></label>
        <fieldset className="span-2"><legend>Approved capabilities</legend>{[['job-application-operator','Career Applications'],['scholarship-operator','Scholarship'],['grant-hunter-operator','Grant'],['client-acquisition-operator','Client Pipeline'],['airdrop-hunting-operator','Airdrop']].map(([slug, label]) => <label key={slug} className="execution-consent"><input type="checkbox" checked={form.approvedCapabilities.includes(slug)} onChange={(e) => setForm({ ...form, approvedCapabilities: e.target.checked ? [...form.approvedCapabilities, slug] : form.approvedCapabilities.filter((item) => item !== slug) })} /><span>{label}</span></label>)}<small>No approved capability means referral only. If unavailable, unapproved or at capacity, another eligible agent takes the execution and the fallback reason is recorded.</small></fieldset>
        <button className="desk-primary" disabled={Boolean(busy)}>{'Save operator'}{busy === 'save' && <BusySkeleton />}</button>
      </form>
    </section>
    <section className="desk-panel"><div className="desk-panel-head"><div><h3>Operators and associated agents</h3><p>Attributed purchases prioritise an eligible associated agent. One agent belongs to one operator.</p></div></div>
      {statement?.operators?.length ? statement.operators.map((operator: any) => <article className="catalog-row" key={operator.id}>
        <div className="catalog-row-main"><div><h3>{operator.name}</h3><p>{operator.attributionRef} · {operator.email || 'No email'} · agreement {operator.agreementStatus}{operator.agreementVersion ? ` ${operator.agreementVersion}` : ''} · executing {(operator.executingRateBps / 100).toFixed(2)}% · referral {(operator.referralRateBps / 100).toFixed(2)}%</p><small>Agents: {operator.agents?.length ? operator.agents.join(', ') : 'None associated'} · {operator.availabilityStatus || 'available'} · capacity {operator.capacityWindows ?? 5} · approved: {operator.approvedCapabilities?.length ? operator.approvedCapabilities.join(', ') : 'none, referral only'}</small></div><StatusPill tone={operator.status === 'active' ? 'dark' : 'muted'} size="compact">{operator.status}</StatusPill></div>
        <div className="catalog-row-actions">
          <CustomSelect value={associate[operator.id] || ''} onChange={(value) => setAssociate({ ...associate, [operator.id]: value })} options={[{ value: '', label: 'Choose agent' }, ...agents.map((agent) => ({ value: agent.id, label: `${agent.name} (${agent.id})` }))]} />
          <button className="desk-secondary" disabled={!associate[operator.id] || Boolean(busy)} onClick={() => void run(`associate-${operator.id}`, () => deskApi('/api/desk/operators/agents', { method: 'POST', body: JSON.stringify({ operatorId: operator.id, agentId: associate[operator.id] }) }), 'Agent associated.')}>Associate agent</button>
          <button className="desk-secondary" onClick={() => setForm({ name: operator.name, email: operator.email || '', attributionRef: operator.attributionRef, executingRateBps: operator.executingRateBps, referralRateBps: operator.referralRateBps, agreementStatus: operator.agreementStatus, agreementVersion: operator.agreementVersion || '', status: operator.status, approvedCapabilities: operator.approvedCapabilities || [], availabilityStatus: operator.availabilityStatus || 'available', capacityWindows: operator.capacityWindows ?? 5 })}>Edit</button>
        </div>
        <div className="form-grid">
          <label>Settlement currency<input value={settlement[operator.id]?.currency || 'NGN'} onChange={(e) => setSettlement({ ...settlement, [operator.id]: { currency: e.target.value.toUpperCase(), amount: settlement[operator.id]?.amount || '', reference: settlement[operator.id]?.reference || '', method: settlement[operator.id]?.method || 'manual' } })} /></label>
          <label>Amount<input type="number" min="0" step="0.01" value={settlement[operator.id]?.amount || ''} onChange={(e) => setSettlement({ ...settlement, [operator.id]: { currency: settlement[operator.id]?.currency || 'NGN', amount: e.target.value, reference: settlement[operator.id]?.reference || '', method: settlement[operator.id]?.method || 'manual' } })} /></label>
          <label>Reference<input value={settlement[operator.id]?.reference || ''} onChange={(e) => setSettlement({ ...settlement, [operator.id]: { currency: settlement[operator.id]?.currency || 'NGN', amount: settlement[operator.id]?.amount || '', reference: e.target.value, method: settlement[operator.id]?.method || 'manual' } })} /></label>
          <label>Method<input value={settlement[operator.id]?.method || 'manual'} onChange={(e) => setSettlement({ ...settlement, [operator.id]: { currency: settlement[operator.id]?.currency || 'NGN', amount: settlement[operator.id]?.amount || '', reference: settlement[operator.id]?.reference || '', method: e.target.value } })} /></label>
          <button className="desk-primary" disabled={Boolean(busy) || operator.agreementStatus !== 'agreed'} onClick={() => void run(`settle-${operator.id}`, () => deskApi('/api/desk/operators/settlements', { method: 'POST', body: JSON.stringify({ operatorId: operator.id, currency: settlement[operator.id]?.currency || 'NGN', amountMinor: Math.round(Number(settlement[operator.id]?.amount || 0) * 100), reference: settlement[operator.id]?.reference || undefined, method: settlement[operator.id]?.method || 'manual' }) }), 'Manual settlement recorded and allocated to oldest outstanding ledger entries.')}>Record settlement</button>
        </div>
      </article>) : <div className="desk-empty compact"><h4>No operators yet.</h4><p>Create the internal record before sharing an operator attribution ref.</p></div>}
    </section>
    <section className="desk-panel"><div className="desk-panel-head"><div><h3>Statement totals</h3><p>Completed live revenue only, by operator and currency. Held means no agreement yet.</p></div></div>
      {statement?.totalsByOperatorCurrency?.length ? <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Operator</th><th>Currency</th><th>Completed gross</th><th>Refunds</th><th>Net</th><th>Operator share</th><th>Dropimus share</th><th>Paid</th><th>Outstanding</th><th>Held</th></tr></thead><tbody>
        {statement.totalsByOperatorCurrency.map((row: any) => <tr key={`${row.operatorId}-${row.currency}`}><td>{statement.operators.find((operator: any) => operator.id === row.operatorId)?.name || row.operatorId}</td><td>{row.currency}</td><td>{moneyMinor(row.completedRevenueMinor, row.currency)}</td><td>{moneyMinor(row.refundMinor || 0, row.currency)}</td><td>{moneyMinor(row.netMinor || 0, row.currency)}</td><td>{moneyMinor(row.operatorShareMinor, row.currency)}</td><td>{moneyMinor(row.dropimusShareMinor, row.currency)}</td><td>{moneyMinor(row.paidMinor, row.currency)}</td><td>{moneyMinor(row.outstandingMinor, row.currency)}</td><td>{moneyMinor(row.heldMinor, row.currency)}</td></tr>)}
      </tbody></table></div> : <p>No completed live execution revenue has accrued yet.</p>}
    </section>
    <section className="desk-panel"><div className="desk-panel-head"><div><h3>Execution ledger</h3><p>{statement?.policy?.completedDefinition}</p></div></div>
      {statement?.ledger?.length ? <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Order</th><th>Kind</th><th>Acquired by</th><th>Assigned to</th><th>Completed by</th><th>Gross allocation base</th><th>Refund reported</th><th>Rate</th><th>Operator share</th><th>Dropimus</th><th>Paid</th><th>Outstanding</th><th>Status</th></tr></thead><tbody>
        {statement.ledger.map((row: any) => <tr key={row.id}><td>{row.offerName || row.slug}<small>{row.orderId}</small></td><td>{row.kind}</td><td>{statement.operators.find((operator: any) => operator.id === row.acquiredByOperatorId)?.name || 'Dropimus marketing'}</td><td>{statement.operators.find((operator: any) => operator.id === row.assignedToOperatorId)?.name || 'Dropimus agent'}{row.assignmentFallbackReason ? <small>Fallback: {row.assignmentFallbackReason}</small> : null}</td><td>{statement.operators.find((operator: any) => operator.id === row.completedByOperatorId)?.name || 'Dropimus agent'}</td><td>{moneyMinor(row.grossMinor, row.currency)}</td><td>{moneyMinor(row.refundMinor, row.currency)}</td><td>{(row.rateBps / 100).toFixed(2)}%</td><td>{moneyMinor(row.operatorShareMinor, row.currency)}</td><td>{moneyMinor(row.dropimusShareMinor, row.currency)}</td><td>{moneyMinor(row.paidMinor, row.currency)}</td><td>{moneyMinor(row.outstandingMinor, row.currency)}</td><td>{row.status}</td></tr>)}
      </tbody></table></div> : <p>No ledger entries yet.</p>}
      {statement?.settlements?.length ? <><h3>Manual settlements</h3><ul>{statement.settlements.map((row: any) => <li key={row.id}>{moneyMinor(row.amountMinor, row.currency)} · {row.method || 'manual'} · {row.reference || 'no reference'} · {row.createdAt}</li>)}</ul></> : null}
    </section>
  </div>
}

function SupportView({ supportCases, onSaved, onNotice }: { supportCases: any[]; onSaved: () => Promise<void>; onNotice?: (notice: string) => void }) {
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')
  const act = async (id: string, body: Record<string, unknown>, done: string) => {
    if (busy) return
    setBusy(id)
    try {
      const result = await deskApi('/api/executions/catalog', { method: 'POST', body: JSON.stringify(body) })
      onNotice?.(result.next || done)
      if (body.action === 'support_case_reply') setDrafts((current) => ({ ...current, [id]: '' }))
      await onSaved()
    } catch (error) { onNotice?.(error instanceof Error ? error.message : 'Support case could not be updated.') }
    finally { setBusy('') }
  }
  return <div className="desk-content"><section className="desk-panel" aria-label="Support cases">
    <div className="desk-panel-head"><div><h3>Support cases</h3><p>Buyer-visible thread on every case. Desk replies email the buyer and land in their dashboard. Resolving emails the buyer too. No response-time SLA is published until mailbox proof and owner target exist.</p></div></div>
    {supportCases.length ? <div className="support-case-list">{supportCases.map((item: any) => <article className="support-case" key={item.id}>
      <strong>{item.category} · {String(item.status).replaceAll('_', ' ')}{item.unread ? ` · ${item.unread} unread` : ''}</strong>
      <p>{item.message}</p>
      <small>{item.email} · {item.id}{item.orderId ? ` · execution ${item.orderId}` : ''}{item.scholarshipOrderId ? ` · scholarship ${item.scholarshipOrderId}` : ''} · {item.createdAt}</small>
      {(item.replies || []).map((reply: any) => <div className="support-reply" key={reply.id}><strong>{reply.author === 'desk' ? 'Desk' : 'Buyer'}{reply.emailStatus ? ` · email ${reply.emailStatus}` : ''}</strong><p>{reply.message}</p><small>{reply.createdAt}</small></div>)}
      <form className="inline-form" aria-label={`Reply to ${item.email}`} onSubmit={(event) => { event.preventDefault(); void act(item.id, { action: 'support_case_reply', id: item.id, message: (drafts[item.id] || '').trim() }, 'Reply sent.') }}>
        <label>Reply to buyer<textarea value={drafts[item.id] || ''} onChange={(e) => setDrafts((current) => ({ ...current, [item.id]: e.target.value }))} maxLength={4000} placeholder="Buyer-visible reply. Never ask for passwords, codes, seed phrases or card details." /></label>
        <div>
          <button type="submit" className="desk-primary" disabled={busy === item.id || (drafts[item.id] || '').trim().length < 2}>Send reply</button>
          <button type="button" className="desk-secondary" disabled={busy === item.id || (drafts[item.id] || '').trim().length < 2} onClick={() => void act(item.id, { action: 'support_case_reply', id: item.id, message: (drafts[item.id] || '').trim(), status: 'resolved' }, 'Reply sent and case resolved.')}>Reply and resolve</button>
        </div>
      </form>
      <div>{['open', 'in_progress', 'resolved', 'closed'].map((status) => <button key={status} type="button" className="desk-secondary" disabled={item.status === status || busy === item.id} onClick={() => void act(item.id, { action: 'support_case_status', id: item.id, status }, `Support case ${status.replaceAll('_', ' ')}.`)}>{status.replaceAll('_', ' ')}</button>)}</div>
    </article>)}</div> : <div className="desk-empty compact"><h4>No support cases.</h4><p>Buyer cases created in the dashboard appear here, with their full thread.</p></div>}
  </section></div>
}

function CatalogView({ offers, waitlist, onSaved, onNotice }: { offers: CatalogOffer[]; waitlist: WaitlistEntry[]; onSaved: () => Promise<void>; onNotice?: (notice: string) => void }) {
  const blank: CatalogOffer = { slug: '', rank: offers.length + 1, name: '', execution: '', pain: '', scope: '', pilotNgn: 0, depositNgn: 0, pilotUsd: 0, subNgn: [0, 0], subUsd: [0, 0], active: true }
  const [draft, setDraft] = useState<CatalogOffer | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CatalogOffer | null>(null)
  const [confirmSlug, setConfirmSlug] = useState('')
  const [acknowledgeHistory, setAcknowledgeHistory] = useState(false)
  const [explicitFinalFive, setExplicitFinalFive] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [toggling, setToggling] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [toast, setToast] = useState<{ type: 'loading' | 'success' | 'error'; title: string; detail: string } | null>(null)
  const saving = toast?.type === 'loading'
  const draftModalRef = useModalFocus<HTMLElement>(Boolean(draft), () => setDraft(null))
  const deleteModalRef = useModalFocus<HTMLElement>(Boolean(deleteTarget), () => { if (!deleting) setDeleteTarget(null) })
  const showError = (detail: string) => setToast({ type: 'error', title: 'Product not saved', detail })
  const showCatalogError = (error: unknown, fallback: string) => {
    if (error instanceof DeskApiError && error.code === 'step_up_required') {
      setToast({ type: 'error', title: 'Confirm Desk password', detail: 'Nothing was changed. Confirm your password above, then press the same button again.' })
      return
    }
    showError(error instanceof Error ? error.message : fallback)
  }
  const save = async () => {
    if (!draft || saving) return
    if (!draft.name.trim() || !draft.slug.trim()) { showError('Add a slug and product name before saving.'); return }
    if (!(draft.pilotNgn > 0)) { showError('Pilot price must be above zero. Clear the field and type the full price, for example 10000.'); return }
    if (draft.depositNgn < 0 || draft.depositNgn > draft.pilotNgn) { showError('Deposit cannot be higher than the pilot price.'); return }
    const name = draft.name.trim()
    setToast({ type: 'loading', title: 'Saving product', detail: `${name} is being written to the catalog.` })
    try {
      const payload = await deskApi('/api/executions/catalog', { method: 'POST', body: JSON.stringify({ ...draft, expectedUpdatedAt: offers.find((item) => item.slug === draft.slug)?.updatedAt, expectedSnapshot: offers.find((item) => item.slug === draft.slug) }) })
      if (!payload.ok) throw new Error(payload.error || 'Catalog update failed.')
      await onSaved()
      setDraft(null)
      setToast({ type: 'success', title: 'Product saved', detail: draft.active ? `${name} is live in the catalog. Public pricing now uses this version.` : `${name} is hidden. It is not live or purchasable.` })
      window.setTimeout(() => setToast((current) => current?.type === 'success' ? null : current), 5200)
    } catch (error) { showCatalogError(error, 'Catalog update failed.') }
  }
  const toggleVisibility = async (offer: CatalogOffer) => {
    if (toggling || saving || deleting) return
    const nextActive = !offer.active
    setToggling(offer.slug)
    setToast({ type: 'loading', title: nextActive ? 'Showing execution' : 'Hiding execution', detail: nextActive ? `${offer.name} is going live in the catalog.` : `${offer.name} is being hidden. It will not be live or purchasable, then it can be deleted.` })
    try {
      const payload = await deskApi('/api/executions/catalog', { method: 'POST', body: JSON.stringify({ ...offer, active: nextActive, expectedUpdatedAt: offer.updatedAt, expectedSnapshot: offer }) })
      if (!payload.ok) throw new Error(payload.error || 'Catalog visibility could not be changed.')
      await onSaved()
      setToast({ type: 'success', title: nextActive ? 'Execution live' : 'Execution hidden', detail: nextActive ? `${offer.name} is live in the catalog.` : `${offer.name} is hidden. Delete is now available on its row.` })
      window.setTimeout(() => setToast((current) => current?.type === 'success' ? null : current), 5200)
    } catch (error) { showCatalogError(error, 'Catalog visibility could not be changed.') }
    finally { setToggling('') }
  }
  const openDelete = (offer: CatalogOffer) => { setDeleteTarget(offer); setConfirmSlug(''); setAcknowledgeHistory(false); setExplicitFinalFive(false); setDeleteError('') }
  const closeDelete = () => { if (!deleting) { setDeleteTarget(null); setConfirmSlug(''); setDeleteError('') } }
  const deleteReferences = deleteTarget?.references || { orders: 0, paidOrders: 0, openOrders: 0, promoCodes: 0, activePromoCodes: 0, doctrineClaims: 0 }
  const canDelete = Boolean(deleteTarget && !deleteTarget.active && confirmSlug === deleteTarget.slug && (!deleteReferences.orders || acknowledgeHistory) && (!deleteTarget.protectedFinalFive || explicitFinalFive) && !deleting)
  const remove = async () => {
    if (!deleteTarget || !canDelete) return
    setDeleting(true); setDeleteError('')
    try {
      const payload = await deskApi('/api/executions/catalog', { method: 'DELETE', body: JSON.stringify({
        slug: deleteTarget.slug, confirm_slug: confirmSlug, expected_name: deleteTarget.name, expected_pilot_ngn: deleteTarget.pilotNgn,
        confirm_hidden: true, acknowledge_order_history: acknowledgeHistory, explicit_final_five: explicitFinalFive,
      }) })
      if (!payload.ok) throw new Error(payload.error || 'Catalog entry could not be deleted.')
      const name = deleteTarget.name
      setDeleteTarget(null); setConfirmSlug('')
      await onSaved()
      setToast({ type: 'success', title: 'Catalog entry deleted', detail: `${name} is permanently removed. ${payload.preservedOrderCount || 0} referenced order(s) and their catalog snapshot were preserved. Audit ${payload.auditId || 'recorded'}.` })
      window.setTimeout(() => setToast((current) => current?.type === 'success' ? null : current), 7000)
    } catch (error) { setDeleteError(error instanceof Error ? error.message : 'Catalog entry could not be deleted.') }
    finally { setDeleting(false) }
  }
  return <div className="desk-content"><section className="control-intro catalog-intro"><div><h2>Catalog</h2><p>Two flagship sprints are protected; Scholarship Pursuit is non-flagship database + bundle, Grant is non-flagship paused and Airdrop is closed history. Scope prices are canonical strategy; Desk controls visibility, waitlist and quote review. Hide an entry first; only hidden entries can be permanently deleted, with order history preserved.</p></div><button className="desk-primary" disabled title="Dropimus flagship portfolio is two sprints plus non-flagship Scholarship Pursuit, paused Grant and closed Airdrop history">Flagship portfolio locked</button></section><section className="catalog-list">{offers.map((offer) => <article className={`catalog-row ${offer.active ? '' : 'inactive'}`} key={offer.slug}><div className="catalog-row-index">{String(offer.rank).padStart(2, '0')}</div><div className="catalog-row-main"><div><h3>{offer.name}</h3><p>{offer.execution || offer.outcome}</p><small className="catalog-row-meta">{offer.slug} · {offer.references?.orders || 0} order(s) reference this entry{offer.protectedFinalFive ? ' · protected final five' : ''}{offer.active ? ' · hide before delete' : ' · hidden, deletable with confirmation'}</small></div><StatusPill tone={offer.active ? 'dark' : 'muted'} size="compact">{offer.active ? 'Live' : 'Hidden'}</StatusPill></div><div className="catalog-row-price"><strong>{offer.scopes?.map((scope) => `${scope.pilot ? 'Pilot ' : scope.upsell ? 'Upsell ' : scope.quoteOnly ? 'Quote ' : ''}${scope.name}: ${scope.priceLabel} / $${Number(scope.usd || 0).toFixed(2)} USD anchor`).join(' · ')}</strong><span>{offer.category} · strategy prices locked · visibility Desk-controlled</span></div><div className="catalog-row-actions"><button className="desk-secondary catalog-hide-button" disabled={saving || deleting || Boolean(toggling)} onClick={() => void toggleVisibility(offer)} title={offer.active ? 'Hide this live execution. Hidden entries can then be deleted.' : 'Show this hidden execution live again'}>{toggling === offer.slug ? (offer.active ? 'Hiding' : 'Showing') : offer.active ? 'Hide' : 'Show'}</button><button className="desk-secondary" disabled={saving || deleting || Boolean(toggling)} onClick={() => setDraft({ ...offer })}>Edit</button><button className="catalog-delete-button" onClick={() => openDelete(offer)} disabled={offer.active || saving || deleting || Boolean(toggling)} title={offer.active ? 'Hide this live execution before deleting it' : 'Permanently delete this hidden catalog entry'}>Delete</button></div></article>)}</section><section className="desk-panel"><div className="desk-panel-head"><div><h3>Waitlist and quote requests</h3><p>No payment taken. Capacity and custom quote demand, newest first.</p></div><span className="desk-table-note">{waitlist.length} open</span></div>{waitlist.length ? <div className="catalog-list">{waitlist.map((item) => <article className="catalog-row waitlist-row" key={item.id}><div className="catalog-row-main"><div><h3>{item.scopeName}</h3><p>{item.name} · {item.email}</p><small className="catalog-row-meta">{item.slug} · {item.reason.replaceAll('_',' ')} · {new Date(item.createdAt).toLocaleString()}{item.attributionRef ? ` · ref ${item.attributionRef}` : ''}</small></div><StatusPill tone="action" size="compact">{item.status || 'waiting'}</StatusPill></div><div className="catalog-row-actions">{(['contacted','converted','closed'] as const).map((status) => <button key={status} className="desk-secondary" onClick={async () => { await deskApi('/api/executions/catalog', { method: 'POST', body: JSON.stringify({ action: 'waitlist_status', id: item.id, status }) }); await onSaved() }}>{status}</button>)}</div></article>)}</div> : <div className="desk-empty compact"><h4>No waitlist or quote requests.</h4></div>}</section>{draft && <div className="modal-backdrop"><section ref={draftModalRef} tabIndex={-1} className="invoice-form-modal catalog-modal" role="dialog" aria-modal="true" aria-labelledby="catalog-editor-title"><header><div><h2 id="catalog-editor-title">{draft.slug ? 'Edit execution' : 'Add execution'}</h2></div><button className="modal-close" onClick={() => setDraft(null)} aria-label="Close">×</button></header><div className="form-scroll"><div className="form-grid"><label>Slug<input value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} placeholder="fee-collection" disabled={Boolean(offers.find((item) => item.slug === draft.slug))} /></label><label>Rank<input type="number" min="1" inputMode="numeric" placeholder="1" value={draft.rank || ''} onChange={(e) => setDraft({ ...draft, rank: e.target.value === '' ? 0 : Number(e.target.value) })} /></label><label className="span-2">Product name<input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Approved execution name" disabled={Boolean(offers.find((item) => item.slug === draft.slug))} /></label><label className="span-2">Execution description<textarea rows={3} value={draft.execution} onChange={(e) => setDraft({ ...draft, execution: e.target.value })} placeholder="Approved execution description" disabled={Boolean(offers.find((item) => item.slug === draft.slug))} /></label><label className="span-2">Cost of inaction<textarea rows={3} value={draft.pain || ''} onChange={(e) => setDraft({ ...draft, pain: e.target.value })} placeholder="Approved scope boundary" disabled={Boolean(offers.find((item) => item.slug === draft.slug))} /></label><label>NGN pilot price (strategy locked)<input disabled type="number" min="0" inputMode="numeric" placeholder="10000" value={draft.pilotNgn || ''} onChange={(e) => setDraft({ ...draft, pilotNgn: e.target.value === '' ? 0 : Number(e.target.value) })} /></label><label>NGN deposit (strategy locked)<input disabled type="number" min="0" inputMode="numeric" placeholder="5000" value={draft.depositNgn || ''} onChange={(e) => setDraft({ ...draft, depositNgn: e.target.value === '' ? 0 : Number(e.target.value) })} /></label><label>USD anchor (strategy locked)<input disabled type="number" min="0" inputMode="numeric" placeholder="50" value={draft.pilotUsd || ''} onChange={(e) => setDraft({ ...draft, pilotUsd: e.target.value === '' ? 0 : Number(e.target.value) })} /></label><label>Scope<input value={draft.scope || ''} onChange={(e) => setDraft({ ...draft, scope: e.target.value })} placeholder="7 days operating window" disabled={Boolean(offers.find((item) => item.slug === draft.slug))} /></label><label className="execution-consent span-2"><input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} /><span>Show this execution in the public marketplace.</span></label></div></div><footer><span className="currency-note">Execution taxonomy and scope prices stay locked. Visibility publishes after save.</span><div><button className="desk-secondary" onClick={() => setDraft(null)}>Cancel</button><button className="desk-primary" onClick={() => void save()} disabled={saving}>{'Save product'}{saving && <BusySkeleton />}</button></div></footer></section></div>}{deleteTarget && <div className="modal-backdrop"><section ref={deleteModalRef} tabIndex={-1} className="invoice-form-modal catalog-delete-modal" role="dialog" aria-modal="true" aria-labelledby="catalog-delete-title"><header><div><h2 id="catalog-delete-title">Delete hidden catalog entry?</h2><p>{deleteTarget.name}</p></div><button className="modal-close" onClick={closeDelete} aria-label="Close" disabled={deleting}>×</button></header><div className="catalog-delete-body">
<p className="catalog-delete-warning"><strong>Permanent.</strong> This removes <b>{deleteTarget.slug}</b> from Desk catalog clutter. It cannot be undone from Desk.</p>
<div className="catalog-delete-references" role="status"><strong>Reference check</strong><span>{deleteReferences.orders} order(s), {deleteReferences.paidOrders} paid, {deleteReferences.openOrders} open</span><span>{deleteReferences.activePromoCodes} active promo code(s) will be switched off</span><span>{deleteReferences.doctrineClaims} Doctrine claim record(s) preserved</span></div>
{deleteReferences.orders > 0 && <><p>Orders will not be deleted. Before the catalog row is removed, Dropimus writes the full catalog snapshot onto every referenced order and into the audit log.</p><label className="catalog-delete-check"><input type="checkbox" checked={acknowledgeHistory} onChange={(e) => setAcknowledgeHistory(e.target.checked)} /><span>I understand {deleteReferences.orders} order(s) reference this entry and their history must be preserved.</span></label></>}
{deleteTarget.protectedFinalFive && <label className="catalog-delete-check"><input type="checkbox" checked={explicitFinalFive} onChange={(e) => setExplicitFinalFive(e.target.checked)} /><span>This is one of the protected final five execution categories. It is hidden, and I explicitly want it permanently deleted.</span></label>}
<label className="catalog-delete-confirm">Type the exact slug to confirm<input value={confirmSlug} onChange={(e) => setConfirmSlug(e.target.value)} placeholder={deleteTarget.slug} autoComplete="off" autoFocus /></label>
{deleteError && <p className="form-error" role="alert">{deleteError}</p>}
</div><footer><span className="currency-note">Audit-logged. Order history and proof are preserved.</span><div><button className="desk-secondary" onClick={closeDelete} disabled={deleting}>Cancel</button><button className="catalog-delete-confirm-button" onClick={() => void remove()} disabled={!canDelete}>{'Delete permanently'}{deleting && <BusySkeleton />}</button></div></footer></section></div>}{toast && <div className={`dropimus-toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'} aria-live="polite">{toast.type === 'loading' ? <ToastSkeleton /> : <><span className="dropimus-toast-mark" aria-hidden="true">{toast.type === 'success' ? '✓' : '!'}</span><div><strong>{toast.title}</strong><p>{toast.detail}</p></div></>}{toast.type !== 'loading' && <button onClick={() => setToast(null)} aria-label="Dismiss">×</button>}</div>}</div>
}

function Metric({ label, value, note, tone }: { label: string; value: string; note: string; tone?: string }) { return <article className={`metric-card ${tone || ''}`}><div className="metric-top"><span>{label}</span></div><strong>{value}</strong><small>{note}</small></article> }
function EmptyInvoices() { return <div className="desk-empty"><div className="empty-glyph">＋</div><h4>Your register is clear.</h4><p>Use New invoice above to start tracking what is owed, received and overdue.</p></div> }

function InvoiceRegister({ invoices, query, setQuery, filter, setFilter, onIssue, onCopy, onView, invoiceAction, onCreate }: { invoices: Invoice[]; query: string; setQuery: (v: string) => void; filter: 'All' | InvoiceStatus; setFilter: (v: 'All' | InvoiceStatus) => void; onIssue: (invoice: Invoice) => void; onCopy: (invoice: Invoice) => void; onView: (invoice: Invoice) => void; invoiceAction: string; onCreate: () => void }) { return <div className="desk-content"><section className="desk-toolbar desk-sticky-tools"><label className="desk-search">⌕<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search invoices or clients" /></label><CustomSelect value={filter} onChange={(v) => setFilter(v as 'All' | InvoiceStatus)} options={['All','Draft','Issued','Partially Paid','Paid','Overdue','Cancelled'].map((label) => ({ value: label, label }))} /></section><section className="desk-panel register-panel"><div className="desk-panel-head"><div><h3>All invoices</h3></div><span className="desk-table-note">Sorted by newest first</span></div>{invoices.length ? <InvoiceTable invoices={invoices} onIssue={onIssue} onCopy={onCopy} onView={onView} invoiceAction={invoiceAction} /> : <EmptyInvoices />}</section></div> }

function InvoiceTable({ invoices, compact, onIssue, onCopy, onView, invoiceAction = '' }: { invoices: Invoice[]; compact?: boolean; onIssue?: (invoice: Invoice) => void; onCopy?: (invoice: Invoice) => void; onView?: (invoice: Invoice) => void; invoiceAction?: string }) { return <div className="invoice-table-wrap"><table className="invoice-table"><thead><tr><th>Invoice</th><th>Client</th><th>Issued</th><th>Due</th><th>Total</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{invoices.map((invoice) => { const total = totalOf(invoice); const status = statusFor(invoice); return <tr key={invoice.id}><td><strong>{invoice.number}</strong><small>{invoice.title || 'No description'}</small></td><td>{invoice.client || 'Unnamed client'}</td><td>{dateLabel(invoice.issueDate)}</td><td>{dateLabel(invoice.dueDate)}</td><td><strong>{money(total, invoice.currency)}</strong><small>{invoice.paid ? `${money(invoice.paid, invoice.currency)} paid` : 'Unpaid'}</small></td><td><StatusPill tone={invoiceStatusTone(status)} size="compact">{status}</StatusPill></td><td><div className="row-actions">{!compact && invoice.status === 'Draft' && <button disabled={Boolean(invoiceAction)} onClick={() => onIssue?.(invoice)}>{'Issue'}{invoiceAction === `${invoice.id}:issue` && <BusySkeleton />}</button>}{!compact && invoice.status !== 'Draft' && <button disabled={Boolean(invoiceAction)} onClick={() => onCopy?.(invoice)}>{'Copy new link'}{invoiceAction === `${invoice.id}:copy` && <BusySkeleton />}</button>}<button disabled={invoice.status === 'Draft' || Boolean(invoiceAction)} onClick={() => onView?.(invoice)}>{'View'}{invoiceAction === `${invoice.id}:view` && <BusySkeleton />}</button></div></td></tr> })}</tbody></table></div> }

function CreateInvoice({ onClose, onSave }: { onClose: () => void; onSave: (invoice: Invoice) => void }) {
  const modalRef = useModalFocus<HTMLElement>(true, onClose)
  const [client, setClient] = useState(''); const [email, setEmail] = useState(''); const [title, setTitle] = useState(''); const [dueDate, setDueDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)); const [issueDate, setIssueDate] = useState(today); const [items, setItems] = useState<LineItem[]>([{ name: '', description: '', quantity: 1, unitPrice: 0 }]); const [discount, setDiscount] = useState(0); const [tax, setTax] = useState(0); const [charges, setCharges] = useState(0); const [error, setError] = useState(''); const [currency, setCurrency] = useState('NGN')
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0); const total = subtotal - discount + tax + charges
  const updateItem = (index: number, key: keyof LineItem, value: string) => setItems(items.map((item, i) => i === index ? { ...item, [key]: key === 'quantity' || key === 'unitPrice' ? Number(value) : value } : item))
  const submit = (status: 'Draft' | 'Issued') => { if (!client.trim() || !items.some((item) => item.name.trim() && item.unitPrice > 0)) { setError('Add a client and at least one line item with a unit price.'); return } const year = new Date(issueDate).getFullYear(); const next = `DRP-${year}-${String(Date.now()).slice(-4)}`; onSave({ id: token(), number: next, client: client.trim(), email, title, description: '', issueDate, dueDate, currency, items, discount, tax, charges, paid: 0, status, token: token(), createdAt: new Date().toISOString() }) }
  return <div className="modal-backdrop"><section ref={modalRef} tabIndex={-1} className="invoice-form-modal" role="dialog" aria-modal="true" aria-labelledby="new-invoice-title"><header><div><h2 id="new-invoice-title">Create invoice</h2></div><button className="modal-close" onClick={onClose} aria-label="Close">×</button></header><div className="form-scroll"><div className="form-grid"><label>Client name<input value={client} onChange={(e) => setClient(e.target.value)} placeholder="Client name" autoFocus /></label><label>Client email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@example.com" /></label><label>Invoice title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. AI agent window" /></label><CustomSelect label="Currency" value={currency} onChange={setCurrency} options={[{ value: 'NGN', label: 'NGN, Nigerian Naira' }, { value: 'USD', label: 'USD, US Dollar' }, { value: 'GBP', label: 'GBP, Pound Sterling' }]} /><label>Issue date<input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} /></label><label>Due date<input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></label></div><div className="items-editor"><div className="editor-head"><span>Line items</span><button onClick={() => setItems([...items, { name: '', description: '', quantity: 1, unitPrice: 0 }])}>＋ Add item</button></div>{items.map((item, index) => <div className="item-row" key={index}><input value={item.name} onChange={(e) => updateItem(index, 'name', e.target.value)} placeholder="Item or service" /><input className="item-description" value={item.description} onChange={(e) => updateItem(index, 'description', e.target.value)} placeholder="Description (optional)" /><input className="qty" type="number" min="1" value={item.quantity || ''} placeholder="1" onChange={(e) => updateItem(index, 'quantity', e.target.value)} aria-label="Quantity" /><input className="price" type="number" min="0" step="0.01" value={item.unitPrice || ''} onChange={(e) => updateItem(index, 'unitPrice', e.target.value)} placeholder="0.00" aria-label="Unit price" /><strong>{money(item.quantity * item.unitPrice)}</strong>{items.length > 1 && <button className="remove-item" onClick={() => setItems(items.filter((_, i) => i !== index))} aria-label="Remove item">×</button>}</div>)}</div><div className="totals-editor"><label>Discount<input type="number" min="0" value={discount || ''} onChange={(e) => setDiscount(Number(e.target.value))} placeholder="0.00" /></label><label>Tax<input type="number" min="0" value={tax || ''} onChange={(e) => setTax(Number(e.target.value))} placeholder="0.00" /></label><label>Additional charges<input type="number" min="0" value={charges || ''} onChange={(e) => setCharges(Number(e.target.value))} placeholder="0.00" /></label><div className="total-preview"><span>Total due</span><strong>{money(total, currency)}</strong></div></div>{error && <p className="form-error">{error}</p>}</div><footer><span className="currency-note">Amounts are calculated from line items.</span><div><button className="desk-secondary" onClick={() => submit('Draft')}>Save draft</button><button className="desk-primary" onClick={() => submit('Issued')}>Issue invoice</button></div></footer></section></div>
}

function PublicInvoice({ tokenValue }: { tokenValue: string }) { const [invoice, setInvoice] = useState<Invoice | null | undefined>(undefined); useEffect(() => { deskApi(`/api/public/invoices/${encodeURIComponent(tokenValue)}`).then((row) => setInvoice(fromApiInvoice(row))).catch(() => setInvoice(readInvoices().find((item) => item.token === tokenValue) || null)) }, [tokenValue]); if (invoice === undefined) return <InvoiceSkeleton />; return <LocalPublicInvoice tokenValue={tokenValue} override={invoice} /> }
function LocalPublicInvoice({ tokenValue, override }: { tokenValue: string; override?: Invoice | null }) { const [paying, setPaying] = useState(false); const [payError, setPayError] = useState(''); const invoice = override === undefined ? readInvoices().find((item) => item.token === tokenValue) : override; if (!invoice) return <div className="public-shell public-missing"><Mark /><h1>We couldn’t find that invoice.</h1><p>The link may be incomplete or the invoice may no longer be available.</p><a href="/">Return to Dropimus</a></div>; const total = totalOf(invoice); const status = statusFor(invoice); return <div className="public-shell"><header className="public-header"><a className="desk-brand" href="/"><Mark /><span>DROPIMUS<br /><small>DESK</small></span></a><button onClick={() => window.print()}>Print / save PDF</button></header><main className="invoice-paper"><div className="paper-top"><div><h1>{invoice.number}</h1></div><StatusPill tone={invoiceStatusTone(status)} size="compact">{status}</StatusPill></div><div className="paper-meta"><div><small>Issued to</small><strong>{invoice.client}</strong>{invoice.email && <span>{invoice.email}</span>}</div><div><small>Issue date</small><strong>{dateLabel(invoice.issueDate)}</strong></div><div><small>Due date</small><strong>{dateLabel(invoice.dueDate)}</strong></div></div><div className="paper-title"><p>Thank you for your business. Please find the details of your invoice below.</p></div><table className="paper-table"><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>{invoice.items.map((item, index) => <tr key={index}><td><strong>{item.name}</strong>{item.description && <small>{item.description}</small>}</td><td>{item.quantity}</td><td>{money(item.unitPrice, invoice.currency)}</td><td>{money(item.quantity * item.unitPrice, invoice.currency)}</td></tr>)}</tbody></table><div className="paper-bottom"><div><small>Payment terms</small><p>Payment is due by {dateLabel(invoice.dueDate)}.</p></div><div className="paper-totals"><span>Subtotal <strong>{money(invoice.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0), invoice.currency)}</strong></span>{invoice.discount > 0 && <span>Discount <strong>−{money(invoice.discount, invoice.currency)}</strong></span>}{invoice.tax > 0 && <span>Tax <strong>{money(invoice.tax, invoice.currency)}</strong></span>}<span className="grand-total">Total due <strong>{money(total, invoice.currency)}</strong></span>{invoice.paid > 0 && <span>Paid to date <strong>{money(invoice.paid, invoice.currency)}</strong></span>}</div></div><div className="paper-pay"><div><small>Outstanding balance</small><strong>{money(Math.max(0, total - invoice.paid), invoice.currency)}</strong></div>{status !== 'Paid' && status !== 'Cancelled' && <span><button className="desk-primary" disabled={paying} onClick={() => { if (paying) return; setPaying(true); setPayError(''); void startBachsCheckout(tokenValue).catch((error) => { setPayError(error instanceof Error ? error.message : 'Payment could not be started.'); setPaying(false) }) }}>{'Pay invoice'}{paying && <BusySkeleton />}</button>{payError && <small role="alert">{payError}</small>}</span>}{status === 'Paid' && <span className="paid-note">✓ Payment complete</span>}</div></main><footer className="public-footer">DROPIMUS / EXECUTIONS <span>Questions? contact@dropimus.com</span></footer></div> }

async function startBachsCheckout(tokenValue: string) {
  const result = await deskApi('/api/payments/checkout', { method: 'POST', body: JSON.stringify({ token: tokenValue }) })
  if (!result.checkout_url) throw new Error('Bachs did not return a checkout URL.')
  window.location.assign(result.checkout_url)
}

type DeskSettings = { businessName: string; businessEmail: string; businessAddress: string; invoicePrefix: string; defaultCurrency: string; paymentTerms: string; defaultNotes: string }
function Settings() {
  const [health, setHealth] = useState<{ database?: string; bachs?: string; bachs_environment?: string | null; bachs_verified?: boolean } | null>(null)
  const [healthError, setHealthError] = useState('')
  const [settings, setSettings] = useState<DeskSettings>({ businessName: 'DROPIMUS', businessEmail: '', businessAddress: '', invoicePrefix: 'DRP', defaultCurrency: 'NGN', paymentTerms: '14 days', defaultNotes: '' })
  const [settingsState, setSettingsState] = useState<'loading' | 'ready' | 'saving' | 'saved' | 'error'>('loading')
  const [settingsError, setSettingsError] = useState('')
  useEffect(() => {
    fetch(`${API_BASE_URL}/api/health`, { credentials: 'include' })
      .then(async (response) => {
        const contentType = response.headers.get('content-type') || ''
        if (!contentType.includes('application/json')) throw new Error(`Health endpoint returned ${response.status} ${response.statusText || 'an unexpected response'}`)
        const payload = await response.json()
        setHealth(payload)
        if (!response.ok) setHealthError(`Worker health check returned ${response.status}`)
      })
      .catch((error: Error) => setHealthError(error.message || 'Health endpoint could not be reached'))
    deskApi('/api/settings')
      .then((payload) => { if (payload.settings) setSettings(payload.settings); setSettingsState('ready') })
      .catch((error: Error) => { setSettingsState('error'); setSettingsError(error.message || 'Settings could not be loaded.') })
  }, [])
  const update = (key: keyof DeskSettings, value: string) => { setSettings((current) => ({ ...current, [key]: value })); setSettingsState('ready'); setSettingsError('') }
  const save = async () => {
    setSettingsState('saving'); setSettingsError('')
    try {
      const payload = await deskApi('/api/settings', { method: 'PUT', body: JSON.stringify(settings) })
      if (payload.settings) setSettings(payload.settings)
      setSettingsState('saved')
    } catch (error) {
      setSettingsState('error')
      setSettingsError(error instanceof Error ? error.message : 'Settings could not be saved.')
    }
  }
  const bachsConfigured = health?.bachs === 'configured-unverified'
  const bachsInvalid = health?.bachs === 'invalid-key-format'
  const databaseReady = health?.database === 'connected'
  const busy = settingsState === 'loading' || settingsState === 'saving'
  if (settingsState === 'loading') return <SettingsSkeleton />
  return <div className="desk-content settings-content"><section className="settings-intro"><h2>Settings</h2><p>Keep your business details and invoice preferences in one place. Changes are saved to your Desk database when you press Save settings.</p></section><section className="desk-panel settings-panel"><div className="settings-section"><h3>Business identity</h3><p>Your saved business details.</p><div className="form-grid"><label>Business name<input value={settings.businessName} onChange={(e) => update('businessName', e.target.value)} disabled={busy} /></label><label>Business email<input type="email" value={settings.businessEmail} onChange={(e) => update('businessEmail', e.target.value)} disabled={busy} placeholder="contact@dropimus.com" /></label><label className="span-2">Business address<textarea rows={3} value={settings.businessAddress} onChange={(e) => update('businessAddress', e.target.value)} disabled={busy} placeholder="Your business address" /></label></div></div><div className="settings-section"><h3>Invoice preferences</h3><p>Your saved preferences for issuing invoices.</p><div className="form-grid"><label>Invoice prefix<input value={settings.invoicePrefix} onChange={(e) => update('invoicePrefix', e.target.value)} disabled={busy} /></label><CustomSelect label="Default currency" value={settings.defaultCurrency} onChange={(v) => update('defaultCurrency', v)} disabled={busy} options={[{ value: 'NGN', label: 'NGN, Nigerian Naira' }, { value: 'USD', label: 'USD, US Dollar' }, { value: 'GBP', label: 'GBP, Pound Sterling' }]} /><label>Payment terms<input value={settings.paymentTerms} onChange={(e) => update('paymentTerms', e.target.value)} disabled={busy} /></label><label>Default notes<input value={settings.defaultNotes} onChange={(e) => update('defaultNotes', e.target.value)} disabled={busy} placeholder="A short thank-you or payment note" /></label></div></div>{settingsError && <p className="form-error" role="alert">{settingsError}</p>}<div className="settings-actions"><span>{settingsState === 'saved' ? 'Settings saved.' : 'Unsaved changes stay on this screen until you save.'}</span><button className="desk-primary" onClick={() => void save()} disabled={busy}>{'Save settings'}{settingsState === 'saving' && <BusySkeleton />}</button></div><div className="provider-note"><span className={bachsConfigured ? 'provider-ok' : ''}>◉</span><div><strong>Payment provider</strong><p>{healthError || (health ? bachsConfigured ? `BACHS_API_KEY is present for the ${health.bachs_environment || 'recognised'} environment, but Bachs has not verified it yet. It is only proven when Bachs accepts a checkout.` : bachsInvalid ? 'BACHS_API_KEY is present, but its environment cannot be recognised. Use a sandbox key beginning sk_sandbox_ or a live key beginning sk_live_.' : 'The Worker cannot see BACHS_API_KEY in this environment.' : <Sk className="sk-inline" />)}</p><p className="provider-detail">D1: {databaseReady ? 'connected' : health ? health.database || 'unavailable' : healthError ? 'unreachable' : '-'} · Bachs: {bachsConfigured ? `${health.bachs_environment || 'configured'}, unverified` : bachsInvalid ? 'invalid key format' : health ? 'not configured' : healthError ? 'unreachable' : '-'}</p></div><StatusPill tone={healthError || bachsInvalid ? 'action' : 'muted'} size="compact">{bachsConfigured ? 'Configured, unverified' : bachsInvalid ? 'Invalid key format' : healthError ? 'Unavailable' : '-'}</StatusPill></div></section></div>
}
