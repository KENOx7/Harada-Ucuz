// Swagger-dəki nümunələr. Hamısı uydurmadır, real market qiyməti deyil.
// Request nümunələrinin Zod schema-larından keçdiyi testdə yoxlanılır.
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const time = "2026-12-11T10:15:00.000Z";

const store = { id: id(1), slug: "numune-market", name: "Nümunə Market", baseUrl: "https://example.com", isActive: true };

const product = {
  id: id(2),
  name: "Süd",
  brand: "Nümunə",
  variant: "3.2%",
  packSize: 1000,
  packUnit: "ML",
  gtin: null,
  isActive: true,
  createdAt: time,
};

const offer = {
  id: id(3),
  storeId: store.id,
  productId: product.id,
  sourceKey: "sud-1l",
  rawName: "Süd 3.2%",
  rawBrand: "Nümunə",
  rawGtin: null,
  rawSize: "1 L",
  sourceUrl: "https://example.com/sud",
  channel: "MANUAL",
  lastSeenAt: time,
};

const price = {
  store: { id: store.id, slug: store.slug, name: store.name },
  price: "2.50",
  oldPrice: "2.90",
  stockConfirmed: false,
  stockNote: "stok təsdiqlənməyib",
  observedAt: time,
  sourceUrl: offer.sourceUrl,
};

const basket = { id: id(4), userId: id(5), name: "Həftəlik bazarlıq", createdAt: time };
const page = { page: 1, limit: 20, total: 1 };

export const requests = {
  register: { email: "istifadeci@example.com", password: "numune-parol-123" },
  login: { email: "istifadeci@example.com", password: "numune-parol-123" },
  basket: { name: basket.name },
  item: { quantity: 2 },
  createStore: { slug: store.slug, name: store.name, baseUrl: store.baseUrl },
  updateStore: { isActive: false },
  import: { maxItems: 50 },
  createProduct: { name: "Süd", brand: "Nümunə", variant: "3.2%", packSize: 1000, packUnit: "ML" },
  updateProduct: { isActive: false },
  createOffer: {
    storeId: store.id,
    sourceKey: offer.sourceKey,
    rawName: offer.rawName,
    rawBrand: offer.rawBrand,
    rawSize: offer.rawSize,
    sourceUrl: offer.sourceUrl,
    channel: "MANUAL",
  },
  match: { productId: product.id },
  observation: { currentPrice: "2.50", oldPrice: "2.90", availability: "UNKNOWN" },
  verdict: { verdict: "WRONG", note: "dad fərqlidir" },
  groupDecision: { reviewIds: [id(7)], productIds: [id(1), id(2)] },
};

const side = { name: offer.rawName, size: offer.rawSize, store: store.name, price: "2.50", imageUrl: null, sourceUrl: offer.sourceUrl };

export const responses = {
  matches: { data: [{ id: id(7), kind: "SUGGESTED", score: 80, verdict: null, note: null, offer: side, otherOffer: side }], ...page },
  matchGroups: { data: [{ reviewIds: [id(7)], minScore: 80, maxScore: 80, products: [{ productId: id(1), offers: [side] }, { productId: id(2), offers: [side] }] }], ...page },
  groupDecision: { merged: 1 },
  matchRun: { linked: 3, created: 10, suggested: 1, skippedNoSize: 0, merged: 2, dismissed: 4 },
  verdict: { id: id(7), verdict: "WRONG" },
  health: { status: "ok" },
  user: { id: id(5), email: requests.register.email, role: "USER", createdAt: time },
  token: { token: "eyJhbGciOiJIUzI1NiJ9.<payload>.<imza>" },
  stores: [store],
  categories: { data: [{ slug: "sud-yumurta", name: "Süd məhsulları və yumurta", count: 1250 }] },
  store,
  products: { data: [{ ...product, imageUrl: null, prices: [price], lastKnown: [] }], ...page },
  product,
  productWithPrices: {
    ...product,
    dataMode: "live",
    offers: [price],
    minimum: { price: "2.50", stores: [store.slug] },
    lastKnown: [],
  },
  history: {
    dataMode: "live",
    data: [
      {
        store: store.slug,
        channel: "MANUAL",
        price: "2.50",
        oldPrice: "2.90",
        discountCondition: null,
        availability: "UNKNOWN",
        provenance: "MANUAL",
        observedAt: time,
      },
    ],
  },
  deals: { dataMode: "live", data: [{ product: { id: product.id, name: product.name, brand: product.brand }, ...price }], ...page },
  baskets: [basket],
  basket,
  basketWithItems: {
    ...basket,
    items: [{ productId: product.id, quantity: 2, product: { name: product.name, brand: product.brand, isActive: true } }],
  },
  item: { basketId: basket.id, productId: product.id, quantity: 2 },
  compare: {
    dataMode: "live",
    fullStore: [{ store: store.slug, complete: true, total: "5.00", stockConfirmed: false, missingItems: [] }],
    cheapestFullStores: [store.slug],
    split: {
      total: "5.00",
      items: [
        {
          productId: product.id,
          name: product.name,
          quantity: 2,
          unitPrice: "2.50",
          lineTotal: "5.00",
          stores: [{ store: store.slug, stockConfirmed: false }],
        },
      ],
      missingItems: [],
    },
    excludes: ["delivery", "travel", "conditional-prices"],
    note: "stockConfirmed=false olan qiymətlərdə stok təsdiqlənməyib",
  },
  importReport: {
    store: store.slug,
    status: "ok",
    received: 2,
    saved: 2,
    duplicates: 0,
    rejected: 0,
    truncated: false,
    errors: [],
  },
  offers: { data: [{ ...offer, store: { slug: store.slug, name: store.name } }], ...page },
  offer,
  observation: {
    id: id(6),
    offerId: offer.id,
    currentPrice: "2.50",
    oldPrice: "2.90",
    discountCondition: null,
    availability: "UNKNOWN",
    observedAt: time,
    sampleHour: "2026-12-11T10:00:00.000Z",
    validFrom: null,
    validTo: null,
    provenance: "MANUAL",
  },
};
