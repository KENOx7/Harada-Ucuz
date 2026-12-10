import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { env } from "../lib/env.js";
import { createAuthLimiter } from "../middleware/rate-limit.js";

export const authRouter = Router();

authRouter.use(createAuthLimiter(env.AUTH_RATE_LIMIT));
authRouter.post("/register", authController.register);
authRouter.post("/login", authController.login);
