import { redirect } from "next/navigation"

export default async function LegacyEditEventPage({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<never> {
  const { id } = await params
  redirect(`/admin/posts/${encodeURIComponent(id)}`)
}
