import { z } from "zod";
import { paginationSchema } from "./common.schema.js";

export const listMatchesSchema = paginationSchema.extend({
  status: z.enum(["pending", "correct", "wrong"]).default("pending"),
  kind: z.enum(["AUTO", "SUGGESTED"]).optional(),
});

export const verdictSchema = z.object({
  verdict: z.enum(["CORRECT", "WRONG"]),
  note: z.string().trim().max(500).optional(),
});

// productIds: ADMIN-in "bunlar eyni maldır" dedikləri. Boş siyahı = hamısı fərqlidir.
export const groupDecisionSchema = z.object({
  reviewIds: z.array(z.uuid()).min(1).max(500),
  productIds: z
    .array(z.uuid())
    .max(500)
    .refine((ids) => new Set(ids).size !== 1, "Ya ən azı 2 məhsul seçin, ya da heç birini"),
});

export type GroupDecisionInput = z.infer<typeof groupDecisionSchema>;
export type ListMatchesQuery = z.infer<typeof listMatchesSchema>;
export type VerdictInput = z.infer<typeof verdictSchema>;
