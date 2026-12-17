import { z } from "zod";
import { Prisma } from "../lib/prisma.js";

const text = z.string().trim().min(1).max(200);

// "2.49" və ya "2,49" → Decimal. number qəbul edilmir ki, Float yuvarlaqlaşdırması olmasın.
const price = z
  .string()
  .trim()
  .regex(/^\d{1,8}([.,]\d{1,2})?$/, "Qiymət formatı səhvdir")
  .transform((v) => new Prisma.Decimal(v.replace(",", ".")))
  .refine((d) => d.gt(0), "Qiymət müsbət olmalıdır");

const dateTime = z.iso.datetime({ offset: true }).transform((v) => new Date(v));

// Hər adapterin qaytardığı təklif bu formaya uyğun olmalıdır.
export const normalizedOfferSchema = z
  .object({
    sourceKey: text,
    rawName: text,
    rawBrand: text.optional(),
    rawGtin: text.optional(),
    rawSize: text.optional(),
    sourceUrl: z.url({ protocol: /^https$/ }),
    imageUrl: z.url({ protocol: /^https$/ }).max(500).optional(),
    currentPrice: price,
    oldPrice: price.optional(),
    discountCondition: text.optional(),
    // Mənbə stoku göstərmirsə adapter UNKNOWN yazmalıdır.
    availability: z.enum(["IN_STOCK", "OUT_OF_STOCK", "UNKNOWN"]),
    validFrom: dateTime.optional(),
    validTo: dateTime.optional(),
  })
  .refine((o) => !o.oldPrice || o.oldPrice.gt(o.currentPrice), {
    message: "oldPrice currentPrice-dən böyük olmalıdır",
    path: ["oldPrice"],
  })
  .refine((o) => !o.validFrom || !o.validTo || o.validFrom < o.validTo, {
    message: "validTo validFrom-dan sonra olmalıdır",
    path: ["validTo"],
  });

// strictObject: istifadəçi URL və ya başqa sahə göndərə bilməz.
export const importSchema = z.strictObject({
  maxItems: z.number().int().min(1).max(500).default(100),
});

export type NormalizedOffer = z.infer<typeof normalizedOfferSchema>;
export type ImportInput = z.infer<typeof importSchema>;
