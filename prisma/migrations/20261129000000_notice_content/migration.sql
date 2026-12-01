CREATE TABLE "Notice" (
    "id" TEXT NOT NULL,
    "memoNo" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleEn" TEXT,
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "attachmentName" TEXT,
    "attachmentSize" TEXT,
    "views" INTEGER NOT NULL DEFAULT 0,
    "author" TEXT NOT NULL DEFAULT 'অফিস (প্রশাসন)',

    CONSTRAINT "Notice_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Notice_status_publishedAt_idx" ON "Notice"("status", "publishedAt");
CREATE INDEX "Notice_pinned_idx" ON "Notice"("pinned");
