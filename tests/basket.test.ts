import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { signToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { cleanDb } from "./helpers.js";
import { addPrice, makeOffer, makeProduct, makeStore } from "./price-helpers.js";

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

async function makeUser(email: string) {
  const user = await prisma.user.create({ data: { email, passwordHash: "x" } });
  const auth = `Bearer ${signToken({ sub: user.id, role: "USER" })}`;
  return {
    get: (url: string) => request(app).get(url).set("Authorization", auth),
    post: (url: string, body: object) => request(app).post(url).set("Authorization", auth).send(body),
    put: (url: string, body: object) => request(app).put(url).set("Authorization", auth).send(body),
    patch: (url: string, body: object) => request(app).patch(url).set("Authorization", auth).send(body),
    del: (url: string) => request(app).delete(url).set("Authorization", auth),
  };
}

async function basketWithOwner() {
  const owner = await makeUser("owner@example.com");
  const basket = await owner.post("/me/baskets", { name: "Həftəlik" });
  return { owner, url: `/me/baskets/${basket.body.id}` };
}

describe("səbət CRUD", () => {
  it("token olmadan → 401", async () => {
    expect((await request(app).get("/me/baskets")).status).toBe(401);
  });

  it("silinmiş istifadəçinin tokeni ilə səbət yaratmaq → 401, 500 yox", async () => {
    const user = await makeUser("gone@example.com");
    await prisma.user.deleteMany();
    expect((await user.post("/me/baskets", { name: "x" })).status).toBe(401);
  });

  it("sahibi yaradır, adını dəyişir, silir", async () => {
    const { owner, url } = await basketWithOwner();
    expect((await owner.get("/me/baskets")).body).toHaveLength(1);
    expect((await owner.patch(url, { name: "Yeni ad" })).body.name).toBe("Yeni ad");
    expect((await owner.del(url)).status).toBe(204);
    expect((await owner.get(url)).status).toBe(404);
  });

  it("başqasının səbəti: oxumaq, dəyişmək, silmək, item və compare → 404", async () => {
    const { owner, url } = await basketWithOwner();
    const product = await makeProduct();
    await owner.put(`${url}/items/${product.id}`, { quantity: 2 });
    const other = await makeUser("other@example.com");

    const attempts = [
      await other.get(url),
      await other.patch(url, { name: "oğurlandı" }),
      await other.del(url),
      await other.put(`${url}/items/${product.id}`, { quantity: 50 }),
      await other.del(`${url}/items/${product.id}`),
      await other.get(`${url}/compare`),
    ];
    expect(attempts.map((r) => r.status)).toEqual([404, 404, 404, 404, 404, 404]);
    expect((await other.get("/me/baskets")).body).toEqual([]);

    const untouched = await owner.get(url);
    expect(untouched.body.name).toBe("Həftəlik");
    expect(untouched.body.items[0].quantity).toBe(2);
  });

  it("PUT idempotentdir: eyni məhsul bir item qalır, miqdar yenilənir", async () => {
    const { owner, url } = await basketWithOwner();
    const item = `${url}/items/${(await makeProduct()).id}`;
    await owner.put(item, { quantity: 2 });
    await owner.put(item, { quantity: 5 });
    const res = await owner.get(url);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(5);
    expect((await owner.del(item)).status).toBe(204);
    expect((await owner.del(item)).status).toBe(404);
  });

  it("paralel PUT-lar xəta vermir və bir item saxlayır", async () => {
    const { owner, url } = await basketWithOwner();
    const item = `${url}/items/${(await makeProduct()).id}`;

    const results = await Promise.all([1, 2, 3, 4, 5].map((quantity) => owner.put(item, { quantity })));

    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(await prisma.basketItem.count()).toBe(1);
  });

  it.each([0, 101, 1.5, -1, "2", null])("quantity %s → 400", async (quantity) => {
    const { owner, url } = await basketWithOwner();
    const product = await makeProduct();
    expect((await owner.put(`${url}/items/${product.id}`, { quantity })).status).toBe(400);
  });

  it("deaktiv məhsul səbətə əlavə olunmur", async () => {
    const { owner, url } = await basketWithOwner();
    const product = await makeProduct();
    await prisma.product.update({ where: { id: product.id }, data: { isActive: false } });
    expect((await owner.put(`${url}/items/${product.id}`, { quantity: 1 })).status).toBe(404);
  });
});

describe("səbət müqayisəsi", () => {
  // A: süd 2.00, çörək 1.00 | B: süd 1.50, çörək 1.20 | C: yalnız süd 1.50
  async function setup() {
    const { owner, url } = await basketWithOwner();
    const [milk, bread] = [await makeProduct(), await makeProduct()];
    const [a, b, c] = [await makeStore("a"), await makeStore("b"), await makeStore("c")];
    for (const [store, product, price] of [
      [a, milk, "2.00"],
      [a, bread, "1.00"],
      [b, milk, "1.50"],
      [b, bread, "1.20"],
      [c, milk, "1.50"],
    ] as const) {
      await addPrice((await makeOffer(store.id, product.id)).id, price);
    }
    await owner.put(`${url}/items/${milk.id}`, { quantity: 3 });
    await owner.put(`${url}/items/${bread.id}`, { quantity: 1 });
    return { owner, url, milk, bread };
  }

  it("full-store: tam marketlərin cəmi, çatışmayanda null + missingItems", async () => {
    const { owner, url, bread } = await setup();
    const res = await owner.get(`${url}/compare`);
    expect(res.status).toBe(200);
    expect(res.body.fullStore).toMatchObject([
      { store: "a", complete: true, total: "7.00" },
      { store: "b", complete: true, total: "5.70" },
      { store: "c", complete: false, total: null, missingItems: [bread.id] },
    ]);
    expect(res.body.cheapestFullStores).toEqual(["b"]);
    expect(res.body.excludes).toContain("delivery");
  });

  it("split: hər məhsul ən ucuz marketdən, bərabərlikdə hamısı", async () => {
    const { owner, url, milk } = await setup();
    const { split } = (await owner.get(`${url}/compare`)).body;
    expect(split.total).toBe("5.50"); // 3 × 1.50 + 1.00
    const milkLine = split.items.find((i: { productId: string }) => i.productId === milk.id);
    expect(milkLine.stores.map((s: { store: string }) => s.store)).toEqual(["b", "c"]);
  });

  it("iki marketin cəmi bərabərdirsə, hər ikisi ən ucuz sayılır (Decimal dəqiqliyi)", async () => {
    const { owner, url } = await basketWithOwner();
    const [x, y] = [await makeProduct(), await makeProduct()];
    const [a, b] = [await makeStore("a"), await makeStore("b")];
    // Float ilə 0.10 + 0.20 !== 0.30 + 0.00; Decimal ilə hər iki cəm 0.30-dur.
    for (const [store, product, price] of [
      [a, x, "0.10"],
      [a, y, "0.20"],
      [b, x, "0.15"],
      [b, y, "0.15"],
    ] as const) {
      await addPrice((await makeOffer(store.id, product.id)).id, price);
    }
    await owner.put(`${url}/items/${x.id}`, { quantity: 1 });
    await owner.put(`${url}/items/${y.id}`, { quantity: 1 });

    const res = await owner.get(`${url}/compare`);
    expect(res.body.fullStore.map((s: { total: string }) => s.total)).toEqual(["0.30", "0.30"]);
    expect(res.body.cheapestFullStores).toEqual(["a", "b"]);
  });

  it("bir məhsulun qiyməti heç yerdə yoxdursa split total null", async () => {
    const { owner, url } = await setup();
    const rare = await makeProduct();
    await owner.put(`${url}/items/${rare.id}`, { quantity: 1 });
    const res = await owner.get(`${url}/compare`);
    expect(res.body.split).toMatchObject({ total: null, missingItems: [rare.id] });
    expect(res.body.cheapestFullStores).toEqual([]);
  });

  it("çəkili mal: quantity kq sayıdır", async () => {
    const { owner, url } = await basketWithOwner();
    const apple = await prisma.product.create({
      data: { name: "Alma", brand: "Yerli", packSize: 1000, packUnit: "G" },
    });
    const store = await makeStore("a");
    await addPrice((await makeOffer(store.id, apple.id)).id, "2.40"); // 1 kq-ın qiyməti
    await owner.put(`${url}/items/${apple.id}`, { quantity: 3 });

    expect((await owner.get(`${url}/compare`)).body.split.total).toBe("7.20");
  });

  it("sonradan deaktiv edilən məhsul çatışmayan sayılır", async () => {
    const { owner, url, bread } = await setup();
    await prisma.product.update({ where: { id: bread.id }, data: { isActive: false } });

    const res = await owner.get(`${url}/compare`);
    expect(res.body.split).toMatchObject({ total: null, missingItems: [bread.id] });
  });

  it("boş səbət → 400", async () => {
    const { owner, url } = await basketWithOwner();
    const res = await owner.get(`${url}/compare`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("EMPTY_BASKET");
  });
});
