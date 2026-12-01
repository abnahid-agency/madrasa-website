import Link from "next/link"
import Image from "next/image"
import {
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Clock,
  MapPin,
  Megaphone,
  Plus,
  Users,
} from "lucide-react"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatCard } from "@/components/admin/stat-card"
import { StatusPill } from "@/components/admin/status-pill"
import { getDashboardData, upcomingEventRows } from "@/lib/mock-data/dashboard.mock"
import { institution } from "@/data/institution/institution"
import { formatBnDate, formatBnNumber, toBnDigits } from "@/lib/bn-format"

export const metadata = { title: "ড্যাশবোর্ড" }
export const instant = false

const ACTIVITY_DOT: Record<string, string> = {
  green: "bg-admin-secondary",
  blue: "bg-blue-600",
  amber: "bg-amber-500",
}

const QUICK_ACTIONS = [
  { label: "নতুন নোটিশ", href: "/admin/notices", icon: Megaphone },
  { label: "ইভেন্ট ব্যবস্থাপনা", href: "/admin/events", icon: CalendarCheck },
  { label: "পোস্ট ও গ্যালারি", href: "/admin/posts", icon: Plus },
  { label: "অনুদান হালনিগাদ", href: "/admin/donation", icon: Users },
]

export default async function AdminDashboardPage() {
  const data = await getDashboardData()
  const eventRows = upcomingEventRows(data.upcomingEvents)

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="ড্যাশবোর্ড"
        description="মাদরাসা পরিচালনার সামগ্রিক চিত্র — নোটিশ, পরীক্ষা, ইভেন্ট ও জনবল এক নজরে।"
        breadcrumb={[{ label: "ড্যাশবোর্ড" }]}
      />

      {/* Welcome banner */}
      <section className="relative min-h-[170px] overflow-hidden rounded-2xl border border-admin-outline-variant/60 shadow-sm">
        <Image
          src="/images/madrash-building.webp"
          alt={institution.bengaliName}
          fill
          priority
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-admin-primary/95 via-admin-primary/80 to-admin-primary/30" />
        <div className="relative flex h-full min-h-[170px] flex-col justify-center gap-2 p-space-lg text-admin-on-primary">
          <p className="text-label-md opacity-90">{data.sessionLabel}</p>
          <h2 className="font-display text-headline-lg">স্বাগতম, {data.adminUser.name}</h2>
          <div className="mt-1 flex flex-wrap gap-2">
            <span className="rounded-full bg-white/15 px-3 py-1 text-label-md backdrop-blur-sm">
              শিক্ষক ও কর্মকর্তা: {formatBnNumber(data.stats.people.total)} জন
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 text-label-md backdrop-blur-sm">
              প্রকাশিত নোটিশ: {formatBnNumber(data.stats.notices.active)}টি
            </span>
            <span className="rounded-full bg-white/15 px-3 py-1 text-label-md backdrop-blur-sm">
              আসন্ন ইভেন্ট: {formatBnNumber(data.stats.events.upcoming)}টি
            </span>
          </div>
        </div>
      </section>

      {/* Four approved overview cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="সারসংক্ষেপ">
        <StatCard
          icon={Users}
          iconClass="bg-admin-secondary-container text-admin-on-secondary-container"
          label="শিক্ষক ও কর্মকর্তা"
          value={data.stats.people.total}
          hint={`শিক্ষক ${toBnDigits(data.stats.people.teachers)} · কর্মকর্তা ${toBnDigits(data.stats.people.staff)}`}
        />
        <StatCard
          icon={Megaphone}
          iconClass="bg-emerald-50 text-emerald-700"
          label="সক্রিয় নোটিশ"
          value={data.stats.notices.active}
          hint={`পিন করা ${toBnDigits(data.stats.notices.pinned)}টি`}
        />
        <StatCard
          icon={ClipboardCheck}
          iconClass="bg-admin-tertiary-fixed text-admin-on-tertiary-fixed-variant"
          label="পরীক্ষা ও মূল্যায়ন"
          value={data.stats.exams.total}
          hint={data.stats.exams.ongoingLabel ?? "বর্তমানে কোনো পরীক্ষা চলমান নেই"}
        />
        <StatCard
          icon={CalendarCheck}
          iconClass="bg-blue-50 text-blue-700"
          label="আসন্ন ইভেন্ট"
          value={data.stats.events.upcoming}
          hint={
            data.stats.events.next
              ? `${data.stats.events.next.title} — ${data.stats.events.next.dateLabel}`
              : "কোনো আসন্ন ইভেন্ট নেই"
          }
        />
      </section>

      {/* Quick actions */}
      <section className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-3.5 shadow-xs" aria-label="দ্রুত কার্যক্রম">
        <p className="pb-2 text-label-md font-semibold text-admin-on-surface-variant">দ্রুত কার্যক্রম</p>
        <div className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((action) => (
            <Link
              key={action.href + action.label}
              href={action.href}
              className="inline-flex items-center gap-2 rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-xs font-semibold text-admin-on-surface-variant transition-colors hover:bg-admin-surface-container hover:text-admin-on-surface"
            >
              <action.icon className="h-4 w-4" aria-hidden />
              {action.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Recent notices + upcoming events */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Recent notices */}
        <div className="flex flex-col rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-3">
            <h3 className="font-display text-headline-sm text-admin-primary">সাম্প্রতিক নোটিশ</h3>
            <Link
              href="/admin/notices"
              className="inline-flex items-center gap-1 text-label-md font-semibold text-admin-secondary transition-colors hover:text-admin-primary"
            >
              সব নোটিশ
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
          <ul className="flex flex-col divide-y divide-admin-outline-variant/40">
            {data.recentNotices.map((notice) => (
              <li key={notice.id} className="flex flex-col gap-1 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-body-sm font-semibold leading-snug text-admin-on-surface">
                    {notice.title}
                  </p>
                  <StatusPill status={notice.status} />
                </div>
                <p className="text-label-md tabular-nums text-admin-outline">
                  {notice.memoNo} · {formatBnDate(notice.publishedAt ?? notice.createdAt)}
                </p>
              </li>
            ))}
            {data.recentNotices.length === 0 ? (
              <li className="py-6 text-center text-label-md text-admin-outline">কোনো প্রকাশিত নোটিশ নেই</li>
            ) : null}
          </ul>
        </div>

        {/* Upcoming events */}
        <div className="flex flex-col rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-3">
            <h3 className="font-display text-headline-sm text-admin-primary">আসন্ন ইভেন্ট</h3>
            <span className="text-label-md text-admin-outline">{formatBnNumber(data.stats.events.upcoming)}টি ইভেন্ট</span>
          </div>
          <ul className="flex flex-col divide-y divide-admin-outline-variant/40">
            {eventRows.map(({ event, countdownLabel }) => {
              const date = new Date(event.date)
              return (
                <li key={event.id} className="flex items-start gap-3 py-2.5">
                  <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-admin-surface-container-low text-admin-primary">
                    <span className="font-display text-body-md font-bold tabular-nums leading-none">
                      {toBnDigits(date.getDate())}
                    </span>
                    <span className="text-label-sm">{formatBnDate(event.date).split(" ")[1]?.replace(",", "")}</span>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="text-body-sm font-semibold leading-snug text-admin-on-surface">{event.title}</p>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-label-md text-admin-outline">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden />
                        {event.timeLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" aria-hidden />
                        {event.location}
                      </span>
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-admin-secondary-container px-2.5 py-1 text-label-sm font-semibold whitespace-nowrap text-admin-on-secondary-container">
                    {countdownLabel}
                  </span>
                </li>
              )
            })}
            {eventRows.length === 0 ? (
              <li className="py-6 text-center text-label-md text-admin-outline">কোনো আসন্ন ইভেন্ট নেই</li>
            ) : null}
          </ul>
        </div>
      </section>

      {/* Recent activity */}
      <section className="rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs" aria-label="সাম্প্রতিক কার্যক্রম">
        <h3 className="pb-3 font-display text-headline-sm text-admin-primary">সাম্প্রতিক কার্যক্রম</h3>
        <ol className="flex flex-col">
          {data.activities.map((activity, index) => (
            <li key={activity.id} className="relative flex gap-3 pb-4 last:pb-0">
              {/* Timeline connector */}
              {index < data.activities.length - 1 ? (
                <span className="absolute top-4 left-[5px] h-full w-px bg-admin-outline-variant/50" aria-hidden />
              ) : null}
              <span className={`relative mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${ACTIVITY_DOT[activity.tone]}`} aria-hidden />
              <div className="min-w-0">
                <p className="text-body-sm text-admin-on-surface">
                  <span className="font-semibold">{activity.actor}</span> — {activity.action}
                </p>
                <p className="text-label-md text-admin-outline">
                  {activity.section} · {activity.whenLabel}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Link to public site for a quick sanity check */}
      <p className="flex items-center gap-1.5 pb-2 text-label-md text-admin-outline">
        <CalendarDays className="h-3.5 w-3.5" aria-hidden />
        পাবলিক ওয়েবসাইটে প্রকাশিত নোটিশ ও ইভেন্ট হোমপেজে দেখা যায়।
      </p>
    </div>
  )
}
