import { redirect } from "next/navigation"
import {
  CheckCircle2,
  CircleSlash,
  Cloud,
  Database,
  HardDrive,
  KeyRound,
  Mail,
  Save,
  Settings2,
} from "lucide-react"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { adminInputClass } from "@/components/admin/admin-form"
import { getAdminSession } from "@/lib/admin-auth"
import { roleHasPermission } from "@/lib/admin-roles"
import { getSiteSettings } from "@/lib/settings"
import { getStoredConnection } from "@/lib/drive/store"
import { toBnDigits } from "@/lib/bn-format"
import { saveSettingsAction } from "./actions"

export const metadata = { title: "সেটিংস" }
export const instant = false

type Status = "ready" | "missing"

function statusOf(ready: boolean): Status {
  return ready ? "ready" : "missing"
}

function StatusBadge({ status }: { status: Status }) {
  return status === "ready" ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-admin-secondary-container/50 px-2.5 py-0.5 text-xs font-semibold text-admin-secondary">
      <CheckCircle2 className="h-3 w-3" aria-hidden />
      প্রস্তুত
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-admin-surface-container-high px-2.5 py-0.5 text-xs font-semibold text-admin-outline">
      <CircleSlash className="h-3 w-3" aria-hidden />
      কনফিগার করা হয়নি
    </span>
  )
}

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string; error?: string }>
}) {
  const session = await getAdminSession()
  if (!session) return null
  if (!session.isOwner && !roleHasPermission(session.role, "manage")) redirect("/admin")

  const params = await searchParams
  const settings = await getSiteSettings()

  const drive = await getStoredConnection().catch(() => null)
  const integrations = [
    {
      icon: Database,
      title: "ডেটাবেস",
      detail: "PostgreSQL / Prisma",
      status: statusOf(Boolean(process.env.DATABASE_URL)),
    },
    {
      icon: KeyRound,
      title: "প্রমাণীকরণ",
      detail: "Better Auth সেশন ও পাসওয়ার্ড",
      status: statusOf(Boolean(process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_URL)),
    },
    {
      icon: Mail,
      title: "পাসওয়ার্ড রিসেট ইমেইল",
      detail: "Resend OTP",
      status: statusOf(Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL)),
    },
    {
      icon: HardDrive,
      title: "Google Drive",
      detail: drive ? `সংযুক্ত: ${drive.accountEmail || "অ্যাকাউন্ট"}` : "OAuth সংযোগ",
      status: statusOf(Boolean(drive || process.env.GOOGLE_CLIENT_ID)),
    },
    {
      icon: Cloud,
      title: "ImageKit",
      detail: "পাবলিক ছবি বিতরণ",
      status: statusOf(
        Boolean(
          process.env.IMAGEKIT_PUBLIC_KEY &&
            process.env.IMAGEKIT_PRIVATE_KEY &&
            process.env.IMAGEKIT_URL_ENDPOINT
        )
      ),
    },
  ] as const

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="সেটিংস"
        description="প্রতিষ্ঠানের পরিচালনামূলক অপারেশনাল সেটিংস ও ইন্টিগ্রেশন অবস্থা।"
        breadcrumb={[{ label: "ব্যবস্থাপনা" }, { label: "সেটিংস" }]}
      />

      {params.updated === "1" ? (
        <p role="status" className="rounded-lg bg-admin-success-container p-3 text-sm text-admin-on-success-container">
          সেটিংস সংরক্ষণ করা হয়েছে।
        </p>
      ) : null}
      {params.error ? (
        <p role="alert" className="rounded-lg bg-admin-error-container p-3 text-sm text-admin-on-error-container">
          {params.error}
        </p>
      ) : null}

      <form
        action={saveSettingsAction}
        className="grid gap-4 rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <h2 className="flex items-center gap-2 font-semibold text-admin-on-surface">
            <Settings2 className="h-4 w-4 text-admin-primary" aria-hidden />
            অপারেশনাল সেটিংস
          </h2>
          <p className="mt-1 text-xs text-admin-outline">
            শুধুমাত্র অনুমোদিত অপারেশনাল মান এখানে পরিবর্তন করা যায়। হোমপেজ, “আমাদের সম্পর্কে”,
            প্রতিষ্ঠানের ঠিকানা ও স্থায়ী কনটেন্ট এই সেটিংসে অন্তর্ভুক্ত নয়।
          </p>
        </div>

        <label className="text-sm font-medium text-admin-on-surface">
          নোটিশ প্রতি পৃষ্ঠায়
          <input
            name="noticesPerPage"
            type="number"
            min={1}
            max={50}
            step={1}
            required
            defaultValue={settings.noticesPerPage}
            className={adminInputClass}
          />
          <span className="mt-1 block text-xs text-admin-outline">
            পাবলিক নোটিশ বোর্ডে প্রতি পৃষ্ঠায় সর্বোচ্চ {toBnDigits(50)}টি (১–৫০)।
          </span>
        </label>

        <label className="text-sm font-medium text-admin-on-surface">
          ড্যাশবোর্ড কার্যক্রমের সীমা
          <input
            name="dashboardActivityLimit"
            type="number"
            min={1}
            max={20}
            step={1}
            required
            defaultValue={settings.dashboardActivityLimit}
            className={adminInputClass}
          />
          <span className="mt-1 block text-xs text-admin-outline">
            ড্যাশবোর্ডে সর্বশেষ কতটি কার্যক্রম দেখানো হবে (১–২০)।
          </span>
        </label>

        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-admin-outline">
            প্রতিটি পরিবর্তন অডিটযোগ্য; কে পরিবর্তন করেছেন তা সংরক্ষিত হয়।
          </p>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary"
          >
            <Save className="h-4 w-4" aria-hidden />
            সংরক্ষণ করুন
          </button>
        </div>
      </form>

      <section className="rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5">
        <h2 className="font-semibold text-admin-on-surface">ইন্টিগ্রেশন অবস্থা</h2>
        <p className="mt-1 text-xs text-admin-outline">
          শুধুমাত্র সংযোগের অবস্থা দেখানো হচ্ছে। কোনো সিক্রেট, টোকেন বা কী কখনো এই পেজে প্রদর্শিত হয় না।
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {integrations.map((item) => (
            <li
              key={item.title}
              className="flex items-start justify-between gap-3 rounded-lg border border-admin-outline-variant/40 bg-admin-surface-container-low p-3"
            >
              <span className="flex items-start gap-2">
                <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-admin-primary" aria-hidden />
                <span>
                  <span className="block text-sm font-semibold text-admin-on-surface">{item.title}</span>
                  <span className="block text-xs text-admin-outline">{item.detail}</span>
                </span>
              </span>
              <StatusBadge status={item.status} />
            </li>
          ))}
        </ul>
      </section>

      <p className="rounded-xl border border-admin-outline-variant/40 bg-admin-surface-container-low p-3 text-xs leading-5 text-admin-outline">
        এই সেটিংস পেজ প্রতিষ্ঠানের স্থায়ী কনটেন্ট বা হোমপেজের তথ্য পরিবর্তন করে না। ইমেইল ঠিকানা,
        পাসওয়ার্ড, OAuth টোকেন ও অন্যান্য গোপন মান শুধুমাত্র সার্ভার এনভায়রনমেন্টে রাখা হয়।
      </p>
    </div>
  )
}
