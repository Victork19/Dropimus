import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Download, RotateCcw, ShieldCheck } from 'lucide-react'
import { GrainientBackground } from './grainient-background'
const ExecutionsPage = lazy(() => import('./executions').then((m) => ({ default: m.ExecutionsPage })))
import { SCHOLARSHIP_COUNTS, shippedRoutesLabel, verifiedShippedLabel, inventoryTotalLabel, closedExcludedLabel } from './scholarship-counts'
const DeskRouter = lazy(() => import('./desk').then((m) => ({ default: m.DeskRouter })))
const ScholarshipsPage = lazy(() => import('./scholarships').then((m) => ({ default: m.ScholarshipsPage })))
function RouteLoading() { return <main className="route-loading" aria-busy="true" aria-label="Loading Dropimus"><div className="route-loading-card" aria-hidden="true"><span /><span /><span /></div></main> }
function LandingInstant() { return <div className="executions-shell" data-instant-landing="true"><div className="scroll-progress" aria-hidden="true"><span /></div><header className="nav executions-nav"><a className="brand" href="/" aria-label="Dropimus home"><Mark tone="light" /><span className="brand-word">Dropimus</span></a><nav className="masthead-inline" aria-label="Primary"><a href="/executions/">Executions</a><a href="/#how">How it works</a><a href="https://app.dropimus.com/">Dashboard</a></nav><div className="masthead-actions"><button className="nav-menu-btn" aria-expanded="false" aria-controls="masthead-menu" aria-label="Open menu"><span className="menu-word">MENU</span><span className="menu-divider" aria-hidden="true" /><span className="menu-lines" aria-hidden="true"><i /><i /></span></button></div></header><main className="landing-page"><section className="execution-hero"><div className="hero-flow-dissolve" aria-hidden="true" /><div className="execution-hero-copy"><h1><span className="hero-line-a">You buy execution.</span><span className="hero-line-b">We show the work.</span></h1><p className="execution-lede"><span>Buy an execution. Your request goes to an AI agent. The agent does the work and uploads proof for you to confirm.</span></p><div className="execution-actions"><a className="button button-dark" href="#executions">Start execution</a><a className="hero-text-link" href="#how">How it works</a></div></div><aside className="hero-record" aria-label="How an operating window runs"><div className="hero-record-orb" aria-hidden="true" /><div className="hero-record-copy"><p>What happens next</p><h2>The agent<br />completes the task.</h2></div><ol className="hero-record-rows"><li><span>01</span><div><b>Brief once</b><small>Tell the agent what you need</small></div></li><li><span>02</span><div><b>Dashboard access</b><small>Watch the work and proof land</small></div></li><li><span>03</span><div><b>You confirm</b><small>The agent carries the work</small></div></li></ol><p className="hero-record-note">Minimal work for you. Proof in your dashboard.</p></aside></section></main></div> }
import { Mark } from './logo'
import { CustomSelect } from './custom-select'
import { EXECUTION_NAME_LIST } from './names'
import { DROPIMUS_PROMISE, PUBLIC_VOLUME_VALUE } from './positioning'

function App() {
  /* Trailing-slash normalisation: /terms/ is /terms, never a 404. */
  const rawPath = window.location.pathname
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath
  const host = window.location.hostname
  // PWA capture scar (Victor, 31 Dec 2026): Android opened the email
  // download link inside the installed PWA and the SPA rendered its
  // 404. If this shell ever renders for the download path, fetch the
  // CSV and save it instead of showing a dead page.
  if (path === '/api/scholarships/download.csv') return <CsvDownloadRecovery />
  if (path === '/scholarships' || path.startsWith('/scholarships/')) { document.title = 'Scholarship Pursuit · Dropimus'; return <Suspense fallback={<RouteLoading />}><ScholarshipsPage /></Suspense> }
  if (host === 'desk.dropimus.com') { document.title = 'Dropimus Desk'; return <Suspense fallback={<RouteLoading />}><DeskRouter /></Suspense> }
  if (host === 'app.dropimus.com') {
    document.title = 'Dropimus Dashboard'
    if (path === '/outcomes/status') window.history.replaceState(null, '', `/#/dashboard/marketplace/status${window.location.search}`)
    else if (['/terms', '/privacy', '/contact', '/refunds', '/refund-policy', '/csv-licence', '/csv-license', '/data-methodology'].includes(path) || path === '/executions' || path.startsWith('/executions/') || path === '/outcomes' || path.startsWith('/outcomes/')) window.location.replace(`https://dropimus.com${path === '/executions' || path === '/outcomes/' ? '/executions' : path.startsWith('/outcomes/') ? `/executions/${path.slice('/outcomes/'.length)}` : path}${window.location.search}`)
    else if (path === '/setup') window.history.replaceState(null, '', `/#/setup${window.location.search}`)
    return <Suspense fallback={<RouteLoading />}><ExecutionsPage mode="dashboard" /></Suspense>
  }
  if (path === '/desk' || path.startsWith('/invoice/')) return <Suspense fallback={<RouteLoading />}><DeskRouter /></Suspense>
  if (path === '/privacy' || path === '/terms') return <LegalPage type={path.slice(1) as 'privacy' | 'terms'} />
  if (path === '/refunds' || path === '/refund-policy') return <LegalPage type="refunds" />
  if (path === '/csv-licence' || path === '/csv-license') return <LegalPage type="csv-licence" />
  if (path === '/data-methodology') return <LegalPage type="data-methodology" />
  if (path === '/contact') return <ContactPage />
  /* Landing does the landing job. Executions live at canonical
     /executions and /executions/<slug>. Legacy /outcomes redirects in
     the Worker, preserving query attribution. */
  if (path === '/outcomes/status') {
    /* Bachs success/cancel landing: no hash fragment in provider URLs.
       Move id/token into the hash route the status page reads. */
    const q = window.location.search
    window.history.replaceState(null, '', `/executions/#/status${q}`)
    return <Suspense fallback={<RouteLoading />}><ExecutionsPage /></Suspense>
  }
  if (path === '/executions' || path === '/executions/' || path.startsWith('/executions/') || path === '/outcomes' || path === '/outcomes/' || path.startsWith('/outcomes/')) return <Suspense fallback={<RouteLoading />}><ExecutionsPage /></Suspense>
  if (path === '/' || path === '') return <Suspense fallback={<LandingInstant />}><ExecutionsPage mode="landing" /></Suspense>
  return <NotFoundPage />
}

function CsvDownloadRecovery() {
  // Secure download page (Victor, 31 Dec 2026): auto-start exactly
  // once, say clearly that it is starting, keep the button locked
  // while starting, downloading and just after completion so a second tap cannot
  // create a duplicate download, then unlock a retry only after a
  // timeout or a failure.
  const [state, setState] = useState<'starting' | 'downloading' | 'complete' | 'ready-retry' | 'failed'>('starting')
  const [progress, setProgress] = useState(0)
  const [filename, setFilename] = useState(`dropimus-scholarships-${SCHOLARSHIP_COUNTS.shippedRoutes}.csv`)
  const [strictCore, setStrictCore] = useState<number | null>(null)
  const inFlight = useRef(false)
  const autoStarted = useRef(false)
  const unlockTimer = useRef<number | undefined>(undefined)

  const download = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    window.clearTimeout(unlockTimer.current)
    setState('starting')
    setProgress(0)
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 60000)
    try {
      const response = await fetch(`https://www.dropimus.com/api/scholarships/download.csv${window.location.search}`, { signal: controller.signal })
      if (!response.ok) throw new Error('download failed')
      setState('downloading')
      const disposition = response.headers.get('content-disposition') || ''
      const named = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)?.[1]
      const name = named ? decodeURIComponent(named) : `dropimus-scholarships-${SCHOLARSHIP_COUNTS.shippedRoutes}.csv`
      setFilename(name)
      const total = Number(response.headers.get('content-length') || 0)
      let blob: Blob
      if (response.body && total > 0) {
        const reader = response.body.getReader()
        const chunks: Uint8Array[] = []
        let received = 0
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          if (value) { chunks.push(value); received += value.byteLength; setProgress(Math.min(99, Math.round((received / total) * 100))) }
        }
        blob = new Blob(chunks as BlobPart[], { type: 'text/csv;charset=utf-8' })
      } else {
        blob = await response.blob()
      }
      if (!blob.size) throw new Error('empty download')
      setProgress(100)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = name
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60000)
      setState('complete')
      // Locked briefly after completion: the browser has saved
      // the file, a second tap would only duplicate it. If nothing
      // landed, the retry unlocks on its own.
      unlockTimer.current = window.setTimeout(() => setState('ready-retry'), 12000)
    } catch {
      setState('failed')
    } finally {
      window.clearTimeout(timeout)
      inFlight.current = false
    }
  }, [])

  useEffect(() => {
    // Strict core has one display source: the live offer API
    // (dataMetrics). No hardcoded second figure on this page.
    fetch('https://www.dropimus.com/api/scholarships/offer').then((r) => r.json()).then((d) => {
      const value = Number(d?.dataMetrics?.strictCoreCount)
      if (Number.isFinite(value) && value > 0) setStrictCore(value)
    }).catch(() => { /* tile stays on the live placeholder */ })
  }, [])
  useEffect(() => {
    document.title = 'Your scholarship database · Dropimus'
    if (autoStarted.current) return
    autoStarted.current = true
    void download()
    return () => window.clearTimeout(unlockTimer.current)
  }, [download])

  const locked = state === 'starting' || state === 'downloading' || state === 'complete'
  const heading = state === 'failed' ? 'Download did not start'
    : state === 'complete' ? 'Download complete'
    : state === 'ready-retry' ? 'Check your downloads'
    : state === 'downloading' ? 'Downloading'
    : 'Starting download'
  const headingMeta = state === 'starting' || state === 'downloading' ? `${progress}%`
    : state === 'complete' ? 'File downloaded'
    : state === 'ready-retry' ? 'Retry ready'
    : 'Try again'
  const status = state === 'starting' ? 'Your download is starting automatically. Please wait.'
    : state === 'downloading' ? `Downloading your file${progress > 0 ? `, ${progress}%` : ''}. Please wait.`
    : state === 'complete' ? 'Check your downloads folder for the file.'
    : 'If the download did not start, tap Download again below.'
  const buttonLabel = state === 'starting' ? 'Starting download'
    : state === 'downloading' ? 'Downloading'
    : state === 'complete' ? 'File downloaded'
    : state === 'ready-retry' ? 'Download again'
    : 'Try download again'
  const note = state === 'starting' || state === 'downloading'
    ? 'Do not tap again while it downloads, that can create a duplicate download.'
    : state === 'complete'
      ? 'Button locked briefly so you do not start a duplicate. Download again unlocks if you need another copy.'
      : 'One tap is enough. Wait for the file before tapping again.'

  return (
    <div className="buyer-app csv-download-shell">
      <GrainientBackground className="csv-download-grainient" variant="light" />
      <header className="csv-download-bar">
        <a className="csv-download-brand" href="/" aria-label="Dropimus home"><Mark tone="dark" /><span>Dropimus</span></a>
        <span className="csv-download-secure"><ShieldCheck aria-hidden="true" /> Secure download</span>
      </header>
      <main className="csv-download-main">
        <section className="cmd-overview-pursuit csv-download-pursuit" aria-labelledby="csv-download-title">
          <div className="cmd-overview-pursuit-head">
            <div>
              <p>Selected download</p>
              <h1 id="csv-download-title">Scholarship database</h1>
              <span>{filename} · CSV</span>
            </div>
          </div>
          <section className="cmd-overview-value csv-download-value" aria-label="Download progress and next action">
            <div className="cmd-day-row"><strong>{heading}</strong><span>{headingMeta}</span></div>
            <div className="cmd-day-bar" role="progressbar" aria-label="Download progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={state === 'failed' ? 0 : progress}>
              <i style={{ width: `${state === 'failed' ? 0 : Math.max(progress, state === 'starting' || state === 'downloading' ? 4 : 100)}%` }} />
            </div>
            <dl className="cmd-count-tiles csv-download-tiles">
              <div><dd>{shippedRoutesLabel}</dd><dt>Routes</dt></div>
              <div><dd>{verifiedShippedLabel}</dd><dt>Verified</dt></div>
              {strictCore !== null && <div className="needs-you"><dd>{strictCore.toLocaleString()}</dd><dt>Strict core</dt></div>}
            </dl>
            <div className="cmd-next-action csv-download-next">
              <div>
                <span>Next action · You · now</span>
                <strong role="status" aria-live="polite">{status}</strong>
              </div>
              <button type="button" className="csv-download-button" disabled={locked} aria-disabled={locked} onClick={() => void download()}>
                {state === 'failed' || state === 'ready-retry' ? <RotateCcw aria-hidden="true" /> : state === 'complete' ? <Check aria-hidden="true" /> : <Download aria-hidden="true" />}
                {buttonLabel}
              </button>
            </div>
            <p className="cmd-refund-line">{note}</p>
            <details className="cmd-terms">
              <summary>File and secure link</summary>
              <p>{filename}. Personal watermarked CSV, signed link valid for 90 days while access is active. Confirm eligibility and deadlines on the official page. <a href="/csv-licence">CSV licence</a> · <a href="/data-methodology">Data methodology</a> · <a href="/refunds">Refunds</a></p>
            </details>
          </section>
        </section>
      </main>
    </div>
  )
}

function NotFoundPage() {
  return (
    <RouteShell>
      <main className="route-main">
        <h1>That page<br /><em>is not here.</em></h1>
        <p className="route-intro">The link may be old or mistyped. The two flagship sprints, Scholarship Pursuit database + bundle and paused Grant live on the executions page.</p>
        <p><a className="button button-dark" href="/executions/">See flagship executions</a></p>
      </main>
    </RouteShell>
  )
}

function RouteShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [mastheadScrolled, setMastheadScrolled] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    const onPointer = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('.executions-nav')) setMenuOpen(false) }
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        setMastheadScrolled(window.scrollY > 28)
      })
    }
    onScroll()
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])
  const item = (href: string, num: string, label: string) => (
    <a key={label} href={href} tabIndex={menuOpen ? 0 : -1}><small>{num}</small>{label}</a>
  )
  return (
    <div className="route-shell">
      <header className={`nav executions-nav route-masthead ${menuOpen ? 'nav-open' : ''} ${mastheadScrolled ? 'nav-scrolled' : ''}`}>
        <a className="brand" href="/" aria-label="Dropimus home"><Mark tone="light" /><span className="brand-word">Dropimus</span></a>
        <nav className="masthead-inline" aria-label="Primary">
          <a href="/executions/">Executions</a>
          <a href="/#how">How it works</a>
          <a href="https://app.dropimus.com/">Dashboard</a>
        </nav>
        <div className="masthead-actions">
          <button className="nav-menu-btn" aria-expanded={menuOpen} aria-controls="route-masthead-menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen((v) => !v)}><span className="menu-word">{menuOpen ? 'CLOSE' : 'MENU'}</span><span className="menu-divider" aria-hidden="true" /><span className="menu-lines" aria-hidden="true"><i /><i /></span></button>
        </div>
        <nav className="nav-links" id="route-masthead-menu" aria-label="Main navigation" aria-hidden={!menuOpen} onClick={() => setMenuOpen(false)}>
          {item('/', '01', 'Home')}
          {item('/executions/', '02', 'Executions')}
          {item('/#how', '03', 'How it works')}
          {item('https://app.dropimus.com/', '04', 'Dashboard')}
          {item('/contact', '05', 'Contact')}
          {item('/privacy', '06', 'Privacy')}
          {item('/terms', '07', 'Terms')}
          {item('/refunds', '08', 'Refunds')}
          {item('/data-methodology', '09', 'Data methodology')}
        </nav>
      </header>
      {children}
      <footer className="route-footer"><span>Dropimus</span><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/refunds">Refunds</a><a href="/csv-licence">CSV licence</a><a href="/data-methodology">Data methodology</a><a href="/contact">Contact</a><a href="mailto:contact@dropimus.com">contact@dropimus.com</a></footer>
    </div>
  )
}

function ContactPage() {
  const [agent, setAgent] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const [windowChoice, setWindowChoice] = useState('3-Day Sprint, ₦5,000 in Nigeria or USD 4.00 outside')
  return (
    <RouteShell>
      <main className="route-main">
        <p className="route-kicker">Contact Dropimus</p>
        <h1>Tell us what you are<br /><em>pursuing.</em></h1>
        <p className="route-intro"><strong>{DROPIMUS_PROMISE}</strong> Tell us what you are pursuing.</p>
        <div className="contact-grid">
          <aside className="contact-card">
            <h2>Before you write</h2>
            <p><strong>Two flagship sprints, Scholarship Pursuit database + bundle, plus Grant paused for new purchases:</strong> {EXECUTION_NAME_LIST.join(', ')}.</p>
            <p><strong>Scopes:</strong> clear sprint scope, shown before checkout. Four agents carry the work. Buy, pay, and dashboard access is emailed after payment. No request or place confirmation before payment.</p>
            <p>{PUBLIC_VOLUME_VALUE}</p>
            <p><strong>Never send:</strong> seed phrases, private keys, passwords, one-time codes or card details.</p>
            <p><strong>Signed-in buyer:</strong> open Account in your dashboard and create a support case there, so the case stays tied to your account and order. No response-time promise is published.</p><p><strong>Order help:</strong> email <a href="mailto:contact@dropimus.com">contact@dropimus.com</a> from the email you paid with, with your order reference and what went wrong. Refund requests need the order reference: see the <a href="/refunds">refund policy</a>.</p>
            <p><strong>CSV not arrived:</strong> check spam first, then use the resend button on your checkout confirmation page. That is faster than email.</p>
            <p><strong>Response time:</strong> Dropimus does not publish a response-time SLA yet, so do not rely on email for a same-day deadline. Proof and next actions stay in your dashboard while you wait.</p>
          </aside>
          <form className="contact-form" action="mailto:contact@dropimus.com" method="post" encType="text/plain" onSubmit={(event) => { if (!agent) { event.preventDefault(); setCategoryError('Choose an execution category, or Not sure yet.'); document.getElementById('contact-category')?.focus() } }}>
            <label>Full name<input name="full_name" required autoComplete="name" /></label>
            <label>Email<input type="email" name="email" required autoComplete="email" /></label>
            <CustomSelect id="contact-category" label="Execution category" name="execution_category" required value={agent} error={categoryError} onChange={(value) => { setAgent(value); setCategoryError('') }} options={[...EXECUTION_NAME_LIST,'Not sure yet'].map((label) => ({ value: label, label }))} />
            <CustomSelect label="Scope" name="scope" required value={windowChoice} onChange={setWindowChoice} options={['3-Day Sprint, ₦5,000 in Nigeria or USD 4.00 outside','All four agent places busy','Not sure yet'].map((label) => ({ value: label, label }))} />
            <label className="full-field">Where are you starting from?<input name="starting_point" placeholder="CV ready, documents ready, offer ready, public wallet ready" /></label>
            <label className="full-field">What should the AI agent work on?<textarea name="pursuit" rows={6} required placeholder="Execution needed, deadline, constraints and what success would look like. No result is guaranteed." /></label>
            <button className="button button-dark" type="submit">Open email to send</button>
          </form>
        </div>
        <p className="form-note">This opens your email app addressed to contact@dropimus.com with your answers filled in. Nothing is sent until you press send there. Read our <a href="/privacy">privacy policy</a>, <a href="/terms">terms</a>, <a href="/refunds">refund policy</a> and <a href="/data-methodology">data methodology</a>.</p>
      </main>
    </RouteShell>
  )
}

const TERMS_SECTIONS: [string, string[]][] = [
  ['What Dropimus sells', [
    `Dropimus turns serious opportunities into documented execution. Dropimus sells execution by AI agents, not software access and not a guaranteed result. The two flagship offers are Job Search Sprint and Client Acquisition Sprint, each one 3-day sprint for ₦5,000 or USD 4, capped in Phase 1 at 5 unique paid customers per offer. Funding & Grant Pursuit is paused during the controlled cohort: existing orders keep fulfilment and refund rights, new purchases and renewals are paused. no admission code required, with four agents, at most 4 active executions and workload weight 4 across all categories. The standalone Scholarship Preparation Sprint is closed to new purchases and renewals; existing paid orders keep fulfilment and refund rights. Database only is available for ₦4,900 in Nigeria or USD 4.00 outside Nigeria (local figures elsewhere are indicative conversions, checkout charges USD): email only, checkout, then a personal watermarked CSV emailed once for ${shippedRoutesLabel} non-closed labelled scholarship routes (${verifiedShippedLabel} verified; the strict core count is shown once, from the live offer API on the scholarships page, and defined at dropimus.com/data-methodology), signed download link for 90 days, no dashboard search or preparation. Full Access + Preparation Workflows for ₦14,900 in Nigeria or USD 12.00 outside Nigeria inside the same execution: the same database in the dashboard plus a guaranteed minimum of 10 preparation workflows , direct payment first, brief continues in your dashboard after payment, refund or reduced scope if fewer than 10 qualify after complete brief, a 10-place cohort drawing on the one shared execution pool across all categories. Database buyers may upgrade for ₦10,000 or USD 8.00 more, in the currency they bought the database in, during the Christmas window; upgrade remains not a standalone marketed offer. Other scopes are hypotheses and are not sold until sprint validation passes.`,
    'Scholarship Pursuit Full Access + Preparation Workflows prepares 10 qualifying personal education funding workflows over 14 days. Funding & Grant Pursuit is project, business or nonprofit funding, paused for new purchases during cohort. Prepared work is not submitted work. Every application item is classified public no-login, account-based or restricted identity. Public no-login items inside the paid brief are permitted by default and are agent-submitted through the browser by any Dropimus AI agent under standing authorization, without per-site or per-batch approval. Only an explicit prohibition, a CAPTCHA, or a restricted step pauses that item. Account-based items pause for you to sign in, handle codes, review and submit. Restricted identity items pause for you or an authorised representative to complete identity, declaration or restricted steps. A batch may mix scenarios and item statuses.',
    'Every sprint is ₦5,000 for 3 days in Nigeria, charged in NGN. Outside Nigeria the sprint is charged at the USD 4.00 anchor; prices shown in another currency are indicative conversions only, and your bank converts the USD charge and may add fees. The exact charge currency and amount are shown before you pay. For Job Search Sprint and Client Acquisition Sprint, the agent works through the full three-day sprint: research, screening or qualification, preparation and documented submission or outreach where permitted. Your dashboard shows the actual work counts and proof as they land. Submissions and outreach happen only on permitted routes covered by your authorisation and count only with a receipt or delivery record. Prepared work is never counted as submitted, restricted routes are not sold through ordinary checkout, and no submission or outreach count is guaranteed. The frozen scope, refund weights and supply snapshot freeze at purchase. When all four agent places are busy, checkout closes and no payment is taken while full. Renewal is a new sprint, manual, and unused time does not roll over.',
  ]],
  ['How the work runs', [
    'Job Search Sprint starts after payment and complete accepted brief. Scholarship Pursuit bundle work starts after payment and complete accepted brief. Client Acquisition Sprint has the strongest intake gate: exact service, ideal client, target market, concrete proof, pricing, authorised channel and exclusions must pass before the sprint starts. If the buyer cannot explain offer, price, ideal customer and proof, the sprint should not start. You choose the category, complete the brief, confirm the summary and pay the exact amount shown at checkout, ₦5,000 in Nigeria or USD 4.00 outside Nigeria. The 3-day clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Agents work requests in order and upload proof to your dashboard for confirmation.',
    'Stages: researched means found and recorded with source and date; screened or qualified means assessed against the brief; prepared means drafted and checked, not submitted; submitted means sent and counted only with a receipt; completed means window work finished and evidence recorded. Job Search Sprint: roles researched, screened for fit, tailored and prepared through the full sprint, permitted submissions shown with receipts. Client Acquisition Sprint: prospects researched, qualified and personalised outreach prepared through the full sprint, shown with delivery evidence and never counted as applications submitted. Scholarship Full Access + Preparation Workflows keeps its guaranteed minimum of 10 preparation workflows, permitted submissions shown with receipts. Existing Funding orders keep their frozen terms. Refund equals price multiplied by the sum of frozen stage weight times shortfall ratio against the frozen scope; submission and outreach counts depend on permitted routes and authorisation, so refunds are assessed on the controllable work; no controllable work means full refund.',
    'Agents submit public no-login work by default under your authorisation, through the browser. Only an explicit prohibition stops a public route, and it is replaced. Restricted routes are staged until you complete the employer-required step, and nothing counts as submitted until a receipt is verified. CAPTCHA, account, signing, spending, legal or outside-brief steps pause for your decision. No money decision is made for you.',
    'Evidence of work done, approvals, files and action tracking live in your dashboard. Email only notifies you that something needs your attention or that new evidence is ready. Proof itself is not sent by email.',
  ]],
  ['No result is guaranteed', [
    'Dropimus promises execution of the agreed work and visibility of what happened, not outcomes controlled by third parties. No AI agent can promise a job, interview, grant, scholarship, client, revenue, token or reward. Anyone who promises you those is lying to you.',
    'Grant and scholarship decisions belong to the funder. Hiring decisions belong to the employer.',
  ]],
  ['Your responsibilities', [
    'Give true information and real documents. We will not invent experience, credentials, transcripts, traction, documents or history, and we will stop work that asks us to.',
    'Never give Dropimus, or anyone, your seed phrase or private key. We will never ask for them. Existing paid orders in a closed category keep their fulfilment and refund rights.',
    'For Client Acquisition Sprint, hunting does not begin until the strongest intake gate passes: exact service, ideal client, target market, concrete proof, pricing, authorised channel and exclusions. One offer, one ideal client and one authorised channel are worked per scope. No spam blasts, no bought lists.',
    'External fees are never included: application fees, exam fees, gas and similar costs are paid by you, only with your approval.',
  ]],
  ['Payments and refunds', [
    'Checkout is handled by Bachs. Dropimus does not see or store your card details. Payment counts only when Bachs verifies it to us.',
    'Full refund if we cannot start your sprint, if you were charged twice for the same order, or if a payment error took money for an order that never queued. If controllable work falls short of the frozen scope, refund equals the price you paid, in the currency charged, multiplied by the sum of each frozen stage refund weight times its shortfall ratio. Submission counts depend on permitted routes and authorisation, so low public supply alone never triggers or blocks a refund; the controllable work does.',
    'If you cancel before work starts, we refund the sprint. Once work is done, the sprint is not refundable because the result disappointed you: the execution was the product. The shortfall refund formula above still applies if controllable work falls short of the frozen scope or we fail to show evidence.',
    'Refund requests: contact@dropimus.com with your order id. Approved refunds go back through Bachs to the original payment method. A chargeback pauses your window while it is resolved.',
  ]],
  ['Your dashboard account', [
    'After payment, a create-password link is emailed through Brevo to the address you paid with. Keep that email account secure: it controls password creation and login codes. Tell us immediately if you think someone else has access.',
    'You can stop future work by emailing us or pausing the scope where the dashboard offers it. Stopping does not undo work already submitted or completed.',
    'Each batch chain includes up to 3 revision rounds. Your dashboard shows how many remain. After the third rejection work pauses until you reset the scope, so revisions stay focused instead of looping.',
    'Restricted-step decisions are yours. Desk override is emergency only, requires a recorded reason, and is labelled as an override in the record, never as your approval.',
  ]],
  ['Limits and changes', [
    'To the extent the law allows, our liability for a window is capped at the amount you paid for that window. Nothing in these terms removes rights you have under consumer law.',
    'We may update these terms. The terms that apply to your window are the ones shown when you paid. Material changes apply to new windows only.',
    'Questions about these terms: contact@dropimus.com.',
  ]],
]

const PRIVACY_SECTIONS: [string, string[]][] = [
  ['What we collect', [
    'Intake and input-pack answers: your name, email, selected scope, the execution you are buying, your starting point, pace and the scope-specific pack you supply once. Scholarship work may use the profile and documents you supply once across multiple applications in your paid scope. Grant work may use your project or business profile and budgets. Order records: execution category, scope, price, payment status and order id. Dashboard records: batches prepared, submitted and completed, your restricted-step decisions, evidence and files, action tracking.',
    'Account records: your email, a salted hash of your password (never the password itself), login sessions and login codes stored as hashes. Payment card details are never collected by Dropimus; Bachs handles checkout.',
    'Technical records: IP address for rate limiting and security, browser storage for your promo code and, in the same tab only, your order status token.',
  ]],
  ['Why we use it', [
    'To run your operating window: research, prepare, submit permitted public no-login work under standing authorization, pause for restricted steps, show evidence, and notify you sparingly when a decision is needed or evidence lands.',
    'To secure accounts, prevent fraud and abuse, verify payments, and keep records we are legally required to keep. We do not sell your information. We do not use it for advertising.',
  ]],
  ['Who processes it', [
    'Bachs processes payments. Brevo sends transactional email: order confirmation, create-password link, login codes and dashboard notifications. Cloudflare hosts the site, worker and database.',
    'Intake answers stay with Dropimus: the guided intake builds the agent brief directly and you confirm the summary before paying. No third-party service parses your intake. Do not put seed phrases, private keys, passwords or card details in intake answers. We never need them.',
    'AI agents working your scope see only the brief and documents linked to that order, under standing authorization and confidentiality acknowledgement. An approved external operator may process only the minimum linked material under confidentiality and no-reuse rules; a referral alone grants no document access. Operator reporting is redacted to order, category, status, counts and money, never customer identity, briefs, documents or evidence content. Only material needed for work inside your brief is shared with employers, funders, schools or prospects. Restricted steps pause for you. Never share passwords, OTPs, recovery codes, seed phrases or private keys; Dropimus does not collect or store them.',
  ]],
  ['Cookies and storage', [
    'A secure, HttpOnly session cookie keeps you logged in to your dashboard and, for our team, the Desk. Your browser may store a promo code and your order status token for the tab session. No advertising or cross-site tracking cookies.',
  ]],
  ['Retention and your rights', [
    'Retention: incomplete uploads up to 1 day, quarantined files up to 7 days, input documents up to 90 days after completion, evidence up to 365 days after completion, audit and consent records up to 730 days. Payment, tax, refund, dispute and legal records may be kept longer and are reviewed before deletion. Backup copies expire under provider backup retention and are not promised as instantly erased. Login codes expire in 10 minutes. Create-password links expire in 72 hours and work once.',
    'In Account you can request export, correction or deletion and revoke document-access consent. Revoking document access blocks future agent document downloads and releases agent claims. You can also email contact@dropimus.com from the email on your account. Deleting account data ends dashboard access; records we must keep by law are kept for that purpose only, and you will be told what was kept and why.',
  ]],
  ['Security and changes', [
    'Passwords are salted and hashed, session and setup tokens are stored as hashes, payment is verified by signed webhook, documents are private and per-order, uploads are type and signature checked with quarantine for dangerous files, and AI agent access is per-agent credential, task-scoped, confidentiality-acknowledged and audit-logged. Upload scanning is basic signature checking, not a full antivirus guarantee. No system is perfect: use a unique password and protect your email account.',
    'We may update this policy. Material changes will be shown on this page before they apply to new windows. Questions: contact@dropimus.com.',
  ]],
]

const REFUND_SECTIONS: [string, string[]][] = [
  ['The short version', [
    'Work we control, or a refund. Submission and outreach counts depend on permitted routes and authorisation, so low public supply alone never triggers or blocks a refund. The controllable work does. No result is guaranteed: a disappointing outcome is not a refund reason when the agreed execution was delivered and shown.',
  ]],
  ['Execution sprints', [
    'Full refund if we cannot start your sprint, if you were charged twice for the same order, or if a payment error took money for an order that never queued. Cancel before work starts and we refund the sprint.',
    'If controllable work falls short of the frozen scope, refund equals the price you paid, in the currency charged, multiplied by the sum of each frozen stage refund weight times its shortfall ratio. No controllable work delivered means a full refund. The frozen scope and refund weights freeze at purchase; actual work counts and proof are shown in your dashboard.',
  ]],
  ['Scholarship database CSV', [
    'If paid download access cannot be activated, contact contact@dropimus.com and we will sort it out for you. No change-of-mind refund after the CSV has been downloaded: the file is personal, watermarked and already in your hands. See the CSV licence at dropimus.com/csv-licence.',
  ]],
  ['Database plus Preparation and upgrades', [
    'The Scholarship Pursuit database bundle uses direct payment first, then brief in dashboard. The standalone sprint is closed to new purchases and renewals; existing paid orders keep fulfilment and refund rights. If fewer than 10 qualifying preparation workflows can be found after a complete brief and agreed widening, choose a reduced scope with a proportional refund or a full refund before application work starts.',
    'Bundle refund equals the price paid multiplied by (0.1 times researched shortfall over 10, plus 0.1 times screened shortfall over 10, plus 0.8 times prepared shortfall over 10). One material hard error is corrected or replaced. Upgrades follow the same rule on the upgrade amount.',
  ]],
  ['How to ask', [
    'Email contact@dropimus.com from the email you paid with, with your order reference. Approved refunds go back through Bachs to the original payment method, in the currency charged. Partner commission is clawed back on a refunded order. A chargeback pauses your window while it is resolved.',
    'Dropimus does not publish a response-time SLA yet. Sending the order reference first time is the fastest route to a decision.',
  ]],
]

const CSV_LICENCE_SECTIONS: [string, string[]][] = [
  ['What you are buying', [
    `A personal copy of the scholarship database snapshot dated 30 December 2026: ${shippedRoutesLabel} non-closed labelled routes, ${verifiedShippedLabel} verified, with the strict core count shown live on the scholarships page. The CSV is emailed once after payment, every row carries a personal watermark tied to your buyer email and order, and the signed download link stays valid for 90 days while access is active.`,
  ]],
  ['Personal use only', [
    'Use the file for your own scholarship search and applications. You may sort, filter and annotate your copy for yourself.',
    'No resale, no redistribution, no public posting, no sharing the file or your download link, no login sharing, no scraping Dropimus to rebuild the dataset, and no republishing it as a competing list, free or paid. The watermark identifies the buyer copy if a file leaks.',
  ]],
  ['Updates and accuracy', [
    'This is a dated snapshot, not a live feed. Routes close, deadlines move and funders change terms after the snapshot date. Confirm eligibility, funding and the deadline on the official programme page before you apply. How the counts and labels are built, and their limits, is set out at dropimus.com/data-methodology.',
    'If a record is wrong, email contact@dropimus.com with the programme name and what is wrong. Corrections improve later snapshots; they do not create a refund on their own. Refund rules are at dropimus.com/refunds.',
  ]],
  ['Access ending', [
    'When the 90 days end, the signed link stops working. Your downloaded copy stays yours for personal use under this licence. Buying again buys the then-current snapshot, not a promise that any route is still open.',
  ]],
]

const METHODOLOGY_SECTIONS: [string, string[]][] = [
  ['The snapshot, exactly', [
    `Snapshot date 30 December 2026. Source inventory ${inventoryTotalLabel} scholarship records. Closed-flagged records excluded: ${closedExcludedLabel}. Shipped to buyers: ${shippedRoutesLabel} non-closed labelled routes. Of those, ${verifiedShippedLabel} are verified. The strict core count is displayed once, from the live offer API on the scholarships page, so there is never a second hardcoded figure to disagree with it.`,
    'Non-closed means not flagged closed in the snapshot. It does not mean every route is open today, accepting applications today, or right for you. Always confirm on the official page.',
  ]],
  ['What strict core means', [
    'Strict core is the clean subset: routes that pass the strict screen on funding and classification in the snapshot, with conditional, partial and signal-only rows never labelled strict. It is a quality screen, not a promise of eligibility, a future deadline or an account-free application. Most strict core routes still need an account or portal, and most carry no exact deadline date in the snapshot: the live breakdown sits beside the count on the scholarships page.',
  ]],
  ['Tiers and labels', [
    'Every route carries a funding tier and a verification label, and the two are never blended. Verified means checked against a source in the snapshot build. Unverified and signal-only rows are labelled as such and stay in the file because a labelled lead can still be worth checking, but they are not presented as verified or strict. Broader, conditional, partial and unclassified tiers are named plainly so you can filter down to the strict core or search wide, knowing which you are doing.',
  ]],
  ['Limits, stated plainly', [
    'Deadlines: many routes state a window, a recurring cycle or no exact date. No countdown is shown without an exact date, and alerts only fire for saved routes with one. Eligibility: Nigerian, open-international and check-official labels come from the snapshot text, and your citizenship, level, field, grades, language proof and budget decide the real fit. That is what the dashboard brief and eligibility screen check after direct payment, with refund protection if fewer than 10 qualify.',
    `Supply: public no-login application routes are a small slice of the database. That is why documented preparation work is the promise, with permitted submissions shown by receipt when they happen. Counts from other Dropimus inventory work are never blended into the shipped ${shippedRoutesLabel}.`,
  ]],
]

const LEGAL_PAGES = {
  privacy: { kicker: 'Privacy policy', title: <>Privacy, by<br /><em>design.</em></>, intro: 'What Dropimus collects when you hire an AI agent, why, who processes it, and the rights you keep. Last updated 30 December 2026.', sections: PRIVACY_SECTIONS },
  terms: { kicker: 'Terms of service', title: <>Clear terms for<br /><em>clear work.</em></>, intro: 'The basis on which Dropimus runs scope-led execution: two flagship sprints, Scholarship Pursuit database + bundle, Grant paused for new purchases, standing authorization for permitted public no-login work, restricted steps paused, evidence in your dashboard, no guaranteed results. Last updated 1 January 2027.', sections: TERMS_SECTIONS },
  refunds: { kicker: 'Refund policy', title: <>Work we control,<br /><em>or a refund.</em></>, intro: 'One refund rule for sprints, the scholarship CSV, preparation bundles and upgrades. Refunds are assessed on controllable work. Last updated 1 January 2027.', sections: REFUND_SECTIONS },
  'csv-licence': { kicker: 'CSV licence', title: <>Your copy.<br /><em>Personal use.</em></>, intro: 'What the scholarship database CSV licence allows, what it does not, and what a dated snapshot can and cannot promise. Last updated 1 January 2027.', sections: CSV_LICENCE_SECTIONS },
  'data-methodology': { kicker: 'Data methodology', title: <>What the count<br /><em>means, exactly.</em></>, intro: `${shippedRoutesLabel} non-closed routes, ${verifiedShippedLabel} verified, one live strict core count. How the snapshot, tiers and labels are built, and their limits. Snapshot 30 December 2026.`, sections: METHODOLOGY_SECTIONS },
} as const

type LegalPageType = keyof typeof LEGAL_PAGES

function LegalPage({ type }: { type: LegalPageType }) {
  const page = LEGAL_PAGES[type]
  return (
    <RouteShell>
      <main className="route-main legal"><p className="route-kicker">{page.kicker}</p>
        <h1>{page.title}</h1>
        <p className="route-intro">{page.intro}</p>
        <div className="legal-copy">
          {page.sections.map(([heading, paragraphs]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              {paragraphs.map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
            </section>
          ))}
          <p className="legal-crosslinks">See also: <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/refunds">Refunds</a> · <a href="/csv-licence">CSV licence</a> · <a href="/data-methodology">Data methodology</a> · <a href="/contact">Contact</a></p>
        </div>
      </main>
    </RouteShell>
  )
}

export default App
