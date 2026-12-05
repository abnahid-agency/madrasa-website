export default function LoadingDownloadsAdmin() {
  return (
    <div className="animate-pulse space-y-5" aria-label="ডাউনলোড ব্যবস্থাপনা লোড হচ্ছে" role="status">
      <div className="h-20 rounded-xl bg-admin-surface-container" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="h-20 rounded-xl bg-admin-surface-container" />
        ))}
      </div>
      <div className="h-14 rounded-xl bg-admin-surface-container" />
      <div className="space-y-3 rounded-xl border border-admin-outline-variant p-4">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-14 rounded-lg bg-admin-surface-container-low" />
        ))}
      </div>
    </div>
  )
}
