import { seedExams } from "./academic.mock"
import { seedEvents } from "./events.mock"
import { noticeService } from "../notices"
import { seedPeople } from "./teachers.mock"
import { formatBnDate, formatBnRelativeDays } from "@/lib/bn-format"
import type { AdminEvent, AdminUser, DashboardData } from "./types"

/**
 * Dashboard aggregation service.
 *
 * Notice statistics come from PostgreSQL while the remaining dashboard
 * sections still use their existing fixture collections.
 */

export const adminUser: AdminUser = {
  name: "মাওলানা মাছউল্লাহ মাদানী",
  role: "অধ্যক্ষ / সুপার অ্যাডমিন",
}

const sessionLabel = "সেশন: ২০২৬"

/** Relative labels for the activity feed. */
function minutesAgoLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} মিনিট আগে`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ঘণ্টা আগে`
  return `${Math.floor(hours / 24)} দিন আগে`
}

const activities = [
  {
    id: "act-01",
    actor: "হাফেজ মাহমুদুল হাসান (সিনিয়র শিক্ষক)",
    action: "শ্রেণি ১০ প্রাক-নির্বাচনী কুরআন মাজিদ পরীক্ষার নম্বর জমা দিয়েছেন",
    minutesAgo: 12,
    section: "একাডেমিক ব্যবস্থাপনা",
    tone: "green" as const,
  },
  {
    id: "act-02",
    actor: "অফিস (প্রশাসন)",
    action: "একাডেমিক ক্যালেন্ডার পিডিএফ ডাউনলোড রিপোজিটরিতে আপলোড করেছে",
    minutesAgo: 60,
    section: "ডাউনলোড শাখা",
    tone: "blue" as const,
  },
  {
    id: "act-03",
    actor: "নোটিশ সার্কুলার",
    action: "পাবলিক ওয়েবসাইট হোমপেজে নোটিশ পিন করা হয়েছে",
    minutesAgo: 180,
    section: "নোটিশ ব্যবস্থাপনা",
    tone: "amber" as const,
  },
  {
    id: "act-04",
    actor: "হিসাব শাখা",
    action: "গত মাসের কর্মচারী বেতন ও টিউশন ফি রসিদ পুনঃমিলন সম্পন্ন হয়েছে",
    minutesAgo: 300,
    section: "হিসাব ও আর্থিক শাখা",
    tone: "green" as const,
  },
]

export async function getDashboardData(): Promise<DashboardData> {
  const [notices] = await Promise.all([noticeService.list()])

  const teachers = seedPeople.filter((person) => person.role === "teacher")
  const staff = seedPeople.filter((person) => person.role === "staff")

  const published = notices.filter((notice) => notice.status === "published")
  const pinned = published.filter((notice) => notice.pinned)

  const ongoingExam = seedExams.find((exam) => exam.status === "ongoing")
  const upcomingEvents = seedEvents
    .filter((event) => new Date(event.date).getTime() >= new Date().setHours(0, 0, 0, 0))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

  const recentNotices = [...published]
    .sort(
      (a, b) =>
        new Date(b.publishedAt ?? b.createdAt).getTime() -
        new Date(a.publishedAt ?? a.createdAt).getTime()
    )
    .slice(0, 3)

  const nextEvent = upcomingEvents[0] ?? null

  return {
    adminUser,
    sessionLabel,
    stats: {
      people: { total: seedPeople.length, teachers: teachers.length, staff: staff.length },
      notices: { active: published.length, pinned: pinned.length },
      exams: {
        total: seedExams.length,
        ongoingLabel: ongoingExam ? `${ongoingExam.name} চলমান` : null,
      },
      events: {
        upcoming: upcomingEvents.length,
        next: nextEvent
          ? { title: nextEvent.title, dateLabel: formatBnDate(nextEvent.date) }
          : null,
      },
    },
    recentNotices,
    upcomingEvents: upcomingEvents.slice(0, 3),
    activities: activities.map((activity) => ({
      id: activity.id,
      actor: activity.actor,
      action: activity.action,
      whenLabel: minutesAgoLabel(activity.minutesAgo),
      section: activity.section,
      tone: activity.tone,
    })),
  }
}

/** Upcoming-event row data used by the dashboard events card. */
export type UpcomingEventRow = {
  event: AdminEvent
  countdownLabel: string
}

export function upcomingEventRows(events: AdminEvent[]): UpcomingEventRow[] {
  return events.map((event) => ({
    event,
    countdownLabel: formatBnRelativeDays(event.date),
  }))
}
