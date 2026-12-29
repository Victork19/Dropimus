import { useEffect, useRef } from 'react'

/*
  Custom live fluid background, designed with enonforetsam/fluid
  (fluid-core, MIT, Copyright (c) 2026 KrackedDevs).
  Source: https://github.com/enonforetsam/fluid
  Vendored pruned copy: src/vendor/fluid, licence beside it.

  Art direction: smoke field, black ground, ultramarine body, white
  highlights. Citron stays a micro accent in the record numbers, never
  a fluid stop, because as the light stop it floods the whole card.
  The dither hero identity is untouched; fluid lives inside the hero
  record card and behind the login identity panel only.

  Performance: lazy chunk, 30fps cap, DPR cap 1.25, 720p pixel budget,
  pauses offscreen and in hidden tabs, still frame under reduced
  motion, paused on save-data or low-core devices. The existing
  Grainient record background remains the static fallback underneath,
  so WebGL failure never leaves a blank card.
*/
export function FluidBackground({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let destroyed = false
    let mount: { destroy: () => void } | null = null
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
    const lowPower = Boolean(nav.connection?.saveData) || (navigator.hardwareConcurrency || 8) <= 2
    const mobile = window.matchMedia('(max-width: 760px)').matches
    import('./vendor/fluid/index.js')
      .then(({ createFluid }) => {
        if (destroyed || !ref.current) return
        try {
          mount = createFluid(ref.current, {
            field: 'smoke',
            colors: ['#090A0D', '#4055E8', '#4055E8', '#FFFFFF'],
            speed: mobile ? 0.09 : 0.12,
            zoom: 1.15,
            warp: 2.7,
            grain: 0.012,
            seed: 28,
            paused: lowPower,
            respectReducedMotion: true,
          })
          el.dataset.fluid = lowPower ? 'still' : 'live'
        } catch {
          el.dataset.fluid = 'fallback'
        }
      })
      .catch(() => { el.dataset.fluid = 'fallback' })
    return () => { destroyed = true; mount?.destroy() }
  }, [])

  return <div ref={ref} className={`fluid-bg ${className}`} aria-hidden="true" />
}
