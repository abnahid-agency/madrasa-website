"use client"

import { Trash2 } from "lucide-react"
import { useFormStatus } from "react-dom"

function DeleteSubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-admin-error transition-colors hover:bg-admin-surface-container-low disabled:opacity-60"
    >
      {pending ? (
        <span
          aria-hidden
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        <Trash2 aria-hidden className="size-4" />
      )}
      {pending ? "মুছছি…" : "মুছুন"}
    </button>
  )
}

export function DeleteBoardMemberButton({
  action,
  memberId,
  name,
}: {
  action: (id: string) => Promise<void>
  memberId: string
  name: string
}) {
  return (
    <form
      action={action.bind(null, memberId)}
      onSubmit={(event) => {
        if (!window.confirm(`“${name}” সদস্যকে স্থায়ীভাবে মুছে ফেলবেন?`)) event.preventDefault()
      }}
    >
      <DeleteSubmitButton />
    </form>
  )
}
