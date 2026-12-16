"use server"

import { Prisma } from "@prisma/client"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { getAdminSession } from "@/lib/admin-auth"
import { prisma } from "@/lib/prisma"

export type ProfileState = {
  error: string | null
  fieldErrors: Record<string, string>
  success: string | null
}

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।")
    .max(80, "নাম ৮০ অক্ষরের বেশি হতে পারবে না।"),
  username: z
    .string()
    .trim()
    .min(3, "ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।")
    .max(30, "ইউজারনেম ৩০ অক্ষরের বেশি হতে পারবে না।")
    .regex(/^[a-zA-Z0-9_]+$/, "ইউজারনেমে শুধু ইংরেজি অক্ষর, সংখ্যা ও আন্ডারস্কোর ব্যবহার করুন।"),
  mobile: z
    .string()
    .trim()
    .max(20, "মোবাইল নম্বর ২০ অক্ষরের বেশি হতে পারবে না।")
    .refine(
      (value) => value === "" || /^\+?[0-9][0-9\s-]{5,19}$/.test(value),
      "একটি বৈধ মোবাইল নম্বর দিন।"
    ),
})

export async function updateOwnProfileAction(
  _previousState: ProfileState,
  formData: FormData
): Promise<ProfileState> {
  const session = await getAdminSession()
  if (!session) return { error: "Unauthorized", fieldErrors: {}, success: null }

  if (formData.has("email")) {
    return { error: "নিরাপত্তার কারণে নিবন্ধিত ইমেইল পরিবর্তন করা যায় না।", fieldErrors: {}, success: null }
  }

  // Email is intentionally NOT part of this schema. Even a crafted request
  // containing an `email` field is ignored, and Better Auth email changes are
  // disabled in src/lib/auth.ts.
  const input = {
    name: String(formData.get("name") ?? ""),
    username: String(formData.get("username") ?? ""),
    mobile: String(formData.get("mobile") ?? ""),
  }
  const parsed = profileSchema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "")
      if (field && !fieldErrors[field]) fieldErrors[field] = issue.message
    }
    return { error: "ফর্মের তথ্য সঠিক নয়।", fieldErrors, success: null }
  }

  const [usernameOwner, mobileOwner] = await Promise.all([
    prisma.user.findFirst({
      where: {
        username: { equals: parsed.data.username, mode: "insensitive" },
        NOT: { id: session.userId },
      },
      select: { id: true },
    }),
    parsed.data.mobile
      ? prisma.user.findFirst({
          where: { mobile: parsed.data.mobile, NOT: { id: session.userId } },
          select: { id: true },
        })
      : Promise.resolve(null),
  ])

  const fieldErrors: Record<string, string> = {}
  if (usernameOwner) fieldErrors.username = "এই ইউজারনেম ইতিমধ্যে ব্যবহৃত হয়েছে।"
  if (mobileOwner) fieldErrors.mobile = "এই মোবাইল নম্বর ইতিমধ্যে ব্যবহৃত হয়েছে।"
  if (Object.keys(fieldErrors).length) {
    return { error: "ফর্মের তথ্য সঠিক নয়।", fieldErrors, success: null }
  }

  try {
    await prisma.user.update({
      where: { id: session.userId },
      data: {
        name: parsed.data.name,
        username: parsed.data.username,
        displayUsername: parsed.data.username,
        mobile: parsed.data.mobile || null,
      },
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = String(error.meta?.target ?? "").toLowerCase()
      return {
        error: "এই তথ্য ইতিমধ্যে ব্যবহৃত হয়েছে।",
        fieldErrors: target.includes("mobile")
          ? { mobile: "এই মোবাইল নম্বর ইতিমধ্যে ব্যবহৃত হয়েছে।" }
          : { username: "এই ইউজারনেম ইতিমধ্যে ব্যবহৃত হয়েছে।" },
        success: null,
      }
    }
    throw error
  }

  revalidatePath("/admin")
  revalidatePath("/admin/profile")
  return { error: null, fieldErrors: {}, success: "প্রোফাইল হালনাগাদ হয়েছে।" }
}
