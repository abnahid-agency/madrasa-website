import { getPublishedDownloadContent } from "@/lib/downloads/service"
import { errorResponse } from "@/lib/drive/http"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const url = new URL(request.url)
    const download = url.searchParams.get("download") === "1"
    const { fileName, mimeType, response } = await getPublishedDownloadContent(
      slug,
      request.headers.get("range")
    )
    const headers = new Headers({
      "Content-Type": mimeType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "Accept-Ranges": response.headers.get("accept-ranges") ?? "bytes",
    })
    for (const name of ["content-length", "content-range", "last-modified", "etag"]) {
      const value = response.headers.get(name)
      if (value) headers.set(name, value)
    }

    const asciiName = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_")
    headers.set(
      "Content-Disposition",
      `${download ? "attachment" : "inline"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
    )
    return new Response(response.body, { status: response.status, headers })
  } catch (error) {
    return errorResponse(error)
  }
}
