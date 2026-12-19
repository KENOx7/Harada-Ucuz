import { sizeFromName } from "../ingestion/size-from-name.js";
import { prisma, type PackUnit } from "../lib/prisma.js";
import { categorize } from "./category.service.js";
import { parseSize } from "./matching.service.js";

// Uyğunlaşdırma botu. Eyni ölçülü iki adın sözləri müqayisə olunur:
//   "same"      – sözlər eynidir, ya da yalnız bir tərəfdə mənanı dəyişməyən söz artıqdır → birləşdirilir;
//   "ask"       – bir tərəfdə mənalı söz artıqdır (Duo, Gül, Intense) → ADMIN-dən soruşulur;
//   "different" – hər iki tərəfdə fərqli söz var (Limonlu / Kakaolu) → ayrı məhsullardır, soruşulmur.
const SUGGEST_FROM = 0.6;

const LETTERS: Record<string, string> = { ə: "e", ç: "c", ş: "s", ğ: "g", ı: "i", ö: "o", ü: "u" };
const LOOKALIKE: Record<string, string> = {
  а: "a", в: "b", е: "e", к: "k", м: "m", н: "h", о: "o", р: "p", с: "c", т: "t", у: "y", х: "x", э: "e",
};
// Mənası olmayan sözlər (vahid adları).
const IGNORED = new Set([
  "eded", "ed", "adet", "kq", "kg", "q", "qr", "gr", "g", "ml", "l", "lt",
  // bağlayıcılar, "N6"-dakı n, Neptunun bölmə adı ("MVT.ALMA", "DENLI DUYU")
  "ve", "ile", "n", "mvt", "denli",
]);
// "yağ" qısadır, ona görə "yağı" şəkilçi qaydasına düşmür.
const SYNONYMS: Record<string, string> = {
  pkt: "paket",
  // "Earl Grey"-in müxtəlif yazılışları.
  gray: "grey",
  qrey: "grey",
  early: "earl",
  yagi: "yag",
  // Eyni növün müxtəlif yazılışları.
  qollandskiy: "holland",
  gollandskiy: "holland",
  hollandskiy: "holland",
  ceddar: "cedar",
  cedder: "cedar",
  ceder: "cedar",
  tilziter: "tilsiter",
  gouda: "qauda",
  dr: "doktor",
  capucino: "kapucino",
  cappucino: "kapucino",
  cappuccino: "kapucino",
  classic: "klassik",
  klasik: "klassik",
  cocolate: "sokolad",
  toffi: "toffee",
  toffy: "toffee",
  assorty: "assorti",
  asorti: "assorti",
  sosiska: "sosis",
  sosiskasi: "sosis",
  sosiski: "sosis",
  xalal: "halal",
  pilic: "toyuq",
  hinduska: "hindi",
  hinduskasi: "hindi",
  vakum: "vakuum",
  tetrapaket: "tp",
  tetrapak: "tp",
  tetra: "tp",
  paketde: "paket",
  posetde: "poset",
  // Qısa sözlər: onlara şəkilçi qaydası tətbiq olunmur.
  tumu: "tum",
  yemi: "yem",
  // Marketlərin qısaltmaları.
  cerk: "cerkizovo",
  cerkiz: "cerkizovo",
  cerkizova: "cerkizovo",
  savus: "savuskin",
  ovc: "ovcular",
  ovcu: "ovcular",
  serv: "servelat",
  servelad: "servelat",
  kolb: "kolbasa",
  oxot: "oxotnik",
  oxotnici: "oxotnik",
  oxotniciy: "oxotnik",
  doktorskaya: "doktor",
  mcn: "mecun",
  macun: "mecun",
  macunu: "mecun",
  vit: "vitaminli",
  nemetova: "nemet",
  babayevskiy: "babaevskiy",
  // Eyni mal növü.
  deo: "dezodorant",
  deodorant: "dezodorant",
  deodrant: "dezodorant",
  deosprey: "dezodorant",
  deospray: "dezodorant",
  antiperspirant: "dezodorant",
  spray: "sprey",
  jelebon: "jelibon",
  kurabiye: "pecenye",
  cake: "keks",
  batoncik: "baton",
  xlebsi: "xlebci",
  molodsi: "molodci",
  salfetka: "salfet",
  gunluk: "gundelik",
  sandvic: "sendvic",
  pisikler: "pisik",
  // Eyni dad, eyni xüsusiyyət.
  komfort: "comfort",
  citrus: "sitrus",
  lemon: "limon",
  ocean: "okean",
  cilek: "ciyelek",
  cilekli: "ciyelek",
  sokoladniy: "sokoladli",
  sokoladnaya: "sokoladli",
  economy: "ekonom",
  econom: "ekonom",
  ekonomik: "ekonom",
  eco: "ekonom",
  men: "kisi",
  women: "qadin",
  qatilasmis: "qatilasdirilmis",
  coreyi: "corek",
  boreyi: "borek",
  canax: "canaq",
  sumax: "sumaq",
  cemi: "cem",
  laki: "lak",
  copu: "cop",
  cubugu: "cop",
  sok: "sokolad",
  sokol: "sokolad",
  sokoladnie: "sokoladli",
  sokoladniye: "sokoladli",
  kakos: "kokos",
  acili: "aci",
  sut: "sud",
  sutlu: "sudlu",
  peynir: "pendir",
  peyniri: "pendir",
  taze: "teze",
  tvor: "kesmik",
  tvoroq: "kesmik",
  cream: "krem",
  creme: "krem",
  soap: "sabun",
  night: "gece",
  baby: "usaq",
  kids: "usaq",
  norm: "normal",
  norma: "normal",
  eko: "ekonom",
  ekstr: "ekstra",
  kar: "karamel",
  sitron: "limon",
  vanilnaya: "vanilli",
  visneli: "albali",
  visne: "albali",
  badem: "badam",
  lime: "laym",
  seylon: "ceylon",
  merci: "mercimek",
  tiras: "teras",
  stanok: "ulguc",
  akva: "aqua",
  acika: "adjika",
  diet: "dietik",
  diyetik: "dietik",
  diabet: "dietik",
  belarus: "belarusiya",
  slavyanskoye: "slavyan",
  slavyanskiy: "slavyan",
  slavyanskoe: "slavyan",
  klas: "klassik",
  prov: "provansal",
  mosk: "moskovskiy",
  starod: "starodvorye",
  xoz: "xozayki",
  dok: "doktor",
  skumb: "skumbriya",
  sardelki: "sardelka",
  sensod: "sensodyne",
  ostan: "ostankino",
  teravet: "teravetlendirici",
  terav: "teravetlendirici",
  trvt: "teravetlendirici",
  edv: "edviyyat",
  edviyyati: "edviyyat",
  qovr: "qovrulmus",
  dogran: "dogranmis",
  soyul: "soyulmus",
  kasa: "siyiq",
  siyigi: "siyiq",
  plastik: "pl",
  kisiler: "kisi",
  qadinlar: "qadin",
  bali: "bal",
  donmus: "dondurulmus",
  qehve: "kofe",
  qehvesi: "kofe",
  kahve: "kofe",
  kahvesi: "kofe",
  lapsa: "eriste",
  kapsul: "tablet",
  kola: "cola",
  carcoal: "komur", // "ch" yuxarıda "c" olub
  color: "rengli",
  olive: "zeytun",
  bbq: "barbeku",
  barbekulu: "barbeku",
  kaskaval: "kasar",
  kasgkaval: "kasar",
  senvic: "sendvic",
  bifteks: "biftek",
  suxariki: "suxari",
  assorit: "assorti",
  yubileynoe: "yubileynoye",
  yubeleynoye: "yubileynoye",
  svejes: "svejest",
  pants: "tuman",
  riflenie: "dalgavari",
  riflyonie: "dalgavari",
  ovsyaniye: "yulaf",
  ovsyanie: "yulaf",
  pirinc: "duyu",
  kukuruz: "qargidali",
  kukuruznie: "qargidali",
  nejniy: "ince",
  nazik: "ince",
  monastr: "monastirskiy",
  monas: "monastirskiy",
  cabernet: "kabernet",
  romaska: "cobanyastigi",
  baklajan: "badimcan",
  popcorn: "popkorn",
  strd: "starodvorye",
  muskat: "muskatniy",
  muskatny: "muskatniy",
  jin: "gin",
  cocktail: "kokteyl",
  prezervativ: "qoruyucu",
  fundikli: "findiqli",
  mannaya: "manna",
  manni: "manna",
};
// Bir neçə sözdən ibarət qısaltmalar və marka adları. Soldakı yazılış sağdakı ilə əvəz olunur.
const word = (pattern: string) => new RegExp(`(?<![a-z])(?:${pattern})(?![a-z])`, "g");
const PHRASES: [RegExp, string][] = [
  // "3v1", "3in1", "3-ü 1-də", "2-si 1-də", "3ü birində" eyni şeydir.
  [/(?<![\d.])([2-5])\s*-?\s*(?:v|in|u|si)\s*(?:1|bir)(?:\s*-?\s*(?:in)?de)?(?![a-z\d])/g, " $1 1 "],
  [word("t/p|tetra ?pac?k"), " tp "],
  [word("roll?[ -]?on|rolic?k"), "rulonlu"],
  [word("pl?/q"), " pl "],
  [word("[ds]/p"), " paket "],
  [word("kras\\.? ?okt\\.?"), "krasniy oktyabr "],
  [word("bab\\."), "babaevskiy "],
  [word("nev\\.? ?kos\\.?"), " "],
  [word("tebii nemet"), "nemet"],
  [word("can[ -]?pa"), "can"],
  [word("kent( (boringer|brinqer))?|soyigit"), "kent"],
  [word("life color plus|farmavita life"), "farmavita"],
  [word("color nat(ural)?"), "color naturals"],
  [word("l'oreal"), "loreal"],
  [word("sun paper"), "sun"],
  [word("dis pastasi"), "dis mecun"],
  // Bir marketdə bitişik, o birində ayrı yazılan adlar.
  [word("azer seker"), "azerseker"],
  [word("azer sud"), "azersud"],
  [word("bio mio"), "biomio"],
  [word("fit kit"), "fitkit"],
  [word("anti[ -]stres"), "antistres"],
  [word("sunkiss"), "sun kiss"],
  [word("kit[ -]kat"), "kitkat"],
  [word("blu(e)?3"), "blue 3"],
  [word("jim bean"), "jim beam"],
  [word("e\\. ?[gq]re?y"), "earl grey"],
  [word("elde yuma|rucnoy"), "manual"],
  [word("qab yuyan"), "qabyuyan"],
  [word("sen soy"), "sensoy"],
  [word("aqua fruit"), "aquafruit"],
  [word("cupa cups"), "cupacups"],
  [word("xrus team"), "xrusteam"],
  [word("max fres"), "maxfres"],
  [word("white water"), "whitewater"],
  [word("fres pie"), "frespie"],
  [word("hot dog"), "hotdog"],
  [word("multi cake"), "multicake"],
  [word("cizi vic"), "cizivic"],
  [word("qinyet oglu"), "qinyetogullari"],
  [word("hava ter\\.?"), "hava teravetlendirici "],
  [word("hind (qusu|toyugu)"), "hindi"],
  [word("lay'?s"), "lays"],
  [word("dtj|packa|test"), " "],
  [word("(tomat )?sous(un)?da"), "tomatda"],
  [word("qat\\.? ?(?=sud)"), "qatilasdirilmis "],
];
// Seriyanın adı yazılıbsa, marketlərin bir hissəsi markanı (və ya malın ümumi adını) yazmır.
const REDUNDANT: [series: RegExp, extra: RegExp][] = [
  [word("elseve|excellence"), word("loreal")],
  [word("fructis"), word("garnier")],
  [word("today"), word("elvan")],
  [word("alpenland"), word("ehrmann")],
  [word("sabun"), word("berk")],
  [word("anakom"), word("vermisel|eriste|hazir")],
  [word("tumu?"), word("gunebaxan")],
  // Quru yemin qabı böyükdür, yaş yemin kiçik: ölçü onsuz da ayırır.
  [word("yemi?"), word("eti|etli|et|yas|nem|quru")],
  // "Felix Sensations" yalnız souslu yemdir, marketlərin çoxu seriyanı yazmır.
  [word("felix"), word("sensations?")],
  // Tamaşa düyüsünün "Miad" növü elə basmatidir.
  [word("tamasa(ee)?"), word("miad|basmati")],
  [word("rastiska"), word("danone")],
  [word("korovka"), word("krasniy oktyabr")],
  [word("dankek"), word("lokmalik")],
  [word("dalin|nyan|jo[hx]nsons?|aqusa|rastiska"), word("usaq(lar)?")],
];
// Növ bildirən sözlər: bir adda var, o birində yoxdursa, bunlar AYRI mallardır.
const VARIANTS = [
  // pendir
  "holland", "cedar", "maasdam", "tilsiter", "qauda", "edam", "rossiyskiy", "parmezan",
  // ət
  "file", "qanad", "qanadlari", "peteneyi",
  // tərkib
  "duzsuz", "sekersiz", "pomace", "jasmin", "jasminli", "naneli", "zero",
  "laktozasiz", "kokos", "fin", "diamond", "perfumed",
  // seriya / hazırlanma üsulu
  "stax", "bolqar", "lenkeran", "lenkaran", "dalgavari", "rende", "efsane", "ekonom", "gece", "night", "mat",
  // ətir, dad və əlavə: şəkillərlə yoxlananda həmişə ayrı mal çıxdı (Aura / Aura Lavanda, Parmalat / kollagenli)
  "lavanda", "lavanta", "aloe", "kollagen", "sarimsaqli", "uzumlu", "kivi", "findiqli", "karamelli", "kalsium",
  "karbonlu", "kids", "appetitni", "appetitniye", "dogranmis", "sutul",
  "fresco", "elevado", "marsilya", "macadamia", "camomile", "cashmere", "dark", "sport", "arktika", "zapaska",
  "desikli", "compliment", "drujki", "stix", "expert", "mikrofiber",
];
// Marketin biri yazır, o biri yazmır. Dad və növ bildirən söz bura düşməməlidir.
const PACKAGING = ["pet", "paket", "poset", "suse", "banka", "qutu", "qabda", "plitka", "tp", "pl", "vakuum"];
// Məhsulun növü: bir adda yazılıb, o birində yoxdursa fərq deyil, amma "sosis" ilə "kolbasa" ayrı mallardır.
const KINDS = [
  "kolbasa", "sosis", "salam", "pendir", "yoqurt", "nektar", "sampun", "dezodorant", "mayonez", "ketcup",
  "araq", "konyak", "kondisioner", "kruassan", "konserv", "mecun", "jelibon", "sire",
  "vafli", "saqqiz", "kreker", "sabun", "draje", "eriste", "siyiq", "salfet", "corek",
];
const FILLER = new Set([
  ...PACKAGING,
  ...KINDS,
  // məhsulun ümumi adı
  "su", "icki", "limonad", "cay", "kofe", "pive", "pecenye", "biskvit", "konfet", "baton", "dondurma",
  "cips", "makaron", "kek", "keks", "siqaret",
  // standart xüsusiyyət
  "yagli", "meyveli", "soyudulmus", "qazsiz", "halal", "yeni", "ucun", "uht", "dekorlu",
  // istehsalçının və ya seriyanın adı (marka adının yanında)
  "solen", "konfirom", "ivanovka", "dankek", "ulker", "nestle", "storck", "mercuri", "avromak", "kdv",
  "konfitreyd", "selena",
  // "Limon ətirli sabun" = "limonlu sabun"
  "etirli", "dadli", "terkibli", "ekstraktli", "boya", "sac", "dis", "sprey", "cer", "qovrulmus", "qurudulmus",
  "edviyyat", "xemir", "qoruyucu", "makyaj", "vasite", "vasitesi", "temizleyici", "tebii", "teravetlendirici",
]);
// Şəkilçi fərqi: turşu = turşusu, çiyələk = çiyələkli.
const SUFFIXES = ["i", "u", "li", "lu", "si", "su", "lar", "ler", "lari", "leri", "da", "de"];

// Ölçü ayrıca müqayisə olunur, adın içindən çıxarılır.
const MEASURE = /\d+(\.\d+)?\s*(kq|kg|qr|gr|q|g|ml|litr|lt|l)(?![a-z])/g;
const COUNT = /(\d+)\s*-?\s*(ededli|eded|ed|adet|li|lu|tb)(?![a-z])/g;

export function nameWords(name: string): string[] {
  let text = name
    .toLocaleLowerCase("az")
    .replace(/[əçşğıöü]/g, (letter) => LETTERS[letter])
    // Qalan işarələr atılır: "Schär" = "Schar". Bəzi saytlar "i"-nin üstünə artıq nöqtə qoyur ("Si̇yəzən"),
    // o, sözü ikiyə bölürdü.
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    // Latın sözün içinə düşmüş oxşar kiril hərfləri ("Коfе", "ОRЕО").
    .replace(/\S*[a-z]\S*/g, (word) => word.replace(/[авекмнорстухэ]/g, (letter) => LOOKALIKE[letter]))
    // Bəzi saytlar ş/ç əvəzinə sh/ch yazır (Shokolad, Chips).
    .replace(/sh/g, "s")
    .replace(/ch/g, "c")
    .replace(/(\d),(\d)/g, "$1.$2")
    // Bəzi adların içində barkod, əvvəlində isə mağazanın daxili kodu yazılıb.
    .replace(/\d{8,}/g, " ")
    .replace(/^\s*\d{4}\s+(?=\p{L})/u, " ")
    // Bravo adın sonuna mağaza kodu yazır: "Svalya Pendiri kq 2203", "Kinder Maxi (288)".
    .replace(/\s\d{4,5}\s*$/, " ")
    .replace(/\(\d{3,}\)/g, " ")
    // "290 qr X12" = qutuda 12 ədəd (alıcıya aid deyil), "25x2 qr" = "25 ədəd".
    .replace(/((?:qr|gr|q|g|ml)\.?)\s*[x*]\s*\d+(?![\d.]*\s*(?:qr|gr|q|g|ml))/g, "$1")
    .replace(/(\d+)\s*[x*]\s*(?=\d+(\.\d+)?\s*(?:qr|gr|q|g|ml)(?![a-z]))/g, "$1 li ")
    .replace(/\(\s*\d+\s*x\s*\d+\s*\)/g, " ")
    // "M.ŞİRƏSİ" = meyvə şirəsi, "ICE TEA" = "TEA".
    .replace(/(?<![a-z])m\.\s*(?=sire)/g, " ")
    .replace(/(?<![a-z])ice tea/g, "tea")
    // Neptunun qısaltmaları: "H.QIDA" = Həyat Qida, "SAVUS PEND" = pendir.
    .replace(/(?<![a-z])h\.\s*qida/g, "heyat qida")
    .replace(/(?<![a-z])pend(?![a-z])/g, "pendir")
    // "S/Q" = şüşə qab; "Shax Gold" markanın tam adıdır, Araz qısa yazır.
    .replace(/(?<![a-z])s\/q(?![a-z])/g, " suse ")
    // "D/Q" = dəmir qutu (banka); şüşə ilə banka fərqli mal sayılır.
    .replace(/(?<![a-z])d\/q(?![a-z])/g, " banka ")
    // "Shah" = "Shax" (sh yuxarıda s olub).
    .replace(/(?<![a-z])sah(?![a-z])/g, "sax")
    .replace(/(?<![a-z])sax gold(?![a-z])/g, "sax")
    .replace(/(\d)\s+%/g, "$1%");
  for (const [pattern, value] of PHRASES) text = text.replace(pattern, value);
  for (const [series, extra] of REDUNDANT) if (text.search(series) !== -1) text = text.replace(extra, " ");
  // Çayda "ətirli" ayrı növdür (berqamotlu), məcunda isə "çay" daddır: ikisi də mənalı sözdür.
  if (/(?<![a-z])cay/.test(text)) text = text.replace(/(?<![a-z])etirli(?![a-z])/g, "aromat");
  // Tualet kağızı, salfet və dəsmalın ətirlisi ilə adisi ayrı mallardır.
  if (/(?<![a-z])(kagiz|salfet|desmal)/.test(text)) text = text.replace(/(?<![a-z])etirli(?![a-z])/g, "perfumed");
  if (/(?<![a-z])(dis|mcn)(?![a-z])/.test(text)) text = text.replace(/(?<![a-z])cay(?![a-z])/g, "tea");
  // Spred onsuz da bitki yağıdır; pivənin dərəcəsini isə marketlərin çoxu yazmır.
  if (text.includes("spred")) text = text.replace(/(?<![a-z])bitki(?![a-z])/g, " ");
  // 0% qalır: alkoqolsuz pivə ayrı maldır.
  if (/(?<![a-z])pive/.test(text)) text = text.replace(/(?<![\d.])[1-9]\d*(\.\d+)?%/g, " ");
  // Çəkisi/həcmi olan malda say qutunu bildirir (20-li su ≠ 1 su), ona görə sözlərdə qalır.
  // Ölçüsü sayın özüdürsə (8 salfet), o da çıxarılır.
  const hasMeasure = text.search(MEASURE) !== -1;
  text = text.replace(COUNT, hasMeasure ? "$1 li " : " ").replace(MEASURE, " ");
  const words = text.match(/\d+(\.\d+)?%?|\p{L}+/gu) ?? [];
  const unique = [...new Set(words.filter((w) => !IGNORED.has(w)).map((w) => SYNONYMS[w] ?? w))].sort();
  // Eyni adda "düyü" və "düyüsü" bir sözdür, iki dəfə sayılmır (sıralı siyahıda qısası əvvəldədir).
  return unique.filter((w, i) => !unique.slice(0, i).some((earlier) => sameWord(earlier, w)));
}

// Marketlər eyni səsi müxtəlif hərflə yazır: Şax/Şah, Qrey/Grey, Wafer/Vafer, Yashkino/Iashkino, Jele/Cele.
const fold = memo((word) =>
  word
    .replace(/kh|h/g, "x")
    .replace(/ck|k/g, "g")
    .replace(/ts/g, "c")
    .replace(/ph/g, "f")
    .replace(/q/g, "g")
    .replace(/w/g, "v")
    .replace(/y/g, "i")
    .replace(/j/g, "c")
    // Qısa sözdə qoşa hərf mənalıdır: geyim ölçüsü "XL" ≠ "XXL".
    .replace(word.length > 3 ? /(\D)\1+/g : /$^/, "$1"),
);

// Söz üçün hesablanan nəticə yadda qalır: eyni sözlər minlərlə dəfə yoxlanır.
function memo<T>(compute: (word: string) => T) {
  const known = new Map<string, T>();
  return (word: string) => {
    if (!known.has(word)) known.set(word, compute(word));
    return known.get(word)!;
  };
}

// Uzun sözdə bir hərf səhvi: "Soçniye" / "Sosniye", "Atıştırmalıq" / "Atıştırmalık".
function oneTypo(a: string, b: string) {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < 6 || long.length - short.length > 1 || short[0] !== long[0] || /\d/.test(long)) return false;
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  return short.slice(short.length === long.length ? i + 1 : i) === long.slice(i + 1);
}

function sameWord(a: string, b: string) {
  if (a === b) return true;
  const [x, y] = [fold(a), fold(b)];
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  if (short.length < 4) return false;
  return (long.startsWith(short) && SUFFIXES.includes(long.slice(short.length))) || oneTypo(x, y);
}

const missingFrom = (words: string[], other: string[]) => words.filter((w) => !other.some((o) => sameWord(w, o)));

// Yağ və pendirin yağlılığını marketlərin çoxu yazmır: "82.5%" təkcə bir adda varsa fərq deyil.
const FAT = /^[4-9]\d(\.\d+)?%$/;
const hasFat = (words: string[]) => words.some((w) => FAT.test(w));

// "Pendir" məhsulun növüdür, "pendirli" isə daddır: -li şəkilçisi ilə gələn söz mənasız sayılmır.
const isFiller = memo(
  (word) => FILLER.has(word) || FAT.test(word) || [...FILLER].some((f) => sameWord(word, f) && !/^l[iu]$/.test(word.slice(f.length))),
);
const hasKind = (words: string[]) => words.some((w) => KINDS.some((k) => isFiller(w) && sameWord(w, k)));
const hasPackaging = (words: string[]) => words.some((w) => PACKAGING.includes(w));
// Yalnız yazılış (şəkilçi, söz sırası) fərqlənir.
const identical = (a: string[], b: string[]) => !missingFrom(a, b).length && !missingFrom(b, a).length;

const isVariant = memo((word) => VARIANTS.some((v) => sameWord(word, v)));

// Sürət üçün: eyni sayılan sözlər həmişə eyni hərflə başlayır. Ona görə əvvəlcə yalnız baş hərflər yoxlanır,
// sözlər isə yalnız baş hərflər uyğun gələndə müqayisə olunur (30 min adda bir neçə saat fərq edir).
const initials = new WeakMap<string[], { all: string; core: string }>();
function initialsOf(words: string[]) {
  let found = initials.get(words);
  if (!found) {
    const letters = (list: string[]) => list.map((w) => fold(w)[0]).sort().join("");
    found = { all: letters(words), core: letters(words.filter((w) => !isFiller(w))) };
    initials.set(words, found);
  }
  return found;
}

// İki addakı ortaq sözlərin sayı bundan çox ola bilməz.
function maxCommon(a: string[], b: string[]) {
  const [x, y] = [initialsOf(a).all, initialsOf(b).all];
  let common = 0;
  for (let i = 0, j = 0; i < x.length && j < y.length; ) {
    if (x[i] === y[j]) [common, i, j] = [common + 1, i + 1, j + 1];
    else if (x[i] < y[j]) i++;
    else j++;
  }
  return common;
}

export function compareNames(a: string[], b: string[]): "same" | "ask" | "different" {
  const onlyA = missingFrom(a, b);
  const onlyB = missingFrom(b, a);
  if ([...onlyA, ...onlyB].some(isVariant)) return "different";
  const harmless = [...onlyA, ...onlyB].every(isFiller);
  if (onlyA.length && onlyB.length) {
    // "Limonadı" / "Şüşə" eyni maldır, "Şüşə" / "Banka" isə yox.
    const clash = (hasPackaging(onlyA) && hasPackaging(onlyB)) || (hasKind(onlyA) && hasKind(onlyB)) ||
      (hasFat(onlyA) && hasFat(onlyB));
    return harmless && !clash ? "same" : "different";
  }
  return harmless ? "same" : "ask";
}

// Ortaq sözlərin payı: 1 = eyni, 0 = heç bir ortaq söz yoxdur.
export function similarity(a: string[], b: string[]) {
  const common = a.length - missingFrom(a, b).length;
  return common / (a.length + b.length - common || 1);
}

type OfferRef = { id: string; storeId: string; rawGtin: string | null };
type Known = { productId: string; names: string[][]; offers: OfferRef[]; prices: number[] };

// Məhsulun bütün adları: hər market malı bir cür yazır, yeni təklif bunlardan istənilən birinə oxşaya bilər.
// Məhsulun öz adı yalnız təklifi olmayanda götürülür: o, artıq ayrılmış təklifdən qalmış ola bilər.
function allNames(product: { name: string; variant: string | null; offers: { rawName: string }[] }) {
  const names = product.offers.length ? product.offers.map((o) => o.rawName) : [`${product.name} ${product.variant ?? ""}`];
  const unique = new Map(names.map((n) => nameWords(n)).map((words) => [words.join(" "), words]));
  return [...unique.values()].filter((words) => words.length > 0);
}

// Barkod (GTIN) məhsulun şəxsi nömrəsidir: iki tərəfin barkodu varsa və heç biri üst-üstə düşmürsə, bu FƏRQLİ mallardır.
// Barkodu olmayan təklif konflikt yaratmır (məsələn Bazarstore barkod yazmır).
const gtinOf = (raw: string | null) => {
  const digits = (raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  return digits.length >= 12 ? digits : null;
};
export function gtinConflict(a: { rawGtin: string | null }[], b: { rawGtin: string | null }[]) {
  const left = new Set(a.map((o) => gtinOf(o.rawGtin)).filter(Boolean));
  const right = new Set(b.map((o) => gtinOf(o.rawGtin)).filter(Boolean));
  return left.size > 0 && right.size > 0 && ![...left].some((g) => right.has(g!));
}

// Hələ məhsula bağlanmamış bütün təklifləri emal edir.
// Bağlanmış təkliflərə toxunmur, ona görə hər importdan sonra təkrar işlətmək olar.
export async function runAutoMatch() {
  const summary = { linked: 0, created: 0, suggested: 0, skippedNoSize: 0, merged: 0, dismissed: 0 };

  const byKey = new Map<string, Known>();
  const bySize = new Map<string, Known[]>();
  const remember = (size: string, entry: Known) => {
    for (const words of entry.names) {
      const key = `${size}:${words.join(" ")}`;
      if (!byKey.has(key)) byKey.set(key, entry);
    }
    bySize.set(size, [...(bySize.get(size) ?? []), entry]);
  };

  const prices = await regularPrices();
  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: { offers: { select: { id: true, storeId: true, rawGtin: true, rawName: true } } },
    orderBy: { createdAt: "asc" },
  });
  for (const p of products) {
    remember(sizeKey(p.packSize, p.packUnit), {
      productId: p.id,
      names: allNames(p),
      offers: p.offers,
      prices: p.offers.flatMap((o) => prices.get(o.id) ?? []),
    });
  }

  const offers = await prisma.storeOffer.findMany({
    where: { productId: null },
    orderBy: [{ rawName: "asc" }, { id: "asc" }],
  });

  for (const offer of offers) {
    // Importda ölçü tapılmayıbsa, addan bir də axtarılır.
    const rawSize = offer.rawSize ?? sizeFromName(offer.rawName);
    const size = rawSize ? parseSize(rawSize) : null;
    const words = nameWords(offer.rawName);
    // Ölçüsü bilinməyən malı müqayisə etmək olmaz.
    if (!size || words.length === 0) {
      summary.skippedNoSize++;
      continue;
    }
    const group = sizeKey(size.packSize, size.packUnit);
    const self = { id: offer.id, storeId: offer.storeId, rawGtin: offer.rawGtin };
    const price = prices.get(offer.id);
    const ownPrice = price === undefined ? [] : [price];
    const same = byKey.get(`${group}:${words.join(" ")}`);

    // Adı eyni, qiyməti isə çox fərqli olan ayrı maldır: "Kivi kq" 2.99 və "Kivi kq" 15.99 (qurudulmuş).
    if (same && !gtinConflict([self], same.offers) && !priceGap(ownPrice, same.prices, MAX_RATIO_SAME_NAME)) {
      await prisma.storeOffer.update({ where: { id: offer.id }, data: { productId: same.productId, rawSize } });
      // Başqa marketlə birləşmə qiymət müqayisəsinə təsir edir: ADMIN yoxlaya bilsin.
      const other = same.offers.find((o) => o.storeId !== offer.storeId);
      if (other) await addReview(offer.id, other.id, "AUTO", 1);
      same.offers.push(self);
      same.prices.push(...ownPrice);
      summary.linked++;
      continue;
    }

    // Oxşar, amma eyni olmayan: başqa marketdə eyni ölçüdə ən yaxın ad.
    let closest: { entry: Known; score: number } | undefined;
    for (const entry of bySize.get(group) ?? []) {
      if (entry.offers.some((o) => o.storeId === offer.storeId)) continue;
      for (const known of entry.names) {
        const common = maxCommon(words, known);
        if (common / (words.length + known.length - common) < SUGGEST_FROM) continue;
        if (gtinConflict([self], entry.offers)) break;
        if (compareNames(words, known) === "different") continue;
        const score = similarity(words, known);
        if (score >= SUGGEST_FROM && score > (closest?.score ?? 0)) closest = { entry, score };
      }
    }

    const product = await prisma.product.create({
      data: { name: cleanName(offer.rawName), brand: offer.rawBrand ?? "Brendsiz", category: categorize([offer.rawName]), ...size },
    });
    await prisma.storeOffer.update({ where: { id: offer.id }, data: { productId: product.id, rawSize } });
    remember(group, { productId: product.id, names: [words], offers: [self], prices: ownPrice });
    summary.created++;

    if (closest?.entry.offers[0]) {
      await addReview(offer.id, closest.entry.offers[0].id, "SUGGESTED", closest.score);
      summary.suggested++;
    }
  }

  return { ...summary, ...(await recheck()) };
}

// Saytdakı axtarış adı olduğu kimi müqayisə edir: artıq nöqtə və qırılmayan boşluq adda qalmamalıdır.
const cleanName = (name: string) => name.replace(/\u0307/g, "").replace(/\u00a0/g, " ");

// Qatığı, ketçupu, kokteyli bir market "200 ml", o biri "200 qr" yazır: rəqəm eynidirsə, vahid maneə deyil.
const sizeKey = (packSize: number, packUnit: PackUnit) => `${packSize}${packUnit === "EA" ? "EA" : ""}`;

// Qaydaları artıq bazada olanlara tətbiq edir (qaydalar yenilənəndə də işə yarayır).
// ADMIN-in verdiyi qərarlara toxunmur.
export async function recheck() {
  const result = { merged: 0, dismissed: 0 };

  // 1) Artıq soruşmağa dəyməyən təkliflər siyahıdan çıxarılır.
  const side = { select: { rawName: true, productId: true, rawGtin: true } };
  const pending = await prisma.matchReview.findMany({
    where: { kind: "SUGGESTED", verdict: null },
    include: { offer: side, otherOffer: side },
  });
  const useless = pending.filter(
    (r) =>
      // artıq eyni məhsuldadırlar
      (r.offer.productId !== null && r.offer.productId === r.otherOffer.productId) ||
      // Qeydi olan cüt əllə əlavə edilib: ona bot yox, ADMIN qərar verir.
      (!r.note && compareNames(nameWords(r.offer.rawName), nameWords(r.otherOffer.rawName)) === "different") ||
      gtinConflict([r.offer], [r.otherOffer]),
  );
  const { count } = await prisma.matchReview.deleteMany({
    where: { id: { in: useless.map((r) => r.id) }, verdict: null },
  });
  result.dismissed = count;

  // 2) Eyni mal olan ayrı məhsullar qrup şəklində birləşdirilir (2, 3 və daha çox market).
  const rejected = new Set(
    (await prisma.matchReview.findMany({ where: { verdict: "WRONG" } })).flatMap((r) => [
      `${r.offerId}:${r.otherOfferId}`,
      `${r.otherOfferId}:${r.offerId}`,
    ]),
  );
  const products = await prisma.product.findMany({
    where: { isActive: true, offers: { some: {} } },
    include: { offers: { select: { id: true, storeId: true, rawGtin: true, rawName: true } }, _count: { select: { basketItems: true } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  const prices = await regularPrices();
  const items = products.map((p) => ({
    id: p.id,
    prices: p.offers.flatMap((o) => prices.get(o.id) ?? []),
    size: sizeKey(p.packSize, p.packUnit),
    names: allNames(p),
    offers: p.offers,
    inBasket: p._count.basketItems > 0,
    gone: false,
  }));
  type Item = (typeof items)[number];
  const bySize = new Map<string, Item[]>();
  for (const item of items) bySize.set(item.size, [...(bySize.get(item.size) ?? []), item]);

  const fits = (p: Item, q: Item, exactOnly: boolean) => {
    const alike = p.names.flatMap((a) =>
      q.names.filter((b) => initialsOf(a).core === initialsOf(b).core).map((b) => [a, b] as const),
    );
    if (alike.length === 0) return false;
    if (q.offers.some((o) => p.offers.some((mine) => rejected.has(`${mine.id}:${o.id}`)))) return false;
    if (gtinConflict(p.offers, q.offers)) return false;
    // Eyni marketin iki elanı yalnız yazılışı fərqlidirsə bir maldır.
    const sameStore = q.offers.some((o) => p.offers.some((mine) => mine.storeId === o.storeId));
    if (
      q.offers.some((o) =>
        p.offers.some((mine) => {
          const [x, y] = [prices.get(o.id), prices.get(mine.id)];
          return mine.storeId === o.storeId && x !== undefined && y !== undefined && priceGap([x], [y], MAX_RATIO_SAME_STORE);
        }),
      )
    )
      return false;
    if (alike.some(([a, b]) => identical(a, b))) return !priceGap(p.prices, q.prices, MAX_RATIO_SAME_NAME);
    if (exactOnly || sameStore) return false;
    if (!alike.some(([a, b]) => compareNames(a, b) === "same") || priceGap(p.prices, q.prices, MAX_PRICE_RATIO)) return false;
    // Bir cüt ad uyğun gəlir, amma qrupun başqa adı növü açıq yazıb ("ətirli", "laktozasız"): birləşdirmək olmaz.
    return !p.names.some((a) => q.names.some((b) => [...missingFrom(a, b), ...missingFrom(b, a)].some(isVariant)));
  };

  // Əvvəlcə yazılışı eyni olanlar, sonra artıq sözü mənasız olanlar.
  for (const exactOnly of [true, false]) {
    for (const first of items) {
      if (first.gone) continue;
      const group = [first];
      for (const member of group) {
        for (const q of bySize.get(member.size)!) {
          if (!q.gone && !group.includes(q) && fits(member, q, exactOnly)) group.push(q);
        }
      }
      // Qrupdakı hər kəs hər kəslə uyğun olmalıdır, yoxsa hansının düz olduğunu bilmirik.
      if (group.length < 2 || !group.every((p, i) => group.slice(i + 1).every((q) => fits(p, q, exactOnly)))) continue;
      // Səbətdə olan məhsul gizlədilmir: o, qrupun əsası olur.
      if (group.filter((p) => p.inBasket).length > 1) continue;
      const target = group.find((p) => p.inBasket) ?? first;

      for (const p of group.filter((p) => p !== target)) {
        const moved = p.offers.map((o) => o.id);
        const all = [...moved, ...target.offers.map((o) => o.id)];
        await prisma.$transaction([
          prisma.storeOffer.updateMany({ where: { productId: p.id }, data: { productId: target.id } }),
          prisma.product.update({ where: { id: p.id }, data: { isActive: false } }),
          prisma.matchReview.deleteMany({
            where: { verdict: null, kind: "SUGGESTED", offerId: { in: all }, otherOfferId: { in: all } },
          }),
          prisma.matchReview.createMany({
            data: [{ offerId: moved[0], otherOfferId: target.offers[0].id, kind: "AUTO", score: 100 }],
            skipDuplicates: true,
          }),
        ]);
        p.gone = true;
        target.offers.push(...p.offers);
        target.names.push(...p.names);
        target.prices.push(...p.prices);
        result.merged++;
      }
    }
  }

  return result;
}

// İki malın adi qiyməti bu qədər fərqlənirsə, bot özü birləşdirmir. Adlar tam eynidirsə, daha çox fərqə icazə var.
const MAX_PRICE_RATIO = 1.6;
const MAX_RATIO_SAME_NAME = 2;
// Market eyni malı iki cür qiymətə satmır: adı oxşar, qiyməti fərqli iki elanı ayrı maldır.
const MAX_RATIO_SAME_STORE = 1.05;
const priceGap = (a: number[], b: number[], limit: number) =>
  a.length > 0 && b.length > 0 && Math.max(Math.min(...a) / Math.max(...b), Math.min(...b) / Math.max(...a)) > limit;

// Hər təklifin axırıncı adi (endirimsiz) qiyməti.
async function regularPrices() {
  const rows = await prisma.$queryRaw<{ offerId: string; price: number }[]>`
    SELECT DISTINCT ON ("offerId") "offerId", COALESCE("oldPrice", "currentPrice")::float AS price
    FROM "PriceObservation" ORDER BY "offerId", "observedAt" DESC`;
  return new Map(rows.map((r) => [r.offerId, r.price]));
}

function addReview(offerId: string, otherOfferId: string, kind: "AUTO" | "SUGGESTED", score: number) {
  return prisma.matchReview.createMany({
    data: [{ offerId, otherOfferId, kind, score: Math.round(score * 100) }],
    skipDuplicates: true,
  });
}
