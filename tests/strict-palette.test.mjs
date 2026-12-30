import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const exactHex = new Set(['#4055E8', '#090A0D', '#FFFFFF', '#D7E64B'])

function isNeutralGray(hex) {
  const r = hex.slice(1, 3), g = hex.slice(3, 5), b = hex.slice(5, 7)
  return r === g && g === b
}

async function walk(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await walk(full))
    else out.push(full)
  }
  return out
}

test('strict flat blue: no blue alpha, tint, shade or colour mixing in UI source', async () => {
  const files = [
    ...(await walk(path.join(root, 'src'))),
    ...(await walk(path.join(root, 'worker'))),
    path.join(root, 'index.html'),
    path.join(root, 'public/manifest.webmanifest'),
    path.join(root, 'public/logo.svg'),
    path.join(root, 'public/favicon.svg'),
    path.join(root, 'public/vendor/grainient-bluerays-01.svg'),
  ].filter((file) => /\.(css|tsx|ts|js|html|webmanifest|svg)$/.test(file))
    // Victor exception: orb keeps prior plasma look; UI elsewhere strict.
    .filter((file) => !file.endsWith('plasma-orb.engine.js'))
    // Victor exception 29 Dec: light fluid sections mix exact ultramarine/citron into white.
    .filter((file) => !file.endsWith('src/v63.css'))
    // Victor exception 29 Dec: same light fluid field in dashboard and hero dissolve.
    .filter((file) => !file.endsWith('src/v64.css'))
    // Victor exception 29 Dec: softer hero dissolve into the same light fluid field.
    .filter((file) => !file.endsWith('src/v65.css'))
    // Victor exception 29 Dec: hero fluid visibility and cinematic
    // process stage glow use exact ultramarine/citron alpha only.
    .filter((file) => !file.endsWith('src/v68.css'))
    // Victor exception 29 Dec: immersive process stage glow layers use
    // exact ultramarine/citron alpha only, same as v68.
    .filter((file) => !file.endsWith('src/v69.css'))
    // Victor exception 29 Dec: app bar and bottom nav subtle glass only,
    // black base with ultramarine hint, never solid blue block.
    .filter((file) => !file.endsWith('src/v84.css'))
    // Victor exception 29 Dec: Desk liquid glass parity, exact citron/ultramarine alpha only.
    .filter((file) => !file.endsWith('src/v91.css'))
    // Victor 30 Dec: same landing Grainient field on execution and scholarship surfaces.
    .filter((file) => !file.endsWith('src/v106.css'))
    .filter((file) => !file.endsWith('src/v107.css'))
    .filter((file) => !file.endsWith('src/v108.css'))

  const violations = []
  for (const file of files) {
    let source = await readFile(file, 'utf8')
    const rel = path.relative(root, file)
    // Victor-supplied raster bytes are exact images, not UI colour tokens.
    source = source.replace(/data:image\/[^"')\s]+/g, 'DATA_IMAGE')
    const declarations = source.replace(/\/\*[\s\S]*?\*\//g, '')

    if (/color-mix\s*\(/i.test(declarations)) violations.push(`${rel} colour mixing banned`)
    if (/rgba?\(\s*64\s*,\s*85\s*,\s*232/i.test(declarations)) violations.push(`${rel} blue alpha/rgb banned, use exact #4055E8`)
    if (/rgba?\(\s*215\s*,\s*230\s*,\s*75/i.test(declarations)) violations.push(`${rel} citron alpha banned, use exact #D7E64B`)
    if (/\b(?:hsl|hsla|oklch|lab|lch)\s*\(/i.test(declarations)) violations.push(`${rel} non-token colour function`)
    if (/(?:filter|backdrop-filter|-webkit-backdrop-filter)\s*:[^;}]*\b(?:saturate|hue-rotate|sepia)\s*\(/i.test(declarations)) {
      violations.push(`${rel} saturation/hue filter can create another blue`)
    }

    for (const match of declarations.matchAll(/#[0-9A-Fa-f]{6}\b/g)) {
      const hex = match[0].toUpperCase()
      if (!exactHex.has(hex) && !isNeutralGray(hex)) violations.push(`${rel} non-palette hex ${match[0]}`)
    }
    for (const match of declarations.matchAll(/rgba?\((\d+),(\d+),(\d+)(?:,[0-9.]+)?\)/g)) {
      const [r, g, b] = [Number(match[1]), Number(match[2]), Number(match[3])]
      const neutral = r === g && g === b
      const exactBlack = r === 9 && g === 10 && b === 13
      const exactWhite = r === 255 && g === 255 && b === 255
      if (!neutral && !exactBlack && !exactWhite) violations.push(`${rel} non-neutral rgb ${match[0]}`)
    }

    // Smooth gradients containing exact blue interpolate into navy/pale blue.
    // Only flat same-colour layers and hard-stop segments may carry blue.
    for (const match of declarations.matchAll(/(?:repeating-)?(?:linear|radial|conic)-gradient\(/g)) {
      let i = match.index + match[0].length, depth = 1
      while (i < declarations.length && depth) {
        if (declarations[i] === '(') depth++
        else if (declarations[i] === ')') depth--
        i++
      }
      const gradient = declarations.slice(match.index, i)
      const blueVar = /var\(--[^)]*(?:ultra|burnt|teal|orange)/i.test(gradient)
      if (!gradient.includes('#4055E8') && !blueVar) continue
      const flatSame = /^linear-gradient\(#4055E8,#4055E8\)$/.test(gradient.replace(/\s+/g, ''))
      const hardStops = [...gradient.matchAll(/#(?:4055E8|090A0D|D7E64B|FFFFFF)\s+([^,)]+(?:\([^)]*\))?[^,]*)/g)]
        .every((stop) => (stop[1].match(/calc\([^)]*\)|var\([^)]*\)|[0-9.]+(?:px|%|em|rem)?/g) || []).length >= 2)
      const hardUnderline = /linear-gradient\(transparent 64%,\s*var\(--acid\) 64%\)/.test(gradient)
      if (!flatSame && !hardStops && !hardUnderline) violations.push(`${rel} smooth blue gradient ${gradient.slice(0, 120)}`)
    }
  }
  assert.deepEqual(violations, [])
})

test('strict flat blue: hero Grainient and asset exact, orb prior look excepted', async () => {
  const executions = await readFile(path.join(root, 'src/executions.tsx'), 'utf8')
  const engine = await readFile(path.join(root, 'src/vendor/horizonx/plasma-orb.engine.js'), 'utf8')
  const worker = await readFile(path.join(root, 'worker/executions.js'), 'utf8')
  const v38 = await readFile(path.join(root, 'src/v38.css'), 'utf8')
  const main = await readFile(path.join(root, 'src/main.tsx'), 'utf8')
  const rays = await readFile(path.join(root, 'public/vendor/grainient-bluerays-01.svg'), 'utf8')

  assert.doesNotMatch(executions, /SilkCanvas|silk-canvas/)
  assert.match(executions, /<section className="execution-hero">\s*<GrainientBackground className="hero-section-grainient" \/>/)
  assert.match(engine, /copied unchanged from the HorizonX editor/)
  assert.match(engine, /texture\(uBloom, vUv\)\.rgb \* uBloomK/)
  const v40 = await readFile(path.join(root, 'src/v40.css'), 'utf8')
  assert.match(v40, /grainient-bluerays-prior\.svg/)
  assert.match(v40, /\.op-supplied-visual \.op-record-lines\{[\s\S]*?left:28px!important;right:28px!important;bottom:24px!important/)
  assert.match(v40, /@media\(max-width:760px\)[\s\S]*?left:20px!important;right:20px!important;bottom:18px!important/)
  assert.match(worker, /border-top:6px solid #4055E8/)
  assert.match(v38, /--strict-ultra:#4055E8/)
  const v58 = await readFile(path.join(root, 'src/v58.css'), 'utf8')
  assert.match(v58, /\.hero-record\{background-image:url\('\/vendor\/grainient-bluerays-prior\.svg'\)!important/)
  assert.ok(main.indexOf("import './v38.css'") > main.indexOf("import './v37.css'"), 'flat blue guard loads last')
  assert.doesNotMatch(rays, /data:image|gradient|opacity/i)
  for (const hex of rays.matchAll(/#[0-9A-Fa-f]{6}/g)) assert.ok(exactHex.has(hex[0].toUpperCase()), hex[0])
})
