import { z } from "zod";
import { CATEGORY_SLUGS } from "../services/category.service.js";
import { loginSchema, registerSchema } from "../schemas/auth.schema.js";
import { basketSchema, itemSchema } from "../schemas/basket.schema.js";
import { importSchema } from "../schemas/ingestion.schema.js";
import { groupDecisionSchema, verdictSchema } from "../schemas/match.schema.js";
import { createOfferSchema, manualObservationSchema, matchOfferSchema } from "../schemas/offer.schema.js";
import { createProductSchema, updateProductSchema } from "../schemas/product.schema.js";
import { createStoreSchema, updateStoreSchema } from "../schemas/store.schema.js";
import { requests, responses } from "./examples.js";

// Request body-lər birbaşa Zod schema-larından yaranır ki, sənəd koddan geri qalmasın.
const body = (schema: z.ZodType, example: object) => ({
  required: true,
  content: {
    "application/json": {
      schema: z.toJSONSchema(schema, { io: "input", unrepresentable: "any", target: "openapi-3.0" }),
      example,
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
  description: "UUID: əvvəlki cavabdakı id-ni bura kopyala",
  schema: { type: "string", format: "uuid" },
});

const id = pathParam("id");
const text = { type: "string" };
const dateTime = { type: "string", format: "date-time" };
// Tarixçə üçün hazır interval: son 30 gün (server işə düşən andan).
const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const page = [
  query("page", { type: "integer", minimum: 1, default: 1 }),
  query("limit", { type: "integer", minimum: 1, maximum: 100, default: 20 }),
];

type Options = {
  description?: string;
  parameters?: object[];
  requestBody?: object;
  status?: number;
  errors?: number[];
  access?: "public" | "user" | "admin";
  // Uğurlu cavab nümunəsi (204-də body yoxdur).
  example?: unknown;
};

const errorText: Record<number, string> = {
  400: "Daxil edilən məlumat səhvdir",
  401: "Giriş tələb olunur",
  403: "İcazə yoxdur",
  404: "Tapılmadı",
  409: "Konflikt (təkrar qeyd və ya adapter yoxdur)",
  429: "Çox sayda sorğu",
  500: "Daxili server xətası",
};

function operation(tag: string, summary: string, options: Options = {}) {
  const { description, parameters, requestBody, status = 200, errors = [], access = "public", example } = options;
  const allErrors = [...errors, ...(access === "public" ? [] : [401]), ...(access === "admin" ? [403] : [])];

  return {
    tags: [tag],
    summary,
    description,
    parameters,
    requestBody,
    security: access === "public" ? [] : [{ bearerAuth: [] }],
    responses: {
      [status]: example
        ? { description: "Uğurlu", content: { "application/json": { example } } }
        : { description: "Uğurlu, cavab boşdur" },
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
      "Supermarket qiymətlərinin və səbətin müqayisəsi. Çatdırılma, yol xərci və şərtli (kart/üzv) qiymətlər hesaba daxil deyil.\n\n" +
      "**Giriş:** `POST /auth/login` ilə token al, **Authorize** düyməsinə yapışdır (1 saat etibarlıdır). " +
      "`/me/*` istənilən daxil olmuş istifadəçi, `/admin/*` yalnız ADMIN üçündür.\n\n" +
      "Xətalar həmişə `{ error: { code, message, details? } }` formatındadır. Nümunələrdəki data uydurmadır.",
  },
  tags: [
    { name: "Sistem", description: "API və bazanın vəziyyəti" },
    { name: "Kataloq", description: "Hamıya açıq: market, kateqoriya, məhsul və cari qiymətlər" },
    { name: "Qiymətlər", description: "Hamıya açıq: endirimlər və qiymət tarixçəsi" },
    { name: "Auth", description: "Qeydiyyat və giriş (bcrypt + JWT)" },
    { name: "Səbət", description: "Token lazımdır. Hər kəs yalnız öz səbətini görür" },
    { name: "Admin", description: "Yalnız ADMIN rolu. USER üçün 403" },
  ],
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
    "/health": { get: operation("Sistem", "API və baza işləyirmi", { errors: [500], example: responses.health }) },
    "/auth/register": {
      post: operation("Auth", "Qeydiyyat (həmişə USER)", { description: "Body-də `role: ADMIN` göndərilsə də nəzərə alınmır. Parol bcrypt ilə hash olunur və cavabda heç vaxt qaytarılmır. Eyni email ikinci dəfə: 409.", example: responses.user,
        requestBody: body(registerSchema, requests.register),
        status: 201,
        errors: [400, 409, 429],
      }),
    },
    "/auth/login": {
      post: operation("Auth", "Giriş, JWT qaytarır", { description: "Token 1 saat etibarlıdır. Səhv email və səhv parol eyni cavabı verir ki, hansı email-in qeydiyyatda olduğu bilinməsin.", example: responses.token,
        requestBody: body(loginSchema, requests.login),
        errors: [400, 401, 429],
      }),
    },
    "/stores": { get: operation("Kataloq", "Aktiv marketlər", { example: responses.stores }) },
    "/categories": { get: operation("Kataloq", "Kateqoriyalar və hazırda qiyməti olan məhsul sayı", { example: responses.categories }) },
    "/products": {
      get: operation("Kataloq", "Məhsul siyahısı", { description: "Axtarış, filtr, sıralama və səhifələmə. `limit` ən çox 100-dür, `sortBy` yalnız icazəli dəyərləri qəbul edir.", example: responses.products,
        parameters: [
          query("q", { type: "string", example: "sultan düyü" }, false, "Adda axtarış"),
          query("brand", text),
          query("multiStore", { type: "string", enum: ["true", "false"] }, false, "Yalnız 2+ marketdə olanlar"),
          query("category", { type: "string", enum: [...CATEGORY_SLUGS] }, false, "Kateqoriya (GET /categories)"),
          query("priced", { type: "string", enum: ["true", "false"] }, false, "Yalnız hazırda təzə qiyməti olanlar"),
          ...page,
          query("sortBy", { type: "string", enum: ["name", "createdAt", "popular"], default: "name" }, false, "popular: marketlərin sayı, sonra səbətlərdə olma sayı (order=desc ilə)"),
          query("order", { type: "string", enum: ["asc", "desc"], default: "asc" }),
        ],
        errors: [400],
      }),
    },
    "/products/{id}": {
      get: operation("Kataloq", "Məhsul, cari qiymətlər və minimum", { description: "Hər marketin yalnız son, 48 saatdan təzə, şərtsiz və stokda olan (və ya stoku bilinməyən) qiyməti sayılır. Bərabər minimumda bütün marketlər qaytarılır.", example: responses.productWithPrices, parameters: [id], errors: [400, 404] }),
    },
    "/products/{id}/price-history": {
      get: operation("Qiymətlər", "Qiymət tarixçəsi [from, to), ən çox 90 gün", { description: "Köhnədən yeniyə sıralanır. Tərs interval və ya 90 gündən çox: 400. Məhsul deaktiv olsa da tarixçə qalır.", example: responses.history,
        parameters: [id, query("from", { ...dateTime, example: daysFromNow(-30) }, true, "Daxildir"), query("to", { ...dateTime, example: daysFromNow(1) }, true, "Daxil deyil"), query("storeId", text)],
        errors: [400, 404],
      }),
    },
    "/deals": { get: operation("Qiymətlər", "Cari şərtsiz endirimlər", { description: "Yalnız köhnə qiyməti olan cari təkliflər. Kart və ya üzvlük şərti olanlar daxil deyil.", example: responses.deals, parameters: [...page, query("minDiscount", { type: "integer", minimum: 1, maximum: 95 }, false, "Ən azı bu qədər faiz endirim"), query("store", { type: "string", example: "bravo" }, false, "Yalnız bu marketin endirimləri (slug)")], errors: [400] }) },
    "/me/baskets": {
      get: operation("Səbət", "Öz səbətlərim", { example: responses.baskets, access: "user" }),
      post: operation("Səbət", "Səbət yarat", { example: responses.basket,
        access: "user",
        requestBody: body(basketSchema, requests.basket),
        status: 201,
        errors: [400],
      }),
    },
    "/me/baskets/{id}": {
      get: operation("Səbət", "Səbət və məhsulları", { description: "Sahiblik baza sorğusunda yoxlanır: başqasının səbəti 403 yox, 404 qaytarır.", example: responses.basketWithItems, access: "user", parameters: [id], errors: [400, 404] }),
      patch: operation("Səbət", "Adını dəyiş", { example: responses.basketWithItems,
        access: "user",
        parameters: [id],
        requestBody: body(basketSchema, requests.basket),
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
      put: operation("Səbət", "Məhsulun miqdarını təyin et (1–100)", { description: "Idempotent: eyni sorğu təkrar göndəriləndə ikinci sətir yaranmır. Çəkili malda miqdar = kq sayı.", example: responses.item,
        access: "user",
        parameters: [id, pathParam("productId")],
        requestBody: body(itemSchema, requests.item),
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
      get: operation("Səbət", "Bir marketdən vs bölərək müqayisə", { description: "`fullStore`: hər şeyi bir marketdən almaq (malı çatmayan marketdə `total: null` və `missingItems`). `split`: hər malı ən ucuz marketdən almaq. Boş səbət: 400.", example: responses.compare,
        access: "user",
        parameters: [id],
        errors: [400, 404],
      }),
    },
    "/admin/stores": {
      post: operation("Admin", "Market yarat", { example: responses.store,
        access: "admin",
        requestBody: body(createStoreSchema, requests.createStore),
        status: 201,
        errors: [400, 409],
      }),
    },
    "/admin/stores/{id}": {
      patch: operation("Admin", "Marketi redaktə et / deaktiv et", { example: responses.store,
        access: "admin",
        parameters: [id],
        requestBody: body(updateStoreSchema, requests.updateStore),
        errors: [400, 404, 409],
      }),
    },
    "/admin/stores/{id}/import": {
      post: operation("Admin", "Marketin adapterindən import", { description: "Yalnız serverdə `ENABLED_SOURCES` ilə açılmış mənbələr işləyir, bağlı mənbə 409 qaytarır. İstifadəçidən URL qəbul edilmir.", example: responses.importReport,
        access: "admin",
        parameters: [id],
        requestBody: { ...body(importSchema, requests.import), required: false },
        errors: [400, 404, 409],
      }),
    },
    "/admin/products": {
      post: operation("Admin", "Məhsul yarat", { example: responses.product,
        access: "admin",
        requestBody: body(createProductSchema, requests.createProduct),
        status: 201,
        errors: [400, 409],
      }),
    },
    "/admin/products/{id}": {
      patch: operation("Admin", "Məhsulu redaktə et / deaktiv et", { example: responses.product,
        access: "admin",
        parameters: [id],
        requestBody: body(updateProductSchema, requests.updateProduct),
        errors: [400, 404, 409],
      }),
    },
    "/admin/matches": {
      get: operation("Admin", "Uyğunlaşdırmaların yoxlama siyahısı", {
        example: responses.matches,
        access: "admin",
        parameters: [
          query("status", { type: "string", enum: ["pending", "correct", "wrong"], default: "pending" }),
          query("kind", { type: "string", enum: ["AUTO", "SUGGESTED"] }),
          ...page,
        ],
        errors: [400],
      }),
    },
    "/admin/match-groups": {
      get: operation("Admin", "Şübhəli uyğunluqlar, eyni mal bir qrupda", {
        example: responses.matchGroups,
        access: "admin",
        parameters: [...page],
        errors: [400],
      }),
      post: operation("Admin", "Qrupdan eyni mal olanları birləşdir", {
        example: responses.groupDecision,
        access: "admin",
        requestBody: body(groupDecisionSchema, requests.groupDecision),
        errors: [400, 409],
      }),
    },
    "/admin/matches/run": {
      post: operation("Admin", "Uyğunlaşdırma botunu işə sal", { example: responses.matchRun, access: "admin" }),
    },
    "/admin/matches/{id}": {
      post: operation("Admin", "Uyğunlaşdırma düzdür / səhvdir", {
        example: responses.verdict,
        access: "admin",
        parameters: [id],
        requestBody: body(verdictSchema, requests.verdict),
        errors: [400, 404, 409],
      }),
    },
    "/admin/offers": {
      get: operation("Admin", "Offer siyahısı", { example: responses.offers,
        access: "admin",
        parameters: [query("unmatched", { type: "string", enum: ["true", "false"] }), ...page],
        errors: [400],
      }),
      post: operation("Admin", "Offer-i əl ilə yarat", { example: responses.offer,
        access: "admin",
        requestBody: body(createOfferSchema, requests.createOffer),
        status: 201,
        errors: [400, 404, 409],
      }),
    },
    "/admin/offers/{id}/match": {
      patch: operation("Admin", "Offer-i məhsula bağla", { example: responses.offer,
        access: "admin",
        parameters: [id],
        requestBody: body(matchOfferSchema, requests.match),
        errors: [400, 404],
      }),
    },
    "/admin/offers/{id}/observations": {
      post: operation("Admin", "Manual qiymət əlavə et", { description: "Bir təklif üçün saatda bir qiymət yazılır, eyni saatda ikinci cəhd 409 qaytarır. `oldPrice` `currentPrice`-dan böyük olmalıdır.", example: responses.observation,
        access: "admin",
        parameters: [id],
        requestBody: body(manualObservationSchema, requests.observation),
        status: 201,
        errors: [400, 404, 409],
      }),
    },
  },
};
