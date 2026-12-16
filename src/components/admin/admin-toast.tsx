"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react"

type ToastKind = "success" | "error" | "warning" | "loading"
type Toast = { id: string; kind: ToastKind; message: string; duration?: number }
type ToastContextValue = {
  toast: (kind: ToastKind, message: string, options?: { id?: string; duration?: number }) => string
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function AdminToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const dismiss = useCallback((id: string) => setItems((current) => current.filter((item) => item.id !== id)), [])
  const toast = useCallback<ToastContextValue["toast"]>((kind, message, options = {}) => {
    const id = options.id ?? `${kind}:${message}`
    setItems((current) => {
      const next = current.filter((item) => item.id !== id)
      return [...next, { id, kind, message, duration: options.duration }].slice(-4)
    })
    return id
  }, [])

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss])
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 top-20 z-[100] flex flex-col items-end gap-2 sm:left-auto sm:w-[min(26rem,calc(100vw-2rem))]" aria-live="polite" aria-atomic="true">
        {items.map((item) => <AdminToastItem key={item.id} item={item} onDismiss={() => dismiss(item.id)} />)}
      </div>
    </ToastContext.Provider>
  )
}

function AdminToastItem({ item, onDismiss }: { item: Toast; onDismiss: () => void }) {
  useEffect(() => {
    if (item.kind === "loading") return
    const timer = window.setTimeout(onDismiss, item.duration ?? (item.kind === "error" ? 7000 : 4500))
    return () => window.clearTimeout(timer)
  }, [item, onDismiss])

  const Icon = item.kind === "success" ? CheckCircle2 : item.kind === "error" ? CircleAlert : item.kind === "warning" ? CircleAlert : Info
  const tone = item.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : item.kind === "error" ? "border-red-200 bg-red-50 text-red-900" : item.kind === "warning" ? "border-amber-200 bg-amber-50 text-amber-950" : "border-admin-outline-variant bg-admin-surface-container-lowest text-admin-on-surface"
  return (
    <div role={item.kind === "error" ? "alert" : "status"} className={`pointer-events-auto flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${tone}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{item.message}</span>
      <button type="button" onClick={onDismiss} className="rounded p-0.5 opacity-70 hover:opacity-100" aria-label="Dismiss notification"><X className="size-4" aria-hidden /></button>
    </div>
  )
}

export function useAdminToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error("useAdminToast must be used inside AdminToastProvider")
  return context
}

export function AdminQueryToast({ success, error }: { success?: string; error?: string }) {
  const { toast } = useAdminToast()
  useEffect(() => {
    if (success) toast("success", success, { id: `success:${success}` })
    if (error) toast("error", error, { id: `error:${error}` })
  }, [success, error, toast])
  return null
}
