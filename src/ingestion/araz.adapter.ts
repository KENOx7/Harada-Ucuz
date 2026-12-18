import { z } from "zod";
import { walkCategories } from "./category-walker.js";
import { SourceError } from "./fetch-from-source.js";
import { sizeFromName } from "./size-from-name.js";
import type { StoreAdapter } from "./store-adapter.js";

// arazmarket.az-ın açıq kateqoriya səhifələri. Saytın /api/ ünvanları robots.txt-də
// qadağandır, onlara toxunulmur: məlumat səhifənin öz HTML-inin içindədir.
// Sayt özü yazır ki, onlayn və mağaza qiymətləri fərqlənə bilər.
const BASE = "https://www.arazmarket.az/az";
// Araz-ın böyük kateqoriya səhifələri səhifələnəndə təkrar və buraxılmış məhsul qaytarır (119 sətirdən ~73 unikal).
// Ona görə kateqoriya ağacı alt kateqoriyalara qədər açılıb: hər biri bir səhifəyə (≤28) sığır və etibarlıdır.
// Siyahı ana səhifədəki ağacdan çıxarılıb (qida, içki, təmizlik, kosmetika, uşaq, heyvan; spirtli içki və tütün yoxdur).
const CATEGORIES = [
  "teze-ag-etler-66", "dondurulmus-ag-etler-109", "dondurulmus-baliq-ve-deniz-mehsullari-171",
  "teze-ve-diri-deniz-mehsullari-180", "qaxac-edilmis-baliq-mehsullari-186",
  "hise-verilmis-baliq-mehsullari-191", "duzlu-ve-edviyyatli-baliqlar-200", "baliq-kuruleri-203",
  "duyu-unu-paket-243", "usaq-siyiqlari-245", "usaq-pureleri-246", "usaq-pecenyeleri-247",
  "korpe-yemekleri-248", "usaq-icecekleri-249", "usaq-ucun-sabunlar-254", "usaq-ucun-dus-geli-258",
  "usaq-qulaq-copleri-259", "sampun-usaq-ucun-261", "usaq-yuyucu-vasiteleri-262", "usaq-bezleri-266",
  "usaq-baxim-mehsullari-282", "usaq-agiz-temizliyi-288", "tualet-kagizlari-324", "sufre-salfetleri-329",
  "nem-salfetler-330", "qutu-salfetler-331", "quru-cib-desmali-332", "dispenser-salfetler-333",
  "kagiz-desmallar-334", "hava-teravetlendirici-mehsullar-339", "yer-temizleyici-mehsullar-342",
  "universal-seth-temizleyici-mehsullar-343", "suse-temizleyici-mehsullar-345",
  "metbex-temizleyici-mehsullar-346", "mebel-temizleme-mehsullari-347", "erp-temizleyici-mehsullar-349",
  "sanitar-mehsullar-351", "qabyuyan-mehsullar-355", "yumsaldicilar-364", "paltaryuma-ucun-sabunlar-366",
  "leke-cixaricilar-368", "berpa-ediciler-370", "agardicilar-371", "yuyucu-toz-elde-yuma-374",
  "yuyucu-toz-avto-yuma-375", "yuyucu-maye-376", "yuyucu-kapsul-379", "zefir-eded-611",
  "vafli-eded-ortuklu-621", "vafli-eded-dolgulu-622", "tortlar-eded-623", "teravetlendirici-632",
  "plitka-sokolad-635", "sokolad-qutu-636", "sokolad-fiqurlari-640", "sokolad-baton-vaflili-bar-641",
  "sokolad-baton-nuqali-bar-642", "sokolad-baton-dolgulu-bar-643", "sokolad-baton-cerezli-bar-644",
  "sokolad-baton-araxisli-bar-645", "yastiq-saqqizlar-647", "lentvari-saqqizlar-649", "diger-saqqizlar-650",
  "rulet-eded-651", "pryanik-eded-655", "piroqlar-eded-659", "sendvic-pecenye-eded-663",
  "pecenye-yulafli-eded-664", "pecenye-ortuklu-eded-665", "pecenye-qutu-eded-666",
  "pecenye-klassik-eded-667", "pecenye-dolgulu-eded-668", "pecenye-berk-eded-670", "oyuncaqli-sirniyyat-674",
  "marmelad-eded-678", "lokum-eded-682", "kruassan-eded-701", "kreker-eded-703", "donutlar-706",
  "keks-mini-eded-711", "keks-meyveli-eded-712", "keks-dolgulu-eded-713", "karamel-eded-714",
  "jelibon-eded-meyveli-721", "jelibon-eded-diger-722", "halva-eded-723", "draje-eded-726",
  "biskvit-eded-730", "vafli-ceki-746", "vaflili-sokoladlar-755", "pralinali-sokoladlar-756",
  "pomada-sokoladlar-757", "pecenyeli-sokoladlar-758", "meyveli-sokoladlar-760", "qus-sudlu-sokoladlar-761",
  "ickili-sokoladlar-762", "dolgulu-sokoladlar-763", "cerezli-shokoladlar-764", "rulet-ceki-765",
  "pryanik-ceki-769", "pecenye-ceki-776", "marmelad-ceki-787", "lokum-ceki-791",
  "qennadi-memulatlari-ceki-795", "kreker-ceki-807", "karovka-ceki-816", "karamel-yumsaq-ceki-820",
  "karamel-suse-ceki-821", "karamel-ortuklu-ceki-822", "karamel-dolgulu-ceki-823", "iris-ceki-824",
  "jelibon-ceki-825", "halva-ceki-828", "draje-ceki-831", "biskvit-ceki-837", "sosiska-sudlu-ceki-897",
  "sosiska-sade-eded-898", "sosiska-sade-ceki-899", "sosiska-hise-verilmis-eded-900",
  "sosiska-hise-verilmis-ceki-901", "sardelka-sade-eded-904", "sardelka-sade-ceki-905",
  "sardelka-hise-verilmis-ceki-907", "kolbasa-sucuq-eded-909", "kolbasa-servelat-eded-911",
  "kolbasa-servelat-ceki-912", "kolbasa-salyami-eded-913", "kolbasa-oxot-eded-915", "kolbasa-oxot-ceki-916",
  "kolbasa-krakov-eded-917", "kolbasa-iveriya-eded-921", "kolbasa-heveskar-eded-925",
  "kolbasa-heveskar-ceki-926", "kolbasa-doktor-eded-927", "kolbasa-doktor-ceki-928", "delikates-929",
  "spred-yaglar-937", "marqarin-940", "nehre-kere-yagi-eded-944", "kere-yagi-eded-946", "kere-yagi-ceki-947",
  "eridilmis-kere-yagi-eded-948", "sud-kokteyl-952", "sade-sud-953", "bitki-menseli-sud-954",
  "aromali-sud-955", "pendir-krem-eded-960", "pendir-klassik-feta-eded-961", "pendir-kesmikli-eded-962",
  "pendir-xususi-eded-963", "pendir-eritme-eded-964", "pendir-duzlu-eded-965", "pendir-brinza-eded-966",
  "pendir-berk-eded-967", "qaymaq-uzun-muddetli-968", "yoqurtlu-desert-972", "yoqurt-sade-973",
  "yoqurt-pudinq-974", "yoqurt-probiotik-meyveli-976", "yoqurt-probiotik-icmeli-977", "yoqurt-meyveli-978",
  "yoqurt-kesmikli-979", "yoqurt-icmeli-980", "diger-sudlu-desertler-983", "kefir-989", "dovga-990",
  "ayran-991", "sud-qisa-muddetli-992", "sor-994", "pendir-qisa-muddetli-997", "qaymaq-qisa-muddetli-1007",
  "qatiq-inek-sudu-1011", "qatiq-diger-1012", "qatiq-camis-sudu-1013", "kesmik-sade-eded-1017",
  "kesmik-sade-ceki-1018", "kesmik-pehriz-eded-1019", "kesmik-meyveli-eded-1021", "kesmik-meyveli-ceki-1022",
  "xama-eded-yagli-1024", "xama-eded-az-yagli-1025", "xama-ceki-1026", "qlutensiz-mehsullar-1148",
  "proteinli-pankekler-eded-1177", "proteinli-pecenyeler-eded-1178", "proteinli-keksler-eded-1179",
  "sokolad-baton-fitnes-bar-1180", "protein-bar-1182", "musle-bar-1183", "diger-fitnes-qidalari-1184",
  "denli-bar-1185", "sekersiz-qatilasdirilmis-sud-1188", "dietik-suxariler-1195", "dietik-pecenye-1198",
  "dietik-kepekler-1201", "dietik-xlebsi-1202", "sirinlesdiriciler-1210", "diabetik-un-memulatlari-1218",
  "diabetik-sirniyyatlar-1224", "diabetik-qatqilar-1229", "diabetik-isti-ickiler-1233",
  "meyveli-terevez-1327", "koklu-terevez-1337", "kelemkimiler-1348", "meyve-tropik-ekzotik-1361",
  "meyve-sitrus-1386", "meyve-ceyirdeksiz-1395", "meyve-ceyirdekli-1405", "qabiqli-meyve-1418",
  "bitkiler-1436", "sirniler-1450", "seker-tozu-1456", "qend-1460", "siyiqlar-1468", "sokolad-yagi-1471",
  "murebbe-ve-cemler-1474", "lopalar-ve-qranullar-1478", "qatilasdirilmis-sud-1481", "bal-1487",
  "un-paket-1495", "vermesil-qablasdirilmis-1510", "makaron-qablasdirilmis-1511",
  "quru-xemir-mehsullari-1513", "tez-hazirlanan-yemekler-1516", "sud-cubuqlari-1521",
  "meyveli-icki-ve-dondurma-tozlari-1523", "xemir-elaveleri-ve-mayalar-1527", "zirinc-1538", "zeferan-1542",
  "uzerlik-1543", "sumax-1544", "suxari-tozu-1545", "sarimsaq-uyudulmus-1548", "sarikok-1550",
  "cili-biber-1553", "nisasta-qida-elavesi-1554", "nane-1555", "mixek-denever-1557", "limon-duzu-1558",
  "qirmizi-istiot-uyudulmus-1559", "qara-istiot-uyudulmus-1560", "qara-istiot-denever-1561",
  "kofte-harci-1565", "ketan-toxumu-1566", "keklikotu-1568", "kabab-edviyyatlari-1570", "xmeli-suneli-1571",
  "xardal-tozu-1573", "hil-uyudulmus-1575", "hil-denever-1576", "defne-yarpagi-1579",
  "darcin-uyudulmus-1580", "darcin-1581", "corekotu-1582", "cire-uyudulmus-1583", "cia-toxumu-1585",
  "bulyonlar-1586", "duz-1632", "desert-dekorlari-1639", "suxarikler-1661", "meyve-cipsisi-1711",
  "qargidali-cipsileri-1712", "kartof-cipsileri-1713", "puste-paket-1716", "qarisiq-cerez-paket-1719",
  "qargidali-cubuqlari-paket-1721", "kaju-paket-1723", "gunebaxan-tumu-paket-1725", "findiq-lepe-paket-1726",
  "balqabaq-tumu-paket-1730", "araxis-paket-1732", "eridilmis-yaglar-1751", "zeytun-yaglari-1758",
  "qargidali-yaglari-1761", "gunebaxan-yaglari-1765", "kofe-uyudulmus-1770", "kofe-ucun-sud-tozu-1771",
  "kofe-turk-1772", "kofe-denever-1775", "hazir-kofeler-1776", "kapucino-1777", "kakao-1778",
  "isti-sokolad-1780", "yasil-cay-tea-bag-1784", "yasil-cay-demleme-1785", "qara-cay-tea-bag-1788",
  "qara-cay-demleme-1789", "bitki-cayi-tea-bag-1792", "bitki-cayi-demleme-1793", "paxlali-bitkiler-1800",
  "yumru-duyu-paket-1814", "uzun-duyu-paket-1817", "perlova-paket-1819", "manni-paket-1821",
  "qarisiq-paxlalilar-paket-1823", "qarabasaq-paket-1824", "qarabasaq-ceki-1825", "kinoa-paket-1826",
  "denli-bitkiler-diger-paket-1828", "dari-paket-1830", "bulqur-paket-1832", "basmati-duyu-paket-1834",
  "basmati-duyu-ceki-1835", "saca-qulluq-vasiteleri-1840", "sac-sekillendiriciler-1847",
  "tebii-sac-boyalari-1855", "kimyevi-sac-boyalari-1860", "boya-suyu-1862", "makiyaj-vasiteleri-1864",
  "parfumler-4222", "qadin-ucun-qulluq-vasiteleri-4228", "teras-sonrasi-losyonlar-4235",
  "teras-sonrasi-balzamlar-4237", "teras-kopuyu-4239", "teras-geli-4240", "teras-bicagi-parcalari-4241",
  "teras-bicagi-birdefelik-4242", "teras-bicagi-4243", "uz-yumaq-ucun-kopukler-4266",
  "uz-ucun-tonikler-4267", "uz-ucun-maskalar-4269", "uz-ucun-kremler-4271", "uz-temizleyici-mehsullar-4273",
  "universal-kremler-4274", "masaj-ucun-kremler-4275", "el-ucun-kremler-4279", "beden-ucun-losyonlar-4283",
  "sac-ucun-balzamlar-4290", "sampun-qadin-ucun-4291", "sampun-kisi-ucun-4292", "quru-sabunlar-4294",
  "maye-sabunlar-4295", "dus-kremi-4298", "dus-geli-4300", "sexsi-hamam-temizlik-mehsullari-4301",
  "tamponlar-4319", "qoruyucu-rezin-4320", "intim-gel-4323", "gundelik-gigiyenik-qadin-bezleri-4324",
  "ayliq-gigiyenik-qadin-bezleri-4325", "stick-dezodorantlar-4328", "sprey-dezodorantlar-4329",
  "roll-on-dezodorantlar-4330", "dis-pastasi-4334", "dis-ipleri-4335", "dis-fircasi-4336", "agiz-suyu-4337",
  "konservlesdirilmis-shprot-1872", "konservlesdirilmis-seld-1873", "konservlesdirilmis-sardina-1874",
  "konservlesdirilmis-losos-1875", "konservlesdirilmis-kilke-1876", "konservlesdirilmis-tuna-4450",
  "konservlesdirilmis-skumbriya-4451", "konservlesdirilmis-qus-eti-4435",
  "konservlesdirilmis-qirmizi-et-4443", "susi-mehsullari-ve-levazimatlari-4339", "terevez-pastalari-4377",
  "sirke-4381", "narsarab-4382", "limon-suyu-4383", "xardal-sous-4384", "dadlandirici-souslar-4385",
  "mayonez-zeytunlu-4387", "mayonez-provansal-4388", "mayonez-klassik-4389", "mayonez-xamali-4390",
  "ketcup-qarisiq-4394", "ketcup-klassik-4395", "ketcup-kabab-4396", "ketcup-aci-4397",
  "zeytun-tursusu-4403", "sarimsaq-tursusu-4405", "pomidor-tursusu-4406", "qarisiq-tursular-4408",
  "konservlesdirilmis-gobelek-4410", "xiyar-tursusu-4412", "diger-tursular-4413", "biber-tursusu-4414",
  "assorti-tursular-4416", "konservlesdirilmis-terevezler-4417", "konservlesdirilmis-meyveler-4423",
  "konservlesdirilmis-hazir-yemekler-4425", "yas-pisik-yemi-1918", "quru-pisik-yemi-1919", "it-yemi-1922",
  "heyvan-aksesuarlari-1929", "dondurulmus-yarimfabrikat-2387", "dondurulmus-meyve-ve-terevez-2438",
  "dondurulmus-xemirler-2456", "dondurma-porsiya-2477", "dondurma-sokoladli-2482", "dondurma-meyeli-2483",
  "dondurma-maras-2484", "dondurma-kornet-2485", "dondurma-klassik-2486", "dondurma-buz-2487",
  "dondurma-aile-paketi-2488", "mayali-memulatlar-2490", "tendir-coreyi-2509", "lavaslar-2513",
  "qara-corek-2518", "ag-corek-2524", "yemek-ketrinq-2534", "tort-ve-pirojnalar-2556",
  "sireli-un-memulatlari-2577", "mayali-memulatlar-2591", "quru-un-memulatlari-2611", "corekler-2642",
  "yumurta-4151", "quru-meyve-ve-cerezler-1", "boyuk-hecmli-sular-1033", "qazsiz-su-sade-1034",
  "qazli-su-sade-1036", "qazli-mineral-su-1037", "terevez-sireleri-1039", "soyuq-kofe-1043",
  "soyuq-cay-1045", "meyve-sireleri-1049", "qazsiz-meyve-aromali-ickiler-1051", "kompot-1056", "tonik-1059",
  "limonad-1062", "qazli-meyve-aromali-kokteyl-1064", "qazli-meyve-aromali-ickiler-1065",
  "qazli-cola-nov-sekersiz-ickiler-1068", "qazli-cola-nov-sekerli-ickiler-1069", "enerji-ickisi-1071",
];

const productSchema = z.object({
  title: z.string(),
  slug: z.string(),
  barcode: z.string(), // Araz-ın daxili məhsul kodu (GTIN deyil)
  sales_price: z.string(),
  discount_price: z.string(),
  is_discount: z.boolean(),
  images: z.array(z.string()).optional(),
});

// Next.js səhifə məlumatını self.__next_f.push([1,"..."]) hissələrində göndərir.
function pageData(html: string) {
  const chunks = html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g);
  return [...chunks].map((match) => JSON.parse(match[1]) as string).join("");
}

// text[start] "[" simvoludur; onu bağlayan "]"-ə qədər olan JSON massivini oxuyur.
function readArray(text: string, start: number): unknown[] {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      if (char === "\\") i++;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === "[") depth++;
    else if (char === "]" && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  throw new SourceError("Səhifə məlumatı yarımçıqdır");
}

export function parseArazPage(html: string) {
  const data = pageData(html);
  const marker = '"data":{"products":';
  const found = data.indexOf(marker);
  // Sayt dəyişibsə səssizcə "uğurlu, 0 məhsul" deməyək.
  if (found === -1) throw new SourceError("Səhifədə məhsul siyahısı tapılmadı (sayt quruluşu dəyişib?)");

  return readArray(data, found + marker.length).map((raw) => {
    const product = productSchema.safeParse(raw);
    // Gözlənilməz forma: təklif hesabatda "rədd edildi" kimi görünür.
    if (!product.success) return {};

    const { title, slug, barcode, sales_price, discount_price, is_discount, images } = product.data;
    const name = title.trim();
    return {
      sourceKey: barcode,
      rawName: name,
      // Ölçü adın içindədir; "... KQ" ilə bitən mal kiloqramla satılır.
      rawSize: sizeFromName(name) ?? (/\skq$/i.test(name) ? "1 kq" : undefined),
      sourceUrl: `${BASE}/products/${encodeURIComponent(slug)}`,
      // Bir şəkil kifayətdir.
      imageUrl: images?.[0]?.startsWith("https://") ? images[0] : undefined,
      currentPrice: is_discount ? discount_price : sales_price,
      oldPrice: is_discount ? sales_price : undefined,
      availability: "UNKNOWN", // sayt stok göstərmir
    };
  });
}

export const arazAdapter: StoreAdapter = {
  storeSlug: "araz",
  channel: "WEB",
  provenance: "LIVE",
  allowedHosts: ["www.arazmarket.az"],
  delayMs: 800,
  fetchPage: walkCategories(
    CATEGORIES,
    (category, page) => `${BASE}/categories/${category}?page=${page}`,
    (html, page) => ({
      offers: parseArazPage(html),
      hasNext: page < Number(pageData(html).match(/"last_page":(\d+)/)?.[1] ?? 1),
    }),
  ),
};
