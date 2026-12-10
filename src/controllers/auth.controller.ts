import type { Request, Response } from "express";
import { loginSchema, registerSchema } from "../schemas/auth.schema.js";
import * as authService from "../services/auth.service.js";

export async function register(req: Request, res: Response) {
  const user = await authService.register(registerSchema.parse(req.body));
  res.status(201).json(user);
}

export async function login(req: Request, res: Response) {
  res.json(await authService.login(loginSchema.parse(req.body)));
}
