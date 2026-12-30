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

/* Exact-geometry dashboard skeletons (Victor, 29 Dec 2026): every
   skeleton reuses the real layout classes and card containers of the
   page it replaces, so dimensions, radius and spacing match the loaded
   UI by construction. The app bar and bottom nav stay stable while the
   page data is checked. Only the text,
   icons and numbers become shimmer shapes sized to the real thing. */

const HEAD_SHAPES: Record<string, { kicker: number; title: number; sub: number }> = {
  overview: { kicker: 168, title: 196, sub: 430 },
  pursuit: { kicker: 196, title: 152, sub: 500 },
  approvals: { kicker: 128, title: 208, sub: 470 },
  evidence: { kicker: 104, title: 188, sub: 480 },
  activity: { kicker: 152, title: 164, sub: 420 },
  marketplace: { kicker: 168, title: 392, sub: 460 },
  account: { kicker: 156, title: 168, sub: 440 },
}

function HeadSkeleton({ page = 'overview' }: { page?: string }) {
  const shape = HEAD_SHAPES[page] || HEAD_SHAPES.overview
  return <div className="cmd-head sk-head-exact" aria-hidden="true">
    <div className="sk-head-copy">
      <Sk className="sk-shape sk-kicker-shape" />
      <Sk className="sk-shape sk-h1-shape" />
      <span className="sk-sub-shape"><Sk className="sk-shape sk-sub-line" /><Sk className="sk-shape sk-sub-line sk-sub-line--short" /></span>
    </div>
    <div className="cmd-head-actions"><Sk className="sk-shape sk-refresh-shape" /></div>
    <style>{`.sk-page--${page} .sk-kicker-shape{width:${shape.kicker}px}.sk-page--${page} .sk-h1-shape{width:min(${shape.title}px,72vw)}.sk-page--${page} .sk-sub-shape{width:min(${shape.sub}px,78vw)}`}</style>
  </div>
}

function OperatorCardSkeleton() {
  return <div className="cmd-operator sk-operator-exact" aria-hidden="true">
    <Sk className="sk-shape cmd-operator-orb sk-orb-shape" />
    <div>
      <Sk className="sk-shape sk-operator-label" />
      <Sk className="sk-shape sk-operator-title" />
      <Sk className="sk-shape sk-text-line sk-w-92" />
      <Sk className="sk-shape sk-text-line sk-w-68" />
      <Sk className="sk-shape sk-ago-shape" />
    </div>
  </div>
}

function MetricSkeleton() {
  return <article className="sk-metric-exact" aria-hidden="true">
    <div className="arc-metric-top"><Sk className="sk-shape sk-metric-label" /><Sk className="sk-shape sk-metric-icon" /></div>
    <Sk className="sk-shape sk-metric-value" />
    <Sk className="sk-shape sk-metric-context" />
  </article>
}

function LedgerHeadSkeleton() {
  return <header aria-hidden="true">
    <Sk className="sk-shape sk-ledger-num" />
    <Sk className="sk-shape sk-ledger-title" />
    <Sk className="sk-shape sk-ledger-count" />
  </header>
}

function OverviewSkeleton() {
  return <>
    <dl className="cmd-metrics" aria-hidden="true">
      <MetricSkeleton /><MetricSkeleton /><MetricSkeleton />
    </dl>
    <section className="cmd-order cmd-order--overview" aria-hidden="true">
      <div className="cmd-stream">
        <section className="cmd-overview-pursuit">
          <div className="sk-next-copy">
            <Sk className="sk-shape sk-next-label" />
            <Sk className="sk-shape sk-next-title" />
            <Sk className="sk-shape sk-text-line sk-w-92" />
            <Sk className="sk-shape sk-text-line sk-w-68" />
          </div>
          <section className="cmd-overview-value sk-overview-value">
            <div className="cmd-overview-value-head">
              {[0, 1, 2].map((i) => <div key={i}><Sk className="sk-shape sk-fact-label" /><Sk className="sk-shape sk-text-line sk-w-92" /><Sk className="sk-shape sk-text-line sk-w-68" /></div>)}
            </div>
            <ol className="cmd-floor-rows">
              {[0, 1, 2, 3].map((i) => <li key={i}><Sk className="sk-shape sk-fact-label" /><Sk className="sk-shape sk-fact-value" /><span className="cmd-floor-bar"><Sk className="sk-shape sk-floor-bar-shape" /></span><Sk className="sk-shape sk-text-line sk-w-68" /></li>)}
            </ol>
            <Sk className="sk-shape sk-text-line sk-w-92" />
          </section>
          <Sk className="sk-shape sk-approve-shape" />
        </section>
      </div>
    </section>
  </>
}

function PursuitSkeleton() {
  return <section className="cmd-order cmd-order--pursuit" aria-hidden="true">
    <aside className="cmd-dossier cmd-dossier--pursuit">
      <div className="cmd-identity sk-identity-exact">
        <Sk className="sk-shape sk-identity-eyebrow" />
        <Sk className="sk-shape sk-identity-title" />
        <Sk className="sk-shape sk-identity-title sk-identity-title--short" />
        <div className="cmd-identity-meta"><Sk className="sk-shape sk-meta-chip" /><Sk className="sk-shape sk-meta-chip sk-meta-chip--wide" /></div>
      </div>
      <OperatorCardSkeleton />
    </aside>
    <div className="cmd-stream">
      <div className="cmd-pursuit-detail">
        <section className="cmd-pursuit-card cmd-pursuit-action sk-pursuit-card-exact">
          <Sk className="sk-shape sk-card-label" />
          <Sk className="sk-shape sk-card-title" />
          <Sk className="sk-shape sk-text-line sk-w-92" />
          <Sk className="sk-shape sk-text-line sk-w-68" />
          <Sk className="sk-shape sk-approve-shape" />
        </section>
        <section className="cmd-pursuit-card cmd-brief-card sk-pursuit-card-exact">
          <Sk className="sk-shape sk-card-label" />
          <Sk className="sk-shape sk-text-line sk-w-92" />
          <Sk className="sk-shape sk-text-line sk-w-80" />
          <Sk className="sk-shape sk-text-line sk-w-55" />
        </section>
        <section className="cmd-pursuit-card cmd-facts-card sk-pursuit-card-exact">
          <Sk className="sk-shape sk-card-label" />
          <dl className="cmd-facts sk-facts-exact">
            {[0, 1, 2, 3].map((i) => <div key={i}><Sk className="sk-shape sk-fact-label" /><Sk className="sk-shape sk-fact-value" /></div>)}
          </dl>
        </section>
      </div>
    </div>
  </section>
}

function ApprovalsSkeleton() {
  return <><section className="cmd-approvals-toolbar" aria-hidden="true"><div className="cmd-approval-filters">{[0,1,2,3,4].map((i) => <Sk key={i} className="sk-shape sk-text-line sk-w-55" />)}</div><div className="cmd-approval-search"><Sk className="sk-shape sk-text-line sk-w-80" /></div></section><section className="cmd-order cmd-order--approvals" aria-hidden="true">
    <div className="cmd-stream">
      <section className="cmd-decision sk-decision-exact">
        <div className="cmd-decision-top">
          <Sk className="sk-shape sk-decision-label" />
          <Sk className="sk-shape sk-decision-agent" />
          <Sk className="sk-shape sk-count-chip-shape" />
        </div>
        <Sk className="sk-shape sk-decision-title" />
        <Sk className="sk-shape sk-text-line sk-w-92" />
        <Sk className="sk-shape sk-text-line sk-w-68" />
        <div className="cmd-decision-preview sk-preview-exact">
          <Sk className="sk-shape cmd-preview-icon sk-preview-icon-shape" />
          <dl>
            {[0, 1, 2, 3].map((i) => <div key={i}><Sk className="sk-shape sk-fact-label" /><Sk className="sk-shape sk-fact-value" /></div>)}
          </dl>
        </div>
        <dl className="cmd-authority sk-authority-exact">
          {[0, 1, 2].map((i) => <div key={i}><Sk className="sk-shape sk-fact-label" /><Sk className="sk-shape sk-text-line sk-w-92" /><Sk className="sk-shape sk-text-line sk-w-68" /></div>)}
        </dl>
        <div className="cmd-revision-policy sk-revision-exact">
          <Sk className="sk-shape sk-revision-label" />
          <div><i /><i /><i /></div>
          <Sk className="sk-shape sk-revision-count" />
          <Sk className="sk-shape sk-revision-note" />
        </div>
        <div className="cmd-decision-actions">
          <Sk className="sk-shape sk-decision-action" />
          <Sk className="sk-shape sk-decision-action" />
        </div>
      </section>
    </div>
  </section><section className="cmd-approval-history" aria-hidden="true"><div className="cmd-approval-history-toggle"><Sk className="sk-shape sk-card-title" /><Sk className="sk-shape sk-text-line sk-w-55" /></div></section></>
}
function EvidenceSkeleton() {
  return <section className="cmd-order cmd-order--evidence" aria-hidden="true">
    <div className="cmd-stream">
      <section className="cmd-ledger cmd-ledger--evidence sk-ledger-exact">
        <LedgerHeadSkeleton />
        <div className="cmd-evidence-grid">
          {[0, 1].map((i) => <article className="cmd-evidence-doc sk-doc-exact" key={i}>
            <Sk className="sk-shape cmd-doc-preview sk-doc-preview-shape" />
            <div className="cmd-doc-body">
              <Sk className="sk-shape sk-doc-state" />
              <Sk className="sk-shape sk-doc-title" />
              <Sk className="sk-shape sk-text-line sk-w-92" />
              <Sk className="sk-shape sk-text-line sk-w-68" />
              <dl className="cmd-doc-meta sk-doc-meta-exact">
                {[0, 1, 2, 3].map((j) => <div key={j}><Sk className="sk-shape sk-fact-label" /><Sk className="sk-shape sk-fact-value" /></div>)}
              </dl>
              <span className="cmd-file-actions"><Sk className="sk-shape sk-file-action" /><Sk className="sk-shape sk-file-action" /></span>
            </div>
          </article>)}
        </div>
      </section>
    </div>
  </section>
}

function ActivitySkeleton() {
  return <section className="cmd-order cmd-order--activity" aria-hidden="true">
    <div className="cmd-stream">
      <section className="cmd-ledger cmd-ledger--activity sk-ledger-exact">
        <LedgerHeadSkeleton />
        <ol className="cmd-timeline sk-timeline-exact">
          {[0, 1, 2, 3].map((i) => <li key={i}>
            <Sk className="sk-shape sk-time-shape" />
            <i className="cmd-node" aria-hidden="true" />
            <div><Sk className="sk-shape sk-row-title" /><Sk className="sk-shape sk-text-line sk-w-68" /></div>
          </li>)}
        </ol>
      </section>
    </div>
  </section>
}

function CatalogCardSkeleton() {
  return <article className="catalog-operator sk-catalog-card-exact" aria-hidden="true">
    <div className="catalog-operator-main">
      <Sk className="sk-shape catalog-index sk-index-shape" />
      <div className="sk-catalog-copy">
        <Sk className="sk-shape sk-catalog-tag" />
        <Sk className="sk-shape sk-catalog-title" />
        <Sk className="sk-shape sk-catalog-title sk-catalog-title--short" />
        <Sk className="sk-shape sk-text-line sk-w-92" />
        <Sk className="sk-shape sk-text-line sk-w-68" />
      </div>
    </div>
    <div className="catalog-prices sk-prices-exact">
      {[0, 1, 2].map((i) => <span key={i}>
        <Sk className="sk-shape sk-price-days" />
        <Sk className="sk-shape sk-price-value" />
        <Sk className="sk-shape sk-price-cap" />
        <Sk className="sk-shape sk-price-cap sk-price-cap--short" />
        <Sk className="sk-shape sk-price-cap sk-price-cap--mid" />
        <Sk className="sk-shape sk-price-cap" />
        <Sk className="sk-shape sk-price-cap sk-price-cap--mid" />
      </span>)}
    </div>
    <Sk className="sk-shape catalog-hire sk-hire-shape" />
  </article>
}

function MarketplaceSkeleton() {
  return <section className="catalog-page catalog-v3 catalog-v4 catalog-app sk-marketplace-exact" aria-hidden="true">
    <Sk className="sk-shape sk-account-line" />
    <section className="catalog-list">
      {[0, 1, 2, 3, 4].map((i) => <CatalogCardSkeleton key={i} />)}
    </section>
    <span className="catalog-note sk-note-exact"><Sk className="sk-shape sk-text-line sk-w-92" /><Sk className="sk-shape sk-text-line sk-w-68" /></span>
  </section>
}

function AccountSkeleton() {
  return <section className="cmd-account sk-account-exact" aria-hidden="true">
    <div className="sk-account-intro">
      <Sk className="sk-shape sk-card-label" />
      <Sk className="sk-shape sk-account-email" />
      <Sk className="sk-shape sk-text-line sk-w-68" />
    </div>
    <div className="cmd-account-payments">
      <div>
        <Sk className="sk-shape sk-payment-title" />
        <section className="cmd-paywindow cmd-account-payment sk-paywindow-exact">
          <header><Sk className="sk-shape sk-pay-head-label" /><Sk className="sk-shape sk-pay-head-state" /></header>
          <div className="cmd-pay-amount"><Sk className="sk-shape sk-fact-label" /><Sk className="sk-shape sk-pay-amount-value" /></div>
          <dl className="sk-pay-facts">
            {[0, 1, 2, 3].map((i) => <div key={i}><Sk className="sk-shape sk-fact-label" /><Sk className="sk-shape sk-fact-value" /></div>)}
          </dl>
          <div className="cmd-window"><div className="cmd-window-segs">{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} />)}</div><Sk className="sk-shape sk-window-note" /></div>
        </section>
        <section className="cmd-renewal sk-renewal-exact">
          <div>
            <Sk className="sk-shape sk-card-label" />
            <Sk className="sk-shape sk-card-title" />
            <Sk className="sk-shape sk-text-line sk-w-92" />
            <Sk className="sk-shape sk-text-line sk-w-68" />
          </div>
          <div className="cmd-renewal-options">
            <Sk className="sk-shape sk-renewal-option" /><Sk className="sk-shape sk-renewal-option" /><Sk className="sk-shape sk-renewal-option" />
          </div>
        </section>
      </div>
    </div>
    <div className="cmd-help sk-help-exact">
      <Sk className="sk-shape sk-card-title sk-card-title--small" />
      <Sk className="sk-shape sk-text-line sk-w-68" />
    </div>
    <div className="cmd-account-actions sk-account-actions-exact">
      <Sk className="sk-shape sk-account-action" /><Sk className="sk-shape sk-account-action" /><Sk className="sk-shape sk-account-action" />
    </div>
  </section>
}

export function DashboardSkeleton({ page }: { page: string }) {
  return <main className={`cmd-page cmd-page--${page} sk-page sk-page--${page}`} aria-busy="true" aria-label="Dashboard">
    <HeadSkeleton page={page} />
    {page === 'overview' ? <OverviewSkeleton />
      : page === 'pursuit' ? <PursuitSkeleton />
      : page === 'approvals' ? <ApprovalsSkeleton />
      : page === 'evidence' ? <EvidenceSkeleton />
      : page === 'activity' ? <ActivitySkeleton />
      : page === 'marketplace' ? <MarketplaceSkeleton />
      : page === 'account' ? <AccountSkeleton />
      : <OverviewSkeleton />}
  </main>
}

export function PaymentSkeleton() {
  return <section className="execution-page payment-return" aria-busy="true" aria-label="Payment">
    <div className="execution-page-inner payment-return-inner sk-payment">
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
  return <div className="desk-content" aria-busy="true" aria-label="AI Agent Doctrine">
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
