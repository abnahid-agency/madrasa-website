import { headers } from "next/headers"
import Link from "next/link"
import {
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  MonitorSmartphone,
  Send,
  ShieldAlert,
  UserRound,
} from "lucide-react"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { PasswordForm } from "@/components/admin/account/password-form"
import { ResetPasswordForm } from "@/components/admin/account/reset-password-form"
import { ConfirmSubmitButton } from "@/components/admin/users/confirm-submit-button"
import { adminLogout } from "@/app/login/actions"
import {
  requestOwnPasswordResetAction,
  revokeOtherSessionsAction,
  revokeOwnSessionAction,
} from "./actions"
import { auth } from "@/lib/auth"
import { getAdminSession } from "@/lib/admin-auth"
import { isUserBanned } from "@/lib/admin-roles"
import { prisma } from "@/lib/prisma"
import { formatBnDate, toBnDigits } from "@/lib/bn-format"

export const metadata = { title: "আমার অ্যাকাউন্ট" }
export const instant = false

export default async function AdminAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ first?: string; reset?: string; revoked?: string; error?: string }>
}) {
  const session = await getAdminSession()
  if (!session) return null

  const params = await searchParams
  const requestHeaders = await headers()
  const [user, current, sessions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        banned: true,
        banExpires: true,
        mustChangePassword: true,
        createdAt: true,
      },
    }),
    auth.api.getSession({ headers: requestHeaders }),
    auth.api.listSessions({ headers: requestHeaders }),
  ])
  if (!user) return null

  const currentToken = current?.session.token ?? null
  const activeBan = isUserBanned(user)
  const otherSessions = sessions.filter((item) => item.token !== currentToken)

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="আমার অ্যাকাউন্ট"
        description="নিবন্ধিত ইমেইল, অ্যাকাউন্টের অবস্থা, সক্রিয় সেশন এবং পাসওয়ার্ড নিরাপত্তা।"
        breadcrumb={[{ label: "আমার অ্যাকাউন্ট" }]}
      />

      {params.error === "current-session" ? (
        <p role="alert" className="rounded-lg bg-admin-error-container p-3 text-sm text-admin-on-error-container">
          বর্তমান সেশন এখান থেকে বাতিল করা যায় না। প্রস্থান করতে নিচের “নিরাপদে প্রস্থান” ব্যবহার করুন।
        </p>
      ) : null}
      {params.reset === "sent" ? (
        <p role="status" className="rounded-lg bg-admin-success-container p-3 text-sm text-admin-on-success-container">
          পাসওয়ার্ড রিসেট কোড নিবন্ধিত ইমেইলে পাঠানো হয়েছে। কোডটি ১০ মিনিটের মধ্যে ব্যবহার করুন।
        </p>
      ) : null}
      {params.revoked === "1" ? (
        <p role="status" className="rounded-lg bg-admin-success-container p-3 text-sm text-admin-on-success-container">
          নির্বাচিত সেশন বাতিল হয়েছে।
        </p>
      ) : null}
      {params.revoked === "all" ? (
        <p role="status" className="rounded-lg bg-admin-success-container p-3 text-sm text-admin-on-success-container">
          অন্য সব সেশন বাতিল হয়েছে। বর্তমান সেশন সক্রিয় আছে।
        </p>
      ) : null}

      {params.first === "1" || user.mustChangePassword ? (
        <section className="flex items-start gap-3 rounded-xl border border-admin-tertiary/40 bg-admin-tertiary-container/30 p-4">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-admin-tertiary" aria-hidden />
          <div className="text-sm text-admin-on-surface-variant">
            <p className="font-semibold text-admin-on-surface">প্রথম লগইনে পাসওয়ার্ড পরিবর্তন প্রয়োজন</p>
            <p className="mt-1">
              প্রশাসন কর্তৃক প্রদত্ত প্রাথমিক পাসওয়ার্ড নয়, নিজের একটি আলাদা পাসওয়ার্ড নির্ধারণ করুন।
              পাসওয়ার্ড পরিবর্তন না করা পর্যন্ত ড্যাশবোর্ডের অন্য পাতাগুলো খোলা হবে না।
            </p>
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5 sm:grid-cols-2">
        <div className="flex items-start gap-3">
          <UserRound className="mt-0.5 h-5 w-5 shrink-0 text-admin-primary" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-admin-on-surface">{user.name}</p>
            <p className="text-xs text-admin-on-surface-variant">{session.roleLabel}</p>
            <Link href="/admin/profile" className="mt-1 inline-block text-xs font-semibold text-admin-primary underline">
              প্রোফাইল সম্পাদনা করুন
            </Link>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-admin-primary" aria-hidden />
          <div>
            <p className="text-xs font-semibold tracking-wide text-admin-outline uppercase">নিবন্ধিত ইমেইল</p>
            <p className="text-sm font-semibold text-admin-on-surface">{user.email}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-admin-outline">
              <LockKeyhole className="h-3 w-3" aria-hidden />
              নিরাপত্তার কারণে ইমেইল পরিবর্তন করা যায় না।
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-admin-primary" aria-hidden />
          <div>
            <p className="text-xs font-semibold tracking-wide text-admin-outline uppercase">অ্যাকাউন্টের অবস্থা</p>
            <p className={`text-sm font-semibold ${activeBan ? "text-admin-error" : "text-admin-secondary"}`}>
              {activeBan ? "স্থগিত" : "সক্রিয়"}
            </p>
            <p className="mt-1 text-xs text-admin-outline">
              তৈরি: {formatBnDate(user.createdAt.toISOString())}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <MonitorSmartphone className="mt-0.5 h-5 w-5 shrink-0 text-admin-primary" aria-hidden />
          <div>
            <p className="text-xs font-semibold tracking-wide text-admin-outline uppercase">সক্রিয় সেশন</p>
            <p className="text-sm font-semibold text-admin-on-surface">
              {toBnDigits(sessions.length)}টি
            </p>
          </div>
        </div>
      </section>

      <PasswordForm mustChange={user.mustChangePassword} />

      <section className="grid gap-4 rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-admin-on-surface">
            <Send className="h-4 w-4 text-admin-primary" aria-hidden />
            পাসওয়ার্ড রিসেট
          </h2>
          <p className="mt-1 text-xs text-admin-outline">
            বর্তমান পাসওয়ার্ড মনে না থাকলে নিবন্ধিত ইমেইলে ওয়ান-টাইম কোড পাঠিয়ে পাসওয়ার্ড রিসেট করুন।
            এই পেজ থেকে পুরোনো পাসওয়ার্ড দেখা সম্ভব নয়।
          </p>
        </div>
        <form action={requestOwnPasswordResetAction}>
          <ConfirmSubmitButton
            title="পাসওয়ার্ড রিসেট কোড পাঠাবেন?"
            description={`${user.email} ঠিকানায় একটি ওয়ান-টাইম কোড পাঠানো হবে। কোডটি ব্যবহার করে পাসওয়ার্ড রিসেট করুন।`}
            confirmLabel="কোড পাঠান"
            tone="primary"
            className="inline-flex items-center gap-2 rounded-lg border border-admin-outline-variant px-4 py-2.5 text-sm font-semibold text-admin-on-surface hover:bg-admin-surface-container-low"
          >
            <Mail className="h-4 w-4" aria-hidden />
            রিসেট কোড পাঠান
          </ConfirmSubmitButton>
        </form>
        <div className="border-t border-admin-outline-variant/30 pt-4">
          <ResetPasswordForm />
        </div>
      </section>

      <section className="rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold text-admin-on-surface">
            <MonitorSmartphone className="h-4 w-4 text-admin-primary" aria-hidden />
            সক্রিয় সেশন
          </h2>
          {otherSessions.length ? (
            <form action={revokeOtherSessionsAction}>
              <ConfirmSubmitButton
                title="অন্য সব সেশন বাতিল করবেন?"
                description="আপনি বর্তমান ডিভাইসে লগইন থাকবেন, বাকি সব ডিভাইস থেকে প্রস্থান হবে।"
                confirmLabel="সব বাতিল করুন"
                className="inline-flex items-center gap-2 rounded-lg border border-admin-error/40 px-3 py-1.5 text-xs font-semibold text-admin-error hover:bg-admin-error-container"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden />
                অন্য সব সেশন বাতিল
              </ConfirmSubmitButton>
            </form>
          ) : null}
        </div>

        {sessions.length === 0 ? (
          <p className="mt-3 text-sm text-admin-outline">কোনো সেশন পাওয়া যায়নি।</p>
        ) : (
          <ul className="mt-3 divide-y divide-admin-outline-variant/30">
            {sessions.map((item) => {
              const isCurrent = item.token === currentToken
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-admin-on-surface-variant">
                      {item.userAgent ? item.userAgent.slice(0, 90) : "অজানা ডিভাইস"}
                      {isCurrent ? (
                        <span className="ml-2 rounded-full bg-admin-primary-container/40 px-2 py-0.5 text-[10px] font-bold text-admin-primary">
                          এই ডিভাইস
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-admin-outline">
                      IP {item.ipAddress || "—"} · শুরু {formatBnDate(item.createdAt.toISOString())} · মেয়াদ{" "}
                      {formatBnDate(item.expiresAt.toISOString())}
                    </p>
                  </div>
                  {isCurrent ? (
                    <span className="text-xs font-semibold text-admin-secondary">সক্রিয়</span>
                  ) : (
                    <form action={revokeOwnSessionAction}>
                      <input type="hidden" name="token" value={item.token} />
                      <ConfirmSubmitButton
                        title="এই সেশন বাতিল করবেন?"
                        description="এই ডিভাইসটি সঙ্গে সঙ্গে লগআউট হবে। প্রয়োজনে আবার লগইন করতে পারবেন।"
                        confirmLabel="সেশন বাতিল"
                        className="rounded-lg border border-admin-error/40 px-3 py-1.5 text-xs font-semibold text-admin-error hover:bg-admin-error-container"
                      >
                        বাতিল
                      </ConfirmSubmitButton>
                    </form>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-admin-error/30 bg-admin-error-container/20 p-5">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-admin-on-surface">
            <LogOut className="h-4 w-4 text-admin-error" aria-hidden />
            নিরাপদে প্রস্থান
          </h2>
          <p className="mt-1 text-xs text-admin-outline">
            এই ডিভাইসের সেশন সম্পূর্ণভাবে বন্ধ করে লগইন পেজে ফিরে যান।
          </p>
        </div>
        <form action={adminLogout}>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-admin-error px-4 py-2.5 text-sm font-semibold text-white hover:bg-admin-error/90"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            প্রস্থান করুন
          </button>
        </form>
      </section>
    </div>
  )
}
