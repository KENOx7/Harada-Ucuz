import { rateLimit } from "express-rate-limit";

// Parol sınama hücumlarını yavaşladır.
export function createAuthLimiter(limit: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code: "TOO_MANY_REQUESTS", message: "Çox sayda sorğu, bir az sonra yenidən yoxla" } },
  });
}
