import type { ExamInfo } from "./types"

/**
 * Mock examination list (১২টি পরীক্ষা). The dashboard "পরীক্ষা ও মূল্যায়ন"
 * card derives its total and the ongoing label from this list.
 */

export const seedExams: ExamInfo[] = [
  { id: "ex-01", name: "দাখিল প্রাক-নির্বাচনী পরীক্ষা", className: "শ্রেণি ১০", status: "ongoing" },
  { id: "ex-02", name: "হিফজ ৩য় পর্বের পরীক্ষা", className: "হিফজ বিভাগ", status: "ongoing" },
  { id: "ex-03", name: "মাসিক মূল্যায়ন", className: "শ্রেণি ৬", status: "ongoing" },
  { id: "ex-04", name: "অর্ধবার্ষিক পরীক্ষা", className: "শ্রেণি ৭", status: "scheduled" },
  { id: "ex-05", name: "অর্ধবার্ষিক পরীক্ষা", className: "শ্রেণি ৮", status: "scheduled" },
  { id: "ex-06", name: "অর্ধবার্ষিক পরীক্ষা", className: "শ্রেণি ৯", status: "scheduled" },
  { id: "ex-07", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৫", status: "completed" },
  { id: "ex-08", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৬", status: "completed" },
  { id: "ex-09", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৭", status: "completed" },
  { id: "ex-10", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৮", status: "completed" },
  { id: "ex-11", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৯", status: "completed" },
  { id: "ex-12", name: "নবাবি মাহফিল মৌখিক পরীক্ষা", className: "শ্রেণি ১-৪", status: "upcoming" },
]
