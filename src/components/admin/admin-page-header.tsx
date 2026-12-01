import Link from "next/link"

/**
 * Shared admin page header: breadcrumb row + title + optional description and
 * action buttons (passed as ReactNode). Used by the dashboard, notice
 * management and every future admin page so headings stay identical.
 */
export function AdminPageHeader({
  title,
  description,
  breadcrumb,
  actions,
}: {
  title: string
  description?: string
  /** Breadcrumb trail, e.g. [{ label, href? }]. Last item is the current page. */
  breadcrumb: { label: string; href?: string }[]
  /** Right-aligned action buttons (server-rendered or client islands). */
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-admin-outline-variant/60 pb-2">
      <nav aria-label="ব্রেডক্রাম্ব" className="flex items-center gap-1.5 text-label-sm text-admin-outline">
        {breadcrumb.map((item, index) => (
          <span key={item.label} className="flex items-center gap-1.5">
            {index > 0 ? <span aria-hidden>/</span> : null}
            {item.href ? (
              <Link href={item.href} className="transition-colors hover:text-admin-primary">
                {item.label}
              </Link>
            ) : (
              <span className="text-admin-on-surface-variant">{item.label}</span>
            )}
          </span>
        ))}
      </nav>
      <div className="flex flex-col gap-4 pb-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="truncate font-display text-2xl font-bold tracking-tight text-admin-primary">
            {title}
          </h1>
          {description ? (
            <p className="text-xs text-admin-on-surface-variant">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">{actions}</div> : null}
      </div>
    </div>
  )
}
