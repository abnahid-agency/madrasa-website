"use client"

import { useActionState, useState } from "react"
import { Eye, EyeOff, Loader2, Plus, X } from "lucide-react"
import { adminInputClass } from "@/components/admin/admin-form"
import {
  createAdminUserAction,
  type CreateUserState,
} from "@/app/admin/users/actions"

const initialState: CreateUserState = {
  error: null,
  fieldErrors: {},
  values: null,
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-xs text-admin-error">{message}</p> : null
}

export function CreateUserForm({
  roles,
}: {
  roles: Array<{ value: string; label: string }>
}) {
  const [state, formAction, pending] = useActionState(createAdminUserAction, initialState)
  const [passwordVisible, setPasswordVisible] = useState(false)

  return (
    <details className="group rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest shadow-xs">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-admin-primary [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-2">
          <Plus className="h-4 w-4" aria-hidden />
          নতুন প্রশাসনিক ব্যবহারকারী
        </span>
        <span className="text-xs font-normal text-admin-outline group-open:hidden">
          ফর্ম খুলুন
        </span>
        <span className="hidden text-xs font-normal text-admin-outline group-open:inline">
          <X className="inline h-3.5 w-3.5" aria-hidden /> বন্ধ করুন
        </span>
      </summary>

      <form action={formAction} className="grid gap-4 border-t border-admin-outline-variant/40 p-4 sm:grid-cols-2">
        {state.error ? (
          <p role="alert" className="rounded-lg bg-admin-error-container p-3 text-sm text-admin-on-error-container sm:col-span-2">
            {state.error}
          </p>
        ) : null}

        <label className="text-sm font-medium text-admin-on-surface">
          পূর্ণ নাম
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={state.values?.name ?? ""}
            className={adminInputClass}
          />
          <FieldError message={state.fieldErrors.name} />
        </label>

        <label className="text-sm font-medium text-admin-on-surface">
          ইমেইল
          <input
            name="email"
            type="email"
            required
            autoComplete="off"
            defaultValue={state.values?.email ?? ""}
            className={adminInputClass}
          />
          <FieldError message={state.fieldErrors.email} />
        </label>

        <label className="text-sm font-medium text-admin-on-surface">
          ইউজারনেম
          <input
            name="username"
            required
            minLength={3}
            maxLength={30}
            autoComplete="off"
            defaultValue={state.values?.username ?? ""}
            className={adminInputClass}
          />
          <FieldError message={state.fieldErrors.username} />
        </label>

        <label className="text-sm font-medium text-admin-on-surface">
          প্রাথমিক পাসওয়ার্ড
          <span className="relative mt-1 block">
            <input
              name="password"
              type={passwordVisible ? "text" : "password"}
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              className={`${adminInputClass} mt-0 pr-10`}
            />
            <button
              type="button"
              onClick={() => setPasswordVisible((value) => !value)}
              aria-label={passwordVisible ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান"}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-admin-outline hover:text-admin-on-surface"
            >
              {passwordVisible ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
            </button>
          </span>
          <FieldError message={state.fieldErrors.password} />
        </label>

        <label className="text-sm font-medium text-admin-on-surface">
          ভূমিকা
          <select
            name="role"
            required
            defaultValue={state.values?.role ?? roles[0]?.value ?? ""}
            className={adminInputClass}
          >
            {roles.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors.role} />
        </label>

        <div className="flex items-end justify-end gap-2 sm:col-span-2">
          <p className="mr-auto max-w-md text-xs text-admin-outline">
            তৈরি করার পর ব্যবহারকারীকে প্রথম লগইনে নিজের পাসওয়ার্ড পরিবর্তন করতে হবে। ইমেইল ও
            ভূমিকা শুধু অনুমোদিত প্রশাসক পরিবর্তন করতে পারবেন।
          </p>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
            অ্যাকাউন্ট তৈরি করুন
          </button>
        </div>
      </form>
    </details>
  )
}
