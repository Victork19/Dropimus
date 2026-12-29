import { useEffect, useRef, useState, type ComponentType } from 'react'

/*
  Honest UI Grainient background, using Victor's exact 29 Dec 2026
  settings from honestui.com/docs/shaders/grainient.
  Package: honestui/shaders, MIT. Imported lazily only when a surface
  is near the viewport, so the shader and OGL stay out of first paint.

  Surfaces: the full landing hero section, behind headline and record
  card, and behind the login identity panel. The hero record card keeps
  its prior static background. Static hero/login backgrounds remain
  underneath as the fallback. Reduced motion, save-data, and low-core devices do
  not load WebGL at all. Honest UI pauses offscreen and in hidden tabs.
*/
export const DROPIMUS_GRAINIENT_SETTINGS = {
  color1: '#4055E8',
  color2: '#000000',
  color3: '#D7E64B',
  timeSpeed: 0.62,
  colorBalance: 0.2,
  warpStrength: 1,
  warpFrequency: 7.8,
  warpSpeed: 3.4,
  warpAmplitude: 50,
  blendAngle: -1,
  blendSoftness: 0.3,
  rotationAmount: 500,
  noiseScale: 2,
  grainAmount: 0.08,
  grainScale: 2.3,
  grainAnimated: true,
  contrast: 1.38,
  gamma: 1,
  saturation: 1.42,
  centerX: 0,
  centerY: 0,
  zoom: 0.9,
} as const

export const DROPIMUS_LIGHT_GRAINIENT_SETTINGS = {
  ...DROPIMUS_GRAINIENT_SETTINGS,
  color1: '#4055E8',
  color2: '#FFFFFF',
  color3: '#D7E64B',
  timeSpeed: 0.24,
  colorBalance: 0.42,
  warpStrength: 0.82,
  warpFrequency: 5.6,
  warpSpeed: 1.35,
  warpAmplitude: 42,
  blendSoftness: 0.34,
  contrast: 1.02,
  saturation: 1.04,
  zoom: 1.05,
} as const

type GrainientSettings = typeof DROPIMUS_GRAINIENT_SETTINGS | typeof DROPIMUS_LIGHT_GRAINIENT_SETTINGS
type GrainientComponent = ComponentType<
  GrainientSettings & { className?: string; paused?: boolean }
>

export function GrainientBackground({ className = '', variant = 'hero' }: { className?: string; variant?: 'hero' | 'light' }) {
  const ref = useRef<HTMLDivElement>(null)
  const [Shader, setShader] = useState<GrainientComponent | null>(null)
  const [mode, setMode] = useState<'pending' | 'live' | 'still' | 'fallback'>('pending')

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
    const still =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      Boolean(nav.connection?.saveData) ||
      (navigator.hardwareConcurrency || 8) <= 2

    if (still) {
      setMode('still')
      return
    }

    let cancelled = false
    let observer: IntersectionObserver | null = null

    const load = () => {
      import('honestui/shaders')
        .then((mod) => {
          if (cancelled) return
          setShader(() => mod.Grainient as GrainientComponent)
          setMode('live')
        })
        .catch(() => {
          if (!cancelled) setMode('fallback')
        })
    }

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return
          observer?.disconnect()
          load()
        },
        { rootMargin: '240px' },
      )
      observer.observe(el)
    } else {
      load()
    }

    return () => {
      cancelled = true
      observer?.disconnect()
    }
  }, [])

  return (
    <div
      ref={ref}
      className={`grainient-bg ${className}`}
      data-grainient={mode}
      aria-hidden="true"
    >
      {Shader ? <Shader {...(variant === 'light' ? DROPIMUS_LIGHT_GRAINIENT_SETTINGS : DROPIMUS_GRAINIENT_SETTINGS)} className="grainient-shader" /> : null}
    </div>
  )
}
