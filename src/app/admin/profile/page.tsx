import { ShieldCheck } from "lucide-react"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { ProfileForm } from "@/components/admin/profile/profile-form"
import { getAdminSession } from "@/lib/admin-auth"
import { prisma } from "@/lib/prisma"

export const metadata = { title: "আমার প্রোফাইল" }
export const instant = false

export default async function AdminProfilePage() {
  const session = await getAdminSession()
  if (!session) return null

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { name: true, username: true, mobile: true, email: true, role: true },
  })
  if (!user) return null

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="আমার প্রোফাইল"
        description="নিজের নাম, ইউজারনেম ও মোবাইল নম্বর হালনাগাদ করুন। ইমেইল ও ভূমিকা পরিবর্তনযোগ্য নয়।"
        breadcrumb={[{ label: "আমার প্রোফাইল" }]}
      />
      <div className="flex items-start gap-3 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-low p-4 text-sm text-admin-on-surface-variant">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-admin-primary" aria-hidden />
        <p>
          আপনার ভূমিকা: <strong>{session.roleLabel}</strong>. ভূমিকা পরিবর্তন কেবল মূল মালিক অথবা
          অনুমোদিত সুপার অ্যাডমিনের মাধ্যমে করা যায়। নিবন্ধিত ইমেইল কোনো অবস্থাতেই এই পেজ বা
          ক্লায়েন্ট অনুরোধ থেকে পরিবর্তন করা যাবে না।
        </p>
      </div>
      <ProfileForm
        defaults={{
          name: user.name,
          username: user.username ?? "",
          mobile: user.mobile ?? "",
          email: user.email,
        }}
      />
    </div>
  )
}
