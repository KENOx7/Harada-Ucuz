-- AlterTable
ALTER TABLE "StoreOffer" ADD COLUMN     "ignoredAt" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX "StoreOffer_storeId_ignoredAt_idx" ON "StoreOffer"("storeId", "ignoredAt");
