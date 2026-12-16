ALTER TABLE "MediaAsset"
  ADD COLUMN "provider" TEXT NOT NULL DEFAULT 'legacy',
  ADD COLUMN "storagePath" TEXT,
  ADD COLUMN "originalName" TEXT,
  ADD COLUMN "category" TEXT,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE "HomepageSlider" (
  "id" TEXT NOT NULL,
  "imageUrl" TEXT NOT NULL,
  "mobileImageUrl" TEXT,
  "mediaAssetId" TEXT,
  "provider" TEXT NOT NULL DEFAULT 'legacy',
  "titleBn" TEXT NOT NULL DEFAULT '',
  "titleEn" TEXT NOT NULL DEFAULT '',
  "descriptionBn" TEXT NOT NULL DEFAULT '',
  "descriptionEn" TEXT NOT NULL DEFAULT '',
  "position" TEXT NOT NULL DEFAULT 'center',
  "ctaLabelBn" TEXT,
  "ctaLabelEn" TEXT,
  "ctaUrl" TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "HomepageSlider_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MediaAsset_provider_category_idx" ON "MediaAsset"("provider", "category");
CREATE INDEX "HomepageSlider_isActive_displayOrder_idx" ON "HomepageSlider"("isActive", "displayOrder");
CREATE INDEX "HomepageSlider_mediaAssetId_idx" ON "HomepageSlider"("mediaAssetId");

ALTER TABLE "HomepageSlider"
  ADD CONSTRAINT "HomepageSlider_mediaAssetId_fkey"
  FOREIGN KEY ("mediaAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "HomepageSlider"
  ("id", "imageUrl", "provider", "titleBn", "titleEn", "descriptionBn", "descriptionEn", "position", "displayOrder", "isActive", "updatedAt")
SELECT * FROM (VALUES
  ('legacy-hero-1', '/images/hero-1.jpg', 'legacy', 'ঈমান • আমল • শিক্ষার আলোতে', 'In the light of faith, action & education', 'আদর্শ মানুষ গঠন', 'we build exemplary people', 'center', 0, true, CURRENT_TIMESTAMP),
  ('legacy-hero-2', '/images/hero-1.jpg', 'legacy', 'ঈমান • আমল • শিক্ষা', 'Faith • Action • Education', '', '', 'left', 1, true, CURRENT_TIMESTAMP),
  ('legacy-hero-3', '/images/hero-1.jpg', 'legacy', 'শিক্ষার আলোতে', 'In the light of education', '', '', 'top', 2, true, CURRENT_TIMESTAMP),
  ('legacy-hero-4', '/images/hero-1.jpg', 'legacy', 'আদর্শ মানুষ গঠন', 'Building exemplary people', '', '', 'right', 3, true, CURRENT_TIMESTAMP)
) AS defaults("id", "imageUrl", "provider", "titleBn", "titleEn", "descriptionBn", "descriptionEn", "position", "displayOrder", "isActive", "updatedAt")
WHERE NOT EXISTS (SELECT 1 FROM "HomepageSlider");
