BEGIN;

CREATE TYPE "DownloadStatus" AS ENUM ('DRAFT', 'PUBLISHED');

CREATE TABLE "DownloadCategory" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameBn" TEXT NOT NULL,
    "nameEn" TEXT,
    "descriptionBn" TEXT,
    "descriptionEn" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DownloadCategory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SchoolClass" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameBn" TEXT NOT NULL,
    "nameEn" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SchoolClass_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DownloadDocument" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titleBn" TEXT NOT NULL,
    "titleEn" TEXT,
    "descriptionBn" TEXT,
    "descriptionEn" TEXT,
    "categoryId" TEXT NOT NULL,
    "classId" TEXT,
    "driveFileId" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "status" "DownloadStatus" NOT NULL DEFAULT 'DRAFT',
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DownloadDocument_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DownloadCategory_slug_key" ON "DownloadCategory"("slug");
CREATE INDEX "DownloadCategory_isActive_displayOrder_idx" ON "DownloadCategory"("isActive", "displayOrder");
CREATE UNIQUE INDEX "SchoolClass_slug_key" ON "SchoolClass"("slug");
CREATE INDEX "SchoolClass_isActive_displayOrder_idx" ON "SchoolClass"("isActive", "displayOrder");
CREATE UNIQUE INDEX "DownloadDocument_slug_key" ON "DownloadDocument"("slug");
CREATE INDEX "DownloadDocument_status_publishedAt_idx" ON "DownloadDocument"("status", "publishedAt");
CREATE INDEX "DownloadDocument_categoryId_displayOrder_idx" ON "DownloadDocument"("categoryId", "displayOrder");
CREATE INDEX "DownloadDocument_classId_displayOrder_idx" ON "DownloadDocument"("classId", "displayOrder");
CREATE INDEX "DownloadDocument_driveFileId_idx" ON "DownloadDocument"("driveFileId");

ALTER TABLE "DownloadDocument"
    ADD CONSTRAINT "DownloadDocument_categoryId_fkey"
    FOREIGN KEY ("categoryId") REFERENCES "DownloadCategory"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DownloadDocument"
    ADD CONSTRAINT "DownloadDocument_classId_fkey"
    FOREIGN KEY ("classId") REFERENCES "SchoolClass"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DownloadDocument"
    ADD CONSTRAINT "DownloadDocument_driveFileId_fkey"
    FOREIGN KEY ("driveFileId") REFERENCES "DriveFile"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "DownloadCategory" ("id", "slug", "nameBn", "nameEn", "displayOrder", "isActive", "updatedAt")
VALUES
    ('download-category-admission-forms', 'admission-forms', 'ভর্তি ফরম', 'Admission Forms', 0, true, CURRENT_TIMESTAMP),
    ('download-category-class-routines', 'class-routines', 'ক্লাস রুটিন', 'Class Routines', 1, true, CURRENT_TIMESTAMP),
    ('download-category-examination-routines', 'examination-routines', 'পরীক্ষার রুটিন', 'Examination Routines', 2, true, CURRENT_TIMESTAMP),
    ('download-category-syllabus', 'syllabus', 'সিলেবাস', 'Syllabus', 3, true, CURRENT_TIMESTAMP),
    ('download-category-academic-documents', 'academic-documents', 'একাডেমিক নথি', 'Academic Documents', 4, true, CURRENT_TIMESTAMP),
    ('download-category-notices', 'notices', 'নোটিশ', 'Notices', 5, true, CURRENT_TIMESTAMP),
    ('download-category-other-documents', 'other-documents', 'অন্যান্য নথি', 'Other Documents', 6, true, CURRENT_TIMESTAMP);

INSERT INTO "DownloadDocument" (
    "id", "slug", "titleBn", "categoryId", "driveFileId", "publishedAt",
    "status", "createdAt", "updatedAt"
)
SELECT
    'legacy-download-' || file."id",
    'legacy-' || file."id",
    COALESCE(NULLIF(BTRIM(file."title"), ''), NULLIF(BTRIM(file."name"), ''), 'ডাউনলোড নথি'),
    'download-category-other-documents',
    file."id",
    CASE
        WHEN file."visibility" = 'public' AND file."publicationStatus" = 'published'
        THEN file."uploadedAt"
        ELSE NULL
    END,
    CASE
        WHEN file."visibility" = 'public' AND file."publicationStatus" = 'published'
        THEN 'PUBLISHED'::"DownloadStatus"
        ELSE 'DRAFT'::"DownloadStatus"
    END,
    file."uploadedAt",
    file."updatedAt"
FROM "DriveFile" AS file
WHERE file."category" = 'downloads'
  AND file."deletedAt" IS NULL;

COMMIT;
