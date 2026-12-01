import { randomUUID } from "node:crypto"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { TeacherForm } from "@/components/admin/teachers/teacher-form"
import { prisma } from "@/lib/prisma"
import { saveTeacherAction } from "../actions"

export const metadata = { title: "শিক্ষক যোগ করুন" }
export const instant = false

export default async function NewTeacherPage() {
  const [designations, subjects] = await Promise.all([
    prisma.teacher.findMany({ distinct: ["designation"], select: { designation: true }, orderBy: { designation: "asc" } }),
    prisma.subject.findMany({ orderBy: { nameBn: "asc" } }),
  ])
  return <div className="flex flex-col gap-5"><AdminPageHeader title="শিক্ষক যোগ করুন" description="নতুন শিক্ষক বা কর্মকর্তার প্রোফাইল তৈরি করুন।" breadcrumb={[{ label: "শিক্ষক ও কর্মকর্তা", href: "/admin/teachers" }, { label: "নতুন" }]} /><TeacherForm action={saveTeacherAction} submissionId={randomUUID()} suggestions={{ designations: designations.map((item) => item.designation), subjects: subjects.map((item) => item.nameBn) }} /></div>
}
