// Route OG/meta basics (loop 3). One map for known public routes only:
// unknown paths, the app host and the Desk host keep the shell as-is, so
// a dashboard or login URL never advertises a marketing canonical.
// Descriptions state no price and no count: prices and snapshot counts
// decay, and neither is decided here. Execution slug copy below is the
// copy already live before loop 3, preserved verbatim.

export const OG_IMAGE = 'https://dropimus.com/icon-512.png'

const EXECUTION_META = {
  'job-application-operator': ['Job Search & Applications', 'Open-capacity 3-Day Job Sprint ₦5,000 in Nigeria, USD 4.00 outside: minimum 10 roles researched, 5 screened, 2 prepared; caps 60, 25, 10. Submitted cap 20, minimum 0, open while capacity lasts. No job or interview is guaranteed.'],
  'scholarship-operator': ['Scholarship Pursuit', 'Open-capacity 3-Day Scholarship Sprint ₦5,000 in Nigeria, USD 4.00 outside: minimum 8 researched, 4 screened, 2 packs prepared; caps 30, 12, 4. Submitted cap 4, minimum 0, open while capacity lasts. Awards are not guaranteed.'],
  'grant-hunter-operator': ['Funding & Grant Pursuit', 'Open-capacity 3-Day Funding Sprint ₦5,000 in Nigeria, USD 4.00 outside: minimum 5 researched, 2 screened, 1 draft pack; caps 20, 8, 2. Submitted cap 2, minimum 0, open while capacity lasts. Awards are not guaranteed.'],
  'client-acquisition-operator': ['Client Acquisition', 'Open-capacity 3-Day Client Sprint ₦5,000 in Nigeria, USD 4.00 outside: minimum 15 researched, 8 qualified, 5 contact-ready; caps 60, 25, 20. Outreach sent cap 20, minimum 0, open while capacity lasts. Clients and revenue are not guaranteed.'],
  'airdrop-hunting-operator': ['Airdrop Eligibility & Monitoring', 'Open-capacity 3-Day Airdrop Sprint ₦5,000, one public wallet: minimum 10 researched, 5 eligibility-checked, 1 prepared, 3 monitoring checks; claims cap 5, minimum 0, open while capacity lasts. No reward is guaranteed and points are worth zero until paid.'],
}

const ROUTE_META = {
  '/': ['Dropimus · Choose an execution', 'Choose one. We do the work. You buy execution, we show the work: submitted minimum 0, evidence in your dashboard, no outcome guaranteed.'],
  '/executions': ['Executions · Dropimus', 'Five execution sprints: jobs, scholarships, funding, clients and airdrop eligibility. Agents work a paid window and proof lives in your dashboard. No outcome is guaranteed.'],
  '/scholarships': ['Scholarship Pursuit · Dropimus', 'Labelled scholarship routes and preparation help inside Scholarship Pursuit. Submitted minimum 0, awards are not guaranteed, and deadlines are confirmed on the official programme page.'],
  '/contact': ['Contact · Dropimus', 'Contact Dropimus about an order, a correction or a question. Signed-in buyers can open a support case tied to their order.'],
  '/privacy': ['Privacy · Dropimus', 'Read the Dropimus privacy policy.'],
  '/terms': ['Terms · Dropimus', 'Read the Dropimus terms.'],
  '/refunds': ['Refunds · Dropimus', 'Read the Dropimus refund policy.'],
  '/refund-policy': ['Refunds · Dropimus', 'Read the Dropimus refund policy.'],
  '/csv-licence': ['CSV licence · Dropimus', 'Read the licence for the personal scholarship database CSV.'],
  '/csv-license': ['CSV licence · Dropimus', 'Read the licence for the personal scholarship database CSV.'],
  '/data-methodology': ['Data methodology · Dropimus', 'How the scholarship counts and labels are built, what verified means, and the limits of a dated snapshot.'],
}

export function routeMetaFor(pathname) {
  const path = String(pathname || '/').replace(/\/$/, '') || '/'
  const slug = path.match(/^\/executions\/([a-z0-9][a-z0-9-]{2,63})$/)?.[1]
  if (slug && EXECUTION_META[slug]) {
    const [name, description] = EXECUTION_META[slug]
    return { title: `${name} execution · Dropimus`, description, canonical: `https://dropimus.com/executions/${slug}` }
  }
  const entry = ROUTE_META[path]
  if (!entry) return null
  const [title, description] = entry
  return { title, description, canonical: `https://dropimus.com${path === '/' ? '/' : path}` }
}

const escapeAttr = (value) => String(value)
  .replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;')

// Replace a tag when present, insert before </head> when absent, so the
// shell and the worker cannot drift into duplicate OG tags.
function upsert(html, pattern, tag) {
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace('</head>', `${tag}</head>`)
}

export function applyRouteMeta(html, pathname) {
  const meta = routeMetaFor(pathname)
  if (!meta || !html.includes('</head>')) return html
  const title = escapeAttr(meta.title)
  const description = escapeAttr(meta.description)
  const canonical = escapeAttr(meta.canonical)
  let out = html
  out = upsert(out, /<title>[^<]*<\/title>/, `<title>${title}</title>`)
  out = upsert(out, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${description}" />`)
  out = upsert(out, /<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${canonical}" />`)
  out = upsert(out, /<meta property="og:site_name" content="[^"]*" \/>/, '<meta property="og:site_name" content="Dropimus" />')
  out = upsert(out, /<meta property="og:type" content="[^"]*" \/>/, '<meta property="og:type" content="website" />')
  out = upsert(out, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`)
  out = upsert(out, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${description}" />`)
  out = upsert(out, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${canonical}" />`)
  out = upsert(out, /<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${OG_IMAGE}" />`)
  out = upsert(out, /<meta property="og:image:alt" content="[^"]*" \/>/, '<meta property="og:image:alt" content="Dropimus" />')
  out = upsert(out, /<meta name="twitter:card" content="[^"]*" \/>/, '<meta name="twitter:card" content="summary" />')
  out = upsert(out, /<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${title}" />`)
  out = upsert(out, /<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${description}" />`)
  out = upsert(out, /<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${OG_IMAGE}" />`)
  return out
}
