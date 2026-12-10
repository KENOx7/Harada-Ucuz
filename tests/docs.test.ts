import request from "supertest";
import { expect, it } from "vitest";
import { app } from "../src/app.js";
import { openApiDocument } from "../src/docs/openapi.js";

it("GET /docs/ Swagger UI qaytarır", async () => {
  const res = await request(app).get("/docs/");
  expect(res.status).toBe(200);
  expect(res.text).toContain("swagger-ui");
});

// Sənəddəki hər endpoint tətbiqdə həqiqətən mövcud olmalıdır.
const operations = Object.entries(openApiDocument.paths).flatMap(([path, methods]) =>
  Object.keys(methods).map((method) => [method, path] as const),
);

it.each(operations)("sənəddəki %s %s mövcuddur", async (method, path) => {
  const url = path.replace(/\{\w+\}/g, "11111111-1111-4111-8111-111111111111");
  const res = await request(app)[method as "get" | "post" | "put" | "patch" | "delete"](url);
  expect(res.body?.error?.message).not.toBe("Belə bir ünvan yoxdur");
});
