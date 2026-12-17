import { Router } from "express";
import * as importController from "../controllers/import.controller.js";
import * as matchController from "../controllers/match.controller.js";
import * as offerController from "../controllers/offer.controller.js";
import * as productController from "../controllers/product.controller.js";
import * as storeController from "../controllers/store.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const adminRouter = Router();

// Bu router-dəki hər şey yalnız ADMIN üçündür.
adminRouter.use(requireAuth, requireRole("ADMIN"));

adminRouter.post("/stores", storeController.create);
adminRouter.patch("/stores/:id", storeController.update);
adminRouter.post("/stores/:id/import", importController.run);
adminRouter.post("/products", productController.create);
adminRouter.patch("/products/:id", productController.update);
adminRouter.get("/offers", offerController.list);
adminRouter.get("/matches", matchController.list);
adminRouter.post("/matches/run", matchController.run);
adminRouter.post("/matches/:id", matchController.decide);
adminRouter.get("/match-groups", matchController.groups);
adminRouter.post("/match-groups", matchController.decideGroup);
adminRouter.post("/offers", offerController.create);
adminRouter.patch("/offers/:id/match", offerController.match);
adminRouter.post("/offers/:id/observations", offerController.addObservation);
