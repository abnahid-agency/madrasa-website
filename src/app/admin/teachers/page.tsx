import Link from "next/link"
import Image from "next/image"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { AdminField } from "@/components/admin/admin-form"
import { listTeachers } from "@/lib/teachers"
import { prisma } from "@/lib/prisma"
import { deleteTeacherAction } from "./actions"

export const metadata = { title: "শিক্ষক ও কর্মকর্তা" }
export const instant = false

export default async function TeachersAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; gender?: string; designation?: string; subject?: string; error?: string; saved?: string }>
}) {
  const params = await searchParams
  const [teachers, designations, subjects] = await Promise.all([
    listTeachers({ includeUnpublished: true, query: params.q, gender: params.gender, designation: params.designation, subject: params.subject }),
    prisma.teacher.findMany({ distinct: ["designation"], select: { designation: true }, orderBy: { designation: "asc" } }),
    prisma.subject.findMany({ orderBy: { nameBn: "asc" } }),
  ])
  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader title="শিক্ষক ও কর্মকর্তা" description="শিক্ষক, শিক্ষিকা ও কর্মীদের প্রোফাইল, ছবি এবং প্রকাশনা পরিচালনা করুন।" breadcrumb={[{ label: "একাডেমিক" }, { label: "শিক্ষক ও কর্মকর্তা" }]} />
      {params.error ? <p role="alert" className="rounded-lg bg-admin-error-container p-3 text-sm text-admin-on-error-container">{params.error}</p> : null}
      {params.saved ? <p className="rounded-lg bg-admin-success-container p-3 text-sm text-admin-on-success-container">শিক্ষকের তথ্য সংরক্ষণ হয়েছে।</p> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form className="grid flex-1 gap-3 sm:grid-cols-4">
          <AdminField label="খুঁজুন" name="q" defaultValue={params.q} />
          <label className="text-sm font-medium">লিঙ্গ<select name="gender" defaultValue={params.gender ?? ""} className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm"><option value="">সব</option><option value="male">পুরুষ</option><option value="female">মহিলা</option></select></label>
          <label className="text-sm font-medium">পদবি<select name="designation" defaultValue={params.designation ?? ""} className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm"><option value="">সব</option>{designations.map((item) => <option key={item.designation}>{item.designation}</option>)}</select></label>
          <label className="text-sm font-medium">বিষয়<select name="subject" defaultValue={params.subject ?? ""} className="mt-1 w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2 text-sm"><option value="">সব</option>{subjects.map((item) => <option key={item.id}>{item.nameBn}</option>)}</select></label>
          <button className="w-fit rounded-lg border border-admin-outline-variant px-4 py-2 text-sm font-semibold">ফিল্টার</button>
        </form>
        <Link href="/admin/teachers/new" className="rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary">+ শিক্ষক যোগ করুন</Link>
      </div>
      <div className="overflow-x-auto rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-admin-outline-variant/40 bg-admin-surface-container-low"><tr><th className="p-3">প্রোফাইল</th><th className="p-3">পদবি</th><th className="p-3">বিষয়</th><th className="p-3">অবস্থা</th><th className="p-3">অ্যাকশন</th></tr></thead>
          <tbody>{teachers.map((teacher) => <tr key={teacher.id} className="border-b border-admin-outline-variant/20 last:border-0"><td className="flex items-center gap-3 p-3"><Image src={teacher.photoUrl || (teacher.gender === "female" ? "/images/avatars/female-teacher.webp" : "/images/avatars/male-teacher.webp")} alt="" width={44} height={44} className="h-11 w-11 rounded-full object-cover" unoptimized={Boolean(teacher.photoUrl?.startsWith("/api/"))} /><span><strong className="block">{teacher.nameBn}</strong><span className="text-xs text-admin-outline">{teacher.nameEn}</span></span></td><td className="p-3">{teacher.designation}</td><td className="p-3">{teacher.subjects.map(({ subject }) => subject.nameBn).join(", ") || "—"}</td><td className="p-3">{teacher.isActive ? "সক্রিয়" : "নিষ্ক্রিয়"} · {teacher.isPublished ? "প্রকাশিত" : "খসড়া"}</td><td className="p-3"><div className="flex gap-2"><Link href={`/admin/teachers/${teacher.id}`} className="text-admin-primary underline">সম্পাদনা</Link><form action={deleteTeacherAction}><input type="hidden" name="id" value={teacher.id} /><button className="text-admin-error underline" type="submit">মুছুন</button></form></div></td></tr>)}</tbody>
        </table>
        {teachers.length === 0 ? <p className="p-8 text-center text-sm text-admin-outline">কোনো শিক্ষক পাওয়া যায়নি।</p> : null}
      </div>
    </div>
  )
}
