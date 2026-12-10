# Capstone layihə planı — Sərfəli Səbət
**Ad, soyad:** Kenan Ahmadov  
**GitHub repo linki:** https://github.com/KENOx7/Harada-Ucuz  
**Canlı API:** https://serfeli-sebet-api.onrender.com/docs  
**Son tarix:** 18.12.2026

## 1. Layihə nə edir?
Sərfəli Səbət Azərbaycanda supermarket məhsullarının qiymətini, endirimlərini və qiymət tarixçəsini müqayisə edən backend API-dir. İstifadəçi səbət qurur və eyni məhsulların bir marketdən və ya ayrı-ayrı marketlərdən alınmasına görə ən sərfəli variantı görür. MVP üçün OBA və Bazarstore, sonra Araz və Bravo nəzərdə tutulur; real mənbə yalnız audit və istifadə icazəsi təsdiqindən sonra aktivləşir.

## 2. Rollar
| Rol | Nə edə bilər? |
|---|---|
| USER | Kataloq, müqayisə, tarixçə; öz səbətini və item-larını CRUD edir. |
| ADMIN | Market/məhsul CRUD və deaktivasiya, unmatched təklif təsdiqi, icazəli data importu. |

## 3. Modellər və sahələr
| Model | Sahələr (ad: tip) | Qeyd |
|---|---|---|
| User | id UUID, email String, passwordHash String, role enum, createdAt DateTime | email unique |
| Store | id UUID, slug String, name String, baseUrl String, isActive Boolean | slug unique |
| Product | id UUID, name String, brand String, variant String?, packSize Int, packUnit enum G/ML/EA, gtin String?, isActive Boolean, createdAt DateTime | GTIN unique (nullable) |
| StoreOffer | id UUID, storeId UUID, productId UUID?, sourceKey String, rawName String, rawBrand String?, rawGtin String?, rawSize String?, sourceUrl String, channel enum, lastSeenAt DateTime | unique(storeId, channel, sourceKey); raw* sahələri ADMIN uyğunlaşdırması üçün |
| PriceObservation | id UUID, offerId UUID, currentPrice Decimal(10,2), oldPrice Decimal(10,2)?, discountCondition String?, availability enum, observedAt DateTime, sampleHour DateTime, validFrom DateTime?, validTo DateTime?, provenance enum | unique(offerId,sampleHour); index(offerId,observedAt); provenance LIVE/MANUAL/FIXTURE |
| Basket | id UUID, userId UUID, name String, createdAt DateTime | owner-only |
| BasketItem | basketId UUID, productId UUID, quantity Int | composite PK |
| Favorite (optional) | userId UUID, productId UUID, createdAt DateTime | composite PK |

DB məhdudiyyətləri (migration SQL-də `CHECK`): currentPrice > 0; oldPrice varsa oldPrice > currentPrice; quantity 1–100; packSize > 0.

Çəki ilə satılan mal: packSize = 1000, packUnit = G (1 kq-ın qiyməti), səbətdə quantity = kq sayı.

İlk ADMIN Prisma seed skripti ilə yaradılır; parol `.env`-dən oxunur.

## 4. Əlaqələr
| Əlaqə | Növ | onDelete |
|---|---|---|
| Store → StoreOffer | 1:N | Restrict |
| Product → StoreOffer | 1:N | Restrict |
| StoreOffer → PriceObservation | 1:N | Restrict |
| Store ↔ Product (StoreOffer) | N:M | Restrict |
| User → Basket | 1:N | Cascade |
| Basket → BasketItem | 1:N | Cascade |
| Product → BasketItem | 1:N | Restrict |
| User ↔ Product (Favorite, optional) | N:M | Cascade |

ER file: docs/er.png — schema hazır olduqda real əlaqələrdən yaradılmalıdır.

## 5. Endpoint-lər
| Method | Path | Kim | Nə edir |
|---|---|---|---|
| POST | /auth/register | hamı | USER yarat |
| POST | /auth/login | hamı | JWT |
| GET | /stores | hamı | aktiv marketlər |
| GET | /products | hamı | q, brand, page, limit, sortBy, order |
| GET | /products/:id | hamı | məhsul və müqayisəli təkliflər |
| GET | /products/:id/price-history | hamı | from/to/storeId |
| GET | /deals | hamı | cari şərtsiz endirimlər, pagination |
| GET/POST | /me/baskets | USER/ADMIN sahibi | siyahı/yarat |
| GET/PATCH/DELETE | /me/baskets/:id | sahibi | CRUD |
| PUT/DELETE | /me/baskets/:id/items/:productId | sahibi | miqdar təyin et/sil |
| GET | /me/baskets/:id/compare | sahibi | full-store və split |
| POST | /admin/products | ADMIN | yarat |
| PATCH | /admin/products/:id | ADMIN | redaktə/deaktivasiya |
| POST | /admin/stores | ADMIN | yarat |
| PATCH | /admin/stores/:id | ADMIN | redaktə/deaktivasiya |
| GET | /admin/offers | ADMIN | unmatched filter |
| POST | /admin/offers | ADMIN | offer-i əl ilə yarat |
| PATCH | /admin/offers/:id/match | ADMIN | təsdiq |
| POST | /admin/offers/:id/observations | ADMIN | manual qiymət əlavə et (provenance MANUAL) |
| POST | /admin/stores/:id/import | ADMIN | allowlisted mənbədən bounded import |
| GET | /health | hamı | readiness |
| GET | /docs | hamı | Swagger UI |

Favorite endpointləri yalnız vaxt qalarsa: GET /me/favorites, PUT/DELETE /me/favorites/:productId.

## 6. Biznes qaydaları (hər qaydaya test)
1. Register həmişə USER. Duplicate email → 409, yanlış token → 401, USER admin route → 403.
2. Başqasının səbətini və item-larını oxumaq, dəyişmək və silmək → 404; ownership DB query-də userId ilə təmin edilir.
3. Zod bütün body/params/query-ni yoxlayır; səhv → 400; whitelist sort; limit maksimum 100.
4. Etibarlı eyni GTIN, ziddiyyət olmayan qablaşdırma; əks halda unikal exact brand/name/variant/ölçü/vahid. Ambiguous, fərqli ölçü və variant → unmatched. UNKNOWN stok minimuma daxildir, amma cavabda “stok təsdiqlənməyib” kimi göstərilir; OUT_OF_STOCK daxil deyil.
5. Qiymət müsbət, iki onluq AZN Decimal; oldPrice varsa currentPrice-dən böyük olmalıdır; yanlış dəyər → 400. Əvvəlcə hər offer-in yalnız SON müşahidəsi (observedAt) götürülür, sonra uyğunluq yoxlanır; son müşahidə uyğun deyilsə köhnəsinə qayıdılmır. Yalnız şərtsiz, aktiv, stokda və ya stoku UNKNOWN (etiketlə), 48 saatdan təzə, müddəti bitməmiş və müqayisəli kanal (WEB/PDF/MANUAL; THIRD_PARTY daxil deyil) müşahidəsi minimuma daxil edilir. Yalnız üzvlər üçün qiymət (məs. OBA Plus) discountCondition ilə saxlanır və minimuma daxil edilmir. Bir marketin eyni məhsula bir neçə offer-i varsa ən ucuz uyğun olanı götürülür. `DATA_MODE=live` → LIVE və MANUAL (MANUAL yalnız ADMIN yaratdığı üçün təsdiqli sayılır); `DATA_MODE=demo` → yalnız FIXTURE, cavabda demo olduğu göstərilir. Bərabərlikdə bütün minimum marketlər. Heç bir uyğun qiymət yoxdursa null.
6. UTC offerId/sampleHour unique, concurrency-də ilk yazılış qalır. Uğursuz fetch sıfır qiymət və stok bitməsi deyil.
7. Tarixçə intervalı [from,to), maksimum 90 gün, tərs/boş → 400; artan sıra.
8. Deaktiv market və məhsul cari nəticədən çıxır, tarixçə saxlanır; Restrict bağlı qeydləri qoruyur.
9. Quantity müsbət tam ədəd (1–100); eyni basket/product bir item, PUT idempotent. Full-store total yalnız bütün məhsullar üçün uyğun qiymət varsa; əks halda null + missingItems. Split total yalnız bütün item-lar üçün qiymət varsa; ties saxlanır. Çatdırılma/yol daxil deyil. Empty basket comparison → 400. Çəkili malda quantity = kq sayı.
10. Admin import yalnız əvvəlcədən audit edilmiş allowlisted adapter, arbitrary URL yoxdur; rate limit/backoff; source provenance və müşahidə vaxtı saxlanılır.

## 7. Riskli yerlər
- robots.txt, ToS, reuse permission, endpoint və stock statusunu yoxla; qadağa varsa adapteri BLOCKED et. CAPTCHA/login bypass etmə.
- OBA/Bazarstore ilkin namizəddir, faktiki icazə və işlək adapter hələ təsdiq edilməyib. Araz/Bravo PDF fallback yalnız etibarlı müddətlə. Fixture ayrıca etiketli, canlı qiymət iddiası deyil.
- Branch/online/third-party channel qiymətlərini qarışdırma; eyni bazar qiyməti anlayışı və istisnalar göstərilsin.
- Race condition üçün unique/index/transaction; Decimal, UTC; timeout, bounded batches, SSRF allowlist.
- İmtahanı adapterlərin hamısına bağlama; 2 real source hədəfi, mümkün deyilsə dürüst demo.

## 8. Nə vaxt nə edəcəm?
| Tarix | Nəticə |
|---|---|
| 11 dekabr | Mənbə auditi, repo skeleton, plan review |
| 12 dekabr | Prisma schema/migrations (CHECK, index), ADMIN seed, ER, test DB |
| 13 dekabr | Auth/RBAC, Zod/error security + testləri; boş API-ni Render-ə deploy |
| 14 dekabr | Kataloq/ADMIN CRUD + pagination/filter/sort, manual qiymət endpoint-i + testləri |
| 15 dekabr | Ingestion + ilk icazəli adapter + testləri |
| 16 dekabr | İkinci adapter, matching/endirim/tarixçə, basket + testləri |
| 17 dekabr | Çatışmayan testlər (cəmi ≥15, hədəf 25, real PostgreSQL), /docs, README, Docker Compose, son Render deploy |
| 18 dekabr | Smoke test, bug fix və təqdimat |

Hər günün testləri həmin gün yazılır.

Əlavə vacib testlər:
- başqasının səbətində DELETE, item PUT/DELETE və compare → 404;
- register body-də göndərilən `role` nəzərə alınmır;
- paralel yazılışda saatlıq dedup bir qeyd saxlayır;
- uğursuz fetch heç bir müşahidə yazmır;
- validTo keçmiş qiymət minimuma düşmür;
- son müşahidə OUT_OF_STOCK-dursa köhnə qiymət istifadə olunmur;
- UNKNOWN stok etiketlə qayıdır;
- THIRD_PARTY və üzv qiyməti minimuma düşmür;
- `DATA_MODE=live` FIXTURE qiymətini göstərmir;
- boş səbət compare → 400.

## 9. AI-a review etdir (Claude)
Status: DONE — Claude review 11.12.2026-da aparıldı (mənbə sübutları: docs/source-audit.md).

| # | Claude-un tapıntısı | Qərar | Səbəb / edilən dəyişiklik |
|---|---|---|---|
| 1 | UNKNOWN stok çıxarılsa müqayisədə praktiki olaraq tək market qalır | Qəbul | Stok yalnız Bazarstore-da görünür; UNKNOWN etiketlə daxil edilir |
| 2 | “Son müşahidə” qaydası yoxdur | Qəbul | Köhnə qiymət yeni “bitib” qeydini üstələməməlidir |
| 3 | FIXTURE rejimi və MANUAL təsdiqi təyin olunmayıb | Qəbul | `DATA_MODE=live/demo` əlavə edildi |
| 4 | Manual qiymət daxil etmək üçün endpoint yoxdur | Qəbul | İcazəli adapter olmasa da data əlavə etmək lazımdır |
| 5 | İlk ADMIN-in necə yarandığı yazılmayıb | Qəbul | Seed skripti |
| 6 | StoreOffer-də uyğunlaşdırma üçün raw məlumat yoxdur | Qəbul | rawBrand, rawGtin, rawSize |
| 7 | DB məhdudiyyətləri və indeks çatışmır | Qəbul | CHECK-lər və index(offerId,observedAt) |
| 8 | Çəkili mallar modelə uyğun təyin olunmayıb | Qəbul | 1 kq = 1000 G, quantity = kq sayı |
| 9 | Bir marketdə bir neçə offer və THIRD_PARTY davranışı qeyri-müəyyəndir | Qəbul | Ən ucuz uyğun offer; THIRD_PARTY çıxarılır |
| 10 | OBA jurnalında yalnız üzvlər üçün qiymətlər var | Qəbul | discountCondition ilə saxlanır, minimuma düşmür |
| 11 | Test əhatəsində boşluqlar var | Qəbul | 8-ci bölməyə əlavə testlər yazıldı |
| 12 | Testlər və deploy 17 dekabra yığılıb | Qəbul | Gündəlik testlər, 13-də ilk deploy |

## 10. CLAUDE.md
- [ ] Yenilənmiş CLAUDE.md repo kökünə qoyuldu və oxundu.
- [ ] Biznes qaydaları planla eynidir.
- [ ] docs/er.png, docs/source-audit.md, OpenAPI /docs, Docker Compose, README, Render URL.
- [ ] npm test, npm run typecheck, real test DB, minimum 15 meaningful test.
