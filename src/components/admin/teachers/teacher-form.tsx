"use client"

import Image from "next/image"
import { useActionState, useEffect, useRef, useState, type DragEvent } from "react"
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react"
import { adminInputClass, AdminCheckbox, AdminTextarea } from "@/components/admin/admin-form"
import { defaultAvatar, transliterateBnToEn, transliterateEnToBn } from "@/lib/teacher-utils"
import { IMAGEKIT_CATEGORY_CONFIG } from "@/lib/imagekit/categories"
import { uploadImageKitAsset } from "@/lib/imagekit/upload-client"

type TeacherValues = {
  id?: string
  type?: string
  gender?: string
  nameBn?: string
  nameEn?: string
  designation?: string
  qualification?: string | null
  biography?: string | null
  email?: string | null
  phone?: string | null
  displayOrder?: number
  isActive?: boolean
  isPublished?: boolean
  photoUrl?: string | null
  photoType?: string
  subjects?: string[]
}

type ProfilePreview = {
  nameBn: string
  nameEn: string
  designation: string
  qualification: string
  biography: string
  gender: string
  type: string
  subjects: string[]
  photoUrl: string
}

const PROFILE_IMAGE_CONFIG = IMAGEKIT_CATEGORY_CONFIG["teachers.profiles"]
const PASSWORD_GROUPS = [
  "ABCDEFGHJKLMNPQRSTUVWXYZ",
  "abcdefghijkmnopqrstuvwxyz",
  "23456789",
  "!@#$%&*?",
]
const PASSWORD_CHARACTERS = PASSWORD_GROUPS.join("")
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function randomIndex(max: number): number {
  const range = 0x100000000
  const cutoff = range - (range % max)
  const value = new Uint32Array(1)
  do {
    crypto.getRandomValues(value)
  } while (value[0] >= cutoff)
  return value[0] % max
}

function createTeacherPassword(email: string): string {
  const emailName = email.split("@")[0].replace(/[^a-zA-Z0-9]/g, "")
  const prefix = emailName.slice(0, 5)
  const randomCharacters = [
    ...PASSWORD_GROUPS.map((group) => group[randomIndex(group.length)]),
    ...Array.from({ length: 10 }, () => PASSWORD_CHARACTERS[randomIndex(PASSWORD_CHARACTERS.length)]),
  ]

  for (let index = randomCharacters.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(index + 1)
    ;[randomCharacters[index], randomCharacters[swapIndex]] = [
      randomCharacters[swapIndex],
      randomCharacters[index],
    ]
  }

  return `${prefix ? `${prefix[0].toUpperCase()}${prefix.slice(1)}@` : "Teacher@"}${randomCharacters.join("")}`
}

function getPasswordStrength(password: string): "weak" | "medium" | "strong" {
  if (password.length >= 16 && PASSWORD_GROUPS.every((group) => [...password].some((char) => group.includes(char)))) {
    return "strong"
  }
  return password.length >= 12 ? "medium" : "weak"
}

export function TeacherForm({
  action,
  teacher,
  submissionId,
  suggestions,
}: {
  action: (
    previousState: { error: string | null },
    formData: FormData
  ) => Promise<{ error: string | null }>
  teacher?: TeacherValues
  submissionId?: string
  suggestions: { designations: string[]; subjects: string[] }
}) {
  const [state, formAction, pending] = useActionState(action, { error: null })
  const [gender, setGender] = useState(teacher?.gender ?? "male")
  const [nameBn, setNameBn] = useState(teacher?.nameBn ?? "")
  const [nameEn, setNameEn] = useState(teacher?.nameEn ?? "")
  const [autoConvert, setAutoConvert] = useState(true)
  const [nameSource, setNameSource] = useState<"bn" | "en" | null>(null)
  const [activeNameField, setActiveNameField] = useState<"bn" | "en" | null>(null)
  const [nameGenerating, setNameGenerating] = useState(false)
  const [photoType, setPhotoType] = useState(
    teacher?.photoType === "UPLOADED" ? "UPLOADED" : "DEFAULT_AVATAR"
  )
  const [customPhotoUrl, setCustomPhotoUrl] = useState(
    teacher?.photoType === "UPLOADED" ? teacher.photoUrl ?? null : null
  )
  const [pendingPhotoPreview, setPendingPhotoPreview] = useState<string | null>(null)
  const [photoAssetId, setPhotoAssetId] = useState("")
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoProgress, setPhotoProgress] = useState(0)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [draggingPhoto, setDraggingPhoto] = useState(false)
  const [email, setEmail] = useState(teacher?.email ?? "")
  const [password, setPassword] = useState("")
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null)
  const [profilePreview, setProfilePreview] = useState<ProfilePreview | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const conversionSource = nameSource === "bn" ? nameBn : nameEn
  const previewPhoto = photoType === "UPLOADED" && customPhotoUrl
    ? customPhotoUrl
    : defaultAvatar(gender)
  const validEmail = EMAIL_PATTERN.test(email.trim())
  const passwordStrength = password ? getPasswordStrength(password) : null

  useEffect(() => {
    if (!autoConvert || !nameSource || !conversionSource.trim()) return

    const targetField = nameSource === "bn" ? "en" : "bn"
    const timeout = window.setTimeout(() => {
      if (activeNameField === targetField) {
        setNameGenerating(false)
        return
      }

      const generated = nameSource === "bn"
        ? transliterateBnToEn(conversionSource)
        : transliterateEnToBn(conversionSource)
      if (nameSource === "bn") setNameEn(generated)
      else setNameBn(generated)
      setNameGenerating(false)
    }, 350)

    return () => window.clearTimeout(timeout)
  }, [activeNameField, autoConvert, conversionSource, nameSource])

  async function uploadPhoto(file: File) {
    if (!PROFILE_IMAGE_CONFIG.mimeTypes.includes(file.type)) {
      setPhotoError("শুধু JPG, PNG, WebP বা GIF ছবি আপলোড করুন।")
      return
    }
    if (file.size > PROFILE_IMAGE_CONFIG.maxBytes) {
      const maxMb = Math.round(PROFILE_IMAGE_CONFIG.maxBytes / (1024 * 1024))
      setPhotoError(`ছবিটি ${maxMb} MB সীমার চেয়ে বড়।`)
      return
    }

    const localPreview = URL.createObjectURL(file)
    setPendingPhotoPreview(localPreview)
    setPhotoBusy(true)
    setPhotoError(null)
    setPhotoType("UPLOADED")
    try {
      const asset = await uploadImageKitAsset(file, "teachers.profiles", setPhotoProgress)
      setPhotoAssetId(asset.id)
      setCustomPhotoUrl(asset.url)
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "ছবি আপলোড করা যায়নি।")
    } finally {
      URL.revokeObjectURL(localPreview)
      setPendingPhotoPreview(null)
      setPhotoBusy(false)
      setPhotoProgress(0)
    }
  }

  function handlePhotoDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDraggingPhoto(false)
    const file = event.dataTransfer.files[0]
    if (file) void uploadPhoto(file)
  }

  function removePhoto() {
    setCustomPhotoUrl(null)
    setPhotoAssetId("")
    setPhotoType("DEFAULT_AVATAR")
    setPhotoError(null)
  }

  function openProfilePreview() {
    if (!formRef.current) return
    const data = new FormData(formRef.current)
    const previewGender = String(data.get("gender") ?? gender)
    setProfilePreview({
      nameBn: String(data.get("nameBn") ?? ""),
      nameEn: String(data.get("nameEn") ?? ""),
      designation: String(data.get("designation") ?? ""),
      qualification: String(data.get("qualification") ?? ""),
      biography: String(data.get("biography") ?? ""),
      gender: previewGender,
      type: String(data.get("type") ?? "TEACHER"),
      subjects: String(data.get("subjects") ?? "")
        .split(",")
        .map((subject) => subject.trim())
        .filter(Boolean),
      photoUrl: previewPhoto,
    })
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(password)
      setPasswordMessage("পাসওয়ার্ড কপি হয়েছে।")
    } catch {
      setPasswordMessage("কপি করা যায়নি; পাসওয়ার্ডটি নির্বাচন করে কপি করুন।")
    }
  }

  function generatePassword() {
    try {
      setPassword(createTeacherPassword(email.trim()))
      setPasswordVisible(true)
      setPasswordMessage("নিরাপদ পাসওয়ার্ড তৈরি হয়েছে।")
    } catch {
      setPasswordMessage("এই ব্রাউজারে নিরাপদ পাসওয়ার্ড তৈরি করা যায়নি।")
    }
  }

  return (
    <>
      <form ref={formRef} action={formAction} className="grid gap-5">
        {teacher?.id ? <input type="hidden" name="id" value={teacher.id} /> : null}
        {submissionId ? <input type="hidden" name="submissionId" value={submissionId} /> : null}
        <input type="hidden" name="photoAssetId" value={photoAssetId} />
        <input type="hidden" name="photoType" value={photoType} />
        {state.error ? (
          <p role="alert" className="rounded-lg bg-admin-error-container p-3 text-sm text-admin-on-error-container">
            {state.error}
          </p>
        ) : null}

        <section className="grid gap-5 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-5 sm:grid-cols-[200px_1fr]">
          <div className="grid content-start justify-items-center gap-3">
            {photoType === "UPLOADED" ? (
              customPhotoUrl || pendingPhotoPreview ? (
                <div className="grid justify-items-center gap-3">
                  <div className="relative h-40 w-36 overflow-hidden rounded-xl bg-admin-surface-container-low">
                    <Image
                      src={pendingPhotoPreview ?? customPhotoUrl ?? defaultAvatar(gender)}
                      alt="কাস্টম প্রোফাইল ছবির প্রিভিউ"
                      fill
                      className="object-cover"
                      unoptimized
                    />
                    {photoBusy ? (
                      <div className="absolute inset-x-0 bottom-0 bg-black/65 px-2 py-1 text-center text-xs text-white">
                        {`আপলোড হচ্ছে ${photoProgress}%`}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={photoBusy || pending}
                      className="inline-flex items-center gap-1 rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-semibold text-admin-on-surface hover:bg-admin-surface-container-low disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden />
                      ছবি বদলান
                    </button>
                    <button
                      type="button"
                      onClick={removePhoto}
                      disabled={photoBusy || pending}
                      className="inline-flex items-center gap-1 rounded-lg border border-admin-error/40 px-3 py-2 text-xs font-semibold text-admin-error hover:bg-admin-error-container disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                      সরান
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(event) => {
                    event.preventDefault()
                    setDraggingPhoto(true)
                  }}
                  onDragLeave={() => setDraggingPhoto(false)}
                  onDrop={handlePhotoDrop}
                  className={`flex min-h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
                    draggingPhoto
                      ? "border-admin-primary bg-admin-primary-container/30"
                      : "border-admin-outline-variant bg-admin-surface-container-low"
                  }`}
                >
                  {photoBusy ? (
                    <Loader2 className="h-7 w-7 animate-spin text-admin-primary" aria-hidden />
                  ) : (
                    <ImagePlus className="h-7 w-7 text-admin-outline" aria-hidden />
                  )}
                  <p className="text-sm font-semibold text-admin-on-surface">
                    {photoBusy ? `ImageKit-এ আপলোড হচ্ছে ${photoProgress}%` : "ছবি এখানে টেনে আনুন"}
                  </p>
                  <p className="text-xs text-admin-outline">অথবা ফাইল নির্বাচন করুন</p>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={photoBusy || pending}
                    className="rounded-lg bg-admin-primary px-3 py-2 text-xs font-semibold text-admin-on-primary disabled:opacity-50"
                  >
                    ছবি নির্বাচন
                  </button>
                </div>
              )
            ) : (
              <div className="grid justify-items-center gap-3">
                <div className="relative h-40 w-36 overflow-hidden rounded-xl bg-admin-surface-container-low">
                  <Image src={defaultAvatar(gender)} alt="ডিফল্ট প্রোফাইল ছবি" fill className="object-cover" unoptimized />
                </div>
                <p className="text-center text-xs text-admin-outline">লিঙ্গ অনুযায়ী ডিফল্ট অবতার ব্যবহৃত হবে</p>
              </div>
            )}
            <input
              ref={photoInputRef}
              type="file"
              accept={PROFILE_IMAGE_CONFIG.mimeTypes.join(",")}
              disabled={photoBusy || pending}
              className="sr-only"
              aria-label="প্রোফাইল ছবি নির্বাচন করুন"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void uploadPhoto(file)
                event.target.value = ""
              }}
            />
            <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-admin-surface-container-low p-1">
              <button
                type="button"
                aria-pressed={photoType === "DEFAULT_AVATAR"}
                onClick={() => setPhotoType("DEFAULT_AVATAR")}
                disabled={photoBusy || pending}
                className={`rounded-md px-2 py-2 text-xs font-semibold ${
                  photoType === "DEFAULT_AVATAR"
                    ? "bg-admin-surface-container-lowest text-admin-primary shadow-xs"
                    : "text-admin-outline"
                }`}
              >
                ডিফল্ট অবতার
              </button>
              <button
                type="button"
                aria-pressed={photoType === "UPLOADED"}
                onClick={() => setPhotoType("UPLOADED")}
                disabled={photoBusy || pending}
                className={`rounded-md px-2 py-2 text-xs font-semibold ${
                  photoType === "UPLOADED"
                    ? "bg-admin-surface-container-lowest text-admin-primary shadow-xs"
                    : "text-admin-outline"
                }`}
              >
                কাস্টম ছবি
              </button>
            </div>
            {photoError ? (
              <p role="alert" className="w-full rounded-lg bg-admin-error-container px-3 py-2 text-xs text-admin-on-error-container">
                {photoError}
              </p>
            ) : null}
          </div>

          <div className="grid content-start gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              লিঙ্গ
              <select
                name="gender"
                value={gender}
                onChange={(event) => setGender(event.target.value)}
                className={adminInputClass}
              >
                <option value="male">পুরুষ</option>
                <option value="female">মহিলা</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              ধরন
              <select name="type" defaultValue={teacher?.type ?? "TEACHER"} className={adminInputClass}>
                <option value="TEACHER">শিক্ষক/শিক্ষিকা</option>
                <option value="STAFF">কর্মকর্তা/কর্মচারী</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              বাংলা নাম
              <input
                name="nameBn"
                required
                value={nameBn}
                onFocus={() => setActiveNameField("bn")}
                onBlur={() => setActiveNameField(null)}
                onChange={(event) => {
                  setNameBn(event.target.value)
                  setNameSource("bn")
                  setNameGenerating(autoConvert && Boolean(event.target.value.trim()))
                }}
                className={adminInputClass}
              />
            </label>
            <label className="text-sm font-medium">
              ইংরেজি নাম
              <input
                name="nameEn"
                required
                value={nameEn}
                onFocus={() => setActiveNameField("en")}
                onBlur={() => setActiveNameField(null)}
                onChange={(event) => {
                  setNameEn(event.target.value)
                  setNameSource("en")
                  setNameGenerating(autoConvert && Boolean(event.target.value.trim()))
                }}
                className={adminInputClass}
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm font-medium text-admin-on-surface">
                <input
                  type="checkbox"
                  checked={autoConvert}
                  onChange={(event) => {
                    setAutoConvert(event.target.checked)
                    if (!event.target.checked) setNameGenerating(false)
                  }}
                  className="h-4 w-4 accent-[#004132]"
                />
                নাম টাইপ করার সময় অন্য ভাষায় স্বয়ংক্রিয় রূপান্তর করুন
              </label>
              <span className="inline-flex min-h-5 items-center gap-1 text-xs text-admin-outline" aria-live="polite">
                {nameGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
                {nameGenerating
                  ? "নাম রূপান্তর হচ্ছে…"
                  : autoConvert
                    ? "স্থানীয় আনুমানিক রূপান্তর; ফলাফল সম্পাদনা করা যাবে"
                    : "স্বয়ংক্রিয় রূপান্তর বন্ধ"}
              </span>
            </div>
            <label className="text-sm font-medium">
              পদবি
              <input
                name="designation"
                required
                list="designation-options"
                defaultValue={teacher?.designation ?? ""}
                className={adminInputClass}
              />
              <datalist id="designation-options">
                {suggestions.designations.map((item) => <option key={item} value={item} />)}
              </datalist>
            </label>
            <label className="text-sm font-medium">
              বিষয়
              <input
                name="subjects"
                list="subject-options"
                defaultValue={teacher?.subjects?.join(", ") ?? ""}
                placeholder="কমা দিয়ে একাধিক বিষয়"
                className={adminInputClass}
              />
              <datalist id="subject-options">
                {suggestions.subjects.map((item) => <option key={item} value={item} />)}
              </datalist>
            </label>
          </div>
        </section>

        <section className="grid gap-4 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-5 sm:grid-cols-2">
          <label className="text-sm font-medium">
            শিক্ষাগত যোগ্যতা
            <input name="qualification" defaultValue={teacher?.qualification ?? ""} className={adminInputClass} />
          </label>
          <label className="text-sm font-medium">
            প্রদর্শনের ক্রম
            <input name="displayOrder" type="number" defaultValue={teacher?.displayOrder ?? 0} className={adminInputClass} />
          </label>
          <AdminTextarea label="জীবনী" name="biography" defaultValue={teacher?.biography ?? ""} className="sm:col-span-2" />
        </section>

        <section className="grid gap-4 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-5 sm:grid-cols-2">
          <label className="text-sm font-medium">
            ইমেইল (ব্যক্তিগত)
            <input
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={adminInputClass}
            />
          </label>
          <label className="text-sm font-medium">
            ফোন (ব্যক্তিগত)
            <input name="phone" defaultValue={teacher?.phone ?? ""} className={adminInputClass} />
          </label>
          {!teacher?.id ? (
            <div className="grid gap-2 sm:col-span-2">
              <label htmlFor="teacher-password" className="text-sm font-medium">প্রাথমিক পাসওয়ার্ড</label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <input
                    id="teacher-password"
                    name="password"
                    type={passwordVisible ? "text" : "password"}
                    minLength={12}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      setPasswordMessage(null)
                    }}
                    className={`${adminInputClass} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setPasswordVisible((visible) => !visible)}
                    aria-label={passwordVisible ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান"}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-admin-outline hover:text-admin-on-surface"
                  >
                    {passwordVisible ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={generatePassword}
                  disabled={!validEmail}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-semibold text-admin-on-surface hover:bg-admin-surface-container-low disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <KeyRound className="h-4 w-4" aria-hidden />
                  নিরাপদ পাসওয়ার্ড তৈরি
                </button>
                <button
                  type="button"
                  onClick={() => void copyPassword()}
                  disabled={!password}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-admin-outline-variant px-3 py-2 text-xs font-semibold text-admin-on-surface hover:bg-admin-surface-container-low disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Copy className="h-4 w-4" aria-hidden />
                  কপি
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-admin-outline">
                <span>ইমেইল দিলে কমপক্ষে ১২ অক্ষরের পাসওয়ার্ড দিন। জেনারেটরটি বৈধ ইমেইল চাইবে।</span>
                {passwordStrength ? (
                  <span className={
                    passwordStrength === "strong"
                      ? "font-semibold text-admin-secondary"
                      : passwordStrength === "medium"
                        ? "font-semibold text-admin-tertiary"
                        : "font-semibold text-admin-error"
                  }>
                    শক্তি: {passwordStrength === "strong" ? "শক্তিশালী" : passwordStrength === "medium" ? "মাঝারি" : "দুর্বল"}
                  </span>
                ) : null}
              </div>
              {passwordMessage ? (
                <p role="status" className="text-xs text-admin-outline">{passwordMessage}</p>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap items-end gap-4">
            <AdminCheckbox label="সক্রিয়" name="isActive" defaultChecked={teacher?.isActive ?? true} />
            <AdminCheckbox label="প্রকাশিত" name="isPublished" defaultChecked={teacher?.isPublished ?? false} />
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openProfilePreview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-admin-outline-variant px-4 py-2.5 text-sm font-semibold text-admin-on-surface hover:bg-admin-surface-container-low"
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            প্রোফাইল প্রিভিউ
          </button>
          <button
            type="submit"
            disabled={pending || photoBusy || (photoType === "UPLOADED" && !customPhotoUrl)}
            aria-busy={pending || photoBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-admin-primary px-5 py-2.5 text-sm font-semibold text-admin-on-primary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending || photoBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
            {photoBusy ? "ছবি আপলোড হচ্ছে…" : pending ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
          </button>
        </div>
      </form>

      {profilePreview ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setProfilePreview(null)
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setProfilePreview(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="teacher-preview-title"
            className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-admin-surface-container-lowest p-5 shadow-2xl sm:p-7"
          >
            <button
              type="button"
              aria-label="প্রিভিউ বন্ধ করুন"
              onClick={() => setProfilePreview(null)}
              className="absolute top-3 right-3 rounded-lg p-2 text-admin-outline hover:bg-admin-surface-container-low"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            <h2 id="teacher-preview-title" className="mb-5 font-display text-xl font-bold text-admin-primary">
              প্রোফাইল প্রিভিউ
            </h2>
            <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
              <div className="relative mx-auto h-52 w-44 overflow-hidden rounded-xl bg-admin-surface-container-low sm:mx-0">
                <Image src={profilePreview.photoUrl} alt="" fill className="object-cover" unoptimized />
              </div>
              <div className="grid content-start gap-2 text-center sm:text-left">
                <p className="text-sm font-semibold text-admin-secondary">
                  {profilePreview.type === "STAFF" ? "কর্মকর্তা/কর্মচারী" : profilePreview.gender === "female" ? "শিক্ষিকা" : "শিক্ষক"}
                </p>
                <h3 className="font-display text-2xl font-bold text-admin-on-surface">
                  {profilePreview.nameBn || "বাংলা নাম"}
                </h3>
                <p className="text-sm text-admin-outline">{profilePreview.nameEn || "English name"}</p>
                <p className="font-medium text-admin-on-surface-variant">
                  {profilePreview.designation || "পদবি"}
                </p>
                {profilePreview.qualification ? (
                  <p className="text-sm text-admin-outline">{profilePreview.qualification}</p>
                ) : null}
                {profilePreview.subjects.length ? (
                  <p className="text-sm text-admin-outline">বিষয়: {profilePreview.subjects.join(", ")}</p>
                ) : null}
                {profilePreview.biography ? (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-admin-on-surface-variant">
                    {profilePreview.biography}
                  </p>
                ) : null}
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </>
  )
}
