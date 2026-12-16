import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { nextCookies } from "better-auth/next-js"
import { emailOTP } from "better-auth/plugins/email-otp"
import { username } from "better-auth/plugins/username"
import { Resend } from "resend"
import { prisma } from "./prisma"
import { canCreateSessionForUser } from "./auth-guards"

async function sendPasswordResetOtp(email: string, otp: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  const from = process.env.RESEND_FROM_EMAIL?.trim()
  if (!apiKey || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[auth] password-reset OTP for ${email}: ${otp}`)
    }
    return
  }

  const resend = new Resend(apiKey)
  await resend.emails.send({
    from,
    to: email,
    subject: "Ghuradumbur Madrasa — password reset code",
    text: `Your password reset OTP is ${otp}. It expires soon and can only be used once.`,
  })
}

function buildTrustedOrigins(): string[] {
  const origins = new Set<string>()
  for (const raw of [process.env.BETTER_AUTH_URL, process.env.NEXT_PUBLIC_SITE_URL]) {
    const trimmed = raw?.trim()
    if (!trimmed) continue
    try {
      origins.add(new URL(trimmed).origin)
    } catch {
      // Ignore invalid URL strings
    }
  }
  if (origins.size === 0) origins.add("http://localhost:3000")
  return [...origins]
}

export const auth = betterAuth({
  appName: "Ghuradumbur Madrasa",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    requireEmailVerification: false,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 60 * 10,
    revokeSessionsOnPasswordReset: true,
  },
  user: {
    changeEmail: {
      enabled: false,
    },
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "user", input: false },
      mobile: { type: "string", required: false, input: false },
      banned: { type: "boolean", required: false, defaultValue: false, input: false },
      banExpires: { type: "date", required: false, input: false },
      mustChangePassword: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => canCreateSessionForUser(session.userId),
      },
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  trustedOrigins: buildTrustedOrigins(),
  rateLimit: {
    enabled: true,
    window: 60,
    max: 20,
  },
  plugins: [
    username({
      minUsernameLength: 3,
      maxUsernameLength: 30,
    }),
    emailOTP({
      otpLength: 6,
      expiresIn: 60 * 10,
      allowedAttempts: 5,
      disableSignUp: true,
      async sendVerificationOTP({ email, otp, type }) {
        if (type === "forget-password") {
          await sendPasswordResetOtp(email, otp)
        }
      },
    }),
    nextCookies(),
  ],
})
