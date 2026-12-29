import { useEffect, useState, type ReactNode } from 'react'
import { DeskRouter } from './desk'
import { ExecutionsPage } from './executions'
import { Mark } from './logo'
import { CustomSelect } from './custom-select'

function App() {
  const path = window.location.pathname
  const host = window.location.hostname
  if (host === 'desk.dropimus.com') { document.title = 'Dropimus Desk'; return <DeskRouter /> }
  if (host === 'app.dropimus.com') {
    document.title = 'Dropimus Dashboard'
    if (path === '/outcomes/status') window.history.replaceState(null, '', `/#/dashboard/marketplace/status${window.location.search}`)
    else if (['/terms', '/privacy', '/contact'].includes(path) || path === '/executions' || path.startsWith('/executions/') || path === '/executions' || path.startsWith('/outcomes/')) window.location.replace(`https://dropimus.com${path === '/executions' || path === '/outcomes/' ? '/executions' : path.startsWith('/outcomes/') ? `/executions/${path.slice('/outcomes/'.length)}` : path}${window.location.search}`)
    else if (path === '/setup') window.history.replaceState(null, '', `/#/setup${window.location.search}`)
    return <ExecutionsPage mode="dashboard" />
  }
  if (path === '/desk' || path.startsWith('/invoice/')) return <DeskRouter />
  if (path === '/privacy' || path === '/terms') return <LegalPage type={path.slice(1) as 'privacy' | 'terms'} />
  if (path === '/contact') return <ContactPage />
  /* Landing does the landing job. Executions live at canonical
     /executions and /executions/<slug>. Legacy /executions redirects in
     the Worker, preserving query attribution. */
  if (path === '/outcomes/status') {
    /* Bachs success/cancel landing: no hash fragment in provider URLs.
       Move id/token into the hash route the status page reads. */
    const q = window.location.search
    window.history.replaceState(null, '', `/executions/#/status${q}`)
    return <ExecutionsPage />
  }
  if (path === '/executions' || path === '/executions/' || path.startsWith('/executions/') || path === '/executions' || path === '/outcomes/' || path.startsWith('/outcomes/')) return <ExecutionsPage />
  if (path === '/' || path === '') return <ExecutionsPage mode="landing" />
  return <NotFoundPage />
}

function NotFoundPage() {
  return (
    <RouteShell>
      <main className="route-main">
        <h1>That page<br /><em>is not here.</em></h1>
        <p className="route-intro">The link may be old or mistyped. The five executions live on the executions page.</p>
        <p><a className="button button-dark" href="/executions/">See the five AI agents</a></p>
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
        <a className="brand" href="/" aria-label="Dropimus home"><Mark tone="light" /><span className="brand-word">Dropimus<small>EXECUTIONS</small></span></a>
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
      <footer className="route-footer"><span>Dropimus · Buy execution. Approve the work.</span><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:contact@dropimus.com">contact@dropimus.com</a></footer>
    </div>
  )
}

function ContactPage() {
  const [agent, setAgent] = useState('')
  const [windowChoice, setWindowChoice] = useState('7 days')
  return (
    <RouteShell>
      <main className="route-main">
        <p className="route-kicker">Contact Dropimus</p>
        <h1>Tell us what you are<br /><em>pursuing.</em></h1>
        <p className="route-intro">Tell us what execution you need over the next period. We will point you to the right AI agent, or say plainly if none fits. Capacity is limited to five active windows, so a clear input pack matters.</p>
        <div className="contact-grid">
          <aside className="contact-card">
            <h2>Before you write</h2>
            <p><strong>Five AI agents:</strong> Career Applications, Scholarship, Grant, Client Pipeline and Airdrop.</p>
            <p><strong>Windows:</strong> 7, 14 or 30 days. Caps are cumulative ceilings, not quotas. Renewal is manual and unused time or cap does not roll over.</p>
            <p><strong>Approval:</strong> nothing sends in your name until you approve the exact batch in your dashboard.</p>
            <p><strong>Never send:</strong> seed phrases, private keys, passwords, one-time codes or card details.</p>
          </aside>
          <form className="contact-form" action="mailto:contact@dropimus.com" method="post" encType="text/plain">
            <label>Full name<input name="full_name" required autoComplete="name" /></label>
            <label>Email<input type="email" name="email" required autoComplete="email" /></label>
            <CustomSelect label="AI Agent" name="ai_agent" required value={agent} onChange={setAgent} options={['Career Applications AI Agent','Scholarship AI Agent','Grant AI Agent','Client Pipeline AI Agent','Airdrop AI Agent','Not sure yet'].map((label) => ({ value: label, label }))} />
            <CustomSelect label="Window" name="window" required value={windowChoice} onChange={setWindowChoice} options={['7 days','14 days','30 days','Not sure yet'].map((label) => ({ value: label, label }))} />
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
    'Dropimus sells AI agent execution over a paid operating window, not software access and not a guaranteed result. The five AI agents are Career Applications AI Agent, Scholarship AI Agent, Grant AI Agent, Client Pipeline AI Agent and Airdrop AI Agent.',
    'Scholarship AI Agent is personal education funding: you supply your profile and documents once, and multiple eligible scholarships can be prepared, approved, submitted and tracked. Grant AI Agent is project, business or nonprofit funding, not personal study funding.',
    'Choose 7, 14 or 30 days. Seven-day prices are Career Applications NGN 5,000, Airdrop NGN 6,500, Scholarship NGN 7,500, Grant NGN 10,000 and Client Pipeline NGN 6,500. Fourteen-day prices are NGN 9,000, NGN 12,000, NGN 13,500, NGN 18,000 and NGN 12,000 in the same order. Thirty-day prices are NGN 15,000, NGN 20,000, NGN 22,500, NGN 30,000 and NGN 20,000. Other countries see a USD anchor at checkout. Renewal is manual. We never auto-charge you, and unused time or cap does not roll over.',
  ]],
  ['How the work runs', [
    'You answer the intake, complete the input pack, choose 7, 14 or 30 days, confirm the summary, and pay. Work cannot start until the input pack is complete. Your window starts when payment is verified by our payment provider, not when you click pay. Capacity is capped at five active windows, two Client Pipeline windows and two combined Scholarship and Grant windows.',
    'Caps are cumulative ceilings, not quotas. Career: 100 researched, 60 screened, 20 prepared in 7 days, scaling to 200/120/40 in 14 days and 400/240/80 in 30 days. Scholarship: 15 researched, 5 screened, 3 prepared, scaling to 30/10/6 and 60/20/12. Grant: 10 researched, 3 screened, 2 prepared, scaling to 20/6/4 and 40/12/8. Client Pipeline: 25 researched, 10 reviewed, 10 initial outreach and 10 follow-ups, scaling to 50/20/20/20 and 100/40/40/40. Airdrop: one public wallet, 10 programmes and 21 monitoring batches in 7 days, 42 batches in 14 days, and 20 programmes with 90 batches in 30 days. If eligible supply, documents or timely approval are missing, the AI agent reports the shortage instead of filling the cap with junk.',
    'Your AI agent prepares work in batches. Nothing sends in your name, and no money decision is made for you, until you approve that batch in your dashboard at app.dropimus.com. If you do not approve, that batch does not go out.',
    'Evidence of work done, approvals, files and action tracking live in your dashboard. Email only notifies you that something needs your attention or that new evidence is ready. Proof itself is not sent by email.',
  ]],
  ['No result is guaranteed', [
    'We guarantee the work and the evidence, never the result. No AI agent can promise a job, interview, grant, scholarship, client, revenue, airdrop, token or reward. Anyone who promises you those is lying to you.',
    'Airdrop points are worth zero until a reward is actually paid to your wallet. Grant and scholarship decisions belong to the funder. Hiring decisions belong to the employer.',
  ]],
  ['Your responsibilities', [
    'Give true information and real documents. We will not invent experience, credentials, transcripts, traction, documents or history, and we will stop work that asks us to.',
    'For Airdrop AI Agent, give a public wallet address only. Never give Dropimus, or anyone, your seed phrase or private key. We will never ask for them. No Sybil farming, no breaking programme rules, and nothing is signed or spent without your approval. Gas and any programme costs are yours and need your approval first.',
    'For Client Pipeline AI Agent, one offer, one ideal client and one channel are worked per window. Outreach goes only to people with a real reason to hear from you, in batches you approve. No spam blasts, no bought lists.',
    'External fees are never included: application fees, exam fees, gas and similar costs are paid by you, only with your approval.',
  ]],
  ['Payments and refunds', [
    'Checkout is handled by Bachs. Dropimus does not see or store your card details. Payment counts only when Bachs verifies it to us.',
    'Full refund if we cannot start your window, if you were charged twice for the same order, or if a payment error took money for an order that never queued.',
    'If you cancel before the first batch is prepared, we refund the window. Once batches are prepared and approved and work is done, the window is not refundable because the result disappointed you: the execution was the product. If we fail to do the work or fail to show evidence, tell us and we will make it right or refund the unused part.',
    'Refund requests: contact@dropimus.com with your order id. Approved refunds go back through Bachs to the original payment method. A chargeback pauses your window while it is resolved.',
  ]],
  ['Your dashboard account', [
    'After payment, a create-password link is emailed through Brevo to the address you paid with. Keep that email account secure: it controls password creation and login codes. Tell us immediately if you think someone else has access.',
    'You can stop future batches at any time by rejecting them or emailing us. Stopping does not undo work already approved and sent.',
    'Each batch chain includes up to 3 revision rounds. Your dashboard shows how many remain. After the third rejection work pauses until you reset the scope, so revisions stay focused instead of looping.',
    'Approval is yours. Desk override is emergency only, requires a recorded reason, and is labelled as an override in the record, never as your approval.',
  ]],
  ['Limits and changes', [
    'To the extent the law allows, our liability for a window is capped at the amount you paid for that window. Nothing in these terms removes rights you have under consumer law.',
    'We may update these terms. The terms that apply to your window are the ones shown when you paid. Material changes apply to new windows only.',
    'Questions about these terms: contact@dropimus.com.',
  ]],
]

const PRIVACY_SECTIONS: [string, string[]][] = [
  ['What we collect', [
    'Intake and input-pack answers: your name, email, selected window, the execution you are buying, your starting point, pace and the AI-agent-specific pack you supply once. Scholarship work may use the profile and documents you supply once across multiple applications you approve. Grant work may use your project or business profile and budgets. Airdrop work uses a public wallet address only. Order records: AI agent, price, payment status and order id. Dashboard records: batches prepared, your approvals and rejections, evidence and files, action tracking.',
    'Account records: your email, a salted hash of your password (never the password itself), login sessions and login codes stored as hashes. Payment card details are never collected by Dropimus; Bachs handles checkout.',
    'Technical records: IP address for rate limiting and security, browser storage for your promo code and, in the same tab only, your order status token.',
  ]],
  ['Why we use it', [
    'To run your operating window: prepare batches, get your approval, do the approved work, show you evidence, and notify you by email when approval is needed or evidence lands.',
    'To secure accounts, prevent fraud and abuse, verify payments, and keep records we are legally required to keep. We do not sell your information. We do not use it for advertising.',
  ]],
  ['Who processes it', [
    'Bachs processes payments. Brevo sends transactional email: order confirmation, create-password link, login codes and dashboard notifications. Cloudflare hosts the site, worker and database.',
    'Intake answers stay with Dropimus: the guided intake builds your AI agent brief directly and you confirm the summary before paying. No third-party service parses your intake. Do not put seed phrases, private keys, passwords or card details in intake answers. We never need them.',
    'AI agents working your window see the brief and evidence they need for your order, under the approval gate. Nothing is shared with employers, funders, schools or prospects except what you approve in a batch.',
  ]],
  ['Cookies and storage', [
    'A secure, HttpOnly session cookie keeps you logged in to your dashboard and, for our team, the Desk. Your browser may store a promo code and your order status token for the tab session. No advertising or cross-site tracking cookies.',
  ]],
  ['Retention and your rights', [
    'Order, approval and evidence records are kept while your account exists and as long as needed for payment, tax and dispute records. Login codes expire in 10 minutes. Create-password links expire in 72 hours and work once.',
    'You can ask for a copy of your information, correction, or deletion by emailing contact@dropimus.com from the email on your account. Deleting account data ends dashboard access; records we must keep by law are kept for that purpose only.',
  ]],
  ['Security and changes', [
    'Passwords are salted and hashed, session and setup tokens are stored as hashes, payment is verified by signed webhook, and AI agent access is per-agent credential with an approval gate. No system is perfect: use a unique password and protect your email account.',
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
          ? 'What Dropimus collects when you hire an AI agent, why, who processes it, and the rights you keep. Last updated 28 December 2026.'
          : 'The basis on which Dropimus runs AI agent windows: five executions, approval before anything sends, evidence in your dashboard, no guaranteed results. Last updated 28 December 2026.'}</p>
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
