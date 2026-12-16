import Image from "next/image"
import { auth } from "@/lib/auth"
import { isUserBanned } from "@/lib/admin-roles"
import { sanitizeTeacherRedirect } from "@/lib/auth-redirects"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { institution } from "@/data/institution/institution"
import { teacherLogin } from "./actions"

export const metadata = {
  title: "শিক্ষক লগইন",
  robots: { index: false, follow: false },
}
export const instant = false

export default async function TeacherLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  const [{ next, error }, session] = await Promise.all([
    searchParams,
    auth.api.getSession({ headers: await headers() }),
  ])
  // A banned teacher may still hold a valid cookie; do not redirect them into
  // the portal (the proxy would bounce them back here → redirect loop).
  if (
    session?.user &&
    !isUserBanned(session.user) &&
    session.user.role === "teacher"
  ) {
    redirect("/teacher")
  }
  const target = sanitizeTeacherRedirect(next ?? "")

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
          <h1 className="font-display text-headline-md text-admin-primary">শিক্ষক পোর্টাল</h1>
          <p className="text-body-sm text-admin-on-surface-variant">{institution.bengaliName}</p>
        </div>

        <div className="mt-6 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-6 shadow-sm">
          <form action={teacherLogin} className="space-y-3.5">
              <input type="hidden" name="next" value={target} />
              {error ? (
                <p
                  role="alert"
                  className="rounded-lg bg-admin-error-container px-3 py-2 text-label-md text-admin-on-error-container"
                >
                  {error === "ratelimit"
                    ? "অনেকবার ব্যর্থ লগইন চেষ্টা হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করুন।"
                    : "ইমেইল বা মোবাইল নম্বর এবং পাসওয়ার্ডটি সঠিক নয়।"}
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
                প্রবেশ করুন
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
          অ্যাক্সেস কোড মাদরাসা প্রশাসন থেকে সংগ্রহ করুন। শিক্ষকরা শুধু নিজের অনুমোদিত ফাইল দেখতে ও আপলোড করতে পারেন।
        </p>
      </div>
    </main>
  )
}
