import express from "express";
import { prisma } from "./lib/prisma.js";

export const app = express();

app.use(express.json());

// Readiness: baza cavab vermirsə Express 5 xətanı tutur və 500 qaytarır.
app.get("/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok" });
});
