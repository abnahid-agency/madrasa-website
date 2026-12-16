-- Additive migration for administrative account management.
-- Safe to apply on top of the existing Better Auth User/Session/Account tables.
-- No existing table, column or row is dropped or rewritten.

ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "SiteSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSetting_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "SiteSetting_updatedById_idx" ON "SiteSetting"("updatedById");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SiteSetting_updatedById_fkey'
  ) THEN
    ALTER TABLE "SiteSetting"
    ADD CONSTRAINT "SiteSetting_updatedById_fkey"
    FOREIGN KEY ("updatedById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
