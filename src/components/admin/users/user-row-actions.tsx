"use client"

import Link from "next/link"
import { ChevronDown, KeyRound, ShieldOff, UserCheck, UserX } from "lucide-react"
import { ConfirmSubmitButton } from "./confirm-submit-button"
import {
  changeUserRoleAction,
  revokeUserSessionsAction,
  suspendUserAction,
  unsuspendUserAction,
} from "@/app/admin/users/actions"

type UserRow = {
  id: string
  name: string
  email: string
  role: string
  isOwner: boolean
  banActive: boolean
  sessionCount: number
}

const buttonClass =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-admin-outline-variant px-3 py-1.5 text-xs font-semibold text-admin-on-surface hover:bg-admin-surface-container-low disabled:cursor-not-allowed disabled:opacity-50"

const dangerClass =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-admin-error/40 px-3 py-1.5 text-xs font-semibold text-admin-error hover:bg-admin-error-container disabled:cursor-not-allowed disabled:opacity-50"

export function UserRowActions({
  user,
  roleOptions,
  canManage,
  isSelf,
}: {
  user: UserRow
  roleOptions: Array<{ value: string; label: string }>
  canManage: boolean
  isSelf: boolean
}) {
  if (user.isOwner || isSelf || !canManage) {
    return (
      <div className="flex flex-col items-start gap-1">
        <Link href={`/admin/users/${user.id}`} className="text-xs font-semibold text-admin-primary underline">
          বিস্তারিত
        </Link>
        <span className="text-[11px] text-admin-outline">
          {user.isOwner ? "মূল মালিক — সুরক্ষিত" : isSelf ? "আপনার নিজের অ্যাকাউন্ট" : "সুরক্ষিত"}
        </span>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <Link href={`/admin/users/${user.id}`} className="text-xs font-semibold text-admin-primary underline">
        বিস্তারিত
      </Link>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-admin-on-surface-variant [&::-webkit-details-marker]:hidden">
          পরিচালনা
          <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-2 grid w-64 gap-3 rounded-lg border border-admin-outline-variant/60 bg-admin-surface-container-low p-3">
          <form action={changeUserRoleAction} className="grid gap-2">
            <input type="hidden" name="userId" value={user.id} />
            <label className="text-[11px] font-semibold text-admin-outline">ভূমিকা পরিবর্তন</label>
            <select
              name="role"
              defaultValue={user.role}
              className="w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-lowest px-2 py-1.5 text-xs"
            >
              {roleOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ConfirmSubmitButton
              title="ভূমিকা পরিবর্তন করবেন?"
              description={`${user.name}-এর ভূমিকা পরিবর্তন করলে তাঁর সব সক্রিয় সেশন বাতিল হবে এবং নতুন অনুমতি সাথে সাথে কার্যকর হবে।`}
              confirmLabel="ভূমিকা সংরক্ষণ"
              tone="primary"
              className={buttonClass}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden />
              সংরক্ষণ
            </ConfirmSubmitButton>
          </form>

          {user.banActive ? (
            <form action={unsuspendUserAction}>
              <input type="hidden" name="userId" value={user.id} />
              <ConfirmSubmitButton
                title="অ্যাকাউন্ট সক্রিয় করবেন?"
                description={`${user.name}-এর অ্যাকাউন্ট আবার সক্রিয় হবে এবং তিনি পুনরায় লগইন করতে পারবেন।`}
                confirmLabel="সক্রিয় করুন"
                tone="primary"
                className={buttonClass}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden />
                সক্রিয় করুন
              </ConfirmSubmitButton>
            </form>
          ) : (
            <form action={suspendUserAction} className="grid gap-2">
              <input type="hidden" name="userId" value={user.id} />
              <input
                name="reason"
                placeholder="স্থগিতের কারণ (ঐচ্ছিক)"
                maxLength={200}
                className="w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-lowest px-2 py-1.5 text-xs"
              />
              <ConfirmSubmitButton
                title="অ্যাকাউন্ট স্থগিত করবেন?"
                description={`${user.name}-এর অ্যাকাউন্ট স্থগিত হলে তাঁর সব সেশন বাতিল হবে এবং তিনি আর লগইন করতে পারবেন না।`}
                confirmLabel="স্থগিত করুন"
                className={dangerClass}
              >
                <UserX className="h-3.5 w-3.5" aria-hidden />
                স্থগিত করুন
              </ConfirmSubmitButton>
            </form>
          )}

          <form action={revokeUserSessionsAction}>
            <input type="hidden" name="userId" value={user.id} />
            <ConfirmSubmitButton
              title="সব সেশন বাতিল করবেন?"
              description={`${user.name}-এর ${user.sessionCount}টি সক্রিয় সেশন বাতিল হবে। তাঁর অনুমতি অপরিবর্তিত থাকবে।`}
              confirmLabel="সেশন বাতিল"
              className={dangerClass}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden />
              সেশন বাতিল
            </ConfirmSubmitButton>
          </form>

          <p className="flex items-start gap-1 text-[11px] leading-4 text-admin-outline">
            <ShieldOff className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
            ভূমিকা সরিয়ে দিলে অ্যাকাউন্ট মুছে যাবে না; শিক্ষক হলে শিক্ষক অ্যাক্সেস অক্ষুণ্ণ থাকবে।
          </p>
        </div>
      </details>
    </div>
  )
}
