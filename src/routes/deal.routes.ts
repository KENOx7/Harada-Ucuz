import { Router } from "express";
import * as priceController from "../controllers/price.controller.js";

export const dealRouter = Router();

dealRouter.get("/", priceController.deals);
