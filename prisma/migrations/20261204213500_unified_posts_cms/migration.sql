BEGIN;

CREATE TYPE "PostType" AS ENUM (
    'GENERAL',
    'EVENT',
    'NEWS',
    'ANNOUNCEMENT',
    'CAMPUS_ACTIVITY',
    'EDUCATIONAL_PROGRAM',
    'COMPETITION',
    'GALLERY'
);

CREATE TYPE "PostStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

ALTER TABLE "ImageKitAsset"
    ADD COLUMN "contentHash" TEXT,
    ADD COLUMN "width" INTEGER,
    ADD COLUMN "height" INTEGER,
    ADD COLUMN "originalMimeType" TEXT,
    ADD COLUMN "originalSize" INTEGER;

CREATE UNIQUE INDEX "ImageKitAsset_contentHash_key" ON "ImageKitAsset"("contentHash");

CREATE TABLE "Post" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "type" "PostType" NOT NULL DEFAULT 'GENERAL',
    "titleBn" TEXT NOT NULL,
    "titleEn" TEXT,
    "shortDescBn" TEXT,
    "shortDescEn" TEXT,
    "bodyBn" TEXT,
    "bodyEn" TEXT,
    "eventDate" TIMESTAMP(3),
    "eventDateLabelBn" TEXT,
    "eventDateLabelEn" TEXT,
    "eventTime" TEXT,
    "locationBn" TEXT,
    "locationEn" TEXT,
    "status" "PostStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "featuredImageUrl" TEXT,
    "featuredImageAltBn" TEXT NOT NULL DEFAULT '',
    "featuredImageAltEn" TEXT NOT NULL DEFAULT '',
    "featuredAssetId" TEXT,
    "seoTitleBn" TEXT,
    "seoTitleEn" TEXT,
    "seoDescriptionBn" TEXT,
    "seoDescriptionEn" TEXT,
    "competitions" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Post_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PostImage" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "assetId" TEXT,
    "url" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "altBn" TEXT NOT NULL DEFAULT '',
    "altEn" TEXT NOT NULL DEFAULT '',
    "captionBn" TEXT,
    "captionEn" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PostImage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PostSlugRedirect" (
    "id" TEXT NOT NULL,
    "fromSlug" TEXT NOT NULL,
    "toSlug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PostSlugRedirect_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Post_slug_key" ON "Post"("slug");
CREATE UNIQUE INDEX "PostSlugRedirect_fromSlug_key" ON "PostSlugRedirect"("fromSlug");
CREATE INDEX "PostSlugRedirect_toSlug_idx" ON "PostSlugRedirect"("toSlug");
CREATE INDEX "Post_status_publishedAt_idx" ON "Post"("status", "publishedAt");
CREATE INDEX "Post_type_status_publishedAt_idx" ON "Post"("type", "status", "publishedAt");
CREATE INDEX "PostImage_postId_sortOrder_idx" ON "PostImage"("postId", "sortOrder");
CREATE INDEX "PostImage_assetId_idx" ON "PostImage"("assetId");

ALTER TABLE "Post"
    ADD CONSTRAINT "Post_featuredAssetId_fkey"
    FOREIGN KEY ("featuredAssetId") REFERENCES "ImageKitAsset"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PostImage"
    ADD CONSTRAINT "PostImage_postId_fkey"
    FOREIGN KEY ("postId") REFERENCES "Post"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "PostImage"
    ADD CONSTRAINT "PostImage_assetId_fkey"
    FOREIGN KEY ("assetId") REFERENCES "ImageKitAsset"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Post" (
    "id", "slug", "type", "titleBn", "titleEn",
    "shortDescBn", "shortDescEn", "bodyBn", "bodyEn",
    "eventDate", "locationBn", "locationEn", "status", "publishedAt",
    "featuredImageUrl", "featuredImageAltBn", "featuredImageAltEn",
    "createdAt", "updatedAt"
)
SELECT
    event."id", event."slug", 'EVENT'::"PostType", event."titleBn", event."titleEn",
    event."shortDescBn", event."shortDescEn", event."bodyBn", event."bodyEn",
    event."eventDate", event."locationBn", event."locationEn",
    event."status"::TEXT::"PostStatus", event."publishedAt",
    media."url", event."coverImageAltBn", event."coverImageAltEn",
    event."createdAt", event."updatedAt"
FROM "Event" AS event
LEFT JOIN "MediaAsset" AS media ON media."id" = event."coverImageId";

INSERT INTO "PostImage" (
    "id", "postId", "url", "sortOrder", "altBn", "altEn", "captionBn", "captionEn"
)
SELECT
    image."id", event."id", media."url", image."sortOrder",
    COALESCE(image."altBn", media."altText", ''),
    COALESCE(image."altEn", media."altTextEn", ''),
    image."captionBn", image."captionEn"
FROM "Event" AS event
JOIN "GalleryAlbum" AS album ON album."eventId" = event."id"
JOIN "GalleryImage" AS image ON image."albumId" = album."id"
JOIN "MediaAsset" AS media ON media."id" = image."mediaAssetId";

COMMIT;
