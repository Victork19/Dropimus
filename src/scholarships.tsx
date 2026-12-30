import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, FileText, ShieldCheck, Target } from 'lucide-react'
import { Mark } from './logo'
import { CustomSelect } from './custom-select'
import { SampleProof } from './executions'
import { GrainientBackground } from './grainient-background'
import './scholarships.css'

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
  const [me, setMe] = useState<any>(null)
  const [records, setRecords] = useState<RecordItem[]>([])
  const [facets, setFacets] = useState<Facets>({})
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<RecordItem | null>(null)
  const [savedOnly, setSavedOnly] = useState(false)
  const [filters, setFilters] = useState({ q: '', level: '', field: '', country: '', state: '', dependency: '', funding: '', tier: '', verification: '', nigerian: '', strict: '' })
  const [feasibility, setFeasibility] = useState<any>(null)
  const [checking, setChecking] = useState(false)
  const [paying, setPaying] = useState(false)
  const [feasibilityLevel, setFeasibilityLevel] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestCode, setGuestCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [authBusy, setAuthBusy] = useState(false)
  const [alerts, setAlerts] = useState<RecordItem[]>([])
  const [feasibilityField, setFeasibilityField] = useState('')
  const partnerCode = useMemo(() => new URLSearchParams(window.location.search).get('partner') || new URLSearchParams(window.location.search).get('ref') || '', [])
  const entitled = Boolean(me?.entitlement)
  const productId = me?.entitlement?.productId || (entitled ? 'bundle' : null)
  const upgradeAvailable = Boolean(me?.entitlement?.upgradeAvailable)
  const [databaseName, setDatabaseName] = useState('')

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
      const [offerResponse, meResponse] = await Promise.all([
        fetch(api('/api/scholarships/offer')),
        fetch(api('/api/scholarships/me'), { credentials: 'include' }),
      ])
      const offerData = await offerResponse.json().catch(() => ({}))
      const meData = await meResponse.json().catch(() => ({}))
      setOffer(offerData); setMe(meData); setFacets(offerData.facets || {})
      await loadRecords(filters, false, Boolean(meData.entitlement))
      if (meData.entitlement) {
        const alertsResponse = await fetch(api('/api/scholarships/alerts'), { credentials: 'include' })
        const alertsData = await alertsResponse.json().catch(() => ({}))
        if (alertsData.ok) setAlerts(alertsData.alerts || [])
      }
    })()
    // Initial load only; filter changes use the form submit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
      try { sessionStorage.setItem('drp_scholarship_intake', JSON.stringify(Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])))) } catch { /* storage unavailable */ }
      setFeasibility(data); setGuestEmail(String(form.get('email') || '').trim().toLowerCase())
    } catch (e) { setError(e instanceof Error ? e.message : 'Feasibility screen failed.') }
    finally { setChecking(false) }
  }
  const checkout = async (product: 'database' | 'bundle' | 'upgrade' = 'bundle') => {
    if (product !== 'database' && !feasibility?.feasibilityId) return
    setPaying(true); setError('')
    try {
      const response = await fetch(api('/api/scholarships/checkout'), {
        method: 'POST', credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
        body: JSON.stringify({ product, feasibilityId: feasibility?.feasibilityId, partnerCode, name: databaseName }),
      })
      const data = await response.json().catch(() => ({}))
      if (data.code === 'login_required') throw new Error('Create your account with the email code below first. No payment was taken.')
      if (!response.ok || !data.ok) throw new Error(data.error || 'Checkout could not start. Nothing was charged.')
      if (data.checkout_url) window.location.href = data.checkout_url
      else if (data.alreadyPaid) window.location.reload()
    } catch (e) { setError(e instanceof Error ? e.message : 'Checkout could not start.') }
    finally { setPaying(false) }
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
  const reportCorrection = async () => {
    if (!selected) return
    const issue = window.prompt('What is wrong in this record? Deadline, eligibility, funding or link.')
    if (!issue) return
    const response = await fetch(api('/api/scholarships/corrections'), {
      method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
      body: JSON.stringify({ scholarshipId: selected.id, issue }),
    })
    setError(response.ok ? 'Correction recorded. Support will recheck this record.' : 'Correction could not be recorded.')
  }

  const terms = offer?.terms || {}
  const dbPrice = offer?.database?.display || offer?.pricing?.database?.display || 'NGN 4,900'
  const bundlePrice = offer?.bundle?.display || offer?.pricing?.bundle?.display || 'NGN 14,900'
  const upgradePrice = offer?.database?.upgradeDisplay || offer?.pricing?.upgrade?.display || 'NGN 10,000'
  const dbCharge = offer?.database?.chargeDisplay || dbPrice
  const bundleCharge = offer?.bundle?.chargeDisplay || bundlePrice
  const upgradeCharge = offer?.database?.upgradeChargeDisplay || upgradePrice
  const indicativeNote = offer?.indicative ? `Shown in ${offer.displayCurrency} indicative. Checkout charges ${dbCharge} / ${bundleCharge} USD.` : ''
  const remaining = offer?.capacity?.remaining
  /* Claim restate (audit P0): exact metrics from the offer API when it
     sends dataMetrics, honest dated fallback when it does not. The
     fallback is the 30 Dec 2026 audit count of the shipped snapshot,
     labelled as such, never presented as a live recount. */
  const metrics = offer?.dataMetrics || offer?.metrics || offer?.bundle?.dataMetrics || null
  const buyerCount = Number(metrics?.totalRoutes || 15204)
  const verifiedCount = Number(metrics?.shippedVerifiedCount || metrics?.verifiedCount || 6004)
  const strictCoreCount = Number(metrics?.strictCoreCount || 1434)
  const shippedCount = Number(metrics?.shippedRecords || 15204)
  const claimRows: [string, string][] = metrics ? [
    ['Non-closed routes', `${buyerCount.toLocaleString()} from 16,498 inventory, 1,294 closed-flagged excluded`],
    ['Verified and strict core', `${verifiedCount.toLocaleString()} verified · ${strictCoreCount.toLocaleString()} strict core`],
    ['Strict core deadline', `${Number(metrics.deadline?.futureExact || 0).toLocaleString()} future exact · ${Number(metrics.deadline?.noExactDate || 0).toLocaleString()} with no exact date`],
    ['Nigerian eligibility', `${Number(metrics.nigerianCounts?.explicit_nigerian || 0).toLocaleString()} explicit Nigerian · ${Number(metrics.nigerianCounts?.open_international || 0).toLocaleString()} open international · ${Number(metrics.nigerianCounts?.unknown_check_official || 0).toLocaleString()} check official page`],
    ['Strict core sign-in', `${Number(metrics.dependency?.accountOrPortal || 0).toLocaleString()} account-or-portal dependent · ${Number(metrics.dependency?.noAccountStated || 0).toLocaleString()} stating no account`],
    ['Classified and ready', `${Number(metrics.qualifyingClassifiedReady || 0).toLocaleString()} classified routes passing the ready screen before your deciding facts`],
  ] : [
    ['Non-closed routes', '15,204 from 16,498 inventory, 1,294 closed-flagged excluded. Live recount not in this response.'],
    ['Verified and strict core', '6,004 verified · 1,434 strict core'],
    ['Strict core deadline', '54 future exact · 1,380 with no exact date'],
    ['Nigerian eligibility', '7,871 explicit Nigerian · 2,120 open international · 5,196 check official page'],
    ['Labels', '1,315 conditional unverified · 537 partial unverified · 186 strict-signalled unverified'],
  ]
  return (
    <div className="scholarships-shell">
      <GrainientBackground className="scholarships-grainient" />
      <header className="scholarships-bar">
        <a className="scholarships-brand" href="/"><Mark tone="light" /><span>Dropimus</span></a>
        <nav><a href="/executions/scholarship-operator">Scholarship Pursuit</a><a href="/executions/">Executions</a><a href="https://app.dropimus.com/#/dashboard/overview">Dashboard</a></nav>
      </header>
      <main>
        <section className="scholarships-hero">
          <div className="sch-hero-copy">
            <p className="scholarships-kicker">Scholarship Pursuit</p>
            <h1>Stop guessing.<br/>Start applying.</h1>
            <p className="scholarships-lede">Download the labelled CSV yourself, or let Dropimus prepare 10 applications.</p>
            <div className="sch-hero-action">
              <a className="sch-cta" href="#choose">Choose access</a>
              <div className="scholarships-price"><strong>From {dbPrice}</strong><span>Christmas price until 5 Jan 2027</span></div>
            </div>
            {indicativeNote && <p className="sch-hero-truth">{indicativeNote}</p>}
            <p className="sch-hero-truth">{buyerCount.toLocaleString()} routes · {verifiedCount.toLocaleString()} verified · {strictCoreCount.toLocaleString()} strict core</p>
            {entitled && <p className="scholarships-access">Access active until {new Date(me.entitlement.expiresAt).toLocaleDateString('en-NG', { dateStyle: 'long' })}.</p>}
          </div>
          <aside className="sch-artefact" aria-label="Sample masked matches and preparation pack">
            <div className="sch-art-head"><span>Your routes, ranked</span><strong>Sample</strong></div>
            {[['Fully funded masters','Country and university revealed after payment','Fit 94'],['Tuition plus stipend','Deadline rechecked on official page','Fit 91'],['Research scholarship','Documents mapped before you pay','Fit 88']].map(([t,d,f])=>(
              <div className="sch-match" key={t}><div><h3>{t}</h3><p>{d}</p></div><span>{f}</span></div>
            ))}
            <div className="sch-pack">
              <h3>Preparation pack x10</h3>
              <p><Check /> Eligibility screened</p><p><Check /> Answers prepared, copy by section</p><p><Check /> Receipt or buyer-submit proof</p>
            </div>
            <p className="sch-art-note">Masked before payment. Named, linked and rechecked after.</p>
          </aside>
          <details className="scholarships-claim">
            <summary>What the {buyerCount.toLocaleString()} count means, exactly</summary>
            <p>{metrics ? `Counts restated from the offer API${metrics.asOf ? ` as of ${new Date(metrics.asOf).toLocaleDateString('en-NG', { dateStyle: 'long' })}` : ''}.` : 'Dated audit fallback, this response carried no live metrics.'} We do not call every record live, strict-classified or verified today. Alerts only fire for saved routes with an exact date.</p>
            <dl>{claimRows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          </details>
        </section>

        <section className="sch-choices" id="choose" aria-label="Choose scholarship access">
          <article className="sch-choice">
            <p className="scholarships-kicker">Database only</p>
            <h2>{dbPrice}</h2>
            <ul><li>{buyerCount.toLocaleString()} non-closed routes, watermarked CSV download</li><li>Fresh signed download links for 90 days</li><li>{verifiedCount.toLocaleString()} verified · {strictCoreCount.toLocaleString()} strict core</li><li>Broader, partial, conditional labelled</li><li>No dashboard search or applications prepared</li></ul>
            {entitled
              ? <p className="sch-choice-state">{upgradeAvailable ? 'Active. Download your CSV, or upgrade below.' : 'Included in your access.'}</p>
              : <a className="sch-primary" href="#database-checkout">Get database</a>}
          </article>
          <article className="sch-choice sch-choice-featured">
            <p className="scholarships-kicker">Full Access + Preparation</p>
            <h2>{bundlePrice}</h2>
            <ul><li>Same database</li><li>Feasibility first, top 10 prepared</li><li>Checklist, receipts, replacement</li><li>Refund terms in disclosure</li></ul>
            {productId === 'bundle' || productId === 'upgrade'
              ? <p className="sch-choice-state">Active.</p>
              : <a className="sch-cta" href="#feasibility">{upgradeAvailable ? `Upgrade for ${upgradePrice}` : 'Check my routes'}</a>}
            {typeof remaining === 'number' && <p className="sch-choice-note">{remaining} of 10 preparation places left</p>}
          </article>
        </section>

        {!entitled && (
          <section className="scholarships-panel scholarships-feasibility" id="database-checkout">
            <div><h2>Database only</h2><p>{dbPrice}. No feasibility screen needed.</p></div>
            {!me?.account ? (
              <div className="scholarships-guest">
                <input value={databaseName} onChange={(e) => setDatabaseName(e.target.value)} placeholder="Full name" autoComplete="name" />
                <input value={guestEmail} onChange={(e) => setGuestEmail(e.target.value.trim().toLowerCase())} placeholder="Email" type="email" autoComplete="email" />
                {!codeSent
                  ? <button type="button" className="sch-primary" disabled={authBusy || !guestEmail || !databaseName} onClick={() => void requestGuestCode()}>{authBusy ? 'Sending code...' : 'Email me a code'}</button>
                  : <div className="scholarships-guest-row">
                      <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={guestCode} onChange={(e) => setGuestCode(e.target.value.replace(/\D/g, ''))} placeholder="6-digit code" aria-label="Email login code" />
                      <button type="button" className="sch-primary" disabled={authBusy} onClick={() => void verifyGuestCode()}>{authBusy ? 'Checking...' : 'Create account'}</button>
                      <button type="button" className="sch-chip" disabled={authBusy} onClick={() => void requestGuestCode()}>Resend</button>
                    </div>}
              </div>
            ) : <button className="sch-primary" disabled={paying} onClick={() => void checkout('database')}>{paying ? 'Opening checkout...' : `Pay ${dbCharge}`}</button>}
          </section>
        )}

        {entitled && (
          <section className="scholarships-panel" aria-label="CSV download">
            <div><h2>Your scholarship CSV</h2><p>{buyerCount.toLocaleString()} labelled routes. Signed link, personal watermark.</p></div>
            <button type="button" className="sch-primary" onClick={() => void downloadCsv()}>Download CSV</button>
          </section>
        )}
        {productId !== 'database' && (
        <section className="scholarships-panel" aria-label="Scholarship search">
          <div className="scholarships-panel-head">
            <div><h2>{entitled ? 'Scholarship Pursuit database' : 'Demo records'}</h2><p>{entitled ? `${total.toLocaleString()} matching records` : '12 masked demo records. Full access after payment.'}</p></div>
            {entitled && <button type="button" className={savedOnly ? 'sch-chip active' : 'sch-chip'} onClick={() => { const next = !savedOnly; setSavedOnly(next); void loadRecords(filters, next, true) }}><FileText /> Saved</button>}
          </div>
          <form className="scholarships-filters" onSubmit={search}>
            <label className="sch-search"><Target /><input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="Search programme, university, country" /></label>
            {(['level', 'field', 'country', 'state', 'dependency', 'funding', 'tier', 'verification', 'nigerian', 'strict'] as const).map((key) => (
              <CustomSelect key={key} label={label(key === 'state' ? 'application state' : key === 'tier' ? 'funding tier' : key === 'strict' ? 'strict core' : key)} value={filters[key]}
                onChange={(value) => setFilters({ ...filters, [key]: value })}
                options={[{ value: '', label: key === 'strict' ? 'All routes' : `All ${label(key === 'state' ? 'application states' : key === 'tier' ? 'funding tiers' : key)}` },
                  ...(facets[key === 'level' ? 'levels' : key === 'field' ? 'fields' : key === 'country' ? 'countries' : key === 'state' ? 'states' : key === 'dependency' ? 'dependencies' : key === 'tier' ? 'tiers' : key === 'verification' ? 'verifications' : key === 'nigerian' ? 'nigerian' : key === 'strict' ? 'strictCore' : 'funding'] || []).slice(0, 80)
                    .map((facet) => ({ value: facet.value, label: key === 'strict' ? `Strict clean core (${facet.count})` : `${label(facet.value)} (${facet.count})` }))]} />
            ))}
            <button className="sch-primary" type="submit">Search</button>
          </form>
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

        {(!entitled || upgradeAvailable) && (
          <section className="scholarships-panel scholarships-feasibility" id="feasibility">
            <div><h2>{upgradeAvailable ? 'Upgrade to preparation' : 'Check my routes'}</h2><p>{upgradeAvailable ? `Pay ${upgradePrice} more only if 10 routes qualify.` : 'Preparation checkout opens only if 10 routes qualify.'}</p></div>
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
                <p>{feasibility.feasible ? '10 applications prepared. Submitted minimum 0. Matches unlock after payment.' : feasibility.widening?.join(' ')}</p>
                {feasibility.missingDecidingFacts?.length > 0 && <p>Missing deciding facts: {feasibility.missingDecidingFacts.join(', ')}.</p>}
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
                {feasibility.feasible && me?.account && <button className="sch-primary" disabled={paying} onClick={() => void checkout(upgradeAvailable ? 'upgrade' : 'bundle')}>{paying ? 'Opening checkout...' : upgradeAvailable ? `Pay ${upgradeCharge} upgrade` : `Pay ${bundleCharge}`}</button>}
              </div>
            )}
          </section>
        )}

        <SampleProof />
        <details className="scholarships-terms terms-disclosure">
          <summary>Terms, clock and refunds</summary>
          <div>
            <p><strong>Database only, {dbPrice}:</strong> watermarked CSV download after payment, fresh signed links for 90 days. No dashboard search or preparation workflows. Full refund if download access cannot be activated or a material access error is not corrected within 48 hours. No change-of-mind refund after download. Personal watermark on every row.</p>
            <p><strong>Full Access + Preparation, {bundlePrice}:</strong> database plus minimum 10 researched, 10 screened, 10 preparation workflows. Submitted minimum 0. Database buyers upgrade for {upgradePrice} during the Christmas window after a feasible screen.</p>
            {[terms.access, terms.alerts, terms.applications, terms.scope, terms.exclusions, terms.refund, terms.noGuarantee, terms.licence].filter(Boolean).map((term: string) => <p key={term}>{term}</p>)}
          </div>
        </details>
      </main>
      {selected && (
        <div className="scholarship-detail-backdrop" role="presentation" onClick={() => setSelected(null)}>
          <article className="scholarship-detail" role="dialog" aria-modal="true" aria-label={selected.title} onClick={(e) => e.stopPropagation()}>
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
              {entitled && <button type="button" onClick={() => void reportCorrection()}>Report correction</button>}
            </div>
          </article>
        </div>
      )}
    </div>
  )
}
