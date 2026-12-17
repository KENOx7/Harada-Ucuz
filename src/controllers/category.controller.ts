import type { Request, Response } from "express";
import * as productService from "../services/product.service.js";

export async function list(_req: Request, res: Response) {
  res.json({ data: await productService.listCategories() });
}
