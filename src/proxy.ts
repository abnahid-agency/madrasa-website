import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/lib/auth"
import { resolveEffectiveAdminRole } from "@/lib/owner"
import {
  ADMIN_ROLES,
  canAccessAdminRoute,
  getAdminRoleId,
  getUserRole,
  isUserBanned,
} from "@/lib/admin-roles"

async function betterAuthSession(request: NextRequest) {
  return auth.api.getSession({ headers: request.headers })
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const authSession = await betterAuthSession(request)
  const user = authSession?.user
  const activeUser = user && !isUserBanned(user) ? user : null
  const role = activeUser
    ? getAdminRoleId({ ...activeUser, role: resolveEffectiveAdminRole(activeUser) })
    : null
  const isAdmin = role !== null

  if (pathname === "/login" || pathname.startsWith("/login/")) {
    if (isAdmin) return NextResponse.redirect(new URL("/admin", request.url))
    return NextResponse.next()
  }

  if (pathname === "/teacher" || pathname.startsWith("/teacher/")) {
    const isLogin = pathname === "/teacher/login" || pathname.startsWith("/teacher/login/")
    const isTeacher = getUserRole(activeUser) === "teacher"
    if (isLogin) {
      if (isTeacher) return NextResponse.redirect(new URL("/teacher", request.url))
      return NextResponse.next()
    }
    if (!isTeacher) {
      const loginUrl = new URL("/teacher/login", request.url)
      loginUrl.searchParams.set("next", `${pathname}${search}`)
      return NextResponse.redirect(loginUrl)
    }
    return NextResponse.next()
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!isAdmin || !role) {
      const loginUrl = new URL("/login", request.url)
      loginUrl.searchParams.set("next", `${pathname}${search}`)
      return NextResponse.redirect(loginUrl)
    }
    if (!canAccessAdminRoute(role, pathname)) {
      return NextResponse.redirect(new URL(ADMIN_ROLES[role].homePath, request.url))
    }
    if (activeUser?.mustChangePassword && pathname !== "/admin/account") {
      return NextResponse.redirect(new URL("/admin/account?first=1", request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/login", "/teacher", "/teacher/:path*"],
}
