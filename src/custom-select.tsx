import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type SelectOption = { value: string; label: string; disabled?: boolean }

type MenuPlacement = {
  placement: 'down' | 'up'
  top: number
  left: number
  width: number
  maxHeight: number
}

const MENU_GAP = 8
const VIEWPORT_MARGIN = 12
const MENU_MAX_HEIGHT = 320
const OPTION_HEIGHT = 44

export function CustomSelect({ label, value, onChange, options, name, required, disabled, placeholder = 'Choose one', className = '', id, error }: {
  label?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  name?: string
  required?: boolean
  disabled?: boolean
  placeholder?: string
  className?: string
  id?: string
  error?: string
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === value)))
  const [menuPlacement, setMenuPlacement] = useState<MenuPlacement | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const keyboardNavRef = useRef(false)
  const listId = useId()
  const labelId = useId()
  const errorId = useId()
  const selected = options.find((o) => o.value === value)
  const enabled = options.map((o, i) => o.disabled ? -1 : i).filter((i) => i >= 0)

  // Viewport-aware placement: flip up when there is not enough room below,
  // cap the height to the available space so the menu itself scrolls
  // internally instead of running off screen or being clipped by a
  // parent with overflow:hidden (the menu is portalled to <body>).
  const measure = useCallback(() => {
    const button = buttonRef.current
    if (!button) return
    const rect = button.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    const viewportWidth = window.innerWidth
    const desiredHeight = Math.min(MENU_MAX_HEIGHT, options.length * OPTION_HEIGHT + 12)
    const spaceBelow = viewportHeight - rect.bottom - MENU_GAP - VIEWPORT_MARGIN
    const spaceAbove = rect.top - MENU_GAP - VIEWPORT_MARGIN
    const placement: 'down' | 'up' = spaceBelow < desiredHeight && spaceAbove > spaceBelow ? 'up' : 'down'
    const available = placement === 'down' ? spaceBelow : spaceAbove
    const maxHeight = Math.max(96, Math.min(desiredHeight, available))
    const width = Math.min(rect.width, viewportWidth - VIEWPORT_MARGIN * 2)
    const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, viewportWidth - VIEWPORT_MARGIN - width))
    const top = placement === 'down'
      ? rect.bottom + MENU_GAP
      : Math.max(VIEWPORT_MARGIN, rect.top - MENU_GAP - maxHeight)
    setMenuPlacement({ placement, top, left, width, maxHeight })
  }, [options.length])

  useEffect(() => {
    const selectedIndex = options.findIndex((o) => o.value === value)
    if (selectedIndex >= 0) setActive(selectedIndex)
  }, [options, value])

  useLayoutEffect(() => {
    if (!open) { setMenuPlacement(null); return }
    measure()
    const onResize = () => measure()
    const onScroll = (event: Event) => {
      // Scrolling inside the menu is the menu's own internal scroll: never
      // reposition or close for it. Page scroll repositions so the menu
      // stays attached to its button.
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) return
      measure()
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, true)
    window.visualViewport?.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll, true)
      window.visualViewport?.removeEventListener('resize', onResize)
    }
  }, [open, measure])

  // Keep the selected option visible when the menu opens, and the active
  // option visible during keyboard navigation.
  useLayoutEffect(() => {
    if (!open || !menuPlacement) return
    const target = keyboardNavRef.current ? active : Math.max(0, options.findIndex((o) => o.value === value))
    optionRefs.current[target]?.scrollIntoView({ block: 'nearest' })
  }, [open, menuPlacement, active, options, value])

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      const target = event.target as Node
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  const move = (direction: 1 | -1) => {
    if (!enabled.length) return
    keyboardNavRef.current = true
    const current = enabled.indexOf(active)
    const next = current < 0
      ? enabled[direction > 0 ? 0 : enabled.length - 1]
      : enabled[(current + direction + enabled.length) % enabled.length]
    setActive(next)
  }
  const choose = (index: number) => {
    const option = options[index]
    if (!option || option.disabled) return
    onChange(option.value)
    setActive(index)
    setOpen(false)
    buttonRef.current?.focus()
  }
  const openMenu = () => { keyboardNavRef.current = false; setOpen(true) }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) openMenu()
      else move(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Home' && open) {
      event.preventDefault(); keyboardNavRef.current = true; setActive(enabled[0] ?? 0)
    } else if (event.key === 'End' && open) {
      event.preventDefault(); keyboardNavRef.current = true; setActive(enabled[enabled.length - 1] ?? 0)
    } else if (event.key === 'PageDown' && open) {
      event.preventDefault(); keyboardNavRef.current = true
      const current = Math.max(0, enabled.indexOf(active))
      setActive(enabled[Math.min(enabled.length - 1, current + 5)] ?? active)
    } else if (event.key === 'PageUp' && open) {
      event.preventDefault(); keyboardNavRef.current = true
      const current = Math.max(0, enabled.indexOf(active))
      setActive(enabled[Math.max(0, current - 5)] ?? active)
    } else if ((event.key === 'Enter' || event.key === ' ') && open) {
      event.preventDefault(); choose(active)
    } else if (event.key === 'Escape' && open) {
      event.preventDefault(); setOpen(false); buttonRef.current?.focus()
    } else if (event.key === 'Tab') {
      setOpen(false)
    } else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const start = active + 1
      const ordered = [...options.slice(start), ...options.slice(0, start)]
      const found = ordered.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(event.key.toLowerCase()))
      if (found >= 0) {
        event.preventDefault()
        keyboardNavRef.current = true
        setOpen(true)
        setActive((start + found) % options.length)
      }
    }
  }

  const menu = open && menuPlacement && createPortal(
    <div
      ref={menuRef}
      className="custom-select-menu"
      role="listbox"
      id={listId}
      data-placement={menuPlacement.placement}
      aria-labelledby={label ? labelId : undefined}
      style={{
        position: 'fixed',
        top: menuPlacement.top,
        left: menuPlacement.left,
        width: menuPlacement.width,
        maxHeight: menuPlacement.maxHeight,
      }}
    >
      {options.map((option, index) => <button
        key={`${option.value}-${index}`}
        ref={(el) => { optionRefs.current[index] = el }}
        id={`${listId}-${index}`}
        type="button"
        role="option"
        tabIndex={-1}
        aria-selected={option.value === value}
        aria-disabled={option.disabled || undefined}
        disabled={option.disabled}
        className={`custom-select-option ${option.value === value ? 'is-selected' : ''} ${index === active ? 'is-active' : ''}`}
        onMouseEnter={() => { keyboardNavRef.current = false; setActive(index) }}
        onClick={() => choose(index)}
      >
        <span>{option.label}</span>
        {option.value === value && <span className="custom-select-check" aria-hidden="true">✓</span>}
      </button>)}
    </div>,
    document.body,
  )

  return <div className={`custom-select ${open ? 'is-open' : ''} ${className}`} ref={rootRef}>
    {label && <span className="custom-select-label" id={labelId}>{label}</span>}
    {name && <input type="hidden" name={name} value={value} />}
    <button
      ref={buttonRef}
      id={id}
      type="button"
      className="custom-select-button"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={listId}
      aria-label={label ? `${label}: ${selected?.label || placeholder}` : placeholder}
      aria-required={required || undefined}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      aria-activedescendant={open ? `${listId}-${active}` : undefined}
      disabled={disabled}
      onClick={() => open ? setOpen(false) : openMenu()}
      onKeyDown={onKeyDown}
    >
      <span className={selected ? '' : 'custom-select-placeholder'}>{selected?.label || placeholder}</span>
      <span className="custom-select-chevron" aria-hidden="true" />
    </button>
    {error && <span className="custom-select-error" id={errorId} role="alert">{error}</span>}
    {menu}
  </div>
}
