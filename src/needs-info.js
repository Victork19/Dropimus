import { assessNeedsInfoAsk, needsInfoCategories, suppressDerivableNeedsFields } from './needs-info-policy.js'
// One structured needs-info template per pursuit (Victor, 29 Dec 2026).
// A stale ask must never render as a wall of duplicates: repeated
// questions collapse to one field, a CV already attached satisfies the
// upload field instead of asking again, and the same pursuit can only
// appear once in Approvals however many times it was delivered.

const norm = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function attachedDocumentNames(docs) {
  const seen = new Set()
  const names = []
  for (const doc of Array.isArray(docs) ? docs : []) {
    const name = String(doc?.fileName || 'document').trim() || 'document'
    const identity = String(doc?.contentSha256 || '').trim().toLowerCase()
      || `${name.toLowerCase()}|${Number(doc?.fileSizeBytes || 0)}`
    if (seen.has(identity) || seen.has(`name:${name.toLowerCase()}`)) continue
    seen.add(identity)
    seen.add(`name:${name.toLowerCase()}`)
    names.push(name)
  }
  return names
}

export function dedupeLinkableDocuments(docs, attachedNames = []) {
  const attached = new Set(attachedNames.map((name) => String(name).toLowerCase()))
  const seen = new Set()
  const out = []
  for (const doc of Array.isArray(docs) ? docs : []) {
    const name = String(doc?.fileName || '').trim()
    if (!name || attached.has(name.toLowerCase())) continue
    const identity = String(doc?.contentSha256 || '').trim().toLowerCase()
      || `${name.toLowerCase()}|${Number(doc?.fileSizeBytes || 0)}`
    if (seen.has(identity) || seen.has(`name:${name.toLowerCase()}`)) continue
    seen.add(identity)
    seen.add(`name:${name.toLowerCase()}`)
    out.push(doc)
  }
  return out
}

export function genuineNeedsInfo(entry) {
  if (!entry || entry.status !== 'needs_info') return { genuine: false, fields: [], reasons: ['not_needs_info'] }
  const attached = attachedDocumentNames(entry.inputDocuments)
  const assessment = assessNeedsInfoAsk(entry.operatorNote || '', { attachedDocumentNames: attached })
  const open = entry.openNeedsInfo || (Array.isArray(entry.needsInfoHistory) ? entry.needsInfoHistory.find((row) => row.status === 'open') : null)
  const structured = Array.isArray(open?.fields) && open.fields.length ? open.fields.map((field, index) => ({
    key: field.item_id || field.key || `structured-${index}`,
    label: field.label || 'Missing detail',
    question: field.question || field.label || 'Send the missing detail.',
    kind: field.kind || 'text',
    category: field.category || null,
    itemId: field.item_id || null,
    satisfiedBy: [],
  })) : null
  const parsed = structured ? { why: '', outro: '', fields: structured, attached } : parseNeedsInfo(entry.operatorNote || '', attached)
  const context = {
    hasDocuments: attached.length > 0,
    hasProfile: Boolean(entry.profileFacts?.some((fact) => fact.status === 'confirmed')),
    hasBrief: Boolean(entry.inputPack && Object.keys(entry.inputPack).length),
  }
  const fields = suppressDerivableNeedsFields(parsed.fields, context)
    .filter((field) => !(field.satisfiedBy?.length))
  return { ...assessment, genuine: assessment.genuine && fields.length > 0, fields, parsed }
}

export function dedupeApprovalOrders(orders) {
  const byId = new Map()
  for (const entry of Array.isArray(orders) ? orders : []) {
    if (!entry?.id) continue
    const existing = byId.get(entry.id)
    if (!existing || String(entry.updatedAt || '') >= String(existing.updatedAt || '')) byId.set(entry.id, entry)
  }
  const entries = [...byId.values()]
  const genuineSlugs = new Set(entries.filter((entry) => entry.status === 'awaiting_approval' || genuineNeedsInfo(entry).genuine).map((entry) => entry.slug).filter(Boolean))
  const seen = new Map()
  for (const entry of entries) {
    if (entry.status === 'needs_info' && genuineSlugs.has(entry.slug) && !genuineNeedsInfo(entry).genuine) continue
    const assessment = genuineNeedsInfo(entry)
    const key = entry.status === 'needs_info' && assessment.genuine
      ? `needs:${entry.slug || entry.id}:${[...(assessment.blocking || [])].sort().join(',')}`
      : entry.id
    const existing = seen.get(key)
    if (!existing || String(entry.updatedAt || '') >= String(existing.updatedAt || '')) seen.set(key, entry)
  }
  return [...seen.values()]
}

function needsLabel(q) {
  const t = q.toLowerCase()
  if (/date of birth|\bdob\b/.test(t)) return 'Date of birth'
  if (/transcript/.test(t)) return 'Transcript'
  if (/certificate/.test(t)) return 'Certificate'
  if (/passport/.test(t)) return 'Passport'
  if (/stack|languages|frameworks/.test(t)) return 'Primary stack'
  if (/countr|region|authorised|authorized|work remotely/.test(t)) return 'Countries you can work from'
  if (/salary|contract/.test(t)) return 'Salary and contract type'
  if (/notice|start date/.test(t)) return 'Notice period and start date'
  if (/exclude|companies|role types/.test(t)) return 'Exclusions'
  if (/\bcv\b|resume/.test(t)) return 'CV and profile links'
  if (/english|language test|ielts|toefl/.test(t)) return 'English test'
  if (/funded|funding|partial/.test(t)) return 'Funding level'
  if (/grade|cgpa|qualification/.test(t)) return 'Qualification and grade'
  if (/bachelor|masters|study level/.test(t)) return 'Study level'
  const clean = q.replace(/^(your|the|any)\s+/i, '').split(/[.,(]/)[0].trim()
  return clean.length > 42 ? clean.slice(0, 42).trim() + '...' : clean.charAt(0).toUpperCase() + clean.slice(1)
}

const isCvAsk = (text) => /\bcv\b|resume/i.test(text) && !/date of birth|transcript|certificate|passport|english test|reference letter/i.test(text)

export function parseNeedsInfo(note, attachedNames = []) {
  const attached = [...new Set((attachedNames || []).map((name) => String(name).trim()).filter(Boolean))]
  const text = String(note || '').trim().replace(/\s+/g, ' ')
  const parts = text.split(/(?:^|\s)(?:\(\d+\)|\d+\))\s*/).map((part) => part.trim()).filter(Boolean)

  let why = ''
  let outro = ''
  let questions = []
  if (parts.length < 3) {
    questions = [text || 'Send the missing detail.']
  } else {
    why = parts[0].replace(/also confirm:?$/i, '').replace(/please confirm:?$/i, '').trim()
    questions = parts.slice(1)
    const lastQ = questions[questions.length - 1]
    const outroMatch = lastQ.match(/^(.*?)\.\s+((?:Once|After|Then|I will|Your AI agent will)\b.*)$/i)
    if (outroMatch) { questions[questions.length - 1] = outroMatch[1].trim(); outro = outroMatch[2].trim() }
  }

  const fields = []
  const seen = new Set()
  const pushField = (field) => {
    const keys = [`label:${norm(field.label)}`, `question:${norm(field.question)}`]
    if (keys.some((key) => seen.has(key))) return
    keys.forEach((key) => seen.add(key))
    fields.push(field)
  }

  // The CV ask can appear in the intro and again as a numbered
  // question. It is one field, once, however the agent phrased it.
  const cvInWhy = isCvAsk(why)
  const cvQuestion = questions.find((q) => isCvAsk(q))
  if (cvInWhy || cvQuestion) {
    const satisfiedBy = attached.length ? attached : []
    pushField({
      key: 'cv',
      label: 'CV and profile links',
      kind: 'upload',
      satisfiedBy,
      question: satisfiedBy.length
        ? `Already attached: ${satisfiedBy.join(', ')}. No re-upload needed. Add profile links only if you want them used too.`
        : 'Upload your current CV, or paste LinkedIn, GitHub or portfolio links. Applications use only your real employers, dates, stack and metrics.',
    })
    why = why.replace(/please upload[^.]*\./i, '').trim()
  }
  for (const q of questions) {
    if (isCvAsk(q)) continue
    const question = q.replace(/\.$/, '') + '.'
    pushField({ key: norm(needsLabel(q)).replaceAll(' ', '-'), label: needsLabel(q), question, kind: /upload|attach|document|certificate|transcript|passport/i.test(q) ? 'upload' : 'text', satisfiedBy: [] })
  }
  if (!fields.length) pushField({ key: 'detail', label: 'Missing detail', question: text || 'Send the missing detail.', kind: 'text', satisfiedBy: [] })
  // An intro that merely repeats a field adds a second wall line.
  if (why && fields.some((field) => norm(why) === norm(field.question) || norm(why).startsWith(norm(field.label)))) why = ''
  return { why, outro, fields, attached }
}

export function needsInfoStorageKey(entry) {
  // Draft answers belong to one exact ask. A superseding ask gets a
  // fresh template instead of inheriting stale answers by position.
  const note = String(entry?.operatorNote || '')
  let hash = 5381
  for (let i = 0; i < note.length; i += 1) hash = ((hash << 5) + hash + note.charCodeAt(i)) >>> 0
  return `drp_needs_info_${entry?.id || 'pursuit'}_${hash.toString(36)}`
}
