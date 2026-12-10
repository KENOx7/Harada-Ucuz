import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().positive().default(3000),
  DATA_MODE: z.enum(["live", "demo"]).default("live"),
});

export const env = envSchema.parse(process.env);
