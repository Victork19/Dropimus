import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Mark } from './logo'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'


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


/* v16: every marketed outcome has a frontend fallback so the outcomes
   page and detail pages work before/without the API. Prices stay API-only
   (dash until merge); names, scope and outcome mirror worker catalog. */
const MARKETED_OFFERS: Offer[] = [
  ['client-acquisition-operator','Client Acquisition Operator','Give your offer once. Your operator finds prospects, sends approved outreach, handles replies and books calls.','Businesses that need booked calls','Prospecting stops when delivery gets busy.'],
  ['tender-operator','Tender and RFP Operator','Give your company profile once. Your operator monitors tenders, prepares bids and submits before deadline.','Companies bidding for contracts','Deadlines are missed while the team delivers.'],
  ['debt-collection-operator','Debt and Invoice Collection Operator','Give your debtor list once. Your operator chases payment daily and confirms receipt.','Businesses owed money','Invoices age because nobody chases twice.'],
  ['admissions-operator','Admissions and Enquiry Operator','Give your enquiry list once. Your operator follows up, books tours and reschedules no-shows.','Schools and training providers','Enquiries go cold before anyone follows up.'],
  ['appointment-operator','Appointment and No-Show Operator','Your operator books, reminds, and fills cancellations from the waitlist.','Clinics, salons and service businesses','No-shows burn slots that could have been filled.'],
  ['document-chase-operator','Document Chase Operator','Give your client list and deadline. Your operator chases documents daily until files are complete.','Firms blocked on client documents','Close slips because documents never arrive.'],
  ['visa-operator','Visa and Application Operator','Give your documents once. Your operator monitors slots, prepares forms and books appointments.','Applicants facing visa deadlines','Slots and forms punish anyone who stops checking.'],
  ['real-estate-inspections','Attended Site Inspections','Qualified buyers followed up until they attend your site inspection.','Real estate companies and agents','Enquiries never become attended inspections.'],
  ['ecommerce-recovery','WhatsApp Order Recovery','Dead enquiries and unconfirmed orders followed up until they buy or say no.','Online sellers with unconfirmed orders','Orders die in chat because nobody follows up.'],
].map(([slug,name,outcome,buyer,pain]) => ({ slug, rank: 0, name, outcome, buyer, pain,
  scope: slug.includes('operator') ? '7 days operating window' : '14 days operating window',
  pilotDisplay: '—', depositDisplay: '—', subDisplay: '—', subNote: 'per operating window, renew anytime',
  included: [], notIncluded: [], proof: [], youSupply: '', bundle: false }))

/* API offers for slugs the frontend did not know arrived with empty
   included/proof arrays and crashed detail accordions. Normalize every
   offer so detail, start and catalog surfaces always have real copy. */
function normalizeOffer(offer: Offer): Offer {
  const included = offer.included?.length ? offer.included : [
    'Set up once from what you supply',
    'Worked daily across your operating window',
    'Batches prepared for your approval before anything sends',
    'Replies and responses tracked',
    'Evidence of every action, yours to keep',
  ]
  const proof = offer.proof?.length ? offer.proof : [
    'Work prepared, with dates',
    'Batches you approved',
    'Submissions and replies received',
    'Next actions queued',
  ]
  const notIncluded = offer.notIncluded?.length ? offer.notIncluded : [
    'Sending anything in your name without approval',
    'Inventing facts, documents or credentials',
    'Guaranteeing an outcome nobody can guarantee',
  ]
  return { ...offer,
    buyer: offer.buyer || 'Anyone who wants this outcome worked daily',
    pain: offer.pain || offer.outcome,
    included, proof, notIncluded,
    youSupply: offer.youSupply || 'What you are pursuing, your profile or list, and the boundaries your operator must respect.',
  }
}

const BUNDLE = { slug: 'school-bundle', name: 'School bundle', outcome: 'Admissions in season. Fees in term. One operating rhythm across the year.', pilotDisplay: '₦15,000', depositDisplay: '₦7,500', subDisplay: '₦150,000 to ₦200,000', subNote: 'per month across the year' }
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '')
const api = (path: string) => API_BASE + path

function useMotion(hash: string) {
  useEffect(() => {
    document.querySelectorAll('.scroll-reveal,.outcome-step').forEach(el=>el.classList.add('is-in'))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.registerPlugin(ScrollTrigger)
    gsap.ticker.lagSmoothing(0)
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.from('.outcomes-nav', { y: -28, opacity: 0, duration: .8 })
        .from('.outcome-hero-copy > *', { y: 56, opacity: 0, duration: 1, stagger: .12 }, '-=.45')
        .from('.gate', { y: 70, opacity: 0, rotate: 2.5, duration: 1.1, ease: 'back.out(1.4)' }, '-=.75')
      /* v15 scroll-driven storytelling: hero pins, copy exits up,
         gate rises and straightens, giant word drifts, dither scales */
      if (document.querySelector('.outcome-hero')) {
        gsap.timeline({ scrollTrigger: { trigger: '.outcome-hero', start: 'top top', end: window.innerWidth > 860 ? '+=70%' : 'bottom top', scrub: 1, pin: window.innerWidth > 860, anticipatePin: 1 } })
          .to('.outcome-hero-copy', { y: -90, opacity: 0, ease: 'none' }, 0)
          .to('.gate', { y: -70, rotate: 0, scale: 1.04, ease: 'none' }, 0)
          .to('.hero-giant', { xPercent: -16, opacity: .35, ease: 'none' }, 0)
          .to('.silk-canvas', { scale: 1.12, ease: 'none' }, 0)
      }
      if (document.querySelector('.process-scene')) {
        gsap.fromTo('.process-progress span', { scaleX: 0 }, { scaleX: 1, ease: 'none',
          scrollTrigger: { trigger: '.process-scene', start: 'top 75%', end: 'bottom 45%', scrub: 1 } })
        gsap.utils.toArray<HTMLElement>('.outcome-step').forEach((step) => {
          gsap.fromTo(step, { y: 90, opacity: .25 }, { y: 0, opacity: 1, ease: 'none',
            scrollTrigger: { trigger: step, start: 'top 95%', end: 'top 55%', scrub: 1 } })
        })
      }
      gsap.to('.scroll-progress span', { scaleX: 1, ease: 'none',
        scrollTrigger: { start: 0, end: 'max', scrub: .3 } })
      gsap.utils.toArray<HTMLElement>('.scroll-reveal').forEach(el => {
        gsap.from(el, { y: 64, opacity: 0, duration: 1.05, ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 88%' } })
      })
      gsap.utils.toArray<HTMLElement>('.op-photo img').forEach(img => {
        gsap.fromTo(img, { yPercent: -7, scale: 1.16 }, { yPercent: 7, scale: 1.16, ease: 'none',
          scrollTrigger: { trigger: img.closest('.op-row'), start: 'top bottom', end: 'bottom top', scrub: 1 } })
      })
      gsap.utils.toArray<HTMLElement>('.op-word').forEach(word => {
        gsap.from(word, { x: -70, opacity: 0, duration: 1, ease: 'power3.out',
          scrollTrigger: { trigger: word.closest('.op-row'), start: 'top 72%' } })
      })
      gsap.utils.toArray<HTMLElement>('.outcome-step').forEach((step) => {
        const num = step.querySelector('.stage-number')
        if (num) gsap.to(num, { y: -34, ease: 'none',
          scrollTrigger: { trigger: step, start: 'top bottom', end: 'bottom top', scrub: 1 } })
      })
      gsap.fromTo('.approval-doc', { rotate: 2.2, y: 50 }, { rotate: -1.2, y: -30, ease: 'none',
        scrollTrigger: { trigger: '.approval-scene', start: 'top bottom', end: 'bottom top', scrub: 1 } })
      if (document.querySelector('.guardrail-giant')) gsap.to('.guardrail-giant', { xPercent: -18, ease: 'none',
        scrollTrigger: { trigger: '.outcome-guardrail', start: 'top bottom', end: 'bottom top', scrub: 1 } })
      gsap.utils.toArray<HTMLElement>('.work-row,.client-row').forEach((row, i) => {
        gsap.from(row, { y: 36, opacity: 0, duration: .8, delay: (i % 5) * .06, ease: 'power3.out',
          scrollTrigger: { trigger: row, start: 'top 94%' } })
      })
    })
    const refresh = window.setTimeout(() => ScrollTrigger.refresh(), 350)
    return () => { window.clearTimeout(refresh); ctx.revert() }
  },[hash])
}

function OutcomeShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return <div className="outcomes-shell"><div className="scroll-progress" aria-hidden="true"><span /></div>
    <header className={`nav outcomes-nav ${menuOpen ? 'nav-open' : ''}`}>
      <a className="brand" href="/" aria-label="Dropimus home"><Mark /><span>Dropimus</span></a>
      <button className="nav-menu-btn" aria-expanded={menuOpen} aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen((v) => !v)}>{menuOpen ? 'Close' : 'Menu'}</button>
      <nav className="nav-links" aria-label="Main navigation" onClick={() => setMenuOpen(false)}>
        <a href="/outcomes/">Operators</a>
        <a href="/#how">How it works</a>
        <a href="/outcomes/#/status">My operator</a>
        <a className="nav-cta" href="/outcomes/">Hire an operator</a>
      </nav>
    </header>
    {children}
    <footer className="outcomes-footer"><a className="brand" href="/"><Mark tone="light" /><span>Dropimus</span></a><span>You buy execution. We show the work.</span><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:contact@dropimus.com">contact@dropimus.com</a></footer>
  </div>
}

function path0(hash: string) { const p = hash.replace(/^#/, '').split('?')[0] || '/'; return p.startsWith('/outcome/') || p.startsWith('/start/') || p === '/status' || p === '/operator' ? p : 'home' }

export function OutcomesPage({ proof, mode = 'catalog' }: { proof?: React.ReactNode; mode?: 'landing' | 'catalog' } = {}) {
  const [hash, setHash] = useState(window.location.hash || '#/')
  const [offers, setOffers] = useState([...CONSUMER_OFFERS, ...MARKETED_OFFERS, ...OFFERS].map(normalizeOffer))
  const [bundle, setBundle] = useState(BUNDLE)
  const [currencyNote, setCurrencyNote] = useState('Prices in naira. Deposit is paid by direct checkout. Balance is due when your proof pack is delivered.')
  useEffect(() => { try { const promo = new URLSearchParams(window.location.search).get('promo') || new URLSearchParams(window.location.hash.split('?')[1] || '').get('promo'); if (promo) localStorage.setItem('vo_promo', promo.trim().toUpperCase().slice(0, 32)) } catch { /* storage unavailable */ } }, [])
  useEffect(() => { const onHash = () => setHash(window.location.hash || '#/'); window.addEventListener('hashchange', onHash); return () => window.removeEventListener('hashchange', onHash) }, [])
  useEffect(() => { fetch(api('/api/outcomes/offers')).then((r) => r.ok ? r.json() : null).then((data) => { if (!data) return; setCurrencyNote(data.note); if (Array.isArray(data.offers) && data.offers.length) setOffers((current) => { const incoming = data.offers as Partial<Offer>[]; const merged = current.map((offer) => { const inc = incoming.find((item) => item.slug === offer.slug) || {}; const clean = Object.fromEntries(Object.entries(inc).filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length))); return normalizeOffer({ ...offer, ...clean } as Offer) }); return [...merged, ...(incoming.filter((item) => !current.some((offer) => offer.slug === item.slug)) as Offer[]).map(normalizeOffer)] }); setBundle((current) => ({ ...current, ...(data.bundle || {}) })) }).catch(() => undefined) }, [])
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


/* v13 Dither shader, React Bits Dither https://www.reactbits.dev/backgrounds/dither MIT+Commons own product, original implementation. Exact resources docs/background-resources-v12.md:
   React Bits CRT Warp + Faulty Terminal, 21st Old Television Shader concept,
   Aceternity Noise, Magic UI Noise/Flickering/Dither. Original code, zero deps. */
function SilkCanvas(){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const cv=ref.current; if(!cv) return
    const gl0=cv.getContext('webgl',{antialias:false,alpha:false,powerPreference:'low-power'})
    if(!gl0) return
    const gl:WebGLRenderingContext=gl0; const canvas:HTMLCanvasElement=cv
    const vs=`attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`
    const fs=`precision mediump float;uniform vec2 r;uniform float t;uniform vec2 m;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(17.3,9.1);a*=.5;}return v;}
    void main(){vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
      float curve=dot(uv,uv); vec2 cuv=uv*(1.0+curve*.18);
      float tt=t*.06;
      float waves=fbm(cuv*2.2+vec2(tt*1.7,-tt));
      float signal=.5+.5*sin((cuv.x*2.4+cuv.y*4.2+waves*8.0)*3.14159);
      signal=pow(signal,3.0);
      float snow=hash(floor(gl_FragCoord.xy/2.0)+floor(t*18.0)*17.0);
      float snow2=hash(floor(gl_FragCoord.xy/5.0)-floor(t*9.0)*31.0);
      float scan=.82+.18*sin(gl_FragCoord.y*3.14159);
      float hum=smoothstep(.18,.0,abs(fract(cuv.y*.55-t*.045)-.5));
      float glitch=step(.997,hash(vec2(floor(cuv.y*42.0),floor(t*2.0))))*.55;
      float cursor=exp(-3.2*length(uv-m*vec2(.9,.55)));
      float dither=step(.72,hash(floor(gl_FragCoord.xy/4.0)+floor(waves*4.0)))*.16;
      float v=.035+waves*.16+signal*.68+snow*.30+snow2*.10+hum*.16+glitch+cursor*.18+dither;
      v*=scan;
      float vig=smoothstep(1.45,.30,length(uv*vec2(.76,1.04)));
      v*=mix(.38,1.08,vig);
      v*= .96+.04*sin(t*23.0);
      float bayer=mod(floor(gl_FragCoord.x/3.0)+floor(gl_FragCoord.y/3.0)*2.0,4.0)/4.0;
      float band=step(bayer,clamp(waves*1.05+signal*.5+cursor*.3,0.,1.));
      vec3 obs=vec3(.035,.035,.035); vec3 ultra=vec3(.204,.220,.788); vec3 porc=vec3(.961,.961,.941);
      vec3 col=mix(obs,ultra,band*.96);
      col=mix(col,porc,step(.93,snow)*.55+step(.86,signal)*band*.28);
      col*=mix(.55,1.05,vig); col+=vec3(v*.02);
      gl_FragColor=vec4(col,1.);}`
    const sh=(ty:number,src:string)=>{const o=gl.createShader(ty)!;gl.shaderSource(o,src);gl.compileShader(o);return o}
    const pr=gl.createProgram()!;gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);gl.useProgram(pr)
    const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
    const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
    const uR=gl.getUniformLocation(pr,'r'),uT=gl.getUniformLocation(pr,'t'),uM=gl.getUniformLocation(pr,'m')
    let raf=0,run=true,mx=.35,my=.1,tx=mx,ty=my
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const resize=()=>{const d=Math.min(window.devicePixelRatio||1,1)*0.8;canvas.width=canvas.clientWidth*d;canvas.height=canvas.clientHeight*d;gl.viewport(0,0,canvas.width,canvas.height)}
    resize();window.addEventListener('resize',resize)
    const io=new IntersectionObserver(e=>{run=e[0].isIntersecting;if(run&&!reduced)raf=requestAnimationFrame(frame)},{threshold:.02});io.observe(cv)
    const move=(e:PointerEvent)=>{const b=canvas.getBoundingClientRect();tx=((e.clientX-b.left)/b.width-.5)*1.4;ty=-((e.clientY-b.top)/b.height-.5)}
    window.addEventListener('pointermove',move,{passive:true})
    const t0=performance.now()
    function frame(now:number){if(!run)return;mx+=(tx-mx)*.04;my+=(ty-my)*.04
      gl.uniform2f(uR,canvas.width,canvas.height);gl.uniform1f(uT,(now-t0)/1000);gl.uniform2f(uM,mx,my)
      gl.drawArrays(gl.TRIANGLES,0,3);raf=requestAnimationFrame(frame)}
    if(reduced){gl.uniform2f(uR,canvas.width,canvas.height);gl.uniform1f(uT,14);gl.uniform2f(uM,mx,my);gl.drawArrays(gl.TRIANGLES,0,3)}
    else raf=requestAnimationFrame(frame)
    return ()=>{cancelAnimationFrame(raf);io.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('pointermove',move)}
  },[])
  return <canvas ref={ref} className="silk-canvas" aria-hidden="true" />
}


/* v11 library-derived elements, original code, licences in report:
   Aceternity Background Beams + Spotlight, Magic UI Marquee + Border Beam
   + Animated Shiny Text (MIT), React Bits Aurora/Silk/BlurText
   (MIT+Commons, own product), 21st.dev aurora/spotlight concepts. */

/* Magic UI Noise Texture adapted, MIT, Copyright Magic UI, credit @chishiyac.
   Source retrieved https://magicui.design/r/noise-texture.json Docs https://magicui.design/docs/components/noise-texture */
function NoiseTexture(){const id='dropimus-noise';return <svg className="noise-texture" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><filter id={id}><feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="4" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="0.55"/><feFuncG type="linear" slope="0.55"/><feFuncB type="linear" slope="0.55"/></feComponentTransfer></filter><rect width="100%" height="100%" filter={`url(#${id})`} opacity="0.5"/></svg>}
/* Combined library-derived layers: Aceternity Dotted Glow + Beams Collision,
   Magic UI Flickering Grid + Retro Grid + Dither, React Bits Letter Glitch. */
function SignalLayers(){return <><div className="dotted-glow" aria-hidden="true"/><div className="flicker-grid" aria-hidden="true"/><div className="retro-floor" aria-hidden="true"/><div className="crt-vignette" aria-hidden="true"/><NoiseTexture/></>}

function Beams(){return <svg className="beams" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
 {[80,220,390,560,730,900,1070,1240,1380].map((x,i)=><path key={x} className="beam" style={{animationDelay:`${i*0.55}s`}} d={`M ${x} -120 C ${x+70} 240, ${x-60} 560, ${x+40} 980`} />)}
</svg>}
function Marquee(){const items=['Jobs worked daily','Grants hunted','Scholarships tracked','Approval before sending','Evidence you keep','7-day operating window']
 return <div className="marquee" aria-hidden="true"><div className="marquee-track">{[...items,...items].map((t,i)=><span key={i}>{t}<i>◆</i></span>)}</div></div>}

const OPERATOR_FOCUS: { slug: string; variant: 'jobs' | 'grant' | 'opportunity'; tag: string; word: string; img: string; fallback: string; title: React.ReactNode }[] = [
  { slug: 'job-application-operator', variant: 'jobs', tag: '01 · Careers', word: 'JOBS', img: '/img/jobs.svg', fallback: '/op-jobs.jpg', title: <>Job Application Operator</> },
  { slug: 'scholarship-operator', variant: 'grant', tag: '02 · Funding', word: 'FUNDING', img: '/img/funding.svg', fallback: '/op-grant.jpg', title: <>Grant &amp; Scholarship Hunter</> },
  { slug: 'grant-hunter-operator', variant: 'opportunity', tag: '03 · Discovery', word: 'DISCOVERY', img: '/img/discovery.svg', fallback: '/op-opportunity.jpg', title: <>Opportunity Hunter</> },
]

function OperatorCard({ offer, focus, onNavigate }: { offer: Offer; focus: typeof OPERATOR_FOCUS[number]; onNavigate: (hash: string) => void }) {
  return <article className={`op-row op-${focus.variant} scroll-reveal`} onPointerMove={(e)=>{const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--rx',String(-((e.clientY-r.top)/r.height-.5)*5));e.currentTarget.style.setProperty('--ry',String(((e.clientX-r.left)/r.width-.5)*7))}} onPointerLeave={(e)=>{e.currentTarget.style.setProperty('--rx','0');e.currentTarget.style.setProperty('--ry','0')}}>
    <div className="op-evidence" aria-label={`${offer.name} evidence structure`}>
      <div className="op-photo"><img src={focus.img} alt="" loading="eager" decoding="async" onError={(e)=>{const t=e.currentTarget; if(!t.src.endsWith(focus.fallback)) t.src=focus.fallback}} /><span className="op-word" aria-hidden="true">{focus.word}</span></div>
      <div className="op-ev-head"><span>{focus.tag}</span><span>Evidence you keep</span></div>
      {offer.proof.map((item, i) => <div className="op-ev-row" key={item}><span className="op-ev-no">{String(i + 1).padStart(2, '0')}</span><span>{item}</span><span className="op-ev-state">{i === offer.proof.length - 1 ? 'Tracked' : 'Shown'}</span></div>)}
      <div className="op-ev-foot"><span>Approval gate</span><strong>Nothing sends without you</strong></div>
    </div>
    <div className="op-row-copy">
      <span className="op-index">{focus.tag}</span>
      <h3>{focus.title}</h3>
      <p>{offer.outcome}</p>
      <ul>{offer.included.slice(0,3).map(i=><li key={i}>{i}</li>)}</ul>
      <div className="op-row-foot">
        <div className="op-price"><strong>{offer.pilotDisplay}</strong><span>{offer.scope}</span></div>
        <div className="op-row-actions">
          <a className="button button-dark" href={`#/start/${offer.slug}`} onClick={() => onNavigate(`#/start/${offer.slug}`)}>Hire this operator</a>
          <a className="outcome-text-link" href={`#/outcome/${offer.slug}`} onClick={() => onNavigate(`#/outcome/${offer.slug}`)}>Details</a>
        </div>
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

const QUEUE: Record<string,{label:string;slug:string;rows:[string,string,string][]}> = {
  jobs:{label:'Jobs',slug:'job-application-operator',rows:[['Matched roles found','Daily search','Working'],['Applications tailored','Your CV, once','Prepared'],['Batch awaiting you','Nothing sent yet','Approve'],['Replies tracked','Evidence shown','Tracked']]},
  funding:{label:'Grants',slug:'scholarship-operator',rows:[['Eligibility checked','Profile, once','Working'],['Essays drafted','Deadline tracked','Prepared'],['Batch awaiting you','Nothing sent yet','Approve'],['Submissions logged','Evidence shown','Tracked']]},
  discovery:{label:'Discovery',slug:'grant-hunter-operator',rows:[['Opportunities scored','Fit checked first','Working'],['Submissions prepared','Boundaries respected','Prepared'],['Batch awaiting you','Nothing sent yet','Approve'],['Next actions queued','Evidence shown','Tracked']]},
}

function LandingPage({ proof, offers, onNavigate }: { proof?: React.ReactNode; offers: Offer[]; onNavigate: (hash: string) => void }) {
  const [tab,setTab]=useState<'jobs'|'funding'|'discovery'>('jobs')
  const [released,setReleased]=useState(false)
  const q=QUEUE[tab]
  const price=offers.find(o=>o.slug===q.slug)?.pilotDisplay
  return <main>
    <section className="outcome-hero">
      <SilkCanvas /><Beams /><SignalLayers /><div className="hero-spotlight" aria-hidden="true" /><div className="hero-grain" aria-hidden="true" /><div className="hero-giant" aria-hidden="true">DROPIMUS</div>
      <div className="outcome-hero-copy">
        <h1>Choose an<br /><em>outcome.</em></h1>
        <p className="outcome-lede">Tell us what you are pursuing. An operator researches, prepares and executes for a full operating window. You approve anything sent in your name.</p>
        <div className="outcome-actions">
          <a className="button button-dark" href="/outcomes/">Hire an operator</a>
          <a className="outcome-text-link" href="/#how">See how it works</a>
        </div>
        <p className="cta-terms">{price && price!=='—' ? `${price} per 7-day window. ` : ''}Approval before anything is submitted. Evidence is yours.</p>
        <div className="hero-tabs" role="tablist" aria-label="Operator type">
          {(Object.keys(QUEUE) as typeof tab[]).map(k=><button key={k} role="tab" aria-selected={tab===k} className={tab===k?'is-on':''} onClick={()=>{setTab(k);setReleased(false)}}>{QUEUE[k].label}</button>)}
        </div>
      </div>
      <div className="hero-stage">
        <div className={`gate ${released ? 'is-released' : ''}`} aria-label="Approval gate demonstration">
          <div className="gate-head"><span>Unsent batch</span><span className="gate-state">{released ? 'Released by you' : 'Held for your approval'}</span></div>
          <div className="gate-progress" aria-hidden="true"><span className="gate-flow" /></div>
          <div className="gate-rows">
            {q.rows.map(([a,b,c])=><div className="queue-row" key={a}><div><strong>{a}</strong><span>{b}</span></div><em className={c==='Approve' && !released ? 'is-approve' : ''}>{c==='Approve' && released ? 'Approved' : c}</em></div>)}
          </div>
          <div className="gate-receipt" aria-live="polite">{released ? 'Evidence receipt: batch released only after your approval. This is a demonstration, no real batch was sent.' : 'Nothing has been sent. The batch stops at your authority.'}</div>
          <button type="button" className="button gate-btn" onClick={() => setReleased((v) => !v)}>{released ? 'Reset demonstration' : 'Approve this batch'}</button>
        </div>
      </div>
    </section>

    <Marquee />
    <section className="scene operators-scene" id="outcomes">
      <div className="scene-head scroll-reveal">
        <div><h2>Operators, not<br />another app.</h2></div>
        <p>Three ways in. Each one is a person-grade pursuit worked daily, with your approval gate and evidence at every step.</p>
      </div>
      <OperatorGrid offers={offers} onNavigate={onNavigate} />
      <p className="scene-more"><a className="outcome-text-link" href="/outcomes/">Browse all operators</a></p>
    </section>

    <section className="scene process-scene" id="how">
      <div className="scene-head scroll-reveal">
        <div><h2>How it works.</h2></div>
        <p>Simple enough to explain in one breath. That is the point.</p>
      </div>
      <div className="process-progress" aria-hidden="true"><span /></div>
      <div className="outcome-steps">
        <article className="outcome-step"><span className="stage-number">01</span><h3>We set up your operator</h3><p>You explain the pursuit once: CV, profile or objective, plus the boundaries we must respect.</p></article>
        <article className="outcome-step"><span className="stage-number">02</span><h3>Your operator works</h3><p>Daily search, eligibility checks, preparation and execution across your operating window.</p></article>
        <article className="outcome-step"><span className="stage-number">03</span><h3>You see the evidence</h3><p>Every submission, reply and next action on your status page. Yours to inspect and keep.</p></article>
      </div>
    </section>

    <section className="scene approval-scene" id="demo">
      <div className="approval-grid">
        <div className="approval-copy scroll-reveal">
          <h2>Approval before anything is sent in your name.</h2>
          <p>Your operator prepares the batch. You review it. Nothing is submitted, sent or spent until you approve. That gate is the product, not a feature.</p>
          <div className="outcome-actions"><a className="button button-dark" href="/outcomes/">Pick an operator</a><a className="outcome-text-link" href="/outcomes/#/status">See your status page</a></div>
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
        <div><h2>Before you hand it over.</h2></div>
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
      <div className="final-copy scroll-reveal">
        <h2>Tell us where work gets stuck.</h2>
        <p>Not sure which operator fits? Describe what you are pursuing and we will point you to the right operator.</p>
        <a className="button button-dark" href="mailto:contact@dropimus.com">contact@dropimus.com</a>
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
  return <main className="catalog-page">
    <section className="catalog-hero"><SilkCanvas /><Beams /><SignalLayers /><div className="hero-spotlight" aria-hidden="true" />
            <div className="catalog-hero-copy">
        
        <h1><span className="hero-line"><span>Choose an outcome.</span></span><span className="hero-line"><span>We show <em>the work.</em></span></span></h1>
        <p className="outcome-lede">Buy an operating window. Your operator researches, prepares and executes. You approve anything sent in your name, and the evidence is yours.</p>
      </div>
    </section>
    <section className="outcome-catalog" id="outcomes">
      <OperatorGrid offers={offers} onNavigate={onNavigate} />
      <div className="also-head"><h2>All <em>outcomes.</em></h2><p>Every outcome Dropimus markets, in one place. {offers.length} operators, same approval gate, same evidence. Open one to see exactly what is included.</p></div>
      <div className="all-outcomes" aria-label="All marketed outcomes">
        {offers.map((offer, i) => { const r = RELIEF[offer.slug] || { pain: offer.pain, relief: offer.outcome }; return <article className="outcome-tile" key={offer.slug}>
          <div className="tile-top"><span className="tile-no">{String(i + 1).padStart(2, '0')}</span><span className="tile-scope">{offer.scope}</span></div>
          <h3>{offer.name.replace(' Pilot', '')}</h3>
          <p className="tile-pain">{r.pain}</p>
          <p className="tile-relief">{r.relief}</p>
          <div className="tile-foot"><div className="tile-price"><strong>{offer.pilotDisplay}</strong><span>{offer.depositDisplay !== '—' ? `${offer.depositDisplay} deposit` : 'per operating window'}</span></div>
          <div className="tile-actions"><a className="button button-dark" href={`#/start/${offer.slug}`} onClick={() => onNavigate(`#/start/${offer.slug}`)}>Hire</a><a className="outcome-text-link" href={`#/outcome/${offer.slug}`} onClick={() => onNavigate(`#/outcome/${offer.slug}`)}>Details</a></div></div>
        </article> })}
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
        
        <h2>Set up. Worked.<br /><em>Proven.</em></h2>
        <p>You buy execution from Dropimus. We are accountable for the work, whoever or whatever executes it. Your input and your evidence stay yours.</p>
      </div>
      <div className="process-progress" aria-hidden="true"><span /></div>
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
  return <main className="outcome-page detail-page"><div className="outcome-page-inner">
    <a className="outcome-back" href="/outcomes/">← All outcomes</a>
    <div className="outcome-detail-head">
      <p className="detail-meta"><span>{offer.scope}</span><span>For {offer.buyer.toLowerCase()}</span></p>
      <h1>{offer.name.replace(' Pilot', '')}.</h1>
      <p className="flag-pain">{r.pain}</p>
      <p className="flag-relief">{r.relief}</p>
      {r.relief !== offer.outcome && <p>{offer.outcome}</p>}
    </div>
    <section className="detail-evidence" aria-label="Evidence you keep">
      <h2>Evidence you keep</h2>
      <div className="detail-evidence-grid">{offer.proof.map((item, i) => <div key={item}><span>{String(i + 1).padStart(2, '0')}</span><strong>{item}</strong></div>)}</div>
    </section>
    <div className="outcome-detail-grid">
      <div className="outcome-detail-copy"><OfferAccordions offer={offer} />{offer.bundle && <Accordion title="School bundle"><p>Admissions plus fee collection together are {bundle.pilotDisplay}, with a {bundle.depositDisplay} deposit, then {bundle.subDisplay} {bundle.subNote}.</p></Accordion>}</div>
      <aside className="outcome-buybox"><span className="buybox-label">Operating window</span><strong>{offer.pilotDisplay}</strong>
        <div><span>Deposit to start</span><b>{offer.depositDisplay}</b></div>
        <div><span>Scope</span><b>{offer.scope}</b></div>
        <div><span>After the window</span><b>{offer.subDisplay}</b></div>
        <a className="button button-dark" href={`#/start/${offer.slug}`} onClick={() => onNavigate(`#/start/${offer.slug}`)}>Hire this operator</a>
        <p>{currencyNote} You approve every batch before anything sends in your name. Your list and proof stay yours.</p>
        <p className="buybox-contact">Questions first? <a href="mailto:contact@dropimus.com">contact@dropimus.com</a></p>
      </aside>
    </div>
  </div></main>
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
