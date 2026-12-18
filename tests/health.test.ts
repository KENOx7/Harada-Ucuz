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

it("GET /admin brauzerdə admin səhifəsinə yönləndirir, API yolu qorunur", async () => {
  const page = await request(app).get("/admin");
  expect(page.status).toBe(302);
  expect(page.headers.location).toBe("/admin.html");
  expect((await request(app).get("/admin/offers")).status).toBe(401);
});

it.each(["/mehsul/ankara-bulgur-800qr-26b9e2c0-b2d1-4510-9135-050f6ee8931d", "/sebet", "/endirimler"])("%s təmiz link sayt səhifəsini qaytarır", async (path) => {
  const res = await request(app).get(path);
  expect(res.status).toBe(200);
  expect(res.headers["content-type"]).toMatch(/html/);
  expect(res.text).toContain("Sərfəli Səbət");
});

it("açıq GET sorğular keşlənir, səbət və admin yox", async () => {
  expect((await request(app).get("/products?limit=1")).headers["cache-control"]).toMatch(/s-maxage=120/);
  expect((await request(app).get("/me/baskets")).headers["cache-control"]).toBeUndefined();
});
