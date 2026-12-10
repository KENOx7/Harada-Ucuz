import { z } from "zod";
import { paginationSchema } from "./common.schema.js";

// Pul string kimi gəlir ki, Float yuvarlaqlaşdırması olmasın. Müsbət, maksimum 2 onluq.
const price = z
  .string()
  .regex(/^\d{1,8}(\.\d{1,2})?$/, 'Qiymət "2.50" formatında olmalıdır')
  .refine((v) => Number(v) > 0, "Qiymət müsbət olmalıdır");

const dateTime = z.iso.datetime({ offset: true }).transform((v) => new Date(v));

export const listOffersSchema = paginationSchema.extend({
  unmatched: z.enum(["true", "false"]).optional(),
});

const text = z.string().trim().min(1).max(200);

export const createOfferSchema = z.object({
  storeId: z.uuid(),
  productId: z.uuid().optional(),
  sourceKey: text,
  rawName: text,
  rawBrand: text.optional(),
  rawGtin: text.optional(),
  rawSize: text.optional(),
  sourceUrl: z.url({ protocol: /^https?$/ }),
  channel: z.enum(["WEB", "PDF", "MANUAL", "THIRD_PARTY"]),
});

export const matchOfferSchema = z.object({ productId: z.uuid() });

export const manualObservationSchema = z
  .object({
    currentPrice: price,
    oldPrice: price.optional(),
    discountCondition: z.string().trim().min(1).max(200).optional(),
    availability: z.enum(["IN_STOCK", "OUT_OF_STOCK", "UNKNOWN"]),
    observedAt: dateTime
      .refine((d) => d.getTime() <= Date.now(), "Gələcək tarix ola bilməz")
      .optional(),
    validFrom: dateTime.optional(),
    validTo: dateTime.optional(),
  })
  .refine((o) => !o.oldPrice || Number(o.oldPrice) > Number(o.currentPrice), {
    message: "oldPrice currentPrice-dən böyük olmalıdır",
    path: ["oldPrice"],
  })
  .refine((o) => !o.validFrom || !o.validTo || o.validFrom < o.validTo, {
    message: "validTo validFrom-dan sonra olmalıdır",
    path: ["validTo"],
  });

export type ListOffersQuery = z.infer<typeof listOffersSchema>;
export type CreateOfferInput = z.infer<typeof createOfferSchema>;
export type ManualObservationInput = z.infer<typeof manualObservationSchema>;
