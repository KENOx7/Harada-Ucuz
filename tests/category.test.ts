import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { categorize, categoryOfName } from "../src/services/category.service.js";
import { cleanDb } from "./helpers.js";
import { addPrice, makeOffer, makeStore } from "./price-helpers.js";

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

describe("categoryOfName", () => {
  it.each([
    ["Atena Qatıq 1,25 kq", "sud-yumurta"],
    ["Milla Süd 3.2% 1 L", "sud-yumurta"],
    ["Alma Yasil N, 1 kg", "meyve-terevez"],
    ["Persil Yuyucu toz, 5 kq", "temizlik"],
    ["Colgate Diş Məcunu Max Fresh", "gigiyena"],
    ["Xirdalan Pive 4.5% Li, 2 l", "alkoqol"],
    ["Xirdalan Alkoqolsuz Pivə 0.5 l", "icki"],
    ["Coca-Cola 330 ml", "icki"],
    ["Tess Earl Grey Qara Çay 200qr", "cay-qehve"],
    ["Milka Oreo Şokolad 300qr", "sirniyyat"],
    ["Süd Şokolad 100qr", "sirniyyat"],
    ["Günəbaxan Yağı 1 l", "bakaliya"],
    ["Kərə Yağı 82.5% 500qr", "sud-yumurta"],
    ["Mocuze Kərə Ətirli Qarğıdalı Yağı 1 l", "bakaliya"],
    ["Toyuq Bulyon 60qr", "bakaliya"],
    ["Dana Ciyər kq", "et-kolbasa"],
    ["Qızılbalıq File 170qr", "baliq"],
    ["Huggies Uşaq Bezi 28əd", "ushaq"],
    ["Pişik yemi 75 q", "heyvan"],
    ["Bağdat Çörəkotu Paket 75qr", "bakaliya"],
    ["Yuva Xəmir Mayası 80qr", "bakaliya"],
    ["Sante Crunchy Qozlu Baton 40qr", "sirniyyat"],
    ["N1 Extra Baton 400qr", "corek"],
    ["Club 4 Lapi Qızılbalıq Yaş Yem 100 qr", "heyvan"],
    ["Rollton Balıqqulağı 400gr", "bakaliya"],
    ["Valio pend cream cheese cold smoked salmon 180qr", "sud-yumurta"],
    ["Dr. Korner Çovdar Xlebsi Çörəkotu ilə 100qr", "corek"],
    ["Yummi Gummi Yumuşaq Şirniyyat 70q", "sirniyyat"],
    ["Pampers Uşaq Bezi Jumbo N4", "ushaq"],
    ["Təsərrüfat Sabunu 72% 180 Q", "temizlik"],
    ["Selpak Mətbəx Kağızı 3 Qat 2əd", "temizlik"],
    ["Grass Boru Açıcı Gel 750 ml", "temizlik"],
    ["Arkom Şirinləşdirici Tablet 186qr", "bakaliya"],
    ["Palette N5 Tünd Sarışın 110 ml", "gigiyena"],
    ["Duru Natural Zeytun Yağlı Maye Sabun 300ml", "gigiyena"],
    ["Avk Donmuş Şabalıd 500gr", "donmus"],
    ["Şabalıd kq", "quru-meyve-qoz"],
    ["Milli Dad Saç Lavaşı 10 ədəd", "corek"],
    ["H.L Ləyən 1 L Felix", "temizlik"],
    ["Alpro Badam 1l", "icki"],
    ["Abad Fındıq əzməsi 250 qr", "bakaliya"],
    ["Can Pa Ağ Noğul Araxisli 350 q", "sirniyyat"],
    ["Maqnum Mini Klassik Badam Ağ 360ml", "donmus"],
    ["Kabak kq", "meyve-terevez"],
    ["Siyəzən Donmuş Toyuq Qabda 1kq", "et-kolbasa"],
    ["Banvit Dondurulmuş Toyuq Nuggets 300qr", "donmus"],
    ["Ankara Makaron 500 Q Manti", "bakaliya"],
    ["Vici Xərçəng Çubuqları 500qr", "baliq"],
    ["Çudo Kokteyl 200 ml Şokolad", "sud-yumurta"],
    ["Nescafe Latte Plombir 15qr", "cay-qehve"],
    ["Algida Classic Vanil 65qr", "donmus"],
    ["Cay Stekan, 1 ədəd", "diger"],
    ["I'M Tea Gilemeyve 500ml", "icki"],
    ["Kletskaya Krinachka Kakao Vanilli Sirok 45qr", "sud-yumurta"],
    ["Göyçay Çanaq Pendiri 1kq", "sud-yumurta"],
    ["Çayka Avtomat Severnoe Siyanie 3kq", "temizlik"],
    ["Aus Jacobs Creek Qırmızı Turs Siraz 0.75l", "alkoqol"],
    ["Milvana Qəhvəyi Yumurta 10əd.", "sud-yumurta"],
    ["Ahmad Çay Ceylon 100qr", "cay-qehve"],
    ["Qidam Şəkər Tozu 5kq", "bakaliya"],
    ["Aquşa Süd Vitamin A,C 2.5% 200ml", "sud-yumurta"],
    ["MAREDO BADAM, 250 q", "quru-meyve-qoz"],
    ["Geo Tbilvino Qırmızı Kəmturş Saperavi 750ml", "alkoqol"],
    ["Hit Tuz Ruhu 600ml", "temizlik"],
    ["Seleste Skumbriya Yagda 240gr", "baliq"],
    ["Çərk Sos Moloç Ekstra 400qr", "et-kolbasa"],
    ["Abad Bakı Düşbərəsi 400qr", "donmus"],
    ["Nestle Südlü Yulaf Sıyığı (4 ay+) 200 qr", "ushaq"],
    ["Pure Milk Pendir Qafqaz", "sud-yumurta"],
    ["Maredo Snep Shokolad, 1 kg", "sirniyyat"],
    ["Maredo Iran Xurmasi, 250 gr", "quru-meyve-qoz"],
    ["Jinn Duzlu Ala Günəbaxan Tumu 200qr", "quru-meyve-qoz"],
    ["Abad Balqabaq Tumu Yağı 100ml", "bakaliya"],
    ["Abad Üyüdülmüş Qara İstiot 50 qr", "bakaliya"],
    ["Sevimli Kişmişli Keks 200qr", "sirniyyat"],
    ["Bebeto Turş Jelibon 80qr", "sirniyyat"],
    ["ALÇA LAVAŞ TURŞU KQ", "bakaliya"],
    ["SVALYA MYAU SÜD 250 ML ŞOKOLAD 2.3%", "sud-yumurta"],
    ["Bişmiş Mal Əti Konservi Semeyniy Byudjet 325qr", "et-kolbasa"],
    ["Sab Veçina Mal Əti", "et-kolbasa"],
    ["Doner Toyuq Eti, 1 kg", "et-kolbasa"],
    ["Columbus Krab Eti, 200 gr", "baliq"],
    ["Proxbost Pishikler Üçün Mal Eti 800qr", "heyvan"],
    ["ETI BALIK KRAKER, 70 q", "sirniyyat"],
    ["Xrusteam Ədviyyatlı Dana Əti Baqet 60qr", "sirniyyat"],
    ["DOGA ASSORTİ TURŞU 680 Q", "bakaliya"],
    ["EHRMANN XAMA 180 Q 15%", "sud-yumurta"],
    ["Milka Şokoladlı Süd 220 ml", "sud-yumurta"],
    ["Kinder 21qr Maxi Süd-Kakao", "sirniyyat"],
    ["Millennium Eskimo Perqament 15%, 65 gr", "donmus"],
    ["HELL SOYUQ KOFE 250 ML DUZLU KARAMEL", "icki"],
    ["RADUQA VKUSA BELARUSIYA KERE YAGI 82.5%", "sud-yumurta"],
    ["HOCHLAND 150GR PENDIR SENDVIC 8LI", "sud-yumurta"],
    ["Gipopo Südlü Balqabaqlı Buğdalı Sıyıq 5+", "ushaq"],
    ["Sevimli Dad Südlü Sosis kq 557", "et-kolbasa"],
    ["ÇERKİZ KOLBASA VARYON.DOKTOR SÜDLÜ KQ", "et-kolbasa"],
    ["Milli Sosis Kərə Yağı ilə 220qr", "et-kolbasa"],
    ["Kolbasa Pendiri Hisə Verilmiş 300qr", "sud-yumurta"],
    ["AĞ BORANI KQ", "meyve-terevez"],
    ["Bebi Prm Milk 7 Taxıllı 6m+ 200qr", "ushaq"],
    ["Sladonej Qatılaşdırılmış Süd Vafli 240qr", "sirniyyat"],
    ["Go Gold Kokteyl 8% Li, 450 ml", "alkoqol"],
    ["MOXITO KOKTEYL 450 ML BANKA", "icki"],
    ["ÇUDO KOKTEYL 200 ML ŞOKOLAD", "sud-yumurta"],
    ["SUN BAKERY QOĞAL ŞOR ƏDƏD", "corek"],
    ["Koopman Kokteyl Çöpü (200əd.)", "diger"],
    ["Gilezi Qirmizi Toyuq Yumurtasi, 1 ədəd", "sud-yumurta"],
    ["Abad Petək Badamlı Bal 400 qr", "bakaliya"],
    ["Aktivia İçməli Yogurt Natura 270qr", "sud-yumurta"],
    ["ARMUD DUŞES QIRMIZI KQ", "meyve-terevez"],
    ["VESELIY KRUQ LİMPART 750 ML DUŞES", "alkoqol"],
    ["GESAS JELLY GOLD KOLA ŞƏKƏRLİ KQ", "sirniyyat"],
    ["Badamlı Pet Qazsız 5 lt", "icki"],
    ["VİTADİET KARAMEL 44 Q ALBALI", "sirniyyat"],
    ["Blade Roll On, 50 ml", "gigiyena"],
    ["ZOLOTOY KRAY MARQARIN YAGI 72%, 1 kq", "sud-yumurta"],
    ["MERCİ TÜND ŞOKOLAD 100 Q 72%", "sirniyyat"],
    ["Svoboda 72% Sabun 200qr", "temizlik"],
    ["Nivea Sprey Men Ultra, 150 ml", "gigiyena"],
    ["FAIRY LIMONLU QAB SAMPUNU, 650 ml", "temizlik"],
    ["Berol Avto Maşın Yuma Şampunu 700ml", "temizlik"],
    ["SLEEPY YAŞ DƏSMAL 120 Lİ SITRUS", "ushaq"],
    ["Papi Nəm Salfet 120ədəd Qapaq ilə", "gigiyena"],
    ["Uşastıy Nyan Uşaq Paltar Yuyucu Tozu 800 qr", "temizlik"],
    ["AZƏRDUZ 1.5 KQ PAKET", "bakaliya"],
    ["JACOBS 12GR KOFE ORIGINAL 3V1 ASILQAN", "cay-qehve"],
    ["SELPAK TUALET KAĞIZI 4 LÜ PUDRA 3 QAT", "temizlik"],
    ["Abad Narşərab Klassik 250ml", "bakaliya"],
    ["BİZİM TARLA NAR ŞƏRAB 345 ML", "bakaliya"],
    ["FERSAN 500GR NAR SERAB S/Q", "bakaliya"],
    ["Hillside Premium Nar Şərabi 750ml", "alkoqol"],
    ["Ağ Şərab Sirkəsi Olitalia 0.5l", "bakaliya"],
    ["P.B RAKI BARDAĞI 205 ML 62708", "diger"],
    ["Magic Hero Kola Etirli Uşaq Sampani Sb 0.75 Lt", "icki"],
    ["ROSHEN SHOOTERS 150 Q BRANDY LİKOR", "sirniyyat"],
    ["VILLA SANDI PROSECCO DOC BRUT CEHRAYI 0.75LT", "alkoqol"],
    ["ÇİN KƏLƏMİ", "meyve-terevez"],
    ["SEBA 500GR KERE YAGI 82.5%", "sud-yumurta"],
    ["Meysari Mərcan Qırmızı Quru Şərab 750ml", "alkoqol"],
    ["Mərcan Donmuş Toyuq Qabda kq 3616", "et-kolbasa"],
    ["VİCİ SİYƏNƏK FİLE 240 Q", "baliq"],
    ["Raid Ağcaqanad Əleyhinə Maye 30 gecə 21 ml", "temizlik"],
    ["DOSHIRAK ƏRİŞTƏ 90 Q MAL ƏTLİ", "bakaliya"],
    ["Felix Sensation Pişiklər üçün Nəm Yem Ördək Əti ilə 75qr", "heyvan"],
    ["CƏNNƏT SERVELAT KQ", "et-kolbasa"],
    ["KONFİROM ŞALİMAR 2TB KONFET KQ", "sirniyyat"],
    ["SVALYA RYAJENKA 500 Q 3.2%", "sud-yumurta"],
    ["Alma Golden Super, 1 kg", "meyve-terevez"],
    ["Pomidor Çəhrayı kq", "meyve-terevez"],
    ["Şaftalı Nektarin, kq", "meyve-terevez"],
    ["Çiyələkli Kek 45qr", "sirniyyat"],
    ["Alma Şirəsi 1 l", "icki"],
    ["Kisel Albalı Paket 190qr", "sirniyyat"],
    ["Pul Bibər 50qr", "bakaliya"],
    ["Zəncəfil Təzə kq", "meyve-terevez"],
    ["Limon Ətirli Qabyuyan Maye 500ml", "temizlik"],
    ["Gordons Jin 1 l", "alkoqol"],
    ["Jack Daniels Tennessee 40% 0.5l", "alkoqol"],
    ["Dr.Pepper Original 330 ml", "icki"],
    ["Earl Grey 500 q", "cay-qehve"],
    ["Mutlu Farfalle 500qr", "bakaliya"],
    ["MAKFA 800GR PERLOVA POSET", "bakaliya"],
    ["Ovçular Sedef Krakovskaya 27218", "et-kolbasa"],
    ["DALĞA SYOMQA TİKƏ T/D KQ", "baliq"],
    ["AZƏRSÜD 1,5% 1 LT TETRA PAK", "sud-yumurta"],
    ["Ana-bala Ghee_0.91 Kg*6", "sud-yumurta"],
    ["Nevskiy 25 Kadr Slivocnim, 1 kg", "donmus"],
    ["Tendirim Tendir Choreyi (qara), 520 gr", "corek"],
    ["Skittles Fruits 38qr", "sirniyyat"],
    ["Fructis Shamp Split End 400ml", "gigiyena"],
    ["Raid Fly Insect Kill Aerozol 300ml", "temizlik"],
    ["Friso Gold 2 Qarışığı (6-12) 400qr", "ushaq"],
    ["4 Fəsil Pomidor Çeri 300 q", "meyve-terevez"],
    ["Fanat Qara Günəbaxan Tumları 70 qr", "quru-meyve-qoz"],
    ["Ankara vit ulduz sehriyar 500qr", "bakaliya"],
    ["Algida Dondurma 100ml", "donmus"],
  ])("%s → %s", (name, slug) => expect(categoryOfName(name)).toBe(slug));

  it.each([
    // Dad və tərkib sözü malın növünü dəyişmir.
    ["Felix Mal Əti 75qr", "heyvan"],
    ["Purina One Balaca Pişiklər üçün Toyuq Əti ilə 200qr", "heyvan"],
    ["Garnier Micellar Su Vitamin C 700ml", "gigiyena"],
    ["Rollman Chocolate Coated Biscuit, 110 gr", "sirniyyat"],
    ["Ferrero Rocher Milk Chocolate 90qr", "sirniyyat"],
    ["Milla Milk Chocolate Flavour 2.1% 200ml", "sud-yumurta"],
    ["Coca-Cola 1l", "icki"],
    ["Kendamil 3 Süd Qarışığı 800qr", "ushaq"],
    ["AGUSA 90GR PYURE ALMA-SHAFTALI 6+ PL/Q", "ushaq"],
    ["ABC 1.5KG CAMASIR TOZU DAG TERAVETI AVTOMAT", "temizlik"],
    ["Abc Çamaşır Suyu Lavanda 1kq", "temizlik"],
    ["Nivea 200 ml Təraş Geli Yumşaldıcı", "gigiyena"],
    ["FIRIN.PIDE ET ILE 200GR EDED", "corek"],
    ["Siyənək Yağda 200qr", "baliq"],
    ["PEYMAN 30GR FINDIK KAVRULMUS", "quru-meyve-qoz"],
    ["Bibər Acı 1 kq", "meyve-terevez"],
    ["SYOSS 500ML SAMPUAN VOLUME", "gigiyena"],
    ["SYMPHONY 300ML OSVEJITEL MORSKOY BRIZ", "temizlik"],
    ["Yubilenoye Pechenye 268qr", "sirniyyat"],
    ["Premier Compact Chocolate Siqaret", "diger"],
  ])("yeni mallar: %s → %s", (name, slug) => {
    expect(categorize([name])).toBe(slug);
  });

  it("naməlum ad null, categorize isə 'diger' qaytarır", () => {
    expect(categoryOfName("XYZ 123")).toBeNull();
    expect(categorize(["XYZ 123"])).toBe("diger");
  });

  it("məhsulun bütün market adları üzrə ən çox səs qalib gəlir", () => {
    expect(categorize(["Xəmir", "Süd 1 L", "Qatıq", "Pendir"])).toBe("sud-yumurta");
  });
});

describe("GET /categories və /products?category=", () => {
  it("yalnız qiyməti olan məhsulları sayır; süzgəc kateqoriyaya görə işləyir", async () => {
    const store = await makeStore("cat-store");
    const make = (name: string, category: string | null) =>
      prisma.product.create({ data: { name, brand: "T", packSize: 1000, packUnit: "ML", category } });
    const milk = await make("Süd", "sud-yumurta");
    const noPrice = await make("Qatıq", "sud-yumurta");
    const apple = await make("Alma", "meyve-terevez");
    for (const p of [milk, apple]) await addPrice((await makeOffer(store.id, p.id)).id, "2.00");
    await makeOffer(store.id, noPrice.id);

    const cats = await request(app).get("/categories");
    expect(cats.status).toBe(200);
    expect(cats.body.data).toEqual([
      { slug: "meyve-terevez", name: "Meyvə və tərəvəz", count: 1 },
      { slug: "sud-yumurta", name: "Süd məhsulları və yumurta", count: 1 },
    ]);

    const filtered = await request(app).get("/products?category=sud-yumurta&priced=true");
    expect(filtered.body.data.map((p: { id: string }) => p.id)).toEqual([milk.id]);
    expect((await request(app).get("/products?category=sud-yumurta")).body.total).toBe(2);
  });

  it("naməlum kateqoriya → 400", async () => {
    expect((await request(app).get("/products?category=hack")).status).toBe(400);
  });
});
