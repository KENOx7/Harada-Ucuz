# Sərfəli Səbət

Azərbaycan supermarketlərində məhsul qiymətlərini, endirimləri, qiymət tarixçəsini və bütöv səbəti müqayisə edən REST API.

**Canlı API:** https://serfeli-sebet-api.onrender.com/docs (pulsuz planda ilk sorğu ~1 dəqiqə çəkə bilər)

**Texnologiyalar:** Node.js 22, Express 5, TypeScript, PostgreSQL, Prisma 7, Zod 4, JWT, Vitest + Supertest.

## Məlumat haqqında vacib qeyd

Layihədə **real market datası yoxdur** və real market adapteri yazılmayıb: heç bir marketdən məlumatı təkrar istifadə etmək üçün icazə alınmayıb. Qiymətləri ADMIN əl ilə daxil edir (`MANUAL`).

## Docker ilə işə salmaq

Docker Desktop açıq olmalıdır.

1. `.env.example` faylını `.env` adı ilə kopyala.
2. `.env`-də `JWT_SECRET`, `ADMIN_EMAIL` və `ADMIN_PASSWORD` yaz.
3. Qaldır:

```bash
docker compose up -d --build
```

Konteyner qalxanda migration-lar tətbiq olunur və ilk ADMIN avtomatik yaradılır.

4. Yoxla:

```bash
curl http://localhost:3000/health
```

Cavab `{"status":"ok"}` olmalıdır (baza cavab vermirsə `500`). Swagger: http://localhost:3000/docs

Dayandırmaq: `docker compose down`

## Lokal inkişaf

Yalnız bazanı Docker-də qaldırıb kodu öz kompüterində işlətmək (`.env` hazır olmalıdır):

```bash
npm install
docker compose up -d db
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## Mühit dəyişənləri

Nümunə: [.env.example](.env.example). `.env` faylı git-ə düşmür.

| Dəyişən | Məcburi | Nə üçündür |
|---|---|---|
| `DATABASE_URL` | bəli | PostgreSQL ünvanı |
| `JWT_SECRET` | bəli | Token imzası, ən azı 32 simvol |
| `TEST_DATABASE_URL` | testlər üçün | Ayrıca baza, adı `_test` ilə bitməlidir |
| `PORT` | xeyr (3000) | Server portu |
| `DATA_MODE` | xeyr (`live`) | `live`: `LIVE` + `MANUAL`; `demo`: yalnız `FIXTURE` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | ilk ADMIN üçün | Parol ən azı 8 simvol |
| `CORS_ORIGIN` | xeyr | İcazəli frontend ünvanı; boşdursa CORS bağlıdır |
| `TRUST_PROXY_HOPS` | xeyr (0) | Qarşıdakı proxy sayı (Render-də 1) |
| `AUTH_RATE_LIMIT` | xeyr (20) | Bir IP-dən 15 dəqiqədə `/auth` sorğusu |

## Miqrasiyalar

SQL miqrasiyaları `prisma/migrations/` qovluğundadır (`CHECK` məhdudiyyətləri əl ilə əlavə edilib).

```bash
npm run db:migrate
```

Docker və Render-də bu addım server qalxmazdan əvvəl avtomatik işləyir.

## Məlumat modeli

![ER diaqramı](docs/er.png)

Unikal məhdudiyyətlər: istifadəçi emaili, market slug-ı, məhsul GTIN-i, `(market, kanal, sourceKey)` təklifi, `(təklif, saat)` qiyməti, `(səbət, məhsul)` elementi.

## Mənbə auditi (xülasə)

Tam sənəd: [docs/source-audit.md](docs/source-audit.md) (11.12.2026).

| Market | Adapter | Səbəb |
|---|---|---|
| Bazarstore | deaktiv, PENDING | icazə yoxdur; texniki cəhətdən ən uyğunu |
| Araz | deaktiv, PENDING | icazə yoxdur; istifadə şərtləri tapılmayıb |
| OBA | deaktiv, PENDING | icazə yoxdur; sabit məhsul kodu yoxdur |
| Bravo | deaktiv, BLOCKED | icazə yoxdur; yalnız flipbook və Wolt |

Real mənbədən import olunan sətir sayı: **0**.

## Məlumat məhdudiyyətləri

- Qiymətlər ADMIN-in daxil etdiyi qədərdir və 48 saatdan sonra müqayisədən çıxır.
- Çatdırılma, yol xərci və kart/üzv şərtli qiymətlər hesaba daxil deyil.
- Stoku naməlum qiymət sayılır, amma `stockConfirmed: false` ilə göstərilir.
- Avtomatik eşləşdirmə yalnız dəqiq uyğunluqda işləyir; adda brend və ya ölçü də yazılıbsa, barkodsuz təklif eşləşməmiş qalır.
- `FIXTURE` datası uydurmadır və `live` rejimdə heç vaxt görünmür.

## Əsas qaydalar

- Register həmişə `USER` yaradır. Başqasının səbəti `404` qaytarır.
- Offer məhsula avtomatik yalnız dəqiq uyğunluqla bağlanır: eyni GTIN (qablaşdırma ziddiyyəti olmadan) və ya tək namizəd üzrə eyni brend + ad/variant + ölçü + vahid.
- Müqayisədə hər offer-in yalnız **son** qiyməti sayılır. 48 saatdan köhnə, stokda olmayan, müddəti bitmiş, şərtli və üçüncü tərəf (`THIRD_PARTY`) qiymətləri sayılmır.
- Bir marketdən alışın cəmi yalnız bütün məhsullar orada varsa hesablanır; əks halda `missingItems` qaytarılır.
- Status kodları: `400` səhv input, `401` giriş yoxdur, `403` rol çatmır, `404` tapılmadı, `409` konflikt, `429` çox sorğu.
- Xəta formatı: `{ "error": { "code": "...", "message": "..." } }`.

## Testlər

Testlər real PostgreSQL istifadə edir və **yalnız** `TEST_DATABASE_URL` bazasını təmizləyir (adı `_test` ilə bitmirsə testlər başlamır).

```bash
docker compose up -d db
npm run db:generate
npm test
npm run typecheck
npm run build
```

13 test faylı, 211 test. Biznes qaydaları ([plan, bölmə 6](capstone-plan-updated.md)) üzrə:

| # | Qayda | Test faylları |
|---|---|---|
| 1 | Register `USER`, 409 / 401 / 403 | `auth`, `catalog`, `admin-seed` |
| 2 | Başqasının səbəti → 404 | `basket` |
| 3 | Zod, sort whitelist, limit ≤ 100 | `catalog`, `auth`, `basket` |
| 4 | Dəqiq eşləşdirmə, UNKNOWN stok etiketi | `matching`, `pricing` |
| 5 | Qiymət uyğunluğu, minimum, bərabərlik, `DATA_MODE` | `pricing`, `catalog`, `fixture-seed` |
| 6 | Saatda bir müşahidə, uğursuz fetch yazmır | `schema`, `import`, `catalog` |
| 7 | Tarixçə `[from, to)`, ≤ 90 gün | `pricing` |
| 8 | Deaktivasiya, tarixçə qalır, `Restrict` | `catalog`, `pricing`, `schema` |
| 9 | Miqdar 1–100, idempotent PUT, full/split cəm | `basket`, `schema` |
| 10 | Yalnız icazəli adapter, backoff, provenance | `import`, `fetch-from-source`, `disabled-adapters` |

## Nümayiş ardıcıllığı

Swagger-də (`/docs`) sıra ilə. Qiymətləri təqdimatdan ən çox 48 saat əvvəl daxil et.

1. `POST /auth/login` (ADMIN) → tokeni **Authorize** düyməsinə yaz.
2. `POST /admin/stores` → iki market.
3. `POST /admin/products` → iki məhsul.
4. `POST /admin/offers` → hər marketdə hər məhsul üçün (`productId` ilə).
5. `POST /admin/offers/{id}/observations` → qiymətlər.
6. `GET /products/{id}` → cari qiymətlər və minimum.
7. `POST /auth/register`, sonra login → yeni tokeni **Authorize**-a yaz.
8. `POST /me/baskets` → `PUT /me/baskets/{id}/items/{productId}`.
9. `GET /me/baskets/{id}/compare` → bir marketdən və bölünmüş variant.
10. Göstərmək üçün: USER ilə `POST /admin/stores` → `403`.

## Render-ə deploy

Repoda [render.yaml](render.yaml) var.

1. https://dashboard.render.com ünvanında GitHub hesabınla daxil ol.
2. **New → Blueprint** seç və `Harada-Ucuz` reposunu qoş.
3. Render soruşanda `ADMIN_EMAIL` və `ADMIN_PASSWORD` yaz.
4. Deploy bitəndən sonra `/health` və `/docs` yoxla.

`main` branch-a push ediləndə Render yenidən deploy edir. Pulsuz planın məhdudiyyətləri: servis 15 dəqiqə sorğu gəlməsə yatır, baza isə yaradıldıqdan **30 gün sonra müddəti bitir**.

## CI

[.github/workflows/ci.yml](.github/workflows/ci.yml): hər push-da typecheck, testlər (PostgreSQL ilə) və build.

## İmtahan qəbul siyahısı

- [x] Express 5, TypeScript, PostgreSQL, Prisma 7, Zod 4
- [x] Ən azı 4 model; 1:N və N:M əlaqə
- [x] JWT, `USER` / `ADMIN` rolları
- [x] Başqasının resursu → 404
- [x] Bütün input Zod ilə yoxlanır; mərkəzi xəta idarəsi
- [x] Pagination, filtr, sort
- [x] Ən azı 15 test, real PostgreSQL
- [x] OpenAPI `/docs`
- [x] Docker Compose
- [x] README
- [x] Render canlı URL
- [x] `docs/er.png`, `docs/source-audit.md`, `CLAUDE.md`
- [ ] İki real market mənbəyi — **edilməyib**: yazılı icazə yoxdur (hədəf idi)

## Struktur

```
src/schemas      Zod yoxlamaları
src/controllers  sorğunu oxuyur, service çağırır
src/services     biznes məntiqi və Prisma
src/routes       ünvanlar və middleware
src/middleware   auth, xəta idarəsi, rate limit
src/ingestion    import çərçivəsi
src/docs         OpenAPI
prisma           schema, migration, seed
tests            unit və inteqrasiya testləri
docs             ER diaqramı, mənbə auditi
```
