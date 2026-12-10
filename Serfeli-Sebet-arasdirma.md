# Sərfəli Səbət — yenilənmiş Capstone araşdırması və icra planı

## Müəllim tələblərinə uyğun yekun istiqamət

Sənin əvvəlki `capstone-plan(1).md` planın ideyanın əsasını düzgün qururdu: `User`, `Store`, `Product`, `StoreOffer`, `PriceObservation`, `Favorite`, məhsul matching-i, 48 saatlıq freshness və qiymət tarixçəsi artıq nəzərdə tutulmuşdu. Ancaq əvvəlki plan hələ **4 həftəlik** vaxt fərziyyəsi ilə yazılmışdı, səbət funksiyası yox idi, list endpoint-də **sort** ayrıca tələb kimi göstərilməmişdi və müəllimin son dərsdə vurğuladığı **minimum 15 test + real PostgreSQL integration tests** şərti kifayət qədər konkret deyildi. (Mövcud capstone planı)

Müəllimin verdiyi plan şablonu ayrıca tələb edir ki, layihədə ən azı bir `1–many`, bir `many–many` relation olsun, endpoint-lər və biznes qaydaları əvvəlcədən yazılsın, `docs/er.png` yaradılsın, ayrıca **Claude review bölməsi** və repo kökündə yoxlanılmış `CLAUDE.md` olsun. (Müəllimin capstone şablonu) Müəllimin `CLAUDE(1).md` şablonu isə konkret olaraq Node.js 22, Express 5, TypeScript, PostgreSQL, Prisma 7, Zod 4, **Vitest**, JWT, `src/lib/prisma.ts` singleton, service/controller/schema/routes layları, `req.user!.sub`, ownership yoxlamasında DB `where`-a `userId` əlavə edilməsi və başqasının resursuna `404` qaytarılmasını tələb edir. (Müəllimin CLAUDE.md şablonu)

Sillabusun 8-ci səhifəsində bcrypt, JWT, role-based access, middleware, centralized error handler, Zod, Prisma transactions, filtering/pagination/**sorting**, Jest/Supertest və real database test strategiyası öyrədilir; 9-cu səhifədə Helmet, CORS, rate limiting, environment/secrets, health check, Swagger/OpenAPI, Docker, deployment, CI və AI-assisted review göstərilir. 10-cu səhifədə isə capstone-un ümumi təsviri file upload, Docker, CI/CD və Swagger daxil olmaqla production-ready backend kimi verilir. (Kurs sillabusu) Burada son dərsdə verilən konkret Capstone Tələbləri şəklini üstün tutmaq daha düzgündür: **file upload bonusdur**, CI isə əlavə ola bilər; əsas qiymətləndirməni auth, relations, Zod, error handling, list pagination/filter/sort, minimum 15 test, real DB, OpenAPI, Docker Compose və Render təşkil etməlidir.

Son dərsdə göndərdiyin **“Capstone Tələbləri”** şəklini də planın əsas source-of-truth-u kimi götürdüm: Express + TypeScript + PostgreSQL + Prisma 7 + Zod; ən azı 4 model; minimum bir 1-many və bir many-many; register/login JWT və USER/ADMIN; başqasının resursuna update/delete zamanı 404; hər endpoint-də Zod; centralized error handler və general error format; ən azı bir pagination+filter+sort list endpoint; minimum 15 test və real database integration testləri; `/docs` OpenAPI; README; Docker Compose local; Render canlı URL; file upload/rate limit/AI bonus; deadline **18 dekabr 2026**. Buna görə köhnə dörd həftəlik planı tam çıxarıb **11–17 dekabr development, 18 dekabr təqdimat/buffer** planına çevirdim.

Bu scope üçün ən vacib düzəliş **Basket/BasketItem** əlavə etməkdir. Layihənin startup dəyəri sadəcə “bu süd harada ucuzdur?” deyil, “mənim bütöv bazarlığım haradan alınsa daha sərfəlidir?” sualına cavab verməsidir. `Favorite` müəllim tələbi deyil və vaxt çatmasa scope-dan çıxarıla bilər; `Basket` isə ideyanın mərkəzi funksiyası olduğu üçün qalmalıdır.

## Supermarket source audit və ilk dörd şəbəkə

Şəbəkələri iki ayrı meyarla qiymətləndirmək lazımdır: **populyarlıq/əhatə** və **texniki data əldə etmə imkanının real olması**. Bunlar eyni şey deyil. Məsələn, AL Market rəsmi saytına görə 900-dən çox mağazaya malikdir; bu onu mağaza sayı baxımından Bravo və Bazarstore-dan daha böyük edir. OBA-nın rəsmi saytı 1,500-dən çox mağazadan bəhs edir. Araz rəsmi korporativ məlumatında 2025 üçün 345+ mağaza göstərir, daha yeni Araz materialında isə şəbəkənin 400-ə yaxın mağazaya çatdığı bildirilir. Bravo rəsmi saytında 144 mağaza və 50,000+ SKU göstərilir. Bazarstore isə rəsmi “Haqqımızda” səhifəsində 109 mağaza və təxminən 20 şəhər/rayonda fəaliyyət göstərdiyini bildirir. Buna görə **sırf mağaza sayına görə ilk dörd** başqa ola bilər; amma capstone üçün **populyarlıq + real data feasibility** kombinasiyasında mənim seçimim belədir: **OBA, Bazarstore, Araz, Bravo**. **AL Market** isə beşinci və çox güclü stretch namizəddir. AL Market-in məhsul kateqoriya səhifələrində real məhsul adları görünür, amma mənim bu auditdə qiymət/stock strukturu Bazarstore və OBA qədər aydın təsdiqlənmədi. | Şəbəkə | Rəsmi public data audit | Faktiki görünən field-lər | MVP feasibility |
|---|---|---|---|
| **OBA** | `/products/` açıq məhsul kataloqudur. Kateqoriya, brand və qiymət filterləri, sort və “Daha çoxuna bax” davranışı görünür. | Məhsul adı, kateqoriya, ölçü adın içində, qiymət, şəkil. Məsələn “3 Inek Feta Pendir 50%, 500 gr — 5,80 ₼”. | **Yüksək** |
| **Bazarstore** | Rəsmi `/collections/all` axtarış indeksində on minlərlə məhsul göstərir. | Məhsul adı, current price, bəzi hallarda old price, “Stokda Yoxdur”, məhsul təsviri. Məsələn endirimli məhsulda `5.99 ₼` və köhnə `7.99 ₼`. | **Yüksək** |
| **Araz** | Rəsmi search səhifəsi təxminən 4,970 məhsul göstərir; ayrıca aktual endirim jurnalı var. | Search-də məhsul adları/kateqoriya; aktual PDF jurnalı isə endirimli məhsulları verir. 3–16 dekabr 2026 jurnalı hazırda rəsmi saytda göstərilir. | **Orta-yüksək**, PDF fallback yaxşıdır |
| **Bravo** | Rəsmi sayt onlayn məhsullar üçün `Bravo Online`-ı göstərir, amma bu audit aləti `bravomarket.online` kataloqunu etibarlı aça bilmədi. | Rəsmi promo PDF-lərində məhsul adı, çəki, məhsul kodu, endirim faizi, əvvəlki/yeni qiymət mövcuddur. | **Orta**, promo PDF fallback |

OBA hazırda texniki cəhətdən ən rahat ilk adapter görünür. Məhsul kartlarında public HTML-də ad, kateqoriya və qiymət açıq şəkildə görünür; GTIN və SKU isə mənim auditdə təsdiqlənmədi, buna görə onları **uydurmaq olmaz**. Bazarstore ikinci ən yaxşı namizəddir. Rəsmi katalog nəticəsində `19522 məhsullar`, stock statusları, current price və endirim nümunəsində old price görünür. Bu, MVP üçün məhsul adı + qiymət + availability + discount məlumatını real mənbədən almağa imkan verə bilər. Ancaq kod yazmazdan əvvəl konkret pagination/load-more request strukturu browser devtools ilə **yalnız public davranış kimi** sənədləşdirilməlidir; təsdiqlənməmiş endpoint yazılmamalıdır.

Araz üçün iki kanal var. Birincisi rəsmi məhsul/search kataloqudur; ikincisi rəsmi **endirim jurnalı**dır. Hazırkı jurnalda `03.12.2026 – 16.12.2026` intervalı göstərilir və rəsmi səhifə “1000-dən çox məhsul” qeyd edir. Bu, full catalog adapter alınmasa belə, **PDF promotion adapter** yazmaq üçün çox yaxşı fallback-dir. PDF-dən gələn qiymətin `validFrom/validTo` intervalı saxlanmalıdır və jurnal bitəndən sonra həmin endirim “current” sayılmamalıdır.

Bravo rəsmi saytında hazırda 10–23 dekabr təklifləri və 26 noyabr–31 dekabr Yeni il kampaniyası göstərilir. Rəsmi promo PDF nümunələrində `productCode`, çəki, oldPrice, newPrice və discount faizi mövcuddur; məsələn `KRAL Servelat`, 1 kq, kod `608111`, 13.95 → 9.99. Bu çox dəyərli structured source-dur, lakin həmin tapdığım PDF tarixi promo nümunəsidir; onu cari qiymət kimi istifadə etmək olmaz.

**robots.txt və reuse məsələsində ehtiyatlı olmaq lazımdır.** Bu auditdə dörd əsas domenin `robots.txt` fayllarını web aləti ilə birbaşa etibarlı şəkildə oxumaq mümkün olmadı; buna görə “scraping allowed” nəticəsi çıxarmaq olmaz. Bazarstore üçün üçüncü tərəf texniki audit `User-agent: *` və sitemap göstərir, amma bu, məlumatın kommersiya təkrar istifadəsinə hüquqi icazə demək deyil. Bravo-nun rəsmi istifadə şərtləri saytın məzmun və funksionallığının şirkətin əqli mülkiyyəti olduğunu qeyd edir. Ona görə `source-audit.md`-də hər market üçün ayrıca **robots checked / ToS checked / reuse permission unresolved** statusu olmalıdır. Public görünən məlumatı oxumaqla onu sərbəst şəkildə yenidən dərc etmək eyni məsələ deyil.

OBA Plus şərtlərində bot/makro qadağası oyun mexanikası kontekstində yazılıb; bunu avtomatik olaraq public məhsul kataloquna blanket scraping qadağası kimi şərh etmək düzgün deyil. Buna görə OBA auditində **website catalog** və **OBA Plus app/game** şərtləri ayrıca sənədləşdirilməlidir.

Üçüncü tərəf kanalları ayrıca saxla. Məsələn, başqa qiymət müqayisə layihəsi olan Harda Ucuz öz səhifəsində OBA/Araz/Bazarstore üçün birbaşa sayt mənbələrindən, Bravo və bir sıra digər marketlər üçün isə Wolt-dan istifadə etdiyini və Wolt qiymətinin rəfdən fərqli ola biləcəyini açıq qeyd edir. Sənin sistemində buna görə `channel = WEB | PDF | MANUAL | THIRD_PARTY` saxlanmalıdır və Wolt qiymətini “Bravo official web price” kimi təqdim etmək olmaz.

Rəqib də artıq var. `marketqiymeti.az` Araz, Bazarstore, OBA və digər market qiymətlərini müqayisə etdiyini bildirir. Harda Ucuz da marketlərarası qiymət müqayisəsi edir. Dropy isə bir neçə marketin aktual endirim jurnallarını strukturlaşdırır. Buna görə startup fərqləndiricisi tək “price comparison” olmamalıdır. **Basket optimization, matching confidence, freshness, source provenance, full-store vs split basket və API-first backend** sənin daha yaxşı fərqləndiricilərindir.

## Data modeli, matching və səbət sistemi

Yeni əsas modellər belə olmalıdır: `User`, `Store`, `Product`, `StoreOffer`, `PriceObservation`, `Basket`, `BasketItem`; `Favorite` vaxt qalarsa saxlanıla bilər. Bu struktur müəllimin minimum 4 model, 1-many və many-many tələbini rahat keçir. `Store ↔ Product` əlaqəsi `StoreOffer` vasitəsilə many-many olacaq; `User → Basket → BasketItem` isə one-many əlaqələri təmin edəcək. Müəllimin şablonu bu əlaqələrin və `onDelete` davranışının planın özündə əvvəlcədən göstərilməsini tələb edir. (Müəllimin capstone şablonu)

`Product` **kanonik məhsuldur**: məsələn `Milla Süd 3.2% 1 L`. `StoreOffer` isə konkret marketdə görünən representation-dır: `MILLA SUD 3.2 1LT`, `Milla 3,2% süd 1000ml` və s. `PriceObservation` hər scrape/import zamanı həmin offer-in qiymət snapshot-ıdır.

Matching sırası sadə və müdafiə edilə bilən olmalıdır:

1. **Exact GTIN** varsa və variant/ölçü zidd deyilsə auto-match.
2. GTIN yoxdursa `brand + normalizedName + variant + packSize + packUnit`.
3. `500 g` ilə `1 kg` heç vaxt eyni məhsul sayılmır.
4. Birdən çox mümkün namizəd varsa auto-match etmə.
5. `StoreOffer.productId = null` saxla və ADMIN review-a göndər.

Bu MVP-də ML/embedding/RAG lazım deyil. Junior capstone üçün deterministik matching daha izah edilə bilən və test edilə biləndir. AI/RAG sillabusda AI-assisted workflow kimi keçir, amma son dərs tələbində AI yalnız bonus nümunəsi kimi göstərilib; əsas backend qaydalarını riskə atmağa dəyməz. Sillabus AI-ni coding review, debugging, docs və test generation üçün də istifadə etməyi nəzərdə tutur. (Kurs sillabusu)

Qiymət modelində `currentPrice Decimal(10,2)`, `oldPrice?`, `discountCondition?`, `availability`, `observedAt`, `sampleHour` saxla. `Float` istifadə etmə. `availability = UNKNOWN` real dünyada vacibdir: saytda qiymət görmək məhsulun filialda həqiqətən stokda olmasını sübut etmir.

Cari müqayisədə yalnız **48 saatdan təzə** observation nəzərə alınmalıdır. Bu əvvəlki planında da var idi və düzgün ideyadır. (Mövcud capstone planı) Eyni `offerId + sampleHour` üçün `@@unique` ilə bir saatda bir observation saxla. Köhnə qiymət source-da yoxdursa yaratma. “30% endirim” şərtli kart/loyalty qiymətidirsə default minimuma daxil etmə.

Səbət iki nəticə qaytarmalıdır. `fullStore` hər market üçün bütün item-ların həmin marketdə valid qiyməti varsa total hesablayır; əks halda `missingItems` qaytarır. `split` isə hər məhsulu ayrıca ən ucuz marketdən götürür. Ties varsa hamısını saxlayır. Çatdırılma, benzin/yol xərci və məsafə MVP-yə daxil deyil; bunu response və README-də açıq qeyd et.

Məsələn response konsepti:

```json
{
  "fullStore": [
    {
      "store": "OBA",
      "complete": true,
      "total": "31.44",
      "missingItems": []
    },
    {
      "store": "Bazarstore",
      "complete": false,
      "total": null,
      "missingItems": ["product-id-3"]
    }
  ],
  "split": {
    "total": "28.91",
    "items": []
  },
  "excludes": ["delivery", "travel", "conditional-loyalty-prices"]
}
```

Data contract-da ayrıca provenance saxla:

```ts
type SourceChannel = "WEB" | "PDF" | "MANUAL" | "THIRD_PARTY";

type NormalizedOffer = {
  sourceKey: string;
  sourceUrl: string;
  rawName: string;
  brand?: string;
  gtin?: string;
  packSize?: number;
  packUnit?: "G" | "KG" | "ML" | "L" | "EA";
  currentPrice: string;
  oldPrice?: string;
  discountCondition?: string;
  availability: "IN_STOCK" | "OUT_OF_STOCK" | "UNKNOWN";
  observedAt: Date;
  channel: SourceChannel;
};
```

## API, security və test acceptance criteria

Müəllimin `CLAUDE.md` şablonuna əsasən Prisma yalnız `src/lib/prisma.ts`-dan import olunmalıdır; service-lərdə `req/res` olmamalıdır; controller yalnız input götürüb service çağırmalıdır; schema-lar Zod-da saxlanmalıdır; logged-in user `req.user!.sub` və `req.user!.role` kimi istifadə olunmalıdır. (Müəllimin CLAUDE.md şablonu)

Ownership üçün ən vacib nümunə:

```ts
const basket = await prisma.basket.findFirst({
  where: {
    id: basketId,
    userId: req.user!.sub
  }
});

if (!basket) throw new NotFoundError();
```

Yəni əvvəl `Basket`-i `id` ilə tapıb sonra `userId` müqayisəsi etmə. Müəllimin istədiyi davranış informasiya sızmasını azaltmaq üçün başqa istifadəçinin resursunda **404** qaytarmaqdır. Bu davranış müəllimin CLAUDE şablonunda da birbaşa göstərilir. (Müəllimin CLAUDE.md şablonu)

Status semantikası belə olmalıdır: `400` validation/bad range, `401` authentication yoxdur/yanlışdır, `403` role çatmır, `404` resurs və ya başqasının owned resource-u, `409` unique conflict. Bütün body, params və query Zod-dan keçməlidir.

`GET /products` müəllim tələbinin nümayiş endpoint-i olsun:

```text
GET /products?page=1&limit=20&q=milla&brand=Milla&sortBy=name&order=asc
```

`sortBy` arbitrary DB field deyil, whitelist olmalıdır. Məsələn yalnız `name`, `createdAt`. Bu, sillabusun advanced querying bölməsindəki pagination/filter/sorting mövzusu ilə də üst-üstə düşür. (Kurs sillabusu)

Test framework üçün sillabus Jest göstərsə də, müəllimin daha konkret `CLAUDE.md` şablonunda **Vitest** yazılıb; buna görə final layihədə **Vitest + Supertest + real PostgreSQL test DB** istifadə etmək daha məntiqlidir. (Müəllimin CLAUDE.md şablonu) Sillabus özü də Supertest və real database-backed endpoint testing-i tələb olunan skill kimi öyrədir. (Kurs sillabusu)

Minimum 15 deyil, təhlükəsiz tərəfdə qalmaq üçün **20–25 meaningful test** hədəflə. Əsas matrix: register USER yaradır; duplicate email 409; login success; login failure 401; no token 401; USER→ADMIN 403; owner basket update; other-user basket 404; invalid Zod 400; pagination; filter; whitelist sort; exact GTIN match; ölçü konflikti match etmir; ambiguous unmatched qalır; hourly dedup; >48h stale qiymət çıxır; OUT_OF_STOCK çıxır; conditional price minimuma düşmür; tie bütün marketləri qaytarır; history >90 gün 400; deactivated store current nəticədən çıxır; basket duplicate item quantity update edir; full-store missing items qaytarır; split basket cheapest seçir.

Bu testlərin əsas endpoint hissəsi mock Prisma ilə deyil, real **test PostgreSQL** ilə işləməlidir. Sillabusun database-backed testing hissəsi məhz test DB strategiyası və testlərarası cleanup-ı ayrıca öyrədir. (Kurs sillabusu)

Final acceptance gate:

- stack Express + TS + PostgreSQL + Prisma 7 + Zod;
- ≥4 model;
- ≥1 1:N və ≥1 N:M;
- JWT USER/ADMIN;
- ownership → 404;
- bütün input-lar Zod;
- centralized error handler və vahid format;
- pagination + filter + sort;
- ≥15 test, real DB integration;
- OpenAPI `/docs`;
- Docker Compose local;
- README “necə qaldırılır”;
- Render canlı URL;
- `docs/er.png`;
- `docs/source-audit.md`;
- ən azı iki icazəli real source **hədəfi**.

## İmtahana qədər real yeddi günlük plan

Əvvəlki planın 4 həftəlik mərhələləri artıq istifadə edilməməlidir. (Mövcud capstone planı) Son tarixə uyğun ən təhlükəsiz sıra **source audit → core backend → iki real adapter → compare/basket → testing/deploy**-dur.

| Tarix | İş | Günün sonunda hazır olmalı |
|---|---|---|
| **11 dekabr** | Araz, Bravo, Bazarstore, OBA source audit. Robots/ToS/data format. İki MVP source seç. | `docs/source-audit.md`, repo skeleton |
| **12 dekabr** | Prisma schema, migrations, test DB, enums, `prisma.ts`, ER | DB qalxır, migration keçir |
| **13 dekabr** | register/login, bcrypt, JWT, USER/ADMIN, Zod/error handler | auth testləri keçir |
| **14 dekabr** | Store/Product/Admin CRUD, `/products` pagination/filter/sort, offer matching admin | Core API işləyir |
| **15 dekabr** | Generic ingestion adapter + **1-ci real source**, normalization, hourly dedup | 1 real adapter + tests |
| **16 dekabr** | **2-ci real source**, matching, compare, discounts/history, Basket full-store/split | Startup demo flow işləyir |
| **17 dekabr** | ≥15 real-DB tests, OpenAPI, README, Docker Compose, Helmet/CORS/rate limit, Render deploy | Rubric tam bağlanır |
| **18 dekabr** | Buffer və təqdimat | yalnız bug fix, smoke test, demo rehearsal |

Scope kəsilmə sırası belə olsun: **AI/RAG → file upload → CI → Favorite → 4-cü adapter → 3-cü adapter**. Rate limit kiçik olduğu üçün vaxt qalarsa saxlanıla bilər. File upload sillabusda production mövzusu kimi var, amma son dərs şəklində bonusdur; CI də sillabusda var, lakin son dərs minimumları arasında deyil. (Kurs sillabusu)

İki real source üçün mən **OBA + Bazarstore** ilə başlamağı məsləhət görürəm, çünki bu auditdə hər ikisində public məhsul/qiymət strukturu ən aydın görünür. OBA public HTML-də məhsul və qiymətləri açıq göstərir. Bazarstore public catalog nəticəsində qiymət, stock və discount nümunələri göstərir. Araz üçün üçüncü adapter olaraq full catalog və ya PDF endirim jurnalı, Bravo üçün dördüncü adapter olaraq promo PDF ən uyğun stretch variantdır. Araz-ın cari rəsmi endirim jurnalı ayrıca işlək fallback verir. Əgər hansısa source `robots.txt`, ToS, login, Cloudflare/CAPTCHA və ya başqa məhdudiyyət səbəbindən uyğun deyilsə, **heç nə bypass etmə**. Adapteri `BLOCKED` qeyd et. Demo üçün `fixture` və ya icazəli manual import istifadə et və response/README-də `dataProvenance = FIXTURE | MANUAL` açıq göstər. “Real scraped data” iddiası etmə.

## Hazırladığım yenilənmiş fayllar və mərhələli AI prompt sistemi

Müəllimin 10 bölməli şablonunu saxlayaraq planı tam yenilədim: Basket/BasketItem, source audit gate, sort, real DB test matrix, 7 günlük deadline, Render, acceptance criteria, review status, `docs/er.png` planı və optional Favorite daxil edildi. Şablonun 9-cu bölməsində “Claude-a review etdir” ayrıca tələb olunduğu üçün həmin hissəni **`review pending`** qoydum; Claude tərəfindən həqiqi review edilmədən saxta “AI tapdıqları” yazmaq düzgün olmaz. (Müəllimin capstone şablonu)

**Yenilənmiş capstone-plan.md** — `capstone-plan-updated.md` (ayrıca bərpa edilmiş sənəd)

Müəllimin `CLAUDE(1).md` strukturuna uyğun ayrıca repo qaydalarını da yenilədim: Prisma singleton, Express 5 async error qaydası, layer separation, `req.user!.sub/role`, ownership 404, matching, basket, provenance və hər biznes qaydasına test prinsipi daxildir. (Müəllimin CLAUDE.md şablonu)

**Yenilənmiş CLAUDE.md** — `CLAUDE-updated.md` (ayrıca bərpa edilmiş sənəd)

AI bütün layihəni bir dəfəyə yazmasın deyə ayrıca mərhələli prompt sistemi hazırladım. Source audit-i belə bilərəkdən **dörd ayrı prompta** böldüm: Araz, Bravo, Bazarstore, OBA. Sonra plan review, setup/schema, auth, core catalog, generic ingestion framework, hər market üçün ayrıca adapter, matching/compare/history, basket, final test gate və OpenAPI/Docker/Render mərhələləri gəlir. Hər prompt AI-a əvvəl `capstone-plan.md` və `CLAUDE.md` oxumağı, repo-nu yoxlamağı, yalnız həmin scope-da dəyişiklik etməyi, həmin mərhələnin testlərini yazmağı, `npm test`/`npm run typecheck` işlətməyi, blocker və növbəti addımı report etməyi və **approval gözləyərək dayanmağı** tapşırır.

**Claude Code / Cursor üçün bütün copy-paste promptlar** — `ai-prompts.md` (ayrıca bərpa edilmiş sənəd)

Əvvəlki hesabatda prompt dəsti belə bölünmüşdü: `0A Araz audit`, `0B Bravo audit`, `0C Bazarstore audit`, `0D OBA audit`, `1 plan review`, `2 setup/schema/migrations`, `3 auth/security`, `4 core catalog/admin`, `5 ingestion framework`, `6 Araz adapter`, `7 Bravo adapter`, `8 Bazarstore adapter`, `9 OBA adapter`, `10 matching/compare/discount/history`, `11 basket`, `12 test/review gate`, `13 OpenAPI/Docker Compose/Render/README/demo`. Bu ardıcıllıqda 3-cü və 4-cü market adapterləri imtahan MVP-sini bloklamır; əsas hədəf **iki etibarlı real source + tam işləyən backend rubric**-dir.
