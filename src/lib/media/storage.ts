import "server-only"

import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { mkdir, unlink, writeFile } from "node:fs/promises"
import path from "node:path"

export interface EventStorageAdapter {
  upload(key: string, body: Buffer, contentType: string): Promise<string>
  delete(key: string): Promise<void>
}

export class LocalDevStorageAdapter implements EventStorageAdapter {
  async upload(key: string, body: Buffer): Promise<string> {
    const target = path.join(process.cwd(), "public", "uploads", key)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, body)
    return `/uploads/${key.split(path.sep).join("/")}`
  }

  async delete(key: string): Promise<void> {
    await unlink(path.join(process.cwd(), "public", "uploads", key))
  }
}

export class R2StorageAdapter implements EventStorageAdapter {
  private readonly bucket = process.env.R2_BUCKET_NAME
  private readonly publicBaseUrl = process.env.R2_PUBLIC_BASE_URL?.replace(/\/+$/, "")
  private readonly client: S3Client

  constructor() {
    const accountId = process.env.R2_ACCOUNT_ID
    const accessKeyId = process.env.R2_ACCESS_KEY_ID
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
    if (!accountId || !accessKeyId || !secretAccessKey || !this.bucket || !this.publicBaseUrl) {
      throw new Error("R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME এবং R2_PUBLIC_BASE_URL সেট করতে হবে।")
    }
    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    })
  }

  async upload(key: string, body: Buffer, contentType: string): Promise<string> {
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }))
    return `${this.publicBaseUrl}/${key}`
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
  }
}

export function getEventStorageAdapter(): EventStorageAdapter {
  const driver = process.env.STORAGE_DRIVER ?? (process.env.NODE_ENV === "production" ? "r2" : "local")
  if (driver === "local") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("STORAGE_DRIVER=local is only supported outside production.")
    }
    return new LocalDevStorageAdapter()
  }
  if (driver === "r2") return new R2StorageAdapter()
  throw new Error(`Unsupported STORAGE_DRIVER: ${driver}`)
}
