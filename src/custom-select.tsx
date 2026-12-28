import { useEffect, useId, useRef, useState } from 'react'

export type SelectOption = { value: string; label: string; disabled?: boolean }

export function CustomSelect({ label, value, onChange, options, name, required, disabled, placeholder = 'Choose one', className = '' }: {
  label?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  name?: string
  required?: boolean
  disabled?: boolean
  placeholder?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === value)))
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listId = useId()
  const labelId = useId()
  const selected = options.find((o) => o.value === value)
  const enabled = options.map((o, i) => o.disabled ? -1 : i).filter((i) => i >= 0)

  useEffect(() => {
    const selectedIndex = options.findIndex((o) => o.value === value)
    if (selectedIndex >= 0) setActive(selectedIndex)
  }, [options, value])

  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  const move = (direction: 1 | -1) => {
    if (!enabled.length) return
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
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) setOpen(true)
      else move(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Home' && open) {
      event.preventDefault(); setActive(enabled[0] ?? 0)
    } else if (event.key === 'End' && open) {
      event.preventDefault(); setActive(enabled[enabled.length - 1] ?? 0)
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
        setOpen(true)
        setActive((start + found) % options.length)
      }
    }
  }

  return <div className={`custom-select ${open ? 'is-open' : ''} ${className}`} ref={rootRef}>
    {label && <span className="custom-select-label" id={labelId}>{label}</span>}
    {name && <input type="hidden" name={name} value={value} required={required} />}
    <button
      ref={buttonRef}
      type="button"
      className="custom-select-button"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={listId}
      aria-labelledby={label ? labelId : undefined}
      aria-activedescendant={open ? `${listId}-${active}` : undefined}
      disabled={disabled}
      onClick={() => setOpen((v) => !v)}
      onKeyDown={onKeyDown}
    >
      <span className={selected ? '' : 'custom-select-placeholder'}>{selected?.label || placeholder}</span>
      <span className="custom-select-chevron" aria-hidden="true" />
    </button>
    {open && <div className="custom-select-menu" role="listbox" id={listId} aria-labelledby={label ? labelId : undefined}>
      {options.map((option, index) => <button
        key={`${option.value}-${index}`}
        id={`${listId}-${index}`}
        type="button"
        role="option"
        aria-selected={option.value === value}
        disabled={option.disabled}
        className={`custom-select-option ${option.value === value ? 'is-selected' : ''} ${index === active ? 'is-active' : ''}`}
        onMouseEnter={() => setActive(index)}
        onClick={() => choose(index)}
      >
        <span>{option.label}</span>
        {option.value === value && <span className="custom-select-check" aria-hidden="true">✓</span>}
      </button>)}
    </div>}
  </div>
}
