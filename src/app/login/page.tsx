import Image from "next/image"
import { redirect } from "next/navigation"
import { getAdminSession } from "@/lib/admin-auth"
import { sanitizeAdminRedirect } from "@/lib/auth-redirects"
import { institution } from "@/data/institution/institution"
import { adminLogin } from "./actions"

export const metadata = { title: "অ্যাডমিন লগইন", robots: { index: false, follow: false } }
export const instant = false

/**
 * Dedicated, focused admin authentication page — separate from the public
 * website (no public header/navbar/footer) and from the dashboard shell.
 * Already-authenticated visitors are sent straight to /admin.
 */
export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  const [session, { next, error }] = await Promise.all([getAdminSession(), searchParams])
  if (session) redirect("/admin")

  const target = sanitizeAdminRedirect(next ?? "")

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-admin-surface px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center gap-2 text-center">
          <Image
            src={institution.logo}
            alt={institution.logoAlt.bn}
            width={56}
            height={56}
            className="h-14 w-14 object-contain"
          />
          <h1 className="font-display text-headline-md text-admin-primary">অ্যাডমিন লগইন</h1>
          <p className="text-body-sm text-admin-on-surface-variant">{institution.bengaliName}</p>
        </div>

        <div className="mt-6 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-6 shadow-sm">
          <form action={adminLogin} className="space-y-3.5">
            <input type="hidden" name="next" value={target} />
            {error ? (
              <p role="alert" className="rounded-lg bg-admin-error-container px-3 py-2 text-label-md text-admin-on-error-container">
                {error === "ratelimit"
                  ? "অনেকবার ব্যর্থ লগইন চেষ্টা হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করুন।"
                  : error === "reset"
                    ? "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে। নতুন পাসওয়ার্ড দিয়ে লগইন করুন।"
                    : error === "norole"
                      ? "এই অ্যাকাউন্টে কোনো প্রশাসনিক ভূমিকা নির্ধারিত নেই। আপনার অ্যাকাউন্টটি সাধারণ ব্যবহারকারী হিসেবে বৈধ, কিন্তু অ্যাডমিন ড্যাশবোর্ডে প্রবেশের অনুমতি নেই।"
                      : error === "banned"
                        ? "এই অ্যাকাউন্টটি স্থগিত করা হয়েছে। প্রতিষ্ঠানের প্রশাসকের সাথে যোগাযোগ করুন।"
                        : "লগইন তথ্য সঠিক নয়।"}
              </p>
            ) : null}
            <label className="block text-sm font-medium text-admin-on-surface">
              ইমেইল বা মোবাইল নম্বর
              <input
                name="identifier"
                type="text"
                required
                autoComplete="username"
                className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"
              />
            </label>
            <label className="block text-sm font-medium text-admin-on-surface">
              পাসওয়ার্ড
              <input
                name="password"
                type="password"
                required
                minLength={12}
                autoComplete="current-password"
                className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary shadow-sm transition-colors hover:bg-admin-primary-container"
            >
              লগইন করুন
            </button>
          </form>
          <a
            href="/login/forgot-password"
            className="mt-3 block text-center text-label-md font-semibold text-admin-primary hover:underline"
          >
            পাসওয়ার্ড ভুলে গেছেন?
          </a>
        </div>

        <p className="mt-4 text-center text-label-md text-admin-outline">
          অনুমোদিত কর্মকর্তারা অফিস থেকে প্রাপ্ত অ্যাকাউন্ট ও পাসওয়ার্ড ব্যবহার করুন।
        </p>
      </div>
    </main>
  )
}
