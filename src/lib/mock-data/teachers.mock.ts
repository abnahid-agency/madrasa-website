import type { AdminPerson } from "./types"

/**
 * Mock teachers & staff directory (২২ শিক্ষক + ৬ প্রশাসনিক কর্মকর্তা = ২৮ জন).
 * The dashboard "শিক্ষক ও কর্মকর্তা" card derives its counts from this list.
 */

export const seedPeople: AdminPerson[] = [
  { id: "p-01", name: "মাওলানা মাছউল্লাহ মাদানী", role: "teacher", designation: "অধ্যক্ষ", subject: "হাদিস", active: true },
  { id: "p-02", name: "মাওলানা রফিকুল ইসলাম", role: "teacher", designation: "উপাধ্যক্ষ", subject: "ফিকহ", active: true },
  { id: "p-03", name: "হাফেজ মাহমুদুল হাসান", role: "teacher", designation: "সিনিয়র শিক্ষক", subject: "কুরআন মাজিদ", active: true },
  { id: "p-04", name: "মাওলানা আব্দুল হাই", role: "teacher", designation: "সিনিয়র শিক্ষক", subject: "আরবি ১ম পত্র", active: true },
  { id: "p-05", name: "মাওলানা নুরুল ইসলাম", role: "teacher", designation: "শিক্ষক", subject: "আকাইদ ও ফিকহ", active: true },
  { id: "p-06", name: "হাফেজ আব্দুল কাদির", role: "teacher", designation: "হিফজ শিক্ষক", subject: "হিফজ", active: true },
  { id: "p-07", name: "হাফেজ সাইফুল ইসলাম", role: "teacher", designation: "হিফজ শিক্ষক", subject: "হিফজ", active: true },
  { id: "p-08", name: "মাওলানা জসিম উদ্দিন", role: "teacher", designation: "শিক্ষক", subject: "বাংলা", active: true },
  { id: "p-09", name: "মোসাঃ রোকসানা আক্তার", role: "teacher", designation: "শিক্ষিকা (মহিলা শাখা)", subject: "সাধারণ জ্ঞান", active: true },
  { id: "p-10", name: "মাওলানা ইমরান হোসেন", role: "teacher", designation: "শিক্ষক", subject: "ইংরেজি", active: true },
  { id: "p-11", name: "মাওলানা শফিকুল ইসলাম", role: "teacher", designation: "শিক্ষক", subject: "গণিত", active: true },
  { id: "p-12", name: "মাওলানা আনোয়ার হোসেন", role: "teacher", designation: "শিক্ষক", subject: "সমাজবিজ্ঞান", active: true },
  { id: "p-13", name: "হাফেজ রফিক মিয়া", role: "teacher", designation: "সহকারী শিক্ষক", subject: "কুরআন মাজিদ", active: true },
  { id: "p-14", name: "মাওলানা হাবিবুর রহমান", role: "teacher", designation: "শিক্ষক", subject: "বিজ্ঞান", active: true },
  { id: "p-15", name: "মোসাঃ সালমা বেগম", role: "teacher", designation: "শিক্ষিকা (মহিলা শাখা)", subject: "আরবি ২য় পত্র", active: true },
  { id: "p-16", name: "মাওলানা তাজুল ইসলাম", role: "teacher", designation: "শিক্ষক", subject: "আরবি সাহিত্য", active: true },
  { id: "p-17", name: "মাওলানা মিজানুর রহমান", role: "teacher", designation: "শিক্ষক", subject: "ইংরেজি", active: true },
  { id: "p-18", name: "হাফেজ ইদ্রিস আলী", role: "teacher", designation: "সহকারী শিক্ষক", subject: "নাজেরা", active: true },
  { id: "p-19", name: "মাওলানা আশরাফুল ইসলাম", role: "teacher", designation: "শিক্ষক", subject: "গণিত", active: true },
  { id: "p-20", name: "মোসাঃ ফাতেমা খাতুন", role: "teacher", designation: "শিক্ষিকা (মহিলা শাখা)", subject: "বাংলা", active: true },
  { id: "p-21", name: "মাওলানা সিরাজুল হক", role: "teacher", designation: "শিক্ষক", subject: "সমাজবিজ্ঞান", active: true },
  { id: "p-22", name: "হাফেজ নাজমুল হুদা", role: "teacher", designation: "সহকারী শিক্ষক", subject: "হিফজ", active: false },
  { id: "p-23", name: "মোঃ আব্দুল জলিল", role: "staff", designation: "অফিস সহকারী", active: true },
  { id: "p-24", name: "মোঃ শাহ আলম", role: "staff", designation: "হিসাবরক্ষক", active: true },
  { id: "p-25", name: "মোসাঃ আয়েশা সিদ্দিকা", role: "staff", designation: "মহিলা হোস্টেল পরিচালিকা", active: true },
  { id: "p-26", name: "মোঃ রফিক মিয়া", role: "staff", designation: "দপ্তরি", active: true },
  { id: "p-27", name: "মোঃ জাহাঙ্গীর আলম", role: "staff", designation: "গ্রন্থাগারিক", active: true },
  { id: "p-28", name: "মোঃ সোবহান মিয়া", role: "staff", designation: "রাঁধুনি", active: true },
]
