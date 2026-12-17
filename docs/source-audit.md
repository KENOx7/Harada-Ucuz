# Mənbə auditi — Sərfəli Səbət

**Audit tarixi:** 11.12.2026 (Bakı vaxtı)
**Üsul:** rəsmi səhifələrin brauzerdə əl ilə açılması (hər marketdən bir neçə səhifə), `robots.txt` / sitemap-ların oxunması, cari jurnalların ilk səhifələrinə baxış. Kütləvi scraping edilməyib, login olunmayıb, heç bir məhdudiyyət aşılmayıb, scraper yazılmayıb.

## Status açarı

| Status | Mənası |
|---|---|
| CONFIRMED | Audit zamanı birbaşa müşahidə edilib |
| PENDING | Yoxlanmayıb və ya cavab gözləyir |
| BLOCKED | Bu mənbədən adapter yazılmamalıdır (hazırkı vəziyyətdə) |

## Yekun cədvəl

| Market | robots.txt | İstifadə şərtləri | Təkrar istifadə icazəsi | Texniki uyğunluq | Adapter statusu |
|---|---|---|---|---|---|
| Bazarstore | Məhsul/kateqoriya səhifələri qadağan deyil | Onlayn-mağaza razılaşması tapıldı | **PENDING** | Yüksək | PENDING (icazə) |
| Araz | `/api/`, `/_next/`, `/cart`, `/checkout` qadağan; qalanı açıq | Tapılmadı | **PENDING** | Orta-yüksək | PENDING (icazə) |
| OBA | Yalnız `/wp-admin/` qadağan | Yalnız OBA Plus tətbiqinin şərtləri tapıldı | **PENDING** | Orta (SKU və məhsul URL-i yoxdur) | PENDING (icazə) |
| Bravo | Hər şey açıq (`Allow: /`) | Var; əqli mülkiyyət bəndi | **PENDING** | Aşağı (veb kataloq yoxdur, yalnız flipbook) | **BLOCKED** (avtomatik import üçün) |

**Heç bir market üçün təkrar istifadəyə yazılı icazə yoxdur.** `robots.txt`-in icazə verməsi məlumatı yenidən dərc etməyə hüquqi icazə demək deyil. İcazə alınana qədər demo `FIXTURE` və ya `MANUAL` məlumatla işləməli və bunu açıq göstərməlidir.

---

## 1. Bazarstore

### URL-lər (CONFIRMED)
- Sayt: https://bazarstore.az/
- robots: https://bazarstore.az/robots.txt (sitemap: `/sitemap.xml`)
- Kateqoriya nümunəsi: https://bazarstore.az/sud-seher-yemeyi (“1085 məhsul”)
- Endirimlər: https://bazarstore.az/b%C3%BCt%C3%BCn-m%C9%99hsullar?of=discount (“3155 məhsul”)
- Məhsul nümunəsi: https://bazarstore.az/mandarin-yerli-kq
- Şərtlər: https://bazarstore.az/m%C9%99lumat-v%C9%99-qaydalar (qüvvəyə minmə: 27.07.2026)
- Jurnal: https://bazarstore.az/super-maqazin → https://publuu.com/flip-book/166251/2691889

### robots.txt
Səbət, checkout, müştəri hesabı, `/search?`, `/category/products/`, `/*?*returnUrl=` və s. qadağandır. Yuxarıdakı kateqoriya və məhsul URL-ləri qadağan siyahısında deyil.

### Şərtlər
Razılaşma sifariş, çatdırılma, ödəniş və fərdi məlumatlar haqqındadır. Açar sözlərlə axtarışda (kopyalama, müəllif, əqli mülkiyyət, bot, avtomatik) avtomatik toplamaya aid bənd tapılmadı. Sənəd bütöv hüquqi baxışdan keçirilməyib. Bəndin olmaması icazə demək deyil.

### Format və səhifələnmə
Server HTML. `?pagenumber=2`, `?pagesize=5|10|20`, `?orderby=…`. Məhsul səhifəsində schema.org `Product` JSON-LD var.

### Sahələr (CONFIRMED nümunə)
| Sahə | Nümunə | Harada |
|---|---|---|
| ad | MANDARİN YERLİ KQ | kart, JSON-LD |
| SKU / məhsul kodu | `30015541` | kart (`item_id`), JSON-LD `sku` |
| barkod | `493077000002` | JSON-LD `gtin`, səhifədə “Barkod” |
| brend | `PIRSAAT`; çəkili malda `MEYVE-TEREVEZ` (real brend deyil) | kart, JSON-LD |
| cari qiymət | 1,49 ₼ | kart, JSON-LD |
| köhnə qiymət | 1,99 ₼ (`<s class="old">`) | kart |
| vahid | `/ kq`, `/ ədəd` | kart |
| stok | “Stokda var”, “363 stokda”, JSON-LD `InStock` | məhsul səhifəsi |

### Məhdudiyyətlər
- Stokda olmayan məhsul nümunəsi müşahidə edilməyib (PENDING).
- Barkod yalnız 1 məhsulda yoxlanıb. Çəkili mallarda mağazadaxili kod ola bilər, GTIN kimi etibar etməzdən əvvəl yoxlanmalıdır.
- Qiymət **onlayn kanal** qiymətidir. Sayt sifarişin ən yaxın mağazadan gəldiyini yazır və mağaza/ünvan seçimi təklif edir; ünvan seçilmədən baxılıb, filiala görə fərq yoxlanmayıb.
- Çatdırılma haqqı Wolt tarifi ilə hesablanır (razılaşma).
- Endirimin bitmə tarixi və dəyişmə timestamp-i səhifədə görünmür.
- Jurnal üçüncü tərəf flipbook-dadır (24 səhifə). Üz qabığındakı tarix təxminən 19.11–02.12.2026 oxunur (aşağı keyfiyyət), yəni **müddəti bitib** görünür.

---

## 2. Araz

### URL-lər (CONFIRMED)
- Sayt: https://www.arazmarket.az/az
- robots: https://www.arazmarket.az/robots.txt
- Sitemap: https://www.arazmarket.az/sitemap.xml (5 məhsul sitemap-ı, cəmi 14 886 URL, dil versiyaları daxil; `lastmod` var)
- Kateqoriya nümunəsi: https://www.arazmarket.az/az/categories/kartof-cipsileri-1713 (“43 məhsul”)
- Məhsul nümunəsi: https://www.arazmarket.az/az/products/lays-baharat-70-qr-10174
- Jurnal səhifəsi: https://www.arazmarket.az/az/discount-magazine
- Cari PDF: https://b7x9kq.arazmarket.az/storage/discount-journal/file/iyyMDqJlo6Cv6YpaPe9K9VYTpPdwT6DD4Mr9fXV2.pdf

### robots.txt
`Allow: /`; qadağan: `/api/`, `/admin/`, `/_next/`, `/cart`, `/checkout`. **Daxili API istifadə edilməməlidir.** PDF subdomeninin robots.txt-i heç nəyi qadağan etmir.

### Şərtlər
Footer və statik sitemap-da istifadə şərtləri səhifəsi tapılmadı. PENDING.

### Format və səhifələnmə
JavaScript ilə render olunan sayt; brauzerdə mətn görünür. JSON-LD tapılmadı. Kateqoriya səhifəsində aşağı sürüşdürdükdən sonra 40 məhsul linki görünürdü (başlıqda 43); səhifələnmə mexanizmi **PENDING**. JavaScript-siz HTML-də qiymətlərin olub-olmaması yoxlanmayıb (adapter üçün vacibdir).

### Sahələr (CONFIRMED nümunə)
| Sahə | Nümunə |
|---|---|
| ad (ölçü adın içində) | Lays Baharat 70 qr |
| məhsul kodu | `1000091292` |
| cari / köhnə qiymət | 1.59 / 2.00 ₼ |
| endirim faizi | -21% |
| kateqoriya | Kartof çipsiləri |
| stok | etiket görünmədi → `UNKNOWN` |
| barkod/GTIN | görünmədi |

### PDF jurnal
57 səhifə, 16,3 MB, `Last-Modified: 02.12.2026`, müddət **03.12.2026–16.12.2026**. Demək olar hamısı şəkildir (cəmi ~2 700 mətn simvolu), avtomatik oxumaq üçün OCR lazımdır. Qeyd: “Kampaniya məhsulları məhdud saydadır və satışı limitlidir.”

### Məhdudiyyətlər
- Məhsul səhifəsində yazılıb: **“Saytdakı qiymətlərlə mağaza qiymətləri arasında fərq ola bilər”**.
- Filial seçimi müşahidə edilmədi.
- Saytda Wolt kampaniyasına link var; Wolt qiymətləri audit edilməyib.

---

## 3. OBA

### URL-lər (CONFIRMED)
- Kataloq: https://oba.az/products/
- robots: https://oba.az/robots.txt (sitemap: `/sitemap.xml`)
- Jurnal səhifəsi: https://oba.az/endirim-jurnali/
- PDF 1: https://oba.az/site/assets/files/3186/endirim-jurnali-1.pdf
- PDF 2: https://oba.az/site/assets/files/3332/axtardigin-her_sey-qonsuda-var.pdf
- Müştəri hüquqları: https://oba.az/customer-rights/
- OBA Plus şərtləri: https://oba.az/oba-plus/terms-of-service/

### Şərtlər
Veb kataloq üçün ayrıca istifadə şərtləri tapılmadı; footer-də “Bütün hüquqlar qorunur”. OBA Plus şərtlərinin 7.6.1 bəndi botla **oyunda** iştirakı qadağan edir. Bu, tətbiq/oyun kontekstidir, veb kataloqa aid qayda deyil.

### Format və səhifələnmə
Server HTML kartlar. “Daha çoxuna bax” düyməsi (`data-start="30"`) əlavə məhsul yükləyir; sorğunun forması yoxlanmayıb (PENDING). Filtrlər URL-də: `?type=&brand=&sort=a&filter=discount`.

### Sahələr (CONFIRMED nümunə)
| Sahə | Nümunə |
|---|---|
| ad (ölçü adın içində) | 3 Inek Feta Pendir 50%, 500 gr |
| kateqoriya | Süd məhsulları |
| qiymət | 5,80 ₼ |
| SKU / GTIN | **yoxdur** (şəkil fayl adında rəqəm var, mənası təsdiqlənməyib, açar kimi istifadə edilməməlidir) |
| məhsul URL-i | **yoxdur** (kart linki boşdur) |
| köhnə qiymət | müşahidə edilən kartlarda yoxdur |
| stok | yoxdur → `UNKNOWN` |

“Endirimdə olan” filtri audit zamanı məhsul qaytarmadı.

### PDF jurnallar (hər ikisi tam şəkildir, mətn qatı 0)
| PDF | Səhifə / ölçü | Last-Modified | Etibarlılıq |
|---|---|---|---|
| Möcüzəli endirimlər | 39 / 1,9 MB | 07.12.2026 | 3–16 dekabr |
| Axtardığın hər şey qonşuda var | 15 / 1,8 MB | 08.12.2026 | son tarix 12 yanvar |

Müşahidə edilən şərtlər: bəzi qiymətlər yaşıl qutuda **“üzvlərinə endirimli qiymət”** (OBA Plus — şərtli qiymət, minimuma daxil edilməməlidir), “Limit 5 ədəd”, “Yalnız OBA'dadır”, “məhsullar məhdud saydadır”. Köhnə və yeni qiymət birlikdə göstərilir.

### Məhdudiyyətlər
Kataloq qiymətinin hansı filiala və ya tarixə aid olduğu yazılmayıb.

---

## 4. Bravo

### URL-lər (CONFIRMED)
- Sayt: https://bravosupermarket.az/
- robots: https://www.bravosupermarket.az/robots.txt
- Təkliflər: https://bravosupermarket.az/special-offers/
- Hiper kataloqu: https://bravosupermarket.az/special-offers/bravoda-yeni-il-endirimleri-2/ → https://publuu.com/flip-book/369021/2738842
- Şərtlər: https://bravosupermarket.az/huquq/terms-of-use/
- “Bravo Online”: https://order.site/bravo-online/az/aze

### Şərtlər
İstifadə şərtlərində yazılıb ki, sayt, onun xüsusiyyətləri və funksionallığı Azərbaycan Supermarket MMC-yə məxsusdur və müəlliflik/əqli mülkiyyət hüququ ilə qorunur. “İmtina” səhifəsi oxunmayıb.

### Cari kampaniyalar
Hiper, Super, Market, Express formatları üçün ayrıca kataloqlar: **10–23 dekabr** (hər 2 həftədən bir). Ayrıca “Yeni il endirimləri”: 26 noyabr – 31 dekabr. Yalnız Hiper kataloqunun 1-ci səhifəsinə baxılıb (40 səhifə).

### Sahələr (Hiper kataloqu, üz qabığı)
Ad, ölçü, 6 rəqəmli məhsul kodu (məs. Golden Crown kərə yağı, 1 kq, `209025`), köhnə və yeni qiymət, endirim faizi, “xüsusi təklif” etiketi. Stok və GTIN yoxdur.

### Format və kanal
- Kataloq üçüncü tərəf flipbook-dur (publuu), strukturlu HTML/JSON deyil.
- “Bravo Online” **Wolt-un storefront-udur** (məxfilik linki wolt.com-a gedir), saytda Wolt linki də var. Bu `THIRD_PARTY` kanaldır, rəf qiyməti kimi göstərilə bilməz. Məhsul qiymətləri audit edilməyib.
- Qiymətlər market formatına görə fərqli kataloqlardadır, yəni filial formatı nəzərə alınmalıdır.

### Qərar
Avtomatik adapter: **BLOCKED**. Lazım olsa bir neçə məhsul `MANUAL` + `PDF` kanalı, `validFrom=10.12.2026`, `validTo=23.12.2026` ilə daxil edilə bilər (icazə sualı yenə açıqdır).

---

## Adapter üçün nəticələr

1. **Texniki cəhətdən ilk namizəd: Bazarstore** (SKU, barkod, köhnə qiymət, stok, stabil URL, sadə səhifələnmə).
2. **İkinci namizəd: Araz** (məhsul kodu, köhnə qiymət, sitemap), amma JS render yoxlanmalıdır.
3. OBA ilkin plandakı qədər rahat deyil: stabil açar və məhsul URL-i yoxdur.
4. PDF/flipbook adapterləri OCR tələb edir — 18.12.2026-ya qədər scope-dan çıxarılmalıdır.
5. Stok statusu yalnız Bazarstore-da müşahidə edildi. **Qərar (11.12.2026):** `UNKNOWN` stoklu qiymətlər müqayisəyə daxil edilir və cavabda “stok təsdiqlənməyib” kimi göstərilir; `OUT_OF_STOCK` çıxarılır.

## Adapter mərhələsinin nəticəsi (11.12.2026)

Yazılı icazə olmadığı üçün **heç bir real adapter yazılmayıb**. Dörd market [`src/ingestion/disabled-adapters.ts`](../src/ingestion/disabled-adapters.ts) faylında deaktivdir; import cəhdi `409 ADAPTER_DISABLED` qaytarır və marketə sorğu göndərilmir.

| Market | Adapter | Status | Aktivləşməsi üçün lazım olan |
|---|---|---|---|
| OBA | deaktiv | PENDING | Yazılı icazə; sabit məhsul açarının təsdiqi |
| Bazarstore | deaktiv | PENDING | Yazılı icazə |
| Araz | deaktiv | PENDING | Yazılı icazə; səhifələnmənin yoxlanması |
| Bravo | deaktiv | BLOCKED | Yazılı icazə və strukturlu data mənbəyi |

**Real mənbədən import olunan sətir sayı: 0** (offer: 0, qiymət müşahidəsi: 0). Parser testi də yoxdur, çünki istifadəsinə icazə verilmiş nümunə yoxdur.

## Bazarstore scraper-i (12.12.2026)

**Qərar (layihə sahibi):** yazılı icazə hələ olmasa da, tədris məqsədilə məhdud nümunə çəkilsin. İcazə statusu dəyişməyib (**PENDING**).

Məhdudiyyətlər:
- Defolt olaraq bağlıdır; yalnız `ENABLED_SOURCES=bazarstore` ilə açılır. Canlı (Render) serverdə açılmayıb.
- Yalnız `robots.txt`-in qadağan etmədiyi 5 kateqoriya səhifəsi, hərəsindən 2 səhifə (cəmi ən çox 10 sorğu, aralarında 2 saniyə).
- Scraper özünü `SerfeliSebet-student-project/0.1` adı ilə tanıdır; login, CAPTCHA və ya başqa məhdudiyyət aşılmır.
- Məhsul səhifələri açılmır, ona görə barkod və stok yoxdur (`availability = UNKNOWN`).
- Qiymətlər onlayn kanal qiymətidir.

**İlk lokal import:** 200 təklif oxundu, 198 yazıldı, 2 təkrar, 0 rədd. Brend 198, ölçü 191, köhnə qiymət 49 sətirdə var. Hamısı hələ məhsulla eşləşməyib.

## Araz scraper-i (12.12.2026)

Bazarstore ilə eyni qərar və məhdudiyyətlər: yazılı icazə yoxdur (**PENDING**), defolt olaraq bağlıdır (`ENABLED_SOURCES=araz`), canlı serverdə açılmayıb.

- Yalnız `/az/categories/…?page=N` səhifələri (5 kateqoriya × 2 səhifə = 10 sorğu, aralarında 2 saniyə). `/api/` və `/_next/` ünvanlarına sorğu göndərilmir.
- Məlumat səhifənin HTML-inə daxil edilmiş Next.js məlumatından oxunur (audit zamanı PENDING olan “JavaScript-siz HTML” sualı: **CONFIRMED**, qiymətlər HTML-dədir).
- Səhifələnmə `?page=N` ilə işləyir (**CONFIRMED**), amma səhifələr qismən üst-üstə düşür.
- `is_discount=true` olanda `discount_price` cari, `sales_price` köhnə qiymətdir.
- Brend və stok sahəsi yoxdur; `barcode` sahəsi daxili koddur, GTIN deyil.

**İlk lokal import:** 280 təklif oxundu, 208 yazıldı, 72 təkrar, 0 rədd. Ölçü 188, köhnə qiymət 65 sətirdə var.

## Tam kataloq çəkilişi (12.12.2026)

Sahibin qərarı ilə yuxarıdakı 10 səhifəlik nümunə genişləndirildi: Bazarstore-un 8, Araz-ın 14 kateqoriyası axırıncı səhifəsinə qədər oxunur (ən çox 600 səhifə, sorğular arasında 0.8 saniyə), hər məhsul üçün bir şəkil ünvanı saxlanır (şəkil yüklənmir). Yuxarıdakı “10 sorğu” və “2 saniyə” limitləri artıq qüvvədə deyil. İcazə statusu dəyişməyib: **PENDING**, yalnız lokal.

Nəticə: Bazarstore 7752, Araz 1891 təklif; 188 məhsul hər iki marketdə avtomatik tapıldı, 298 şübhəli cüt ADMIN yoxlamasını gözləyir.

## OBA scraper-i (12.12.2026)

Sahibin qərarı ilə, digərləri ilə eyni şərtlərlə: yazılı icazə yoxdur (**PENDING**), defolt bağlıdır (`ENABLED_SOURCES=oba`), yalnız lokal.

- Yalnız açıq `/products/?start=N` səhifəsi (saytın “Daha çoxuna bax” düyməsinin sorğusu), sorğular arasında 0.8 saniyə. `robots.txt` yalnız `/wp-admin/` qadağan edir.
- Bir sorğuya 24 məhsul gəlir (**CONFIRMED**); saytın düyməsi 30 addımla getdiyi üçün bəzi məhsulları buraxır.
- SKU və məhsul URL-i yoxdur: açar kimi məhsulun adı istifadə olunur. Ad dəyişsə, yeni təklif yaranacaq.
- Endirim və üzv qiyməti veb kataloqda göstərilmir. Sıfır qiymətli test yazıları rədd edilir.

**İlk lokal import:** 2913 təklif, 1902-sinin şəkli var.

## Açıq qalanlar (PENDING)

- Hər marketdən təkrar istifadə icazəsi (e-poçt ilə soruşmaq; cavabı bura əlavə etmək).
- Bazarstore: stokda olmayan məhsulun görünüşü; filiala görə qiymət fərqi.
- Araz: səhifələnmə; JavaScript-siz HTML; istifadə şərtləri.
- OBA: “Daha çoxuna bax” sorğusu; veb kataloq şərtləri.
- Bravo: digər format kataloqları; “İmtina” səhifəsi.
