"use client"

import { useState, useTransition } from "react"
import { LoaderCircle, Trash2 } from "lucide-react"
import { deletePostAction } from "@/app/admin/posts/actions"

export function DeletePostButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState("")

  function remove() {
    if (!window.confirm("এই পোস্টটি মুছে ফেলবেন? এটি আর প্রকাশ্যে দেখা যাবে না।")) return
    setError("")
    startTransition(async () => {
      try {
        await deletePostAction(id)
      } catch {
        setError("পোস্টটি মুছে ফেলা যায়নি। আবার চেষ্টা করুন।")
      }
    })
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button type="button" onClick={remove} disabled={pending} className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">
        {pending ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="size-3.5" aria-hidden="true" />}
        মুছুন
      </button>
      {error ? <span role="alert" className="mt-1 text-xs text-red-700">{error}</span> : null}
    </span>
  )
}
