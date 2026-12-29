import type { ReactNode } from 'react'
import './status-pill.css'

export type StatusPillTone = 'neutral' | 'action' | 'primary' | 'ok' | 'wait' | 'dark' | 'muted'

type StatusPillProps = {
  children: ReactNode
  tone?: StatusPillTone
  size?: 'default' | 'compact'
  href?: string
  className?: string
  ariaLabel?: string
}

/**
 * The one status pill for Dropimus. Header status, waiting counts,
 * payment and brief state, history state and Desk status all render
 * through this component so shape, height, padding and type never drift.
 */
export function StatusPill({ children, tone = 'neutral', size = 'default', href, className = '', ariaLabel }: StatusPillProps) {
  const classes = `drp-status-pill drp-status-pill--${tone}${size === 'compact' ? ' drp-status-pill--compact' : ''}${className ? ` ${className}` : ''}`
  if (href) return <a className={classes} href={href} aria-label={ariaLabel}>{children}</a>
  return <span className={classes} aria-label={ariaLabel}>{children}</span>
}
