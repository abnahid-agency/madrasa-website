"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { requirePermission } from "@/lib/admin-auth"
import {
  changeAdminUserRole,
  createAdminUser,
  createAdminUserSchema,
  setAdminUserSuspended,
  revokeManagedUserSessions,
  canCreateAdminRole,
  UserManagementError,
  type CreateAdminUserInput,
} from "@/lib/users"

export type CreateUserState = {
  error: string | null
  fieldErrors: Record<string, string>
  values: Pick<CreateAdminUserInput, "name" | "email" | "username" | "role"> | null
}

function readCreateInput(formData: FormData): CreateAdminUserInput {
  return {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    username: String(formData.get("username") ?? ""),
    password: String(formData.get("password") ?? ""),
    role: String(formData.get("role") ?? ""),
  }
}

function valuesFor(input: CreateAdminUserInput): CreateUserState["values"] {
  return {
    name: input.name,
    email: input.email,
    username: input.username,
    role: input.role,
  }
}

function fieldErrorsFrom(error: UserManagementError): Record<string, string> {
  if (error.code === "EMAIL_TAKEN") return { email: error.message }
  if (error.code === "USERNAME_TAKEN") return { username: error.message }
  return {}
}

export async function createAdminUserAction(
  _previousState: CreateUserState,
  formData: FormData
): Promise<CreateUserState> {
  const actor = await requirePermission("manage")
  const input = readCreateInput(formData)

  if (!canCreateAdminRole(actor, input.role)) {
    return {
      error: "এই ভূমিকা দিয়ে প্রশাসনিক অ্যাকাউন্ট তৈরির অনুমতি নেই।",
      fieldErrors: { role: "অনুমোদিত ভূমিকা নির্বাচন করুন।" },
      values: valuesFor(input),
    }
  }

  const parsed = createAdminUserSchema.safeParse(input)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "")
      if (field && !fieldErrors[field]) fieldErrors[field] = issue.message
    }
    return {
      error: "ফর্মের তথ্য সঠিক নয়।",
      fieldErrors,
      values: valuesFor(input),
    }
  }

  try {
    await createAdminUser(parsed.data)
  } catch (error) {
    if (error instanceof UserManagementError) {
      return {
        error: error.message,
        fieldErrors: fieldErrorsFrom(error),
        values: valuesFor(input),
      }
    }
    throw error
  }

  revalidatePath("/admin/users")
  redirect("/admin/users?created=1")
}

function failRedirect(message: string): never {
  redirect(`/admin/users?error=${encodeURIComponent(message)}`)
}

export async function changeUserRoleAction(formData: FormData): Promise<void> {
  const actor = await requirePermission("manage")
  const targetId = String(formData.get("userId") ?? "").trim()
  const role = String(formData.get("role") ?? "").trim()
  if (!targetId || !role) failRedirect("ব্যবহারকারী ও ভূমিকা নির্বাচন করুন।")

  try {
    await changeAdminUserRole(actor, targetId, role)
  } catch (error) {
    if (error instanceof UserManagementError) failRedirect(error.message)
    throw error
  }

  revalidatePath("/admin/users")
  redirect("/admin/users?updated=role")
}

export async function suspendUserAction(formData: FormData): Promise<void> {
  const actor = await requirePermission("manage")
  const targetId = String(formData.get("userId") ?? "").trim()
  const reason = String(formData.get("reason") ?? "").trim()
  if (!targetId) failRedirect("ব্যবহারকারী নির্বাচন করুন।")

  try {
    await setAdminUserSuspended(actor, targetId, true, { reason })
  } catch (error) {
    if (error instanceof UserManagementError) failRedirect(error.message)
    throw error
  }

  revalidatePath("/admin/users")
  redirect("/admin/users?updated=suspended")
}

export async function unsuspendUserAction(formData: FormData): Promise<void> {
  const actor = await requirePermission("manage")
  const targetId = String(formData.get("userId") ?? "").trim()
  if (!targetId) failRedirect("ব্যবহারকারী নির্বাচন করুন।")

  try {
    await setAdminUserSuspended(actor, targetId, false)
  } catch (error) {
    if (error instanceof UserManagementError) failRedirect(error.message)
    throw error
  }

  revalidatePath("/admin/users")
  redirect("/admin/users?updated=active")
}

export async function revokeUserSessionsAction(formData: FormData): Promise<void> {
  const actor = await requirePermission("manage")
  const targetId = String(formData.get("userId") ?? "").trim()
  if (!targetId) failRedirect("ব্যবহারকারী নির্বাচন করুন।")

  try {
    await revokeManagedUserSessions(actor, targetId)
  } catch (error) {
    if (error instanceof UserManagementError) failRedirect(error.message)
    throw error
  }

  revalidatePath("/admin/users")
  redirect("/admin/users?updated=sessions")
}
