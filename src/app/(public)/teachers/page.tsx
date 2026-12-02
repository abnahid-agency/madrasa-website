import { InnerPage } from "@/components/layout/inner-page";
import { createPageMetadata } from "@/lib/seo";
import { listPublicTeachers, toPublicTeacher } from "@/lib/teachers";
import type { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = createPageMetadata({
  title: "শিক্ষক-শিক্ষিকা",
  path: "/teachers",
});
export const instant = false;

export default async function TeachersPage() {
  const rows = await listPublicTeachers();
  const teachers = rows.map(toPublicTeacher);
  return (
    <InnerPage
      title={{ bn: "শিক্ষক-শিক্ষিকা", en: "Teachers" }}
      subtitle={{
        bn: "মাদরাসার অভিজ্ঞ ও নিবেদিতপ্রাণ শিক্ষকমণ্ডলী",
        en: "The dedicated and experienced teachers of the madrasah",
      }}
    >
      <div className="flex flex-col gap-5">
        <div className="rounded-lg bg-[var(--m-blue)] px-5 py-6 text-white">
          <h2 className="text-xl font-semibold">আমাদের শিক্ষকমণ্ডলী</h2>
          <p className="mt-1 text-sm text-white/85">
            শিক্ষার্থীদের জ্ঞান, আদর্শ ও নৈতিকতা গঠনে নিবেদিত আমাদের
            শিক্ষকবৃন্দ।
          </p>
        </div>
        {teachers.length ? (
          <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teachers.map((teacher) => (
             
<article
  key={teacher.id}
  className="flex h-full flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
>
  {/* Teacher photo */}
  <div className="relative flex h-48 w-full items-center justify-center overflow-hidden bg-slate-50 sm:h-54">
    <Image
      src={teacher.photoUrl}
      alt={teacher.nameBn}
      fill
      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
      className="object-top object-cover p-1"
    />
  </div>

  {/* Teacher information */}
  <div className="flex flex-1 flex-col p-3">
    <h3 className="text-base font-semibold leading-snug text-slate-900">
      {teacher.nameBn}
    </h3>

    <p className="mt-1 text-xs font-medium text-[var(--m-blue)]">
      {teacher.designation}
    </p>

    {teacher.subjects.length > 0 && (
      <p className="mt-2 text-xs leading-relaxed text-slate-600">
        <span className="font-medium text-slate-700">বিষয়:</span>{" "}
        {teacher.subjects.join(", ")}
      </p>
    )}

    {teacher.qualification && (
      <p className="mt-auto pt-2 text-xs leading-relaxed text-slate-600">
        <span className="font-medium text-slate-700">যোগ্যতা:</span>{" "}
        {teacher.qualification}
      </p>
    )}
  </div>
</article>

            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 p-10 text-center text-slate-600">
            এখনো কোনো সক্রিয় ও প্রকাশিত শিক্ষক নেই।
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 p-4 text-center">
            <strong className="block text-2xl text-[var(--m-blue)]">
              {teachers.length}
            </strong>
            <span className="text-sm text-slate-600">প্রকাশিত শিক্ষক</span>
          </div>
          <div className="rounded-lg bg-slate-50 p-4 text-center">
            <strong className="block text-2xl text-[var(--m-blue)]">
              {new Set(teachers.map((teacher) => teacher.designation)).size}
            </strong>
            <span className="text-sm text-slate-600">বিভিন্ন পদবি</span>
          </div>
          <div className="rounded-lg bg-slate-50 p-4 text-center">
            <strong className="block text-2xl text-[var(--m-blue)]">
              {new Set(teachers.flatMap((teacher) => teacher.subjects)).size}
            </strong>
            <span className="text-sm text-slate-600">বিষয়</span>
          </div>
        </div>
      </div>
    </InnerPage>
  );
}
