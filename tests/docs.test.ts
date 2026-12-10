import request from "supertest";
import { expect, it } from "vitest";
import { app } from "../src/app.js";
import { requests } from "../src/docs/examples.js";
import { openApiDocument } from "../src/docs/openapi.js";
import { loginSchema, registerSchema } from "../src/schemas/auth.schema.js";
import { basketSchema, itemSchema } from "../src/schemas/basket.schema.js";
import { importSchema } from "../src/schemas/ingestion.schema.js";
import { createOfferSchema, manualObservationSchema, matchOfferSchema } from "../src/schemas/offer.schema.js";
import { createProductSchema, updateProductSchema } from "../src/schemas/product.schema.js";
import { createStoreSchema, updateStoreSchema } from "../src/schemas/store.schema.js";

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

it.each([
  ["register", registerSchema],
  ["login", loginSchema],
  ["basket", basketSchema],
  ["item", itemSchema],
  ["createStore", createStoreSchema],
  ["updateStore", updateStoreSchema],
  ["import", importSchema],
  ["createProduct", createProductSchema],
  ["updateProduct", updateProductSchema],
  ["createOffer", createOfferSchema],
  ["match", matchOfferSchema],
  ["observation", manualObservationSchema],
] as const)("%s request nümunəsi öz schema-sından keçir", (key, schema) => {
  expect(schema.safeParse(requests[key]).success).toBe(true);
});

it("204-dən başqa hər uğurlu cavabın nümunəsi var", () => {
  for (const [path, methods] of Object.entries(openApiDocument.paths)) {
    for (const [method, op] of Object.entries(methods)) {
      const responses = (op as { responses: Record<string, { content?: unknown }> }).responses;
      const success = Object.keys(responses).find((code) => code.startsWith("2"))!;
      if (success !== "204") expect(responses[success].content, `${method} ${path}`).toBeDefined();
    }
  }
});
