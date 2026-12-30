import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, FileText, ShieldCheck, Target } from 'lucide-react'
import { Mark } from './logo'
import { CustomSelect } from './custom-select'
import { SampleProof } from './executions'
import './scholarships.css'

type RecordItem = {
  id: string; title: string; institution: string; country: string; levels: string[]; fields: string[]
  deadlineRaw?: string; deadlineDate?: string; applicationState: string; stateLabel: string
  funding?: string; coverage: string[]; eligibility?: string; dependencyLabel: string
  officialUrl?: string; lastChecked?: string; qualityFlags?: string[]; verificationStrength?: string; masked?: boolean; fitScore?: number
  completenessScore: number; saved?: boolean; watermark?: string; daysLeft?: number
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
  const [filters, setFilters] = useState({ q: '', level: '', field: '', country: '', state: '', dependency: '', funding: '' })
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
  const checkout = async () => {
    if (!feasibility?.feasibilityId) return
    setPaying(true); setError('')
    try {
      const response = await fetch(api('/api/scholarships/checkout'), {
        method: 'POST', credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-dropimus-buyer': '1' },
        body: JSON.stringify({ feasibilityId: feasibility.feasibilityId }),
      })
      const data = await response.json().catch(() => ({}))
      if (data.code === 'login_required') throw new Error('Create your account with the email code below first. No payment was taken.')
      if (!response.ok || !data.ok) throw new Error(data.error || 'Checkout could not start. Nothing was charged.')
      if (data.checkout_url) window.location.href = data.checkout_url
      else if (data.alreadyPaid) window.location.href = 'https://app.dropimus.com/#/dashboard/overview'
    } catch (e) { setError(e instanceof Error ? e.message : 'Checkout could not start.') }
    finally { setPaying(false) }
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
  const remaining = offer?.capacity?.remaining
  /* Claim restate (audit P0): exact metrics from the offer API when it
     sends dataMetrics, honest dated fallback when it does not. The
     fallback is the 30 Dec 2026 audit count of the shipped snapshot,
     labelled as such, never presented as a live recount. */
  const metrics = offer?.dataMetrics || offer?.metrics || offer?.bundle?.dataMetrics || null
  const buyerCount = Number(metrics?.buyerRecordCount || 1434)
  const shippedCount = Number(metrics?.shippedRecords || 1465)
  const claimRows: [string, string][] = metrics ? [
    ['Buyer records', `${buyerCount.toLocaleString()} (${shippedCount.toLocaleString()} shipped minus ${Number(metrics.pastExactDeadlinesExcluded || 0)} past exact deadlines excluded)`],
    ['Future exact deadline', `${Number(metrics.deadline?.futureExact || 0).toLocaleString()} · ${Number(metrics.deadline?.noExactDate || 0).toLocaleString()} with no exact date`],
    ['Level and field', `${Number(metrics.level?.empty || 0).toLocaleString()} with no level · ${Number(metrics.field?.empty || 0).toLocaleString()} with no field · ${Number(metrics.bothLevelAndFieldClassified || 0).toLocaleString()} with both classified`],
    ['Sign-in dependency', `${Number(metrics.dependency?.accountOrPortal || 0).toLocaleString()} account-or-portal dependent · ${Number(metrics.dependency?.noAccountStated || 0).toLocaleString()} stating no account`],
    ['Classified and ready', `${Number(metrics.qualifyingClassifiedReady || 0).toLocaleString()} classified routes passing the ready screen before your deciding facts`],
  ] : [
    ['Buyer records', '1,434 in the 30 Dec 2026 audit count (1,465 shipped minus 31 past exact deadlines). Live recount not in this response.'],
    ['Future exact deadline', '54 · 1,380 with no exact date'],
    ['Level and field', '413 with no level · 1,034 with no field · 242 with both classified'],
    ['Sign-in dependency', '1,197 account-or-portal dependent · 27 stating no account'],
    ['Classified and ready', '212 classified routes passing the ready screen before your deciding facts'],
  ]
  return (
    <div className="scholarships-shell">
      <header className="scholarships-bar">
        <a className="scholarships-brand" href="/"><Mark tone="light" /><span>Dropimus</span></a>
        <nav><a href="/executions/scholarship-operator">Scholarship Pursuit</a><a href="/executions/">Executions</a><a href="https://app.dropimus.com/#/dashboard/overview">Dashboard</a></nav>
      </header>
      <main>
        <section className="scholarships-hero">
          <div className="sch-hero-copy">
            <p className="scholarships-kicker">Scholarship Pursuit</p>
            <h1>Stop guessing.<br/>Start applying.</h1>
            <p className="scholarships-lede">We check if you qualify before you pay. Then we prepare your 10 strongest scholarship applications, with proof at every step.</p>
            <div className="sch-hero-action">
              <a className="sch-cta" href="#feasibility">Check my routes</a>
              <div className="scholarships-price"><strong>NGN 14,900</strong><span>Christmas price until 5 Jan 2027{typeof remaining === 'number' ? `, ${remaining} of 10 places left` : ''}</span></div>
            </div>
            <p className="sch-hero-truth">{buyerCount.toLocaleString()} buyer records. Minimum 10 prepared. Submitted minimum 0, public routes submitted with receipt where permitted. No guaranteed award.</p>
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

        <section className="scholarships-panel" aria-label="Scholarship search">
          <div className="scholarships-panel-head">
            <div><h2>{entitled ? 'Scholarship Pursuit database' : 'Demo records'}</h2><p>{entitled ? `${total.toLocaleString()} matching records` : 'A masked 12-record sample, no official URLs before payment. Full search opens inside your Scholarship Pursuit execution.'}</p></div>
            {entitled && <button type="button" className={savedOnly ? 'sch-chip active' : 'sch-chip'} onClick={() => { const next = !savedOnly; setSavedOnly(next); void loadRecords(filters, next, true) }}><FileText /> Saved</button>}
          </div>
          <form className="scholarships-filters" onSubmit={search}>
            <label className="sch-search"><Target /><input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="Search programme, university, country" /></label>
            {(['level', 'field', 'country', 'state', 'dependency', 'funding'] as const).map((key) => (
              <CustomSelect key={key} label={label(key === 'state' ? 'application state' : key)} value={filters[key]}
                onChange={(value) => setFilters({ ...filters, [key]: value })}
                options={[{ value: '', label: `All ${label(key === 'state' ? 'application states' : key)}` },
                  ...(facets[key === 'level' ? 'levels' : key === 'field' ? 'fields' : key === 'country' ? 'countries' : key === 'state' ? 'states' : key === 'dependency' ? 'dependencies' : 'funding'] || []).slice(0, 80)
                    .map((facet) => ({ value: facet.value, label: `${label(facet.value)} (${facet.count})` }))]} />
            ))}
            <button className="sch-primary" type="submit">Search</button>
          </form>
          {error && <p className="scholarships-error" role="status">{error}</p>}
          {loading ? <div className="scholarships-skeleton" aria-label="Loading scholarships">{[1,2,3,4].map((n) => <span key={n} />)}</div> : (
            <div className="scholarships-grid">
              {records.map((record) => (
                <article className="scholarship-card" key={record.id}>
                  <div className="scholarship-card-top"><span>{record.country || 'Country to confirm'}</span><span>{record.stateLabel}</span></div>
                  <h3>{record.title}</h3><p className="scholarship-institution">{record.institution}</p>
                  <p>{record.deadlineRaw || 'Deadline to confirm on official page'}</p>
                  <div className="scholarship-tags">{[...record.levels, ...record.fields, ...record.coverage].slice(0, 5).map((tag) => <span key={tag}>{label(tag)}</span>)}</div>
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

        {entitled && alerts.length > 0 && (
          <section className="scholarships-panel scholarships-alerts" aria-label="Deadline alerts">
            <h2>Deadline alerts</h2>
            <p>Saved routes with an exact deadline in the next 30 days.</p>
            {alerts.map((record) => <p key={record.id}><strong>{record.title}</strong> · {record.institution} · {record.deadlineDate} · {record.daysLeft} day{record.daysLeft === 1 ? '' : 's'} left</p>)}
          </section>
        )}

        {!entitled && (
          <section className="scholarships-panel scholarships-feasibility" id="feasibility">
            <div><h2>Check feasibility before payment</h2><p>We only open checkout if at least 10 qualifying preparation workflows survive the hard gates for your profile. Citizenship, English status, documents and constraints are deciding facts, not optional notes. These answers carry into your Scholarship Pursuit brief after payment, so the 14-day clock does not restart with a second intake. The clock starts after payment, complete intake and documents. New here? Your account is created with an email code after the screen, no password needed.</p></div>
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
              <p className="scholarships-intake-note">Intake continuity: level, field, countries, citizenship, English status, documents status, constraints and current qualification carry into the paid brief under the same facts. Grade, budget, deadline window and missing documents stay with this intake on this device and in the feasibility request.</p>
              <button className="sch-primary" disabled={checking}>{checking ? 'Checking routes...' : 'Check my routes'}</button>
            </form>
            {feasibility && (
              <div className="scholarships-result">
                <h3>{feasibility.feasible ? `${feasibility.applicationReadyCount} qualifying routes after hard gates` : 'Not enough qualifying routes yet'}</h3>
                <p>{feasibility.feasible ? 'Guaranteed floors first: minimum 10 preparation workflows, submitted minimum 0. Top matches stay masked before payment, with no official URLs or full names. They are ranked and named after payment and complete intake. Create your account with an email code, then pay NGN 14,900.' : feasibility.widening?.join(' ')}</p>
                {feasibility.missingDecidingFacts?.length > 0 && <p>Missing deciding facts: {feasibility.missingDecidingFacts.join(', ')}.</p>}
                {feasibility.topMatches?.slice(0, 3).map((record: any) => <p key={record.id}><strong>{record.title}</strong> · {record.institution}{record.fitScore !== undefined ? ` · fit ${record.fitScore}` : ''}</p>)}
                {feasibility.feasible && !me?.account && (
                  <div className="scholarships-guest">
                    <p><strong>Create your account to pay.</strong> We email a 6-digit code to {guestEmail || 'your feasibility email'}. No password needed.</p>
                    {!codeSent
                      ? <button type="button" className="sch-primary" disabled={authBusy || !guestEmail} onClick={() => void requestGuestCode()}>{authBusy ? 'Sending code...' : 'Email me a code'}</button>
                      : <div className="scholarships-guest-row">
                          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={guestCode} onChange={(e) => setGuestCode(e.target.value.replace(/\D/g, ''))} placeholder="6-digit code" aria-label="Email login code" />
                          <button type="button" className="sch-primary" disabled={authBusy} onClick={() => void verifyGuestCode()}>{authBusy ? 'Checking...' : 'Create account'}</button>
                          <button type="button" className="sch-chip" disabled={authBusy} onClick={() => void requestGuestCode()}>Resend</button>
                        </div>}
                  </div>
                )}
                {feasibility.feasible && me?.account && <button className="sch-primary" disabled={paying} onClick={() => void checkout()}>{paying ? 'Opening checkout...' : 'Pay NGN 14,900'}</button>}
              </div>
            )}
          </section>
        )}

        <SampleProof />
        <section className="scholarships-terms">
          <h2>Exact execution scope terms</h2>
          <p>Guaranteed floors first: minimum 10 researched, 10 screened and 10 preparation workflows. Submitted cap 10 ceiling, minimum explicitly 0. Database access is a ceiling on records you can search, not research done for you.</p>
          {[terms.access, terms.alerts, terms.applications, terms.scope, terms.exclusions, terms.refund, terms.noGuarantee, terms.licence].filter(Boolean).map((term: string) => <p key={term}>{term}</p>)}
        </section>
      </main>
      {!entitled && <a className="sch-sticky-cta" href="#feasibility">Check my routes, NGN 14,900</a>}
      {selected && (
        <div className="scholarship-detail-backdrop" role="presentation" onClick={() => setSelected(null)}>
          <article className="scholarship-detail" role="dialog" aria-modal="true" aria-label={selected.title} onClick={(e) => e.stopPropagation()}>
            <button className="scholarship-close" type="button" onClick={() => setSelected(null)} aria-label="Close record">×</button>
            <p className="scholarships-kicker">{selected.country} · {selected.stateLabel}</p>
            <h2>{selected.title}</h2><p className="scholarship-institution">{selected.institution}</p>
            <dl>
              <div><dt>Deadline</dt><dd>{selected.deadlineRaw || 'Confirm on official page'}{selected.deadlineDate ? ` (${selected.deadlineDate})` : ''}</dd></div>
              <div><dt>Funding</dt><dd>{selected.funding || 'Confirm on official page'}</dd></div>
              <div><dt>Coverage</dt><dd>{selected.coverage.map(label).join(', ') || 'Confirm on official page'}</dd></div>
              <div><dt>Eligibility</dt><dd>{selected.eligibility || 'Confirm on official page'}</dd></div>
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
