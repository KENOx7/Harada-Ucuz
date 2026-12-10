import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "./env.js";
import { UnauthorizedError } from "./errors.js";

const payloadSchema = z.object({
  sub: z.uuid(),
  role: z.enum(["USER", "ADMIN"]),
});

export type TokenPayload = z.infer<typeof payloadSchema>;

export function signToken(payload: TokenPayload) {
  return jwt.sign(payload, env.JWT_SECRET, { algorithm: "HS256", expiresIn: "1h" });
}

// İmza, müddət və ya məzmun səhvdirsə 401.
export function verifyToken(token: string): TokenPayload {
  try {
    return payloadSchema.parse(jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }));
  } catch {
    throw new UnauthorizedError("Token etibarsızdır və ya vaxtı bitib");
  }
}
