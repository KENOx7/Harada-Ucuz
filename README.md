# Sərfəli Səbət

Azərbaycan supermarketlərində məhsul qiymətlərini, endirimləri, qiymət tarixçəsini və bütöv səbəti müqayisə edən REST API.

**Canlı sayt:** https://harada-ucuz.vercel.app (Next.js, `web/`). **API:** https://harada-ucuz-api.vercel.app (Swagger: /docs, admin: https://harada-ucuz.vercel.app/admin.html). Baza: Neon PostgreSQL.

**Texnologiyalar:** Node.js 22, Express 5, TypeScript, PostgreSQL, Prisma 7, Zod 4, JWT, Vitest + Supertest.

## Məlumat haqqında vacib qeyd

Heç bir marketdən məlumatı təkrar istifadə etmək üçün **yazılı icazə alınmayıb**. Layihə tədris məqsədlidir: Bazarstore, Araz, OBA, Neptun və Bravo-nun (Wolt) açıq kataloqları lokal olaraq, məhdud sorğularla bir dəfə çəkilib, nəticə bazaya yüklənib. Serverdə scraper-lər **defolt olaraq bağlıdır** (`ENABLED_SOURCES` boşdur). ADMIN qiyməti əl ilə də daxil edə bilər (`MANUAL`).

## Real data çəkmək (lokal)

`.env` faylına `ENABLED_SOURCES=bazarstore,araz,oba` yaz, sonra:

```powershell
npm run import:source
```

Marketlərin kataloqları oxunur (şəkillərlə; sorğular arasında fasilə var, bir neçə dəqiqə çəkir). Sonda uyğunlaşdırma botu avtomatik işləyir. Yalnız botu işlətmək üçün: `npm run match`.

Bravo Koroğlu kataloqunu çəkmək üçün `.env` faylındakı `ENABLED_SOURCES` siyahısına `bravo` əlavə et və `npm run import:source -- bravo` işə sal. Qiymətlər Wolt satış kanalına (`THIRD_PARTY`) aiddir. Çəkili məhsullarda qiymət 1 kq üçündür.

## Veb sayt

`npm run dev` işləyərkən http://localhost:3000/ açılır (telefon və kompüter üçün):

- **Kataloq:** axtarış, sürətli seçimlər, populyar məhsullar (ən çox marketdə olanlar birinci). Hər kartda ən ucuz qiymət rəf etiketi kimi, digər marketlər ondan nə qədər baha olduğu ilə göstərilir;
- **Məhsul səhifəsi:** marketlər üzrə qiymət, endirim, 90 günlük qiymət qrafiki;
- **Endirimlər:** köhnə və yeni qiymət;
- **Səbət** (qeydiyyatdan sonra, backend-də saxlanır): hamısını bir marketdən almaq və ya hər məhsulu ən ucuz yerdən almaq, qənaət məbləği, marketlər üzrə alış planı;
- http://localhost:3000/admin.html: ADMIN eyni mal ola biləcək məhsulları qrup halında yoxlayır.

Qiymətlər 48 saatdan köhnədirsə sayt “Hazırda qiymət yoxdur” göstərir, ona görə nümayişdən əvvəl `npm run import:source -- <market>` işlət.

**İmportu sürətləndirmək.** Adminin yoxlama səhifəsində cütləri həll etdikdən sonra yalnız bir marketdə qalan təklifləri blokla: `npm run block:single` (quru rejim, neçə təklif bloklanacağını göstərir), sonra `npm run block:single -- --apply`. Heç nə silinmir; import bloklanmış təklifləri yenidən çəkmir, yeni təkliflər isə həmişə işlənir. Yeni təklif başqa marketdəki məhsula bağlanarsa, blok avtomatik açılır. Geri qaytarmaq: `npm run block:single -- --unblock-all`.

## Uyğunlaşdırma botu

- Eyni ölçü və eyni sözlər (sıra, böyük hərf, `ə/e`, tire, `turşu/turşusu` fərqi sayılmır) → bir məhsul.
- Bir tərəfdə yalnız mənanı dəyişməyən söz artıqdırsa (`paket`, `şüşə`, `su`, `çay`…) → yenə bir məhsul.
- Bir tərəfdə mənalı söz artıqdırsa (`Duo`, `Gül`) və oxşarlıq 60%+ olarsa → ADMIN-dən soruşulur.
- Hər iki tərəfdə fərqli söz varsa (`Limonlu` / `Kakaolu`) → ayrı məhsullardır, soruşulmur.
- Bir neçə namizəd varsa və ya ADMIN “Səhv” deyibsə, avtomatik birləşdirilmir.
- Ölçüsü bilinməyən mal bağlanmır.
- Bağlanmış təklifə bot bir daha toxunmur; növbəti importda yalnız qiymət yenilənir.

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
| `ENABLED_SOURCES` | xeyr (boş) | Açılan real mənbələr: `bazarstore`, `araz`, `oba`, `bravo` |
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
| Bazarstore | defolt bağlı, PENDING | scraper var, yazılı icazə yoxdur |
| Araz | defolt bağlı, PENDING | scraper var, yazılı icazə yoxdur |
| OBA | defolt bağlı, PENDING | scraper var, yazılı icazə yoxdur |
| Bravo | defolt deaktiv | Wolt üzərindən Koroğlu filialının kataloqu |

Lokal tam import (12.12.2026): Bazarstore **7752**, OBA **2913**, Araz **1891** təklif. Canlı serverdə import işləmir, data lokal çəkilib Neon bazasına köçürülüb.

## Məlumat məhdudiyyətləri

- Qiymətlər ADMIN-in daxil etdiyi qədərdir və 48 saatdan sonra müqayisədən çıxır.
- Çatdırılma, yol xərci və kart/üzv şərtli qiymətlər hesaba daxil deyil.
- Stoku naməlum qiymət sayılır, amma `stockConfirmed: false` ilə göstərilir.
- Avtomatik eşləşdirmə yalnız dəqiq uyğunluqda işləyir; adda brend və ya ölçü də yazılıbsa, barkodsuz təklif eşləşməmiş qalır.
- `FIXTURE` datası uydurmadır və `live` rejimdə heç vaxt görünmür.

## Əsas qaydalar

- Register həmişə `USER` yaradır. Başqasının səbəti `404` qaytarır.
- Offer məhsula avtomatik yalnız dəqiq uyğunluqla bağlanır: eyni GTIN (qablaşdırma ziddiyyəti olmadan) və ya tək namizəd üzrə eyni brend + ad/variant + ölçü + vahid.
- Müqayisədə hər offer-in yalnız **son** qiyməti sayılır. 48 saatdan köhnə, stokda olmayan, müddəti bitmiş, şərtli qiymətləri sayılmır. Bravo-nun Wolt (`THIRD_PARTY`) qiyməti müqayisəyə daxildir.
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

22 test faylı, 650-dən çox test. Biznes qaydaları ([plan, bölmə 6](capstone-plan-updated.md)) üzrə:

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

## Vercel + Neon-a deploy (canlı sayt)

- Baza: Neon PostgreSQL. Cədvəllər `npx prisma migrate deploy` ilə, data isə `pg_dump` faylından yüklənib.
- Sayt: Vercel. `vercel.json` build-də `npm run build` işlədir, `api/index.js` yığılmış Express tətbiqini serverless funksiya kimi açır.
- Vercel mühit dəyişənləri: `DATABASE_URL` (Neon pooled), `JWT_SECRET`, `DATA_MODE=live`, `TRUST_PROXY_HOPS=1`.
- İlk ADMIN: `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` verib `npm run db:seed` işlət.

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
- [x] Canlı URL (Vercel + Neon)
- [x] `docs/er.png`, `docs/source-audit.md`, `CLAUDE.md`
- [x] Dörd real market mənbəyi (OBA, Bazarstore, Araz, Bravo/Wolt) + Neptun lokal import ilə işləyir; yazılı icazə yoxdur, tədris məqsədlidir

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
