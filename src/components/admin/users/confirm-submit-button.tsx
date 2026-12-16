"use client"

import { useRef, useState } from "react"
import { AlertTriangle, ShieldCheck } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

export function ConfirmSubmitButton({
  children,
  title,
  description,
  confirmLabel,
  tone = "danger",
  className,
  disabled,
}: {
  children: React.ReactNode
  title: string
  description: string
  confirmLabel: string
  tone?: "danger" | "primary"
  className?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={className}
      >
        {children}
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia>
              {tone === "danger" ? (
                <AlertTriangle className="text-admin-error" aria-hidden />
              ) : (
                <ShieldCheck className="text-admin-primary" aria-hidden />
              )}
            </AlertDialogMedia>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel variant="outline">বাতিল</AlertDialogCancel>
            <AlertDialogAction
              variant={tone === "danger" ? "destructive" : "default"}
              onClick={() => {
                setOpen(false)
                buttonRef.current?.form?.requestSubmit()
              }}
            >
              {confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
