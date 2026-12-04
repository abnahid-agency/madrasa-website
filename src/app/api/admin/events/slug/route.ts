import { getAdminSession } from "@/lib/admin-auth"
import { roleHasPermission } from "@/lib/admin-roles"
import { getEventRepository } from "@/lib/events"

export async function GET(request: Request) {
  const session = await getAdminSession()
  if (!session) {
    return Response.json({ error: "সাইন ইন করতে হবে।" }, { status: 401 })
  }
  if (session.role !== "owner" && !roleHasPermission(session.role, "content")) {
    return Response.json({ error: "এই কাজের অনুমতি নেই।" }, { status: 403 })
  }
  const url = new URL(request.url)
  const slug = url.searchParams.get("slug")?.trim() ?? ""
  const excludeId = url.searchParams.get("excludeId") ?? undefined
  if (!slug || slug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return Response.json({ available: false, suggestion: null }, { status: 400 })
  }

  try {
    const repository = getEventRepository()
    const available = !(await repository.slugExists(slug, excludeId))
    let suggestion: string | null = null
    if (!available) {
      const base = slug.slice(0, 77).replace(/-+$/g, "")
      let suffix = 2
      suggestion = `${base}-2`
      while (await repository.slugExists(suggestion, excludeId)) {
        suffix += 1
        const ending = `-${suffix}`
        suggestion = `${base.slice(0, 80 - ending.length).replace(/-+$/g, "")}${ending}`
      }
    }
    return Response.json(
      { available, suggestion },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (error) {
    console.error("Event slug availability check failed.", error)
    return Response.json({ error: "স্লাগ যাচাই করা যায়নি।" }, { status: 500 })
  }
}
