import type { z } from "zod";
import { registerSchema } from "./auth.schema.js";

// ADMIN üçün email və parol qaydaları register ilə eynidir.
export const adminSeedSchema = registerSchema;

export type AdminSeedInput = z.infer<typeof adminSeedSchema>;
