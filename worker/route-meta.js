// Route OG/meta basics (loop 3). One map for known public routes only:
// unknown paths, the app host and the Desk host keep the shell as-is, so
// a dashboard or login URL never advertises a marketing canonical.
// Descriptions state no price and no count: prices and snapshot counts
// decay, and neither is decided here. Execution slug copy below is the
// copy already live before loop 3, preserved verbatim.

export const OG_IMAGE = 'https://dropimus.com/icon-512.png'

const EXECUTION_META = {
  'job-application-operator': ['Job Search Sprint', 'Flagship Job Search Sprint, controlled cohort ₦5,000 in Nigeria, USD 4.00 outside: roles researched, screened, tailored and prepared through three days, actual work and proof in your dashboard. Permitted submissions shown with receipts. No job or interview is guaranteed.'],
  'scholarship-operator': ['Scholarship Pursuit', 'Scholarship Pursuit: database only ₦4,900 in Nigeria, USD 4.00 outside, or Full Access + Preparation Workflows ₦14,900, USD 12.00 outside, with 10 qualifying preparation workflows over 14 days. Permitted submissions shown with receipts. Awards are not guaranteed.'],
  'grant-hunter-operator': ['Funding & Grant Pursuit', 'Funding & Grant Pursuit is paused for new purchases during the controlled flagship cohort. Existing orders keep fulfilment and refund rights. Awards are not guaranteed.'],
  'client-acquisition-operator': ['Client Acquisition Sprint', 'Flagship Client Acquisition Sprint, controlled cohort ₦5,000 in Nigeria, USD 4.00 outside: prospects researched, qualified and personalised outreach prepared through three days, actual work and proof in your dashboard. Documented outreach where permitted. Clients and revenue are not guaranteed.'],
}

const ROUTE_META = {
  '/': ['Dropimus · Choose an execution', 'Choose one. We do the work. You buy execution, we show the work: actual work and evidence in your dashboard, no outcome guaranteed.'],
  '/executions': ['Executions · Dropimus', 'Two flagship sprints: Job Search and Client Acquisition. Scholarship Pursuit sells database only and Full Access + Preparation Workflows. Grant is paused for new purchases. Proof lives in your dashboard. No outcome is guaranteed.'],
  '/scholarships': ['Scholarship Pursuit · Dropimus', 'Labelled scholarship routes: database only, or Full Access + Preparation Workflows with preparation help. Permitted submissions are shown with receipts, awards are not guaranteed, and deadlines are confirmed on the official programme page.'],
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

export function stripPrerenderedLanding(html) {
  const start = html.indexOf('<div id="root">')
  const script = html.indexOf('</body>', start)
  if (start < 0 || script < 0 || !html.includes('data-prerendered-landing')) return html
  return html.slice(0, start) + '<div id="root"></div>' + html.slice(script)
}
