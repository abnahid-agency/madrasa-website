import { redirect } from "next/navigation"

export const instant = false

export default async function EventRedirectPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ preview?: string }>
}): Promise<never> {
  const [{ slug }, { preview }] = await Promise.all([params, searchParams])
  const previewQuery = preview === "1" ? "?preview=1" : ""
  redirect(`/posts/${encodeURIComponent(slug)}${previewQuery}`)
}
