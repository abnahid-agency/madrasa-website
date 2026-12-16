"use client"

import Link from "next/link"
import { useActionState } from "react"
import { useFormStatus } from "react-dom"
import { ArrowLeft, Save } from "lucide-react"
import { SlideImageField } from "./slide-image-field"
import { deleteHomepageSliderAction, saveHomepageSliderAction, type HomepageSliderActionState } from "@/app/admin/homepage/actions"
import { ConfirmSubmitButton } from "@/components/admin/users/confirm-submit-button"

type SlideDefaults = {
  id?: string
  imageUrl?: string
  titleBn?: string
  titleEn?: string
  descriptionBn?: string
  descriptionEn?: string
  position?: string
  ctaLabelBn?: string | null
  ctaLabelEn?: string | null
  ctaUrl?: string | null
  displayOrder?: number
  isActive?: boolean
}

function SubmitButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus()
  return <button type="submit" disabled={pending} className="inline-flex items-center justify-center gap-2 rounded-lg bg-admin-primary px-5 py-2.5 text-sm font-semibold text-admin-on-primary transition hover:bg-admin-primary/90 disabled:cursor-not-allowed disabled:opacity-60"><Save className="size-4" aria-hidden />{pending ? "Saving…" : editing ? "Save changes" : "Create slide"}</button>
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest p-5"><h2 className="mb-4 text-base font-semibold text-admin-on-surface">{title}</h2>{children}</section>
}

const inputClass = "w-full rounded-lg border border-admin-outline-variant bg-admin-surface-container-low px-3 py-2.5 text-sm outline-none transition focus:border-admin-primary focus:ring-2 focus:ring-admin-primary/20"
const labelClass = "mb-1.5 block text-xs font-semibold text-admin-on-surface-variant"

export function SlideForm({ defaults = {} }: { defaults?: SlideDefaults }) {
  const editing = Boolean(defaults.id)
  const [state, formAction, pending] = useActionState<HomepageSliderActionState, FormData>(saveHomepageSliderAction, { error: null })
  return <div className="grid gap-5"><form action={formAction} className="grid gap-5">
    {defaults.id ? <input type="hidden" name="id" value={defaults.id} /> : null}
    <div className="flex flex-wrap items-center justify-between gap-3"><Link href="/admin/homepage" className="inline-flex items-center gap-2 text-sm font-medium text-admin-outline transition hover:text-admin-primary"><ArrowLeft className="size-4" aria-hidden />Back to Homepage Manager</Link><span className="text-xs text-admin-outline">{pending ? "Uploading and saving…" : "All changes are saved to the homepage database."}</span></div>
    {state.error ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</div> : null}
    <Section title="Content"><div className="grid gap-4 sm:grid-cols-2"><label><span className={labelClass}>Title (Bengali) *</span><input name="titleBn" required maxLength={300} defaultValue={defaults.titleBn} className={inputClass} /></label><label><span className={labelClass}>Title (English) *</span><input name="titleEn" required maxLength={300} defaultValue={defaults.titleEn} className={inputClass} /></label><label><span className={labelClass}>Description (Bengali)</span><textarea name="descriptionBn" rows={4} maxLength={500} defaultValue={defaults.descriptionBn} className={inputClass} /><span className="mt-1 block text-xs text-admin-outline">Optional supporting text shown with the title.</span></label><label><span className={labelClass}>Description (English)</span><textarea name="descriptionEn" rows={4} maxLength={500} defaultValue={defaults.descriptionEn} className={inputClass} /></label></div></Section>
    <Section title="Image"><SlideImageField currentUrl={defaults.imageUrl} /><input type="hidden" name="imageUrl" value={defaults.imageUrl ?? ""} /><label className="mt-4 block"><span className={labelClass}>Image URL alternative</span><input name="imageUrlAlternative" placeholder="https://example.com/image.jpg or /images/local.jpg" className={inputClass} onChange={(event) => { const hidden = event.currentTarget.form?.elements.namedItem("imageUrl") as HTMLInputElement | null; if (hidden && !defaults.imageUrl) hidden.value = event.currentTarget.value }} /><span className="mt-1 block text-xs text-admin-outline">Choose a file for Blob storage, or provide a local/HTTPS image URL.</span></label></Section>
    <div className="grid gap-5 lg:grid-cols-2"><Section title="Placement"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1"><label><span className={labelClass}>Focal position</span><select name="position" defaultValue={defaults.position ?? "center"} className={inputClass}><option value="center">Center</option><option value="top">Top</option><option value="left">Left</option><option value="right">Right</option></select></label><label><span className={labelClass}>Display order</span><input name="displayOrder" type="number" min="0" step="1" defaultValue={defaults.displayOrder ?? 0} className={inputClass} /><span className="mt-1 block text-xs text-admin-outline">Lower numbers appear first.</span></label></div></Section><Section title="Call to action"><div className="grid gap-4"><label><span className={labelClass}>Button label (Bengali)</span><input name="ctaLabelBn" maxLength={100} defaultValue={defaults.ctaLabelBn ?? ""} className={inputClass} /></label><label><span className={labelClass}>Button label (English)</span><input name="ctaLabelEn" maxLength={100} defaultValue={defaults.ctaLabelEn ?? ""} className={inputClass} /></label><label><span className={labelClass}>Button URL</span><input name="ctaUrl" defaultValue={defaults.ctaUrl ?? ""} placeholder="/admissions or https://…" className={inputClass} /></label></div></Section></div>
    <Section title="Publishing"><label className="flex items-start gap-3"><input type="checkbox" name="isActive" defaultChecked={defaults.isActive ?? true} className="mt-0.5 size-4 accent-admin-primary" /><span><span className="block text-sm font-semibold">Publish on homepage</span><span className="mt-0.5 block text-xs text-admin-outline">Inactive slides remain saved and can be published later.</span></span></label></Section>
    <div className="flex flex-wrap justify-end gap-3"><Link href="/admin/homepage" className="rounded-lg border border-admin-outline-variant px-5 py-2.5 text-sm font-semibold text-admin-on-surface transition hover:bg-admin-surface-container">Cancel</Link><SubmitButton editing={editing} /></div>
  </form>{defaults.id ? <form action={deleteHomepageSliderAction} className="flex justify-end border-t border-admin-outline-variant/60 pt-5"><input type="hidden" name="id" value={defaults.id} /><ConfirmSubmitButton title="Delete this slide?" description="This permanently removes the slide from the homepage." confirmLabel="Delete slide" tone="danger" className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700">Delete slide</ConfirmSubmitButton></form> : null}</div>
}
