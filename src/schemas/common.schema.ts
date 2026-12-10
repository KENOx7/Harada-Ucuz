import { z } from "zod";

export const idParamSchema = z.object({ id: z.uuid() });

// Siyahı endpoint-lərinin ortaq query parametrləri.
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type Pagination = z.infer<typeof paginationSchema>;
