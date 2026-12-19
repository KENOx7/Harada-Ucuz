// Məhsul kateqoriyaları. Marketlərin öz kateqoriya ağacları fərqlidir (Araz: "Süd və emal olunmuş ət",
// Bazarstore: "Süd, səhər yeməyi", Neptun: "İçkilər/Çay"...), ona görə bir ortaq siyahı qurulub
// və məhsulun adına görə təyin olunur. Ad qaydaları ardıcıldır: ilk uyğun gələn qalib olur.

export const CATEGORIES = [
  { slug: "meyve-terevez", name: "Meyvə və tərəvəz" },
  { slug: "sud-yumurta", name: "Süd məhsulları və yumurta" },
  { slug: "et-kolbasa", name: "Ət, quş və kolbasa" },
  { slug: "baliq", name: "Balıq və dəniz məhsulları" },
  { slug: "corek", name: "Çörək və unlu məmulatlar" },
  { slug: "bakaliya", name: "Ərzaq (taxıl, yağ, konserv, sous)" },
  { slug: "quru-meyve-qoz", name: "Quru meyvə və qoz-fındıq" },
  { slug: "cay-qehve", name: "Çay, qəhvə, kakao" },
  { slug: "icki", name: "İçkilər (su, şirə, qazlı)" },
  { slug: "sirniyyat", name: "Şirniyyat və qəlyanaltı" },
  { slug: "donmus", name: "Dondurulmuş məhsullar və dondurma" },
  { slug: "alkoqol", name: "Alkoqollu içkilər" },
  { slug: "temizlik", name: "Təmizlik və məişət" },
  { slug: "gigiyena", name: "Gigiyena və kosmetika" },
  { slug: "ushaq", name: "Uşaq məhsulları" },
  { slug: "heyvan", name: "Ev heyvanları" },
  { slug: "diger", name: "Digər" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];
export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug) as [CategorySlug, ...CategorySlug[]];

// ə→e, ı→i, ş→s... : yazılış fərqləri (Şərab/Serab, Çay/Cay) eyni sayılır.
export function fold(value: string) {
  return value
    .toLocaleLowerCase("az")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ə/g, "e")
    .replace(/ı/g, "i")
    .replace(/\s+/g, " ");
}

const rule = (slug: CategorySlug, pattern: RegExp): [CategorySlug, RegExp] => [slug, pattern];

const RULES: [CategorySlug, RegExp][] = [
  // ---- Ən güclü işarələr: malın növü bəllidir, dadı/tərkibi (ət, süd, badam, limon) onu dəyişmir. ----
  rule("diger", /\bsi[qg]aret\b/),
  rule("heyvan", /pisik(ler)? (ucun|yem|qumu)|\bitler ucun|\bit yem|yas yem|quru yem|^felix\b|whiskas|purina|kitekat|pedigree|miradog|miracat|idfr cat/),
  rule("ushaq", /nestogen|nutrila[kc]|nutrilon|nutricia|kendamil|\bfriso\b|similac|kogda ya virastu|^(?!.*(\bsud|milk|kefir|kesmik|yoqurt|tvoroq(?!-pec))).*\b(agusa|aqusa|agusha)\b|\bhipp\b|(pampers|huggies|molfix|bebem).*(salfet|desmal)|johnson.*baby|bebek (lasyon|losyon|pudra)/),
  rule("temizlik", /^abc\b(?!.*(sabun|sampun))|camasir|osvejitel|mr\.? ?muscle|mis\.mus|^(?!.*(nivea|tonik|teras|\bkrem)).*yum[us]s?aldici/),
  rule("donmus", /\bdonurma|^(?!.*(bebeto|bombbar)).*ice cream/),
  rule("sirniyyat", /^(sokolad|konfet) |7 ?days|sendvic pecenye|pecenye.*sendvic|vafli.*sendvic|sokolad.*sendvic/),
  rule("cay-qehve", /jacobs.*kapu[cs]ino|cafe crown|^ulker.*kakao toz|hot chocolate|macchocolate/),
  rule("gigiyena", /\bmi[sc]el+[ya]|^tonika\b|cistaya liniya|^(?!.*usaq).*oral-?b\b|\bveet\b|^loreal|l.oreal|(sampun|qadin bezi|krem).*romaska|epilyas|depilya|wax strip/),
  rule("et-kolbasa", /^kolbasa (?!pendir)/),
  rule("baliq", /^(?!.*(salat|cips|suxari|kreker)).*siyene[ky]/),
  rule("bakaliya", /suxari toz/),
  rule("corek", /^firin\.(cudu|pide|piroj|qutab)|^(?!.*(\botu\b|toz|\bunu?\b|ucun|\bqab|suxari|kra?e?ker|cips|\bet coreyi|konserv)).*\bcoreyi\b/),
  rule("sirniyyat", /^firin\.(banan|tartalet)/),
  rule("quru-meyve-qoz", /^(?!.*(\bbar\b|baton|fistixx|cips|kreker|yag|ezme)).*(^(tadim|peyman)\b|(patron|belo[cs]ka|^lord) .*\btumu?\b|gunebaxan tumu)/),
  rule("sud-yumurta", /\bicim\b.*yo[gq]urt/),
  // İLK qaydalar: adı çörək/balıq/pendir kimi görünən, amma başqa kateqoriyalı mallar.
  // Ərzağa səhvən düşən mallar: "Turş" şərab, "Sos" (sosiska), balıq konservi, quru meyvə, uşaq püresi və s.
  rule("alkoqol", /^(?=.*(kemturs|k\/turs|\bturs\b))(?=.*(qirmizi|\bag\b|cehrayi|kemturs|k\/turs))(?=.*(0[.,]\d+|\b750|\d ?(l|ml|lt)\b))/),
  rule("temizlik", /tuz ruhu|dixlofos|wipelex/),
  rule("gigiyena", /arko (nem|sun)|deep fresh.*krem|princessa badam|elseve|molped|dis?h? pastasi.*splat|(elar|duru).*sabun/),
  rule("diger", /(biotech|\bhl\b|tach).*kasa|qend qabi/),
  rule("baliq", /^(?!.*(pisik|kedi|whiskas|felix|marinad|edviyy|suxari|cips)).*(sardin|skumbriya|\bton bali|\btuna (bali|file)|sprot|kilka|kilke|(qara|qirmizi) kuru\b)/),
  rule("et-kolbasa", /\bcerk sos\b|(ostan|sochi) sos\b|\bcer\. ?(kolb|var)\b|kasademont|toyuq konserv/),
  rule("donmus", /dusber|gurcu xengel|vareniki kartof|bonduelle.*(brokoli|dondurulmus)|ispanaq.*dondurulmus|cornetto/),
  rule("ushaq", /(agusa|aqusa).*puresi|\bfa .*(puresi|siyigi)|fleur alpine|^fn .*puresi|fruto pure|(sadi pridonya|bob snail).*puresi|siyi.*(\d ?\+? ?ay\b|ay ?\+)|bebi (duyu|prem).*siyi/),
  rule("corek", /(bugda unu|qargidali|qarabasaq|yulafli) corek\b|corek zavodu|sun bakery corek/),
  rule("sud-yumurta", /pure milk|komo trad|parmalat qaymaq|nesquik sud|soya sudu|walnut drink/),
  rule("cay-qehve", /azercay|astarcay|tess thyme|dogadan|caffe motta|nesquik.*toz icki/),
  rule("icki", /doganay salgam|uludag.*soda|sirma susa/),
  rule("meyve-terevez", /armud santa maria/),
  rule("sirniyyat", /maredo(?! (badam|cerez|erik qurusu|findiq|meyve qurusu|qovrulmus|qoz lepesi|kuncutlu yer))(?!.*(iran|kismis|xurma|pustesi|paxlava|qurabiye))|merci storck|anl minicco|lindor cornet|fs balli dilim|\bbakus\b|bismak (balli koke|urek)|tu[ck] paprika|greta.*kraker|schar.*kraker|nazari.*kek|\baidin\b|sladpro|gullon|nesquik.*(tablet|baton)|mentos|cheetos|maretti bru|rice up|trend popcorn|jerky(?!.*tumu)|bulba stick|long chips|fanat suxari(?! unu)|yashkino.*faqottini|bolluq sport pechenye/),
  rule("quru-meyve-qoz", /^(?!.*(ezme|yag|sous|mayonez|kurabiy|sokolad|konfet|halva|paxlava|lokum|keks|\bkek\b|vafli|sampun|sabun|krem|nektar|sire|icki|\bcay\b|pec|\bbar\b)).*((araxis|yer ?findi[gq]|fi(s|sd)tiq|fisdiq).*(duzlu|paprika|qovrul|kaplamali)|(duzlu|paprika dadli|qovrulmus).*(araxis|fistig|findiq)|(gunebaxan|balqabaq) tumu|kesyu (qovrul|\d)|qovrulmus kesyu|xurma (iran|tunis|mabro|medine|qara|rojo|sari)|(iran|ca) xurma|xurmasi|kismisi?\b|quru gavali|tumsuz qara gavali|(alma|armud) qurusu|qurudulmus.*(alma|ciyelek)|ananas (kubik|dilimi \d)|ca gavali|^cer\. ?(alca|erik|kesyu|kismis|xurma|hind qozu)|hind qozu qovrul)/),
  // Gigiyena qaydasından ƏVVƏL: adında sabun/krem/şampun kimi söz olan, amma məişət/ərzaq malları.
  rule("temizlik", /abc (krem|maye|yumusal)|carrefour sivi krem|teserrufat sabun|tesserufat sabun|sabun.*72 ?%|72 ?%.*sabun|sabun 72|asperox|arap sabun|arab sabun|ereb sabun|metbex kagiz|kagiz (stekan|bosqab)|\bberol|calgon|waschkonig|dis pudra|dis toz|cistin|frosch|grass (72|boru|wc)|boru acici|rorax|\bomo yuma|perwol|mikrofiber|wikro|ayaqqabi boya|vilo krem|smart lord|xozyaystvonnoye|svoboda|svaboda|sedef tes|\bglase|kristal tes|\bpayt\b/),
  rule("gigiyena", /palette|garnier color/),
  rule("sirniyyat", /arkom.*(konfet|karamel|suskil|xrustik|xrumstik)/),
  rule("diger", /viko uzadici/),
  rule("bakaliya", /arkom|boyarten|(qara|yasil) zeytun|borges|balsamic/),
  rule("baliq", /dardanel/),
  rule("sirniyyat", /candy bar|sweet bar|zuma pambiq|\bodel\b/),
  rule("sud-yumurta", /maskarpone|romaska/),
  rule("icki", /hell qazli/),
  rule("corek", /sac lavas/),
  // "Təmizlik" rəfinə qarışmış başqa mallar (dezodorant, uşaq salfeti, qəhvə, makaron və s.).
  // Adında "badamlı", "şirə", "duşes", "kola" olduğuna görə içki sayılan, amma içki olmayan mallar.
  rule("bakaliya", /badamli bal|worcestershire|ananas dilim|(hot|sweet) chili|funcoza|zeytun murebbe|veseliy rodjer/),
  rule("sud-yumurta", /icmeli yogurt|aktivia|alpro desert|myau mol/),
  rule("meyve-terevez", /armud duses/),
  rule("sirniyyat", /seki nabati|badamli kere yagli|slavyanka.*(apelsin|step mix)|sula diabetik|biscolata|jelly gold/),
  rule("temizlik", /bottle brush|ny spring/),
  rule("gigiyena", /splat juicy/),
  rule("alkoqol", /abrau durso.*sarab|bayan shire|kruq limpart/),
  rule("et-kolbasa", /sosiskalar/),
  // "ETİ" markası ilə "əti" sözü eyni yazılır; şirniyyata düşən ət, yem, süd və ərzaq malları.
  rule("sirniyyat", /xrus ?team.*(baqet|suxari)/),
  rule("heyvan", /bestpet|proxbost|klub 4 paws|gourmet perle|myau dovsan|optimeal/),
  rule("baliq", /krab eti/),
  rule("et-kolbasa", /^(?!.*(cips|suxari|eriste|lapsa|lapsha|bulyon|makaron|pure|dosh?irak|big bon|xrus|lunc|menu|edviyy)).*(((mal|toyu[qg]|qoyun|dana|quzu|donuz|hinduska|qovyaca|can) (dos )?(sumuk[a-z]* )?eti\b)|b\.? ?beef|best beef|tusonka|tushonka|steyk iz)/),
  rule("bakaliya", /(eriste|dosh?irak|big bon|big lunc|anakom|biznes menu)(?!.*(konfet|sokolad))|maggi|assorti.*tursu|tursu.*assorti|turshu|assorti marin|assorti.*marinov|bonduelle|kraxmal|qlutensiz.*unu|suxari unu|konditer rengi|yulaf siyigi|seher yemeyi|popkorn ucun|(mal|qoyun) eti (ucun )?edviyyat/),
  rule("gigiyena", /lady caramel|speed stick|vanna ucun kopuk/),
  rule("icki", /bombbar.*ickisi|chupa.?chups.*(ice tea|napitok)|fresh ?bar.*ml\b|aloe drink|fantola|soyuq kofe|milka.*soyuq/),
  rule("cay-qehve", /tess cay|cafe crown.*latte|maccoffe|jacobs.*kofe|nish .*(toz icki|qehve)|meseta .*qehve/),
  rule("donmus", /^(?!.*(jelibon|vafli chips|dadli|formali|chups|konfet|biskvit|sokalad|darenka|yoqurt|ehrmann)).*(dondurma|eskimo|millennium.*(paket|maqnat|prestij|plombir)|a klass.*vaflide|stakan vafli plombir)/),
  rule("sud-yumurta", /ehrmann|epica|milkavita|alpenland|alpengurt|alpena yoqurt|burenkin|danissimo|(hochland|president|karat|karan|lask leto).*(pendir|assorti)|labne|(azer ?sud|danone|shokki|icim|pinar|milka|milla|ulker).*\bsud\b.*\d ?(ml|l|t\/p)\b|(danone|azer ?sud).*sud.*(t\/p|kakao)|sud.*(danone|shokki)|shokki mokk?i.*sud|icim sokoladli sud|svalya.*(sud|milk).*ml/),
  rule("corek", /tortilla(?!.*cips)|lavas \d/),
  rule("ushaq", /^kabrita/),
  rule("diger", /sirniyyat qelibi/),
  rule("quru-meyve-qoz", /duzlu yerfindigi/),
  // Adında "süd", "pendir", "kokteyl" və ya "borani" olduğuna görə süd malı sayılan, amma başqa mallar.
  rule("et-kolbasa", /^(?!.*(kolbasa pendir|pendiri? kolbasa|sendvi|makaron|cips|suxari|sous)).*((kolbasa|sosis|sardelka).*(sud|qaymaq|qaymaql|kere|pendir|mol\b|moloc)|(sud|qaymaq|kere|pendir)[a-z]* .*(kolbasa|sosis)|sosis.*kokteyl|kokteyl sosis|cerkizovo.*bekon|^danet |mortadella|soci moloc|var(yonu)? molo)/),
  rule("corek", /^(?!.*hochland).*(qogal|bulka|sendvi)/),
  rule("ushaq", /bebi prm|bebi prem|kabrita.*(cereal|buckwheat|rice|banan)|frutonanny|gipopo|nestle.*siyiq|fruto .*siyi/),
  rule("meyve-terevez", /ag borani|pomidor ceri/),
  rule("quru-meyve-qoz", /borani duzlu|fannuts|cerez kokteyl|kokteyl cerez/),
  rule("baliq", /vici kokteyl/),
  rule("bakaliya", /borani murebbe|yulaf lopa|gerkules|makaron|marinad|sampinyon|yore .*kokteyl|siyiq|kuzya qarg/),
  rule("sirniyyat", /^(?!.*(toyuq|hindi|dana)).*(rulet)|vafli|chudo vkusa|cudo vkusa|dornice|pirojnoe|iris.*milk|milk drop|yoqurti shokolad|jelly|qargidali (cerez|cubuq)|qargidali cubugu|mister corn|sweet bulka|step sud|hello qatilasdirilmis|koleck|milk filling|surprise/),
  rule("alkoqol", /kokteyl.*\d ?%.*(450|500|330) ?ml|alkoqollu kokteyl|bingo kokteyl|go .*kokteyl|mixbar|jaguar/),
  rule("icki", /moxito.*kokteyl|kokteyl.*moxito|orjinal.*kokteyl|orjinal 320|basil .*kokteyl|moy milad|lotte milkis|green milk almond/),
  rule("diger", /kokteyl copu|icmeli pipet|banka borulu/),
  rule("gigiyena", /gel shower/),
  rule("cay-qehve", /tora bika/),
  rule("temizlik", /temizeyici/),
  rule("alkoqol", /estrella banka/),
  rule("icki", /mountain dew|grante.*nar fresh/),
  rule("cay-qehve", /final ultra|jacobs \d+ ?gr|mocava|cikori|coffee filter/),
  rule("sirniyyat", /ketler kruassan|merci.*sokolad|pobeda.*sokolad|orbit saqqiz|teravetlendirici konfet|kadayif/),
  rule("bakaliya", /gallina blanca|sugaris|takita|fibrelle|vitadiet.*(tablet|kepey)|qlavprodukt.*(adjika|xren)|azerduz|samtaz|boruvari|tamashaee|sedraya zemlya|start duo|axa.*qranola|bizim sufre paket/),
  rule("et-kolbasa", /qlavprodukt.*pastet/),
  rule("sud-yumurta", /qaymaq.*sprey|sprey qaymaq/),
  rule("baliq", /capaq qaxac/),
  rule("quru-meyve-qoz", /cerez.*findig/),
  rule("donmus", /rasimoglu.*dusbere|carte d.or/),
  rule("ushaq", /(usaq|baby|korpe|infante|piccolo).*(salfet|desmal)|(salfet|desma).*(usaq|baby)|(molfix|sleepy|fibril).*yas desmal|(dalin|johnson).*(yag|sac)|usaq kremi|sebamed usaq|usaq.*sebamed/),
  rule("gigiyena", /^(?!.*(\bqab\b|qabyuyan|avto|masin|xalca)).*(sampun|shampun(?!u,))|(nem|yas) (salfet|desm)|makiyaj.*salfet|\bdeo\b|fadeo|dezodorant|anti.?per?spirant|\broll[- ]?on\b|sac (spreyi|kremi|ucun|qoruyucu)|ulguc|gunes (sudu|yagi|sonrasi)|gunesden|misellyar|\buz (gel|geli|temizley|yuma)|\bel kremi|agiz yaxalay|dis mecunu|sizanaq|sebamed|nivea|^axe |elidor|head.?shoulders|ob complete|beden.*sunger|limon.*kolonya/),
  // "Narşərab" sousdur, "nar şərabı" içkidir: qramla və ya kiçik qabda yazılan sousdur.
  rule("bakaliya", /narserab|narsarab|serab sirke|nar (serab|sarab).*(sous|\d ?(q|qr|gr|g)\b|\b[23]\d\d ?ml)|\b[23]\d\d ?ml nar (serab|sarab)|\d ?(q|qr|gr|g) nar (serab|sarab)/),
  rule("diger", /(viski|araq|raki|pive) ?(stekan|bardag|qedeh)/),
  rule("icki", /usaq sampani|efsane gazoz/),
  rule("sirniyyat", /roshen shooters/),
  rule("meyve-terevez", /cin kelemi/),
  rule("baliq", /shprot/),
  rule("alkoqol", /prosecco/),
  rule("alkoqol", /jacobs creek/),
  rule("diger", /(cay|kofe) stekan|tea glass|qehve bardak|caynik|caydan\b|cay destgahi|(kofe|qehve) qarisdirici/),
  rule("sirniyyat", /babayevskiy|chikalab|rot front lakomka|pokofeyni/),
  rule("sud-yumurta", /(goycay|canax).*pendi|sirok.*kakao|kakao.*sirok|cayli alma|sud fit protein|qatilasdirilmis sud|kido sud|qehveyi yumurta/),
  rule("gigiyena", /dodaq.*skrab|qaslar.*boya|gunes ucun yag/),
  rule("temizlik", /smart elite|zamsa|cayka (avtomat|manual)/),
  rule("corek", /xlebci|xlebtsi|tost coreyi/),
  rule("ushaq", /fruto.*puresi/),
  rule("bakaliya", /qehveyi seker|krem santi|xrutka|kukur\.? ?sariki|milly magic/),
  rule("icki", /bubble tea|buzz (cay|tea)|\bi.?m tea|icki esasi|vanil siropu/),
  // Dondurulmuş qaydasından ƏVVƏL: xam dondurulmuş ət/balıq, quru makaron-mantı, süd kokteyli və s.
  rule("et-kolbasa", /^(?!.*(nugget|naggets|burger|snitsel|pelmeni|kroket|pizza|strips|gyoza|cips|konfet)).*(cahan (seba|siyezen|narin)|siyezen|\bmercan (donmus|paket|teze|premium|soyulmus|toyuq|bud)|hicaz|\bseba (butov|donmus|teze|qizil)|qidam (file|toyuq)|alfoor|indi layt|\bsalima\b|pekin ord|ordek file|narin fars|kurinoye|mal eti donmush|quzu hisseleri|c\/m idxal|yumurtaska|chiken pro|(donmus|dondurulmus) (butov )?toyuq|toyuq (donmus|dondurulmus)|tamdad donmus toyuq|tamdad dondurulmus mal)/),
  rule("baliq", /skumbriya.*dondurulmus|dondurulmus.*(skumbriya|forel|krevet|osminoq|balig)|forel|telapiya|xek baliq|panqasus|dalga dondurulmus|krab cubuq|xercen|krivetk|osminoq|midii|superfresh ton|tone classic/),
  rule("bakaliya", /makaron.*manti|ankara manti|pelmeni ucun|pudov pizza|maretti/),
  rule("sirniyyat", /bebeto|chupa chups|ko alenka|konfirom/),
  rule("sud-yumurta", /cudo|rastis|fruttis|nejniy|savuskin|sudlu kokteyl|molocniy kokteyl|milk seyk|cacaolat|ermi kokteyl/),
  rule("cay-qehve", /nescafe/),
  rule("gigiyena", /princessa dis/),
  rule("icki", /alpro|ne moloko|santal badam|pop mango/),
  rule("gigiyena", /arko krem/),
  rule("donmus", /magnum|maqnum|sabalid.*(donmus|dondurulmus|soyudulmus)|(donmus|dondurulmus|soyudulmus).*sabalid/),
  rule("bakaliya", /badimcan qurusu|ezmesi|fistiq kremi|de lucca|nane qurusu|kekliko|qranul gold|sante qranul|torrent/),
  rule("sirniyyat", /akkond|rulada|ptifur|nogul|pismaniye|sincab|konfel|millennium|monamo|m&ms|picasso|plitka|lazovskaya|elvan|ehrmann|estella|maredo (truffle|gigabyte)|pryankin|sladunica|nutball|super step|valse|volsk|uldiz sweet|snaq fabriq|badambura|epica|ledi den|nestle nuts|kulce/),
  rule("cay-qehve", /caffino/),
  rule("corek", /fs bulku|xlebsi|tumlu covdar kokesi/),
  rule("et-kolbasa", /sucuk|sucuq|\bsalam\b/),
  rule("meyve-terevez", /^kabak( |$)/),
  rule("temizlik", /cerez qabi/),
  rule("quru-meyve-qoz", /^(?!.*(palette|boya)).*sabalid/),
  rule("diger", /mayka|boxer|\ba4 kagiz/),
  rule("temizlik", /leyen|yemek qabi|mosquitall|picnic baby|agcaqanad/),
  rule("sirniyyat", /babyfox|yummi gummi|kidzi|carrefour usaq/),
  rule("bakaliya", /nesquik|zeytun yagi|yulaf lopas|gerkules|qerkules|lombardi biber|ketcup/),
  rule("sud-yumurta", /bonfesto/),
  rule("heyvan", /club 4 lapi|klub 4 lapi|yas yem|quru yem|\bit yem/),
  rule("bakaliya", /^(?!.*xleb)(?=.*(core[ky] ?otu|corekotu))|\bmaya(si)?\b|pakmaya|makarna|lapsha|baliqqulagi|rollton|fresh go/),
  rule("sud-yumurta", /pend cream|cream cheese|\bvalio/),
  rule("sirniyyat", /^(?!.*(corek|coreyi|servelat|salam|hindi|xleb))(?!.*\b[3-7]\d\d ?(q|qr|g|gr)\b).*\bbaton|rot front baton|sendvic kek|luppo|brownie|pirojna|\bekler\b|\bekler/),
  rule("icki", /alkoqolsuz|spirtsiz|ice ?tea|soyuq cay|buzlu cay|fuse tea|lipton/),
  rule("alkoqol", /spirtli|serab|\braki\b|cocktail|kosmopolitan|\bgin\b|tequila|kemsirin|\b(pive|araq|viski|serab|konyak|likor|vodka|tekila|brendi|sampan|vermut|absent|jagermeister|nemiroff|xaski|budweiser|budvar|carlsberg|heineken|tuborg|efsane|xirdalan|baltika|zagorka)/),
  rule("heyvan", /felix|agail|pisik|\bit yemi|pet yemi|\bkedi|whiskas|pedigree|friskies|kitekat|darling|my cat|quslar ucun|akvarium/),
  rule("donmus", /plombir|dondurma|\balgida|eskimo|donmus|dondurulmus|pelmen|\bmanti\b|nugget|kartof fri|iceland|frozen/),
  rule("temizlik", /yuyucu|qabyuyan|bulasi[qk]|agardici|temizleyici|dezinfek|teravetlendirici|hava teravet|airwick|glade|persol|persil|\bariel\b|\btide\b|domestos|proper|sanfor|vanish|lenor|\blosk\b|\bcif\b|fairy|tualet kagiz|kagiz desmal|salfet|sunger|zibil|folqa|pergament|kibrit|batareya|lampa|\bbos\b|\bboc\b|ushastiy|air ?wick|paltar|yumsaldici|perwoll|desmal|elcek|qazan|saxlama qab|ketler|supurge|asilqan|temizlik bezi|sancaq|antipespirant|roll on|ayaqqabi krem|trvt|mashin etiri|sprey|vasite|cillit|tualet blok|ovma|tixac|qasiq|filter|blender|ayaqqabi boya/),
  rule("gigiyena", /sampun|sabun|dus gel|dis pasta|dis furca|de?zodorant|parfum|losyon|pomada|ustura|tiras|gigiyenik|prokladka|\bpad\b|always|naturella|kotex|nivea|colgate|blend-a-med|oral-b|head ?& ?shoulders|pantene|elidor|\bdove\b|palmolive|gillette|rexona|\baxe\b|sac boya|maska|el kremi|uz kremi|bedan kremi|tampon|pambiq|qulaq cubugu|qulaq cop|mecun|macun|qadin bezi|\bbella\b|shampoo|\bsac\b/),
  rule("ushaq", /pampers|huggies|bebelac|nutrilon|similac|frutonyanya|agusha|\bnan\b|aptamil|humana|hipp\b|gerber|\busaq|bebe\b|sleepy|tuman|baby|bubchen/),
  rule("sirniyyat", /sokolad|konfet|karamel|\bcupa|pecenye|biskvit|keks|vafli|qrilyaj|halva|paxlava|sekerbura|serbet|\btort|kruasan|draje|\bjele|marmelad|zefir|pastila|cips|suxari|popkorn|saqqiz|kinder|toybox|ozmo|haribo|jelibon|lolipop|chupa|lokum|qurabiye|kurabiye|kurabiy|baklava|desert|kreker|crax|bebeto|biskuv|donut|ulker|(?<!(mal|toyuq|toyug|qoyun|dana|quzu|donuz|hinduska|dovsan) )\beti\b|albeni|metro|canga|krax|sokalad|krua?ss?an|tiramisu|\bcake|popkek|\bpec\b|pec\.|biskrem|halley|rollana|torro|assorti|tic-tac|cikolata|bombbar|lady fingers|bizcocho|danish|copenhagen|sweet box|candy|milka|snickers|twix|\bmars\b|bounty|kitkat|alpen|orbit|dirol|\blays|pringles|doritos|cheetos|chipsim|nutella|nocilla|muffin|dankek|choco ?pie|roshen|petit beurre|oreo|mokki|\bbar\b|pudinq|puding|kakaolu|qofret|sirniyyat/),
  rule("cay-qehve", /\bcay\b|\bcay|cay\b|\btea\b|qehve|kofe|coffee|nescafe|jacobs|lavazza|kakao|\bkoko\b|caffito|3 ?in ?1|cappuccino|latte/),
  rule("icki", /\bsu\b|mineral|limonad|\bkola\b|(?<!cho)cola|\bfanta\b|sprite|pepsi|mirinda|7up|\bsire|nektar(?!in)|kompot|energetik|enerji|red bull|\bburn\b|flash|gorilla|\bicki|\bkvas\b|tonik|monster|energy|sarikiz|duses|dushes|shire|sirab|badamli|borjomi|bonaqua|damla|cappy|natura\b|\bjale\b|vita ?1000|sandora|gulustan|aqua vita|zolotoy sad|schweppes|\bjuice\b|ayran-?su/),
  // "Milk chocolate" süd deyil, şokoladdır; maye (ml) və desertlər süd məhsulu qalır.
  rule("sirniyyat", /^(?!.*(yo[gq]urt|dessert|flavour|pudding|\d ?ml\b)).*chocolate|cheesecake/),
  rule("bakaliya", /(qargidali|gunebaxan|zeytun|pambiq|kunjut|susam|aycicek)[^%]*yag/),
  rule("bakaliya", /\bsous|ketcup|mayonez|xardal|sirke|tomat pas|pure(si)?\b/),
  rule("sud-yumurta", /milk|prostakvashino|kokteyl|burenkin|\bluq\b|rulet|smetan|borani|(kere|qaymaq|svalya|spred).*yag|yag.*(7\d|8\d)(\.\d)?%|\bsud\b|sudlu|qaymaq|qati[qg]|kesmik|kefir|ayran|dovga|pendir|yogurt|yoqurt|\bxama\b|smetana|sliki|mozzarella|labne|\bsor\b|sirok|yumurta|marqarin|\bkere\b|\bsud\d/),
  rule("bakaliya", /konserv|tursu|murebbe|pasta\b|pastasi|\bsous|ketcup|mayonez|xardal|sirke|bulyon|vermisel|makaron|spagetti|lapsa|\bun\b|\bduyu|duyu\b|yarma|qarabasaq|noxud|lobya|mercimek|nohut|\byag\b|yagi\b|zeytun|seker|\bduz|\bbal\b|edviyyat|\bnid\b|vanilin|kraker|xrutka|musli|yulaf|dendan|hazir|bulqur|bulgur|cemi?\b|pestil|bonpari|seher yemeyi|flakes|koska|merci|nisaste|\bsoda\b|\bmaya\b|qabartma|\bdari\b|xengel|krupa|molisana|barilla|spaghetti|penne|fusilli|\bsol\b|agar|paprika|karanfil|sumax|susam|\bbali\b|\bbal\b|qend|\bunu\b|\bunlu|siyiq|yag|istiot|darcin|zeravsan|\bsiyezen|razyana|kimyon|gul qurusu|corn|soya|tomat pas|ajvar|qargidali|kasha|\bkasa\b|mayali|\bkvasseyn/),
  rule("quru-meyve-qoz", /quru meyve|kisimis|\bcerez|findi[qg]|badam|fisti[qg]|\btum\b|\btumu\b|araxis|fannuts|peanuts|\bqoz\b|\bqoz |kaju|innab|qaysi|kuraqa|qurusu|\bnuts\b/),
  rule("baliq", /\bbali[qg]|qizilbali[qg]|bremor|\bkrab|krevet|\bikra\b|\btuna\b|skumbriya|\bseld|kalmar|midiya|cipura|\bkuru\b|treska|levrek|sazan|kilke|\bsom\b|sardina|\bsprot|\bsalmon/),
  // Aşağıdakı ət qaydası "ət", "toyuq", "mərcan" sözünə görə başqa malları da tuturdu; onlar əvvəl ayrılır.
  rule("temizlik", /^bref |dos gel/),
  rule("sud-yumurta", /ryajenka/),
  rule("gigiyena", /carefree|uz yuma|roll-?on|qadin etri|nicos/),
  rule("heyvan", /club 4 paws|special dog|probalance/),
  rule("baliq", /siyenek|somonu file|qorbusa|losos|lasosi|file xeka|tunec/),
  rule("bakaliya", /eriste|sorba|ankara (manni|noxud)|qidam (15|700|kelle|seker)|harc|kofte qar|hindistan cevizi|hind qozu|nemetova|teb[ie]{1,2} ne?met|nemet (cire|jelatin)|\bet otu\b|priprava|marinad|knorr|ciy kofte/),
  rule("sirniyyat", /\bcips|chips|qrenki|kreki|xrusteam|kukuruz|konfet|taxil baton|proteinli baton/),
  rule("meyve-terevez", /kartof kababliq/),
  rule("diger", /sis copu|plastik stekan/),
  rule("corek", /sendvi|xacapuri|peraski|borek|pogaca|sun bakery|lavas/),
  rule("donmus", /nag+ets|naqqets|strips|kiyev kotlet|po-kiyev|cebure|blinc|bilincik|gyoza|qurze|gurze/),
  rule("et-kolbasa", /\bet\b|\bet\.|etli|\bdana\b|toyu[qg]|nemet|qovyadina|sucuq|\bfile\b|remit|hindi|qoyun|sosis|kolbasa|salam|sucuk|vetcina|\bham\b|bekon|kotlet|ciyer|pastirma|kabab|\blule|ordek|\bbud\b|\bdos\b|qanad|fileto|sardelka|servelat|mal eti|\bbonfile|lyubitelskaya|hicaz|salami|donuz|tusonka|kobanossi|kolbaski|kofte|oxotnik|kovser|oxot|\bpiyi|ryajen/),
  rule("corek", /core[ky]|xleb|pogaca|qogal|sun bakery|lavas|bulka|\bbaton\b|kulca|\bpide\b|xemir|yufka|sendvic|simit|toster/),
  // Meyvə-tərəvəz qaydasından ƏVVƏL: adında meyvə/tərəvəz sözü olan, amma təzə olmayan mallar.
  rule("alkoqol", /nastoyka|sanqriya|\bcin\b|uzum novu|\bkruq|limpart|piccini|mateus|sandeman|allegrini|\barag|\bsidr/),
  rule("baliq", /kilka|sardinell|siyenek|seleste|ribnaya|ribniy|ribacka|super fish|losos|kaija/),
  rule("donmus", /super ?fres|kartof free|fry me|triumph|french fries|kroket|xirt-xirt|\bvici\b|poltino|donuq|qizartma/),
  rule("heyvan", /quru yem|\bit quru|\bit yem/),
  rule("corek", /borek|peraski|siqara boreyi/),
  rule("gigiyena", /dodaq|aseton|garnier|balzam|fax krem|princess|cafe mimi|diş|\bdis (pudra|toz)/),
  rule("temizlik", /deterjan|qab ?yuyan|\bbingo\b|cistin|\bpayt\b|ecostos|eco aktiv|frosch|\bace\b|\bbref\b|loris|gold wind|titiz|tac limon|limon sixa|\bhl\b|\bmrm\b|diffuzer|tapko|kaveh|fincan|bispol|xlor|yuyuucu|bimax|limon teraveti|tealight|sam\b|kolonya/),
  rule("sirniyyat", /shirniyyat|burma|can-?pa|estella|ozzo|dolce|mirzeoglu|pryanik|kisel|jelly|gummi|\bkek\b|cupcake|gofret|mochi|dessert|tofita|tic tac|batoncik|pankeyk|snejka|waflim|donats|big ?ball|bigbal|mints|frully|chocoboy|dorna|fresh pie|stiks|halqalar|\bchips|suski|suxari|fistixx|xircildayan|biskivit|pop kek|nejenka|joyzz|solen|slakon|exponenta|\bmini\b.*pryanik/),
  rule("sud-yumurta", /yogotella|danone|icmeli|bonfesto|rikotta|kabrita|fruttis|krem santi|yoqgurt|yoqurt|obertos|qrenki/),
  rule("icki", /\bsok\b|napitok|\bnekta\b|swell|frutiva|uludag|kizilay|dobry|fruktoviy|\bfrutti\b|coolsy|moonberry|greenme|laimon|bergtea|early spring|socnaya|yippy|morsok|\bfull\b|harika|lemonariy|moxito|siropu|vitamin albali|\bmia\b|pfanner|meyve suyu|rauch|barinoff|abrau|sidr|slavyanka|veseliy|\bmilla icmeli/),
  rule("bakaliya", /pul biber|kara ?biber|qara biber|karabiber|biber tane|\bbiber\b.*(toz|poset|paket)|\bbiber\b.*\baci\b(?!.*\bk[qg]\b)|biberiye|(zencefil|nane|sarimsaq|biber).*\b\d{1,3} ?(gr|g|q|qr)\b|\b\d{1,3} ?(gr|g|q|qr)\b.*(zencefil|nane|sarimsaq|biber)|sarimsaq (toz|gran|uyud)|uyudulmus|toz sarimsaq|kus uzumu|salcasi|tomati|tomat sos|sauce|marinad|kurusu|kurusu|povidl|cemli|\bsalat|razdol|opyata|nisasta|vareniki|lapi|sufida|eriste|indomie|knorr|kotanyi|pripravic|\bilgim|\bnes\b|masoud|masado|bagdat|osmanbeyli|kent boringer|soyigit|la cusina|\binci\b|qidam|yamuna|rokos|abad|\bnm\b|raspak|arifoglu|turk chef|d\.vanya|jalapen|kornison|acika|\bburcu|\boncu|\bberrak|berrak|zeytursan|suntat|kozlenmis|kozde|qovrulmus|siyi[qg]|quru pomidor|sensoy|bolluq|harmony|limon (suyu|sosu)|nar eksisi|nar ekşisi|eksisi|sauce|pyure|loqman|lokman|behmez|dogranmis|soyulmus|dogranmis|\bturs|kurus|kurusu|bagdan|bizim tarla|bostan|gulum|masado|mikado|cantabile|luck siam|virginia|early spring ananas|ananas (dilim|parca|hisse)|\bca (ananas|gavali|xurma)|crispa|kubik|maredo|mazafati|mari|ca hill|xurma (iran|mabro|tunis|sari|sixburun|sisburun)|palmfruit|rojo|medine|qara iran|xurma\b.*(qutu|\d+ ?q)|cer\.|ozbek/),
  rule("meyve-terevez", /\balma\b|armud|banan|portagal|mandarin|\blimon\b|\bnar\b|uzum|xurma|kivi|ananas|qarpiz|yemis|saftali|\berik\b|gilas|albali|ciyelek|moruq|heyva|encir|avokado|pomidor|tomat|xiyar|kartof|sogan|sarimsaq|\bkok\b|kelem|badimcan|biber|goyerti|cefer|suyud|reyhan|\bnane\b|ispanaq|\bkahi\b|turp|cugundur|qabaq|zencefil|gavali|nektarin|qreypfrut|alca|mango|marakuya|\bpamelo\b|\bezgil\b|kin-kan|\bprasa\b|gobelek|sampinyon|terevez|\bmeyve\b|kereviz|qirmizi lobya|\bgoy\b|manqo|pomella/),
  // Yuxarıdakılardan heç biri uyğun gəlməyəndə: tez-tez rast gəlinən qalan sözlər.
  rule("heyvan", /\bdla (sobak|koshek)|\bitler\b|\byem\b/),
  rule("donmus", /naggetsi|\bpizza|magnum|\bvici\b/),
  rule("sud-yumurta", /tvoroq|cheese|curd|squsenka|danet|chudo|cottage/),
  rule("sirniyyat", /shokolad|chips|\bkek\b|caramel|\broll\b|pryanik|maredo|petusok|perec|\blady\b|\bwafer|dragee|jelly|marshmallow|\bgum\b|\bpop\b|bar\b/),
  rule("quru-meyve-qoz", /kismis|kesyu|qovrulmus|toxumu|\bqoz|kokos/),
  rule("cay-qehve", /kisel|\bnapitok.*(cay|kofe)|\bcai\b/),
  rule("icki", /napitok|\bdrink|essentuki|kaynak|spring|rauch|yippy|multivitamin|\bsuyu\b|danone|\bsok\b|\bsu\b/),
  rule("bakaliya", /priprava|pripravic|ilgim|kotanyi|suneli|xmeli|jelatin|sirma|sarikok|uyudulmus|xlopya|gerkules|eriste|\bturs|kemturs|bonduelle|uvelka|kukuruz|bugda|olive|\boil\b|\bsoy\b|\bsos\b|cili|acili|salgam|salati|\bnohut|\bmasoud|masado|tuz|ruhu|ketan|dixlofos|pakmaya|\bcream soup|\bcorba/),
  rule("gigiyena", /\bkrem(i)?\b|\bgel\b|\bdis\b|\bdeo\b|garnier|nemlendirici|kondisioner|molped|libresse|splat|\bbeden\b|agiz|\bcare\b|hessas|arko|\bsabalid|\bcolor\b|\bton\b|aloe|gundelik|\bqadin\b|\bkisi\b|\bmen\b|\bsoft\b|\bbez\b/),
  rule("temizlik", /saxlama|seffaf|\bqab\b|qabi\b|plastik|fircasi|\bboru|bosqab|diffuzer|etirlendirici|bingo|\btach\b|titiz|\bmug\b|porcelain|plitka|energizer|stekan|qapaqli|ulguc|\btablet|\bfresh\b|\bhil\b|qlavprodukt|\bbio\b|\bultra\b|karton|\bgolf\b|selpak|metbex|irex|\buniversal|yuma\b/),
  // İkinci dalğa (qalan Digər-lərin təhlilindən).
  rule("ushaq", /molfix|\bbebi\b/),
  rule("alkoqol", /kazatskaya|captain morgan|\brom\b|\bdraft\b|sarab|\bcaca\b|grillo|grand premium|natakhtari wine/),
  rule("baliq", /tunec|\btuna|losos|selyod|sayra|skubriya|\bmorey|selodka|kilka|tixookeanskaya/),
  rule("et-kolbasa", /tas kebab|kebab|salyami|ostankino|myasnaya|\bbismis\b|marinad|\bhise?\b|his verilmis|hiseverilmish|hisə|ostan\b|kusockami/),
  rule("corek", /galeta|burger buns|\bbuns\b|bulku|\bkete\b|firin/),
  rule("sirniyyat", /kozinak|raffaello|rafaello|confetteria|konfirom|krasniy oktyabr|\biris\b|krepis|natenka|konditer|konfella|konfil|rot front|lapki|bernini|pralin|gummi|madlen|gullon|dorado|suski|\bsuski|vitadiet|nabat|\bchup\b|babochka|\bkonfet/),
  rule("quru-meyve-qoz", /albuxara|cekirdek|tumlu|puste|kabak|\bnabat\b/),
  rule("cay-qehve", /kapucino|mocaccino|capuccino|cappucino|\bmax capuccino|jardin/),
  rule("sud-yumurta", /slivki|slivicniy|pend lask|\bbutter\b|moloc|molocniy|moloko|parmalat|\bicim\b|savus|petmol|\bpend\b|qoce?t/),
  rule("icki", /lemonade|natakhtari|\bnekta\b|nectar|kizilay|naringi|dobry|\btetrapak|\bbuz kublari|kristal buz|black bizon|\bkon lemon/),
  rule("bakaliya", /makarna|vermesil|sehriye|doshirak|\bsup\b|posolskaya|balsamica|\bleco\b|yarpagi|noqul|zirinc|keklikotu|defne|harci|\bcusina|dagil|abad dag|\bballi|\bballi|cobanyastigi|garofalo|elicoidali|borges|sekret vkusa|bravo|\bnes\b|albuxara|cim cim|funcoza|kasademont|fuet|carbonat|karbonat|soyigit|rollton|vitki|qerkules|lopalar|aidin|snowpy|sladpro|squsen/),
  rule("gigiyena", /liquid soap|\bsoap\b|antiperspirant|venus|durex|prezervativ|nail|polish|vazelin|shampun|shampoo|\bbalm\b|balzam|elseve|wipes|ossion|princessa|\balix\b|sintetic|juicy lab|kosmetik/),
  rule("temizlik", /vernel|cistin|wellnax|\bbref\b|grass|asperox|cleaning|yapisqan|plastilin|\bparty\b|samlar|\bviko\b|lint|sican|hanky|\bh\.l\b|leyen|cloth|\blopa|pinqvin|paket\b|sun box|\bpatron 4d|\bsamtaz|banka\b/),
  // ---- "Digər"də qalan malların ikinci keçidi: yalnız heç nəyə uyğun gəlməyən adlara təsir edir (ən sonda). ----
  rule("alkoqol", /\bjin\b|jack daniels|jameson|johnnie walker|chivas|glenmorangie|bushmills|monkey shoulder|(black|qirmizi) label|viksi|viski|martini|stumbras|celsius.*0 7|tsar 0 7|heritage q\/t|chabiant|ita stories|geo khareba|los boldos|maison castel|k\/sirin|estrella bock|yelenendorf|ag?su white water|hendrick|barrister/),
  rule("baliq", /syomqa|sahmayi|siyeneyi|seledocka|alabal|uskumru|cupra|russkoe more|russkoye more/),
  rule("icki", /dr\.? ?pepper|seven up|arcalyk|ice break|frutmativ|okf smuzi|dimes smoothie|nish cofe|starbucks|sochnaya dolina|rusiya sodasi|\bterxun|kazbekhi feyxoa|feyxoa kampotu|\bbizon\b|predator gold|plus ower|lemonade/),
  rule("cay-qehve", /earl grey|champion pekoe|champion 100gr|alemshah|greenfield|\bberqa\b|\bberga\b|beta earl|good day|kurukahveci|carte noire|isti sokolad tozu|tess stile|isti soko/),
  rule("donmus", /carte dor|ice cream|viennetta|\bld premium|nevskiy|krut brat|lezita|morozko|mille feuille|milfoy|talosto testo|chicken rings|rio santo/),
  rule("ushaq", /fruto mors|nestle sutsuz|friso gold|svalya cereal|6m\+|\d\+ ay/),
  rule("sud-yumurta", /azersud|activia|eker sutlac|high protein vanil|president (whipped|kesme)|komo qollandiya|danablu|kaskaval|kasar|peynir|suzme|shirvan teze butulka|malocnik shor|ghee|\bspred\b|sosero egemix/),
  rule("et-kolbasa", /\bcerk\b|\bcerkiz\b|ovcu|ovcular|\bovqat\b|dimov|cennet|kolb|krakov|doktor|servalat|sinyuqa|\brosko\b|sevimli dad|pastrma|jambon|hindus?ka|sochi s spik|c\/m can delikates|indilayt|papa mojet|iveriya|\bqost\b|vecina|zevvar|quzu karkas|qarin|bagirsaq|mr\. snack (beef|chick)|c\/m rosko/),
  rule("meyve-terevez", /aysberq|\blaym\b|kinkan|feyxoa kq|brokoli|holland balqabagi|qreyfurt|ananas yumru|fesil moruq|cher?ry pomidor|cerri pomidor|pomidor ceri/),
  rule("quru-meyve-qoz", /\bmevic\b|kuncut kq|\bkesu\b|\bencir\b|fizalis|ca alca|qara qavali|ordubad bazari|yer fisdigi|fisdiq kuncutlu|kikiriki|chico (almond|pist)|gunebaxan tumlari|balqabaq tumlari|tadim klasik uzumlu/),
  rule("corek", /choreyi|tendirim|yuxa|milli dad|bazlama|sushki|borodinskiy|\bkete\b/),
  rule("sirniyyat", /marsianka|bam ?buk|can pa\b|\bcan (dilim )?marmal|osennij|osenniy|\boqni\b|burjanina|ulduz (start|coco)|korolyok|karalyok|sladunitsa|korovka|karovka|konti\b|\bkdv\b|joy shok|esssen|^fs |volsj|bismak|pecenya|pecen\b|cookies|maqdelena|biscuit|qaleta|baker house|kuchen|\bsufle\b|kunefe|bon pari|elit (gourmet|medallion)|skittles|trolli|fruitella|fruit-tella|fruit zveri|toffifee|kit kat|twix|twlx|ozibox|kidsbox|yurdum|schastie|crispess|lastocka|frisia|hoops|akulchev|ceremushki|sante go on|dr\.? ?oetker profiterol|tuck|beyaz (korjik|trubka)|fitkit|orego|anata|schar|fanat ala|fanat qara|classic vanil sweet|koz kunefe|mamam bakery|bukme|lokmalik|belore|benimo|kurassan|lukas/),
  rule("bakaliya", /perlov|qorox|lepesi|\bmanni\b|\bmanna\b|irmik|\barpa\b|basmati|taxillar|qarabashaq|pasteroni|\bmutlu\b|de cecco|dalla costa|makfa|vitaminli|vitamin qelem|\bvit\.|vit sehriyar|ankara 800gr|risone|kapers|tabasco|moy tomat|globus|d\. vanya|ev lecosu|pesto|olitalia|riccolivo|vinegar|uksusnaya|magiya vostoka|karpachcho|noodle|gobelek|kend soru|kend soru|mistral detox|aqro alyans|tushenka|tusenka|tushenaya|tusonaya|qavyadina|rublev|vyazinka|gov\.tush|boqatir|kenton|unlama|nestle (khrutka|waves)|dr\.? ?oetker pancake|sladis|sukrostiviya|fibrella|stevia|steviya|sneqiri|ankara vit|fresca antipasto|pudov solod|yarpaq dolmasi|edv\.?cire|gobelek|gobeley|otrubi|pektin|provansal|mixek kq|propolis|cicek tozu|qizil petek|may bari|safbal|nori|kimci|yopokki|jjajang|bitki spred|rashka|wuber|raclette|sosero|akulchev|sibiryak|doymak|passim|shaan|tsar (arpa|manna)|selva|starooskolskiy|sinangil|tayqa|saville|mixek/),
  rule("gigiyena", /fructis|gliss|\bveet\b|eveline|eyebrow|lakme|age expert|co tp cspr|aquafresh|sensodyne|marvis|paradontax|deonica|deodorant|old spice|fawaris|elegante etir|premium perfume|fax teras|clea disk|voi qulaq|liberesse|dirnaq|derby 3|dorco|getwell|gelwell|antipersperant|prelest|taft vosk|morfose|nevacolor|life cream|parfe maye boya|max twister/),
  rule("temizlik", /alafrah|azur (desem|dosem)|dosem(e)? (bezi|silen)|bagi|bello agirtici|ernet lavabo|gipponanny|hitro|icon temizlik|net kirec|porcoz|pronto|proff|utyonok|omo pods|oris dosem|mebelux|garbage bag|jan qap|jan sponge|sponge|scrubber|scouring|york eco|vileda|raid |maximos|hacker milcek|picnic korpe|abc lively|\bmop\b|symphony hava|leke (cixarici|aparan)|renovator|nabuk|walkin|smart maye|usastiy nyan|camsil/),
  // Yeni gələn (əsasən Neptun, rus yazılışlı) mallardan "Digər"də qalanlar.
  rule("cay-qehve", /\btess\b|\bcurtis\b|^xezer (opp|super).*qut|^final new super|kapuccino/),
  rule("sirniyyat", /chocolate|xalva|vafel|\bvaf\.|waffel|babaevskiy|bigbabol|manpas|\btruf+el|truffl|truffino|marmalat|yubilen|pechenye|pryannik|sladonej|schogetten|\bmamba\b|coco pie|choco|alenka|croissant|hitschler|^sula |diet\.sula|iqrusa|kids box|protein keyk|cat tangues/),
  rule("sud-yumurta", /actimel|\bkatik\b|qustiyar|russkiy qostinets/),
  rule("baliq", /sardalya|somonu|s\/h .*/),
  rule("et-kolbasa", /jarennaya|n\.var|pas?tet|^pate |colpasi/),
  rule("icki", /nabe[gq]h?lavi|multifrukt|^vips |^vitamin saftali/),
  rule("alkoqol", /bockari/),
  rule("bakaliya", /\bsaxar\b|\bdjem\b|adazu tomat/),
  rule("quru-meyve-qoz", /cekirdek|tums\b/),
  rule("ushaq", /\bpredo\b|\bdory\b/),
  rule("gigiyena", /viteks|\bbelita\b|syoss|sampuan|schauma|malizia|figaro|teras kop|dus?h geli|mennen|listerine|parodontax|sensod|aguafresh|golgate|wilkinson|xtreme3|\bderby\b|stanok|mach3|extra2|discreet|odek[oa]lon|elegante|dr\.sante|\btaft\b|petit marseillais|restorex|h&s|menthol refresh|clean clear|^clear |\blos[iy]?on\b|makyaj|make-?up|cotton|kulak pamuk|\bdaraq\b|oxidant|keratin|skrab|uz (ucun|temizl)|intim|\bmilo\b|deodrant|^emotion |passionate/),
  rule("temizlik", /aspi?rin|suse ?silen|cam ?sil|kirec|qubka|qupka|havlu|napkin|makyaj sil|\bmandal|parladici|parlatici|\bfinish\b|\bclin\b|por coz|uten?ok|usasti|tualet|\bareon\b|antistatic|binqo|temizlik|cam bezi|mikro tem|krochmal|otbelivatel|^bello |wc meister|selena|kurulama|paspas|sanoks|multi purpose|^em pak|net roza|erpe qarsi|kepeye qarsi|limonnoye/),
];

// Bir ad üçün kateqoriya; heç bir qayda uyğun gəlməsə null.
// Təzə meyvə-tərəvəz kq ilə, ədədlə və ya "yerli/idxal/super" kimi sözlərlə satılır.
// Bu işarələr yoxdursa ad (Çiyələkli kek, Alma şirəsi, Limon ətirli) başqa mal ola bilər.
const FRESH_SIGNAL = /\bfesil\b|cher?ry pomidor|cerri pomidor|pomidor ceri|ananas yumru|\d ?(kq|kg)\b|\b(kq|kg|kg\.)\b|eded|\byerli\b|idxal|\bsuper\b|\bn\d?\b|\bks\b|endirimli|\bpaket\b|turkiye|misir|\bafrika|\bmody\b|palmet|\bsetka\b|\bset\b|^[a-z ,.()-]{1,24}$|^mvt\.|^ciyelek \d+ ?qr$/;

export function categoryOfName(name: string): CategorySlug | null {
  const text = fold(name);
  const hit = RULES.find(([slug, pattern]) => pattern.test(text) && (slug !== "meyve-terevez" || FRESH_SIGNAL.test(text)));
  return hit?.[0] ?? null;
}

// Məhsulun adı və marketlərdəki adları: ən çox səs toplayan kateqoriya (bərabərlikdə ilk ad).
export function categorize(names: string[]): CategorySlug {
  const votes = new Map<CategorySlug, number>();
  let first: CategorySlug | null = null;
  for (const name of names) {
    const slug = categoryOfName(name);
    if (!slug) continue;
    first ??= slug;
    votes.set(slug, (votes.get(slug) ?? 0) + 1);
  }
  let best: CategorySlug | null = first;
  let bestVotes = 0;
  for (const [slug, count] of votes) {
    if (count > bestVotes) {
      best = slug;
      bestVotes = count;
    }
  }
  return best ?? "diger";
}
