// Victor, 30 Dec 2026: needs-info must not make the buyer do the
// agent's work. CV, documents, brief and confirmed profile are source
// first. Only genuinely blocking legal, identity, payment-authorisation
// or specific-document items may interrupt, bundled once.
const CATEGORIES = [
  ['cv_profile', /\b(cv|resume|linkedin|github|portfolio|profile links?|employers and education|education history|career file|paste your cv)\b/i],
  ['experience_years', /\b(years? (of )?experience|experience years?|how many years|how long have you worked|worked professionally)\b/i],
  ['stack', /\b(primary stack|tech stack|languages|frameworks|skills|programming tools|libraries you use|tools you use)\b/i],
  ['qualification', /\b(degree|qualification|cgpa|grade|graduation year|transcript)\b/i],
  ['study_level', /\b(second bachelor|master'?s|study level|undergraduate|postgraduate)\b/i],
  ['salary', /\b(current (pay|salary)|desired (pay|salary)|salary|sal\s*ary|compensation|pay range|pay expectation)\b/i],
  ['eligibility_mismatch', /\b(eligible|eligibility|work authori[sz]ation|authori[sz]ed to work|legally permitted to (take|work)|country restriction|india listed|replace (this|the) item)\b/i],
  ['english_test', /\b(ielts|toefl|duolingo|english test)\b/i],
  ['funding_level', /\b(fully funded|partial scholarships?|funding level)\b/i],
  ['notice_start', /\b(notice period|start date|availability)\b/i],
  ['exclusions', /\b(exclude|exclusions|companies to avoid|role types to avoid)\b/i],
  ['date_of_birth', /\b(date of birth|dob|age limit)\b/i],
  ['legal_identity', /\b(legal name|identity confirmation|identity document|passport|national id|declaration|sign the|signature)\b/i],
  ['payment_authorisation', /\b(pay|payment|fee|gas|spend|authori[sz]e (the )?(payment|fee|spend))\b/i],
  ['specific_document', /\b(upload|provide|confirm).{0,80}\b(certificate|transcript|statement|referee|reference letter|document)\b/i],
  ['account_auth', /\b(sign in|log in|create (an )?account|sign up|otp|captcha|two.factor|authenticate)\b/i],
  ['genuine_confirmation', /\b(confirm|confirmation)\b.{0,90}\b(travel|overlap|time ?zone|own words|why (this|you)|relocat|visa|sponsor|start date commitment)\b|\b(travel|overlap|own words)\b.{0,60}\b(confirm|commit|accept)\b/i],
  ['personal_detail', /\b(phone number|mobile number|current city|city of residence|country of residence|current address|home address|nationality|referee (name|email|phone|contact)|emergency contact|gender|marital status)\b/i],
]
const DERIVABLE = new Set(['cv_profile','experience_years','stack','qualification','study_level','english_test','funding_level','notice_start','exclusions'])
const BLOCKING = new Set(['date_of_birth','legal_identity','payment_authorisation','specific_document','account_auth','personal_detail','genuine_confirmation'])
export function needsInfoCategories(note) {
  const text = String(note || '')
  return CATEGORIES.filter(([, re]) => re.test(text)).map(([key]) => key)
}
export function validateNeedsInfo(note, context = {}) {
  const categories = needsInfoCategories(note)
  const known = new Set(context.knownCategories || [])
  const reasked = categories.filter((c) => known.has(c))
  const errors = []
  if (reasked.length) errors.push(`Already held, never re-ask: ${reasked.join(', ')}. Use the stored fact and continue.`)
  if (categories.includes('salary')) errors.push('Salary is never a buyer question. Research the market and choose a defensible desired range from CV, role, seniority and market. Never invent personal current pay; if a form requires current pay without truthful estimate labelling, replace or park that item.')
  if (categories.includes('eligibility_mismatch')) errors.push('Eligibility mismatch is agent work. Replace or park the mismatched item automatically and continue with eligible items; do not ask the buyer to decide eligibility.')
  const hasSource = Boolean(context.hasDocuments || context.hasProfile || context.hasBrief)
  const derivable = categories.filter((c) => DERIVABLE.has(c))
  if (derivable.length && (hasSource || derivable.includes('experience_years') || derivable.includes('cv_profile'))) {
    errors.push(`Derivable from CV, documents, brief or profile: ${derivable.join(', ')}. Extract or infer it, record profile facts, and continue. Years of experience already in the CV are never asked.`)
  }
  const nonBlocking = categories.filter((c) => !BLOCKING.has(c) && c !== 'salary' && c !== 'eligibility_mismatch' && !derivable.includes(c))
  if (!categories.some((c) => BLOCKING.has(c)) && !errors.length) {
    errors.push('Needs-info is only for genuinely blocking legal, identity, payment-authorisation, account-auth or specific-document items not already held. Use defaults, extract from source, replace mismatches, or continue.')
  }
  if (nonBlocking.length && categories.some((c) => BLOCKING.has(c))) {
    errors.push(`Remove non-blocking questions from this interruption: ${nonBlocking.join(', ')}. Bundle only truly blocking items, once.`)
  }
  const questionCount = (String(note || '').match(/(?:^|\s)(?:\(\d+\)|\d+\))\s/g) || []).length
  if (questionCount > 3) errors.push('One interruption maximum, at most three truly blocking fields. Extract, default, replace or park everything else.')
  if (context.previousCategories?.length) {
    const repeated = categories.filter((c) => context.previousCategories.includes(c))
    if (repeated.length) errors.push(`Duplicate needs-info interruption for ${repeated.join(', ')}. Reuse the existing ask and answers; do not interrupt again.`)
    else if (!categories.some((c) => ['legal_identity','payment_authorisation','account_auth','personal_detail','genuine_confirmation'].includes(c))) {
      errors.push('One needs-info interruption per pursuit. A later interruption is allowed only for a new legal, identity, payment-authorisation, account-auth or genuinely missing personal-field blocker.')
    }
  }
  if (context.siblingCategories?.length) {
    const duplicate = categories.filter((c) => context.siblingCategories.includes(c))
    if (duplicate.length) errors.push(`Duplicate Scholarship/pursuit ask already open for ${duplicate.join(', ')}. Dedupe across pursuits and reuse one answer.`)
  }
  return { ok: errors.length === 0, categories, errors }
}
export function suppressDerivableNeedsFields(fields, context = {}) {
  if (!context.hasDocuments && !context.hasProfile && !context.hasBrief) return fields
  return (fields || []).filter((field) => {
    const cats = needsInfoCategories(`${field.label} ${field.question}`)
    return cats.some((c) => BLOCKING.has(c)) || !cats.some((c) => DERIVABLE.has(c) || c === 'salary' || c === 'eligibility_mismatch')
  })
}

export const NEEDS_INFO_BLOCKING_CATEGORIES = ['date_of_birth','legal_identity','payment_authorisation','specific_document','account_auth','personal_detail','genuine_confirmation']
export function validateStructuredNeedsInfo(fields, context = {}) {
  const errors = []
  if (!Array.isArray(fields) || !fields.length) return { ok: false, categories: [], errors: ['Structured needs_info_fields required: 1 to 3 blocking fields with category, kind, label and question.'] }
  if (fields.length > 3) errors.push('One interruption maximum, at most three structured blocking fields.')
  const categories = []
  for (const [i, field] of fields.entries()) {
    const category = String(field?.category || '')
    categories.push(category)
    if (!NEEDS_INFO_BLOCKING_CATEGORIES.includes(category)) errors.push(`Field ${i + 1} category must be a blocking enum, not ${category || 'missing'}.`)
    if (!['text','date','choice','upload','confirmation'].includes(field?.kind)) errors.push(`Field ${i + 1} kind must be text, date, choice, upload or confirmation.`)
    if (String(field?.label || '').trim().length < 3 || String(field?.label || '').length > 120) errors.push(`Field ${i + 1} label must be 3 to 120 characters.`)
    if (String(field?.question || '').trim().length < 10 || String(field?.question || '').length > 500) errors.push(`Field ${i + 1} question must be 10 to 500 characters.`)
    if (field?.item_id && !/^[A-Za-z0-9_-]{1,80}$/.test(field.item_id)) errors.push(`Field ${i + 1} item_id is invalid.`)
  }
  const labels = fields.map((f) => String(f?.label || '').trim().toLowerCase())
  if (new Set(labels).size !== labels.length) errors.push('Structured needs-info fields must be distinct; merge duplicates into one field.')
  for (const [i, field] of fields.entries()) {
    if (field?.category === 'personal_detail' && field?.source_checked !== true)
      errors.push(`Field ${i + 1}: personal_detail is allowed only after checking CV, documents, brief and profile. Set source_checked true only when the exact field is genuinely absent from every source held.`)
  }
  const SECRET = /\b(otp|one[- ]time code|password|passcode|seed phrase|private key|recovery code|card number|cvv)\b/i
  const CATEGORY_WORDS = {
    date_of_birth: /\b(date of birth|dob|birth date|age limit)\b/i,
    legal_identity: /\b(legal name|identity|declaration|signature|passport|national id)\b/i,
    payment_authorisation: /\b(authori[sz]e|payment|fee|spend|gas)\b/i,
    specific_document: /\b(certificate|transcript|statement|referee|reference letter|document|upload)\b/i,
    account_auth: /\b(sign in|log in|create (an )?account|sign up|authenticate|captcha|two.factor|account access)\b/i,
    genuine_confirmation: /\b(confirm|travel|overlap|own words|relocat|visa|sponsor)\b/i,
    personal_detail: /\b(phone|mobile|city|country of residence|address|nationality|referee|emergency contact|gender|marital)\b/i,
  }
  for (const [i, field] of fields.entries()) {
    const text = `${field?.label || ''} ${field?.question || ''}`
    if (SECRET.test(text)) errors.push(`Field ${i + 1}: secret collection refused. Never ask for OTP, password, seed, private key or card details. The buyer signs in themselves.`)
    const words = CATEGORY_WORDS[field?.category]
    if (words && !words.test(text)) errors.push(`Field ${i + 1}: question does not match declared category ${field.category}. Ask only the genuinely blocking item the category names.`)
    const commas = (String(field?.question || '').match(/,/g) || []).length
    if (commas >= 3) errors.push(`Field ${i + 1}: one field, one question. Split bundled subquestions into separate counted fields.`)
  }
  // Category enum is authority. A genuine specific-document upload names
  // the document itself (degree certificate, transcript, IELTS result);
  // those nouns must not be reclassified as derivable profile questions.
  // Likewise distinct source-checked documents for a named item are not a
  // duplicate interruption merely because they share specific_document.
  const genuineDocuments = fields.length > 0 && fields.every((f) => f?.category === 'specific_document' && f?.kind === 'upload' && f?.source_checked === true)
  const noteContext = genuineDocuments ? { ...context, previousCategories: (context.previousCategories || []).filter((c) => c !== 'specific_document'), siblingCategories: (context.siblingCategories || []).filter((c) => c !== 'specific_document') } : context
  const noteCheck = validateNeedsInfo(fields.map((f, i) => `${i + 1}) ${f.label}: ${f.question}`).join('\n'), noteContext)
  for (const e of noteCheck.errors) {
    if (e.startsWith('Needs-info is only')) continue
    if (genuineDocuments && e.startsWith('Derivable from CV')) continue
    errors.push(e)
  }
  return { ok: errors.length === 0, categories, errors: [...new Set(errors)] }
}
export function structuredNeedsInfoNote(fields) {
  return fields.map((f, i) => `${i + 1}) ${String(f.label).trim()}: ${String(f.question).trim()}`).join('\n')
}


export function assessNeedsInfoAsk(note, context = {}) {
  const text = String(note || '').trim()
  const categories = needsInfoCategories(text)
  let derivable = categories.filter((c) => DERIVABLE.has(c) || c === 'salary' || c === 'eligibility_mismatch')
  if (categories.includes('specific_document')) derivable = derivable.filter((c) => !['qualification','english_test','study_level'].includes(c))
  const blocking = categories.filter((c) => BLOCKING.has(c))
  const questionCount = (text.match(/(?:^|\s)(?:\(\d+\)|\d+\))\s/g) || []).length
  const attached = (context.attachedDocumentNames || []).map((name) => String(name).toLowerCase())
  const documentSatisfied = blocking.includes('specific_document') && attached.some((name) =>
    /(certificate|transcript|statement|reference|referee|document|cv|resume)/.test(name)
    && /(certificate|transcript|statement|reference|referee|document|cv|resume)/.test(text.toLowerCase()))
  const scopeReset = /scope reset|third revision|revision rounds? (used|exhausted)|three .*rejections?/i.test(text)
  if (scopeReset && !/nothing needed|no action needed/i.test(text)) return { genuine: true, categories: [...categories, 'scope_reset'], blocking: [...blocking, 'scope_reset'], derivable: [], questionCount, reasons: [] }
  const reasons = []
  if (!text) reasons.push('empty_ask')
  if (derivable.length && !blocking.length) reasons.push(`derivable:${derivable.join(',')}`)
  if (!blocking.length) reasons.push('no_blocking_category')
  if (questionCount > 3) reasons.push('too_many_fields')
  if (documentSatisfied) reasons.push('document_already_held')
  if (/nothing needed|no action needed|agent (will|is) decid/i.test(text)) reasons.push('contradictory_no_action')
  return { genuine: reasons.length === 0, categories, blocking, derivable, questionCount, reasons }
}
