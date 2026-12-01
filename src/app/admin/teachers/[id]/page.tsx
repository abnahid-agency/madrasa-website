import { notFound } from "next/navigation"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { TeacherForm } from "@/components/admin/teachers/teacher-form"
import { prisma } from "@/lib/prisma"
import { saveTeacherAction, removeTeacherPhotoAction } from "../actions"

export const metadata = { title: "শিক্ষক সম্পাদনা" }
export const instant = false

export default async function EditTeacherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const teacher = await prisma.teacher.findUnique({ where: { id }, include: { subjects: { include: { subject: true } } } })
  if (!teacher) notFound()
  const [designations, subjects] = await Promise.all([
    prisma.teacher.findMany({ distinct: ["designation"], select: { designation: true }, orderBy: { designation: "asc" } }),
    prisma.subject.findMany({ orderBy: { nameBn: "asc" } }),
  ])
  return <div className="flex flex-col gap-5"><AdminPageHeader title="শিক্ষক সম্পাদনা" description={teacher.nameBn} breadcrumb={[{ label: "শিক্ষক ও কর্মকর্তা", href: "/admin/teachers" }, { label: "সম্পাদনা" }]} />{teacher.photoKey ? <form action={removeTeacherPhotoAction}><input type="hidden" name="id" value={teacher.id} /><button className="w-fit text-sm text-admin-error underline">আপলোড করা ছবি সরান</button></form> : null}<TeacherForm action={saveTeacherAction} teacher={{ ...teacher, subjects: teacher.subjects.map(({ subject }) => subject.nameBn) }} suggestions={{ designations: designations.map((item) => item.designation), subjects: subjects.map((item) => item.nameBn) }} /></div>
}
