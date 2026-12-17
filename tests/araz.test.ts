import { describe, expect, it } from "vitest";
import { parseArazPage } from "../src/ingestion/araz.adapter.js";
import { adapters } from "../src/ingestion/registry.js";
import { normalizedOfferSchema } from "../src/schemas/ingestion.schema.js";

// UYDURMA məhsullar; saytın məlumat formatı təqlid edilir.
const product = (extra: object) => ({
  title: "Nümunə Çipsi 140qr",
  slug: "numune-cipsi-140qr-1",
  barcode: "1000000001",
  sales_price: "2.90",
  discount_price: "2.90",
  is_discount: false,
  images: ["a]b", 'c"d'], // mötərizə və dırnaq oxumanı pozmamalıdır
  ...extra,
});

function page(products: object[]) {
  const data = `5:["$","$L22",null,{"page_type":"categories","data":{"products":${JSON.stringify(products)},"count":1}}]`;
  // Real səhifədə olduğu kimi iki hissəyə bölünür.
  const parts = [data.slice(0, 40), data.slice(40)];
  return parts.map((p) => `<script>self.__next_f.push([1,${JSON.stringify(p)}])</script>`).join("");
}

describe("parseArazPage", () => {
  it("endirimsiz məhsul: köhnə qiymət yoxdur", () => {
    expect(parseArazPage(page([product({})]))[0]).toEqual({
      sourceKey: "1000000001",
      rawName: "Nümunə Çipsi 140qr",
      rawSize: "140qr",
      sourceUrl: "https://www.arazmarket.az/az/products/numune-cipsi-140qr-1",
      currentPrice: "2.90",
      oldPrice: undefined,
      availability: "UNKNOWN",
    });
  });

  it("endirimli məhsul: discount_price cari, sales_price köhnə qiymətdir", () => {
    const [offer] = parseArazPage(page([product({ is_discount: true, discount_price: "2.49" })]));
    expect(offer).toMatchObject({ currentPrice: "2.49", oldPrice: "2.90" });
    expect(normalizedOfferSchema.safeParse(offer).success).toBe(true);
  });

  it("kq ilə satılan mal", () => {
    expect(parseArazPage(page([product({ title: "Nümunə Alma kq" })]))[0]).toMatchObject({ rawSize: "1 kq" });
  });

  it("natamam məhsul rədd ediləcək boş obyekt olur", () => {
    expect(parseArazPage(page([{ title: "yarımçıq" }]))).toEqual([{}]);
  });

  it("məhsul siyahısı yoxdursa xəta verir", () => {
    expect(() => parseArazPage("<html>texniki işlər</html>")).toThrow("tapılmadı");
  });

  it("defolt olaraq bağlıdır", () => {
    expect(adapters.has("araz")).toBe(false);
  });
});
