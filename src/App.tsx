import { useEffect, useState, type ReactNode } from 'react'
import { DeskRouter } from './desk'
import { ExecutionsPage } from './executions'
import { Mark } from './logo'
import { CustomSelect } from './custom-select'
import { EXECUTION_NAME_LIST } from './names'
import { DROPIMUS_PROMISE, DROPIMUS_PROMISE_DETAIL, PUBLIC_VOLUME_VALUE } from './positioning'

function App() {
  const path = window.location.pathname
  const host = window.location.hostname
  if (host === 'desk.dropimus.com') { document.title = 'Dropimus Desk'; return <DeskRouter /> }
  if (host === 'app.dropimus.com') {
    document.title = 'Dropimus Dashboard'
    if (path === '/outcomes/status') window.history.replaceState(null, '', `/#/dashboard/marketplace/status${window.location.search}`)
    else if (['/terms', '/privacy', '/contact'].includes(path) || path === '/executions' || path.startsWith('/executions/') || path === '/outcomes' || path.startsWith('/outcomes/')) window.location.replace(`https://dropimus.com${path === '/executions' || path === '/outcomes/' ? '/executions' : path.startsWith('/outcomes/') ? `/executions/${path.slice('/outcomes/'.length)}` : path}${window.location.search}`)
    else if (path === '/setup') window.history.replaceState(null, '', `/#/setup${window.location.search}`)
    return <ExecutionsPage mode="dashboard" />
  }
  if (path === '/desk' || path.startsWith('/invoice/')) return <DeskRouter />
  if (path === '/privacy' || path === '/terms') return <LegalPage type={path.slice(1) as 'privacy' | 'terms'} />
  if (path === '/contact') return <ContactPage />
  /* Landing does the landing job. Executions live at canonical
     /executions and /executions/<slug>. Legacy /outcomes redirects in
     the Worker, preserving query attribution. */
  if (path === '/outcomes/status') {
    /* Bachs success/cancel landing: no hash fragment in provider URLs.
       Move id/token into the hash route the status page reads. */
    const q = window.location.search
    window.history.replaceState(null, '', `/executions/#/status${q}`)
    return <ExecutionsPage />
  }
  if (path === '/executions' || path === '/executions/' || path.startsWith('/executions/') || path === '/outcomes' || path === '/outcomes/' || path.startsWith('/outcomes/')) return <ExecutionsPage />
  if (path === '/' || path === '') return <ExecutionsPage mode="landing" />
  return <NotFoundPage />
}

function NotFoundPage() {
  return (
    <RouteShell>
      <main className="route-main">
        <h1>That page<br /><em>is not here.</em></h1>
        <p className="route-intro">The link may be old or mistyped. The five executions live on the executions page.</p>
        <p><a className="button button-dark" href="/executions/">See the five execution categories</a></p>
      </main>
    </RouteShell>
  )
}

function RouteShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [mastheadScrolled, setMastheadScrolled] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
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
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKey)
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
        </nav>
      </header>
      {children}
      <footer className="route-footer"><span>Dropimus · You buy execution. We show the work.</span><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:contact@dropimus.com">contact@dropimus.com</a></footer>
    </div>
  )
}

function ContactPage() {
  const [agent, setAgent] = useState('')
  const [windowChoice, setWindowChoice] = useState('Discovery')
  return (
    <RouteShell>
      <main className="route-main">
        <p className="route-kicker">Contact Dropimus</p>
        <h1>Tell us what you are<br /><em>pursuing.</em></h1>
        <p className="route-intro"><strong>{DROPIMUS_PROMISE}</strong> {DROPIMUS_PROMISE_DETAIL} Tell us what execution you need over the next period. We will point you to the right category and scope, or say plainly if none fits. Capacity follows connected AI agents and their daily allocation, so a clear brief matters. You can buy multiple scopes when the queue allows it. The waitlist opens only on true overload: no payment and no guaranteed place.</p>
        <div className="contact-grid">
          <aside className="contact-card">
            <h2>Before you write</h2>
            <p><strong>Five execution categories:</strong> {EXECUTION_NAME_LIST.slice(0,4).join(', ')} and {EXECUTION_NAME_LIST[4]}.</p>
            <p><strong>Scopes:</strong> discovery, preparation, managed execution and monitoring are separate. Execution window and caps sit underneath. Caps are ceilings, not quotas.</p>
            <p><strong>Standing authorization:</strong> {PUBLIC_VOLUME_VALUE} Signing, spending, legal or outside-brief steps pause for you.</p>
            <p><strong>Never send:</strong> seed phrases, private keys, passwords, one-time codes or card details.</p>
          </aside>
          <form className="contact-form" action="mailto:contact@dropimus.com" method="post" encType="text/plain">
            <label>Full name<input name="full_name" required autoComplete="name" /></label>
            <label>Email<input type="email" name="email" required autoComplete="email" /></label>
            <CustomSelect label="Execution category" name="execution_category" required value={agent} onChange={setAgent} options={[...EXECUTION_NAME_LIST,'Not sure yet'].map((label) => ({ value: label, label }))} />
            <CustomSelect label="Scope" name="scope" required value={windowChoice} onChange={setWindowChoice} options={['Discovery','Preparation','Managed execution or monitoring','Custom quote','Not sure yet'].map((label) => ({ value: label, label }))} />
            <label className="full-field">Where are you starting from?<input name="starting_point" placeholder="CV ready, documents ready, offer ready, public wallet ready" /></label>
            <label className="full-field">What should your AI agent work on?<textarea name="pursuit" rows={6} required placeholder="Execution needed, deadline, constraints and what success would look like. No result is guaranteed." /></label>
            <button className="button button-dark" type="submit">Open email to send</button>
          </form>
        </div>
        <p className="form-note">This opens your email app addressed to contact@dropimus.com with your answers filled in. Nothing is sent until you press send there. Read our <a href="/privacy">privacy policy</a> and <a href="/terms">terms</a>.</p>
      </main>
    </RouteShell>
  )
}

const TERMS_SECTIONS: [string, string[]][] = [
  ['What Dropimus sells', [
    'Dropimus sells scope-led execution by AI agents, not software access and not a guaranteed result. The five execution categories are Job Search & Applications, Scholarship Pursuit, Funding & Grant Pursuit, Client Acquisition and Airdrop Eligibility & Monitoring. Discovery, preparation, managed execution and monitoring are separate scopes; the execution window and caps sit underneath.',
    'Scholarship Pursuit is personal education funding. Funding & Grant Pursuit is project, business or nonprofit funding, not personal study funding. Prepared work is not submitted work. Every application item is classified public no-login, account-based or restricted identity. Permitted public no-login items inside the paid brief may be agent-submitted under standing authorization only where destination terms permit it. Account-based items pause for you to sign in, handle codes, review and submit. Restricted identity items pause for you or an authorised representative to complete identity, declaration or restricted steps. A batch may mix scenarios and item statuses.',
    'Pilot discovery prices are Job Search Shortlist NGN 5,000, Scholarship Discovery NGN 5,000 and Client Prospect Discovery NGN 7,500. Preparation is a separate upsell. Grant Discovery is NGN 15,000; grant preparation is quoted at NGN 30,000 to NGN 50,000 for one straightforward application and custom for complex proposals. Airdrop monitoring is NGN 6,500, NGN 10,000 or NGN 18,000 by window. From-prices charge the base scope now; complexity is confirmed before work starts and any balance is quoted and agreed before work, never charged silently. Renewal applies only to renewable scopes, is manual, and unused time or cap does not roll over.',
  ]],
  ['How the work runs', [
    'You choose the outcome and scope, complete the brief, confirm the summary and pay. The execution clock starts only after payment is confirmed, required intake is complete, required documents are supplied, authorisation is confirmed and Dropimus accepts the brief as executable. Capacity is dynamic, based on connected eligible AI agents, daily allocation, active scopes and queue ETA. There is no fixed five-scope ceiling. Checkout closes only when the queue is truly overloaded, and the waitlist takes no payment and guarantees no place.',
    'Caps are maximum ceilings, not guaranteed quantities. Job Search Shortlist: up to 30 researched, 10 screened and 5 recommended. Scholarship Discovery: up to 15 researched, 5 screened and 3 prioritised. Client Prospect Discovery: 25 researched and up to 10 qualified. Grant Discovery: up to 10 researched and 3 screened. Preparation, managed outreach and monitoring caps are shown on the exact scope before checkout. If eligible supply is below the cap, Dropimus reports what was found and why other options did not qualify, offers extended search at no extra charge where more time is likely to help, and offers an appropriate partial refund or another clearly agreed remedy if the contracted work cannot reasonably be delivered.',
    'Some opportunities have public applications agents can submit directly. Agents prioritise and submit those in volume within your paid scope, with submitted work and proof visible in your dashboard. Account-based or restricted opportunities come later, only when your participation is genuinely necessary. No money decision is made for you. Account, signing, spending, legal or outside-brief steps pause for your decision.',
    'Evidence of work done, approvals, files and action tracking live in your dashboard. Email only notifies you that something needs your attention or that new evidence is ready. Proof itself is not sent by email.',
  ]],
  ['No result is guaranteed', [
    'Dropimus promises execution of the agreed work and visibility of what happened, not outcomes controlled by third parties. No AI agent can promise a job, interview, grant, scholarship, client, revenue, airdrop, token or reward. Anyone who promises you those is lying to you.',
    'Airdrop points are worth zero until a reward is actually paid to your wallet. Grant and scholarship decisions belong to the funder. Hiring decisions belong to the employer.',
  ]],
  ['Your responsibilities', [
    'Give true information and real documents. We will not invent experience, credentials, transcripts, traction, documents or history, and we will stop work that asks us to.',
    'For Airdrop Eligibility & Monitoring, give a public wallet address only. Never give Dropimus, or anyone, your seed phrase or private key. We will never ask for them. No Sybil farming, no breaking programme rules, and nothing is signed or spent without your approval. Gas and any programme costs are yours and need your approval first.',
    'For Client Acquisition, one offer, one ideal client and one authorised channel are worked per scope. Outreach goes only to people with a real reason to hear from you, in batches you approve. No spam blasts, no bought lists.',
    'External fees are never included: application fees, exam fees, gas and similar costs are paid by you, only with your approval.',
  ]],
  ['Payments and refunds', [
    'Checkout is handled by Bachs. Dropimus does not see or store your card details. Payment counts only when Bachs verifies it to us.',
    'Full refund if we cannot start your window, if you were charged twice for the same order, or if a payment error took money for an order that never queued.',
    'If you cancel before the first batch is prepared, we refund the window. Once batches are prepared, submitted or completed and work is done, the window is not refundable because the result disappointed you: the execution was the product. If we fail to do the work or fail to show evidence, tell us and we will make it right or refund the unused part.',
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
    'Intake and input-pack answers: your name, email, selected scope, the execution you are buying, your starting point, pace and the scope-specific pack you supply once. Scholarship work may use the profile and documents you supply once across multiple applications in your paid scope. Grant work may use your project or business profile and budgets. Airdrop work uses a public wallet address only. Order records: execution category, scope, price, payment status and order id. Dashboard records: batches prepared, submitted and completed, your restricted-step decisions, evidence and files, action tracking.',
    'Account records: your email, a salted hash of your password (never the password itself), login sessions and login codes stored as hashes. Payment card details are never collected by Dropimus; Bachs handles checkout.',
    'Technical records: IP address for rate limiting and security, browser storage for your promo code and, in the same tab only, your order status token.',
  ]],
  ['Why we use it', [
    'To run your operating window: research, prepare, submit permitted public no-login work under standing authorization, pause for restricted steps, show evidence, and notify you sparingly when a decision is needed or evidence lands.',
    'To secure accounts, prevent fraud and abuse, verify payments, and keep records we are legally required to keep. We do not sell your information. We do not use it for advertising.',
  ]],
  ['Who processes it', [
    'Bachs processes payments. Brevo sends transactional email: order confirmation, create-password link, login codes and dashboard notifications. Cloudflare hosts the site, worker and database.',
    'Intake answers stay with Dropimus: the guided intake builds your AI agent brief directly and you confirm the summary before paying. No third-party service parses your intake. Do not put seed phrases, private keys, passwords or card details in intake answers. We never need them.',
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

function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  const privacy = type === 'privacy'
  const sections = privacy ? PRIVACY_SECTIONS : TERMS_SECTIONS
  return (
    <RouteShell>
      <main className="route-main legal"><p className="route-kicker">{privacy ? 'Privacy policy' : 'Terms of service'}</p>
        <h1>{privacy ? <>Privacy, by<br /><em>design.</em></> : <>Clear terms for<br /><em>clear work.</em></>}</h1>
        <p className="route-intro">{privacy
          ? 'What Dropimus collects when you hire an AI agent, why, who processes it, and the rights you keep. Last updated 30 December 2026.'
          : 'The basis on which Dropimus runs scope-led execution: five execution categories, standing authorization for permitted public no-login work, restricted steps paused, evidence in your dashboard, no guaranteed results. Last updated 30 December 2026.'}</p>
        <div className="legal-copy">
          {sections.map(([heading, paragraphs]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              {paragraphs.map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
            </section>
          ))}
          <p>See also our <a href={privacy ? '/terms' : '/privacy'}>{privacy ? 'terms' : 'privacy policy'}</a>.</p>
        </div>
      </main>
    </RouteShell>
  )
}

export default App
