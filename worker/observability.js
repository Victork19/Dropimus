// Structured error observability (loop 3). Logs are for operators, so
// they carry only allowlisted, non-identifying fields: event, time,
// level, code, status, method, templated route, request id and error
// class name. Never logged: error message or stack (both can embed
// emails, order ids, tokens or document text), query string, headers,
// cookies, IP, user agent, request body or any buyer field.

const SAFE_CODE = /^[a-z][a-z0-9_]{1,63}$/
const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/
const SAFE_METHOD = /^(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)$/

// A path segment is kept only when it looks like a public route word or
// slug. Anything id-like, email-like, numeric or long becomes :id, so
// /api/public/invoices/<token> logs as /api/public/invoices/:id.
function safeSegment(segment) {
  let decoded = segment
  try { decoded = decodeURIComponent(segment) } catch { return ':id' }
  if (!decoded) return decoded
  if (decoded.includes('@')) return ':id'
  if (/^\d+$/.test(decoded)) return ':id'
  if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(decoded)) return ':id'
  if (/^(drp|vo|rfr|sch|ent|feas|ord|inv)[_-]/i.test(decoded)) return ':id'
  if (/^[A-Za-z0-9_-]{24,}$/.test(decoded) && /\d/.test(decoded)) return ':id'
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(decoded)) return ':id'
  return decoded
}

export function templatedRoute(pathname) {
  const path = String(pathname || '/').split('?')[0].split('#')[0]
  const templated = path.split('/').map(safeSegment).join('/')
  return (templated.startsWith('/') ? templated : `/${templated}`).slice(0, 160)
}

export function newRequestId() {
  return `req_${crypto.randomUUID().replaceAll('-', '').slice(0, 20)}`
}

export function structuredErrorEvent({ error = null, code = 'internal_error', status = 500,
  method = '', pathname = '/', requestId = '', now = new Date() } = {}) {
  return {
    event: 'dropimus_error',
    ts: now.toISOString(),
    level: Number(status) >= 500 ? 'error' : 'warn',
    code: SAFE_CODE.test(String(code)) ? String(code) : 'internal_error',
    status: Number.isFinite(Number(status)) ? Number(status) : 500,
    method: SAFE_METHOD.test(String(method).toUpperCase()) ? String(method).toUpperCase() : 'UNKNOWN',
    route: templatedRoute(pathname),
    requestId: /^req_[a-z0-9]{8,32}$/.test(String(requestId)) ? String(requestId) : newRequestId(),
    // Class name only. The message is deliberately dropped: provider and
    // database errors routinely echo the value that failed.
    errorName: error && SAFE_NAME.test(String(error.name || '')) ? String(error.name) : 'Error',
  }
}

export function logStructuredError(input, logger = console) {
  const event = structuredErrorEvent(input)
  logger.error(JSON.stringify(event))
  return event
}
