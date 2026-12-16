import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { Mail, ShieldCheck, Smartphone, UserRound } from "lucide-react"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { UserRowActions } from "@/components/admin/users/user-row-actions"
import { getAdminSession } from "@/lib/admin-auth"
import { ADMIN_ROLES, isAdminRoleId, roleHasPermission } from "@/lib/admin-roles"
import { formatBnDate, toBnDigits } from "@/lib/bn-format"
import { effectiveRole, assignableRolesFor, canManageTarget, getAdminUserById, isRoleActive } from "@/lib/users"

export const metadata = { title: "ব্যবহারকারীর বিস্তারিত" }
export const instant = false

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await getAdminSession()
  if (!session) return null
  if (!session.isOwner && !roleHasPermission(session.role, "manage")) redirect("/admin")
  const { id } = await params
  const user = await getAdminUserById(id)
  if (!user) notFound()

  const role = effectiveRole(user)
  const roleLabel = isAdminRoleId(role) ? ADMIN_ROLES[role].label : user.role
  const canManage = canManageTarget(session, user) && user.id !== session.userId
  const roleOptions = assignableRolesFor(
    session,
    {
      id: user.id,
      email: user.email,
      role: user.role,
      hasTeacherProfile: Boolean(user.teacher),
    },
    session.userId
  )
  const active = isRoleActive(user.banned, user.banExpires)

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title={user.name}
        description={`${user.email} · ${roleLabel}`}
        breadcrumb={[
          { label: "ব্যবহারকারী ও ভূমিকা", href: "/admin/users" },
          { label: "বিস্তারিত" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-admin-primary-container/40 text-admin-primary">
            <UserRound className="h-7 w-7" aria-hidden />
          </span>
          <div>
            <p className="font-display text-lg font-bold text-admin-on-surface">{user.name}</p>
            <p className="text-sm text-admin-outline">{roleLabel}{user.isOwner ? " · মূল মালিক" : ""}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${active ? "bg-admin-secondary-container/50 text-admin-secondary" : "bg-admin-error-container text-admin-error"}`}>
            {active ? "সক্রিয়" : "স্থগিত"}
          </span>
          {user.mustChangePassword ? (
            <span className="rounded-full bg-admin-tertiary-container/60 px-3 py-1 text-xs font-semibold text-admin-tertiary">
              প্রথম লগইনে পাসওয়ার্ড পরিবর্তন বাকি
            </span>
          ) : null}
        </div>
      </div>

      <section className="grid gap-4 rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5 sm:grid-cols-2">
        <p className="flex items-center gap-2 text-sm text-admin-on-surface-variant">
          <Mail className="h-4 w-4 text-admin-outline" aria-hidden />
          {user.email}
          <span className="text-[11px] text-admin-outline">(পরিবর্তনযোগ্য নয়)</span>
        </p>
        <p className="flex items-center gap-2 text-sm text-admin-on-surface-variant">
          <ShieldCheck className="h-4 w-4 text-admin-outline" aria-hidden />
          ইউজারনেম: {user.username ? `@${user.username}` : "—"}
        </p>
        <p className="flex items-center gap-2 text-sm text-admin-on-surface-variant">
          <Smartphone className="h-4 w-4 text-admin-outline" aria-hidden />
          মোবাইল: {user.mobile || "—"}
        </p>
        <p className="text-sm text-admin-on-surface-variant">
          তৈরি: {formatBnDate(user.createdAt.toISOString())}
        </p>
        {user.teacher ? (
          <p className="text-sm text-admin-on-surface-variant sm:col-span-2">
            শিক্ষক প্রোফাইল:{" "}
            <Link href={`/admin/teachers/${user.teacher.id}`} className="font-semibold text-admin-primary underline">
              {user.teacher.nameBn} · {user.teacher.designation}
            </Link>
          </p>
        ) : null}
        {user.banReason ? (
          <p className="text-sm text-admin-error sm:col-span-2">স্থগিতের কারণ: {user.banReason}</p>
        ) : null}
      </section>

      {canManage ? (
        <section className="rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5">
          <h2 className="mb-3 font-semibold text-admin-on-surface">ব্যবস্থাপনা</h2>
          <UserRowActions
            user={{
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              isOwner: user.isOwner,
              banActive: Boolean(user.banned) && !active,
              sessionCount: user.sessions.length,
            }}
            roleOptions={roleOptions}
            canManage={canManage}
            isSelf={user.id === session.userId}
          />
        </section>
      ) : (
        <p className="rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-low p-4 text-sm text-admin-outline">
          এই অ্যাকাউন্টটি সুরক্ষিত; সাধারণ ব্যবস্থাপনা কার্যক্রম এখানে প্রযোজ্য নয়।
        </p>
      )}

      <section className="rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5">
        <h2 className="mb-3 font-semibold text-admin-on-surface">সক্রিয় সেশন ({toBnDigits(user.sessions.length)})</h2>
        {user.sessions.length === 0 ? (
          <p className="text-sm text-admin-outline">কোনো সেশন নেই।</p>
        ) : (
          <ul className="divide-y divide-admin-outline-variant/30">
            {user.sessions.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="text-admin-on-surface-variant">
                  {item.userAgent ? item.userAgent.slice(0, 80) : "অজানা ডিভাইস"}
                  <span className="ml-2 text-xs text-admin-outline">{item.ipAddress || "—"}</span>
                </span>
                <span className="text-xs text-admin-outline">
                  শুরু {formatBnDate(item.createdAt.toISOString())} · মেয়াদ {formatBnDate(item.expiresAt.toISOString())}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/admin/users" className="text-sm font-semibold text-admin-primary underline">
        ← ব্যবহারকারী তালিকায় ফিরুন
      </Link>
    </div>
  )
}
