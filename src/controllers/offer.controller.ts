import type { Request, Response } from "express";
import { idParamSchema } from "../schemas/common.schema.js";
import {
  createOfferSchema,
  listOffersSchema,
  manualObservationSchema,
  matchOfferSchema,
} from "../schemas/offer.schema.js";
import * as offerService from "../services/offer.service.js";

export async function list(req: Request, res: Response) {
  res.json(await offerService.listOffers(listOffersSchema.parse(req.query)));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await offerService.createOffer(createOfferSchema.parse(req.body)));
}

export async function match(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  const { productId } = matchOfferSchema.parse(req.body);
  res.json(await offerService.matchOffer(id, productId));
}

export async function addObservation(req: Request, res: Response) {
  const { id } = idParamSchema.parse(req.params);
  const input = manualObservationSchema.parse(req.body);
  res.status(201).json(await offerService.addManualObservation(id, input));
}
