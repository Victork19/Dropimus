import { useState } from 'react'

/* Every password field gets an eye (Victor, 28 Dec 2026). */
export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const { label, ...input } = props
  const [shown, setShown] = useState(false)
  return <label>{label}<span className="password-field">
    <input {...input} type={shown ? 'text' : 'password'} />
    <button type="button" className="password-eye" aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={shown} title={shown ? 'Hide password' : 'Show password'} onClick={() => setShown(!shown)}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
        <circle cx="12" cy="12" r="3.2" />
        {shown && <path d="M4 20 20 4" />}
      </svg>
    </button>
  </span></label>
}
