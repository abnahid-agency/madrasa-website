"use client"

import { upload } from "@imagekit/next"
import type { ImageKitAsset, ImageKitImageCategory, ImageKitUploadAuthorization } from "./categories"

type ApiResult<T> = { ok: true } & T

async function readApiResponse<T>(response: Response): Promise<ApiResult<T>> {
  const body = (await response.json().catch(() => null)) as
    | ({ ok?: boolean; error?: string } & T)
    | null
  if (!response.ok || !body || body.ok === false) {
    throw new Error(body?.error || `Request failed (HTTP ${response.status}).`)
  }
  return body as ApiResult<T>
}

export async function uploadImageKitAsset(
  file: File,
  category: ImageKitImageCategory,
  onProgress?: (progress: number) => void
): Promise<ImageKitAsset> {
  const authResponse = await fetch("/api/imagekit/upload-auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      category,
      fileName: file.name,
      mimeType: file.type,
      size: file.size,
    }),
  })
  const authorization = await readApiResponse<ImageKitUploadAuthorization>(authResponse)
  const uploaded = await upload({
    file,
    fileName: authorization.fileName,
    folder: authorization.folder,
    token: authorization.token,
    signature: authorization.signature,
    expire: authorization.expire,
    publicKey: authorization.publicKey,
    useUniqueFileName: false,
    overwriteFile: false,
    isPrivateFile: false,
    tags: ["ghdm", category],
    onProgress: (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100))
    },
  })
  if (!uploaded.fileId) throw new Error("ImageKit did not return an uploaded file ID.")

  const saveResponse = await fetch("/api/imagekit/assets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      category,
      uploadId: authorization.uploadId,
      fileId: uploaded.fileId,
    }),
  })
  const saved = await readApiResponse<{ asset: ImageKitAsset }>(saveResponse)
  return saved.asset
}
