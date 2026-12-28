import type { ReactNode } from 'react'
import { DeskRouter } from './desk'
import { OutcomesPage } from './outcomes'
import { Mark } from './logo'

function App() {
  const path = window.location.pathname
  const host = window.location.hostname
  if (host === 'desk.dropimus.com') { document.title = 'Dropimus Desk'; return <DeskRouter /> }
  if (host === 'app.dropimus.com') { document.title = 'Dropimus Dashboard'; return <OutcomesPage mode="dashboard" /> }
  if (path === '/desk' || path.startsWith('/invoice/')) return <DeskRouter />
  if (path === '/privacy' || path === '/terms') return <LegalPage type={path.slice(1) as 'privacy' | 'terms'} />
  if (path === '/contact') return <ContactPage />
  /* Landing does the landing job: story, demo, CTA. The catalog of
     outcomes being sold lives on /outcomes/ (Victor, 27 Dec). */
  if (path === '/outcomes' || path === '/outcomes/') return <OutcomesPage />
  return <OutcomesPage mode="landing" />
}

function RouteShell({ children }: { children: ReactNode }) {
  return (
    <div className="route-shell">
      <header className="route-nav">
        <a className="brand" href="/"><Mark /><span className="brand-word">Dropimus<small>OUTCOMES</small></span></a>
        <a className="text-link" href="/">Back to home</a>
      </header>
      {children}
      <footer className="route-footer">Dropimus · Buy the outcome. Approve the work.</footer>
    </div>
  )
}

function ContactPage() {
  return (
    <RouteShell>
      <main className="route-main">

        <h1>Tell us what you are<br /><em>pursuing.</em></h1>
        <p className="route-intro">Tell us the outcome you want worked. We will point you to the right operator, or say plainly if none fits.</p>
        <form className="contact-form" action="mailto:contact@dropimus.com" method="post" encType="text/plain">
          <label>Full name<input name="full_name" required /></label>
          <label>Outcome you want<input name="outcome" required placeholder="Job applications, scholarship, grant, visa" /></label>
          <label>Email<input type="email" name="email" required /></label>
          <label>Where are you starting from?<input name="starting_point" placeholder="CV ready, profile ready, list ready" /></label>
          <label className="full-field">What should your operator work on?<textarea name="pursuit" rows={5} required /></label>
          <button className="button button-dark" type="submit">Send enquiry</button>
        </form>
        <p className="form-note">Submitted information is used only to respond to your enquiry. Read our <a href="/privacy">privacy policy</a>.</p>
      </main>
    </RouteShell>
  )
}

function LegalPage({ type }: { type: 'privacy' | 'terms' }) {
  const privacy = type === 'privacy'
  return (
    <RouteShell>
      <main className="route-main legal">

        <h1>{privacy ? <>Privacy, by<br /><em>design.</em></> : <>Clear terms for<br /><em>clear work.</em></>}</h1>
        <p className="route-intro">{privacy
          ? 'This page explains what information Dropimus may receive when you contact us and how we use it.'
          : 'These terms describe the basis on which Dropimus provides information and services through this website.'}</p>
        <div className="legal-copy">
          <h2>{privacy ? 'Information we receive' : 'Using this website'}</h2>
          <p>We collect information you choose to provide, such as your name, profile details, email address and the contents of your enquiry. We use it to understand your request and respond to you.</p>
          <h2>{privacy ? 'How we handle it' : 'Operator windows'}</h2>
          <p>We minimise access to enquiry information and do not sell it. Each operating window is governed by the terms shown before checkout, including scope, approval, evidence and renewal.</p>
          <h2>{privacy ? 'Questions' : 'Contact'}</h2>
          <p>For questions about this page, contact <a href="mailto:contact@dropimus.com">contact@dropimus.com</a>.</p>
        </div>
      </main>
    </RouteShell>
  )
}

export default App
