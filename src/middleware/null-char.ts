import type { RequestHandler } from "express";
import { AppError } from "../lib/errors.js";

// PostgreSQL mətndə null simvolunu (\0) saxlaya bilmir. Burada rədd etməsək,
// sorğu bazaya çatıb 500 xətası verir.
export const rejectNullCharInUrl: RequestHandler = (req, _res, next) => {
  if (req.originalUrl.includes("%00")) {
    throw new AppError(400, "BAD_REQUEST", "Sorğuda icazəsiz simvol var");
  }
  next();
};

// express.json() üçün: xəta atılanda cavab avtomatik 400 olur.
export function rejectNullCharInJson(_key: string, value: unknown) {
  if (typeof value === "string" && value.includes("\0")) {
    throw new SyntaxError("null simvolu");
  }
  return value;
}
