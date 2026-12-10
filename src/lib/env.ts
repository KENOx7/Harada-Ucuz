import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().positive().default(3000),
  DATA_MODE: z.enum(["live", "demo"]).default("live"),
  JWT_SECRET: z.string().min(32),
  // Brauzerdən API-yə müraciət edə biləcək tək ünvan; boşdursa CORS bağlıdır.
  CORS_ORIGIN: z.url().optional(),
  // Bir IP-dən 15 dəqiqədə /auth sorğularının limiti.
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(20),
});

export const env = envSchema.parse(process.env);
