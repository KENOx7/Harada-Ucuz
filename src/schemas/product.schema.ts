import { z } from "zod";
import { CATEGORY_SLUGS } from "../services/category.service.js";
import { paginationSchema } from "./common.schema.js";

const text = z.string().trim().min(1).max(200);

export const createProductSchema = z.object({
  name: text,
  brand: text,
  variant: text.nullable().optional(),
  packSize: z.number().int().positive().max(1_000_000),
  packUnit: z.enum(["G", "ML", "EA"]),
  gtin: z.string().regex(/^\d{8,14}$/, "GTIN 8–14 rəqəm olmalıdır").nullable().optional(),
});

export const updateProductSchema = createProductSchema
  .extend({ isActive: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Ən azı bir sahə göndərilməlidir");

export const listProductsSchema = paginationSchema.extend({
  q: text.optional(),
  brand: text.optional(),
  // true → yalnız ən azı iki marketdə olan məhsullar.
  multiStore: z.enum(["true", "false"]).optional(),
  // kateqoriya slug-ı (GET /categories).
  category: z.enum(CATEGORY_SLUGS).optional(),
  // true → yalnız hazırda təzə (48 saat) qiyməti olan məhsullar.
  priced: z.enum(["true", "false"]).optional(),
  // Whitelist: istifadəçi istənilən DB sahəsinə görə sıralaya bilməz.
  sortBy: z.enum(["name", "createdAt", "popular"]).default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ListProductsQuery = z.infer<typeof listProductsSchema>;
