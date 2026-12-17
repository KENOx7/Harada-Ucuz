import { describe, expect, it } from "vitest";
import { parseNeptunPage } from "../src/ingestion/neptun.adapter.js";
import { adapters } from "../src/ingestion/registry.js";
import { normalizedOfferSchema } from "../src/schemas/ingestion.schema.js";

// UYDURMA məhsul; saytın kart quruluşu təqlid edilir.
const card = (priceHtml: string) => `
  <div class="product-layout">
    <div class="product-image-container"><a href="#"><img data-src="https://neptun.az/image/cache/a.jpg"></a></div>
    <h4><a href="https://neptun.az/sud-mehsullari/sud/numune-1">NUMUNE 500ML SUD 3.2%</a></h4>
    <div class="price">${priceHtml}</div>
    <button onclick="cart.add('67', $(this));"></button>
  </div>`;

describe("parseNeptunPage", () => {
  it("adı, ölçünü, qiyməti, linki və şəkli oxuyur", () => {
    const [offer] = parseNeptunPage(card('<span class="price-new">2.85₼</span>'));

    expect(offer).toEqual({
      sourceKey: "67",
      rawName: "NUMUNE 500ML SUD 3.2%",
      rawSize: "500ML",
      sourceUrl: "https://neptun.az/sud-mehsullari/sud/numune-1",
      imageUrl: "https://neptun.az/image/cache/a.jpg",
      currentPrice: "2.85",
      oldPrice: undefined,
      availability: "UNKNOWN",
    });
    expect(normalizedOfferSchema.safeParse(offer).success).toBe(true);
  });

  it("endirimdə köhnə qiyməti ayrıca götürür", () => {
    const [offer] = parseNeptunPage(card('<span class="price-new">2.39₼</span> <span class="price-old">2.89₼</span>'));
    expect(offer).toMatchObject({ currentPrice: "2.39", oldPrice: "2.89" });
  });

  it("endirim etiketi olmayan adi qiyməti oxuyur", () => {
    expect(parseNeptunPage(card("1.10₼"))[0].currentPrice).toBe("1.10");
  });

  it("defolt olaraq bağlıdır", () => {
    expect(adapters.has("neptun")).toBe(false);
  });
});
