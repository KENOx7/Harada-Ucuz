import type { Request, Response } from "express";
import { idParamSchema } from "../schemas/common.schema.js";
import { importSchema } from "../schemas/ingestion.schema.js";
import * as importService from "../services/import.service.js";

export async function run(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  // Body göndərməmək də olar.
  res.json(await importService.importFromStore(id, importSchema.parse(req.body ?? {})));
}
