"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import {
  BookOpen,
  ClipboardCheck,
  Download,
  FolderOpen,
  HardDrive,
  Images,
  LayoutDashboard,
  Landmark,
  Loader2,
  LogOut,
  Megaphone,
  ScrollText,
  Settings,
  UserCog,
  Users,
  X,
} from "lucide-react"
import { institution } from "@/data/institution/institution"
import { toBnDigits } from "@/lib/bn-format"
import { t, type LocalizedText } from "@/lib/i18n"
import { roleHasPermission, type AdminPermission, type AdminRoleId } from "@/lib/admin-roles"
import { useAdminLanguage } from "./admin-language-provider"

/**
 * Admin sidebar — persistent on desktop, drawer on mobile (handled by
 * AdminShell). Navigation is FILTERED by the signed-in role's permissions,
 * but that filtering is only UX: the proxy and every server action enforce
 * the same permission table server-side.
 *
 * Navigating never closes the sidebar. The clicked item shows a spinner until
 * the destination renders; the sidebar only closes from its own close button
 * (or the topbar toggle / the mobile backdrop, which are explicit actions).
 */

type NavItem = {
  label: LocalizedText
  href?: string
  icon: React.ComponentType<{ className?: string }>
  permission?: AdminPermission
  badge?: number
  disabled?: boolean
}

type NavGroup = { title: LocalizedText; items: NavItem[] }

function buildGroups(role: AdminRoleId, draftCount: number): NavGroup[] {
  const groups: NavGroup[] = [
    {
      title: { bn: "ড্যাশবোর্ড", en: "Dashboard" },
      items: [{ label: { bn: "ড্যাশবোর্ড", en: "Dashboard" }, href: "/admin", icon: LayoutDashboard }],
    },
    {
      title: { bn: "কনটেন্ট", en: "Content" },
      items: [
        { label: { bn: "নোটিশ", en: "Notices" }, href: "/admin/notices", icon: Megaphone, permission: "content", badge: draftCount },
        { label: { bn: "পোস্টসমূহ", en: "Posts" }, href: "/admin/posts", icon: Images, permission: "content" },
        { label: { bn: "ডাউনলোড ব্যবস্থাপনা", en: "Downloads" }, href: "/admin/downloads", icon: Download, permission: "content" },
        { label: { bn: "অনুদান", en: "Donations" }, href: "/admin/donation", icon: FolderOpen, permission: "content" },
      ],
    },
    {
      title: { bn: "স্টোরেজ", en: "Storage" },
      items: [
        { label: { bn: "মিডিয়া লাইব্রেরি", en: "Media Library" }, href: "/admin/media", icon: HardDrive },
        { label: { bn: "হোমপেজ ম্যানেজার", en: "Homepage Manager" }, href: "/admin/homepage", icon: Images, permission: "content" },
      ],
    },
    {
      title: { bn: "একাডেমিক", en: "Academic" },
      items: [
        { label: { bn: "শিক্ষার্থী", en: "Students" }, icon: UserCog, permission: "academic", disabled: true },
        { label: { bn: "শিক্ষক ও কর্মকর্তা", en: "Teachers & Staff" }, href: "/admin/teachers", icon: Users, permission: "academic" },
        { label: { bn: "পরীক্ষা", en: "Examinations" }, href: "/admin/exams", icon: ClipboardCheck, permission: "academic", disabled: true },
        { label: { bn: "ফলাফল", en: "Results" }, href: "/admin/results", icon: ScrollText, permission: "academic", disabled: true },
        { label: { bn: "ক্লাস রুটিন", en: "Class Schedule" }, icon: BookOpen, permission: "academic", disabled: true },
      ],
    },
    {
      title: { bn: "প্রশাসন", en: "Administration" },
      items: [
        { label: { bn: "প্রশাসনিক", en: "Administrative" }, href: "/admin/administration", icon: Landmark, permission: "administration" },
      ],
    },
    {
      title: { bn: "ব্যবস্থাপনা", en: "Management" },
      items: [
        { label: { bn: "ব্যবহারকারী ও ভূমিকা", en: "Users & Roles" }, href: "/admin/users", icon: UserCog, permission: "manage" },
        { label: { bn: "সেটিংস", en: "Settings" }, href: "/admin/settings", icon: Settings, permission: "manage" },
      ],
    },
  ]

  // Drop groups whose every permitted item the role cannot use. Items the
  // role may never touch are removed entirely (not merely grayed out).
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.permission || roleHasPermission(role, item.permission)
      ),
    }))
    .filter((group) => group.items.length > 0)
}

export function AdminSidebar({
  role,
  draftCount,
  open,
  onClose,
  pendingHref,
  onNavigate,
  logoutAction,
}: {
  role: AdminRoleId
  draftCount: number
  open: boolean
  onClose: () => void
  /** Href of the navigation currently in flight, owned by AdminShell. */
  pendingHref: string | null
  /** Tells AdminShell a navigation started so it can show the busy state. */
  onNavigate: (href: string) => void
  /** Server action that clears the session cookies (received from the layout). */
  logoutAction: () => Promise<void>
}) {
  const pathname = usePathname()
  const { lang } = useAdminLanguage()
  const groups = buildGroups(role, draftCount)

  return (
    <>
      {/* Mobile overlay */}
      {open ? (
        <button
          type="button"
          aria-label={t({ bn: "সাইডবার বন্ধ করুন", en: "Close sidebar" }, lang)}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      ) : null}

      <aside
        className={`fixed top-0 left-0 z-50 flex h-full w-72 flex-col justify-between overflow-y-auto bg-admin-surface-container-lowest shadow-[0_1px_8px_rgba(0,0,0,0.04)] transition-transform duration-200 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          {/* Brand */}
          <div className="mb-4 flex items-center gap-3 border-b border-admin-outline-variant/30 p-space-md pb-space-md">
            <Image
              src={institution.logo}
              alt={t(institution.logoAlt, lang)}
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
            />
            <div className="flex min-w-0 flex-col">
              <p className="truncate text-label-md font-semibold text-admin-on-surface">
                {lang === "en" ? institution.englishName : institution.bengaliName}
              </p>
              <p className="text-label-sm text-admin-outline">
                EIIN {lang === "bn" ? toBnDigits(institution.eiin) : institution.eiin} · {t({ bn: "অ্যাডমিন প্যানেল", en: "Admin Panel" }, lang)}
              </p>
            </div>
            <button
              type="button"
              aria-label={t({ bn: "সাইডবার বন্ধ করুন", en: "Close sidebar" }, lang)}
              onClick={onClose}
              className="-mr-1 ml-auto shrink-0 rounded-md p-1 text-admin-outline transition-colors hover:bg-admin-surface-container-low hover:text-admin-on-surface"
            >
              <X className="h-4.5 w-4.5" aria-hidden />
            </button>
          </div>

          {/* Nav groups */}
          <nav className="flex flex-col gap-4 px-3 pb-space-md">
            {groups.map((group) => (
              <div key={group.title.en}>
                <p className="px-2 pb-1.5 text-label-sm tracking-wide text-admin-outline uppercase">
                  {t(group.title, lang)}
                </p>
                <div className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const active = item.href !== undefined && pathname === item.href
                    if (item.disabled) {
                      return (
                        <span
                          key={item.label.en}
                          aria-disabled
                          className="flex cursor-not-allowed items-center gap-2.5 rounded-lg px-2 py-2 text-body-sm text-admin-outline/70"
                          title={t({ bn: "শীঘ্রই আসছে", en: "Coming soon" }, lang)}
                        >
                          <item.icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
                          <span className="flex-1 truncate">{t(item.label, lang)}</span>
                          <span className="text-label-sm text-admin-outline/60">{t({ bn: "শীঘ্রই", en: "Soon" }, lang)}</span>
                        </span>
                      )
                    }
                    const pending = pendingHref === item.href
                    return (
                      <Link
                        key={item.href ?? item.label.bn}
                        href={item.href!}
                        // Navigating must not close the sidebar: the drawer is
                        // closed only by the close button above.
                        onNavigate={() => onNavigate(item.href!)}
                        aria-current={active ? "page" : undefined}
                        aria-busy={pending || undefined}
                        className={`flex items-center gap-2.5 rounded-lg px-2 py-2 text-body-sm transition-colors ${
                          active
                            ? "bg-admin-secondary-container font-semibold text-admin-on-secondary-container"
                            : pending
                              ? "bg-admin-surface-container-low font-medium text-admin-primary"
                              : "text-admin-on-surface-variant hover:bg-admin-surface-container-low hover:text-admin-on-surface"
                        }`}
                      >
                        {pending ? (
                          <Loader2 className="h-4.5 w-4.5 shrink-0 animate-spin" aria-hidden />
                        ) : (
                          <item.icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
                        )}
                        <span className="flex-1 truncate">{t(item.label, lang)}</span>
                        {pending ? <span className="sr-only">{t({ bn: "লোড হচ্ছে…", en: "Loading…" }, lang)}</span> : null}
                        {item.badge && item.badge > 0 ? (
                          <span className="rounded-full bg-admin-tertiary-fixed px-1.5 py-0.5 text-label-sm tabular-nums text-admin-on-tertiary-fixed">
                            {lang === "bn" ? toBnDigits(item.badge) : item.badge}
                          </span>
                        ) : null}
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {/* Footer / system */}
        <div className="border-t border-admin-outline-variant/30 p-3">
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-body-sm text-admin-on-surface-variant transition-colors hover:bg-admin-surface-container-low hover:text-admin-error"
            >
              <LogOut className="h-4.5 w-4.5 shrink-0" aria-hidden />
              {t({ bn: "প্রস্থান করুন", en: "Log out" }, lang)}
            </button>
          </form>
        </div>
      </aside>
    </>
  )
}
