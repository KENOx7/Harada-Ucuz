# Project rules for AI assistants
## Project
Sərfəli Səbət is an Azerbaijan supermarket price, discount, price-history and basket comparison REST API. Read capstone-plan-updated.md and docs/source-audit.md before implementation.

## Stack
- Node.js 22, Express 5, TypeScript, PostgreSQL, Prisma 7, Zod 4, Vitest + Supertest, JWT, bcrypt.
- Import Prisma only from src/lib/prisma.ts. One client.
- Express 5 catches async errors; no asyncHandler or redundant catch returning 500. Throw custom errors from src/lib/errors.ts.

## Structure
- src/schemas/<name>.schema.ts: Zod + z.infer
- src/services/<name>.service.ts: business logic and Prisma, no req/res
- src/controllers/<name>.controller.ts: parse input, call service, respond
- src/routes/<name>.routes.ts: routes + middleware
- src/ingestion/: common ingestion and store-specific adapters
- Logged-in identity: req.user!.sub and req.user!.role.

## Models
User 1:N Basket; Basket 1:N BasketItem; Product 1:N BasketItem; Store and Product N:M through StoreOffer; StoreOffer 1:N PriceObservation. Follow planned constraints and onDelete. Favorite optional.

## Business rules
Every rule in capstone-plan.md section 6 must have a corresponding test. Do not invent fields or change semantics without explicit approval.
- Register is always USER, duplicate email 409; invalid token 401; insufficient role 403.
- Owner filters on DB queries; other-user resources return 404.
- Zod body, params, query; validation 400; sort whitelist; pagination limit 100.
- GTIN or unique exact normalized identity match; conflicting/ambiguous stays unmatched.
- Decimal positive AZN, valid old price, only active, eligible, fresh (48 hours), nonconditional comparable offers that are IN_STOCK or UNKNOWN (UNKNOWN must be flagged in the response as unconfirmed stock; OUT_OF_STOCK is excluded); preserve ties; missing minimum null. Fixture data never represented as live.
- Take only the latest observation (observedAt) per offer, then check eligibility; never fall back to an older one.
- Comparable channels: WEB, PDF, MANUAL; THIRD_PARTY excluded. Member-only prices are stored with discountCondition and excluded. Several offers per store: use the cheapest eligible one.
- DATA_MODE=live uses LIVE and MANUAL (MANUAL is ADMIN-created, so trusted); DATA_MODE=demo uses FIXTURE only and the response says it is demo data.
- Manual offers: POST /admin/offers (ADMIN). Manual prices: POST /admin/offers/:id/observations (ADMIN). The first ADMIN comes from the Prisma seed, password from .env.
- StoreOffer keeps optional rawBrand, rawGtin, rawSize. Add CHECK constraints in migration SQL (currentPrice > 0, oldPrice > currentPrice, quantity 1–100, packSize > 0) and an index on (offerId, observedAt).
- Weighed goods: packSize 1000, packUnit G (price per kg); basket quantity = number of kg.
- Write each phase's tests in that phase.
- Unique UTC hourly observation, preserve first successful write, no false zero/stock on failed request.
- History [from,to), max 90 days, ascending.
- Deactivation excludes current offers but preserves history.
- Basket quantity 1–100 whole number, unique item; full-store and split totals only when complete, report missing items and ties; excludes travel/delivery.
- Approved allowlisted adapters only; never bypass access controls, use bounded requests and source provenance.

## Security
Validate env, bcrypt hash, JWT signature/expiry, never return passwordHash, secrets in .env, safe error responses. Helmet, deliberate CORS and rate limit. No arbitrary URLs. Do not use production database for tests.

## Commands
npm run dev; npm test; npm run typecheck. Before phase completion run applicable checks and report exact outcomes. Write real PostgreSQL integration tests and unit tests. Keep changes scoped, stop after assigned phase and wait for approval.
