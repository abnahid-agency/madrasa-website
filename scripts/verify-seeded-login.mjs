import { PrismaClient } from "@prisma/client"
import { verifyPassword } from "@better-auth/utils/password"

const prisma = new PrismaClient()
const user = await prisma.user.findUnique({
  where: { username: "owner" },
  include: { accounts: true },
})
if (!user) throw new Error("Owner account was not seeded")
const credential = user.accounts.find((account) => account.providerId === "credential")
if (!credential?.password) throw new Error("Owner credential account was not created")
console.log(JSON.stringify({
  email: user.email,
  role: user.role,
  username: user.username,
  passwordType: typeof credential.password,
  passwordLength: typeof credential.password === "string" ? credential.password.length : null,
  passwordPrefix: typeof credential.password === "string" ? credential.password.slice(0, 16) : String(credential.password),
}, null, 2))
const valid = await verifyPassword(
  credential.password,
  "Owner-Dev-Password-2026",
)
console.log(JSON.stringify({ passwordValid: valid }, null, 2))
await prisma.$disconnect()
