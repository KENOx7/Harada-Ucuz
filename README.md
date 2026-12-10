# Sərfəli Səbət

Azərbaycan supermarketlərində məhsul qiymətlərini, endirimləri, qiymət tarixçəsini və bütöv səbəti müqayisə edən REST API.

**Canlı API:** https://serfeli-sebet-api.onrender.com/docs (pulsuz planda ilk sorğu ~1 dəqiqə çəkə bilər)

**Texnologiyalar:** Node.js 22, Express 5, TypeScript, PostgreSQL, Prisma 7, Zod 4, JWT, Vitest + Supertest.

## Məlumat haqqında vacib qeyd

Layihədə hələ **real market datası yoxdur** və avtomatik adapter yazılmayıb: heç bir marketdən məlumatı təkrar istifadə etmək üçün icazə alınmayıb ([mənbə auditi](docs/source-audit.md)). Qiymətləri ADMIN əl ilə daxil edir (`MANUAL`).

## Docker ilə işə salmaq

Docker Desktop açıq olmalıdır.

1. `.env.example` faylını `.env` adı ilə kopyala.
2. `.env`-də `JWT_SECRET` (ən azı 32 simvol), `ADMIN_EMAIL` və `ADMIN_PASSWORD` (ən azı 8 simvol) yaz.
3. Qaldır:

```bash
docker compose up -d --build
```

4. İlk ADMIN-i yarat:

```bash
docker compose exec api node dist/prisma/seed.js
```

API: http://localhost:3000 · Sənədlər (Swagger): http://localhost:3000/docs

Dayandırmaq: `docker compose down`

## Render-ə deploy

Repoda [render.yaml](render.yaml) var.

1. https://dashboard.render.com ünvanında GitHub hesabınla daxil ol.
2. **New → Blueprint** seç və `Harada-Ucuz` reposunu qoş.
3. Render soruşanda `ADMIN_EMAIL` və `ADMIN_PASSWORD` (ən azı 8 simvol) yaz.
4. Deploy bitəndən sonra `https://<servis-ünvanı>/health` və `/docs` yoxla.

Migration-lar və ilk ADMIN konteyner qalxanda avtomatik yaradılır.

Pulsuz planın məhdudiyyətləri: servis 15 dəqiqə sorğu gəlməsə yatır (oyanması ~1 dəqiqə), baza isə yaradıldıqdan **30 gün sonra müddəti bitir**.

## Lokal inkişaf

Yalnız bazanı Docker-də qaldırıb kodu öz kompüterində işlətmək:

```bash
npm install
docker compose up -d db
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

### Uydurma (fixture) test datası

İstəyə bağlı. `.env`-də `DATA_MODE=demo` yaz, sonra:

```bash
npm run db:seed:fixture
```

Yaranan market, məhsul və qiymətlərin hamısı `FIXTURE` etiketlidir və real deyil. Bunu yalnız lokal bazada işlət.

## Testlər

Testlər real PostgreSQL istifadə edir (`TEST_DATABASE_URL`) və həmin bazanı **təmizləyir**; adı `_test` ilə bitməlidir.

```bash
docker compose up -d db
npm run db:generate
npm test
npm run typecheck
```

## Nümayiş ardıcıllığı

Swagger-də (`/docs`) sıra ilə:

1. `POST /auth/login` (ADMIN) → tokeni **Authorize** düyməsinə yaz.
2. `POST /admin/stores` → market.
3. `POST /admin/products` → məhsul.
4. `POST /admin/offers` → həmin marketdə məhsulun görünüşü.
5. `POST /admin/offers/{id}/observations` → qiymət.
6. `POST /auth/register` və login (USER) → `POST /me/baskets` → `PUT /me/baskets/{id}/items/{productId}`.
7. `GET /me/baskets/{id}/compare`.

## Əsas qaydalar

- Register həmişə `USER` yaradır. Başqasının səbəti `404` qaytarır.
- Offer məhsula avtomatik yalnız dəqiq uyğunluqla bağlanır: eyni GTIN (qablaşdırma ziddiyyəti olmadan) və ya tək namizəd üzrə eyni brend + ad/variant + ölçü + vahid. Qalanları ADMIN əl ilə uyğunlaşdırır.
- Müqayisədə hər offer-in yalnız **son** qiyməti sayılır. 48 saatdan köhnə, stokda olmayan, müddəti bitmiş, yalnız üzvlər üçün olan və üçüncü tərəf (`THIRD_PARTY`) qiymətləri sayılmır.
- Stoku naməlum qiymət sayılır, amma `stockConfirmed: false` ilə göstərilir.
- Bir marketdən alışın cəmi yalnız bütün məhsullar orada varsa hesablanır; əks halda `missingItems` qaytarılır.
- Çatdırılma və yol xərci hesaba daxil deyil.
- `DATA_MODE=live` (default) `LIVE` və `MANUAL` datanı, `DATA_MODE=demo` yalnız `FIXTURE` datanı göstərir.
- Xətalar: `{ "error": { "code": "...", "message": "..." } }`.

## Hələ edilməyib

- Real market adapterləri (icazə gözləyir). Import çərçivəsi hazırdır: `POST /admin/stores/{id}/import` yalnız `src/ingestion/registry.ts`-də qeydiyyatda olan adapterlə işləyir, hazırda siyahı boşdur və cavab `409` olur. `oba`, `bazarstore`, `araz` və `bravo` açıq şəkildə deaktivdir ([səbəblər](docs/source-audit.md#adapter-mərhələsinin-nəticəsi-11122026)).

## Struktur

```
src/schemas      Zod yoxlamaları
src/controllers  sorğunu oxuyur, service çağırır
src/services     biznes məntiqi və Prisma
src/routes       ünvanlar və middleware
src/middleware   auth, xəta idarəsi, rate limit
prisma           schema, migration, ADMIN seed
tests            inteqrasiya testləri
docs             ER diaqramı, mənbə auditi
```

![ER diaqramı](docs/er.png)
