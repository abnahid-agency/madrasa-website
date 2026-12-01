import type { Metadata } from "next"
import Image from "next/image"
import { createPageMetadata } from "@/lib/seo"
import { InnerPage } from "@/components/layout/inner-page"
import { listTeachers, toPublicTeacher } from "@/lib/teachers"
import { prisma } from "@/lib/prisma"

export const metadata: Metadata = createPageMetadata({ title: "শিক্ষক-শিক্ষিকা", path: "/teachers" })
export const instant = false

export default async function TeachersPage({
  searchParams,
}: {
  searchParams: Promise<{ gender?: string; subject?: string }>
}) {
  const params = await searchParams
  const [rows, subjects] = await Promise.all([
    listTeachers({ gender: params.gender, subject: params.subject }),
    prisma.subject.findMany({ orderBy: { nameBn: "asc" } }),
  ])
  const teachers = rows.map(toPublicTeacher)
  return (
    <InnerPage title={{ bn: "শিক্ষক-শিক্ষিকা", en: "Teachers" }} subtitle={{ bn: "মাদরাসার অভিজ্ঞ ও নিবেদিতপ্রাণ শিক্ষকমণ্ডলী", en: "The dedicated and experienced teachers of the madrasah" }}>
      <div className="flex flex-col gap-5">
        <div className="rounded-lg bg-[var(--m-blue)] px-5 py-6 text-white"><h2 className="text-xl font-semibold">আমাদের শিক্ষকমণ্ডলী</h2><p className="mt-1 text-sm text-white/85">শিক্ষার্থীদের জ্ঞান, আদর্শ ও নৈতিকতা গঠনে নিবেদিত আমাদের শিক্ষকবৃন্দ।</p></div>
        <form className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <label className="text-sm font-medium">লিঙ্গ<select name="gender" defaultValue={params.gender ?? ""} className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2"><option value="">সবাই</option><option value="male">পুরুষ</option><option value="female">মহিলা</option></select></label>
          <label className="text-sm font-medium">বিষয়<select name="subject" defaultValue={params.subject ?? ""} className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-2"><option value="">সব বিষয়</option>{subjects.map((subject) => <option key={subject.id}>{subject.nameBn}</option>)}</select></label>
          <button className="rounded-md bg-[var(--m-blue)] px-4 py-2 text-sm font-medium text-white">ফিল্টার করুন</button>
        </form>
        {teachers.length ? <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">{teachers.map((teacher) => <article key={teacher.id} className="flex h-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"><div className="relative aspect-[4/3] bg-slate-100"><Image src={teacher.photoUrl} alt={teacher.nameBn} fill className="object-cover" unoptimized={teacher.photoUrl.startsWith("/api/")} /></div><div className="flex flex-1 flex-col p-4"><h3 className="text-lg font-semibold text-slate-900">{teacher.nameBn}</h3><p className="mt-1 text-sm font-medium text-[var(--m-blue)]">{teacher.designation}</p>{teacher.subjects.length ? <p className="mt-2 text-sm text-slate-600">বিষয়: {teacher.subjects.join(", ")}</p> : null}{teacher.qualification ? <p className="mt-auto pt-3 text-sm text-slate-600">যোগ্যতা: {teacher.qualification}</p> : null}</div></article>)}</div> : <div className="rounded-lg border border-dashed border-slate-300 p-10 text-center text-slate-600">এই ফিল্টারে কোনো প্রকাশিত শিক্ষক পাওয়া যায়নি।</div>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><div className="rounded-lg bg-slate-50 p-4 text-center"><strong className="block text-2xl text-[var(--m-blue)]">{teachers.length}</strong><span className="text-sm text-slate-600">প্রকাশিত শিক্ষক</span></div><div className="rounded-lg bg-slate-50 p-4 text-center"><strong className="block text-2xl text-[var(--m-blue)]">{new Set(teachers.map((teacher) => teacher.designation)).size}</strong><span className="text-sm text-slate-600">বিভিন্ন পদবি</span></div><div className="rounded-lg bg-slate-50 p-4 text-center"><strong className="block text-2xl text-[var(--m-blue)]">{new Set(teachers.flatMap((teacher) => teacher.subjects)).size}</strong><span className="text-sm text-slate-600">বিষয়</span></div></div>
      </div>
    </InnerPage>
  )
}
