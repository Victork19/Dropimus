/* Skeleton loading only (Victor, 29 Dec 2026): no spinners, no
   loading text anywhere. Every waiting surface renders a skeleton
   that matches the layout it replaces. Screen readers get an
   aria-label on the region; visually there is only the skeleton. */

export function Sk({ className = '' }: { className?: string }) {
  return <span className={`sk ${className}`} aria-hidden="true" />
}

/* Inline busy marker inside a button: the label never changes to
   loading text, a skeleton bar shimmers under it instead. */
export function BusySkeleton() {
  return <span className="sk sk-button" aria-hidden="true" />
}

function HeadSkeleton() {
  return <div className="sk-head">
    <div>
      <Sk className="sk-line sk-w-18" />
      <Sk className="sk-title" />
      <Sk className="sk-line sk-w-55" />
    </div>
    <Sk className="sk-pill" />
  </div>
}

export function DashboardSkeleton({ page }: { page: string }) {
  return <main className={`cmd-page cmd-page--${page} sk-page`} aria-busy="true" aria-label="Dashboard">
    <HeadSkeleton />
    {page === 'overview' && <section className="sk-metrics" aria-hidden="true">
      <Sk className="sk-metric" /><Sk className="sk-metric" /><Sk className="sk-metric" />
    </section>}
    {page === 'approvals' ? <>
      <section className="sk-card sk-decision" aria-hidden="true">
        <div className="sk-row"><Sk className="sk-line sk-w-18" /><Sk className="sk-chip" /></div>
        <Sk className="sk-heading" />
        <Sk className="sk-line sk-w-80" />
        <Sk className="sk-line sk-w-65" />
        <div className="sk-grid-4"><Sk className="sk-cell" /><Sk className="sk-cell" /><Sk className="sk-cell" /><Sk className="sk-cell" /></div>
        <div className="sk-grid-3"><Sk className="sk-cell" /><Sk className="sk-cell" /><Sk className="sk-cell" /></div>
        <Sk className="sk-meter" />
        <div className="sk-actions"><Sk className="sk-action" /><Sk className="sk-action" /></div>
      </section>
      <section className="sk-card" aria-hidden="true">
        <Sk className="sk-line sk-w-25" />
        <Sk className="sk-record" /><Sk className="sk-record" />
      </section>
    </> : page === 'marketplace' ? <section className="sk-catalog" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => <div className="sk-card sk-operator" key={i}>
        <div className="sk-row"><Sk className="sk-chip" /><Sk className="sk-line sk-w-18" /></div>
        <Sk className="sk-heading" />
        <Sk className="sk-line sk-w-80" />
        <div className="sk-grid-3"><Sk className="sk-cell" /><Sk className="sk-cell" /><Sk className="sk-cell" /></div>
        <Sk className="sk-action sk-w-35" />
      </div>)}
    </section> : <>
      <section className="sk-card" aria-hidden="true">
        <Sk className="sk-line sk-w-18" />
        <Sk className="sk-heading" />
        <Sk className="sk-line sk-w-80" />
        <Sk className="sk-line sk-w-65" />
        <div className="sk-grid-3"><Sk className="sk-cell" /><Sk className="sk-cell" /><Sk className="sk-cell" /></div>
      </section>
      <section className="sk-card" aria-hidden="true">
        <Sk className="sk-line sk-w-25" />
        <Sk className="sk-record" /><Sk className="sk-record" /><Sk className="sk-record" />
      </section>
    </>}
  </main>
}

export function PaymentSkeleton() {
  return <section className="outcome-page payment-return" aria-busy="true" aria-label="Payment">
    <div className="outcome-page-inner payment-return-inner sk-payment">
      <Sk className="sk-line sk-w-18" />
      <Sk className="sk-title sk-title--wide" />
      <div className="sk-grid-4"><Sk className="sk-cell sk-cell--tall" /><Sk className="sk-cell sk-cell--tall" /><Sk className="sk-cell sk-cell--tall" /><Sk className="sk-cell sk-cell--tall" /></div>
      <Sk className="sk-line sk-w-80" />
      <Sk className="sk-line sk-w-65" />
      <div className="sk-actions"><Sk className="sk-action sk-w-35" /><Sk className="sk-action sk-w-35" /></div>
    </div>
  </section>
}

export function DeskSkeleton() {
  return <div className="desk-shell sk-desk" aria-busy="true" aria-label="Desk">
    <aside className="sk-desk-side" aria-hidden="true">
      <Sk className="sk-line sk-w-55" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <Sk className="sk-nav" key={i} />)}
    </aside>
    <main className="sk-desk-main" aria-hidden="true">
      <HeadSkeleton />
      <MetricsSkeleton />
      <section className="sk-card"><Sk className="sk-line sk-w-25" /><Sk className="sk-record" /><Sk className="sk-record" /><Sk className="sk-record" /></section>
    </main>
  </div>
}

export function MetricsSkeleton() {
  return <div className="sk-metrics-panel" aria-busy="true" aria-label="Metrics">
    <div className="sk-grid-4"><Sk className="sk-metric" /><Sk className="sk-metric" /><Sk className="sk-metric" /><Sk className="sk-metric" /></div>
    <Sk className="sk-record" />
    <Sk className="sk-line sk-w-65" />
  </div>
}

export function DoctrineSkeleton() {
  return <div className="desk-content" aria-busy="true" aria-label="Operator Doctrine">
    <section className="sk-card">
      <Sk className="sk-line sk-w-25" />
      <Sk className="sk-heading" />
      <div className="sk-grid-3"><Sk className="sk-cell sk-cell--tall" /><Sk className="sk-cell sk-cell--tall" /><Sk className="sk-cell sk-cell--tall" /></div>
      <Sk className="sk-record" /><Sk className="sk-record" />
    </section>
  </div>
}

export function InvoiceSkeleton() {
  return <div className="sk-invoice" aria-busy="true" aria-label="Invoice">
    <div className="sk-card">
      <div className="sk-row"><Sk className="sk-line sk-w-25" /><Sk className="sk-chip" /></div>
      <Sk className="sk-heading" />
      <Sk className="sk-line sk-w-55" />
      <Sk className="sk-record" /><Sk className="sk-record" /><Sk className="sk-record" />
      <div className="sk-row"><Sk className="sk-line sk-w-35" /><Sk className="sk-line sk-w-25" /></div>
      <Sk className="sk-action sk-w-35" />
    </div>
  </div>
}

export function SettingsSkeleton() {
  return <div className="desk-content settings-content" aria-busy="true" aria-label="Settings">
    <section className="sk-card">
      <Sk className="sk-line sk-w-25" />
      <Sk className="sk-line sk-w-65" />
      <div className="sk-grid-2"><Sk className="sk-field" /><Sk className="sk-field" /><Sk className="sk-field sk-field--wide" /></div>
      <div className="sk-grid-2"><Sk className="sk-field" /><Sk className="sk-field" /><Sk className="sk-field" /><Sk className="sk-field" /></div>
      <div className="sk-row"><Sk className="sk-line sk-w-35" /><Sk className="sk-action sk-w-25" /></div>
    </section>
  </div>
}

export function QueueSkeleton() {
  return <div className="sk-queue" aria-busy="true" aria-label="Queue">
    {[0, 1, 2].map((i) => <div className="sk-card" key={i}>
      <Sk className="sk-heading" />
      <Sk className="sk-line sk-w-55" />
      <div className="sk-actions"><Sk className="sk-action" /><Sk className="sk-action" /></div>
    </div>)}
  </div>
}

export function ToastSkeleton() {
  return <div className="sk-toast" aria-hidden="true">
    <Sk className="sk-toast-mark" />
    <div><Sk className="sk-line sk-w-55" /><Sk className="sk-line sk-w-80" /></div>
  </div>
}
