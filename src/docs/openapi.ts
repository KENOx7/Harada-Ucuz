import { z } from "zod";
import { loginSchema, registerSchema } from "../schemas/auth.schema.js";
import { basketSchema, itemSchema } from "../schemas/basket.schema.js";
import { importSchema } from "../schemas/ingestion.schema.js";
import { createOfferSchema, manualObservationSchema, matchOfferSchema } from "../schemas/offer.schema.js";
import { createProductSchema, updateProductSchema } from "../schemas/product.schema.js";
import { createStoreSchema, updateStoreSchema } from "../schemas/store.schema.js";

// Request body-lər birbaşa Zod schema-larından yaranır ki, sənəd koddan geri qalmasın.
const body = (schema: z.ZodType) => ({
  required: true,
  content: {
    "application/json": {
      schema: z.toJSONSchema(schema, { io: "input", unrepresentable: "any", target: "openapi-3.0" }),
    },
  },
});

const query = (name: string, schema: object, required = false, description?: string) => ({
  name,
  in: "query",
  required,
  description,
  schema,
});

const pathParam = (name: string) => ({
  name,
  in: "path",
  required: true,
  schema: { type: "string", format: "uuid" },
});

const id = pathParam("id");
const text = { type: "string" };
const dateTime = { type: "string", format: "date-time" };
const page = [
  query("page", { type: "integer", minimum: 1, default: 1 }),
  query("limit", { type: "integer", minimum: 1, maximum: 100, default: 20 }),
];

type Options = {
  parameters?: object[];
  requestBody?: object;
  status?: number;
  errors?: number[];
  access?: "public" | "user" | "admin";
};

const errorText: Record<number, string> = {
  400: "Daxil edilən məlumat səhvdir",
  401: "Giriş tələb olunur",
  403: "İcazə yoxdur",
  404: "Tapılmadı",
  409: "Konflikt (təkrar qeyd və ya adapter yoxdur)",
  429: "Çox sayda sorğu",
};

function operation(tag: string, summary: string, options: Options = {}) {
  const { parameters, requestBody, status = 200, errors = [], access = "public" } = options;
  const allErrors = [...errors, ...(access === "public" ? [] : [401]), ...(access === "admin" ? [403] : [])];

  return {
    tags: [tag],
    summary,
    parameters,
    requestBody,
    security: access === "public" ? [] : [{ bearerAuth: [] }],
    responses: {
      [status]: { description: "Uğurlu" },
      ...Object.fromEntries(
        allErrors.map((code) => [
          code,
          {
            description: errorText[code],
            content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
          },
        ]),
      ),
    },
  };
}

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Sərfəli Səbət API",
    version: "0.1.0",
    description:
      "Supermarket qiymətlərinin və səbətin müqayisəsi. Çatdırılma, yol xərci və şərtli (kart/üzv) qiymətlər hesaba daxil deyil.",
  },
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: { code: text, message: text, details: { type: "array", items: { type: "object" } } },
          },
        },
      },
    },
  },
  paths: {
    "/health": { get: operation("Sistem", "API və baza işləyirmi") },
    "/auth/register": {
      post: operation("Auth", "Qeydiyyat (həmişə USER)", {
        requestBody: body(registerSchema),
        status: 201,
        errors: [400, 409, 429],
      }),
    },
    "/auth/login": {
      post: operation("Auth", "Giriş, JWT qaytarır", {
        requestBody: body(loginSchema),
        errors: [400, 401, 429],
      }),
    },
    "/stores": { get: operation("Kataloq", "Aktiv marketlər") },
    "/products": {
      get: operation("Kataloq", "Məhsul siyahısı", {
        parameters: [
          query("q", text, false, "Adda axtarış"),
          query("brand", text),
          ...page,
          query("sortBy", { type: "string", enum: ["name", "createdAt"], default: "name" }),
          query("order", { type: "string", enum: ["asc", "desc"], default: "asc" }),
        ],
        errors: [400],
      }),
    },
    "/products/{id}": {
      get: operation("Kataloq", "Məhsul, cari qiymətlər və minimum", { parameters: [id], errors: [400, 404] }),
    },
    "/products/{id}/price-history": {
      get: operation("Qiymətlər", "Qiymət tarixçəsi [from, to), ən çox 90 gün", {
        parameters: [id, query("from", dateTime, true), query("to", dateTime, true), query("storeId", text)],
        errors: [400, 404],
      }),
    },
    "/deals": { get: operation("Qiymətlər", "Cari şərtsiz endirimlər", { parameters: page, errors: [400] }) },
    "/me/baskets": {
      get: operation("Səbət", "Öz səbətlərim", { access: "user" }),
      post: operation("Səbət", "Səbət yarat", {
        access: "user",
        requestBody: body(basketSchema),
        status: 201,
        errors: [400],
      }),
    },
    "/me/baskets/{id}": {
      get: operation("Səbət", "Səbət və məhsulları", { access: "user", parameters: [id], errors: [400, 404] }),
      patch: operation("Səbət", "Adını dəyiş", {
        access: "user",
        parameters: [id],
        requestBody: body(basketSchema),
        errors: [400, 404],
      }),
      delete: operation("Səbət", "Səbəti sil", {
        access: "user",
        parameters: [id],
        status: 204,
        errors: [400, 404],
      }),
    },
    "/me/baskets/{id}/items/{productId}": {
      put: operation("Səbət", "Məhsulun miqdarını təyin et (1–100)", {
        access: "user",
        parameters: [id, pathParam("productId")],
        requestBody: body(itemSchema),
        errors: [400, 404],
      }),
      delete: operation("Səbət", "Məhsulu səbətdən çıxar", {
        access: "user",
        parameters: [id, pathParam("productId")],
        status: 204,
        errors: [400, 404],
      }),
    },
    "/me/baskets/{id}/compare": {
      get: operation("Səbət", "Bir marketdən vs bölərək müqayisə", {
        access: "user",
        parameters: [id],
        errors: [400, 404],
      }),
    },
    "/admin/stores": {
      post: operation("Admin", "Market yarat", {
        access: "admin",
        requestBody: body(createStoreSchema),
        status: 201,
        errors: [400, 409],
      }),
    },
    "/admin/stores/{id}": {
      patch: operation("Admin", "Marketi redaktə et / deaktiv et", {
        access: "admin",
        parameters: [id],
        requestBody: body(updateStoreSchema),
        errors: [400, 404, 409],
      }),
    },
    "/admin/stores/{id}/import": {
      post: operation("Admin", "Təsdiqlənmiş adapterdən import (hazırda real adapter yoxdur)", {
        access: "admin",
        parameters: [id],
        requestBody: { ...body(importSchema), required: false },
        errors: [400, 404, 409],
      }),
    },
    "/admin/products": {
      post: operation("Admin", "Məhsul yarat", {
        access: "admin",
        requestBody: body(createProductSchema),
        status: 201,
        errors: [400, 409],
      }),
    },
    "/admin/products/{id}": {
      patch: operation("Admin", "Məhsulu redaktə et / deaktiv et", {
        access: "admin",
        parameters: [id],
        requestBody: body(updateProductSchema),
        errors: [400, 404, 409],
      }),
    },
    "/admin/offers": {
      get: operation("Admin", "Offer siyahısı", {
        access: "admin",
        parameters: [query("unmatched", { type: "string", enum: ["true", "false"] }), ...page],
        errors: [400],
      }),
      post: operation("Admin", "Offer-i əl ilə yarat", {
        access: "admin",
        requestBody: body(createOfferSchema),
        status: 201,
        errors: [400, 404, 409],
      }),
    },
    "/admin/offers/{id}/match": {
      patch: operation("Admin", "Offer-i məhsula bağla", {
        access: "admin",
        parameters: [id],
        requestBody: body(matchOfferSchema),
        errors: [400, 404],
      }),
    },
    "/admin/offers/{id}/observations": {
      post: operation("Admin", "Manual qiymət əlavə et", {
        access: "admin",
        parameters: [id],
        requestBody: body(manualObservationSchema),
        status: 201,
        errors: [400, 404, 409],
      }),
    },
  },
};
