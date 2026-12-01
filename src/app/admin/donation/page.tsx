import { getContent } from "@/lib/content-store"
import { saveDonation } from "./actions"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { AdminCheckbox, AdminField, AdminSubmit, AdminTextarea } from "@/components/admin/admin-form"

export const instant = false

/** Donation editor — auth is handled by the (dashboard) layout. */
export default async function AdminDonationPage() {
  const { donation } = await getContent()
  const field = (name: string, value?: string, label?: string) => (
    <AdminField label={label || name} name={name} defaultValue={value} />
  )

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="অনুদান ব্যবস্থাপনা"
        description="অনুদান পেজের ব্যাংক, মোবাইল ও নির্দেশনা তথ্য হালনিগাদ করুন।"
        breadcrumb={[{ label: "ড্যাশবোর্ড", href: "/admin" }, { label: "অনুদান ব্যবস্থাপনা" }]}
      />

      <form
        action={saveDonation}
        className="grid gap-3.5 rounded-xl border border-admin-outline-variant bg-admin-surface-container-lowest p-space-md shadow-xs sm:grid-cols-2"
      >
        {field("titleBn", donation.title.bn, "শিরোনাম (বাংলা)")}
        {field("titleEn", donation.title.en, "শিরোনাম (English)")}
        <AdminTextarea label="বিবরণ (বাংলা)" name="descriptionBn" defaultValue={donation.description.bn} rows={3} className="sm:col-span-2" />
        <AdminTextarea label="বিবরণ (English)" name="descriptionEn" defaultValue={donation.description.en} rows={3} className="sm:col-span-2" />
        {field("purposeBn", donation.purpose.bn, "উদ্দেশ্য (বাংলা)")}
        {field("purposeEn", donation.purpose.en, "উদ্দেশ্য (English)")}
        {field("bankName", donation.bankName, "ব্যাংকের নাম")}
        {field("branch", donation.branch, "শাখা")}
        {field("accountName", donation.accountName, "হিসাবের নাম")}
        {field("accountNumber", donation.accountNumber, "হিসাব নম্বর")}
        {field("routingNumber", donation.routingNumber, "রাউটিং নম্বর")}
        {field("mobileProvider", donation.mobileProvider, "মোবাইল প্রদানকারী")}
        {field("mobileNumber", donation.mobileNumber, "মোবাইল নম্বর")}
        <AdminTextarea label="নির্দেশনা (বাংলা)" name="instructionsBn" defaultValue={donation.instructions.bn} rows={4} className="sm:col-span-2" />
        <AdminTextarea label="নির্দেশনা (English)" name="instructionsEn" defaultValue={donation.instructions.en} rows={4} className="sm:col-span-2" />
        {field("contactBn", donation.contact.bn, "যোগাযোগ (বাংলা)")}
        {field("contactEn", donation.contact.en, "যোগাযোগ (English)")}
        <AdminCheckbox label="প্রকাশিত" name="published" defaultChecked={donation.published} />
        <AdminSubmit label="অনুদান তথ্য সংরক্ষণ করুন" className="sm:col-span-2" />
      </form>
    </div>
  )
}
