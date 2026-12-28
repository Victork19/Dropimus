import { useEffect, useMemo, useState, type FormEvent } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './outcomes.css'
import { Mark } from './logo'

gsap.registerPlugin(ScrollTrigger)

type Offer = {
  slug: string; rank: number; name: string; outcome: string; buyer: string; pain: string; scope: string
  pilotDisplay: string; depositDisplay: string; subDisplay: string; subNote: string
  included: string[]; notIncluded: string[]; proof: string[]; youSupply: string; alternative?: string; bundle: boolean
}

const OFFERS: Offer[] = [
  { slug: 'admissions', rank: 1, name: 'Admissions Push Pilot', outcome: 'Every unanswered parent enquiry is a lost seat. We follow up the list you already paid to acquire and push qualified parents to a school tour.', buyer: 'Private school proprietors and registrars', pain: 'A parent enquires, nobody follows up twice, and the child enrols at the school that replied. One empty seat is a full year of fees lost.', scope: '14 days · up to 100 parent enquiries', pilotDisplay: '₦15,000', depositDisplay: '₦7,500', subDisplay: '₦100,000 to ₦150,000', subNote: 'per month in admissions season', included: ['Enquiry list cleaned and segmented by class', '3 follow-up touches drafted for approval', 'Replies triaged daily', 'Tour invites sent and no-shows re-invited once', 'End-of-pilot proof pack'], notIncluded: ['Advertising or bought parent lists', 'Promising enrolments', 'Fee collection'], proof: ['Enquiries contacted', 'Replies received', 'Tours booked', 'Tours attended', 'Still-warm list with next action'], youSupply: 'Your enquiry list: parent name, contact, class sought, date of enquiry, and how it arrived.', alternative: 'A virtual assistant doing WhatsApp follow-up charges from ₦100,000 a month, and a follow-up automation build starts around ₦450,000. This pilot works your actual enquiry list for 14 days at a fixed ₦15,000.', bundle: true },
  { slug: 'fee-collection', rank: 2, name: 'Fee Collection Cycle Pilot', outcome: 'Unpaid fees are a cash-flow problem, not a screenshot problem. We turn the debtor list into a controlled follow-up and matching cycle.', buyer: 'Schools, associations, estates and cooperatives', pain: 'Term starts, half the fees are unpaid, staff chase parents, and screenshots may be fake.', scope: '21 days · up to 200 debtors', pilotDisplay: '₦15,000', depositDisplay: '₦7,500', subDisplay: '₦100,000 to ₦150,000', subNote: 'per month in term', included: ['Debtor list checked and cleaned', 'Polite reminder sequence drafted', 'Batches sent after approval', 'Payments matched to evidence', 'Receipts drafted for approval', 'Weekly unpaid list with next action'], notIncluded: ['Holding your money', 'Threatening messages', 'Marking anyone paid on a screenshot alone', 'Legal recovery'], proof: ['Reminders sent with dates', 'Payments matched with evidence', 'Receipts issued after approval', 'Unpaid list movement'], youSupply: 'Your debtor list: name, contact, amount owed, class or membership, and the payment account.', alternative: 'Recovery firms charge 10 to 25 percent of what they recover. On ₦2,000,000 recovered that is ₦200,000 to ₦500,000. This pilot is a fixed ₦15,000, and your money never passes through us.', bundle: true },
  { slug: 'delivery-recovery', rank: 3, name: 'Delivery Recovery Pilot', outcome: 'Every failed delivery burns fuel twice and creates another angry call. We recover the exceptions before they become returns.', buyer: 'Dispatch and courier company owners', pain: 'Failed deliveries, customers calling for updates, riders unreachable, and returns piling up.', scope: '14 days · one dispatch operation · up to 100 parcels a day', pilotDisplay: '₦15,000', depositDisplay: '₦7,500', subDisplay: '₦100,000 to ₦200,000', subNote: 'per month by parcel volume', included: ['Daily delivery sheet checked', 'Customer updates drafted by status', 'Failed-delivery reasons collected', 'Redelivery slots offered after approval', 'Daily exception summary'], notIncluded: ['Rider management', 'Inventing parcel locations', 'Refund promises', 'Handling cash-on-delivery money'], proof: ['Updates sent with dates', 'Customer replies', 'Failure reasons by category', 'Redeliveries booked', 'Failed-rate movement'], youSupply: 'One real daily delivery sheet. If the sheet is fiction, there is no sale.', alternative: 'Dispatch software with customer updates runs ₦15,000 to ₦120,000 a month, and your team still works the exceptions by hand. This pilot works the exceptions for you at a fixed ₦15,000.', bundle: false },
  { slug: 'document-chase', rank: 4, name: 'Month-End Document Chase', outcome: 'Every missing document pushes close later and keeps accountants chasing. We turn the month-end list into a visible completion cycle.', buyer: 'Accounting and bookkeeping firm partners', pain: 'Month-end close is blocked because clients have not sent invoices, bank statements, or receipts.', scope: 'One month-end cycle · up to 30 clients', pilotDisplay: '₦15,000', depositDisplay: '₦7,500', subDisplay: '₦100,000 to ₦250,000', subNote: 'per month by client count', included: ['Missing-document list checked', 'Escalating chases drafted for approval', 'Received documents logged', 'Weekly still-missing report'], notIncluded: ['Tax or accounting advice', 'Filing anything', 'Touching client bank accounts', 'Judging document correctness'], proof: ['Chases sent with dates', 'Documents received per client', 'Clients complete', 'Close-delay movement'], youSupply: 'The missing-document list per client, under an agreed confidentiality note.', alternative: 'Outsourced bookkeeping runs about ₦65,000 to ₦300,000 a month, and clients still ignore the document requests. This pilot chases the documents in at a fixed ₦15,000.', bundle: false },
  { slug: 'dead-list-revival', rank: 5, name: 'Dead List Revival', outcome: 'You already paid for these enquiries. We wake the list up and put booked calls back on the calendar.', buyer: 'Real estate, tours, clinics, training, and other high-ticket services', pain: 'Months of enquiries sit cold because the team is busy with today.', scope: '14 days · one dead list · up to 200 enquiries', pilotDisplay: '₦15,000', depositDisplay: '₦7,500', subDisplay: '₦50,000 to ₦100,000', subNote: 'per month for ongoing revival', included: ['List checked for consent and duplicates', 'Leads segmented by age and value', 'Personal revival message per lead', 'Replies triaged and calls booked'], notIncluded: ['Scraped or bought lists', 'Promising sales', 'Discounting in your name without approval'], proof: ['Messages sent with dates', 'Replies received', 'Calls booked', 'Warm list with next action'], youSupply: 'Your dead list: name, contact, original enquiry, and date.', alternative: 'Appointment setters charge ₦250,000 a month and up, or ₦15,000 to ₦60,000 per booked call. This pilot wakes 200 old enquiries at a fixed ₦15,000.', bundle: false },
]


const CONSUMER_OFFERS: Offer[] = [
  { slug: 'job-application-operator', rank: 0, name: 'Job Application Operator', outcome: 'Give your CV once. Your operator searches daily, tailors and applies, and tracks replies for the full operating window.', buyer: 'Job seekers who want volume without the daily grind', pain: 'Everyone applying manually stops. Forms eat hours, deadlines pass, momentum dies.', scope: '7 days operating window', pilotDisplay: '—', depositDisplay: '—', subDisplay: '—', subNote: 'per 7 day window, renew anytime', included: ['CV and profile set up once', 'Daily search matched to your target roles', 'Applications tailored and submitted in approved batches', 'Replies and interview invites tracked', 'Evidence of every submission'], notIncluded: ['Inventing experience or credentials', 'Applying outside your agreed target', 'Guaranteeing interviews or offers'], proof: ['Roles found and matched', 'Applications submitted with dates', 'Replies received', 'Interviews booked'], youSupply: 'Your CV, target roles, locations you accept, and anything an application must never claim.', bundle: false },
  { slug: 'scholarship-operator', rank: 0, name: 'Grant & Scholarship Hunter', outcome: 'Give your profile once. Your operator hunts grants and scholarships, checks eligibility, drafts and submits approved applications.', buyer: 'Students and founders chasing funded opportunities', pain: 'The money exists. Finding it, checking eligibility and finishing essays before deadlines is the whole job.', scope: '7 days operating window', pilotDisplay: '—', depositDisplay: '—', subDisplay: '—', subNote: 'per 7 day window, renew anytime', included: ['Profile and eligibility set up once', 'Daily hunt across grants, scholarships and fellowships', 'Essays and forms drafted for your approval', 'Deadlines tracked so nothing lapses', 'Evidence of every submission'], notIncluded: ['Applying where you are not eligible', 'Fabricating documents or results', 'Guaranteeing an award'], proof: ['Opportunities matched to your profile', 'Applications submitted with dates', 'Deadlines met', 'Responses received'], youSupply: 'Your profile, transcripts or company details where relevant, and the fields you want funded.', bundle: false },
  { slug: 'grant-hunter-operator', rank: 0, name: 'Opportunity Hunter', outcome: 'Give your objective once. Your operator hunts opportunities daily, evaluates fit, and executes approved submissions.', buyer: 'Anyone pursuing a goal that rewards persistence', pain: 'Opportunities reward the person who keeps showing up. Most people stop after the third form.', scope: '7 days operating window', pilotDisplay: '—', depositDisplay: '—', subDisplay: '—', subNote: 'per 7 day window, renew anytime', included: ['Objective and criteria set up once', 'Daily search across your opportunity field', 'Fit checked before anything is prepared', 'Approved submissions executed for you', 'Evidence of every action'], notIncluded: ['Spam applications with no fit', 'Spending your money without approval', 'Guaranteeing outcomes'], proof: ['Opportunities found and scored', 'Submissions made with dates', 'Responses received', 'Next actions queued'], youSupply: 'Your objective, your profile, and the boundaries your operator must respect.', bundle: false },
]

const BUNDLE = { slug: 'school-bundle', name: 'School bundle', outcome: 'Admissions in season. Fees in term. One operating rhythm across the year.', pilotDisplay: '₦15,000', depositDisplay: '₦7,500', subDisplay: '₦150,000 to ₦200,000', subNote: 'per month across the year' }
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '')
const api = (path: string) => API_BASE + path

function useMotion(hash: string) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let cleanupPointer: (() => void) | undefined
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.from('.hero-line span', { yPercent: 115, duration: .95, stagger: .1 })
        .from('.outcome-lede, .outcome-actions, .outcome-hero-points li', { y: 24, opacity: 0, duration: .75, stagger: .07 }, '-=.5')
        .from('.hero-console', { y: 56, opacity: 0, duration: .95 }, '-=.65')
        .from('.console-row', { x: 24, opacity: 0, duration: .5, stagger: .07 }, '-=.5')
      gsap.to('.hero-orb-a', { yPercent: 42, xPercent: -18, ease: 'none', scrollTrigger: { trigger: '.outcome-hero', start: 'top top', end: 'bottom top', scrub: 1 } })
      gsap.to('.hero-orb-b', { yPercent: -55, xPercent: 24, ease: 'none', scrollTrigger: { trigger: '.outcome-hero', start: 'top top', end: 'bottom top', scrub: 1 } })
      gsap.to('.hero-giant', { xPercent: -22, ease: 'none', scrollTrigger: { trigger: '.outcome-hero', start: 'top top', end: 'bottom top', scrub: 1 } })
      gsap.to('.hero-console', { y: -56, ease: 'none', scrollTrigger: { trigger: '.outcome-hero', start: 'top top', end: 'bottom top', scrub: 1 } })
      gsap.to('.outcome-hero-copy', { y: 48, opacity: .3, ease: 'none', scrollTrigger: { trigger: '.outcome-hero', start: 'top top', end: 'bottom top', scrub: 1 } })
      gsap.utils.toArray<HTMLElement>('.scroll-reveal').forEach((el) => {
        gsap.from(el, { y: 56, opacity: 0, duration: .95, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 86%' } })
      })
      gsap.utils.toArray<HTMLElement>('.outcome-card').forEach((card, i) => {
        gsap.from(card, { y: 90, opacity: 0, rotate: i % 2 ? .7 : -.7, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: card, start: 'top 92%' } })
        gsap.to(card.querySelector('.outcome-card-index'), { y: -14, ease: 'none', scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: 1 } })
      })
      gsap.fromTo('.how-progress i', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.outcome-steps', start: 'top 72%', end: 'bottom 45%', scrub: .6 } })
      gsap.utils.toArray<HTMLElement>('.outcome-step').forEach((step) => {
        gsap.from(step, { x: 70, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: step, start: 'top 84%' } })
      })
      gsap.to('.guardrail-giant', { xPercent: -18, ease: 'none', scrollTrigger: { trigger: '.outcome-guardrail', start: 'top bottom', end: 'bottom top', scrub: 1 } })
      const hero=document.querySelector<HTMLElement>('.outcome-hero'); const onMove=(e:PointerEvent)=>{ if(!hero) return; const r=hero.getBoundingClientRect(); hero.style.setProperty('--mx',String((e.clientX-r.left)/r.width-.5)); hero.style.setProperty('--my',String((e.clientY-r.top)/r.height-.5)) }; hero?.addEventListener('pointermove',onMove); cleanupPointer=()=>hero?.removeEventListener('pointermove',onMove)
      gsap.to('.scroll-progress i', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } })
    })
    return () => { cleanupPointer?.(); ctx.revert() }
  }, [hash])
}

/* Adaptive app bar contrast, Victor 27 Dec: white background behind the bar
   means black text, dark background means white text, always visible. The bar
   samples what is actually behind it on scroll and flips its theme. */
function useNavContrast() {
  const [onLight, setOnLight] = useState(false)
  useEffect(() => {
    let frame = 0
    const luminance = (color: string) => {
      const parts = color.match(/[\d.]+/g)?.map(Number) || []
      if (parts.length < 3 || (parts[3] !== undefined && parts[3] < 0.55)) return null
      const [r, g, b] = parts.slice(0, 3).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const sample = (x: number, y: number, nav: Element) => {
      for (const el of document.elementsFromPoint(x, y)) {
        if (nav.contains(el) || el.classList.contains('scroll-progress')) continue
        let node: Element | null = el
        while (node && node !== document.body) {
          const style = getComputedStyle(node)
          const lum = luminance(style.backgroundColor)
          if (lum !== null) return lum > 0.32
          /* Gradient sections (paper catalog) carry no background-color;
             read the gradient stops instead of falling through to the shell. */
          const stops = (style.backgroundImage.match(/rgba?\([^)]+\)/g) || [])
            .map(luminance).filter((v) => v !== null) as number[]
          if (stops.length) return stops.reduce((a, b) => a + b, 0) / stops.length > 0.32
          node = node.parentElement
        }
        return null
      }
      return null
    }
    const check = () => {
      frame = 0
      const nav = document.querySelector('.outcomes-nav')
      if (!nav) return
      const rect = nav.getBoundingClientRect()
      const y = rect.top + rect.height / 2
      const votes = [rect.left + 90, rect.left + rect.width / 2, rect.right - 90]
        .map((x) => sample(x, y, nav)).filter((v) => v !== null) as boolean[]
      if (votes.length) setOnLight(votes.filter(Boolean).length > votes.length / 2)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(check) }
    check()
    const timers = [120, 600].map((ms) => window.setTimeout(check, ms))
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.addEventListener('hashchange', schedule)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      timers.forEach((t) => window.clearTimeout(t))
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('hashchange', schedule)
    }
  }, [])
  return onLight
}

function OutcomeShell({ children }: { children: React.ReactNode }) {
  const navOnLight = useNavContrast()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return <div className="outcomes-shell"><div className="scroll-progress" aria-hidden="true"><i /></div>
    <header className={`nav outcomes-nav ${navOnLight ? 'nav-on-light' : 'nav-on-dark'} ${scrolled ? 'nav-scrolled' : ''} ${menuOpen ? 'nav-open' : ''}`}>
      <a className="brand" href="/" aria-label="Dropimus home"><Mark /><span>Dropimus</span></a>
      <button className="nav-menu-btn" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>{menuOpen ? 'Close' : 'Menu'}</button>
      <nav className="nav-links" aria-label="Outcomes navigation" onClick={() => setMenuOpen(false)}>
        <a href="/outcomes/">Operators</a>
        <a href="/#how">How it works</a>
        <a href="/#work">Work</a>
        <a href="/outcomes/#/status">My operator</a>
      </nav>
      <a className="nav-cta" href="/outcomes/">Choose an outcome</a>
    </header>
    {children}
    <footer className="outcomes-footer"><a className="brand" href="/"><Mark /><span>Dropimus</span></a><span>YOU BUY EXECUTION · WE SHOW THE WORK</span><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:bigvik.dev@gmail.com">Contact</a></footer>
  </div>
}

function path0(hash: string) { const p = hash.replace(/^#/, '').split('?')[0] || '/'; return p.startsWith('/outcome/') || p.startsWith('/start/') || p === '/status' || p === '/operator' ? p : 'home' }

export function OutcomesPage({ proof, mode = 'catalog' }: { proof?: React.ReactNode; mode?: 'landing' | 'catalog' } = {}) {
  const [hash, setHash] = useState(window.location.hash || '#/')
  const [offers, setOffers] = useState([...CONSUMER_OFFERS, ...OFFERS])
  const [bundle, setBundle] = useState(BUNDLE)
  const [currencyNote, setCurrencyNote] = useState('Prices in naira. Deposit is paid by direct checkout. Balance is due when your proof pack is delivered.')
  useEffect(() => { try { const promo = new URLSearchParams(window.location.search).get('promo') || new URLSearchParams(window.location.hash.split('?')[1] || '').get('promo'); if (promo) localStorage.setItem('vo_promo', promo.trim().toUpperCase().slice(0, 32)) } catch { /* storage unavailable */ } }, [])
  useEffect(() => { const onHash = () => setHash(window.location.hash || '#/'); window.addEventListener('hashchange', onHash); return () => window.removeEventListener('hashchange', onHash) }, [])
  useEffect(() => { fetch(api('/api/outcomes/offers')).then((r) => r.ok ? r.json() : null).then((data) => { if (!data) return; setCurrencyNote(data.note); if (Array.isArray(data.offers) && data.offers.length) setOffers((current) => { const incoming = data.offers as Partial<Offer>[]; const merged = current.map((offer) => { const inc = incoming.find((item) => item.slug === offer.slug) || {}; const clean = Object.fromEntries(Object.entries(inc).filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length))); return { ...offer, ...clean } }); return [...merged, ...incoming.filter((item) => !current.some((offer) => offer.slug === item.slug)) as Offer[]] }); setBundle((current) => ({ ...current, ...(data.bundle || {}) })) }).catch(() => undefined) }, [])
  const motionKey = path0(hash)
  useMotion(motionKey)
  useEffect(() => {
    const section = hash.match(/#(outcomes|how|work|clients|contact|demo|story|start)$/)?.[1]
    if (!section) return
    const timer = window.setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
    return () => window.clearTimeout(timer)
  }, [hash])
  const navigate = (next: string) => { window.location.hash = next }
  const path = hash.replace(/^#/, '').split('?')[0] || '/'
  const selected = offers.find((offer) => `/outcome/${offer.slug}` === path)
  let content: React.ReactNode
  if (path === '/status') content = <StatusPage onNavigate={navigate} />
  else if (path === '/operator') content = <OperatorPage />
  else if (path.startsWith('/start/')) { const slug = path.split('/')[2]; const offer = slug === 'school-bundle' ? { ...offers[0], ...bundle, slug: 'school-bundle' } : offers.find((o) => o.slug === slug); content = offer ? <StartPage offer={offer} currencyNote={currencyNote} onNavigate={navigate} /> : <CatalogPage offers={offers} bundle={bundle} onNavigate={navigate} /> }
  else if (selected) content = <DetailPage offer={selected} bundle={bundle} currencyNote={currencyNote} onNavigate={navigate} />
  else content = mode === 'landing' ? <LandingPage proof={proof} offers={offers} onNavigate={navigate} /> : <CatalogPage offers={offers} bundle={bundle} onNavigate={navigate} />
  return <OutcomeShell>{content}</OutcomeShell>
}

/* Deterministic geometric artwork, Kingfisher palette. No stock, no bird,
   no generated imagery: layered architectural forms, incomplete to complete. */
function HeroSculpture() {
  return <svg className="hero-sculpture" viewBox="0 0 560 440" role="img" aria-label="Abstract layered structure moving from incomplete to complete">
    <defs>
      <linearGradient id="hs-teal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#168B91" /><stop offset="1" stopColor="#0d4a4e" /></linearGradient>
      <linearGradient id="hs-burnt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e8764f" /><stop offset="1" stopColor="#D65A35" /></linearGradient>
      <linearGradient id="hs-chalk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F1EFE8" /><stop offset="1" stopColor="#c9c5b8" /></linearGradient>
    </defs>
    <circle cx="430" cy="96" r="58" fill="none" stroke="#82C9C1" strokeWidth="1.5" opacity=".7" />
    <circle cx="430" cy="96" r="34" fill="none" stroke="#82C9C1" strokeWidth="1" opacity=".45" />
    <polygon points="70,400 250,400 190,250 70,250" fill="url(#hs-teal)" opacity=".92" />
    <polygon points="190,250 250,400 330,400 280,250" fill="#0d4a4e" />
    <polygon points="70,250 190,250 280,250 160,150 70,150" fill="url(#hs-chalk)" />
    <polygon points="160,150 280,250 380,250 270,110" fill="url(#hs-burnt)" />
    <polygon points="270,110 380,250 470,250 360,110" fill="#111719" stroke="rgba(241,239,232,.35)" />
    <polygon points="360,110 470,250 520,190 430,60" fill="url(#hs-teal)" />
    <rect x="70" y="400" width="450" height="3" fill="#D65A35" />
    <rect x="70" y="416" width="180" height="2" fill="rgba(241,239,232,.35)" />
    <circle cx="430" cy="96" r="7" fill="#D65A35" />
  </svg>
}

function OperatorArt({ variant }: { variant: 'jobs' | 'grant' | 'opportunity' }) {
  if (variant === 'jobs') return <svg viewBox="0 0 480 360" role="img" aria-label="Layered application documents forming an ascending structure">
    <rect width="480" height="360" fill="#111719" />
    <circle cx="398" cy="64" r="42" fill="none" stroke="#82C9C1" opacity=".6" />
    <polygon points="70,300 250,300 210,150 70,150" fill="#F1EFE8" />
    <polygon points="210,150 250,300 330,300 300,150" fill="#c9c5b8" />
    <polygon points="120,150 300,150 360,84 190,84" fill="#168B91" />
    <polygon points="300,150 360,84 420,150 330,300" fill="#D65A35" opacity=".94" />
    <g stroke="#090B0D" strokeWidth="5" opacity=".75"><line x1="98" y1="196" x2="196" y2="196" /><line x1="98" y1="226" x2="210" y2="226" /><line x1="98" y1="256" x2="176" y2="256" /></g>
    <rect x="70" y="300" width="350" height="3" fill="#D65A35" />
  </svg>
  if (variant === 'grant') return <svg viewBox="0 0 480 360" role="img" aria-label="Sculptural arch representing access to funded opportunity">
    <rect width="480" height="360" fill="#0d4a4e" />
    <path d="M120 320 V190 A120 120 0 0 1 360 190 V320 H300 V190 A60 60 0 0 0 180 190 V320 Z" fill="#F1EFE8" />
    <path d="M180 320 V190 A60 60 0 0 1 300 190 V320 Z" fill="#111719" />
    <polygon points="240,96 330,150 240,204 150,150" fill="#D65A35" />
    <circle cx="240" cy="262" r="17" fill="#82C9C1" />
    <rect x="70" y="320" width="340" height="3" fill="#D65A35" />
    <g stroke="rgba(241,239,232,.4)"><line x1="70" y1="60" x2="150" y2="60" /><line x1="330" y1="60" x2="410" y2="60" /></g>
  </svg>
  return <svg viewBox="0 0 480 360" role="img" aria-label="Precision compass sculpture representing discovery">
    <rect width="480" height="360" fill="#111719" />
    <circle cx="240" cy="180" r="128" fill="none" stroke="rgba(241,239,232,.35)" strokeWidth="1.5" />
    <circle cx="240" cy="180" r="92" fill="none" stroke="#168B91" strokeWidth="2" />
    <polygon points="240,62 272,180 240,298 208,180" fill="#D65A35" />
    <polygon points="122,180 240,148 358,180 240,212" fill="#F1EFE8" opacity=".92" />
    <circle cx="240" cy="180" r="15" fill="#090B0D" stroke="#82C9C1" strokeWidth="3" />
    <g fill="#82C9C1"><circle cx="240" cy="40" r="4" /><circle cx="380" cy="180" r="4" /><circle cx="240" cy="320" r="4" /><circle cx="100" cy="180" r="4" /></g>
  </svg>
}

const OPERATOR_FOCUS: { slug: string; variant: 'jobs' | 'grant' | 'opportunity'; tag: string; title: React.ReactNode }[] = [
  { slug: 'job-application-operator', variant: 'jobs', tag: '01 · Careers', title: <>Job Application <em>Operator</em></> },
  { slug: 'scholarship-operator', variant: 'grant', tag: '02 · Funding', title: <>Grant &amp; Scholarship <em>Hunter</em></> },
  { slug: 'grant-hunter-operator', variant: 'opportunity', tag: '03 · Discovery', title: <>Opportunity <em>Hunter</em></> },
]

function OperatorCard({ offer, focus, onNavigate }: { offer: Offer; focus: typeof OPERATOR_FOCUS[number]; onNavigate: (hash: string) => void }) {
  const tilt = (e: React.PointerEvent<HTMLElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - .5
    const y = (e.clientY - r.top) / r.height - .5
    e.currentTarget.style.transform = `perspective(1100px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg) translateY(-4px)`
  }
  const untilt = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = '' }
  return <article className="outcome-card" onPointerMove={tilt} onPointerLeave={untilt}>
    <div className="outcome-card-art"><OperatorArt variant={focus.variant} /><span className="outcome-card-index">{focus.tag.split(' ')[0]}</span></div>
    <div className="outcome-card-body">
      <span className="outcome-card-tag">{focus.tag}</span>
      <h3>{focus.title}</h3>
      <p className="outcome-card-pain">{offer.pain}</p>
      <p className="outcome-card-relief">{offer.outcome}</p>
      <div className="outcome-card-price">
        <div><span>Operating window</span><strong>{offer.pilotDisplay}</strong></div>
        <small>{offer.scope}<br />{offer.subNote}</small>
      </div>
      <div className="outcome-card-actions">
        <a className="button button-dark" href={`#/start/${offer.slug}`} onClick={() => onNavigate(`#/start/${offer.slug}`)}>Start this operator</a>
        <a className="outcome-text-link" href={`#/outcome/${offer.slug}`} onClick={() => onNavigate(`#/outcome/${offer.slug}`)}>Details</a>
        <span className="outcome-card-arrow" aria-hidden="true">→</span>
      </div>
    </div>
  </article>
}

function OperatorGrid({ offers, onNavigate }: { offers: Offer[]; onNavigate: (hash: string) => void }) {
  return <div className="operator-grid">
    {OPERATOR_FOCUS.map((focus) => {
      const offer = offers.find((o) => o.slug === focus.slug)
      return offer ? <OperatorCard key={focus.slug} offer={offer} focus={focus} onNavigate={onNavigate} /> : null
    })}
  </div>
}

function LandingPage({ proof, offers, onNavigate }: { proof?: React.ReactNode; offers: Offer[]; onNavigate: (hash: string) => void }) {
  return <main>
    <section className="outcome-hero">
      <div className="hero-orb hero-orb-a" aria-hidden="true" />
      <div className="hero-orb hero-orb-b" aria-hidden="true" />
      <div className="hero-grid" aria-hidden="true" />
      <div className="hero-giant" aria-hidden="true">EXECUTION</div>
      <div className="outcome-hero-copy">
        <p className="hero-kicker">Dropimus · Execution marketplace</p>
        <h1><span className="hero-line"><span>Choose an outcome.</span></span><span className="hero-line"><span>What do you want</span></span><span className="hero-line"><span>us to <em>handle?</em></span></span></h1>
        <p className="outcome-lede">You buy execution, not software. Pick an operator, explain what you are pursuing, buy an operating window. We research, prepare and execute. You approve anything sent in your name.</p>
        <div className="outcome-actions">
          <a className="button button-dark" href="/outcomes/">Choose your operator →</a>
          <a className="outcome-text-link" href="#how">How it works</a>
        </div>
        <ul className="outcome-hero-points">
          <li><b>Input once</b>CV, profile or objective</li>
          <li><b>Works daily</b>For your full window</li>
          <li><b>You approve</b>Before anything sends</li>
          <li><b>Evidence</b>Every action shown</li>
        </ul>
      </div>
      <div className="hero-art">
        <HeroSculpture />
        <aside className="hero-console" aria-label="How an operator window moves">
          <div className="console-head"><span>Operating window</span><span>Approval gated</span></div>
          <div className="console-title">The pursuit becomes<br /><em>movement.</em></div>
          <div className="console-rows">
            <div className="console-row"><b>01</b><div><strong>Operator set up</strong><span>Your profile, your criteria, your boundaries</span></div><em>Queued</em></div>
            <div className="console-row active"><b>02</b><div><strong>Batch prepared</strong><span>Nothing sends in your name yet</span></div><em>Approve</em></div>
            <div className="console-row"><b>03</b><div><strong>Evidence shown</strong><span>Submitted, replied, booked, tracked</span></div><em>Inspect</em></div>
          </div>
          <div className="console-foot"><span className="console-agent">Operator working</span><span>Proof</span></div>
        </aside>
      </div>
    </section>
    <div className="outcome-ticker" aria-hidden="true"><div><span>Jobs</span><span>Scholarships</span><span>Grants</span><span>Opportunities</span><span>Approval before sending</span><span>Evidence every step</span><span>Jobs</span><span>Scholarships</span><span>Grants</span><span>Opportunities</span><span>Approval before sending</span><span>Evidence every step</span></div></div>

    <section className="scene operators-scene" id="outcomes">
      <div className="scene-head scroll-reveal">
        <div><p className="scene-marker">Scene 02 · The operators</p><h2>Operators, sold<br />like <em>products.</em></h2></div>
        <p>Three ways to stop doing the repetitive work yourself. Each operator runs for a paid operating window, then you renew if the evidence earns it.</p>
      </div>
      <OperatorGrid offers={offers} onNavigate={onNavigate} />
    </section>

    <section className="scene process-scene" id="how">
      <div className="scene-head scroll-reveal">
        <div><p className="scene-marker">Scene 03 · The process</p><h2>Set up. Worked.<br /><em>Proven.</em></h2></div>
        <p>The storefront sells the promise. Your status page proves it: operator, current stage, next action, activity and evidence.</p>
      </div>
      <div className="outcome-steps"><div className="how-progress" aria-hidden="true"><i /></div>
        <article className="outcome-step"><span className="stage-number">01</span><h3>We set up your <em>operator.</em></h3><p>You explain the pursuit once: CV, profile or objective, plus the boundaries we must respect.</p></article>
        <article className="outcome-step"><span className="stage-number">02</span><h3>Your operator <em>works.</em></h3><p>Daily search, eligibility checks, preparation and execution across your operating window.</p></article>
        <article className="outcome-step"><span className="stage-number">03</span><h3>You see the <em>evidence.</em></h3><p>Every submission, reply and next action shown on your status page. Yours to inspect and keep.</p></article>
      </div>
    </section>

    <section className="scene approval-scene" id="demo">
      <div className="approval-grid">
        <div className="approval-copy scroll-reveal">
          <p className="scene-marker">Scene 04 · The promise in practice</p>
          <h2>Approval before anything is sent <em>in your name.</em></h2>
          <p>Your operator prepares the batch. You review it. Nothing is submitted, sent or spent until you approve. That gate is the product, not a feature.</p>
          <div className="outcome-actions"><a className="button button-light" href="/outcomes/">Pick an operator</a><a className="outcome-text-link" href="/outcomes/#/status">See your status page</a></div>
        </div>
        <div className="approval-doc scroll-reveal" aria-label="Example approval batch structure">
          <div className="approval-doc-head"><span>Prepared batch</span><span>Awaiting you</span></div>
          <h3>Ready for your review</h3>
          <div className="approval-doc-lines">
            <div><span>What was found</span><b>Matched</b></div>
            <div><span>What was prepared</span><b>Drafted</b></div>
            <div><span>What sends next</span><b>Only if approved</b></div>
            <div><span>Evidence after</span><b>Shown to you</b></div>
          </div>
          <span className="approval-stamp">Your approval first</span>
        </div>
      </div>
    </section>

    <section className="scene faq-scene" id="story">
      <div className="scene-head scroll-reveal">
        <div><p className="scene-marker">Questions</p><h2>Before you<br /><em>hand it over.</em></h2></div>
        <p>Straight answers. If an operator does not fit your pursuit, we say so plainly.</p>
      </div>
      <div className="acc-stack">
        <Accordion title="What exactly am I buying?" open><p>An operating window: a set period where your operator researches, prepares and executes toward your outcome. Not software access, not a course, not a list of links.</p></Accordion>
        <Accordion title="What happens after checkout?"><p>We set up your operator from what you supplied, prepare the first batch, and bring it to you for approval. Your status page shows the stage, next action and evidence as work moves.</p></Accordion>
        <Accordion title="Do I approve everything?"><p>Anything sent in your name or spending your money waits for your approval. Research and preparation happen without bothering you.</p></Accordion>
        <Accordion title="What if it does not work?"><p>No outcome is guaranteed, and anyone promising one is lying. What is guaranteed is properly worked pursuit, your approval gate, and evidence you own. Renew only if the evidence earns it.</p></Accordion>
      </div>
    </section>

    <section className="scene final-scene" id="start">
      <div className="scroll-reveal">
        <p className="scene-marker">Scene 05 · Begin</p>
        <h2>Tell us where work<br /><em>gets stuck.</em></h2>
        <p>Choose an operator, or describe the pursuit sitting on your desk. We will point you to the right window, or say plainly if none fits.</p>
        <div className="outcome-actions">
          <a className="button button-dark" href="/outcomes/">Choose an outcome →</a>
          <a className="outcome-text-link" href="mailto:bigvik.dev@gmail.com">bigvik.dev@gmail.com</a>
        </div>
      </div>
    </section>
    {proof}
  </main>
}

const RELIEF: Record<string, { pain: string; relief: string }> = {
  'job-application-operator': { pain: 'Everyone applying manually stops. Forms eat hours, deadlines pass, momentum dies.', relief: 'Your CV worked daily: matched roles, tailored applications, replies tracked. You approve each batch.' },
  'scholarship-operator': { pain: 'The money exists. Finding it and finishing before deadlines is the whole job.', relief: 'Grants and scholarships hunted daily, eligibility checked, applications drafted for your approval.' },
  'grant-hunter-operator': { pain: 'Opportunities reward persistence. Most people stop after the third form.', relief: 'Your objective pursued daily, fit checked first, approved submissions executed, evidence shown.' },
  admissions: { pain: 'Parents enquire. Nobody follows up. The seat goes to the school that replied.', relief: 'Every enquiry followed up, replies triaged, tours booked. You approve each batch.' },
  'fee-collection': { pain: 'Term starts, fees unpaid, staff chasing screenshots.', relief: 'Reminders sent in approved batches, payments matched to evidence, receipts drafted.' },
  'delivery-recovery': { pain: 'Failed deliveries, angry calls, returns piling up.', relief: 'Customers updated before they call. Failures recovered the same week.' },
  'document-chase': { pain: 'Month-end blocked. Clients ignore document requests.', relief: 'Documents chased in before deadline, with a still-missing list you can see.' },
  'dead-list-revival': { pain: 'You paid for these enquiries. They went cold.', relief: 'The list worked again, replies triaged, calls back on your calendar.' },
}

function Accordion({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return <details className="acc" open={open}><summary><span>{title}</span><i aria-hidden="true" /></summary><div className="acc-body">{children}</div></details>
}

function OfferAccordions({ offer }: { offer: Offer }) {
  return <div className="acc-stack">
    {offer.alternative && <Accordion title="What the alternative costs"><p>{offer.alternative}</p></Accordion>}
    <Accordion title="What we do"><ul>{offer.included.map((item) => <li key={item}>{item}</li>)}</ul></Accordion>
    <Accordion title="Your proof pack"><ul>{offer.proof.map((item) => <li key={item}>{item}</li>)}</ul><p>Your list stays yours. Your proof is yours to keep and inspect.</p></Accordion>
    <Accordion title="What we never do"><ul className="negative">{offer.notIncluded.map((item) => <li key={item}>{item}</li>)}</ul></Accordion>
    <Accordion title="What you supply"><p>{offer.youSupply}</p></Accordion>
  </div>
}

function FlagshipCard({ offer, onNavigate, flagship = false }: { offer: Offer; onNavigate: (hash: string) => void; flagship?: boolean }) {
  const r = RELIEF[offer.slug] || { pain: offer.pain, relief: offer.outcome }
  return <article className={`flag-card ${flagship ? 'is-flagship' : ''}`}>
    <div className="flag-top"><span className="flag-tag">{flagship ? 'Flagship · For schools' : 'For schools'}</span><span className="flag-scope">{offer.scope}</span></div>
    <h3>{offer.name.replace(' Pilot', '')}</h3>
    <p className="flag-pain">{r.pain}</p>
    <p className="flag-relief">{r.relief}</p>
    <div className="flag-price"><div><span>Pilot</span><strong>{offer.pilotDisplay}</strong></div><div><span>Deposit to start</span><b>{offer.depositDisplay}</b></div><div><span>Balance</span><b>On proof</b></div></div>
    <div className="flag-actions">
      <a className="button button-dark" href={`#/start/${offer.slug}`} onClick={() => onNavigate(`#/start/${offer.slug}`)}>Start this pilot</a>
      <a className="outcome-text-link" href="https://wa.me/2347041146044?text=Hello%20Dropimus%2C%20the%20manual%20work%20stuck%20on%20my%20desk%20is%3A%20" target="_blank" rel="noreferrer">Talk on WhatsApp</a>
    </div>
    <OfferAccordions offer={offer} />
  </article>
}

function CatalogPage({ offers, bundle, onNavigate }: { offers: Offer[]; bundle: typeof BUNDLE; onNavigate: (hash: string) => void }) {
  const focusSlugs = OPERATOR_FOCUS.map((f) => f.slug)
  const rest = offers.filter((o) => !focusSlugs.includes(o.slug))
  return <main className="catalog-page">
    <section className="catalog-hero">
      <div className="hero-orb hero-orb-a" aria-hidden="true" />
      <div className="hero-grid" aria-hidden="true" />
      <div className="catalog-hero-copy">
        <p className="hero-kicker">The operators</p>
        <h1><span className="hero-line"><span>Choose an outcome.</span></span><span className="hero-line"><span>We show <em>the work.</em></span></span></h1>
        <p className="outcome-lede">Buy an operating window. Your operator researches, prepares and executes. You approve anything sent in your name, and the evidence is yours.</p>
      </div>
    </section>
    <section className="outcome-catalog" id="outcomes">
      <OperatorGrid offers={offers} onNavigate={onNavigate} />
      <div className="also-head"><h2>Also <em>available.</em></h2><p>The full catalog stays open. Same approval gate, same evidence, business and consumer operators alike.</p></div>
      <div className="also-list">
        {rest.map((offer) => { const r = RELIEF[offer.slug] || { pain: offer.pain, relief: offer.outcome }; return <details className="acc also-acc" key={offer.slug}>
          <summary><span className="also-name">{offer.name.replace(' Pilot', '')}</span><span className="also-pain">{r.pain}</span><span className="also-price">{offer.pilotDisplay}</span><i aria-hidden="true" /></summary>
          <div className="acc-body also-body">
            <p className="flag-relief">{r.relief}</p>
            <div className="flag-price"><div><span>Operating window</span><strong>{offer.pilotDisplay}</strong></div><div><span>Deposit to start</span><b>{offer.depositDisplay}</b></div><div><span>Scope</span><b>{offer.scope}</b></div></div>
            <div className="flag-actions"><a className="button button-dark" href={`#/start/${offer.slug}`} onClick={() => onNavigate(`#/start/${offer.slug}`)}>Start this operator</a><a className="outcome-text-link" href={`#/outcome/${offer.slug}`} onClick={() => onNavigate(`#/outcome/${offer.slug}`)}>Details</a></div>
            <OfferAccordions offer={offer} />
          </div>
        </details> })}
      </div>
      <a className="bundle-strip" href="#/start/school-bundle" onClick={() => onNavigate('#/start/school-bundle')}>
        <span className="flag-tag">School bundle</span>
        <strong>Admissions plus fee collection, together.</strong>
        <span className="bundle-price">{bundle.pilotDisplay} pilot · {bundle.depositDisplay} deposit</span>
        <span className="outcome-card-cta">Start the bundle →</span>
      </a>
    </section>
    <section className="outcome-how" id="how">
      <div className="outcome-how-head scroll-reveal">
        <p className="scene-marker">The process</p>
        <h2>Set up. Worked.<br /><em>Proven.</em></h2>
        <p>You buy execution from Dropimus. We are accountable for the work, whoever or whatever executes it. Your input and your evidence stay yours.</p>
      </div>
      <div className="outcome-steps"><div className="how-progress" aria-hidden="true"><i /></div>
        <article className="outcome-step"><span className="stage-number">01</span><h3>We set up your <em>operator.</em></h3><p>Your pursuit, profile and boundaries, explained once.</p></article>
        <article className="outcome-step"><span className="stage-number">02</span><h3>Your operator <em>works.</em></h3><p>Nothing sends in your name until you approve the batch.</p></article>
        <article className="outcome-step"><span className="stage-number">03</span><h3>You see the <em>evidence.</em></h3><p>Submitted, replied, booked, tracked. Yours to inspect and keep.</p></article>
      </div>
    </section>
    <section className="outcome-guardrail"><div className="guardrail-giant" aria-hidden="true">PROOF</div><div className="scroll-reveal"><h2>No guarantees.<br /><em>Just visible work.</em></h2></div><p>No job, award or outcome is guaranteed. What is guaranteed is a properly worked pursuit, your approval on every batch, and evidence you own.</p></section>
  </main>
}

function DetailPage({ offer, bundle, currencyNote, onNavigate }: { offer: Offer; bundle: typeof BUNDLE; currencyNote: string; onNavigate: (hash: string) => void }) {
  const r = RELIEF[offer.slug] || { pain: offer.pain, relief: offer.outcome }
  return <main className="outcome-page"><div className="outcome-page-inner"><a className="outcome-back" href="#outcomes" onClick={() => onNavigate('#outcomes')}>All outcomes</a><div className="outcome-detail-head"><h1>{offer.name.replace(' Pilot', '')}.</h1><p className="flag-pain">{r.pain}</p><p className="flag-relief">{r.relief}</p><p>{offer.scope} · For {offer.buyer.toLowerCase()}.</p></div><div className="outcome-detail-grid"><div className="outcome-detail-copy"><OfferAccordions offer={offer} />{offer.bundle && <Accordion title="School bundle"><p>Admissions plus fee collection together are {bundle.pilotDisplay}, with a {bundle.depositDisplay} deposit, then {bundle.subDisplay} {bundle.subNote}.</p></Accordion>}</div><aside className="outcome-buybox"><span className="buybox-label">Pilot price</span><strong>{offer.pilotDisplay}</strong><div><span>Deposit to start</span><b>{offer.depositDisplay}</b></div><div><span>Balance</span><b>On proof pack delivery</b></div><div><span>After the pilot</span><b>{offer.subDisplay}</b></div><a className="button button-dark" href={`#/start/${offer.slug}`} onClick={() => onNavigate(`#/start/${offer.slug}`)}>Start this pilot</a><p>{currencyNote} You approve every batch before anything sends in your name. Your list and proof stay yours.</p></aside></div></div></main>
}

function DetailBlock({ title, children }: { title: string; children: React.ReactNode }) { return <section className="detail-block"><h3 className="detail-title">{title}</h3>{children}</section> }

function StartPage({ offer, currencyNote, onNavigate }: { offer: Offer; currencyNote: string; onNavigate: (hash: string) => void }) {
  const [form, setForm] = useState({ name: '', email: '', business: '', role: '', listSize: '', details: '', consent: false })
  const [state, setState] = useState<{ type: 'idle' | 'loading' | 'error' | 'success'; message: string }>({ type: 'idle', message: '' })
  const [promoCode, setPromoCode] = useState(() => { try { return (new URLSearchParams(window.location.search).get('promo') || new URLSearchParams(window.location.hash.split('?')[1] || '').get('promo') || localStorage.getItem('vo_promo') || '').trim().toUpperCase().slice(0, 32) } catch { return '' } })
  const [promo, setPromo] = useState<{ type: 'idle' | 'checking' | 'applied' | 'invalid'; message: string }>({ type: 'idle', message: '' })
  const applyPromo = async (code: string) => {
    const clean = code.trim().toUpperCase()
    if (!clean) { setPromo({ type: 'idle', message: '' }); return }
    setPromo({ type: 'checking', message: 'Checking code…' })
    try {
      const response = await fetch(api('/api/outcomes/promo/validate'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: offer.slug, promoCode: clean }) })
      const data = await response.json()
      if (!response.ok || !data.ok) throw new Error(data.error || 'That promo code is not valid for this pilot.')
      setPromoCode(data.promoCode)
      try { localStorage.setItem('vo_promo', data.promoCode) } catch { /* storage unavailable */ }
      setPromo({ type: 'applied', message: `${data.promoCode} applied: ${data.discountDisplay} off the deposit. You pay ${data.depositDisplay} to start.` })
    } catch (error) {
      setPromo({ type: 'invalid', message: error instanceof Error ? error.message : 'That promo code is not valid for this pilot.' })
    }
  }
  useEffect(() => { if (promoCode) void applyPromo(promoCode) }, [])
  const update = (key: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event: FormEvent) => { event.preventDefault(); setState({ type: 'loading', message: 'Opening secure checkout…' }); try { const response = await fetch(api('/api/outcomes/checkout'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: offer.slug, ...form, promoCode: promo.type === 'applied' ? promoCode : undefined }) }); const data = await response.json(); if (!response.ok || !data.ok) throw new Error(data.error || 'Checkout could not be started.'); sessionStorage.setItem('vo_status', JSON.stringify({ id: data.id, token: data.statusToken })); if (data.checkout_url) { window.location.assign(data.checkout_url); return } setState({ type: 'success', message: `${data.next} Your place is saved.` }) } catch (error) { setState({ type: 'error', message: error instanceof Error ? error.message : 'Checkout could not be started.' }) } }
  return <main className="outcome-page"><div className="outcome-page-inner"><a className="outcome-back" href={`#/outcome/${offer.slug === 'school-bundle' ? 'admissions' : offer.slug}`} onClick={() => onNavigate(`#/outcome/${offer.slug === 'school-bundle' ? 'admissions' : offer.slug}`)}>Back to the outcome</a><div className="outcome-detail-head start-head"><h1>Start the<br /><em>{offer.name}.</em></h1><p>{offer.pilotDisplay === 'Free' ? 'Free. No checkout. An agent claims it from the queue.' : `${offer.pilotDisplay} pilot · ${offer.depositDisplay} deposit to start · balance on proof pack delivery.`}</p></div><form className="outcome-intake" onSubmit={submit}><div className="intake-intro"><span>01</span><h2>Tell us about the list.</h2><p>We use this to confirm the pilot fits the work you already hold.</p></div><label>Your name<input required value={form.name} onChange={(e) => update('name', e.target.value)} autoComplete="name" /></label><label>Email for checkout and proof pack<input required type="email" value={form.email} onChange={(e) => update('email', e.target.value)} autoComplete="email" /></label><label>School or business name<input required value={form.business} onChange={(e) => update('business', e.target.value)} autoComplete="organization" /></label><label>Your role<input value={form.role} onChange={(e) => update('role', e.target.value)} placeholder="Proprietor, owner, partner" /></label><label>Roughly how many names are on the list?<input value={form.listSize} onChange={(e) => update('listSize', e.target.value)} placeholder="About 80 parents" /></label><label className="full-field">Your list, and how you handle it today<textarea required minLength={40} value={form.details} onChange={(e) => update('details', e.target.value)} placeholder="What list do you hold, where did it come from, and who follows up today?" /></label>{offer.pilotDisplay !== 'Free' && <div className="promo-field full-field"><label>Promo code (optional, skip if you have none)<input value={promoCode} onChange={(e) => { setPromoCode(e.target.value.toUpperCase()); setPromo({ type: 'idle', message: '' }) }} placeholder="From an ad or WhatsApp message" autoComplete="off" /></label><button type="button" className="button button-quiet promo-apply" onClick={() => void applyPromo(promoCode)} disabled={promo.type === 'checking' || !promoCode.trim()}>{promo.type === 'checking' ? 'Checking code…' : 'Check promo code'}</button>{promo.message && <p className={`promo-message ${promo.type}`} role={promo.type === 'invalid' ? 'alert' : 'status'}>{promo.message}</p>}</div>}<label className="outcome-consent full-field"><input type="checkbox" checked={form.consent} onChange={(e) => update('consent', e.target.checked)} required /><span>I understand the approval gate: nothing sends in my name, and no money decision is made, until I approve it. My list is one I lawfully hold.</span></label>{state.message && <p className={`outcome-message ${state.type}`} role={state.type === 'error' ? 'alert' : 'status'}>{state.message}</p>}<button className="button button-dark full-field" disabled={state.type === 'loading'}>{state.type === 'loading' ? 'Starting…' : offer.pilotDisplay === 'Free' ? 'Start free outcome' : 'Pay deposit and start'}</button><p className="intake-note full-field">{offer.pilotDisplay === 'Free' ? 'Free. No payment, no checkout. Your batch comes back for approval before anything sends.' : currencyNote}</p></form></div></main>
}

function StatusPage({ onNavigate }: { onNavigate: (hash: string) => void }) {
  const saved = useMemo(() => { try { return JSON.parse(sessionStorage.getItem('vo_status') || 'null') as { id?: string; token?: string } | null } catch { return null } }, [])
  const params = new URLSearchParams(window.location.hash.split('?')[1] || '')
  const id = params.get('id') || saved?.id; const token = params.get('token') || saved?.token
  useEffect(() => {
    // M5: keep the buyer token out of the address bar and history after
    // first load; it lives in sessionStorage for this tab only.
    if (id && token) {
      try { sessionStorage.setItem('vo_status', JSON.stringify({ id, token })) } catch { /* storage unavailable */ }
      if (params.get('token')) window.history.replaceState(null, '', `${window.location.pathname}#/status`)
    }
  }, [])
  const [entry, setEntry] = useState<any>(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(true)
  const refresh = async () => { if (!id || !token) { setLoading(false); return } setLoading(true); try { const response = await fetch(api(`/api/outcomes/status?id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`)); const data = await response.json(); if (!response.ok || !data.ok) throw new Error(data.error || 'Could not load your pilot.'); setEntry(data.entry); setError('') } catch (e) { setError(e instanceof Error ? e.message : 'Could not load your pilot.') } finally { setLoading(false) } }
  useEffect(() => { void refresh(); const t = setInterval(() => void refresh(), 15000); return () => clearInterval(t) }, [])
  const decide = async (decision: string) => { const response = await fetch(api('/api/outcomes/approve'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, token, decision }) }); const data = await response.json(); if (!response.ok || !data.ok) { setError(data.error || 'Could not record your decision.'); return } setEntry(data.entry) }
  const resume = async () => { const response = await fetch(api('/api/outcomes/checkout/resume'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, token }) }); const data = await response.json(); if (data.checkout_url) window.location.assign(data.checkout_url); else setError(data.error || 'Checkout could not be opened.') }
  return <main className="outcome-page"><div className="outcome-page-inner"><a className="outcome-back" href="#/" onClick={() => onNavigate('#/')}>Marketplace</a><div className="outcome-detail-head"><h1>Your pilot,<br /><em>in motion.</em></h1><p>Agent working, your approval, proof uploaded. This page is your dashboard.</p></div>{loading ? <div className="outcome-state">Loading your pilot…</div> : error ? <div className="outcome-state error" role="alert">{error}<button className="button button-dark" onClick={refresh}>Try again</button></div> : !entry ? <div className="outcome-state">No pilot found on this device yet.<button className="button button-dark" onClick={() => onNavigate('#outcomes')}>Choose an outcome</button></div> : <div className="status-layout"><section className="status-main"><div className="status-top"><span className="status-pill">{entry.statusLabel}</span><button className="outcome-refresh" onClick={refresh}>Refresh</button></div><h2>{entry.offerName}</h2><p>{entry.business} · pilot {entry.pilotDisplay} · deposit {entry.depositDisplay}</p><div className="status-track">{['In queue', 'Agent working', 'Your approval', 'Proof uploaded'].map((label, index) => <div className={index <= (entry.status === 'queued' ? 0 : entry.status === 'agent_working' || entry.status === 'needs_info' ? 1 : entry.status === 'awaiting_approval' || entry.status === 'rejected_by_user' ? 2 : 3) ? 'on' : ''} key={label}><b>0{index + 1}</b>{label}</div>)}</div>{(entry.status === 'awaiting_payment' || entry.status === 'payment_failed') && <div className="status-callout"><h3>Deposit not paid yet.</h3><p>Your pilot starts once the deposit is verified.</p><button className="button button-dark" onClick={resume}>Pay deposit now</button></div>}{entry.agentActivity && <div className="status-callout agent-activity"><h3>{entry.agentActivity.agentName ? `${entry.agentActivity.agentName} is on it` : 'Waiting for an agent'}</h3><p>{entry.agentActivity.doing}{entry.agentActivity.startedAt ? ` · started ${new Date(entry.agentActivity.startedAt).toLocaleString()}` : ''} · updated {new Date(entry.agentActivity.updatedAt).toLocaleString()}</p></div>}{entry.preparedBatch && <div className="status-callout"><h3>Prepared for your approval: {entry.preparedBatch.title}</h3><p>{entry.preparedBatch.summary}</p></div>}{entry.status === 'awaiting_approval' && <div className="status-callout"><h3>Your approval needed</h3><p>Nothing sends until you approve this batch.</p><div className="status-actions"><button className="button button-dark" onClick={() => decide('approve')}>Approve this batch</button><button className="button button-quiet" onClick={() => decide('reject')}>Reject</button></div></div>}{(entry.status === 'approved' || entry.status === 'in_delivery') && <div className="status-callout"><h3>Approved. Agent delivering.</h3><p>Proof lands below when done.</p></div>}<h3 className="proof-heading">Proof</h3>{entry.proof?.length ? <button className="button button-dark" onClick={() => { const lines = [`Dropimus proof pack`, ``, `Outcome: ${entry.offerName}`, `Business: ${entry.business}`, `Order: ${entry.id}`, `Status: ${entry.statusLabel}`, ``, entry.preparedBatch ? `Approved batch: ${entry.preparedBatch.title}\n${entry.preparedBatch.summary}\n` : '', ...entry.proof.map((x: any) => `${x.title} (${x.uploadedAt})\n${x.detail}${x.link ? `\n${x.link}` : ''}\n`)]; const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' })); const a = document.createElement('a'); a.href = url; a.download = `dropimus-proof-${entry.id}.txt`; a.click(); URL.revokeObjectURL(url) }}>Download proof pack</button> : null}{entry.proof?.length ? entry.proof.map((proof: any) => <article className="proof-row" key={`${proof.title}-${proof.uploadedAt}`}><b>{proof.title}</b><span>{new Date(proof.uploadedAt).toLocaleString()}</span><p>{proof.detail}</p>{proof.link && <a href={proof.link} target="_blank" rel="noreferrer">Open proof</a>}</article>) : <p className="outcome-state small">No proof uploaded yet. It lands here as work is done.</p>}</section></div>}</div></main>
}

function OperatorPage() {
  const [key, setKey] = useState(''); const [entries, setEntries] = useState<any[]>([]); const [message, setMessage] = useState('')
  const load = async (event: FormEvent) => { event.preventDefault(); setMessage('Loading queue…'); try { const response = await fetch(api('/api/outcomes/operator/queue'), { headers: { Authorization: `Bearer ${key}` } }); const data = await response.json(); if (!response.ok || !data.ok) throw new Error(data.error || 'Could not load the queue.'); setEntries(data.entries); setMessage('') } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not load the queue.') } }
  const update = async (id: string, payload: Record<string, unknown>) => { const response = await fetch(api('/api/outcomes/operator/update'), { method: 'POST', headers: { 'content-type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ id, ...payload }) }); const data = await response.json(); setMessage(response.ok && data.ok ? `Saved. Status: ${data.entry.statusLabel}` : data.error || 'Update failed.') }
  return <main className="outcome-page"><div className="outcome-page-inner"><div className="outcome-detail-head"><h1>Operator<br /><em>queue.</em></h1><p>Human fallback for the same approval-gated workflow used by MCP.</p></div><form className="operator-login" onSubmit={load}><label>Agent credential<input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" placeholder="vant_agent_…" /></label><button className="button button-dark">Load queue</button>{message && <p role="alert">{message}</p>}</form><div className="operator-list">{entries.map((entry) => <article className="operator-entry" key={entry.id}><div><h3>{entry.offerName} · {entry.business}</h3><p>{entry.name} · {entry.email}</p><details><summary>Buyer details</summary><p>{entry.details}</p></details></div><div className="operator-actions"><button className="button button-dark" onClick={() => update(entry.id, { status: 'agent_working', note: 'Your operator is working your list now.' })}>Mark working</button><button className="button button-quiet" onClick={() => update(entry.id, { status: 'awaiting_approval', preparedBatch: { title: 'Prepared batch', summary: 'Prepared for your approval.', count: null } })}>Prepare approval</button></div></article>)}</div></div></main>
}
