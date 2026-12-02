/**
 * Shared domain types for notices and the remaining admin dashboard fixtures.
 *
 * Notice records are persisted in PostgreSQL; these types keep the admin UI
 * independent of Prisma's generated record shape.
 */

/* ------------------------------------------------------------------ */
/* Notices                                                             */
/* ------------------------------------------------------------------ */

export type NoticeStatus = "draft" | "scheduled" | "published" | "archived"

export type NoticeCategoryId =
  | "academic"
  | "hifz"
  | "admin"
  | "exam"
  | "parents"
  | "sports"

export type NoticeLanguage = "bn" | "en" | "both"

export type NoticeAttachment = {
  fileId?: string
  name: string
  sizeLabel: string
  mimeType?: string
  contentUrl?: string
  downloadUrl?: string
  available?: boolean
}

export type Notice = {
  id: string
  /** Official memo number, e.g. "নং: ঘদা/দাখিল/২৬-১১৪". */
  memoNo: string
  title: string
  titleEn?: string
  language: NoticeLanguage
  summary?: string
  category: NoticeCategoryId
  status: NoticeStatus
  pinned?: boolean
  /** Publish date (also the schedule target for `scheduled` notices). ISO string. */
  publishedAt?: string
  createdAt: string
  updatedAt: string
  body: string
  attachment?: NoticeAttachment
  views: number
  author: string
}

/** Payload used by create / edit forms. */
export type NoticeInput = {
  title: string
  memoNo: string
  titleEn?: string
  language: NoticeLanguage
  summary?: string
  category: NoticeCategoryId
  status: NoticeStatus
  pinned: boolean
  /** Value of the datetime-local field ("" when unset). */
  publishedAt: string
  body: string
  attachmentFileId?: string | null
  attachmentName?: string
  attachmentSize?: string
}

/* ------------------------------------------------------------------ */
/* People (teachers & staff)                                           */
/* ------------------------------------------------------------------ */

export type PersonRole = "teacher" | "staff"

export type AdminPerson = {
  id: string
  name: string
  role: PersonRole
  designation: string
  subject?: string
  active: boolean
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

export type AdminEvent = {
  id: string
  title: string
  /** ISO date (start of day). */
  date: string
  timeLabel: string
  location: string
  typeLabel: string
}

/* ------------------------------------------------------------------ */
/* Exams                                                               */
/* ------------------------------------------------------------------ */

export type ExamStatus = "ongoing" | "upcoming" | "completed" | "scheduled"

export type ExamInfo = {
  id: string
  name: string
  className: string
  status: ExamStatus
}

/* ------------------------------------------------------------------ */
/* Activity feed / admin user                                          */
/* ------------------------------------------------------------------ */

export type ActivityTone = "green" | "blue" | "amber"

export type ActivityItem = {
  id: string
  actor: string
  action: string
  /** Relative label already in Bengali, e.g. "১২ মিনিট আগে". */
  whenLabel: string
  section: string
  tone: ActivityTone
}

export type AdminUser = {
  name: string
  role: string
}

/* ------------------------------------------------------------------ */
/* Dashboard aggregate                                                 */
/* ------------------------------------------------------------------ */

export type DashboardData = {
  adminUser: AdminUser
  sessionLabel: string
  stats: {
    people: { total: number; teachers: number; staff: number }
    notices: { active: number; pinned: number }
    exams: { total: number; ongoingLabel: string | null }
    events: { upcoming: number; next: { title: string; dateLabel: string } | null }
  }
  recentNotices: Notice[]
  upcomingEvents: AdminEvent[]
  activities: ActivityItem[]
}
