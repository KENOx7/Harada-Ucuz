import request from "supertest";
import { afterAll, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

afterAll(() => prisma.$disconnect());

it("GET /health baza işləyəndə 200 qaytarır", async () => {
  const res = await request(app).get("/health");
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: "ok" });
});
