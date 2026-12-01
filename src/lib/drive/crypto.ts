import "server-only"

import { createHash } from "node:crypto"
import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto"

/**
 * Token-at-rest encryption and small crypto helpers.
 *
 * Refresh tokens are never stored in plaintext and never leave the server.
 * Format: v1:<iv base64url>:<tag base64url>:<ciphertext base64url>
 */

function keyBytes(base64Key: string): Buffer {
  const key = Buffer.from(base64Key, "base64")
  if (key.length !== 32) throw new Error("DRIVE_TOKEN_ENCRYPTION_KEY must be 32 base64-encoded bytes")
  return key
}

export function encryptSecret(plaintext: string, base64Key: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", keyBytes(base64Key), iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()
  return [
    "v1",
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(":")
}

export function decryptSecret(value: string, base64Key: string): string {
  const [version, ivPart, tagPart, cipherPart] = value.split(":")
  if (version !== "v1" || !ivPart || !tagPart || !cipherPart) {
    throw new Error("Stored token is not in the expected encrypted format")
  }
  const decipher = createDecipheriv("aes-256-gcm", keyBytes(base64Key), Buffer.from(ivPart, "base64url"))
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"))
  return Buffer.concat([
    decipher.update(Buffer.from(cipherPart, "base64url")),
    decipher.final(),
  ]).toString("utf8")
}

export function randomUrlToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url")
}

/** RFC 7636 S256 code challenge for the PKCE verifier. */
export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url")
}

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
