import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

/*
 * Copied and adapted free/open library components for Dropimus.
 * Full source, licence and attribution record:
 * docs/third-party-ui-libraries.md
 *
 * AffectUI GridBackground, MIT, Copyright (c) 2026 Florian Höller.
 * BoardUI useCountUp, MIT, Copyright (c) 2026 Mertcan Dundar Esmergul.
 * Arc UI MetricCard anatomy, MIT, Copyright (c) 2026 Elia Kuratli.
 * Bencho StackedBars geometry and interaction language, MIT,
 * Copyright (c) 2026 Lorenzo Cabra. Data below is real Dropimus records.
 */

type GridDirection = 'up' | 'down' | 'left' | 'right' | 'diagonal'
const gridOffsets: Record<GridDirection, [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], diagonal: [-1, 1],
}

/* AffectUI GridBackground, copied structure and CSS behaviour.
   Brand adaptation: ultramarine line colour, slower drift, dashboard layer. */
export function GridBackground({ size = 56, color, speed = 18, direction = 'diagonal', fade = 82, className }: {
  size?: number; color?: string; speed?: number; direction?: GridDirection; fade?: number; className?: string
}) {
  const [dx, dy] = gridOffsets[direction]
  const style = {
    '--ui-gb-size': `${size}px`,
    '--ui-gb-dx': `${dx * size}px`,
    '--ui-gb-dy': `${dy * size}px`,
    '--ui-gb-speed': `${Math.max(speed, 0)}s`,
    '--ui-gb-fade': `${fade}%`,
    ...(color ? { '--ui-gb-line': color } : {}),
  } as CSSProperties
  return <div className={['ui-gb', className].filter(Boolean).join(' ')} style={style} data-static={speed > 0 ? undefined : ''} aria-hidden="true">
    <div className="ui-gb-grid"><div className="ui-gb-reveal"><div className="ui-gb-lines" /></div></div>
  </div>
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

/* BoardUI useCountUp, copied hook. Reduced motion jumps to the real value. */
export function useCountUp(target: number, duration = 320) {
  const [display, setDisplay] = useState(target)
  const fromRef = useRef(target)
  useEffect(() => {
    const from = fromRef.current
    if (from === target) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fromRef.current = target
      setDisplay(target)
      return
    }
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration))
      const value = Math.round(from + (target - from) * easeOutCubic(t))
      fromRef.current = value
      setDisplay(value)
      if (t < 1) raf = requestAnimationFrame(tick)
      else fromRef.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return display
}

/* Arc UI MetricCard anatomy: label row, measured value, context.
   BoardUI footer-band idea carries the real record visual underneath. */
export function LibraryMetricCard({ label, value, context, icon, hot, children }: {
  label: string; value: number; context: string; icon: ReactNode; hot?: boolean; children?: ReactNode
}) {
  const shown = useCountUp(value)
  return <article className={`arc-metric-card${hot ? ' is-hot' : ''}`} aria-label={`${label}: ${value}. ${context}`}>
    <div className="arc-metric-top"><span>{label}</span><i aria-hidden="true">{icon}</i></div>
    <b aria-hidden="true">{shown}</b>
    <p>{context}</p>
    {children && <footer>{children}</footer>}
  </article>
}

export type RecordColumn = { label: string; segments: { label: string; value: number; tone: string }[] }

/* Bencho StackedBars, adapted from its stacked column, ring, tooltip and
   segment transition language. No demo data: every segment is a real count. */
export function RecordComposition({ columns }: { columns: RecordColumn[] }) {
  const [active, setActive] = useState<number | null>(null)
  const totals = columns.map((column) => column.segments.reduce((sum, segment) => sum + segment.value, 0))
  const max = Math.max(1, ...totals)
  const current = active === null ? null : columns[active]
  return <section className="bencho-record-mix" aria-label="Record composition">
    <header><span>Record mix</span><b>live counts</b></header>
    <div className="bencho-plot" onPointerLeave={() => setActive(null)}>
      {columns.map((column, index) => {
        const height = totals[index] ? Math.max(14, (totals[index] / max) * 100) : 4
        return <button key={column.label} type="button" className="bencho-col" data-on={active === index || undefined}
          aria-label={`${column.label}: ${column.segments.map((s) => `${s.value} ${s.label}`).join(', ')}`}
          onPointerEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)}>
          <span className="bencho-stack" style={{ height: `${height}%` }}>
            {column.segments.filter((segment) => segment.value > 0).map((segment) => <i key={segment.label}
              className={`tone-${segment.tone}`} style={{ flexGrow: segment.value }} />)}
            {!totals[index] && <i className="tone-empty" />}
          </span>
          <small>{column.label}</small><b>{totals[index]}</b>
        </button>
      })}
      {current && <div className="bencho-tip" role="status">
        <strong>{current.label} · {totals[active!]}</strong>
        {current.segments.map((segment) => <span key={segment.label}><i className={`tone-${segment.tone}`} />{segment.label}<b>{segment.value}</b></span>)}
      </div>}
    </div>
  </section>
}
