import { getDriveActor } from "@/lib/drive/auth"
import { errorResponse } from "@/lib/drive/http"
import { getFileContentResponse } from "@/lib/drive/service"

/**
 * Authenticated file proxy.
 *
 * Public files are served only when the database record is BOTH visibility
 * "public" AND publicationStatus "published". Every other file requires an
 * authorized admin/teacher session. Google Drive itself is never exposed with
 * a token-bearing URL.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const actor = await getDriveActor()
    const url = new URL(request.url)
    const download = url.searchParams.get("download") === "1"
    const { record, response } = await getFileContentResponse(actor, id, {
      download,
      range: request.headers.get("range"),
    })

    const headers = new Headers()
    headers.set("Content-Type", record.mimeType || "application/octet-stream")
    headers.set("X-Content-Type-Options", "nosniff")
    headers.set("Cache-Control", "private, no-store")
    headers.set("Accept-Ranges", response.headers.get("accept-ranges") ?? "bytes")

    for (const name of ["content-length", "content-range", "last-modified", "etag"]) {
      const value = response.headers.get(name)
      if (value) headers.set(name, value)
    }

    const asciiName = record.name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_")
    headers.set(
      "Content-Disposition",
      `${download ? "attachment" : "inline"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(
        record.name
      )}`
    )

    return new Response(response.body, { status: response.status, headers })
  } catch (error) {
    return errorResponse(error)
  }
}
