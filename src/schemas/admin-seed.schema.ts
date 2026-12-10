import { z } from "zod";

export const adminSeedSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  // bcrypt yalnız ilk 72 baytı oxuyur.
  password: z.string().min(8).max(72),
});

export type AdminSeedInput = z.infer<typeof adminSeedSchema>;
