import Image from "next/image"
import Link from "next/link"
import { headers } from "next/headers"
import { LogOut } from "lucide-react"
import { institution } from "@/data/institution/institution"
import { auth } from "@/lib/auth"
import { isUserBanned } from "@/lib/admin-roles"
import { teacherLogout } from "./login/actions"

export const metadata = {
  title: { default: "শিক্ষক পোর্টাল", template: "%s | শিক্ষক পোর্টাল" },
  robots: { index: false, follow: false },
}
export const instant = false

/**
 * Teacher portal shell. Completely separate from the admin sidebar: a teacher
 * only sees their own allowed categories and files.
 */
export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() })
  const user = session?.user
  const teacher =
    user && !isUserBanned(user) && user.role === "teacher" ? user : null

  // `/teacher/login` lives inside this layout too, so the layout must NOT
  // redirect: doing so would loop the signed-out login page into itself.
  // The signed-in routes are guarded by src/proxy.ts and by each page.
  if (!teacher) return <>{children}</>

  return (
    <div className="min-h-screen bg-admin-surface text-body-md text-admin-on-surface antialiased">
      <header className="sticky top-0 z-30 border-b border-admin-outline-variant/60 bg-admin-surface-container-lowest/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-2.5 sm:px-6">
          <Image
            src={institution.logo}
            alt={institution.logoAlt.bn}
            width={30}
            height={30}
            className="h-7.5 w-7.5 object-contain"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-label-md font-semibold text-admin-on-surface">
              {institution.bengaliName}
            </p>
            <p className="text-label-sm text-admin-outline">শিক্ষক পোর্টাল · {teacher.name}</p>
          </div>
          <Link
            href="/"
            className="hidden rounded-lg px-2.5 py-1.5 text-label-md font-semibold text-admin-on-surface-variant hover:bg-admin-surface-container-low sm:inline-flex"
          >
            ওয়েবসাইট
          </Link>
          <form action={teacherLogout}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-admin-outline-variant px-2.5 py-1.5 text-label-md font-semibold text-admin-on-surface-variant hover:bg-admin-surface-container-low hover:text-admin-error"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden />
              প্রস্থান
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  )
}
