import type { Request, Response } from "express";
import { idParamSchema, paginationSchema } from "../schemas/common.schema.js";
import { groupDecisionSchema, listMatchesSchema, verdictSchema } from "../schemas/match.schema.js";
import { runAutoMatch } from "../services/auto-match.service.js";
import * as reviewService from "../services/match-review.service.js";

export async function list(req: Request, res: Response) {
  res.json(await reviewService.listMatches(listMatchesSchema.parse(req.query)));
}

export async function decide(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  res.json(await reviewService.decideMatch(id, verdictSchema.parse(req.body)));
}

export async function groups(req: Request, res: Response) {
  res.json(await reviewService.listMatchGroups(paginationSchema.parse(req.query)));
}

export async function decideGroup(req: Request, res: Response) {
  res.json(await reviewService.decideMatchGroup(groupDecisionSchema.parse(req.body)));
}

export async function run(_req: Request, res: Response) {
  res.json(await runAutoMatch());
}
