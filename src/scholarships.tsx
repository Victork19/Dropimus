import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Check, FileText, ShieldCheck, Target } from 'lucide-react'
import { Mark } from './logo'
import { CustomSelect } from './custom-select'
import './scholarships.css'

type RecordItem = {
  id: string; title: string; institution: string; country: string; levels: string[]; fields: string[]
  deadlineRaw?: string; deadlineDate?: string; applicationState: string; stateLabel: string
  funding?: string; coverage: string[]; eligibility?: string; dependencyLabel: string
  officialUrl: string; lastChecked: string; qualityFlags: string[]; verificationStrength: string
  completenessScore: number; saved?: boolean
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
          documentsReady: form.get('documentsReady') === 'on', constraints: form.get('constraints'), partnerCode,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.ok) throw new Error(data.error || 'Feasibility screen failed.')
      setFeasibility(data)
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
      if (data.code === 'login_required') { window.location.href = 'https://app.dropimus.com/'; return }
      if (!response.ok || !data.ok) throw new Error(data.error || 'Checkout could not start. Nothing was charged.')
      if (data.checkout_url) window.location.href = data.checkout_url
      else if (data.alreadyPaid) window.location.href = 'https://app.dropimus.com/scholarships'
    } catch (e) { setError(e instanceof Error ? e.message : 'Checkout could not start.') }
    finally { setPaying(false) }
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
  return (
    <div className="scholarships-shell">
      <header className="scholarships-bar">
        <a className="scholarships-brand" href="/"><Mark tone="light" /><span>Dropimus</span></a>
        <nav><a href="/executions/">Executions</a><a href="https://app.dropimus.com/">Dashboard</a></nav>
      </header>
      <main>
        <section className="scholarships-hero">
          <p className="scholarships-kicker">Scholarship Full Access + Applications</p>
          <h1>Find your scholarship routes. <em>Get applications prepared.</em></h1>
          <p className="scholarships-lede">Search 1,548 live, strict-classified, verified scholarship opportunities. We rank your top matches and prepare up to 10 qualifying application workflows.</p>
          <div className="scholarships-price">
            <strong>NGN 14,900</strong><span>Christmas launch test price until 5 Jan 2027{typeof remaining === 'number' ? ` · ${remaining} of 10 places left` : ''}</span>
          </div>
          <div className="scholarships-proof">
            <span><ShieldCheck /> Existence, funding, deadline and eligibility checked</span>
            <span><Target /> Top 10 workflows, public ones submitted with proof</span>
            <span><Check /> Feasibility before payment, no guaranteed award</span>
          </div>
          {entitled && <p className="scholarships-access">Access active until {new Date(me.entitlement.expiresAt).toLocaleDateString('en-NG', { dateStyle: 'long' })}.</p>}
        </section>

        <section className="scholarships-panel" aria-label="Scholarship search">
          <div className="scholarships-panel-head">
            <div><h2>{entitled ? 'Scholarship database' : 'Demo records'}</h2><p>{entitled ? `${total.toLocaleString()} matching records` : 'A 12-record sample. Full search opens with bundle access.'}</p></div>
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
                    <button type="button" onClick={() => setSelected(record)}>View record</button>
                    {entitled && <button type="button" aria-label={record.saved ? 'Remove saved route' : 'Save route'} onClick={() => void toggleSaved(record)}><FileText /></button>}
                  </div>
                </article>
              ))}
              {!records.length && <p>No records match those filters. Widen level, field or country.</p>}
            </div>
          )}
        </section>

        {!entitled && (
          <section className="scholarships-panel scholarships-feasibility">
            <div><h2>Check feasibility before payment</h2><p>We only open checkout if at least 10 qualifying application workflows look realistic for your profile. Use the same email as your Dropimus account.</p></div>
            <form onSubmit={checkFeasibility}>
              <input name="name" required placeholder="Full name" autoComplete="name" />
              <input name="email" required type="email" placeholder="Email" autoComplete="email" />
              <CustomSelect label="Level" name="level" required value={feasibilityLevel} onChange={setFeasibilityLevel} placeholder="Choose level" options={(facets.levels || []).map((f) => ({ value: f.value, label: label(f.value) }))} />
              <CustomSelect label="Field, optional" name="field" value={feasibilityField} onChange={setFeasibilityField} placeholder="Any field" options={[{ value: '', label: 'Any field' }, ...(facets.fields || []).map((f) => ({ value: f.value, label: label(f.value) }))]} />
              <input name="countries" placeholder="Countries, comma separated" />
              <input name="citizenship" placeholder="Citizenship" />
              <input name="englishTest" placeholder="English test or medium of instruction" />
              <textarea name="constraints" placeholder="Hard constraints, budget for fees, documents missing" />
              <label className="sch-check"><input name="documentsReady" type="checkbox" /> Core documents are ready</label>
              <button className="sch-primary" disabled={checking}>{checking ? 'Checking routes...' : 'Check my routes'}</button>
            </form>
            {feasibility && (
              <div className="scholarships-result">
                <h3>{feasibility.feasible ? `${feasibility.applicationReadyCount} application-ready routes found` : 'Not enough qualifying routes yet'}</h3>
                <p>{feasibility.feasible ? 'Top matches are ranked after payment and complete intake. Log in to Dropimus, then pay NGN 14,900.' : feasibility.widening?.join(' ')}</p>
                {feasibility.topMatches?.slice(0, 3).map((record: RecordItem) => <p key={record.id}><strong>{record.title}</strong> · {record.institution}</p>)}
                {feasibility.feasible && <button className="sch-primary" disabled={paying} onClick={() => void checkout()}>{paying ? 'Opening checkout...' : me?.account ? 'Pay NGN 14,900' : 'Log in, then pay'}</button>}
              </div>
            )}
          </section>
        )}

        <section className="scholarships-terms">
          <h2>Exact bundle terms</h2>
          {[terms.access, terms.applications, terms.scope, terms.exclusions, terms.refund, terms.noGuarantee, terms.licence].filter(Boolean).map((term: string) => <p key={term}>{term}</p>)}
        </section>
      </main>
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
              <div><dt>Last checked</dt><dd>{selected.lastChecked} · {label(selected.verificationStrength)}</dd></div>
            </dl>
            {!!selected.qualityFlags.length && <p className="scholarship-flags">Review flags: {selected.qualityFlags.map(label).join(', ')}</p>}
            <div className="scholarship-detail-actions">
              <a className="sch-primary" href={selected.officialUrl} target="_blank" rel="noopener noreferrer">Official page</a>
              {entitled && <button type="button" onClick={() => void toggleSaved(selected)}><FileText /> {selected.saved ? 'Saved' : 'Save route'}</button>}
              {entitled && <button type="button" onClick={() => void reportCorrection()}>Report correction</button>}
            </div>
          </article>
        </div>
      )}
    </div>
  )
}
