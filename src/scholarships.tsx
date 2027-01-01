import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, FileText, ShieldCheck, Target } from 'lucide-react'
import { Mark } from './logo'
import { CustomSelect } from './custom-select'
import { SCHOLARSHIP_COUNTS, shippedRoutesLabel, verifiedShippedLabel, inventoryTotalLabel, closedExcludedLabel } from './scholarship-counts'
import { GrainientBackground } from './grainient-background'
import './scholarships.css'
import { writeExpiring, PII_SESSION_TTL_MS } from './storage-privacy'
import { useModalFocus } from './modal-focus'

type RecordItem = {
  id: string; title: string; institution: string; country: string; levels: string[]; fields: string[]
  deadlineRaw?: string; deadlineDate?: string; applicationState: string; stateLabel: string
  funding?: string; coverage: string[]; eligibility?: string; dependencyLabel: string
  officialUrl?: string; lastChecked?: string; qualityFlags?: string[]; verificationStrength?: string; masked?: boolean; fitScore?: number
  fundingTier?: string; fundingTierLabel?: string; verification?: string; verificationLabel?: string; strictCore?: boolean; deadlineLabel?: string
  completenessScore: number; saved?: boolean; watermark?: string; daysLeft?: number
  eligibilityGate?: string
}
type Facet = { value: string; count: number }
type Facets = Record<string, Facet[]>
const api = (path: string) => path
const label = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export function ScholarshipsPage() {
  const [offer, setOffer] = useState<any>(null)
  /* Slice C: prices and checkout exist only after the live offer
     verifies. Checking and unavailable states never show a bundled
     fallback price or an enabled checkout. */
  const [offerState, setOfferState] = useState<'checking' | 'verified' | 'unavailable'>('checking')
  const [showRequest, setShowRequest] = useState(false)
  const [requestScopeId, setRequestScopeId] = useState('scholarship-full-access-applications')
  const [requestName, setRequestName] = useState('')
  const [requestEmail, setRequestEmail] = useState('')
  const [requestState, setRequestState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle')
  const [requestMessage, setRequestMessage] = useState('')
  const [me, setMe] = useState<any>(null)
  const [records, setRecords] = useState<RecordItem[]>([])
  const [facets, setFacets] = useState<Facets>({})
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<RecordItem | null>(null)
  const detailRef = useModalFocus<HTMLElement>(Boolean(selected), () => setSelected(null))
  const [savedOnly, setSavedOnly] = useState(false)
  const [filters, setFilters] = useState({ q: '', level: '', field: '', country: '', state: '', dependency: '', funding: '', tier: '', verification: '', nigerian: '', strict: '' })
  const [feasibility, setFeasibility] = useState<any>(null)
  const [checking, setChecking] = useState(false)
  const [paying, setPaying] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutUrl, setCheckoutUrl] = useState('')
  const [checkoutNotice, setCheckoutNotice] = useState('')
  const [feasibilityLevel, setFeasibilityLevel] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [directProduct, setDirectProduct] = useState<'database' | 'bundle'>('database')
  const [guestCode, setGuestCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [authBusy, setAuthBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [showFeasibility, setShowFeasibility] = useState(false)
  const [alerts, setAlerts] = useState<RecordItem[]>([])
  const [feasibilityField, setFeasibilityField] = useState('')
  const partnerCode = useMemo(() => new URLSearchParams(window.location.search).get('partner') || new URLSearchParams(window.location.search).get('ref') || '', [])
  const paymentReturn = useMemo(() => new URLSearchParams(window.location.search).get('payment') || '', [])
  const returnProduct = useMemo(() => new URLSearchParams(window.location.search).get('product') || 'database', [])
  const returnOrder = useMemo(() => new URLSearchParams(window.location.search).get('order') || '', [])
  const returnToken = useMemo(() => new URLSearchParams(window.location.search).get('token') || '', [])
  const [orderStatus, setOrderStatus] = useState<any>(null)
  const [resending, setResending] = useState(false)
  const [resendNote, setResendNote] = useState('')
  const [correctionIssue, setCorrectionIssue] = useState('')
  const [correctionOpen, setCorrectionOpen] = useState(false)
  const entitled = Boolean(me?.entitlement)
  const productId = me?.entitlement?.productId || (entitled ? 'bundle' : null)
  const upgradeAvailable = Boolean(me?.entitlement?.upgradeAvailable)

  const loadRecords = async (nextFilters = filters, nextSavedOnly = savedOnly, isEntitled = entitled) => {
    setLoading(true)
    try {
      const params = new URLSearchParams(Object.entries(nextFilters).filter(([, v]) => v))
      const path = isEntitled
        ? (nextSavedOnly ? '/api/scholarships/saved' : `/api/scholarships/search?${params}`)
        : `/api/scholarships/demo?${params}`
      const response = await fetch(api(path), { credentials: 'include' })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Scholarships could not load.')
      setRecords(data.records || []); setTotal(data.total ?? data.records?.length ?? 0)
      if (data.facets) setFacets(data.facets)
      setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Scholarships could not load.') }
    finally { setLoading(false) }
  }

  useEffect(() => {
    ;(async () => {
      let offerData: any = {}
      let meData: any = {}
      try {
        const [offerResponse, meResponse] = await Promise.all([
          fetch(api('/api/scholarships/offer')),
          fetch(api('/api/scholarships/me'), { credentials: 'include' }),
        ])
        offerData = await offerResponse.json().catch(() => ({}))
        meData = await meResponse.json().catch(() => ({}))
        const liveDb = offerData?.database?.display || offerData?.pricing?.database?.display
        const liveBundle = offerData?.bundle?.display || offerData?.pricing?.bundle?.display
        setOfferState(offerResponse.ok && liveDb && liveBundle ? 'verified' : 'unavailable')
      } catch { setOfferState('unavailable') }
      setOffer(offerData); setMe(meData); setFacets(offerData.facets || {})
      if (meData.entitlement && (meData.entitlement.productId || 'bundle') !== 'database') await loadRecords(filters, false, true)
      else setLoading(false)
      if (meData.entitlement) {
        const alertsResponse = await fetch(api('/api/scholarships/alerts'), { credentials: 'include' })
        const alertsData = await alertsResponse.json().catch(() => ({}))
        if (alertsData.ok) setAlerts(alertsData.alerts || [])
      }
    })()
    // Initial load only; filter changes use the form submit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    const onPointer = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('.scholarships-bar')) setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onPointer) }
  }, [menuOpen])
  const openRequest = (scopeId: string) => {
    setRequestScopeId(scopeId); setShowRequest(true)
    window.setTimeout(() => document.getElementById('request-execution')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }
  const submitRequest = async (event: FormEvent) => {
    event.preventDefault(); if (requestState === 'busy') return
    setRequestState('busy'); setRequestMessage('')
    try {
      const response = await fetch(api('/api/executions/waitlist'), { method: 'POST', headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' }, body: JSON.stringify({ slug: 'scholarship-operator', scopeId: requestScopeId, name: requestName, email: requestEmail, attributionRef: partnerCode || undefined }) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Request could not be saved.')
      setRequestState('done'); setRequestMessage('Saved. All four agent places are busy, so no payment was taken while full.')
    } catch (e) { setRequestState('error'); setRequestMessage(e instanceof Error ? e.message : 'Request could not be saved.') }
  }
  const choosePreparation = () => {
    if (offer?.bundle?.waitlist) { openRequest('scholarship-full-access-applications'); return }
    if (offerState !== 'verified') return
    setDirectProduct('bundle')
    window.setTimeout(() => document.getElementById('database-checkout')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }
  useEffect(() => {
    if (paymentReturn !== 'success' && paymentReturn !== 'cancelled') return
    // Confirmation first: never land mid-page on the product image.
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    const focusTimer = window.setTimeout(() => {
      document.getElementById('checkout-confirmation')?.scrollIntoView({ block: 'start' })
      document.getElementById('checkout-confirmation-heading')?.focus({ preventScroll: true })
    }, 60)
    return () => window.clearTimeout(focusTimer)
  }, [paymentReturn])
  const resendCsv = async (auto = false) => {
    if (!returnOrder || resending) return
    setResending(true); if (!auto) setResendNote('')
    try {
      const response = await fetch(api('/api/scholarships/resend-csv'), {
        method: 'POST', credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
        body: JSON.stringify({ order: returnOrder, token: returnToken || undefined }),
      })
      const data = await response.json().catch(() => ({}))
      if (data.outcome === 'already_sent' || data.duplicate) {
        setOrderStatus((current: any) => current ? { ...current, csvEmailSent: true, csvEmailStatus: 'sent' } : current)
        if (!auto) setResendNote(data.message || 'CSV email was already sent for this order. No new email was sent; check spam or use the download button.')
      } else if (data.sent) {
        setOrderStatus((current: any) => current ? { ...current, csvEmailSent: true, csvEmailStatus: 'sent' } : current)
        setResendNote(data.message || 'CSV email sent. Check your inbox and spam folder.')
      } else if (!auto) {
        setResendNote(data.message || data.error || 'CSV email could not be sent yet. Use the download button below, or tap resend again shortly.')
      }
    } catch { if (!auto) setResendNote('CSV email could not be sent yet. Use the download button below, or tap resend again shortly.') }
    finally { setResending(false) }
  }
  useEffect(() => {
    if (paymentReturn !== 'success' || !returnOrder) return
    let cancelled = false
    let tries = 0
    let autoResent = false
    const poll = async () => {
      tries += 1
      try {
        const response = await fetch(api(`/api/scholarships/order-status?order=${encodeURIComponent(returnOrder)}${returnToken ? `&token=${encodeURIComponent(returnToken)}` : ''}`), { credentials: 'include' })
        const data = await response.json().catch(() => ({}))
        if (!cancelled && data.ok) {
          setOrderStatus(data)
          const emailPending = data.status === 'confirmed' && data.product === 'database' && !data.csvEmailSent
          if (emailPending && !autoResent && tries >= 2) { autoResent = true; void resendCsv(true) }
          if (!cancelled && (data.status === 'pending' || emailPending) && tries < 30) window.setTimeout(poll, tries < 5 ? 4000 : tries < 12 ? 10000 : 20000)
        } else if (!cancelled && tries < 30) window.setTimeout(poll, tries < 5 ? 4000 : tries < 12 ? 10000 : 20000)
      } catch { if (!cancelled && tries < 30) window.setTimeout(poll, tries < 5 ? 4000 : tries < 12 ? 10000 : 20000) }
    }
    void poll()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentReturn, returnOrder])
  const search = (event: FormEvent) => { event.preventDefault(); void loadRecords(filters, savedOnly, entitled) }
  const toggleSaved = async (record: RecordItem) => {
    if (!entitled) return
    const next = !record.saved
    setRecords((current) => current.map((item) => item.id === record.id ? { ...item, saved: next } : item))
    if (selected?.id === record.id) setSelected({ ...record, saved: next })
    const response = await fetch(api('/api/scholarships/saved'), {
      method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
      body: JSON.stringify({ scholarshipId: record.id, saved: next }),
    })
    if (!response.ok) { setError('Saved route could not be updated.'); void loadRecords() }
  }
  const checkFeasibility = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setChecking(true); setError('')
    const form = new FormData(event.currentTarget)
    const countries = String(form.get('countries') || '').split(',').map((v) => v.trim()).filter(Boolean)
    try {
      const response = await fetch(api('/api/scholarships/feasibility'), {
        method: 'POST', credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
        body: JSON.stringify({
          name: form.get('name'), email: form.get('email'), level: form.get('level'), field: form.get('field'),
          countries, citizenship: form.get('citizenship'), englishTest: form.get('englishTest'),
          documentsReady: form.get('documentsReady') === 'on', constraints: form.get('constraints'),
          currentQualification: form.get('currentQualification'), grade: form.get('grade'),
          budget: form.get('budget'), deadlineWindow: form.get('deadlineWindow'),
          documentsMissing: form.get('documentsMissing'), ownWordsReady: form.get('ownWordsReady') === 'on',
          intakeContinuity: true, partnerCode,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Feasibility screen failed.')
      writeExpiring(sessionStorage, 'drp_scholarship_intake', Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])), PII_SESSION_TTL_MS)
      setFeasibility(data); setGuestEmail(String(form.get('email') || '').trim().toLowerCase())
    } catch (e) { setError(e instanceof Error ? e.message : 'Feasibility screen failed.') }
    finally { setChecking(false) }
  }
  const checkout = async (product: 'database' | 'bundle' | 'upgrade' = 'bundle') => {
    if (offerState !== 'verified') { setCheckoutError('Live price is still being checked. Nothing was charged. Refresh in a moment.'); return }
    if (product === 'upgrade' && !feasibility?.feasibilityId) { setCheckoutError('Check your routes first, then upgrade checkout opens. Nothing was charged.'); return }
    const cleanEmail = guestEmail.trim().toLowerCase().replace(/[.,;]+$/, '')
    if (product === 'database') {
      setGuestEmail(cleanEmail)
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setCheckoutError('Enter a valid email for your CSV, for example name@example.com. Nothing was charged.')
        document.getElementById('database-email')?.focus()
        return
      }
    }
    setPaying(true); setError(''); setCheckoutError(''); setCheckoutUrl(''); setCheckoutNotice('')
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 20000)
    try {
      const response = await fetch(api('/api/scholarships/checkout'), {
        method: 'POST', credentials: 'include', signal: controller.signal,
        headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
        body: JSON.stringify({ product, feasibilityId: feasibility?.feasibilityId, partnerCode, name: requestName || undefined, email: cleanEmail || guestEmail || undefined }),
      })
      const data = await response.json().catch(() => ({}))
      if (data.code === 'login_required') throw new Error('Create your account with the email code below first. No payment was taken.')
      if (data.code === 'email_required') throw new Error('Enter the email where your CSV should be sent. No payment was taken.')
      if (data.code === 'capacity_full') { setCheckoutNotice('All four agent places are busy right now. No payment was taken while full.'); openRequest(product === 'database' ? 'scholarship-database-access' : 'scholarship-full-access-applications'); return }
      if (!response.ok || !data.ok) throw new Error('Checkout could not start. Nothing was charged. Please retry shortly.')
      if (data.checkout_url) { setCheckoutUrl(data.checkout_url); window.location.assign(data.checkout_url) }
      else if (data.code === 'check_email') setCheckoutNotice('Check that email inbox. If access or a checkout is already active for it, the secure link is sent there only. No new payment was taken.')
      else if (data.alreadyPaid) setCheckoutNotice(data.next || 'Access is already active for this email. No new payment was taken.')
      else throw new Error('Checkout link was not returned. Nothing was charged. Try again.')
    } catch (e) {
      const raw = e instanceof Error ? e.message : ''
      const message = e instanceof DOMException && e.name === 'AbortError'
        ? 'Checkout is taking too long. Nothing was charged. Please retry shortly.'
        : /valid email|email where|email code|Check your routes/i.test(raw) ? raw
        : 'Checkout could not start. Nothing was charged. Please retry shortly.'
      setCheckoutError(message); setError(message)
    } finally { window.clearTimeout(timeout); setPaying(false) }
  }
  const downloadCsv = async () => {
    setError('')
    const response = await fetch(api('/api/scholarships/download-link'), { credentials: 'include' })
    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data.ok) { setError(data.error || 'Download link could not be created.'); return }
    window.location.href = data.downloadUrl
  }
  const requestGuestCode = async () => {
    if (!guestEmail) return
    setAuthBusy(true); setError('')
    try {
      const response = await fetch(api('/api/executions/account/code/request'), {
        method: 'POST', credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
        body: JSON.stringify({ email: guestEmail }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Login code could not be sent. Wait a minute and try again.')
      if (data.emailConfigured === false) throw new Error('Email sending is not configured yet. Support must enable it before guest checkout.')
      setCodeSent(true)
    } catch (e) { setError(e instanceof Error ? e.message : 'Login code could not be sent.') }
    finally { setAuthBusy(false) }
  }
  const verifyGuestCode = async () => {
    if (!guestEmail || guestCode.trim().length !== 6) { setError('Enter the 6-digit code sent to your email.'); return }
    setAuthBusy(true); setError('')
    try {
      const response = await fetch(api('/api/executions/account/code/verify'), {
        method: 'POST', credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
        body: JSON.stringify({ email: guestEmail, code: guestCode.trim() }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Code invalid or expired. Request a new code.')
      setMe((current: any) => ({ ...(current || {}), account: data.account }))
      setGuestCode('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Code invalid or expired.') }
    finally { setAuthBusy(false) }
  }
  const reportCorrection = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!selected) return
    const issue = correctionIssue.trim()
    if (!issue) { setError('Describe what is wrong in this record before sending the correction.'); return }
    const response = await fetch(api('/api/scholarships/corrections'), {
      method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
      body: JSON.stringify({ scholarshipId: selected.id, issue }),
    })
    setError(response.ok ? 'Correction recorded. Support will recheck this record.' : 'Correction could not be recorded.'); if (response.ok) { setCorrectionIssue(''); setCorrectionOpen(false) }
  }

  const terms = offer?.terms || {}
  const offerVerified = offerState === 'verified'
  const dbPrice = offerVerified ? (offer?.database?.display || offer?.pricing?.database?.display || '') : ''
  const bundlePrice = offerVerified ? (offer?.bundle?.display || offer?.pricing?.bundle?.display || '') : ''
  const upgradePrice = offerVerified ? (offer?.database?.upgradeDisplay || offer?.pricing?.upgrade?.display || '') : ''
  const priceChecking = offerState === 'checking' ? 'Checking live price' : 'Live price unavailable'
  const dbPriceLabel = dbPrice || priceChecking
  const bundlePriceLabel = bundlePrice || priceChecking
  const upgradePriceLabel = upgradePrice || priceChecking
  const dbCharge = offer?.database?.chargeDisplay || dbPrice
  const bundleCharge = offer?.bundle?.chargeDisplay || bundlePrice
  const upgradeCharge = offer?.database?.upgradeChargeDisplay || upgradePrice
  const indicativeNote = offerVerified && offer?.indicative ? `Shown in ${offer.displayCurrency} indicative. Checkout charges ${dbCharge} / ${bundleCharge} USD.` : ''
  const remaining = offer?.capacity?.remaining
  const bundleHeld = Boolean(offer?.bundle?.waitlist)
  const databaseHeld = offer?.database?.purchasable === false
  const upgradeHeld = Boolean(offer?.bundle?.waitlist || offer?.upgrade?.waitlist)
  /* Claim restate (audit P0): exact metrics from the offer API when it
     sends dataMetrics, honest dated fallback when it does not. The
     fallback is the 30 Dec 2026 audit count of the shipped snapshot,
     labelled as such, never presented as a live recount. */
  const metrics = offer?.dataMetrics || offer?.metrics || offer?.bundle?.dataMetrics || null
  const buyerCount = Number(metrics?.totalRoutes || SCHOLARSHIP_COUNTS.shippedRoutes)
  const verifiedCount = Number(metrics?.shippedVerifiedCount || metrics?.verifiedCount || SCHOLARSHIP_COUNTS.verifiedShipped)
  // Strict core: one display source, the live offer API value.
  // No hardcoded fallback figure that can disagree with it.
  const strictCoreRaw = Number(metrics?.strictCoreCount)
  const strictCoreCount = Number.isFinite(strictCoreRaw) && strictCoreRaw > 0 ? strictCoreRaw : null
  const shippedCount = Number(metrics?.shippedRecords || SCHOLARSHIP_COUNTS.shippedRoutes)
  const claimRows: [string, string][] = metrics ? [
    ['Non-closed routes', `${buyerCount.toLocaleString()} from ${inventoryTotalLabel} inventory, ${closedExcludedLabel} closed-flagged excluded`],
    ['Verified', `${verifiedCount.toLocaleString()} verified`],
    ['Deadline dates', `${Number(metrics.deadline?.futureExact || 0).toLocaleString()} future exact · ${Number(metrics.deadline?.noExactDate || 0).toLocaleString()} with no exact date`],
    ['Nigerian eligibility', `${Number(metrics.nigerianCounts?.explicit_nigerian || 0).toLocaleString()} explicit Nigerian · ${Number(metrics.nigerianCounts?.open_international || 0).toLocaleString()} open international · ${Number(metrics.nigerianCounts?.unknown_check_official || 0).toLocaleString()} check official page`],
    ['Sign-in dependency', `${Number(metrics.dependency?.accountOrPortal || 0).toLocaleString()} account-or-portal dependent · ${Number(metrics.dependency?.noAccountStated || 0).toLocaleString()} stating no account`],
    ['Classified and ready', `${Number(metrics.qualifyingClassifiedReady || 0).toLocaleString()} classified routes passing the ready screen before your deciding facts`],
  ] : [
    /* No live metrics in this response: dated snapshot counts only,
       from scholarship-counts.ts. Breakdown rows are dropped rather
       than restating hardcoded figures that can go stale. */
    ['Non-closed routes', `${shippedRoutesLabel} from ${inventoryTotalLabel} inventory, ${closedExcludedLabel} closed-flagged excluded. Snapshot ${SCHOLARSHIP_COUNTS.snapshotLabel}. Live recount not in this response.`],
    ['Verified', `${verifiedShippedLabel} verified in the ${SCHOLARSHIP_COUNTS.snapshotLabel} snapshot`],
  ]
  return (
    <div className="scholarships-shell executions-shell">
      <GrainientBackground className="scholarships-grainient page-grainient" variant="light" />
      <header className={`nav executions-nav scholarships-bar ${menuOpen ? 'nav-open' : ''}`}>
        <a className="brand" href="/" aria-label="Dropimus home"><Mark tone="light" /><span className="brand-word">Dropimus</span></a>
        <nav className="masthead-inline" aria-label="Primary">
          <a href="/executions/">Executions</a>
          <a href="/#how">How it works</a>
          <a href="https://app.dropimus.com/">Dashboard</a>
        </nav>
        <div className="masthead-actions">
          <button type="button" className="nav-menu-btn" aria-expanded={menuOpen} aria-controls="scholarships-menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen((v) => !v)}><span className="menu-word">{menuOpen ? 'CLOSE' : 'MENU'}</span><span className="menu-divider" aria-hidden="true" /><span className="menu-lines" aria-hidden="true"><i /><i /></span></button>
        </div>
        <nav className="nav-links" id="scholarships-menu" aria-label="Main navigation" aria-hidden={!menuOpen} onClick={() => setMenuOpen(false)}>
          <a href="/" tabIndex={menuOpen ? 0 : -1}><small>01</small>Home</a>
          <a href="/executions/" tabIndex={menuOpen ? 0 : -1}><small>02</small>Executions</a>
          <a href="/#how" tabIndex={menuOpen ? 0 : -1}><small>03</small>How it works</a>
          <a href="https://app.dropimus.com/" tabIndex={menuOpen ? 0 : -1}><small>04</small>Dashboard</a>
          <a href="/contact" tabIndex={menuOpen ? 0 : -1}><small>05</small>Contact</a>
          <a href="/privacy" tabIndex={menuOpen ? 0 : -1}><small>06</small>Privacy</a>
          <a href="/terms" tabIndex={menuOpen ? 0 : -1}><small>07</small>Terms</a>
          <a href="/refunds" tabIndex={menuOpen ? 0 : -1}><small>08</small>Refunds</a>
          <a href="/data-methodology" tabIndex={menuOpen ? 0 : -1}><small>09</small>Data methodology</a>
        </nav>
      </header>
      <main>
        {(paymentReturn === 'success' || paymentReturn === 'cancelled') && (
          <section className="scholarships-panel sch-success" id="checkout-confirmation" aria-label="Checkout confirmation">
            {paymentReturn === 'cancelled' ? (
              <><p className="scholarships-kicker">Checkout cancelled</p>
              <h2 id="checkout-confirmation-heading" tabIndex={-1}>Nothing was charged.</h2>
              <p>Your order was not completed. Choose the Database CSV below, or request preparation and an agent will do the work.</p></>
            ) : !orderStatus || orderStatus.status === 'pending' ? (
              <><p className="scholarships-kicker">Confirming payment</p>
              <h2 id="checkout-confirmation-heading" tabIndex={-1}>Waiting for payment confirmation...</h2>
              <p>Do not pay again. This page checks automatically. Order reference: <strong>{returnOrder || 'shown after confirmation'}</strong></p></>
            ) : orderStatus.status === 'confirmed' && orderStatus.ownershipVerified === false ? (
              <><p className="scholarships-kicker">Payment confirmed</p>
              <h2 id="checkout-confirmation-heading" tabIndex={-1}>Open the delivery link in your email.</h2>
              <p>Payment is confirmed for order <strong>{returnOrder}</strong>. For your security this browser link no longer proves ownership, because the checkout was resumed from your inbox. Open the delivery link in that email, or sign in with the buyer email, to see delivery detail and download. Do not pay again.</p></>
            ) : orderStatus.status === 'failed' ? (
              <><p className="scholarships-kicker">Payment not confirmed</p>
              <h2 id="checkout-confirmation-heading" tabIndex={-1}>Payment failed or expired.</h2>
              <p>No access was activated for order <strong>{orderStatus.orderRef}</strong>. If money left your account, contact support with this reference before paying again.</p></>
            ) : (
              <><p className="scholarships-kicker">Payment confirmed</p>
              <h2 id="checkout-confirmation-heading" tabIndex={-1}>{orderStatus.product === 'database' ? 'Your scholarship CSV is on its way.' : 'Your preparation is confirmed.'}</h2>
              {orderStatus.product === 'database'
                ? <p>{orderStatus.csvEmailSent ? 'CSV sent' : 'CSV email has not arrived yet. We are resending it, or use the download button below'} to <strong>{orderStatus.maskedEmail}</strong>. Check your inbox and spam folder. The email carries your signed CSV download link.</p>
                : <p>Confirmation for <strong>{orderStatus.maskedEmail}</strong>. Your top 10 preparation workflows are in your Dropimus dashboard. Check your inbox and spam folder for account email.</p>}
              <p>Order reference: <strong>{orderStatus.orderRef}</strong> · {orderStatus.recordCount?.toLocaleString()} routes</p>
              {orderStatus.product === 'database' && !orderStatus.csvEmailSent && (
                <p><button type="button" className="sch-cta" disabled={resending} onClick={() => void resendCsv()}>{resending ? 'Resending CSV email...' : 'Resend CSV email'}</button></p>
              )}
              {resendNote && <p role="status">{resendNote}</p>}
              <div className="sch-success-actions">
                {orderStatus.downloadUrl && <a className="sch-primary" href={orderStatus.downloadUrl}>Download CSV now</a>}
                {orderStatus.product === 'database' && upgradeAvailable && !bundleHeld
                  ? <button type="button" className="sch-cta" onClick={choosePreparation}>Upgrade to preparation</button>
                  : <a className="sch-cta" href="https://app.dropimus.com/#/dashboard/overview">Open dashboard</a>}
              </div></>
            )}
          </section>
        )}

        <section className="sch-product-head" aria-label="Scholarship database products">
          <p className="scholarships-kicker">Scholarship Pursuit · Database + preparation</p>
          <h1>Scholarship database</h1>
          <p className="sch-product-lede">Pay once. Your labelled CSV is emailed after payment. Add preparation and an agent does the work, then uploads proof.</p>
          <div className="sch-spec-pills" aria-label="Database specifications">
            <span>{buyerCount.toLocaleString()} routes</span>
            <span>{verifiedCount.toLocaleString()} verified</span>
            {strictCoreCount !== null && <span>{strictCoreCount.toLocaleString()} strict core</span>}
            {offerVerified && offer?.christmasWindow && <span>{offer.christmasWindow.open === false ? 'Christmas window closed. New checkout waits for the next approved price; paid access is unaffected.' : 'Christmas price until 5 Jan 2027. After that, new checkout closes until the next approved price is published; no payment is taken at the old price.'}</span>}
          </div>
          {indicativeNote && <p className="sch-product-note">{indicativeNote}</p>}
          {entitled && <p className="scholarships-access">Access active until {new Date(me.entitlement.expiresAt).toLocaleDateString('en-NG', { dateStyle: 'long' })}.</p>}
          <figure className="sch-umbrella-image">
            <img src="/img/scholarship-checklist.svg" alt="Scholarship Pursuit database and preparation workflows" />
            <figcaption><span>Scholarship Pursuit</span><span>{buyerCount.toLocaleString()} routes</span><span>CSV or preparation</span></figcaption>
          </figure>
          <details className="scholarships-claim">
            <summary>What the {buyerCount.toLocaleString()} count means, exactly</summary>
            <p>{metrics ? `Counts restated from the offer API${metrics.asOf ? ` as of ${new Date(metrics.asOf).toLocaleDateString('en-NG', { dateStyle: 'long' })}` : ''}.` : 'Dated audit fallback, this response carried no live metrics.'} We do not call every record live, strict-classified or verified today. Alerts only fire for saved routes with an exact date.</p>
            <dl>{claimRows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </details>
        </section>

        <section className="sch-choices" id="choose" aria-label="Choose scholarship access">
          <article className="sch-choice">
            <p className="scholarships-kicker">Database CSV</p>
            <h2 aria-busy={!offerVerified}><span className={offerVerified ? undefined : 'sch-price-checking'}>{dbPriceLabel}</span></h2>
            <ul><li>{buyerCount.toLocaleString()} non-closed routes, watermarked CSV emailed after payment</li><li>Email only. No account code before checkout</li><li>Signed download link for 90 days</li><li>Broader, partial, conditional labelled</li><li>No dashboard search or applications prepared</li></ul>
            {entitled
              ? <p className="sch-choice-state">{upgradeAvailable ? 'Active. Download your CSV, or upgrade below.' : 'Included in your access.'}</p>
              : !offerVerified ? <button type="button" className="sch-primary" disabled aria-busy={offerState === 'checking'}>{priceChecking}</button>
              : databaseHeld ? <button type="button" className="sch-primary" onClick={() => openRequest('scholarship-database-access')}>Request execution</button> : <a className="sch-primary" href="#database-checkout" onClick={() => setDirectProduct('database')}>Pay for database</a>}
          </article>
          <article className="sch-choice sch-choice-featured">
            <p className="scholarships-kicker">Database + Preparation</p>
            <h2 aria-busy={!offerVerified}><span className={offerVerified ? undefined : 'sch-price-checking'}>{bundlePriceLabel}</span></h2>
            <ul><li>Same personal watermarked CSV as Database only, plus dashboard search</li><li>Minimums first: 10 researched, 10 screened, 10 prepared. Permitted submissions shown with receipts</li><li>Direct payment first, brief in dashboard. Refund or reduced scope if fewer than 10 qualify after complete brief</li><li>Checklist, receipts, replacement. Refund terms in disclosure</li></ul>
            {productId === 'bundle' || productId === 'upgrade'
              ? <p className="sch-choice-state">Active.</p>
              : <button type="button" className="sch-cta" disabled={!offerVerified && !bundleHeld} aria-busy={offerState === 'checking'} onClick={choosePreparation}>{bundleHeld ? 'Request execution' : !offerVerified ? priceChecking : upgradeAvailable ? `Upgrade for ${upgradePriceLabel}` : `Pay ${bundlePriceLabel}`}</button>}
            {bundleHeld && <p className="sch-choice-note">All four agent places are busy right now. No payment is taken while full.</p>}
            {!bundleHeld && typeof remaining === 'number' && <p className="sch-choice-note">{remaining} preparation {remaining === 1 ? 'place' : 'places'} open now, from a 10-place cohort that shares one execution pool with every category (max 4 active at once)</p>}
          </article>
        </section>

        {showRequest && (
          <section className="scholarships-panel scholarships-feasibility" id="request-execution" aria-label="Request execution">
            <div><h2>Request execution</h2><p>All four agent places are busy right now, so checkout is closed for this scope. No payment is taken while full.</p></div>
            <form onSubmit={submitRequest}>
              <input value={requestName} onChange={(e) => setRequestName(e.target.value)} placeholder="Your name" autoComplete="name" required minLength={2} aria-label="Your name" />
              <input value={requestEmail} onChange={(e) => setRequestEmail(e.target.value)} placeholder="Email" type="email" autoComplete="email" required aria-label="Email" />
              <button type="submit" className="sch-primary" disabled={requestState === 'busy' || requestState === 'done'}>{requestState === 'busy' ? 'Saving...' : requestState === 'done' ? 'Saved' : 'Request execution'}</button>
              {requestMessage && <p className={requestState === 'error' ? 'scholarships-error' : 'sch-checkout-status'} role={requestState === 'error' ? 'alert' : 'status'}>{requestMessage}</p>}
            </form>
          </section>
        )}

        {!entitled && (
          <section className="scholarships-panel scholarships-feasibility" id="database-checkout">
            <div><h2>{directProduct === 'bundle' ? 'Database + Preparation' : 'Get database'}</h2><p>{directProduct === 'bundle' ? bundlePriceLabel : dbPriceLabel}. Enter your name and email, pay, and dashboard access is emailed after payment. If download access cannot be activated, contact contact@dropimus.com and we will sort it out for you.</p>
            {paymentReturn === 'database-return' && <p className="scholarships-access">Payment received check: if Bachs confirmed it, one email with your CSV is on its way. Check spam if needed.</p>}
            </div>
            <form noValidate onSubmit={(event) => { event.preventDefault(); void checkout(directProduct) }}>
              {directProduct === 'bundle' && <input value={requestName} onChange={(e) => setRequestName(e.target.value)} placeholder="Your name" autoComplete="name" required minLength={2} aria-label="Your name" />}
              <input id="database-email" value={guestEmail} onChange={(e) => { setGuestEmail(e.target.value); setCheckoutError('') }} placeholder="Email for your CSV" type="email" inputMode="email" autoComplete="email" aria-label="Email for your CSV" aria-invalid={Boolean(checkoutError)} />
              <button type="submit" className="sch-primary" disabled={paying || (directProduct === 'database' && databaseHeld) || !offerVerified} aria-busy={paying || offerState === 'checking'}>{paying ? 'Paying...' : !offerVerified ? priceChecking : directProduct === 'database' && databaseHeld ? 'Checkout closed right now' : `Pay · ${directProduct === 'bundle' ? bundleCharge : dbCharge}`}</button>
              {databaseHeld && offerVerified && <p className="sch-checkout-status" role="status">Database checkout is closed right now. No payment is taken and no clock starts. <button type="button" className="sch-chip" onClick={() => openRequest('scholarship-database-access')}>Request execution</button></p>}
              {paying && <p className="sch-checkout-status" role="status">Creating your Bachs checkout. Do not tap again.</p>}
              {checkoutError && <p className="scholarships-error sch-checkout-error" role="alert">{checkoutError}</p>}
              {checkoutNotice && <p className="sch-checkout-status" role="status">{checkoutNotice}</p>}
              {checkoutUrl && <p className="sch-checkout-status" role="status">Checkout created. If it does not open, <a href={checkoutUrl}>open secure checkout</a>.</p>}
            </form>
          </section>
        )}
        {entitled && (
          <section className="scholarships-panel" aria-label="CSV download">
            <div><h2>Your scholarship CSV</h2><p>{buyerCount.toLocaleString()} labelled routes. Signed link, personal watermark.</p></div>
            <button type="button" className="sch-primary" onClick={() => void downloadCsv()}>Download CSV</button>
          </section>
        )}
        {entitled && productId !== 'database' && (
        <section className="scholarships-panel" aria-label="Scholarship search">
          <div className="scholarships-panel-head">
            <div><h2>Scholarship database lead product</h2><p>{total.toLocaleString()} matching records{records.some((r) => r.masked) ? '. Masked sample rows only; filter counts are the filtered strict-core buyer set.' : ''}</p></div>
            <button type="button" className={savedOnly ? 'sch-chip active' : 'sch-chip'} onClick={() => { const next = !savedOnly; setSavedOnly(next); void loadRecords(filters, next, true) }}><FileText /> Saved</button>
          </div>
          <details className="scholarships-filter-details"><summary>Search and filters</summary><form className="scholarships-filters" onSubmit={search}>
            <label className="sch-search"><Target /><input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="Search programme, university, country" /></label>
            {(['level', 'field', 'country', 'state', 'dependency', 'funding', 'tier', 'verification', 'nigerian', 'strict'] as const).map((key) => (
              <CustomSelect key={key} label={label(key === 'state' ? 'application state' : key === 'tier' ? 'funding tier' : key === 'strict' ? 'strict core' : key)} value={filters[key]}
                onChange={(value) => setFilters({ ...filters, [key]: value })}
                options={[{ value: '', label: key === 'strict' ? 'All routes' : `All ${label(key === 'state' ? 'application states' : key === 'tier' ? 'funding tiers' : key)}` },
                  ...(facets[key === 'level' ? 'levels' : key === 'field' ? 'fields' : key === 'country' ? 'countries' : key === 'state' ? 'states' : key === 'dependency' ? 'dependencies' : key === 'tier' ? 'tiers' : key === 'verification' ? 'verifications' : key === 'nigerian' ? 'nigerian' : key === 'strict' ? 'strictCore' : 'funding'] || []).slice(0, 80)
                    .map((facet) => ({ value: facet.value, label: key === 'strict' ? `Strict clean core (${facet.count})` : `${label(facet.value)} (${facet.count})` }))]} />
            ))}
            <button className="sch-primary" type="submit">Search</button>
          </form></details>
          {error && <p className="scholarships-error" role="status">{error}</p>}
          {loading ? <div className="scholarships-skeleton" aria-label="Loading scholarships">{[1,2,3,4].map((n) => <span key={n} />)}</div> : (
            <div className="scholarships-grid">
              {records.map((record) => (
                <article className="scholarship-card" key={record.id}>
                  <div className="scholarship-card-top"><span>{record.country || 'Country to confirm'}</span><span>{record.strictCore ? 'Strict core' : record.fundingTierLabel || label(record.fundingTier || '')}</span></div>
                  <p className="scholarship-labels">{record.verificationLabel || label(record.verification || '')} · {record.deadlineLabel || record.stateLabel}</p>
                  <h3>{record.title}</h3><p className="scholarship-institution">{record.institution}</p>
                  <p>{record.deadlineRaw || 'Deadline to confirm on official page'}</p>
                  <div className="scholarship-tags">{[record.strictCore ? 'Strict core' : record.fundingTierLabel || record.fundingTier, record.verificationLabel || record.verification, record.eligibilityGate, ...record.levels, ...record.fields].filter(Boolean).slice(0, 5).map((tag) => <span key={String(tag)}>{label(String(tag))}</span>)}</div>
                  <div className="scholarship-card-actions">
                    <button type="button" onClick={() => setSelected(record)}>{(record as any).masked ? 'View masked record' : 'View record'}</button>
                    {entitled && <button type="button" aria-label={record.saved ? 'Remove saved route' : 'Save route'} onClick={() => void toggleSaved(record)}><FileText /></button>}
                  </div>
                </article>
              ))}
              {!records.length && <p>No records match those filters. Widen level, field or country.</p>}
            </div>
          )}
        </section>

        )}
        {entitled && productId !== 'database' && alerts.length > 0 && (
          <section className="scholarships-panel scholarships-alerts" aria-label="Deadline alerts">
            <h2>Deadline alerts</h2>
            <p>Saved routes with an exact deadline in the next 30 days.</p>
            {alerts.map((record) => <p key={record.id}><strong>{record.title}</strong> · {record.institution} · {record.deadlineDate} · {record.daysLeft} day{record.daysLeft === 1 ? '' : 's'} left</p>)}
          </section>
        )}

        {showFeasibility && (!entitled || upgradeAvailable) && (
          <section className="scholarships-panel scholarships-feasibility" id="feasibility">
            <div><h2>{upgradeAvailable ? 'Upgrade to preparation' : 'Check my routes'}</h2><p>{upgradeAvailable ? `Pay ${upgradePriceLabel} more only if 10 routes qualify.` : 'Preparation checkout opens only if 10 routes qualify.'}</p></div>
            <form onSubmit={checkFeasibility}>
              <input name="name" required placeholder="Full name" autoComplete="name" />
              <input name="email" required type="email" placeholder="Email" autoComplete="email" />
              <CustomSelect label="Level" name="level" required value={feasibilityLevel} onChange={setFeasibilityLevel} placeholder="Choose level" options={(facets.levels || []).map((f) => ({ value: f.value, label: label(f.value) }))} />
              <CustomSelect label="Field, optional" name="field" value={feasibilityField} onChange={setFeasibilityField} placeholder="Any field" options={[{ value: '', label: 'Any field' }, ...(facets.fields || []).map((f) => ({ value: f.value, label: label(f.value) }))]} />
              <input name="countries" required placeholder="Destination countries, comma separated, or open worldwide" />
              <input name="citizenship" required placeholder="Citizenship, deciding fact" autoComplete="country-name" />
              <input name="englishTest" required placeholder="English test or medium of instruction, deciding fact" />
              <input name="currentQualification" required placeholder="Current qualification, for example BSc Computer Science 2024" />
              <input name="grade" required placeholder="Grade, GPA or degree class" />
              <input name="budget" required placeholder="Fees budget, or full funding only" />
              <input name="deadlineWindow" placeholder="Deadline window, for example next 6 months" />
              <input name="documentsMissing" placeholder="Documents missing, or none" />
              <textarea name="constraints" required placeholder="Hard constraints, or write none. Example: fully funded only, no portal, cannot pay application fees" />
              <label className="sch-check"><input name="documentsReady" type="checkbox" /> Core documents are ready, deciding fact</label>
              <label className="sch-check"><input name="ownWordsReady" type="checkbox" /> I can supply own-words answers when a route requires them</label>
              <button className="sch-primary" disabled={checking}>{checking ? 'Checking routes...' : 'Check my routes'}</button>
            </form>
            {feasibility && (
              <div className="scholarships-result">
                <h3>{feasibility.feasible ? `${feasibility.applicationReadyCount} qualifying routes after hard gates` : 'Not enough qualifying routes yet'}</h3>
                <p>{feasibility.feasible ? '10 preparation workflows. Permitted submissions shown with receipts. Matches unlock after payment.' : feasibility.widening?.join(' ')}</p>
                {feasibility.missingDecidingFacts?.length > 0 && <p>Missing deciding facts: {feasibility.missingDecidingFacts.join(', ')}.</p>}{!feasibility.feasible && feasibility.rejectionOptions?.length > 0 && <ul>{feasibility.rejectionOptions.map((option: string) => <li key={option}>{option}</li>)}</ul>}
                {feasibility.topMatches?.slice(0, 3).map((record: any) => <p key={record.id}><strong>{record.title}</strong> · {record.institution}{record.fitScore !== undefined ? ` · fit ${record.fitScore}` : ''}</p>)}
                {feasibility.feasible && !me?.account && (
                  <div className="scholarships-guest">
                    <p><strong>Create account.</strong> Code sent to {guestEmail || 'your email'}.</p>
                    {!codeSent
                      ? <button type="button" className="sch-primary" disabled={authBusy || !guestEmail} onClick={() => void requestGuestCode()}>{authBusy ? 'Sending code...' : 'Email me a code'}</button>
                      : <div className="scholarships-guest-row">
                          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={guestCode} onChange={(e) => setGuestCode(e.target.value.replace(/\D/g, ''))} placeholder="6-digit code" aria-label="Email login code" />
                          <button type="button" className="sch-primary" disabled={authBusy} onClick={() => void verifyGuestCode()}>{authBusy ? 'Checking...' : 'Create account'}</button>
                          <button type="button" className="sch-chip" disabled={authBusy} onClick={() => void requestGuestCode()}>Resend</button>
                        </div>}
                  </div>
                )}
                {feasibility.feasible && me?.account && <button className="sch-primary" disabled={paying || !offerVerified} aria-busy={paying || offerState === 'checking'} onClick={() => void checkout(upgradeAvailable ? 'upgrade' : 'bundle')}>{paying ? 'Opening checkout...' : !offerVerified ? priceChecking : upgradeAvailable ? `Pay ${upgradeCharge} upgrade` : `Pay ${bundleCharge}`}</button>}
                {checkoutNotice && <p className="sch-checkout-status" role="status">{checkoutNotice}</p>}
              </div>
            )}
          </section>
        )}

        <details className="scholarships-terms terms-disclosure">
          <summary>Terms, clock and refunds</summary>
          <div>
            <p><strong>Database only, {dbPriceLabel}:</strong> email only, checkout, then watermarked CSV emailed once with a signed download link for 90 days. No dashboard search or preparation workflows. If download access cannot be activated, contact contact@dropimus.com and we will sort it out for you. No change-of-mind refund after download. Personal watermark on every row.</p>
            <p><strong>Full Access + Preparation, {bundlePriceLabel}:</strong> database plus minimum 10 researched, 10 screened, 10 preparation workflows. Permitted submissions shown with receipts. {`Database buyers can add preparation for ${upgradePriceLabel} when upgrade is available; the standalone sprint is closed; existing paid orders keep fulfilment and refund rights.`}</p>
            {[terms.access, terms.alerts, terms.applications, terms.scope, terms.exclusions, terms.refund, terms.noGuarantee, terms.licence].filter(Boolean).map((term: string) => <p key={term}>{term}</p>)}
            <p><a href="/refunds">Refund policy</a> · <a href="/csv-licence">CSV licence</a> · <a href="/data-methodology">Data methodology</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/contact">Contact</a></p>
          </div>
        </details>
        <footer className="sch-footer"><span>Dropimus</span><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/refunds">Refunds</a><a href="/csv-licence">CSV licence</a><a href="/data-methodology">Data methodology</a><a href="/contact">Contact</a><a href="mailto:contact@dropimus.com">contact@dropimus.com</a></footer>
      </main>
      {selected && (
        <div className="scholarship-detail-backdrop" role="presentation" onClick={() => setSelected(null)}>
          <article ref={detailRef} tabIndex={-1} className="scholarship-detail" role="dialog" aria-modal="true" aria-label={selected.title} onClick={(e) => e.stopPropagation()}>
            <button className="scholarship-close" type="button" onClick={() => setSelected(null)} aria-label="Close record">×</button>
            <p className="scholarships-kicker">{selected.country} · {selected.stateLabel}</p>
            <h2>{selected.title}</h2><p className="scholarship-institution">{selected.institution}</p>
            <dl>
              <div><dt>Deadline</dt><dd>{selected.deadlineRaw || 'Confirm on official page'}{selected.deadlineDate ? ` (${selected.deadlineDate})` : ''}</dd></div>
              <div><dt>Funding tier</dt><dd>{selected.strictCore ? 'Strict clean core' : selected.fundingTierLabel || label(selected.fundingTier || '')}</dd></div>
              <div><dt>Verification</dt><dd>{selected.verificationLabel || label(selected.verification || '')}</dd></div>
              <div><dt>Funding</dt><dd>{selected.funding || 'Confirm on official page'}</dd></div>
              <div><dt>Coverage</dt><dd>{selected.coverage.map(label).join(', ') || 'Confirm on official page'}</dd></div>
              <div><dt>Eligibility</dt><dd>{selected.eligibility || 'Confirm on official page'}</dd></div>
              <div><dt>Funding tier</dt><dd>{selected.fundingTierLabel || label(selected.fundingTier || 'unclassified')}{selected.strictCore ? ' · Strict core' : ''}</dd></div>
              <div><dt>Verification</dt><dd>{selected.verificationLabel || label(selected.verification || 'unverified')}</dd></div>
              <div><dt>Nigerian eligibility</dt><dd>{label(selected.eligibilityGate || 'unknown check official')}</dd></div>
              <div><dt>Dependency</dt><dd>{selected.dependencyLabel}</dd></div>
              <div><dt>Last checked</dt><dd>{selected.lastChecked ? `${selected.lastChecked} · ${label(selected.verificationStrength || 'checked')}` : 'Revealed and rechecked after payment'}</dd></div>
            </dl>
            {!!selected.qualityFlags?.length && <p className="scholarship-flags">Review flags: {selected.qualityFlags.map(label).join(', ')}</p>}
            {selected.watermark && <p className="scholarship-watermark">{selected.watermark}</p>}
            <div className="scholarship-detail-actions">
              {selected.officialUrl ? <a className="sch-primary" href={selected.officialUrl} target="_blank" rel="noopener noreferrer">Official page</a> : <span className="sch-primary" aria-disabled="true">Official page after payment</span>}
              {entitled && <button type="button" onClick={() => void toggleSaved(selected)}><FileText /> {selected.saved ? 'Saved' : 'Save route'}</button>}
              {entitled && <button type="button" aria-expanded={correctionOpen} onClick={() => setCorrectionOpen((v) => !v)}>Report correction</button>}
            </div>
            {correctionOpen && <form className="inline-form" onSubmit={(event) => void reportCorrection(event)}><label>What is wrong in this record?<textarea value={correctionIssue} onChange={(e) => setCorrectionIssue(e.target.value)} required minLength={3} placeholder="Deadline, eligibility, funding or link" autoFocus /></label><button type="submit" className="sch-primary">Send correction</button><button type="button" onClick={() => setCorrectionOpen(false)}>Cancel</button></form>}
          </article>
        </div>
      )}
    </div>
  )
}
