import { z } from "zod";

export const createStoreSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Yalnız kiçik hərf, rəqəm və tire").max(50),
  name: z.string().trim().min(1).max(100),
  baseUrl: z.url({ protocol: /^https?$/ }),
});

export const updateStoreSchema = createStoreSchema
  .extend({ isActive: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Ən azı bir sahə göndərilməlidir");

export type CreateStoreInput = z.infer<typeof createStoreSchema>;
export type UpdateStoreInput = z.infer<typeof updateStoreSchema>;
