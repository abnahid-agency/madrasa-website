import type { ExamInfo } from "./types"

/**
 * Mock results publication tracker. The results management page (built later)
 * and any dashboard reporting derive from this list — kept in the shared
 * mock-data layer so a future database swap replaces it 1:1.
 */
export const seedResults: (ExamInfo & { published: boolean })[] = [
  { id: "res-01", name: "দাখিল প্রাক-নির্বাচনী পরীক্ষা", className: "শ্রেণি ১০", status: "ongoing", published: false },
  { id: "res-02", name: "হিফজ ৩য় পর্বের পরীক্ষা", className: "হিফজ বিভাগ", status: "ongoing", published: false },
  { id: "res-03", name: "মাসিক মূল্যায়ন", className: "শ্রেণি ৬", status: "ongoing", published: false },
  { id: "res-04", name: "অর্ধবার্ষিক পরীক্ষা", className: "শ্রেণি ৭", status: "scheduled", published: false },
  { id: "res-05", name: "অর্ধবার্ষিক পরীক্ষা", className: "শ্রেণি ৮", status: "scheduled", published: false },
  { id: "res-06", name: "অর্ধবার্ষিক পরীক্ষা", className: "শ্রেণি ৯", status: "scheduled", published: false },
  { id: "res-07", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৫", status: "completed", published: true },
  { id: "res-08", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৬", status: "completed", published: true },
  { id: "res-09", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৭", status: "completed", published: true },
  { id: "res-10", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৮", status: "completed", published: true },
  { id: "res-11", name: "সাপ্তাহিক পরীক্ষা", className: "শ্রেণি ৯", status: "completed", published: false },
  { id: "res-12", name: "নবাবি মাহফিল মৌখিক পরীক্ষা", className: "শ্রেণি ১-৪", status: "upcoming", published: false },
]
