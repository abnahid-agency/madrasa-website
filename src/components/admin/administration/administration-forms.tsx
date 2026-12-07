"use client"

import Image from "next/image"
import Link from "next/link"
import { useActionState, useState } from "react"
import type { AdministrativeProfile, GoverningBoardMember } from "@prisma/client"
import { CircleAlert, ImagePlus, Info, Loader2, Save, UserRound, X } from "lucide-react"
import { AdminCheckbox, AdminField, AdminTextarea } from "@/components/admin/admin-form"
import { IMAGEKIT_CATEGORY_CONFIG } from "@/lib/imagekit/categories"
import { uploadImageKitAsset } from "@/lib/imagekit/upload-client"

type Action = (
  previousState: { error: string | null },
  formData: FormData
) => Promise<{ error: string | null }>

const BN_DIGITS = "০১২৩৪৫৬৭৮৯"

function toBnDigits(value: string | number) {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)])
}

function PhotoField({
  photoUrl,
  photoAssetId,
  onBusyChange,
}: {
  photoUrl: string | null
  photoAssetId: string | null
  onBusyChange: (busy: boolean) => void
}) {
  const [url, setUrl] = useState(photoUrl ?? "")
  const [assetId, setAssetId] = useState("")
  const [removePhoto, setRemovePhoto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [broken, setBroken] = useState(false)
  const config = IMAGEKIT_CATEGORY_CONFIG["administration.profiles"]
  const maxMb = Math.round(config.maxBytes / (1024 * 1024))
  const hasPhoto = Boolean(url) && !removePhoto && !broken

  async function uploadPhoto(file: File) {
    if (busy) return
    if (!config.mimeTypes.includes(file.type)) {
      setError("শুধু JPG, PNG অথবা WebP ছবি আপলোড করুন।")
      return
    }
    if (file.size > config.maxBytes) {
      setError(`ছবিটি ${toBnDigits(maxMb)} MB সীমার চেয়ে বড়।`)
      return
    }

    setBusy(true)
    onBusyChange(true)
    setError(null)
    try {
      const asset = await uploadImageKitAsset(file, "administration.profiles", setProgress)
      setAssetId(asset.id)
      setUrl(asset.url)
      setRemovePhoto(false)
      setBroken(false)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "ছবি আপলোড করা যায়নি।")
    } finally {
      setBusy(false)
      onBusyChange(false)
      setProgress(0)
    }
  }

  return (
    <div className="sm:col-span-2">
      <span className="text-sm font-medium text-admin-on-surface">প্রোফাইল ছবি</span>
      <div
        className={`mt-1 flex flex-wrap items-center gap-4 rounded-lg border-2 border-dashed p-4 transition-colors ${
          dragging ? "border-admin-primary bg-admin-surface-container-low" : "border-admin-outline-variant"
        }`}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          const file = event.dataTransfer.files?.[0]
          if (file) void uploadPhoto(file)
        }}
      >
        {hasPhoto ? (
          <Image
            src={url}
            alt="নির্বাচিত প্রোফাইল ছবি"
            width={96}
            height={96}
            className="size-24 shrink-0 rounded-lg border border-admin-outline-variant/50 object-cover"
            unoptimized
            onError={() => setBroken(true)}
          />
        ) : (
          <span
            aria-hidden
            className="flex size-24 shrink-0 items-center justify-center rounded-lg border border-admin-outline-variant/50 bg-admin-surface-container-low text-admin-on-surface-variant"
          >
            <UserRound className="size-10" />
          </span>
        )}
        <div className="flex min-w-[12rem] flex-1 flex-col items-start gap-2">
          <label
            className={`inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-admin-outline-variant px-3 py-2 text-sm font-medium text-admin-on-surface transition-colors hover:bg-admin-surface-container-low has-[:focus-visible]:outline-none has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-admin-primary ${
              busy ? "pointer-events-none opacity-60" : ""
            }`}
          >
            <ImagePlus aria-hidden className="size-4" />
            {busy ? "আপলোড হচ্ছে…" : "ছবি নির্বাচন করুন"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              aria-label="প্রোফাইল ছবি নির্বাচন করুন"
              className="sr-only"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                if (file) void uploadPhoto(file)
                event.currentTarget.value = ""
              }}
            />
          </label>
          {busy ? (
            <div role="status" className="flex w-full flex-col gap-1 text-xs text-admin-on-surface-variant">
              <span>আপলোড হচ্ছে… {toBnDigits(progress)}%</span>
              <div aria-hidden className="h-1.5 w-full max-w-[14rem] overflow-hidden rounded-full bg-admin-surface-container-low">
                <div className="h-full rounded-full bg-admin-primary transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          ) : (
            <p className="text-xs text-admin-on-surface-variant">
              JPG, PNG বা WebP · সর্বোচ্চ {toBnDigits(maxMb)} MB
            </p>
          )}
          {hasPhoto ? (
            <button
              type="button"
              onClick={() => {
                setUrl("")
                setAssetId("")
                setRemovePhoto(true)
              }}
              className="rounded-md px-2 py-1 text-xs font-medium text-admin-error transition-colors hover:bg-admin-surface-container-low"
            >
              ছবি সরান
            </button>
          ) : null}
        </div>
      </div>
      <input type="hidden" name="photoAssetId" value={assetId || (removePhoto ? "" : photoAssetId ?? "")} readOnly />
      <input type="hidden" name="removePhoto" value={String(removePhoto)} readOnly />
      {error ? (
        <p role="alert" className="mt-1 flex items-center gap-1.5 text-xs text-admin-error">
          <CircleAlert aria-hidden className="size-3.5 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function AdministrativeProfileForm({
  action,
  profile,
  positionType,
  title,
}: {
  action: Action
  profile: AdministrativeProfile
  positionType: "PRINCIPAL" | "VICE_PRINCIPAL"
  title: string
}) {
  const [state, formAction, pending] = useActionState(action, { error: null })
  const [photoBusy, setPhotoBusy] = useState(false)
  return (
    <form action={formAction} className="grid gap-3 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <h3 className="text-lg font-semibold text-admin-primary">{title}</h3>
        <p className="mt-0.5 text-sm text-admin-on-surface-variant">
          সম্পাদনা হচ্ছে: {profile.nameBn || "নাম যোগ করা হয়নি"}
        </p>
      </div>
      <input type="hidden" name="positionType" value={positionType} />
      <AdminField label="নাম (বাংলা)" name="nameBn" defaultValue={profile.nameBn} required />
      <AdminField label="Name (English)" name="nameEn" defaultValue={profile.nameEn} />
      <AdminField label="পদবি (বাংলা)" name="designationBn" defaultValue={profile.designationBn} />
      <AdminField label="Designation (English)" name="designationEn" defaultValue={profile.designationEn} />
      <PhotoField photoUrl={profile.photoUrl} photoAssetId={profile.photoAssetId} onBusyChange={setPhotoBusy} />
      <AdminTextarea label="বাণী (বাংলা)" name="messageBn" defaultValue={profile.messageBn ?? ""} rows={5} className="sm:col-span-2" />
      <AdminTextarea label="Message (English)" name="messageEn" defaultValue={profile.messageEn ?? ""} rows={5} className="sm:col-span-2" />
      <AdminField label="স্বাক্ষর (বাংলা)" name="signatureBn" defaultValue={profile.signatureBn ?? ""} />
      <AdminField label="Signature (English)" name="signatureEn" defaultValue={profile.signatureEn ?? ""} />
      <AdminField label="প্রদর্শনের ক্রম" name="displayOrder" type="number" defaultValue={String(profile.displayOrder)} />
      <div className="flex flex-wrap gap-4">
        <AdminCheckbox label="সক্রিয়" name="isActive" defaultChecked={profile.isActive} />
        <AdminCheckbox label="হোমপেজে দেখান" name="showOnHomepage" defaultChecked={profile.showOnHomepage} />
      </div>
      {state.error ? <p role="alert" className="text-sm text-admin-error sm:col-span-2">{state.error}</p> : null}
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={pending || photoBusy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary transition-colors hover:opacity-90 disabled:opacity-60 sm:w-fit"
        >
          {pending ? (
            <Loader2 aria-hidden className="size-4 animate-spin" />
          ) : (
            <Save aria-hidden className="size-4" />
          )}
          {pending ? "সংরক্ষণ হচ্ছে…" : "তথ্য সংরক্ষণ"}
        </button>
      </div>
      <p className="flex items-start gap-1.5 text-xs text-admin-on-surface-variant sm:col-span-2">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        ইংরেজি ঘরগুলো ফাঁকা রাখলে সিস্টেম বাংলা থেকে অনুবাদ তৈরির চেষ্টা করবে; অনুবাদ না পেলে বাংলা লেখাটিই ইংরেজি সংস্করণে দেখানো হবে।
      </p>
    </form>
  )
}

export function GoverningBoardMemberForm({
  action,
  member,
}: {
  action: Action
  member: GoverningBoardMember | null
}) {
  const [state, formAction, pending] = useActionState(action, { error: null })
  const [photoBusy, setPhotoBusy] = useState(false)
  return (
    <form action={formAction} className="grid gap-3 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-4 sm:grid-cols-2">
      <div className="flex flex-wrap items-start justify-between gap-2 sm:col-span-2">
        <div>
          <h3 className="text-lg font-semibold text-admin-primary">
            {member ? "কমিটির সদস্য সম্পাদনা" : "কমিটির সদস্য যোগ করুন"}
          </h3>
          <p className="mt-0.5 text-sm text-admin-on-surface-variant">
            {member ? `সম্পাদনা হচ্ছে: ${member.nameBn}` : "তালিকায় নতুন সদস্য যোগ করতে নিচের তথ্য পূরণ করুন।"}
          </p>
        </div>
        {member ? (
          <Link
            href="/admin/administration"
            className="inline-flex items-center gap-1.5 rounded-lg border border-admin-outline-variant px-3 py-1.5 text-sm font-medium text-admin-on-surface-variant transition-colors hover:bg-admin-surface-container-low"
          >
            <X aria-hidden className="size-4" />
            বাতিল
          </Link>
        ) : null}
      </div>
      {member ? <input type="hidden" name="id" value={member.id} /> : null}
      <AdminField label="নাম (বাংলা)" name="nameBn" defaultValue={member?.nameBn ?? ""} required />
      <AdminField label="Name (English)" name="nameEn" defaultValue={member?.nameEn ?? ""} />
      <AdminField label="পদবি (বাংলা)" name="designationBn" defaultValue={member?.designationBn ?? ""} />
      <AdminField label="Designation (English)" name="designationEn" defaultValue={member?.designationEn ?? ""} />
      <PhotoField photoUrl={member?.photoUrl ?? null} photoAssetId={member?.photoAssetId ?? null} onBusyChange={setPhotoBusy} />
      <AdminField label="প্রদর্শনের ক্রম" name="displayOrder" type="number" defaultValue={String(member?.displayOrder ?? 0)} />
      <div className="flex flex-wrap gap-4">
        <AdminCheckbox label="সক্রিয়" name="isActive" defaultChecked={member?.isActive ?? true} />
        <AdminCheckbox label="হোমপেজে দেখান" name="showOnHomepage" defaultChecked={member?.showOnHomepage ?? true} />
      </div>
      {state.error ? <p role="alert" className="text-sm text-admin-error sm:col-span-2">{state.error}</p> : null}
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={pending || photoBusy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-admin-on-primary transition-colors hover:opacity-90 disabled:opacity-60 sm:w-fit"
        >
          {pending ? (
            <Loader2 aria-hidden className="size-4 animate-spin" />
          ) : (
            <Save aria-hidden className="size-4" />
          )}
          {pending ? "সংরক্ষণ হচ্ছে…" : member ? "পরিবর্তন সংরক্ষণ" : "সদস্য যোগ করুন"}
        </button>
      </div>
    </form>
  )
}
