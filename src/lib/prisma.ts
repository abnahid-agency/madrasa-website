import { PrismaClient } from "@prisma/client"

const globalForPrisma = globalThis as typeof globalThis & { ghdmPrisma?: PrismaClient }

export const prisma =
  globalForPrisma.ghdmPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  })

if (process.env.NODE_ENV !== "production") globalForPrisma.ghdmPrisma = prisma
