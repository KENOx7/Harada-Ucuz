import { z } from "zod";

export const basketSchema = z.object({ name: z.string().trim().min(1).max(100) });

export const itemParamsSchema = z.object({ id: z.uuid(), productId: z.uuid() });

export const itemSchema = z.object({ quantity: z.number().int().min(1).max(100) });

export type BasketInput = z.infer<typeof basketSchema>;
