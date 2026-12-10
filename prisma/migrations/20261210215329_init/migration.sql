-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "PackUnit" AS ENUM ('G', 'ML', 'EA');

-- CreateEnum
CREATE TYPE "Channel" AS ENUM ('WEB', 'PDF', 'MANUAL', 'THIRD_PARTY');

-- CreateEnum
CREATE TYPE "Availability" AS ENUM ('IN_STOCK', 'OUT_OF_STOCK', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "Provenance" AS ENUM ('LIVE', 'MANUAL', 'FIXTURE');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Store" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "baseUrl" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Store_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "variant" TEXT,
    "packSize" INTEGER NOT NULL,
    "packUnit" "PackUnit" NOT NULL,
    "gtin" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreOffer" (
    "id" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "productId" UUID,
    "sourceKey" TEXT NOT NULL,
    "rawName" TEXT NOT NULL,
    "rawBrand" TEXT,
    "rawGtin" TEXT,
    "rawSize" TEXT,
    "sourceUrl" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StoreOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceObservation" (
    "id" UUID NOT NULL,
    "offerId" UUID NOT NULL,
    "currentPrice" DECIMAL(10,2) NOT NULL,
    "oldPrice" DECIMAL(10,2),
    "discountCondition" TEXT,
    "availability" "Availability" NOT NULL,
    "observedAt" TIMESTAMPTZ(3) NOT NULL,
    "sampleHour" TIMESTAMPTZ(3) NOT NULL,
    "validFrom" TIMESTAMPTZ(3),
    "validTo" TIMESTAMPTZ(3),
    "provenance" "Provenance" NOT NULL,

    CONSTRAINT "PriceObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Basket" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Basket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BasketItem" (
    "basketId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "BasketItem_pkey" PRIMARY KEY ("basketId","productId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Store_slug_key" ON "Store"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Product_gtin_key" ON "Product"("gtin");

-- CreateIndex
CREATE INDEX "StoreOffer_productId_idx" ON "StoreOffer"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "StoreOffer_storeId_channel_sourceKey_key" ON "StoreOffer"("storeId", "channel", "sourceKey");

-- CreateIndex
CREATE INDEX "PriceObservation_offerId_observedAt_idx" ON "PriceObservation"("offerId", "observedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PriceObservation_offerId_sampleHour_key" ON "PriceObservation"("offerId", "sampleHour");

-- CreateIndex
CREATE INDEX "Basket_userId_idx" ON "Basket"("userId");

-- AddForeignKey
ALTER TABLE "StoreOffer" ADD CONSTRAINT "StoreOffer_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreOffer" ADD CONSTRAINT "StoreOffer_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceObservation" ADD CONSTRAINT "PriceObservation_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "StoreOffer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Basket" ADD CONSTRAINT "Basket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BasketItem" ADD CONSTRAINT "BasketItem_basketId_fkey" FOREIGN KEY ("basketId") REFERENCES "Basket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BasketItem" ADD CONSTRAINT "BasketItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma schema CHECK yaza bilmir, ona görə əl ilə əlavə edilib.
ALTER TABLE "Product" ADD CONSTRAINT "Product_packSize_positive" CHECK ("packSize" > 0);
ALTER TABLE "PriceObservation" ADD CONSTRAINT "PriceObservation_currentPrice_positive" CHECK ("currentPrice" > 0);
ALTER TABLE "PriceObservation" ADD CONSTRAINT "PriceObservation_oldPrice_greater" CHECK ("oldPrice" IS NULL OR "oldPrice" > "currentPrice");
ALTER TABLE "BasketItem" ADD CONSTRAINT "BasketItem_quantity_range" CHECK ("quantity" BETWEEN 1 AND 100);
