-- CreateEnum
CREATE TYPE "MatchKind" AS ENUM ('AUTO', 'SUGGESTED');

-- CreateEnum
CREATE TYPE "MatchVerdict" AS ENUM ('CORRECT', 'WRONG');

-- AlterTable
ALTER TABLE "StoreOffer" ADD COLUMN     "imageUrl" TEXT;

-- CreateTable
CREATE TABLE "MatchReview" (
    "id" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "otherOfferId" UUID NOT NULL,
    "kind" "MatchKind" NOT NULL,
    "score" INTEGER NOT NULL,
    "verdict" "MatchVerdict",
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMPTZ(3),

    CONSTRAINT "MatchReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MatchReview_verdict_idx" ON "MatchReview"("verdict");

-- CreateIndex
CREATE UNIQUE INDEX "MatchReview_offerId_otherOfferId_key" ON "MatchReview"("offerId", "otherOfferId");

-- AddForeignKey
ALTER TABLE "MatchReview" ADD CONSTRAINT "MatchReview_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "StoreOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchReview" ADD CONSTRAINT "MatchReview_otherOfferId_fkey" FOREIGN KEY ("otherOfferId") REFERENCES "StoreOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
