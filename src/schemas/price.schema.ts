import { z } from "zod";

const dateTime = z.iso.datetime({ offset: true }).transform((v) => new Date(v));
const MAX_RANGE_MS = 90 * 24 * 60 * 60 * 1000;

// Tarixçə intervalı [from, to): from daxildir, to daxil deyil.
export const priceHistorySchema = z
  .object({ from: dateTime, to: dateTime, storeId: z.uuid().optional() })
  .refine((q) => q.from < q.to, { message: "from to-dan əvvəl olmalıdır", path: ["from"] })
  .refine((q) => q.to.getTime() - q.from.getTime() <= MAX_RANGE_MS, {
    message: "Interval ən çox 90 gün ola bilər",
    path: ["to"],
  });

export type PriceHistoryQuery = z.infer<typeof priceHistorySchema>;
