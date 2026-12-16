import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { PrismaClient } from "@prisma/client"
import { hashPassword } from "@better-auth/utils/password"

process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)))

const prisma = new PrismaClient()
const noticeSeeds = JSON.parse(await readFile(new URL("./notice-seed.json", import.meta.url), "utf8"))

const DISALLOWED_PASSWORDS = new Set([
  "Owner-Dev-Password-2026",
  "SuperAdmin-Dev-Password-2026",
  "replace-with-a-strong-owner-password",
  "replace-with-a-strong-super-admin-password",
])

function optional(name, fallback = null) {
  const value = process.env[name]?.trim()
  return value || fallback
}

function requiredSecret(name) {
  const value = process.env[name]?.trim()
  if (!value || value.length < 12 || DISALLOWED_PASSWORDS.has(value)) {
    throw new Error(
      `${name} must be explicitly set to a strong password (at least 12 characters, not a placeholder or dev default).`
    )
  }
  return value
}

async function seedAccount(input) {
  const resetPasswords = process.argv.includes("--reset-passwords")
  const passwordHash = await hashPassword(input.password)
  const user = await prisma.user.upsert({
    where: { email: input.email },
    create: {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      emailVerified: true,
      role: input.role,
      mobile: input.mobile,
      username: input.username,
      displayUsername: input.username,
    },
    update: {
      name: input.name,
      emailVerified: true,
      role: input.role,
      mobile: input.mobile,
      username: input.username,
      displayUsername: input.username,
    },
  })

  await prisma.account.upsert({
    where: {
      providerId_accountId: {
        providerId: "credential",
        accountId: user.id,
      },
    },
    create: {
      id: randomUUID(),
      accountId: user.id,
      providerId: "credential",
      userId: user.id,
      password: passwordHash,
    },
    update: resetPasswords ? { password: passwordHash } : {},
  })

  return user
}

async function seedNotices() {
  const notices = noticeSeeds.map((notice) => {
    const createdAt = new Date()
    createdAt.setDate(createdAt.getDate() - notice.createdDaysAgo)
    createdAt.setHours(10, 30, 0, 0)

    let publishedAt = null
    if (notice.publishedDaysOffset !== undefined) {
      publishedAt = new Date()
      publishedAt.setDate(publishedAt.getDate() + notice.publishedDaysOffset)
      publishedAt.setHours(10, 30, 0, 0)
    }

    return {
      id: notice.id,
      memoNo: notice.memoNo,
      title: notice.title,
      titleEn: notice.titleEn ?? null,
      category: notice.category,
      status: notice.status,
      pinned: notice.pinned ?? false,
      publishedAt,
      createdAt,
      updatedAt: createdAt,
      body: notice.body,
      attachmentName: notice.attachmentName ?? null,
      attachmentSize: notice.attachmentSize ?? null,
      views: notice.views,
      author: notice.author,
    }
  })

  return prisma.notice.createMany({ data: notices, skipDuplicates: true })
}

async function main() {
  if (process.argv.includes("--notices-only")) {
    const insertedNotices = await seedNotices()
    console.log(`Seeded ${insertedNotices.count} new notices`)
    return
  }

  const requiredColumns = await prisma.$queryRaw`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'User'
  `
  const columnNames = new Set(requiredColumns.map((row) => row.column_name))
  for (const column of ["mobile", "username", "displayUsername", "banned", "banReason", "banExpires"]) {
    if (!columnNames.has(column)) {
      throw new Error(
        `Refusing to seed: database is missing User.${column}. Replace DATABASE_URL with the Madrasa PostgreSQL database and apply the Better Auth migrations.`
      )
    }
  }

  const owner = await seedAccount({
    envPrefix: "SEED_OWNER",
    name: optional("SEED_OWNER_NAME", "Institution Owner"),
    email: optional("SEED_OWNER_EMAIL", "owner@ghdm.local"),
    username: optional("SEED_OWNER_USERNAME", "owner"),
    mobile: optional("SEED_OWNER_MOBILE", null),
    password: requiredSecret("SEED_OWNER_PASSWORD"),
    role: "owner",
  })

  const superAdmin = await seedAccount({
    envPrefix: "SEED_SUPER_ADMIN",
    name: optional("SEED_SUPER_ADMIN_NAME", "Super Admin"),
    email: optional("SEED_SUPER_ADMIN_EMAIL", "superadmin@ghdm.local"),
    username: optional("SEED_SUPER_ADMIN_USERNAME", "superadmin"),
    mobile: optional("SEED_SUPER_ADMIN_MOBILE", null),
    password: requiredSecret("SEED_SUPER_ADMIN_PASSWORD"),
    role: "super_admin",
  })

  const insertedNotices = await seedNotices()

  console.log(`Seeded owner: ${owner.email}`)
  console.log(`Seeded super admin: ${superAdmin.email}`)
  console.log(`Seeded ${insertedNotices.count} new notices`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
