"use client"

import { useActionState } from "react"
import { Loader2, Save } from "lucide-react"
import { adminInputClass } from "@/components/admin/admin-form"
import { updateOwnProfileAction, type ProfileState } from "@/app/admin/profile/actions"

const initialState: ProfileState = { error: null, fieldErrors: {}, success: null }

export function ProfileForm({
  defaults,
}: {
  defaults: { name: string; username: string; mobile: string; email: string }
}) {
  const [state, formAction, pending] = useActionState(updateOwnProfileAction, initialState)

  return (
    <form action={formAction} className="grid gap-4 rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5 sm:grid-cols-2">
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

      <label className="text-sm font-medium text-admin-on-surface">
        পূর্ণ নাম
        <input name="name" required minLength={2} maxLength={80} defaultValue={defaults.name} className={adminInputClass} />
        {state.fieldErrors.name ? <span className="mt-1 block text-xs text-admin-error">{state.fieldErrors.name}</span> : null}
      </label>

      <label className="text-sm font-medium text-admin-on-surface">
        ইউজারনেম
        <input name="username" required minLength={3} maxLength={30} defaultValue={defaults.username} className={adminInputClass} />
        {state.fieldErrors.username ? <span className="mt-1 block text-xs text-admin-error">{state.fieldErrors.username}</span> : null}
      </label>

      <label className="text-sm font-medium text-admin-on-surface">
        মোবাইল নম্বর
        <input name="mobile" maxLength={20} defaultValue={defaults.mobile} className={adminInputClass} placeholder="+8801XXXXXXXXX" />
        {state.fieldErrors.mobile ? <span className="mt-1 block text-xs text-admin-error">{state.fieldErrors.mobile}</span> : null}
      </label>

      <label className="text-sm font-medium text-admin-on-surface">
        নিবন্ধিত ইমেইল
        <input value={defaults.email} readOnly aria-readonly className={`${adminInputClass} cursor-not-allowed bg-admin-surface-container`} />
        <span className="mt-1 block text-xs text-admin-outline">
          নিরাপত্তার কারণে নিবন্ধিত ইমেইল এই পেজ থেকে পরিবর্তন করা যায় না।
        </span>
      </label>

      <div className="flex justify-end sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center gap-2 rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
          পরিবর্তন সংরক্ষণ করুন
        </button>
      </div>
    </form>
  )
}
