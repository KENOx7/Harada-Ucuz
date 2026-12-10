import type { Request, Response } from "express";
import { basketSchema, itemParamsSchema, itemSchema } from "../schemas/basket.schema.js";
import { idParamSchema } from "../schemas/common.schema.js";
import * as basketService from "../services/basket.service.js";
import { compareBasket } from "../services/compare.service.js";

export async function list(req: Request, res: Response) {
  res.json(await basketService.listBaskets(req.user!.sub));
}

export async function create(req: Request, res: Response) {
  const input = basketSchema.parse(req.body);
  res.status(201).json(await basketService.createBasket(req.user!.sub, input));
}

export async function get(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  res.json(await basketService.getBasket(req.user!.sub, id));
}

export async function rename(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  const input = basketSchema.parse(req.body);
  res.json(await basketService.renameBasket(req.user!.sub, id, input));
}

export async function remove(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  await basketService.deleteBasket(req.user!.sub, id);
  res.status(204).end();
}

export async function setItem(req: Request, res: Response) {
  const { id, productId } = itemParamsSchema.parse(req.params);
  const { quantity } = itemSchema.parse(req.body);
  res.json(await basketService.setItem(req.user!.sub, id, productId, quantity));
}

export async function removeItem(req: Request, res: Response) {
  const { id, productId } = itemParamsSchema.parse(req.params);
  await basketService.removeItem(req.user!.sub, id, productId);
  res.status(204).end();
}

export async function compare(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  res.json(await compareBasket(req.user!.sub, id));
}
