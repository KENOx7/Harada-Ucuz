import type { Request, Response } from "express";
import { idParamSchema } from "../schemas/common.schema.js";
import { dealsQuerySchema, priceHistorySchema } from "../schemas/price.schema.js";
import * as priceService from "../services/price.service.js";

export async function product(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  res.json(await priceService.getProductWithPrices(id));
}

export async function history(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  res.json(await priceService.getPriceHistory(id, priceHistorySchema.parse(req.query)));
}

export async function deals(req: Request, res: Response) {
  res.json(await priceService.listDeals(dealsQuerySchema.parse(req.query)));
}
