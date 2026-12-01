import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()
await prisma.$executeRawUnsafe(
  'ALTER TABLE "DriveFile" ADD COLUMN IF NOT EXISTS "originalName" TEXT'
)
await prisma.$executeRawUnsafe(
  'ALTER TABLE "DriveFile" ADD COLUMN IF NOT EXISTS "storedName" TEXT'
)
console.log("Drive metadata columns ensured")
await prisma.$disconnect()
