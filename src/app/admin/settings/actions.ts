"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { requirePermission } from "@/lib/admin-auth"
import {
  saveSiteSettings,
  SettingsUnavailableError,
  SettingsValidationError,
} from "@/lib/settings"

export async function saveSettingsAction(formData: FormData): Promise<void> {
  const actor = await requirePermission("manage")

  try {
    await saveSiteSettings(
      {
        noticesPerPage: formData.get("noticesPerPage"),
        dashboardActivityLimit: formData.get("dashboardActivityLimit"),
      },
      actor.userId
    )
  } catch (error) {
    if (error instanceof SettingsValidationError) {
      redirect(`/admin/settings?error=${encodeURIComponent(error.message)}`)
    }
    if (error instanceof SettingsUnavailableError) {
      redirect(`/admin/settings?error=${encodeURIComponent(error.message)}`)
    }
    throw error
  }

  revalidatePath("/admin/settings")
  revalidatePath("/admin")
  revalidatePath("/notices")
  redirect("/admin/settings?updated=1")
}
