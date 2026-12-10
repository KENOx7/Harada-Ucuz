import type { Request, Response } from "express";
import { idParamSchema } from "../schemas/common.schema.js";
import {
  createProductSchema,
  listProductsSchema,
  updateProductSchema,
} from "../schemas/product.schema.js";
import * as productService from "../services/product.service.js";

export async function list(req: Request, res: Response) {
  res.json(await productService.listProducts(listProductsSchema.parse(req.query)));
}

export async function get(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  res.json(await productService.getActiveProduct(id));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await productService.createProduct(createProductSchema.parse(req.body)));
}

export async function update(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  res.json(await productService.updateProduct(id, updateProductSchema.parse(req.body)));
}
