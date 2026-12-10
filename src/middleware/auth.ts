import type { RequestHandler } from "express";
import { ForbiddenError, UnauthorizedError } from "../lib/errors.js";
import { verifyToken, type TokenPayload } from "../lib/jwt.js";

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

// "Authorization: Bearer <token>" yoxlayır və req.user-i doldurur.
export const requireAuth: RequestHandler = (req, _res, next) => {
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
  if (scheme !== "Bearer" || !token) throw new UnauthorizedError();
  req.user = verifyToken(token);
  next();
};

// requireAuth-dan sonra istifadə olunur.
export function requireRole(role: TokenPayload["role"]): RequestHandler {
  return (req, _res, next) => {
    if (req.user!.role !== role) throw new ForbiddenError();
    next();
  };
}
