export default function LoadingEvents() {
  return (
    <div className="animate-pulse space-y-5" aria-label="ইভেন্ট লোড হচ্ছে" role="status">
      <div className="h-20 rounded-xl bg-admin-surface-container" />
      <div className="h-14 rounded-xl bg-admin-surface-container" />
      <div className="hidden space-y-3 rounded-xl border border-admin-outline-variant p-4 sm:block">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-14 rounded-lg bg-admin-surface-container-low" />
        ))}
      </div>
      <div className="grid gap-3 sm:hidden">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-36 rounded-xl bg-admin-surface-container" />
        ))}
      </div>
    </div>
  )
}
