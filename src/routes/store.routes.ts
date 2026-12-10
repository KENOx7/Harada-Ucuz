import { Router } from "express";
import * as storeController from "../controllers/store.controller.js";

export const storeRouter = Router();

storeRouter.get("/", storeController.list);
