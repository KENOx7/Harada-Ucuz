import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { sizeFromName } from "../src/ingestion/size-from-name.js";
import { signToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { compareNames, nameWords, recheck, runAutoMatch } from "../src/services/auto-match.service.js";
import { cleanDb } from "./helpers.js";
import { addPrice, makeStore } from "./price-helpers.js";

const adminAuth = `Bearer ${signToken({ sub: "11111111-1111-4111-8111-111111111111", role: "ADMIN" })}`;
const userAuth = `Bearer ${signToken({ sub: "11111111-1111-4111-8111-111111111111", role: "USER" })}`;

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

describe("nameWords: eyni sayılan yazılışlar", () => {
  it.each([
    ["Coca-Cola® 1 l", "COCA COLA 1 L"],
    ["Soğan 1kq", "SOĞAN KQ"],
    ["Patron Yaquar Ala Tum 100 qr", "PATRON YAQUAR  ALA TUM 100 Q"],
    ["Süd 3,2% Milla", "MİLLA SUD 3.2%"],
    ["Коfе Jacobs Monarch", "Kofe Jacobs Monarch"],
    ["Dr. Schär Maya", "DR SCHAR MAYA"],
    ["Si\u0307yəzən Toyuq", "SIYEZEN TOYUQ"],
    ["Shah Gold Earl Grey 200q", "ŞAX GOLD EARL GRAY 200 Q"],
    ["Şax Early Grey 400 qr", "SHAH EARL QREY 400 Q"],
  ])("%s = %s", (a, b) => {
    expect(nameWords(a)).toEqual(nameWords(b));
  });

  it.each([
    ["Süd 3.2%", "Süd 1.5%"],
    ["Kompot Yemişanlı Feyxoa", "Kompot Feyxoa"],
    ["Cola", "Cola Zero"],
  ])("%s ≠ %s", (a, b) => {
    expect(nameWords(a)).not.toEqual(nameWords(b));
  });
});

// Cütlər ADMIN-in real qərarlarından götürülüb.
describe("compareNames", () => {
  const compare = (a: string, b: string) => compareNames(nameWords(a), nameWords(b));

  it.each([
    ["3 Jelaniya Ketçup Çili 250 qr", "3 JELANİYA KETÇUP ÇİLİ 250 Q PKT"],
    ["Consul Zeytun Yağı (Şüşə Qabda) 1 l", "CONSUL ZEYTUN YAĞI 1 L ŞÜŞƏ"],
    ["Harika Manqo Ananas Qazlı 250ml", "HARIKA QAZLI SU 250 ML MANQO ANANAS"],
    ["Berqa Earl Grey 450qr", "BERQA ÇAY EARL GREY 450 Q"],
    ["Fitness Kefir Qaymaq 800qr 4760032203621", "QAYMAQ FITNESS KEFİR 800 Q"],
    ["Berrak Bibər Turşu Acı 370qr", "BERRAK ACI BİBƏR TURŞUSU 370 Q"],
    ["Lays Paprika 140 qr", "LAYS CİPS 140 Q PAPRİKA"],
    ["Alemshah Shokoladli Chips, 100 gr", "ALEMŞAH ŞOKOLADLI ÇİPS 100 Q"],
    ["Cənnət Lyubitelskaya 1kq", "CƏNNƏT KOLBASA LYUBİTELSKAYA KQ"],
    ["6719 Nestle Südlü Şokolad 82 qr", "NESTLE ŞOKOLAD 82 Q SÜDLÜ"],
    ["Fuse Tea Şaftalı 1lt", "FUSE İCE TEA ŞAFTALI 1L"],
    ["Natura Nar Şirəsi 1l", "NATURA M.ŞİRƏSİ 1 L NAR TP"],
    ["Selpak Tualet Kağızı 8 əd", "SELPAK TUALET KAĞIZI 8 Lİ"],
    // Yazılış fərqləri
    ["Yashkino Albalı Pechenye 137qr", "YASKINO PEÇENYE 137 Q ALBALILI"],
    ["Maccoffe Di Torino Cappuccino 25qr", "MACCOFFEE KAPUÇİNO Dİ TORİNO 25 Q"],
    ["Uludağ Gazozu 1lt", "ULUDAĞ QAZOZ 1 L"],
    ["Doktor Milk Xama 15% 300qr", "DR.MİLK XAMA 300 Q 15%"],
    ["HƏYAT QİDA GURCU PENDİRİ KQ", "PENDIR H.QIDA GURCU KG"],
    ["Armud Meşə Gözəli 1kq", "MVT.ARMUD MESE GOZELI KG"],
    ["Rosko Pörtləmə sosis, kq", "SOSISKA ROSKO PORTLEME HALAL KG"],
    ["Ahmad Yaşıl Çay Jasmin 25x2 qr", "AHMAD 25X2GR YASIL CAY JASMIN"],
  ])("eynidir: %s = %s", (a, b) => {
    expect(compare(a, b)).toBe("same");
  });

  it.each([
    ["Shokki Mokki Şokolad Yağı 220 qr", "SHOKKI MOKKI DUO ŞOKOLAD YAĞI 220 Q"],
    ["Bizim Tarla Kompot Yemişanlı Feyxoa 1lt", "BIZIM TARLA KOMPOT 1 L FEYXOA"],
    ["Persil Yuyucu Gel 2.145l", "PERSIL YUYUCU GEL 2.145 L GÜL"],
    ["Jacobs Kofe Monarch Şüşə 190gr", "JACOBS MONARCH İNTENSE KOFE 190 Q ŞÜŞƏ"],
  ])("ADMIN-in səhv dedikləri avtomatik birləşmir: %s / %s", (a, b) => {
    expect(compare(a, b)).toBe("ask");
  });

  it("saç boyasının tonu fərqlidirsə ayrı maldır", () => {
    expect(compare("Garnier Saç Boyası 4.15", "GARNIER SAÇ BOYASI 3.23")).toBe("different");
  });

  it("dad və növ fərqi avtomatik birləşmir", () => {
    expect(compare("Hicaz Sosis Kq", "HİCAZ SOSİSKA PENDİRLİ KQ")).not.toBe("same");
    expect(compare("Ovçular Külləmə Sosis kq", "OVÇULAR KÜLLƏMƏ KOLBASA KQ")).toBe("different");
    expect(compare("Elidor Güclü Şampun 400ml", "ELIDOR GÜCLÜ BALZAM 400 ML")).toBe("different");
  });

  it("qutu ilə tək mal avtomatik birləşmir", () => {
    expect(compare("Sirab 500 ml Qazlı 20-li", "SIRAB SU 500 ML QAZLI")).not.toBe("same");
    expect(compare("Eti Puf Kakao 18 qr 48 ədəd", "ETI PUF 18 Q KAKAO")).not.toBe("same");
    expect(compare("Ülker Albeni 8li 320qr", "ÜLKER ALBENİ 8Lİ 320 Q")).toBe("same");
  });

  it.each([
    ["Bismak Vafli Limonlu 300qr", "BISMAK VAFLI 300 Q KAKAOLU"],
    ["Süd 3.2%", "Süd 1.5%"],
    ["Ketçup Şüşə", "Ketçup Paket"],
    ["BORJOMI 330ML QAZLI SU D/Q", "BORJOMI 330ML QAZLI SU S/Q"],
    ["Parmalat Süd 1.8% Uht 1l", "Parmalat Süd Laktozasız 1.8% 1l"],
    ["Lays Xama Soğan 140qr", "Lays Stax Xama Soğan 140qr"],
    ["Bizim Tarla Xiyar Turşusu 670qr", "Bizim Tarla Bolqar Usulu Xiyar Turşusu 670qr"],
    ["Aura Tualet Kağızı 4əd", "Aura Tualet Kağızı Perfumed 4əd"],
    ["Crystalex Qabyuyan Maye Limon 450ml", "Crystalex Qabyuyan Maye Diamond Limon 450ml"],
    ["Roshen Johnny Krocker Şokolad kq", "ROSHEN JOHNNY KROCKER ŞOKOLAD KOKOS KQ"],
    ["Valio Kərə Yağı 500qr", "Valio Fin Kərə Yağı 79% 500qr"],
    ["Bostan Xiyar Turşusu 2kq", "Bostan Lənkaran Xiyar Turşu 2kq"],
  ])("fərqlidir, soruşulmur: %s / %s", (a, b) => {
    expect(compare(a, b)).toBe("different");
  });
});

describe("sizeFromName", () => {
  it.each([
    ["La Molisana Fusilli 400 g", "400 g"],
    ["Fıstıq Xiang Nong 185qr (1x48)", "185qr"],
    ["BEBETO COLA 80 GR 1X12", "80 GR"],
    ["Sun Salfet 29*30cm", undefined], // ölçü sm ilədir, götürülmür
    ["Pero Süfrə Salfeti 20 ədəd", "20 ədəd"],
    ["LIFE TUALET KAĞIZI 8 Lİ 3 QAT", "8 ədəd"],
    ["SUN BAKERY EKLER ƏDƏD", "1 ədəd"],
    ["ALBENİ 8Lİ 320 Q", "320 Q"], // çəki varsa say yox, çəki götürülür
    ["Ozmo Happy 6x24x37.5qr", undefined],
    ["HYLEYS 25X1.5GR ORG.YASIL CAY", "37.5 GR"], // kiçik paketlər: ümumi çəki
    ["Danone Rastiska 6*45gr Çiyələk", "270 gr"],
    ["Merci Helle 10x250 qr Storck", "250 qr"], // 10-dan çox iri paket: topdan satış qutusu
    ["Uludağ Su 6x500 ml", undefined], // 6-lıq blok da ola bilər, tək də
    ["Papi Salfet 22*25sm 60əd", "60 ədəd"],
    ["AURA QUTU DƏSMAL 100 LÜ SPR SOFT 21X20", "100 ədəd"],
    ["Molfix Uşaq Bezi N4 3D Maxi (52 ədədli)", "52 ədəd"],
    ["Always Ultra Normal 16", "16 ədəd"],
    ["Tess Sunrise Atma Çay 25 Ədədli, 1.8 gr", "45 qr"],
    ["PENDIR SEBA AG KG", "1 kq"],
    ["Armud Düşeskq", "1 kq"],
    ["Papia Metbex Desmali Yeni 3 Qat 2 Rulon", "2 ədəd"],
    ["Garnier Color Naturals Saç Boyası 4.15", "1 ədəd"],
    ["COLGATE DİŞ FIRÇASI 360", "1 ədəd"],
    ["Colgate Diş Məcunu Max White", undefined], // həcmi bilinmir
    ["POLIKUR MOP 50 SM", undefined],
  ])("%s → %s", (name, size) => {
    expect(sizeFromName(name)).toBe(size);
  });
});

async function offer(storeId: string, rawName: string, rawSize: string | null, price = "2.00") {
  const created = await prisma.storeOffer.create({
    data: {
      storeId,
      rawName,
      rawSize,
      sourceKey: randomUUID(),
      sourceUrl: "https://example.com/x",
      imageUrl: "https://example.com/x.png",
      channel: "WEB",
      lastSeenAt: new Date(),
    },
  });
  await addPrice(created.id, price);
  return created;
}

const productOf = async (id: string) => (await prisma.storeOffer.findUniqueOrThrow({ where: { id } })).productId;
const twoStores = async () => [await makeStore("a"), await makeStore("b")];

describe("uyğunlaşdırma botu", () => {
  it("iki marketdəki eyni malı bir məhsula bağlayır və yoxlama qeydi yaradır", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Coca-Cola® 1 l", "1 l");
    const y = await offer(b.id, "COCA COLA 1 L", "1 L");

    expect(await runAutoMatch()).toMatchObject({ created: 1, linked: 1, suggested: 0 });

    expect(await productOf(x.id)).toBe(await productOf(y.id));
    expect(await prisma.matchReview.findMany()).toMatchObject([{ kind: "AUTO", score: 100, verdict: null }]);
  });

  it("ölçü fərqlidirsə ayrı məhsullardır", async () => {
    const [a, b] = await twoStores();
    await offer(a.id, "Pepsi 1 l", "1 l");
    await offer(b.id, "Pepsi 2 l", "2 l");

    expect(await runAutoMatch()).toMatchObject({ created: 2, linked: 0, suggested: 0 });
  });

  it("fərqli barkodlu təkliflər eyni ad olsa da birləşmir", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Tuborg Pivə 500 ml", "500 ml");
    const y = await offer(b.id, "TUBORG PİVƏ 500 ML", "500 ML");
    await prisma.storeOffer.update({ where: { id: x.id }, data: { rawGtin: "4760000600582" } });
    await prisma.storeOffer.update({ where: { id: y.id }, data: { rawGtin: "4760000602289" } });

    expect(await runAutoMatch()).toMatchObject({ created: 2, linked: 0, suggested: 0 });
    expect(await productOf(x.id)).not.toBe(await productOf(y.id));
  });

  it("biri barkod yazmırsa, ad uyğundursa birləşir", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Tuborg Pivə 500 ml", "500 ml");
    const y = await offer(b.id, "TUBORG PİVƏ 500 ML", "500 ML");
    await prisma.storeOffer.update({ where: { id: x.id }, data: { rawGtin: "4760000600582" } });

    expect(await runAutoMatch()).toMatchObject({ created: 1, linked: 1 });
    expect(await productOf(x.id)).toBe(await productOf(y.id));
  });

  it("oxşar adı birləşdirmir, yalnız təklif edir", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Bizim Tarla Kompot Yemişanlı Feyxoa 1 l", "1 l");
    const y = await offer(b.id, "BIZIM TARLA KOMPOT 1 L FEYXOA", "1 L");

    expect(await runAutoMatch()).toMatchObject({ created: 2, suggested: 1 });

    expect(await productOf(x.id)).not.toBe(await productOf(y.id));
    expect(await prisma.matchReview.findFirstOrThrow()).toMatchObject({ kind: "SUGGESTED", score: 80 });
  });

  it("ölçüsü bilinməyən malı atlayır", async () => {
    const [a] = await twoStores();
    await offer(a.id, "Yumurta", null);
    expect(await runAutoMatch()).toMatchObject({ created: 0, skippedNoSize: 1 });
  });

  it("ölçü sahəsi boşdursa addan oxuyur və yadda saxlayır", async () => {
    const [a] = await twoStores();
    const x = await offer(a.id, "Salfet 70əd", null);

    expect(await runAutoMatch()).toMatchObject({ created: 1, skippedNoSize: 0 });
    expect((await prisma.storeOffer.findUniqueOrThrow({ where: { id: x.id } })).rawSize).toBe("70 ədəd");
  });

  it("təkrar işləyəndə heç nəyi yenidən bağlamır", async () => {
    const [a, b] = await twoStores();
    await offer(a.id, "Pepsi 2 l", "2 l");
    await offer(b.id, "PEPSI 2 L", "2 L");
    await runAutoMatch();

    expect(await runAutoMatch()).toEqual({ linked: 0, created: 0, suggested: 0, skippedNoSize: 0, merged: 0, dismissed: 0 });
    expect(await prisma.product.count()).toBe(1);
  });

  it("sonradan gələn market mövcud məhsula bağlanır", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Pepsi 2 l", "2 l");
    await runAutoMatch();
    const y = await offer(b.id, "PEPSI 2 L", "2 L");

    await runAutoMatch();

    expect(await productOf(y.id)).toBe(await productOf(x.id));
  });
});

// ADMIN-in "hamısı düzdür, niyə soruşur" dediyi cütlər.
describe("compareNames: soruşulmamalı olanlar", () => {
  it.each([
    ["ASTARA DUYUSU 900GR DUYU YUMRU POSET", "Astara Düyüsu Yumru 900qr"],
    ["Zedazeni Düşes Limonadı 500ml", "Zedazeni Düşes Şüşə 500 ml"],
    ["Bioblas Şampun Complex B19 Bütün Saçlar üçün 360 ml", "Bioblas Sampun Complex B19 Butun Saclar, 360 ml"],
    ["Pınar Salam Ac-bitir Hindi Böyük Dilim 60qr", "Pinar Ac Bitir Hind Böyuk Dilim 60qr"],
    ["Aura Tualet Kağızı Ətirli Dekorlu 3 Qat 8əd", "AURA TUALET KAĞIZI 8 Lİ ƏTİRLİ 3 QAT"],
    ["Xoman Farm Lux Spred Yağ 82%, 1 kg", "XOMAN FARM BİTKİ YAĞ SPREDİ 1 KQ LUX 82%"],
    ["Xoman Farm Lux Spred Yağı 82% 1kq", "XOMAN FARM LUX BİTKİ YAĞ SPREDİ 82% KQ"],
    ["Ulker Dankek 8kek Mini Bananlı Keks 162 qr", "Ülker Mini Bananlı 8 Kek 162 Qr"],
    ["Parmalat Qaymaq Şef UHT İçki üçün 11% 500qr", "PARMALAT QAYMAQ 500 Q ŞEF İÇKİ ÜÇÜN 11%"],
    ["Jacobs Monarch 3-ü 1-də 15qr", "Jacobs Monarch 15qr Kofe 3-ü 1-də"],
    ["NAXCIVAN DUZU 1KG 2CI NOV QUTU", "NAXCIVAN DUZU 1 KQ 2 Cİ NÖV"],
    ["MILLA 450GR QAYMAQLI KEND QATIGI 6% S/Q", "MİLLA QAYMAQLI KƏND QATIĞI 450 Q 6%"],
    ["Final Earl Grey Qara Çay 450q Qutu", "Final Qara Çay Earl Grey 450qr"],
    ["Shax Gold Earl Grey Qara Çay 400qr", "Şax Earl Grey Qara Çay 400 Qr"],
    ["Efsane Super Sert Pive Banka 10 %, 450 ml", "EFSANE SƏRT PİVƏ 450 ML SUPER BANKA"],
  ])("%s = %s", (a, b) => {
    expect(compareNames(nameWords(a), nameWords(b))).toBe("same");
  });

  it.each([
    ["Brest-Litovsk Pendir Holland 45%", "Brest Litovsk Pendir Çedar 45%"],
    ["Pendir Brest-litovsk 45%", "Brest-litovsk Pendir Maasdam 45%"],
    ["BREST LİTOVSK PENDİR 45%", "BREST-LITOVSK PENDIR TILZITER 45% VAKUUM"],
    ["Ahmad Tea Yaşıl Çay", "Ahmad Tea Jasmin Yaşıl Çay"],
    ["Mercan Təzə Toyuq", "Mercan Təzə Toyuq Filesi"],
  ])("növü fərqlidir, soruşulmur: %s / %s", (a, b) => {
    expect(compareNames(nameWords(a), nameWords(b))).toBe("different");
  });

  it("eyni növün iki yazılışı birləşir", () => {
    const a = nameWords("BREST-LITOVSK PENDIR QOLLANDSKIY 45%");
    expect(compareNames(a, nameWords("Brest-Litovsk Pendir Holland 45%"))).toBe("same");
  });

  it("alkoqolsuz pivə adi pivə ilə birləşmir", () => {
    expect(compareNames(nameWords("Xırdalan 0% Banka Pivə"), nameWords("XIRDALAN PİVƏ BANKA"))).not.toBe("same");
  });

  it("şüşə ilə banka ayrı mallardır", () => {
    expect(compareNames(nameWords("Cola Şüşə"), nameWords("Cola Banka"))).toBe("different");
  });
});

describe("compareNames: qısaltma, tərcümə və marka yazılışı", () => {
  it.each([
    ["NESCAFE 14.5GR KOFE 3V1 STRONG POSET", "Nestle Nescafe Strong 3-ü 1-də Qəhvə 14.5qr"],
    ["Nescafe 3in1 Classic 14.5qr", "Nestlé Nescafé 3ü1-də Classic 14.5qr"],
    ["HEAD & SHOULDERS 600ML 2V1 MENTOL", "Head&Shoulders 2-si 1-də Mentol 600 ml"],
    ["Blade Mountain Fresh Deo Sprey Kişi 150ml", "BLADE DEO 150 ML MOUNTAIN FRESH MEN"],
    ["COLGATE DİŞ MCN 100 ML KÖMÜR", "Colgate Diş Məcunu Kömür 100ml"],
    ["LOREAL ELSEVE BALZAM 300 ML KOLLAGEN", "Elseve Balzam Kollagen 300ml"],
  ])("%s = %s", (a, b) => {
    expect(compareNames(nameWords(a), nameWords(b))).toBe("same");
  });

  it.each([
    ["Kent Qarğıdalı Nişastası 200qr", "KENTON QARĞIDALI NİŞASTASI 200 Q"],
    ["Ankara Vermişel 400qr", "Ankara Əriştə 400qr"],
    ["Azərçay Qara Çay 100qr", "AZERÇAY ƏTİRLİ QARA ÇAY 100 Q"],
    ["Orion Boxer XL", "Orion Boxer XXL"],
    ["Duru Duş Geli Okean 450ml", "DURU DUŞ GELİ 450 ML KAKTUS"],
  ])("ayrı mallardır: %s / %s", (a, b) => {
    expect(compareNames(nameWords(a), nameWords(b))).not.toBe("same");
  });
});

describe("compareNames: şəkillərlə yoxlananda ayrı çıxan mallar", () => {
  it.each([
    ["Aura Tualet Kagızı 4əd", "AURA TUALET KAĞIZI 4 LÜ LAVANDA 3 QAT"],
    ["Selpak Tualet Kağızı 8əd", "Selpak Tualet Kağızı 8əd Ətirli"],
    ["PAPIA TUALET KAGIZI 4 KAT 4-LU DELUXE ETIRLI", "Papia Tualet Kağızı Deluxe 4 Qat 4əd"],
    ["SUN TUALET KAĞIZI 4 LÜ 2 QAT EKONOM", "SUN PAPER TUALET KAGIZI 4LU 2 QAT"],
    ["PARMALAT SÜD 1.8% 1L", "Parmalat sud uht kollagen 1.8% 1lt"],
    ["Axe Deo Black 150ml", "AXE 150ML DEODORANT BLACK NIGHT"],
    ["LAYS CİPS 140 Q PAPRİKA", "LAYS DALĞAVARİ CİPS 140 Q PAPRİKA"],
    ["KAANLAR 200GR MOZZARELLA PENDIR", "KAANLAR MOZZARELLA PENDİR 200 Q RƏNDƏ"],
    ["Alpen Gold Fındıqlı Şokolad 85qr", "Alpen Gold Findiqli-uzumlu Plitka Sokolad, 85 gr"],
    ["Bizim Tarla Soyulmuş Pomidor 640ml", "BİZİM TARLA SOYUL.DOĞRAN. POMİDOR 640 Q"],
    ["AURA TUALET KAGIZI 8LI 3 QAT FRESCO", "AURA TUALET KAĞIZI 8 LI 3 QAT"],
    ["ROSHEN 150GR LOVITA PECENYE DARK SOKOLADLI", "ROSHEN 150GR LOVITA PECENYE SOKOLADLI"],
    ["PALMOLIVE 250ML DUS GELI SPORT", "Palmolive Duş Geli 250ml"],
    ["GARNIER COLOR NATURALS SAC BOYASI 6/25", "GARNIER COLOR NATURALS SAC BOYASI 6/34"],
    ["BIOMIO 90GR SABUN APELSIN LAVANDA", "BİO MİO SABUN 90 Q LAVANDA JASMİN"],
    ["ORION CHOCO PIE 360 Q COLA", "Orion Choco Pie Portağallı Peçenye 360qr"],
    ["Loreal Excellence N10 Saç Boyası", "Loreal Excellence Saç Boyası N100"],
    ["İskel Çili Sousu Acılı 200qr", "İskel Çili Sousu Acılı Sarımsaqlı 200qr"],
  ])("%s / %s", (a, b) => {
    expect(compareNames(nameWords(a), nameWords(b))).toBe("different");
  });

  it("Kotex Active ayrı seriyadır", () => {
    expect(compareNames(nameWords("Kotex Tampon Normal 16"), nameWords("Kotex Active Tampon Normal 16 əd"))).not.toBe("same");
  });

  it.each([
    ["AURA TUALET KAGIZI 4LU 3 QAT PERFUMED", "Aura Tualet Kağızı 3 Qat 4əd Ətirli"],
    ["TAMASHAEE MIAD 2KG DUYU KISE", "TAMASHAEE BASMATİ DÜYÜ 2 KQ KİSƏ"],
    ["LAYS 140GR CIPS PAPRIKA RIFLENIE", "LAYS DALĞAVARİ CİPS 140 Q PAPRİKA"],
    ["BIOBLAS 360ML ANTİSTRES ŞAMPUN", "Bioblas Şampun Anti-Stres 360 ml"],
    ["Pakmaya Düyü Unu 200 qr", "PAKMAYA 200GR PIRINC UNU"],
    ["Pure Sense Maye Sabun Sun Kiss 300ml", "Pure Sense Maye Sabun Sunkiss 300ml"],
    ["NESTLE KİTKAT ŞOKOLAD 40 Q", "NESTLE 40GR KIT-KAT SOKOLAD"],
    ["JIM BEAM VISKI 700 ML WHITE", "Jim Bean White Viski"],
    ["BERQA ÇAY EARL GREY 48 Q", "BERQA E.GREY 48GR"],
    ["Uvelka Manni Yarması 700qr", "UVELKA MANNA YARMASI 700 Q"],
    ["DUREX PREZERVATİV KLASSİK", "Durex Qoruyucu Klassik"],
    ["Fit Kit Wellnut Crispy 45gr", "Fitkit Wellnut Crispy 45 qr"],
    ["PALMOLİVE MAYE SABUN 300 ML ZEYTUN", "PALMOLIVE 300ML MAYE SABUN OLIVE"],
    ["COLGATE DİŞ MƏCUNU 100 ML KÖMÜR", "Colgate Diş Macunu Charcoal 100ml"],
    ["FELIX PİŞİK YEMİ 75 Q MAL ƏTİ TOMATDA", "Felix Sensation Pişik Yemi Mal Əti Tomatda 75qr"],
    ["Duru Sabun Limon 90qr", "Duru Limon Ətirli Sabun 90qr"],
  ])("eyni qalır: %s = %s", (a, b) => {
    expect(compareNames(nameWords(a), nameWords(b))).toBe("same");
  });
});

describe("bir mal bir neçə marketdə", () => {
  it("üç market üç cür yazıbsa, hamısı bir məhsul olur", async () => {
    const [a, b] = await twoStores();
    const c = await makeStore("c");
    const x = await offer(a.id, "Zedazeni Düşes Limonadı", "500ml");
    const y = await offer(b.id, "ZEDAZENI LİMONAD DUŞES", "500 ML");
    const z = await offer(c.id, "Zedazeni Düşes Şüşə", "500 ml");

    await runAutoMatch();

    expect(new Set([await productOf(x.id), await productOf(y.id), await productOf(z.id)]).size).toBe(1);
    expect(await prisma.matchReview.count({ where: { kind: "SUGGESTED" } })).toBe(0);
  });

  it("bir market eyni malı iki cür yazıbsa, o da birləşir", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "N1 Saçaq Pendir", "1 kq");
    const y = await offer(a.id, "N1 Saçaq Pendiri", "1 kq");
    const z = await offer(b.id, "N1 SACAQLI PENDIR KQ", "1 kq");

    await runAutoMatch();

    expect(new Set([await productOf(x.id), await productOf(y.id), await productOf(z.id)]).size).toBe(1);
  });
});

describe("yenidən yoxlama", () => {
  it("yalnız qablaşdırma sözü fərqlidirsə özü birləşdirir", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Ketçup Çili 250 qr", "250 qr");
    const y = await offer(b.id, "KETÇUP ÇİLİ 250 Q PKT", "250 Q");

    expect(await runAutoMatch()).toMatchObject({ merged: 1 });

    expect(await productOf(x.id)).toBe(await productOf(y.id));
    expect(await prisma.product.count({ where: { isActive: true } })).toBe(1);
    expect(await prisma.matchReview.findMany()).toMatchObject([{ kind: "AUTO", verdict: null }]);
  });

  it("qiymətlər çox fərqlidirsə, adı oxşar olanı özü birləşdirmir", async () => {
    const [a, b] = await twoStores();
    await offer(a.id, "Ketçup Çili 250 qr", "250 qr", "2.00");
    await offer(b.id, "KETÇUP ÇİLİ 250 Q PKT", "250 Q", "3.50");

    expect(await runAutoMatch()).toMatchObject({ merged: 0 });
  });

  it("adı hərfi-hərfinə eynidirsə qiymət fərqi 2 dəfəyə qədər ola bilər", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Ketçup Çili 250 qr", "250 qr", "2.00");
    const y = await offer(b.id, "KETÇUP ÇİLİ 250 Q", "250 Q", "3.60");
    await runAutoMatch();
    expect(await productOf(x.id)).toBe(await productOf(y.id));
  });

  it("adı eyni, qiyməti isə çox fərqli olan təklifi mövcud məhsula bağlamır (kivi / qurudulmuş kivi)", async () => {
    const [a, b] = await twoStores();
    const fresh = await offer(a.id, "Kivi kq", "1 kq", "2.99");
    await runAutoMatch();
    const dried = await offer(b.id, "KİVİ KQ", "1 kq", "15.99");
    await runAutoMatch();
    expect(await productOf(dried.id)).not.toBe(await productOf(fresh.id));
  });

  it("bir marketin qiyməti fərqli iki elanını birləşdirmir, qiyməti eynidirsə birləşdirir", async () => {
    const [a] = await twoStores();
    const make = async (name: string, price: string) => {
      const o = await offer(a.id, name, "8 ədəd", price);
      const p = await prisma.product.create({ data: { name, brand: "X", packSize: 8, packUnit: "EA", category: "diger" } });
      await prisma.storeOffer.update({ where: { id: o.id }, data: { productId: p.id } });
      return o.id;
    };
    const scented = await make("AURA TUALET KAGIZI 8LI ETIRLI", "10.35");
    const perfumed = await make("AURA TUALET KAGIZI 8LI PERFUMED", "12.90");
    const color = await make("PERWOLL GEL COLOR 8LI", "10.89");
    const rengli = await make("PERWOLL GEL RENGLI 8LI", "10.89");
    await recheck();
    expect(await productOf(perfumed)).not.toBe(await productOf(scented));
    expect(await productOf(rengli)).toBe(await productOf(color));
  });

  it("qrupdakı adlardan biri növü açıq yazıbsa, adi malı o qrupa qatmır", async () => {
    const [a, b] = await twoStores();
    const c = await prisma.store.create({ data: { name: "Üçüncü market", slug: "ucuncu", baseUrl: "https://ucuncu.az" } });
    const plain = await offer(a.id, "Aura Salfet 100 q", "100 q");
    await runAutoMatch();
    // ADMIN əvvəllər ətirlisini də bura birləşdirib.
    const scented = await offer(b.id, "Aura Salfet Lavanda 100 q", "100 q");
    await prisma.storeOffer.update({ where: { id: scented.id }, data: { productId: await productOf(plain.id) } });
    const other = await offer(c.id, "Aura Salfet Poset 100 q", "100 q");
    await runAutoMatch();
    expect(await productOf(other.id)).not.toBe(await productOf(plain.id));
  });

  it("ölçünü biri ml, o biri qr yazıbsa yenə birləşir", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Ketçup Çili 250 qr", "250 qr");
    const y = await offer(b.id, "KETÇUP ÇİLİ 250 ML", "250 ml");
    await runAutoMatch();
    expect(await productOf(x.id)).toBe(await productOf(y.id));
  });

  it("məhsulun öz adına yox, bütün təkliflərinin adına baxır", async () => {
    const [a, b] = await twoStores();
    const c = await makeStore("c");
    const x = await offer(a.id, "Ketçup Çili 250 qr", "250 qr");
    await offer(b.id, "KETÇUP ÇİLİ 250 Q", "250 Q");
    await runAutoMatch();
    // Məhsulun adı köhnəlib: təkliflər başqa malı göstərir
    await prisma.product.update({ where: { id: (await productOf(x.id))! }, data: { name: "Ketçup Şirin 250 qr" } });
    const wrong = await offer(c.id, "Ketçup Şirin 250 qr", "250 qr");
    await runAutoMatch();
    expect(await productOf(wrong.id)).not.toBe(await productOf(x.id));
  });

  it("iki namizəd varsa heç birini birləşdirmir", async () => {
    const [a, b] = await twoStores();
    await offer(a.id, "Ketçup Çili", "1 l");
    await offer(b.id, "Ketçup Çili Paket", "1 l");
    await offer(b.id, "Ketçup Çili Şüşə", "1 l");

    expect(await runAutoMatch()).toMatchObject({ merged: 0 });
  });

  it("ADMIN-in ayırdığını yenidən birləşdirmir", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Ketçup Çili", "1 l");
    const y = await offer(b.id, "Ketçup Çili Paket", "1 l");
    await runAutoMatch();
    const review = await prisma.matchReview.findFirstOrThrow();
    await request(app).post(`/admin/matches/${review.id}`).set("Authorization", adminAuth).send({ verdict: "WRONG" });

    expect(await recheck()).toEqual({ merged: 0, dismissed: 0 });
    expect(await productOf(x.id)).not.toBe(await productOf(y.id));
  });

  it("köhnə təklif iki tərəfdə də fərqlidirsə siyahıdan çıxır, qərar verilmiş qalır", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Vafli Limonlu", "1 l");
    const y = await offer(b.id, "Vafli Kakaolu", "1 l");
    const z = await offer(b.id, "Vafli Südlü", "1 l");
    await prisma.matchReview.createMany({
      data: [
        { offerId: x.id, otherOfferId: y.id, kind: "SUGGESTED", score: 60 },
        { offerId: x.id, otherOfferId: z.id, kind: "SUGGESTED", score: 60, verdict: "WRONG" },
      ],
    });

    expect(await recheck()).toEqual({ merged: 0, dismissed: 1 });
    expect(await prisma.matchReview.count()).toBe(1);
  });

  it("əllə əlavə edilən (qeydli) təklif silinmir və ADMIN siyahısında görünür", async () => {
    const [a, b] = await twoStores();
    const x = await offer(a.id, "Vafli Limonlu", "1 l");
    const y = await offer(b.id, "Vafli Kakaolu", "1 l");
    await runAutoMatch();
    await prisma.matchReview.create({
      data: { offerId: x.id, otherOfferId: y.id, kind: "SUGGESTED", score: 60, note: "əllə baxılsın" },
    });

    expect(await recheck()).toEqual({ merged: 0, dismissed: 0 });
    const res = await request(app).get("/admin/match-groups").set("Authorization", adminAuth);
    expect(res.body.total).toBe(1);
  });
});

describe("ADMIN yoxlaması", () => {
  const decide = (id: string, body: object) =>
    request(app).post(`/admin/matches/${id}`).set("Authorization", adminAuth).send(body);
  const list = (query = "") => request(app).get(`/admin/matches${query}`).set("Authorization", adminAuth);

  async function pair(nameA: string, nameB: string) {
    const [a, b] = await twoStores();
    const x = await offer(a.id, nameA, "1 l");
    const y = await offer(b.id, nameB, "1 l");
    await runAutoMatch();
    return { x, y, review: await prisma.matchReview.findFirstOrThrow() };
  }
  const similar = () => pair("Bizim Tarla Kompot Yemişanlı Feyxoa", "Bizim Tarla Kompot Feyxoa");

  it("token yoxdur → 401, USER → 403", async () => {
    expect((await request(app).get("/admin/matches")).status).toBe(401);
    expect((await request(app).get("/admin/matches").set("Authorization", userAuth)).status).toBe(403);
  });

  it("siyahı iki tərəfi şəkil və qiymətlə göstərir", async () => {
    await similar();
    const res = await list("?kind=SUGGESTED");
    expect(res.body.total).toBe(1);
    expect(res.body.data[0].offer).toMatchObject({ price: "2.00", imageUrl: "https://example.com/x.png" });
    expect(res.body.data[0].otherOffer.name).toBeDefined();
  });

  it("təklifə 'düz' → birləşir, boş məhsul gizlədilir", async () => {
    const { x, y, review } = await similar();

    expect((await decide(review.id, { verdict: "CORRECT" })).status).toBe(200);

    expect(await productOf(x.id)).toBe(await productOf(y.id));
    expect(await prisma.product.count({ where: { isActive: true } })).toBe(1);
  });

  it("təklifə 'səhv' → ayrı qalır, qeyd saxlanır", async () => {
    const { x, y, review } = await similar();

    await decide(review.id, { verdict: "WRONG", note: "dad fərqlidir" });

    expect(await productOf(x.id)).not.toBe(await productOf(y.id));
    expect((await list("?status=wrong")).body.data[0].note).toBe("dad fərqlidir");
  });

  it("botun birləşməsinə 'səhv' → ayrılır", async () => {
    const { x, y, review } = await pair("Pepsi", "PEPSI");
    expect(await productOf(x.id)).toBe(await productOf(y.id));

    await decide(review.id, { verdict: "WRONG" });

    expect(await productOf(x.id)).not.toBe(await productOf(y.id));
  });

  describe("qrup halında soruşmaq", () => {
    const post = (body: object) => request(app).post("/admin/match-groups").set("Authorization", adminAuth).send(body);
    const groups = () => request(app).get("/admin/match-groups").set("Authorization", adminAuth);

    // Üç market, üçü də oxşar, amma bot əmin deyil.
    async function three() {
      const [a, b] = await twoStores();
      const c = await makeStore("c");
      const x = await offer(a.id, "Roshen Lacmi Şokolad", "85 qr");
      const y = await offer(b.id, "Roshen Lacmi Şokolad Küncütlü", "85 qr");
      const z = await offer(c.id, "Roshen Lacmi Şokolad Küncütlü Xüsusi", "85 qr");
      await runAutoMatch();
      const ids = await Promise.all([x, y, z].map((o) => productOf(o.id)));
      const reviews = await prisma.matchReview.findMany({ where: { kind: "SUGGESTED" } });
      return { x, y, z, ids: ids as string[], reviewIds: reviews.map((r) => r.id) };
    }

    it("bağlı cütlər bir sual olur", async () => {
      await three();
      const res = await groups();
      expect(res.body.total).toBe(1);
      expect(res.body.data[0].products).toHaveLength(3);
      expect(res.body.data[0].maxScore).toBeGreaterThanOrEqual(res.body.data[0].minScore);
      expect(res.body.data[0].minScore).toBeGreaterThanOrEqual(60);
    });

    it("ümumi ad iki fərqli dadı bir suala yığmır", async () => {
      const [a, b] = await twoStores();
      const c = await makeStore("c");
      await offer(a.id, "Roshen Lacmi Şokolad", "85 qr");
      await offer(b.id, "Roshen Lacmi Şokolad Küncütlü", "85 qr");
      await offer(c.id, "Roshen Lacmi Şokolad Fındıqlı", "85 qr");
      await runAutoMatch();

      const res = await groups();

      for (const g of res.body.data) {
        const names = g.products.flatMap((p: { offers: { name: string }[] }) => p.offers.map((o) => o.name)).join(" ");
        expect(names.includes("Küncütlü") && names.includes("Fındıqlı")).toBe(false);
      }
    });

    it("seçilənlər birləşir, seçilməyən ayrı qalır", async () => {
      const { x, y, z, ids, reviewIds } = await three();

      const res = await post({ reviewIds, productIds: [ids[0], ids[1]] });

      expect(res.body).toEqual({ merged: 1 });
      expect(await productOf(x.id)).toBe(await productOf(y.id));
      expect(await productOf(z.id)).not.toBe(await productOf(x.id));
      expect((await groups()).body.total).toBe(0);
    });

    it("hamısı fərqlidir → heç nə birləşmir, hamısı 'səhv' olur", async () => {
      const { reviewIds } = await three();

      await post({ reviewIds, productIds: [] });

      expect(await prisma.product.count({ where: { isActive: true } })).toBe(3);
      expect(await prisma.matchReview.count({ where: { verdict: "WRONG" } })).toBe(reviewIds.length);
    });

    it("tək seçim və qrupda olmayan məhsul → 400; təkrar qərar → 409; USER → 403", async () => {
      const { ids, reviewIds } = await three();
      expect((await post({ reviewIds, productIds: [ids[0]] })).status).toBe(400);
      expect((await post({ reviewIds, productIds: [ids[0], randomUUID()] })).status).toBe(400);
      await post({ reviewIds, productIds: [] });
      expect((await post({ reviewIds, productIds: [] })).status).toBe(409);
      expect((await request(app).get("/admin/match-groups").set("Authorization", userAuth)).status).toBe(403);
    });
  });

  it("ikinci dəfə qərar → 409; olmayan qeyd → 404; səhv body → 400", async () => {
    const { review } = await similar();
    expect((await decide(review.id, { verdict: "BELKE" })).status).toBe(400);
    await decide(review.id, { verdict: "WRONG" });
    expect((await decide(review.id, { verdict: "CORRECT" })).status).toBe(409);
    expect((await decide(randomUUID(), { verdict: "CORRECT" })).status).toBe(404);
  });
});

describe("kataloq və sayt", () => {
  it("məhsul siyahısı şəkil və qiymətləri verir; multiStore süzgəci işləyir", async () => {
    const [a, b] = await twoStores();
    await offer(a.id, "Pepsi 2 l", "2 l", "2.50");
    await offer(b.id, "PEPSI 2 L", "2 L", "2.20");
    await offer(a.id, "Fanta 1 l", "1 l");
    await runAutoMatch();

    expect((await request(app).get("/products")).body.total).toBe(2);
    const res = await request(app).get("/products?multiStore=true");
    expect(res.body.total).toBe(1);
    expect(res.body.data[0].imageUrl).toBe("https://example.com/x.png");
    expect(res.body.data[0].prices.map((p: { price: string }) => p.price)).toEqual(["2.20", "2.50"]);
  });

  it("tək məhsul cavabında şəkil var", async () => {
    const [a] = await twoStores();
    const x = await offer(a.id, "Pepsi 2 l", "2 l");
    await runAutoMatch();

    const res = await request(app).get(`/products/${await productOf(x.id)}`);

    expect(res.body.imageUrl).toBe("https://example.com/x.png");
  });

  it("sortBy=popular: çox marketdə olan birinci, tək marketdəki sonda", async () => {
    const [a, b] = await twoStores();
    await offer(a.id, "Adi Cola 1 l", "1 l");
    await offer(a.id, "Pepsi 2 l", "2 l");
    await offer(b.id, "PEPSI 2 L", "2 L");
    await runAutoMatch();

    const res = await request(app).get("/products?sortBy=popular&order=desc");

    expect(res.body.total).toBe(2);
    expect(res.body.data.map((p: { prices: unknown[] }) => p.prices.length)).toEqual([2, 1]);

    const second = await request(app).get("/products?sortBy=popular&order=desc&limit=1&page=2");
    expect(second.body.data[0].name).toBe("Adi Cola 1 l");
  });

  it("şəkil ardıcıllığı: Araz, Bravo, Bazarstore, sonra qalanları", async () => {
    const product = await prisma.product.create({
      data: { name: "Pepsi 2 l", brand: "Pepsi", packSize: 2000, packUnit: "ML" },
    });
    const image = async (slug: string) => {
      const store = await makeStore(slug);
      const x = await offer(store.id, "Pepsi 2 l", "2 l");
      await prisma.storeOffer.update({
        where: { id: x.id },
        data: { productId: product.id, imageUrl: `https://example.com/${slug}.png` },
      });
    };
    const shown = async () => (await request(app).get(`/products/${product.id}`)).body.imageUrl;

    await image("oba");
    expect(await shown()).toBe("https://example.com/oba.png");
    await image("bazarstore");
    expect(await shown()).toBe("https://example.com/bazarstore.png");
    await image("bravo");
    expect(await shown()).toBe("https://example.com/bravo.png");
    await image("araz");
    expect(await shown()).toBe("https://example.com/araz.png");
  });

  it.each(["/admin.html", "/admin.js", "/style.css"])("%s açılır", async (path) => {
    expect((await request(app).get(path)).status).toBe(200);
  });
});
