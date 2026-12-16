-- Additive migration for administrative account management.
-- Safe to apply on top of the existing Better Auth User/Session/Account tables.
-- No existing table, column or row is dropped or rewritten.

ALTER TABLE "User"
ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "SiteSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSetting_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "SiteSetting_updatedById_idx" ON "SiteSetting"("updatedById");

ALTER TABLE "SiteSetting"
ADD CONSTRAINT "SiteSetting_updatedById_fkey"
FOREIGN KEY ("updatedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
