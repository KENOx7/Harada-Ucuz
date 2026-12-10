import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email());

// bcrypt yalnız ilk 72 baytı oxuyur; "ə" kimi hərflər 2 bayt tutur.
const newPassword = z
  .string()
  .min(8)
  .refine((p) => Buffer.byteLength(p) <= 72, "Parol çox uzundur");

// z.object tanımadığı sahələri atır: body-də göndərilən "role" nəzərə alınmır.
export const registerSchema = z.object({ email, password: newPassword });

export const loginSchema = z.object({ email, password: z.string().min(1).max(200) });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
