import { getDriveActor } from "@/lib/drive/auth"
import { errorResponse } from "@/lib/drive/http"
import { getFileContentResponse, getPublicDriveFileUrl } from "@/lib/drive/service"

/** Public previews redirect to Drive; private files remain on the authorized proxy. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const url = new URL(request.url)
    const download = url.searchParams.get("download") === "1"
    const publicUrl = await getPublicDriveFileUrl(id, download)
    if (publicUrl) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: publicUrl,
          "Cache-Control": "public, max-age=60",
          "Referrer-Policy": "no-referrer",
        },
      })
    }

    const actor = await getDriveActor()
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
