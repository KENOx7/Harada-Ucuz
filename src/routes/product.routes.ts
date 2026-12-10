import { Router } from "express";
import * as priceController from "../controllers/price.controller.js";
import * as productController from "../controllers/product.controller.js";

export const productRouter = Router();

productRouter.get("/", productController.list);
productRouter.get("/:id", priceController.product);
productRouter.get("/:id/price-history", priceController.history);
