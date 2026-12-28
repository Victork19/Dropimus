import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const allowedHex = new Set(['#4055E8', '#090A0D', '#FFFFFF', '#D7E64B'])
const allowedRgb = new Set(['64,85,232', '9,10,13', '255,255,255', '215,230,75'])

async function walk(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await walk(full))
    else out.push(full)
  }
  return out
}

test('strict palette: only exact ultramarine, black, white and citron tokens in UI source', async () => {
  const files = [
    ...(await walk(path.join(root, 'src'))),
    ...(await walk(path.join(root, 'worker'))),
    path.join(root, 'index.html'),
    path.join(root, 'public/manifest.webmanifest'),
    path.join(root, 'public/logo.svg'),
    path.join(root, 'public/favicon.svg'),
  ].filter((file) => /\.(css|tsx|ts|js|html|webmanifest|svg)$/.test(file))

  const violations = []
  for (const file of files) {
    let source = await readFile(file, 'utf8')
    // Exact supplied raster bytes and generated raster wrappers are not
    // UI colour tokens. Their presentation overlays live in CSS and are
    // checked below. Favicon/logo antialiasing is inside the raster.
    source = source.replace(/data:image\/[^"')\s]+/g, 'DATA_IMAGE')
    for (const match of source.matchAll(/#[0-9A-Fa-f]{3,8}\b/g)) {
      if (!allowedHex.has(match[0].toUpperCase())) {
        violations.push(`${path.relative(root, file)} hex ${match[0]}`)
      }
    }
    for (const match of source.matchAll(/rgba?\(([^)]*)\)/g)) {
      const parts = match[1].split(',').map((part) => part.trim())
      const base = parts.slice(0, 3).join(',')
      if (!allowedRgb.has(base)) {
        violations.push(`${path.relative(root, file)} rgb ${match[0]}`)
      }
    }
    if (/\b(?:hsl|hsla|oklch|lab|lch)\s*\(/i.test(source)) {
      violations.push(`${path.relative(root, file)} non-token colour function`)
    }
    // Named colours in actual declarations, excluding token names such
    // as --orange whose value is checked as a hex/rgb token above.
    const withoutVars = source.replace(/var\(--[a-zA-Z0-9-]+\)/g, 'var(--token)')
    for (const match of withoutVars.matchAll(/(?:color|background|background-color|border|border-color|outline|box-shadow|fill|stroke|stop-color|caret-color|accent-color)\s*:[^;{}]*\b(blue|navy|cyan|teal|purple|violet|indigo|orange|red|green|yellow|gold|pink|brown|gray|grey|black|white)\b/gi)) {
      violations.push(`${path.relative(root, file)} named colour ${match[1]}`)
    }
  }
  assert.deepEqual(violations, [])
})

test('strict palette: shader, orb, emails, favicon and supplied overlays use exact tokens', async () => {
  const outcomes = await readFile(path.join(root, 'src/outcomes.tsx'), 'utf8')
  const engine = await readFile(path.join(root, 'src/vendor/horizonx/plasma-orb.engine.js'), 'utf8')
  const worker = await readFile(path.join(root, 'worker/outcomes.js'), 'utf8')
  const v37 = await readFile(path.join(root, 'src/v37.css'), 'utf8')
  const main = await readFile(path.join(root, 'src/main.tsx'), 'utf8')
  const manifest = await readFile(path.join(root, 'public/manifest.webmanifest'), 'utf8')

  assert.match(outcomes, /vec3 obs=vec3\(\.035,\.039,\.051\); vec3 ultra=vec3\(\.251,\.333,\.910\); vec3 porc=vec3\(1\.,1\.,1\.\);/)
  assert.match(outcomes, /center: '#4055E8', glass: '#FFFFFF'/)
  assert.doesNotMatch(outcomes, /#22339F|#8FA0FF|#B7C2FF|#7D8FFF/)
  assert.match(engine, /background: '#090A0D'/)
  assert.match(engine, /center: '#4055E8'/)
  assert.match(engine, /glass: '#FFFFFF'/)
  assert.match(engine, /plasma: '#4055E8'/)
  assert.match(worker, /border-top:6px solid #4055E8/)
  assert.match(worker, /background:#4055E8;color:#FFFFFF/)
  assert.match(manifest, /"background_color": "#090A0D"/)
  assert.match(manifest, /"theme_color": "#090A0D"/)
  assert.match(v37, /--strict-ultra:#4055E8/)
  assert.match(v37, /\.op-supplied-visual\{background:#090A0D\}/)
  assert.match(v37, /\.op-supplied-visual img\{filter:none;mix-blend-mode:normal\}/)
  assert.ok(main.indexOf("import './v37.css'") > main.indexOf("import './v36.css'"), 'strict palette layer loads last')
})
