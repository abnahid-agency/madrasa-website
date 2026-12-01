"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useSyncExternalStore } from "react"
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, PanelLeft, Search } from "lucide-react"
import { institution } from "@/data/institution/institution"

/**
 * Dedicated admin topbar — belongs to the dashboard system, never to the
 * public website. Contains the sidebar toggle, current-page breadcrumb, page
 * search (decorative until global search ships), the language preference
 * toggle and the admin account menu (profile + logout).
 */

type AdminTopbarProps = {
  adminName: string
  adminRole: string
  sidebarOpen: boolean
  onToggleSidebar: () => void
  /** Tells AdminShell a navigation started so it can show the busy state. */
  onNavigate: (href: string) => void
  /** Server action that clears the session cookies. */
  logoutAction: () => Promise<void>
}

const LANG_KEY = "ghdm-admin-lang"

/**
 * Visual language preference, stored in localStorage. Exposed through
 * useSyncExternalStore so it works as a plain external system (no effects).
 * The admin UI itself is Bengali-first; this currently only switches the
 * toggle's pressed state.
 */
type Lang = "bn" | "en"
const langListeners = new Set<() => void>()

function subscribeLang(callback: () => void) {
  langListeners.add(callback)
  window.addEventListener("storage", callback)
  return () => {
    langListeners.delete(callback)
    window.removeEventListener("storage", callback)
  }
}

function getLangSnapshot(): Lang {
  return window.localStorage.getItem(LANG_KEY) === "en" ? "en" : "bn"
}

function getLangServerSnapshot(): Lang {
  return "bn"
}

function writeLang(next: Lang) {
  window.localStorage.setItem(LANG_KEY, next)
  langListeners.forEach((listener) => listener())
}

/** Breadcrumb labels for the admin routes (client-side, pathname-derived). */
const SECTION_LABELS: { prefix: string; label: string }[] = [
  { prefix: "/admin/notices", label: "নোটিশ" },
  { prefix: "/admin/events", label: "ইভেন্ট" },
  { prefix: "/admin/posts", label: "পোস্ট ও গ্যালারি" },
  { prefix: "/admin/donation", label: "অনুদান" },
  { prefix: "/admin", label: "ড্যাশবোর্ড" },
]

export function AdminTopbar({
  adminName,
  adminRole,
  sidebarOpen,
  onToggleSidebar,
  onNavigate,
  logoutAction,
}: AdminTopbarProps) {
  const lang = useSyncExternalStore(subscribeLang, getLangSnapshot, getLangServerSnapshot)
  const pathname = usePathname()
  const section =
    SECTION_LABELS.find((item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`)) ??
    SECTION_LABELS[SECTION_LABELS.length - 1]

  function switchLang(next: Lang) {
    writeLang(next)
  }

  return (
    <header
      className={`fixed top-0 right-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-admin-outline-variant/60 bg-admin-surface-container-lowest/95 px-4 backdrop-blur-sm transition-[left] duration-200 sm:px-6 lg:px-8 ${
        sidebarOpen ? "left-0 lg:left-72" : "left-0"
      }`}
    >
      {/* Left cluster: sidebar toggle + breadcrumb + page search */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        {/* Sidebar toggles: drawer trigger on mobile, dock toggle on desktop */}
        <button
          type="button"
          aria-label={sidebarOpen ? "সাইডবার টগল করুন" : "সাইডবার খুলুন"}
          onClick={onToggleSidebar}
          className="shrink-0 rounded-lg border border-admin-outline-variant/40 p-2 text-admin-on-surface-variant transition-colors hover:bg-admin-surface-container-low hover:text-admin-on-surface"
        >
          <PanelLeft className="hidden h-5 w-5 lg:block" aria-hidden />
          <Menu className="h-5 w-5 lg:hidden" aria-hidden />
        </button>

        {/* Current page breadcrumb */}
        <nav
          aria-label="ব্রেডক্রাম্ব"
          className="hidden min-w-0 shrink items-center gap-1.5 text-label-md text-admin-outline md:flex"
        >
          <Link
            href="/admin"
            onNavigate={() => onNavigate("/admin")}
            className="whitespace-nowrap transition-colors hover:text-admin-primary"
          >
            অ্যাডমিন
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span className="truncate whitespace-nowrap font-semibold text-admin-on-surface-variant">
            {section.label}
          </span>
        </nav>

        {/* Page search (decorative placeholder — wired when global search ships) */}
        <div className="relative ml-auto hidden max-w-md min-w-0 flex-1 items-center lg:flex">
          <Search className="absolute left-3 h-4 w-4 text-admin-outline" aria-hidden />
          <input
            type="text"
            placeholder="পাতা ও নোটিশ খুঁজুন…"
            tabIndex={-1}
            className="w-full rounded-lg border border-admin-outline-variant/40 bg-admin-surface-container-lowest py-1.5 pr-12 pl-9 text-body-sm text-admin-on-surface placeholder:text-admin-outline focus:border-admin-primary focus:bg-admin-surface-container-lowest focus:ring-1 focus:ring-admin-primary focus:outline-none"
            readOnly
          />
          <kbd className="pointer-events-none absolute right-2.5 rounded border border-admin-outline-variant/30 bg-admin-surface-container-high px-1.5 py-0.5 text-label-sm tracking-wider text-admin-outline">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Right cluster: language toggle + notifications + account menu */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {/* Language toggle (visual preference) — segmented control like the reference */}
        <div
          className="flex items-center rounded-lg border border-admin-outline-variant/40 bg-admin-surface-container-high p-0.5"
          role="group"
          aria-label="ভাষা নির্বাচন"
        >
          {(["bn", "en"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => switchLang(option)}
              aria-pressed={lang === option}
              className={`rounded-md px-2.5 py-1 text-label-sm font-semibold transition-colors ${
                lang === option
                  ? "bg-admin-surface-container-lowest text-admin-primary shadow-xs"
                  : "text-admin-on-surface-variant hover:text-admin-on-surface"
              }`}
            >
              {option === "bn" ? "বাং" : "EN"}
            </button>
          ))}
        </div>

        {/* Notifications (decorative until a real inbox exists) */}
        <button
          type="button"
          aria-label="বিজ্ঞপ্তি"
          className="relative shrink-0 rounded-full p-2 text-admin-on-surface-variant transition-colors hover:bg-admin-surface-container-low hover:text-admin-on-surface"
        >
          <Bell className="h-5 w-5" aria-hidden />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-admin-error ring-2 ring-admin-surface-container-lowest" />
        </button>

        {/* Account menu: profile + logout, separated from the right cluster by a divider */}
        <div className="group relative ml-1 flex items-center gap-2 border-l border-admin-outline-variant/40 pl-2 sm:ml-1.5">
          <button
            type="button"
            aria-label="অ্যাকাউন্ট মেনু"
            aria-haspopup="menu"
            className="flex shrink-0 items-center gap-2 rounded-lg py-1 pr-1 transition-colors hover:bg-admin-surface-container-low"
          >
            <Image
              src={institution.logo}
              alt={institution.logoAlt.bn}
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-full border border-admin-outline-variant object-contain p-0.5"
            />
            <span className="hidden min-w-0 flex-col text-left leading-tight min-[420px]:flex">
              <span className="truncate text-body-sm font-semibold text-admin-on-surface">{adminName}</span>
              <span className="truncate text-label-sm text-admin-on-surface-variant">{adminRole}</span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-admin-outline" aria-hidden />
          </button>
          <div className="invisible absolute right-0 top-full z-40 w-48 translate-y-1 opacity-0 transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
            <div className="overflow-hidden rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest py-1 shadow-lg">
              <div className="border-b border-admin-outline-variant/50 px-3 py-2">
                <p className="truncate text-xs font-semibold text-admin-on-surface">{adminName}</p>
                <p className="truncate text-[11px] text-admin-outline">{adminRole}</p>
              </div>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-admin-on-surface-variant transition-colors hover:bg-admin-error/10 hover:text-admin-error"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden />
                  প্রস্থান করুন
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
