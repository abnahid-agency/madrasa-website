"use client"

import { useActionState, useEffect } from "react"
import { Loader2, ShieldCheck } from "lucide-react"
import { adminInputClass } from "@/components/admin/admin-form"
import { resetOwnPasswordWithOtpAction, type PasswordState } from "@/app/admin/account/actions"
import { useAdminToast } from "@/components/admin/admin-toast"

const initialState: PasswordState = { error: null, success: null }

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(resetOwnPasswordWithOtpAction, initialState)
  const { toast } = useAdminToast()
  useEffect(() => {
    if (state.success) toast("success", state.success, { id: "password-reset-success" })
    if (state.error) toast("error", state.error, { id: "password-reset-error" })
  }, [state, toast])

  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium text-admin-on-surface sm:col-span-2">
        ইমেইলে পাওয়া ৬ সংখ্যার কোড
        <input
          name="otp"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          autoComplete="one-time-code"
          className={adminInputClass}
        />
      </label>

      <label className="text-sm font-medium text-admin-on-surface">
        নতুন পাসওয়ার্ড
        <input
          name="password"
          type="password"
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          className={adminInputClass}
        />
      </label>

      <label className="text-sm font-medium text-admin-on-surface">
        নতুন পাসওয়ার্ড আবার
        <input
          name="confirmPassword"
          type="password"
          required
          minLength={12}
          maxLength={128}
          autoComplete="new-password"
          className={adminInputClass}
        />
      </label>

      <div className="flex items-center justify-end gap-2 sm:col-span-2">
        <p className="mr-auto flex items-center gap-1.5 text-xs text-admin-outline">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          রিসেটের পর সব সেশন বাতিল হবে।
        </p>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          পাসওয়ার্ড রিসেট করুন
        </button>
      </div>
    </form>
  )
}
