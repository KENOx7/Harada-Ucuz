import cors from "cors";
import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { openApiDocument } from "./docs/openapi.js";
import { env } from "./lib/env.js";
import { prisma } from "./lib/prisma.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { rejectNullCharInJson, rejectNullCharInUrl } from "./middleware/null-char.js";
import { adminRouter } from "./routes/admin.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { basketRouter } from "./routes/basket.routes.js";
import { categoryRouter } from "./routes/category.routes.js";
import { dealRouter } from "./routes/deal.routes.js";
import { productRouter } from "./routes/product.routes.js";
import { storeRouter } from "./routes/store.routes.js";

export const app = express();

// Proxy arxasında rate limit istifadəçinin real IP-sini görsün.
app.set("trust proxy", env.TRUST_PROXY_HOPS);

// Məhsul şəkilləri marketlərin öz serverindən göstərilir.
const imageHosts = [
  "https://bazarstore.az",
  "https://b7x9kq.arazmarket.az",
  "https://obafiles.blob.core.windows.net",
  "https://neptun.az",
  "https://imageproxy.wolt.com",
  "https://wolt-menu-images-cdn.wolt.com",
  "https://consumer-static-assets.wolt.com",
];
app.use(helmet({ contentSecurityPolicy: { directives: { "img-src": ["'self'", "data:", ...imageHosts] } } }));
app.use(cors({ origin: env.CORS_ORIGIN ?? false }));
app.use(rejectNullCharInUrl);
app.use(express.json({ limit: "100kb", reviver: rejectNullCharInJson }));

// Readiness: baza cavab vermirsə Express 5 xətanı tutur və 500 qaytarır.
app.get("/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok" });
});

app.use(
  "/docs",
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    customSiteTitle: "Sərfəli Səbət API",
    swaggerOptions: {
      persistAuthorization: true, // səhifə yenilənəndə token itmir
      tryItOutEnabled: true,
      displayRequestDuration: true,
      docExpansion: "list",
      defaultModelsExpandDepth: -1,
    },
  }),
);
// Yalnız admin səhifəsi (/admin.html, uyğunlaşdırma yoxlaması); əsas sayt web/ qovluğundakı Next.js layihəsidir.
app.use(express.static("public"));

app.use("/auth", authRouter);
// Açıq oxuma sorğuları qısa müddət keşlənir (data yalnız import zamanı dəyişir): Vercel/brauzer təkrar sorğuda bazaya getmir.
app.use(["/stores", "/products", "/categories", "/deals"], (req, res, next) => {
  if (req.method === "GET") res.set("Cache-Control", "public, max-age=30, s-maxage=120, stale-while-revalidate=600");
  next();
});
app.use("/stores", storeRouter);
app.use("/products", productRouter);
app.use("/categories", categoryRouter);
app.use("/deals", dealRouter);
app.use("/me/baskets", basketRouter);
// Brauzerdə /admin yazanda admin səhifəsi açılsın (API yolları /admin/... altında qalır).
app.get("/admin", (_req, res) => res.redirect("/admin.html"));
app.use("/admin", adminRouter);

// Bu ikisi həmişə sonda olmalıdır.
app.use(notFoundHandler);
app.use(errorHandler);
