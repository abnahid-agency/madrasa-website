/**
 * Bengali numeral / date formatting helpers for the admin dashboard.
 *
 * The admin UI is Bengali-first, so every count, date and time rendered in
 * the dashboard goes through these helpers. No external dependency: the
 * Bengali digit map and month names are defined locally so formatting is
 * identical on the server and the client (avoids ICU/Intl differences).
 */

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"] as const;

const BN_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
] as const;

/** Convert Western digits inside any string to Bengali digits. */
export function toBnDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

/** Format a number with Bengali digits and western-style grouping (১,২৪৮). */
export function formatBnNumber(value: number): string {
  return toBnDigits(value.toLocaleString("en-US"));
}

/** Format an ISO date as "১৪ ফেব্রুয়ারি, ২০২৬". */
export function formatBnDate(iso: string): string {
  const date = new Date(iso);
  return `${toBnDigits(date.getDate())} ${BN_MONTHS[date.getMonth()]}, ${toBnDigits(
    date.getFullYear()
  )}`;
}

/** Format an ISO date without the year, e.g. "২৪ নভেম্বর". */
export function formatBnDateWithoutYear(iso: string): string {
  const formatted = formatBnDate(iso);
  return formatted.slice(0, formatted.lastIndexOf(","));
}

/** Short Bengali month name ("ফেব্রু"), used by date badges. */
export function formatBnMonthShort(iso: string): string {
  const full = BN_MONTHS[new Date(iso).getMonth()];
  return full.slice(0, 4);
}

/** Format time from an ISO date as "১০:৩০ AM" (12-hour, Bengali digits). */
export function formatBnTime(iso: string): string {
  const date = new Date(iso);
  let hours = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours < 12 ? "AM" : "PM";
  hours = hours % 12 || 12;
  const mm = String(minutes).padStart(2, "0");
  return `${toBnDigits(hours)}:${toBnDigits(mm)} ${suffix}`;
}

/**
 * Relative-day label in Bengali for an ISO date against a reference date:
 * "আজ", "গতকাল", "আরও ৪ দিন", "৪ দিন আগে".
 */
export function formatBnRelativeDays(iso: string, now: Date = new Date()): string {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOf(new Date(iso)) - startOf(now)) / 86_400_000);
  if (diffDays === 0) return "আজ";
  if (diffDays === -1) return "গতকাল";
  if (diffDays === 1) return "আগামীকাল";
  return diffDays > 0 ? `আরও ${toBnDigits(diffDays)} দিন` : `${toBnDigits(-diffDays)} দিন আগে`;
}

/** Whether an ISO timestamp is recent without treating future dates as new. */
export function isDateWithinDays(iso: string, days: number, now: Date = new Date()): boolean {
  const timestamp = new Date(iso).getTime();
  const elapsed = now.getTime() - timestamp;
  return Number.isFinite(timestamp) && elapsed >= 0 && elapsed < days * 86_400_000;
}

/** Calendar month key + Bengali label, used by the notice date filter. */
export function monthKeyOf(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatBnMonthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return `${BN_MONTHS[month - 1]} ${toBnDigits(year)}`;
}
