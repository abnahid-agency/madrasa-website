CREATE TYPE "AdministrativePositionType" AS ENUM ('PRINCIPAL', 'VICE_PRINCIPAL');

CREATE TABLE "AdministrativeProfile" (
    "id" TEXT NOT NULL,
    "positionType" "AdministrativePositionType" NOT NULL,
    "nameBn" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL DEFAULT '',
    "designationBn" TEXT NOT NULL DEFAULT '',
    "designationEn" TEXT NOT NULL DEFAULT '',
    "photoUrl" TEXT,
    "photoAssetId" TEXT,
    "messageBn" TEXT,
    "messageEn" TEXT,
    "signatureBn" TEXT,
    "signatureEn" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "showOnHomepage" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AdministrativeProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GoverningBoardMember" (
    "id" TEXT NOT NULL,
    "nameBn" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL DEFAULT '',
    "designationBn" TEXT NOT NULL DEFAULT '',
    "designationEn" TEXT NOT NULL DEFAULT '',
    "photoUrl" TEXT,
    "photoAssetId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "showOnHomepage" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GoverningBoardMember_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdministrativeProfile_positionType_key" ON "AdministrativeProfile"("positionType");
CREATE INDEX "AdministrativeProfile_isActive_showOnHomepage_displayOrder_idx" ON "AdministrativeProfile"("isActive", "showOnHomepage", "displayOrder");
CREATE INDEX "GoverningBoardMember_isActive_showOnHomepage_displayOrder_idx" ON "GoverningBoardMember"("isActive", "showOnHomepage", "displayOrder");

ALTER TABLE "AdministrativeProfile"
ADD CONSTRAINT "AdministrativeProfile_photoAssetId_fkey"
FOREIGN KEY ("photoAssetId") REFERENCES "ImageKitAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "GoverningBoardMember"
ADD CONSTRAINT "GoverningBoardMember_photoAssetId_fkey"
FOREIGN KEY ("photoAssetId") REFERENCES "ImageKitAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "AdministrativeProfile"
  ("id", "positionType", "nameBn", "nameEn", "designationBn", "designationEn", "photoUrl", "messageBn", "messageEn", "isActive", "showOnHomepage", "displayOrder", "updatedAt")
VALUES
  ('administrative-principal', 'PRINCIPAL', 'মাওলানা মাছউল্লাহ মাদানী', 'Mawlana Machhullah Madani', 'অধ্যক্ষ, ঘোড়াডুম্বুর হাফিজিয়া দাখিল মাদরাসা', 'Principal, Ghuradumbur Hafizia Dakhil Madrasah', '/images/principal.jpg', 'শিক্ষার্থী ও অভিভাবকগণ, আমাদের প্রতিষ্ঠানে আপনাদের স্বাগতম। ইসলামী ও আধুনিক শিক্ষার সমন্বয়ে শিক্ষার্থীদের নৈতিক ও ইসলামী মানসিকতায় গড়ে তোলাই আমাদের অঙ্গীকার। অভিজ্ঞ শিক্ষকমণ্ডলীর সার্বিক তত্পরতায় শিক্ষার্থীদের জ্ঞান ও চরিত্র দুটোই সমৃদ্ধ করে তুলছি।', 'Dear students and guardians, welcome to our institution. Our pledge is to shape students with Islamic ethics and modern education combined. With the devoted support of our experienced teachers we are enriching both the knowledge and the character of our students.', true, true, 0, CURRENT_TIMESTAMP),
  ('administrative-vice-principal', 'VICE_PRINCIPAL', 'মাওলানা রফিকুল ইসলাম', 'Mawlana Rafiqul Islam', 'উপাধ্যক্ষ, ঘোড়াডুম্বুর হাফিজিয়া দাখিল মাদরাসা', 'Vice Principal, Ghuradumbur Hafizia Dakhil Madrasah', '/images/vice-principal.jpg', 'শিক্ষার্থীদের সর্বোত্তভাবে উত্তম শিক্ষা, অভিজ্ঞতা ও সামাজিক সম্পর্কের ক্ষেত্র প্রস্তুত করে, আরসা একটি আদর্শ মাদরাসা হিসেবে প্রতিষ্ঠানটি প্রতিষ্ঠা লাভ করে। আমরা শিক্ষার্থীদের উপযোগী করতে প্রতিশ্রুতিবদ্ধ।', 'Preparing our students with the best education, experience and social grounding, the institution was established as an exemplary madrasah. We are committed to making our students truly capable.', true, true, 1, CURRENT_TIMESTAMP)
ON CONFLICT ("positionType") DO NOTHING;
