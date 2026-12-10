import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./lib/env.js";
import { prisma } from "./lib/prisma.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { authRouter } from "./routes/auth.routes.js";

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN ?? false }));
app.use(express.json({ limit: "100kb" }));

// Readiness: baza cavab vermirsə Express 5 xətanı tutur və 500 qaytarır.
app.get("/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok" });
});

app.use("/auth", authRouter);

// Bu ikisi həmişə sonda olmalıdır.
app.use(notFoundHandler);
app.use(errorHandler);
