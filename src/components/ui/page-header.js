export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
      <div>
        <h1 className="text-[22px] leading-7 font-bold tracking-[-0.01em]">{title}</h1>
        {subtitle && <p className="text-ink-2 text-[13px] mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className = "", bodyClass = "p-4" }) {
  return (
    <section className={`bg-surface border border-line rounded ${className}`}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-3 border-b border-line">
          <div>
            <h2 className="text-[14px] font-semibold leading-5">{title}</h2>
            {subtitle && <p className="text-[12px] text-ink-3 leading-[18px]">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function EmptyState({ title, body, action }) {
  return (
    <div className="py-12 px-6 text-center">
      <div className="mx-auto mb-3 w-24 h-2.5 rounded-sm hatched" />
      <p className="text-[13px] font-semibold">{title}</p>
      {body && <p className="text-[12px] text-ink-3 mt-1 max-w-sm mx-auto">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
