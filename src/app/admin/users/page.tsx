import Link from "next/link"
import { redirect } from "next/navigation"
import { KeyRound, ShieldCheck, UserCheck, Users, UserX } from "lucide-react"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatCard } from "@/components/admin/stat-card"
import { CreateUserForm } from "@/components/admin/users/create-user-form"
import { UserRowActions } from "@/components/admin/users/user-row-actions"
import { getAdminSession } from "@/lib/admin-auth"
import {
  ADMIN_ROLES,
  ASSIGNABLE_ADMIN_ROLE_IDS,
  roleHasPermission,
  type AdminRoleId,
} from "@/lib/admin-roles"
import { formatBnDate, formatBnNumber, toBnDigits } from "@/lib/bn-format"
import {
  assignableRolesFor,
  canManageTarget,
  getAdminUserStats,
  listAdminUsers,
} from "@/lib/users"

export const metadata = { title: "ব্যবহারকারী ও ভূমিকা" }
export const instant = false

type SearchParams = {
  q?: string
  role?: string
  status?: string
  page?: string
  created?: string
  updated?: string
  error?: string
}

function pageHref(params: SearchParams, page: number): string {
  const query = new URLSearchParams()
  if (params.q) query.set("q", params.q)
  if (params.role) query.set("role", params.role)
  if (params.status) query.set("status", params.status)
  if (page > 1) query.set("page", String(page))
  const value = query.toString()
  return value ? `/admin/users?${value}` : "/admin/users"
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const session = await getAdminSession()
  if (!session) return null
  if (!session.isOwner && !roleHasPermission(session.role, "manage")) redirect("/admin")

  const params = await searchParams
  const requestedPage = Number(params.page)
  const [stats, result] = await Promise.all([
    getAdminUserStats(),
    listAdminUsers({
      q: params.q,
      role: params.role,
      status: params.status,
      page: Number.isSafeInteger(requestedPage) ? requestedPage : 1,
    }),
  ])

  const createRoles = (session.isOwner
    ? ASSIGNABLE_ADMIN_ROLE_IDS
    : ASSIGNABLE_ADMIN_ROLE_IDS.filter((role) => role !== "super_admin")
  ).map((role) => ({ value: role, label: ADMIN_ROLES[role].label }))

  const flash =
    params.created
      ? "নতুন প্রশাসনিক অ্যাকাউন্ট তৈরি হয়েছে।"
      : params.updated === "role"
        ? "ভূমিকা পরিবর্তন করা হয়েছে এবং সংশ্লিষ্ট সেশন বাতিল হয়েছে।"
        : params.updated === "suspended"
          ? "অ্যাকাউন্ট স্থগিত করা হয়েছে এবং সেশন বাতিল হয়েছে।"
          : params.updated === "active"
            ? "অ্যাকাউন্ট পুনরায় সক্রিয় করা হয়েছে।"
            : params.updated === "sessions"
              ? "নির্বাচিত ব্যবহারকারীর সব সেশন বাতিল হয়েছে।"
              : null

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="ব্যবহারকারী ও ভূমিকা"
        description="প্রশাসনিক অ্যাকাউন্ট, ভূমিকা, অ্যাক্সেস স্থগিতকরণ এবং সেশন পরিচালনা করুন। শিক্ষক ও সাধারণ ব্যবহারকারীরা এই তালিকায় অন্তর্ভুক্ত নন।"
        breadcrumb={[{ label: "ব্যবস্থাপনা" }, { label: "ব্যবহারকারী ও ভূমিকা" }]}
      />

      {params.error ? (
        <p role="alert" className="rounded-lg bg-admin-error-container p-3 text-sm text-admin-on-error-container">
          {params.error}
        </p>
      ) : null}
      {flash ? (
        <p role="status" className="rounded-lg bg-admin-success-container p-3 text-sm text-admin-on-success-container">
          {flash}
        </p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Users}
          iconClass="bg-admin-primary-container/40 text-admin-primary"
          label="মোট প্রশাসনিক ব্যবহারকারী"
          value={stats.total}
          hint="শিক্ষক ও সাধারণ অ্যাকাউন্ট বাদে"
        />
        <StatCard
          icon={UserCheck}
          iconClass="bg-admin-secondary-container/50 text-admin-secondary"
          label="সক্রিয় অ্যাকাউন্ট"
          value={stats.active}
        />
        <StatCard
          icon={UserX}
          iconClass="bg-admin-error-container/60 text-admin-error"
          label="স্থগিত অ্যাকাউন্ট"
          value={stats.suspended}
        />
        <StatCard
          icon={ShieldCheck}
          iconClass="bg-admin-tertiary-container/50 text-admin-tertiary"
          label="সক্রিয় ভূমিকা"
          value={stats.byRole.length}
          hint="বাস্তব ডেটাবেস রেকর্ড থেকে"
        />
      </section>

      {stats.byRole.length ? (
        <section className="flex flex-wrap gap-2 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-4">
          {stats.byRole.map((item) => (
            <span
              key={item.role}
              className="inline-flex items-center gap-2 rounded-full border border-admin-outline-variant/60 bg-admin-surface-container-low px-3 py-1 text-xs font-medium text-admin-on-surface-variant"
            >
              {item.label}
              <strong className="rounded-full bg-admin-primary-container/40 px-2 py-0.5 text-admin-primary">
                {formatBnNumber(item.count)}
              </strong>
            </span>
          ))}
        </section>
      ) : null}

      <CreateUserForm roles={createRoles} />

      <form className="grid gap-3 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-4 sm:grid-cols-[1fr_180px_180px_auto_auto]">
        <label className="text-sm font-medium text-admin-on-surface">
          খুঁজুন
          <input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="নাম, ইমেইল বা ইউজারনেম"
            className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm"
          />
        </label>
        <label className="text-sm font-medium text-admin-on-surface">
          ভূমিকা
          <select
            name="role"
            defaultValue={params.role ?? ""}
            className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm"
          >
            <option value="">সব ভূমিকা</option>
            {(Object.keys(ADMIN_ROLES) as AdminRoleId[]).map((role) => (
              <option key={role} value={role}>
                {ADMIN_ROLES[role].label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-admin-on-surface">
          অবস্থা
          <select
            name="status"
            defaultValue={params.status ?? ""}
            className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm"
          >
            <option value="">সব</option>
            <option value="active">সক্রিয়</option>
            <option value="suspended">স্থগিত</option>
          </select>
        </label>
        <button className="mt-6 h-10 rounded-lg bg-admin-primary px-4 text-sm font-semibold text-admin-on-primary">
          ফিল্টার
        </button>
        <Link
          href="/admin/users"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg border border-admin-outline-variant px-4 text-sm font-semibold text-admin-on-surface-variant"
        >
          রিসেট
        </Link>
      </form>

      <div className="overflow-x-auto rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest">
        <table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="border-b border-admin-outline-variant/40 bg-admin-surface-container-low">
            <tr>
              <th className="p-3">ব্যবহারকারী</th>
              <th className="p-3">ভূমিকা</th>
              <th className="p-3">অবস্থা</th>
              <th className="p-3">তৈরি</th>
              <th className="p-3">সর্বশেষ লগইন</th>
              <th className="p-3">কর্ম</th>
            </tr>
          </thead>
          <tbody>
            {result.users.map((user) => {
              const roleOptions = assignableRolesFor(
                session,
                {
                  id: user.id,
                  email: user.email,
                  role: user.role,
                  hasTeacherProfile: Boolean(user.teacherId),
                },
                session.userId
              )
              const canManage = canManageTarget(session, user) && user.id !== session.userId
              return (
                <tr key={user.id} className="border-b border-admin-outline-variant/20 align-top last:border-0">
                  <td className="p-3">
                    <strong className="block text-admin-on-surface">{user.name}</strong>
                    <span className="block text-xs text-admin-outline">{user.email}</span>
                    {user.username ? <span className="block text-xs text-admin-outline">@{user.username}</span> : null}
                    {user.teacherId ? (
                      <Link href={`/admin/teachers/${user.teacherId}`} className="mt-1 inline-block text-[11px] font-semibold text-admin-primary underline">
                        শিক্ষক প্রোফাইল
                      </Link>
                    ) : null}
                  </td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-admin-primary-container/30 px-2.5 py-0.5 text-xs font-semibold text-admin-primary">
                      {user.roleLabel}
                    </span>
                    {user.isOwner ? (
                      <span className="ml-1 inline-flex rounded-full bg-admin-tertiary-container/60 px-2 py-0.5 text-[10px] font-bold text-admin-tertiary">
                        মূল মালিক
                      </span>
                    ) : null}
                  </td>
                  <td className="p-3">
                    {user.banActive ? (
                      <span className="inline-flex rounded-full bg-admin-error-container px-2.5 py-0.5 text-xs font-semibold text-admin-error">
                        স্থগিত
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-admin-secondary-container/50 px-2.5 py-0.5 text-xs font-semibold text-admin-secondary">
                        সক্রিয়
                      </span>
                    )}
                    {user.mustChangePassword ? (
                      <span className="mt-1 flex items-center gap-1 text-[11px] text-admin-tertiary">
                        <KeyRound className="h-3 w-3" aria-hidden />
                        প্রথম লগইনে পাসওয়ার্ড পরিবর্তন বাকি
                      </span>
                    ) : null}
                  </td>
                  <td className="p-3 text-xs text-admin-on-surface-variant">{formatBnDate(user.createdAt.toISOString())}</td>
                  <td className="p-3 text-xs text-admin-on-surface-variant">
                    {user.lastLoginAt ? formatBnDate(user.lastLoginAt.toISOString()) : "কখনো নয়"}
                    <span className="block text-[11px] text-admin-outline">
                      {toBnDigits(user.sessionCount)}টি সেশন
                    </span>
                  </td>
                  <td className="p-3">
                    <UserRowActions
                      user={{
                        id: user.id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        isOwner: user.isOwner,
                        banActive: user.banActive,
                        sessionCount: user.sessionCount,
                      }}
                      roleOptions={roleOptions}
                      canManage={canManage}
                      isSelf={user.id === session.userId}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {result.users.length === 0 ? (
          <p className="p-8 text-center text-sm text-admin-outline">
            কোনো প্রশাসনিক ব্যবহারকারী পাওয়া যায়নি। ফিল্টার পরিবর্তন করুন অথবা নতুন অ্যাকাউন্ট তৈরি করুন।
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-admin-outline">
          মোট {formatBnNumber(result.total)}টি অ্যাকাউন্ট · পৃষ্ঠা {toBnDigits(result.page)} / {toBnDigits(result.pageCount)}
        </p>
        <div className="flex items-center gap-2">
          {result.page > 1 ? (
            <Link href={pageHref(params, result.page - 1)} className="rounded-lg border border-admin-outline-variant px-3 py-1.5 font-semibold text-admin-on-surface">
              পূর্ববর্তী
            </Link>
          ) : null}
          {result.page < result.pageCount ? (
            <Link href={pageHref(params, result.page + 1)} className="rounded-lg border border-admin-outline-variant px-3 py-1.5 font-semibold text-admin-on-surface">
              পরবর্তী
            </Link>
          ) : null}
        </div>
      </div>

      <p className="rounded-xl border border-admin-outline-variant/40 bg-admin-surface-container-low p-3 text-xs leading-5 text-admin-outline">
        মূল মালিকের অ্যাকাউন্ট কোনো সাধারণ ভূমিকা পরিবর্তন, স্থগিতকরণ বা সেশন বাতিলের মাধ্যমে
        পরিবর্তন করা যায় না। সুপার অ্যাডমিন অন্য সুপার অ্যাডমিন তৈরি বা পরিবর্তন করতে পারেন না;
        কেবল মূল মালিক তা করতে পারেন।
      </p>
    </div>
  )
}
