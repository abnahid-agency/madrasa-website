/**
 * Small server-safe form kit shared by the admin editor pages (events, posts,
 * donation) so inputs, textareas and buttons match the dashboard design
 * system instead of the old public-site styling.
 */

export const adminInputClass =
  "mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm text-admin-on-surface focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"

export function AdminField({
  label,
  name,
  defaultValue,
  required,
  type = "text",
  className,
}: {
  label: string
  name: string
  defaultValue?: string
  required?: boolean
  type?: string
  /** Extra grid classes, e.g. "sm:col-span-2". */
  className?: string
}) {
  return (
    <label className={`block text-sm font-medium text-admin-on-surface ${className ?? ""}`}>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        className={adminInputClass}
      />
    </label>
  )
}

export function AdminTextarea({
  label,
  name,
  defaultValue,
  rows = 4,
  className,
}: {
  label: string
  name: string
  defaultValue?: string
  rows?: number
  className?: string
}) {
  return (
    <label className={`block text-sm font-medium text-admin-on-surface ${className ?? ""}`}>
      {label}
      <textarea name={name} defaultValue={defaultValue} rows={rows} className={adminInputClass} />
    </label>
  )
}

export function AdminCheckbox({
  label,
  name,
  defaultChecked,
  className,
}: {
  label: string
  name: string
  defaultChecked?: boolean
  className?: string
}) {
  return (
    <label className={`flex items-center gap-2 self-end pb-2 text-sm font-medium text-admin-on-surface ${className ?? ""}`}>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4 accent-[#004132]" />
      {label}
    </label>
  )
}

export function AdminSubmit({
  label,
  className,
}: {
  label: string
  className?: string
}) {
  return (
    <button
      type="submit"
      className={`rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary shadow-sm transition-colors hover:bg-admin-primary-container sm:justify-self-end ${className ?? ""}`}
    >
      {label}
    </button>
  )
}
