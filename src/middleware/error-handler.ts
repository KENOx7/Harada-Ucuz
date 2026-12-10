import type { ErrorRequestHandler, RequestHandler } from "express";
import { z } from "zod";
import { AppError, NotFoundError } from "../lib/errors.js";

// Vahid xəta formatı: { error: { code, message, details? } }
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof z.ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Daxil edilən məlumat səhvdir", details } });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }

  // express.json() xətaları (səhv JSON, çox böyük body) 4xx status ilə gəlir.
  if (typeof err?.status === "number" && err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: { code: "BAD_REQUEST", message: "Sorğu oxuna bilmədi" } });
    return;
  }

  // Gözlənilməz xəta: detallar yalnız loga yazılır, istifadəçiyə göstərilmir.
  console.error(err);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Daxili server xətası" } });
};

export const notFoundHandler: RequestHandler = () => {
  throw new NotFoundError("Belə bir ünvan yoxdur");
};
