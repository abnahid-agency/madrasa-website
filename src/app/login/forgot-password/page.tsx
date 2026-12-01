import { forgotPassword, resetPasswordWithOtp } from "./actions"

export const metadata = { title: "পাসওয়ার্ড পুনরুদ্ধার", robots: { index: false, follow: false } }
export const instant = false

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { status } = await searchParams
  return (
    <main className="flex min-h-screen items-center justify-center bg-admin-surface px-6 py-10">
      <div className="w-full max-w-sm rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-6 shadow-sm">
        <h1 className="font-display text-headline-md text-admin-primary">পাসওয়ার্ড পুনরুদ্ধার</h1>
        {status ? (
          <p className="mt-3 rounded-lg bg-admin-secondary-container px-3 py-2 text-label-md text-admin-on-secondary-container">
            যদি অ্যাকাউন্টটি বিদ্যমান হয়, OTP পাঠানো হয়েছে।
          </p>
        ) : null}
        <form action={forgotPassword} className="mt-5 space-y-3.5">
          <label className="block text-sm font-medium text-admin-on-surface">
            ইমেইল
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm"
            />
          </label>
          <button type="submit" className="w-full rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary">
            OTP পাঠান
          </button>
        </form>

        <form action={resetPasswordWithOtp} className="mt-5 space-y-3.5 border-t border-admin-outline-variant pt-5">
          <label className="block text-sm font-medium text-admin-on-surface">
            ইমেইল
            <input name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm" />
          </label>
          <label className="block text-sm font-medium text-admin-on-surface">
            ৬ অঙ্কের OTP
            <input name="otp" inputMode="numeric" pattern="[0-9]{6}" required className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm" />
          </label>
          <label className="block text-sm font-medium text-admin-on-surface">
            নতুন পাসওয়ার্ড
            <input name="password" type="password" minLength={12} required autoComplete="new-password" className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm" />
          </label>
          <button type="submit" className="w-full rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary">
            পাসওয়ার্ড পরিবর্তন করুন
          </button>
        </form>
      </div>
    </main>
  )
}
