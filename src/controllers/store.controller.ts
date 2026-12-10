import type { Request, Response } from "express";
import { idParamSchema } from "../schemas/common.schema.js";
import { createStoreSchema, updateStoreSchema } from "../schemas/store.schema.js";
import * as storeService from "../services/store.service.js";

export async function list(_req: Request, res: Response) {
  res.json(await storeService.listActiveStores());
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await storeService.createStore(createStoreSchema.parse(req.body)));
}

export async function update(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  res.json(await storeService.updateStore(id, updateStoreSchema.parse(req.body)));
}
