import Image from "next/image"
import Link from "next/link"
import { Plus, ExternalLink, Pencil } from "lucide-react"
import { connection } from "next/server"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { AdminQueryToast } from "@/components/admin/admin-toast"
import { requirePermission } from "@/lib/admin-auth"
import { listHomepageSlides } from "@/lib/homepage"
import { toggleHomepageSliderAction } from "./actions"

export const metadata = { title: "Homepage Manager" }
export const instant = false

export default async function HomepageManagerPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission("content")
  await connection()
  const slides = await listHomepageSlides()
  const params = await searchParams
  const value = (key: string) => { const item = params[key]; return Array.isArray(item) ? item[0] : item }
  const success = value("created") ? "Slide created successfully." : value("updated") ? "Slide updated successfully." : value("deleted") ? "Slide deleted successfully." : undefined
  return <div className="flex flex-col gap-6">
    <AdminQueryToast success={success} error={value("error")} />
    <AdminPageHeader title="Homepage Manager" description="Manage the homepage slider, ordering, and publication status." breadcrumb={[{ label: "Content" }, { label: "Homepage Manager" }]} actions={<Link href="/admin/homepage/slides/new" className="inline-flex items-center gap-2 rounded-lg bg-admin-primary px-4 py-2.5 text-sm font-semibold text-admin-on-primary transition hover:bg-admin-primary/90"><Plus className="size-4" aria-hidden />Create New Slide</Link>} />
    {slides.length === 0 ? <div className="rounded-xl border border-dashed border-admin-outline-variant/70 bg-admin-surface-container-lowest px-6 py-14 text-center"><p className="text-base font-semibold">No homepage slides yet</p><p className="mt-1 text-sm text-admin-outline">Create your first slide to start building the homepage hero.</p><Link href="/admin/homepage/slides/new" className="mt-5 inline-flex rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary">Create slide</Link></div> : <section aria-label="Homepage slides" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{slides.map((slide) => <article key={slide.id} className="overflow-hidden rounded-xl border border-admin-outline-variant/60 bg-admin-surface-container-lowest shadow-sm"><div className="relative aspect-[16/8] bg-admin-surface-container"><Image src={slide.imageUrl} alt={slide.titleBn} fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-cover" unoptimized={slide.provider === "vercel-blob"} /><span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold ${slide.isActive ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200 text-neutral-700"}`}>{slide.isActive ? "Active" : "Inactive"}</span><span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">Order {slide.displayOrder}</span></div><div className="flex flex-col gap-4 p-4"><div className="min-w-0"><h2 className="truncate text-base font-bold text-admin-on-surface">{slide.titleBn}</h2><p className="mt-0.5 truncate text-sm text-admin-on-surface-variant">{slide.titleEn}</p>{slide.descriptionEn ? <p className="mt-2 line-clamp-2 text-xs leading-5 text-admin-outline">{slide.descriptionEn}</p> : null}</div><dl className="grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg bg-admin-surface-container px-3 py-2"><dt className="text-admin-outline">Provider</dt><dd className="mt-0.5 font-medium text-admin-on-surface">{slide.provider}</dd></div><div className="rounded-lg bg-admin-surface-container px-3 py-2"><dt className="text-admin-outline">Position</dt><dd className="mt-0.5 font-medium capitalize text-admin-on-surface">{slide.position}</dd></div></dl><div className="flex flex-wrap items-center gap-2 border-t border-admin-outline-variant/50 pt-3"><Link href={`/admin/homepage/slides/${slide.id}/edit`} className="inline-flex items-center gap-1.5 rounded-md bg-admin-primary px-3 py-2 text-xs font-semibold text-admin-on-primary"><Pencil className="size-3.5" aria-hidden />Edit</Link><Link href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-admin-outline-variant px-3 py-2 text-xs font-semibold text-admin-on-surface"><ExternalLink className="size-3.5" aria-hidden />View homepage</Link><form action={toggleHomepageSliderAction} className="ml-auto"><input type="hidden" name="id" value={slide.id} /><button className="rounded-md px-2 py-2 text-xs font-medium text-admin-outline hover:bg-admin-surface-container hover:text-admin-primary">{slide.isActive ? "Deactivate" : "Activate"}</button></form></div></div></article>)}</section>}
  </div>
}
