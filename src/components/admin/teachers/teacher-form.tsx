"use client"

import Image from "next/image"
import { useActionState, useState } from "react"
import { adminInputClass, AdminCheckbox, AdminTextarea } from "@/components/admin/admin-form"
import { DEFAULT_AVATARS, transliterateBnToEn } from "@/lib/teacher-utils"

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
  const [auto, setAuto] = useState(true)
  const [photoType, setPhotoType] = useState(teacher?.photoType ?? "DEFAULT_AVATAR")
  const [preview, setPreview] = useState(teacher?.photoUrl || DEFAULT_AVATARS.male)

  function updateGender(value: string) {
    setGender(value)
    if (photoType !== "UPLOADED") setPreview(value === "female" ? DEFAULT_AVATARS.female : DEFAULT_AVATARS.male)
  }

  return (
    <form action={formAction} className="grid gap-5">
      {teacher?.id ? <input type="hidden" name="id" value={teacher.id} /> : null}
      {submissionId ? <input type="hidden" name="submissionId" value={submissionId} /> : null}
      {state.error ? <p role="alert" className="rounded-lg bg-admin-error-container p-3 text-sm text-admin-on-error-container">{state.error}</p> : null}
      <section className="grid gap-4 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-5 sm:grid-cols-[180px_1fr]">
        <div className="flex flex-col items-center gap-3">
          <div className="relative h-36 w-32 overflow-hidden rounded-xl bg-admin-surface-container-low">
            <Image src={preview} alt="প্রোফাইল ছবি" fill className="object-cover" unoptimized={preview.startsWith("/api/")} />
          </div>
          <label className="w-full text-center text-sm font-medium">
            ছবি আপলোড
            <input
              name="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="mt-2 block w-full text-xs"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) {
                  setPhotoType("UPLOADED")
                  setPreview(URL.createObjectURL(file))
                }
              }}
            />
          </label>
          <p className="text-center text-xs text-admin-outline">ছবি ৫১২×৫১২ WebP-তে রূপান্তরিত হবে</p>
        </div>
        <div className="grid content-start gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">লিঙ্গ<select name="gender" value={gender} onChange={(event) => updateGender(event.target.value)} className={adminInputClass}><option value="male">পুরুষ</option><option value="female">মহিলা</option></select></label>
          <label className="text-sm font-medium">ধরন<select name="type" defaultValue={teacher?.type ?? "TEACHER"} className={adminInputClass}><option value="TEACHER">শিক্ষক/শিক্ষিকা</option><option value="STAFF">কর্মকর্তা/কর্মচারী</option></select></label>
          <label className="text-sm font-medium">বাংলা নাম<input name="nameBn" required value={nameBn} onChange={(event) => { setNameBn(event.target.value); if (auto) setNameEn(transliterateBnToEn(event.target.value)) }} className={adminInputClass} /></label>
          <label className="text-sm font-medium">ইংরেজি নাম<input name="nameEn" required value={nameEn} onChange={(event) => { setAuto(false); setNameEn(event.target.value) }} className={adminInputClass} /></label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} /> বাংলা নাম থেকে ইংরেজি নাম স্বয়ংক্রিয়ভাবে তৈরি করুন</label>
          <label className="text-sm font-medium">পদবি<input name="designation" required list="designation-options" defaultValue={teacher?.designation ?? ""} className={adminInputClass} /><datalist id="designation-options">{suggestions.designations.map((item) => <option key={item} value={item} />)}</datalist></label>
          <label className="text-sm font-medium">বিষয়<input name="subjects" list="subject-options" defaultValue={teacher?.subjects?.join(", ") ?? ""} placeholder="কমা দিয়ে একাধিক বিষয়" className={adminInputClass} /><datalist id="subject-options">{suggestions.subjects.map((item) => <option key={item} value={item} />)}</datalist></label>
          <label className="text-sm font-medium">ছবির ধরন<select name="photoType" value={photoType} onChange={(event) => { setPhotoType(event.target.value); if (event.target.value !== "UPLOADED") setPreview(gender === "female" ? DEFAULT_AVATARS.female : DEFAULT_AVATARS.male) }} className={adminInputClass}><option value="DEFAULT_AVATAR">ডিফল্ট অবতার</option><option value="UPLOADED">আপলোড করা ছবি</option></select></label>
        </div>
      </section>
      <section className="grid gap-4 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-5 sm:grid-cols-2">
        <label className="text-sm font-medium">শিক্ষাগত যোগ্যতা<input name="qualification" defaultValue={teacher?.qualification ?? ""} className={adminInputClass} /></label>
        <label className="text-sm font-medium">প্রদর্শনের ক্রম<input name="displayOrder" type="number" defaultValue={teacher?.displayOrder ?? 0} className={adminInputClass} /></label>
        <AdminTextarea label="জীবনী" name="biography" defaultValue={teacher?.biography ?? ""} className="sm:col-span-2" />
      </section>
      <section className="grid gap-4 rounded-xl border border-admin-outline-variant/50 bg-admin-surface-container-lowest p-5 sm:grid-cols-2">
        <label className="text-sm font-medium">ইমেইল (ব্যক্তিগত)<input name="email" type="email" defaultValue={teacher?.email ?? ""} className={adminInputClass} /></label>
        <label className="text-sm font-medium">ফোন (ব্যক্তিগত)<input name="phone" defaultValue={teacher?.phone ?? ""} className={adminInputClass} /></label>
        {!teacher?.id ? <label className="text-sm font-medium">প্রাথমিক পাসওয়ার্ড<input name="password" type="password" minLength={12} className={adminInputClass} /><span className="mt-1 block text-xs text-admin-outline">ইমেইল দিলে কমপক্ষে ১২ অক্ষরের পাসওয়ার্ড দিন</span></label> : null}
        <div className="flex flex-wrap items-end gap-4"><AdminCheckbox label="সক্রিয়" name="isActive" defaultChecked={teacher?.isActive ?? true} /><AdminCheckbox label="প্রকাশিত" name="isPublished" defaultChecked={teacher?.isPublished ?? false} /></div>
      </section>
      <button type="submit" disabled={pending} aria-busy={pending} className="w-fit rounded-lg bg-admin-primary px-5 py-2.5 text-sm font-semibold text-admin-on-primary disabled:cursor-not-allowed disabled:opacity-60">{pending ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}</button>
    </form>
  )
}
