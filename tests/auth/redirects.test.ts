import { describe, expect, it } from "vitest"
import {
  sanitizeAdminRedirect,
  sanitizeTeacherRedirect,
} from "@/lib/auth-redirects"

describe("sanitizeAdminRedirect", () => {
  it("keeps local admin paths", () => {
    expect(sanitizeAdminRedirect("/admin")).toBe("/admin")
    expect(sanitizeAdminRedirect("/admin/notices")).toBe("/admin/notices")
    expect(sanitizeAdminRedirect("/admin/posts/new?type=EVENT")).toBe(
      "/admin/posts/new?type=EVENT"
    )
  })

  it("falls back for anything outside /admin", () => {
    expect(sanitizeAdminRedirect("")).toBe("/admin")
    expect(sanitizeAdminRedirect("/teacher")).toBe("/admin")
    expect(sanitizeAdminRedirect("/administrator")).toBe("/admin")
    expect(sanitizeAdminRedirect("/administer")).toBe("/admin")
  })

  it("rejects open-redirect payloads", () => {
    expect(sanitizeAdminRedirect("//evil.example/admin")).toBe("/admin")
    expect(sanitizeAdminRedirect("https://evil.example/admin")).toBe("/admin")
    expect(sanitizeAdminRedirect("/admin//evil.example")).toBe("/admin")
    expect(sanitizeAdminRedirect("/admin\\evil.example")).toBe("/admin")
    expect(sanitizeAdminRedirect("/admin/\u0000evil")).toBe("/admin")
  })
})

describe("sanitizeTeacherRedirect", () => {
  it("keeps local teacher paths", () => {
    expect(sanitizeTeacherRedirect("/teacher")).toBe("/teacher")
    expect(sanitizeTeacherRedirect("/teacher/files")).toBe("/teacher/files")
  })

  it("falls back for anything outside /teacher", () => {
    expect(sanitizeTeacherRedirect("")).toBe("/teacher")
    expect(sanitizeTeacherRedirect("/admin")).toBe("/teacher")
    expect(sanitizeTeacherRedirect("//evil.example/teacher")).toBe("/teacher")
  })
})
