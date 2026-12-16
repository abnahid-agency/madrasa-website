"use client"

import { useActionState } from "react"
import { KeyRound, Loader2, ShieldCheck } from "lucide-react"
import { adminInputClass } from "@/components/admin/admin-form"
import { changeOwnPasswordAction, type PasswordState } from "@/app/admin/account/actions"

const initialState: PasswordState = { error: null, success: null }

export function PasswordForm({ mustChange }: { mustChange: boolean }) {
  const [state, formAction, pending] = useActionState(changeOwnPasswordAction, initialState)

  return (
    <form
      action={formAction}
      className="grid gap-4 rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5 sm:grid-cols-2"
    >
      <div className="sm:col-span-2">
        <h2 className="flex items-center gap-2 font-semibold text-admin-on-surface">
          <KeyRound className="h-4 w-4 text-admin-primary" aria-hidden />
          পাসওয়ার্ড পরিবর্তন
        </h2>
        <p className="mt-1 text-xs text-admin-outline">
          {mustChange
            ? "প্রথম লগইনের জন্য পাসওয়ার্ড পরিবর্তন বাধ্যতামূলক। নতুন পাসওয়ার্ড সংরক্ষণের পর অন্য সব সেশন বাতিল হবে।"
            : "বর্তমান পাসওয়ার্ড যাচাই করে নতুন পাসওয়ার্ড নির্ধারণ করুন। সংরক্ষণের পর অন্য সব সেশন বাতিল হবে।"}
        </p>
      </div>

      {state.error ? (
        <p role="alert" className="rounded-lg bg-admin-error-container p-3 text-sm text-admin-on-error-container sm:col-span-2">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p role="status" className="rounded-lg bg-admin-success-container p-3 text-sm text-admin-on-success-container sm:col-span-2">
          {state.success}
        </p>
      ) : null}

      <label className="text-sm font-medium text-admin-on-surface sm:col-span-2">
        বর্তমান পাসওয়ার্ড
        <input
          name="currentPassword"
          type="password"
          required
          autoComplete="current-password"
          className={adminInputClass}
        />
      </label>

      <label className="text-sm font-medium text-admin-on-surface">
        নতুন পাসওয়ার্ড
        <input
          name="newPassword"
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

      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
        <p className="flex items-center gap-1.5 text-xs text-admin-outline">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          পাসওয়ার্ড কখনোই ডেটাবেসে প্লেইন টেক্সটে সংরক্ষিত হয় না।
        </p>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <KeyRound className="h-4 w-4" aria-hidden />}
          পাসওয়ার্ড সংরক্ষণ করুন
        </button>
      </div>
    </form>
  )
}
