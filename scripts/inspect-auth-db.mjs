import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

const tables = await prisma.$queryRawUnsafe(`
  SELECT table_name
  FROM information_schema.tables
  WHERE table_schema = 'public'
  ORDER BY table_name
`)

const userColumns = await prisma.$queryRawUnsafe(`
  SELECT table_name, column_name, data_type, is_nullable
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name IN ('User', 'user')
  ORDER BY table_name, ordinal_position
`)
const enums = await prisma.$queryRawUnsafe(`
  SELECT t.typname, e.enumlabel
  FROM pg_type t
  JOIN pg_enum e ON e.enumtypid = t.oid
  ORDER BY t.typname, e.enumsortorder
`)
const authColumns = {}
for (const table of ["Account", "Session", "Verification"]) {
  authColumns[table] = await prisma.$queryRawUnsafe(`
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = '${table}'
    ORDER BY ordinal_position
  `)
}
const migrationLocks = await prisma.$queryRawUnsafe(`
  SELECT pid, application_name, state, query
  FROM pg_stat_activity
  WHERE datname = current_database()
    AND (query ILIKE '%advisory_lock%' OR state = 'active')
  ORDER BY pid
`)

console.log(JSON.stringify({ tables, userColumns, authColumns, enums, migrationLocks }, null, 2))
await prisma.$disconnect()
