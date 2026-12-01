import type { AdminEvent } from "./types"

/**
 * Mock event calendar. Upcoming events are dated relative to the real clock
 * (daysFromNow) so the dashboard countdown labels stay correct.
 */

function daysFromNow(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(0, 0, 0, 0)
  return date.toISOString()
}

export const seedEvents: AdminEvent[] = [
  {
    id: "ev-01",
    title: "বার্ষিক দোয়া মাহফিল ও আলোচনা সভা",
    date: daysFromNow(4),
    timeLabel: "সকাল ১০টা",
    location: "মাদরাসা প্রাঙ্গণ",
    typeLabel: "ধর্মীয় অনুষ্ঠান",
  },
  {
    id: "ev-02",
    title: "আলিম কুরআন ও হামদ-নাত প্রতিযোগিতা",
    date: daysFromNow(10),
    timeLabel: "সকাল ৯টা",
    location: "মাদরাসা কেন্দ্রীয় মিলনায়তন",
    typeLabel: "প্রতিযোগিতা",
  },
  {
    id: "ev-03",
    title: "অভিভাবক সমাবেশ ও নির্দেশনা",
    date: daysFromNow(16),
    timeLabel: "সকাল ১১টা",
    location: "মাদরাসা মিলনায়তন",
    typeLabel: "অভিভাবক সমাবেশ",
  },
  {
    id: "ev-04",
    title: "বার্ষিক ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতা",
    date: daysFromNow(25),
    timeLabel: "সকাল ৯টা",
    location: "মাদরাসা খেলার মাঠ",
    typeLabel: "প্রতিযোগিতা",
  },
  {
    id: "ev-05",
    title: "নবীন শিক্ষার্থী অভিষেক সভা",
    date: daysFromNow(-5),
    timeLabel: "সকাল ১০টা",
    location: "মাদরাসা প্রাঙ্গণ",
    typeLabel: "শিক্ষার্থী কার্যক্রম",
  },
  {
    id: "ev-06",
    title: "হিজরি নববর্ষ আলোচনা কর্মসূচি",
    date: daysFromNow(-12),
    timeLabel: "বিকাল ৪টা",
    location: "মাদরাসা মিলনায়তন",
    typeLabel: "সাংস্কৃতিক অনুষ্ঠান",
  },
]
