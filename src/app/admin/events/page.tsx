import { events as seedEvents } from "@/data/events/events"
import { getContent } from "@/lib/content-store"
import { saveEvent } from "./actions"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { AdminCheckbox, AdminField, AdminSubmit, AdminTextarea } from "@/components/admin/admin-form"

export const instant = false

/** Event editor — auth is handled by the (dashboard) layout. */
export default async function AdminEventsPage() {
  const state = await getContent()
  const event = state.events[0] || seedEvents[0]

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="ইভেন্ট ব্যবস্থাপনা"
        description="স্থানীয় সার্ভার-অ্যাকশন এডিটর। প্রতিযোগিতা ও ফটো সম্পর্ক একই কনটেন্ট রেকর্ডে থাকে।"
        breadcrumb={[{ label: "ড্যাশবোর্ড", href: "/admin" }, { label: "ইভেন্ট ব্যবস্থাপনা" }]}
      />

      <form
        action={saveEvent}
        className="grid gap-3.5 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs sm:grid-cols-2"
      >
        <input type="hidden" name="originalSlug" value={event.slug} />
        <AdminField label="শিরোনাম (বাংলা)" name="titleBn" defaultValue={event.title.bn} required />
        <AdminField label="শিরোনাম (English)" name="titleEn" defaultValue={event.title.en} required />
        <AdminField label="স্লাগ" name="slug" defaultValue={event.slug} required />
        <AdminField label="তারিখ (বাংলা)" name="dateBn" defaultValue={event.date.bn} />
        <AdminField label="তারিখ (English)" name="dateEn" defaultValue={event.date.en} />
        <AdminField label="স্থান (বাংলা)" name="locationBn" defaultValue={event.location?.bn} />
        <AdminField label="স্থান (English)" name="locationEn" defaultValue={event.location?.en} />
        <AdminTextarea label="সংক্ষিপ্ত বিবরণ (বাংলা)" name="shortBn" defaultValue={event.shortDescription.bn} rows={2} className="sm:col-span-2" />
        <AdminTextarea label="পূর্ণ বিবরণ (বাংলা)" name="descriptionBn" defaultValue={event.description.bn} rows={5} className="sm:col-span-2" />
        <AdminCheckbox label="প্রকাশিত" name="published" defaultChecked={event.published} />
        <AdminSubmit label="ইভেন্ট সংরক্ষণ করুন" className="sm:col-span-2" />
      </form>
    </div>
  )
}
