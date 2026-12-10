import { Router } from "express";
import * as basketController from "../controllers/basket.controller.js";
import { requireAuth } from "../middleware/auth.js";

export const basketRouter = Router();

basketRouter.use(requireAuth);

basketRouter.get("/", basketController.list);
basketRouter.post("/", basketController.create);
basketRouter.get("/:id", basketController.get);
basketRouter.patch("/:id", basketController.rename);
basketRouter.delete("/:id", basketController.remove);
basketRouter.put("/:id/items/:productId", basketController.setItem);
basketRouter.delete("/:id/items/:productId", basketController.removeItem);
basketRouter.get("/:id/compare", basketController.compare);
