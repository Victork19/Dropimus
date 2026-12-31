// Pure helpers for scripts/check-live.mjs (loop 3), split out so the
// asset-mismatch gate is unit tested without touching the network.

// Build assets referenced by a shell: /assets/<name>-<hash>.js|css.
// Query strings and absolute same-origin URLs are normalised away.
export function extractBuildAssets(html) {
  const assets = new Set()
  for (const match of String(html || '').matchAll(/(?:src|href)="([^"]+)"/g)) {
    const url = match[1].split('?')[0]
    const asset = url.match(/(?:^|\/)(assets\/[A-Za-z0-9._-]+\.(?:js|css))$/)?.[1]
    if (asset) assets.add(`/${asset}`)
  }
  return [...assets].sort()
}

// Exact set equality: a live shell pointing at a previous build, or a
// local build that was never pushed, is a mismatch either way.
export function compareBuildAssets(localHtml, liveHtml) {
  const local = extractBuildAssets(localHtml)
  const live = extractBuildAssets(liveHtml)
  const missingLive = local.filter((asset) => !live.includes(asset))
  const extraLive = live.filter((asset) => !local.includes(asset))
  return {
    ok: local.length > 0 && missingLive.length === 0 && extraLive.length === 0,
    local, live, missingLive, extraLive,
  }
}
