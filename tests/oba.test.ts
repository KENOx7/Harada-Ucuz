import { describe, expect, it } from "vitest";
import { parseObaPage } from "../src/ingestion/oba.adapter.js";
import { adapters } from "../src/ingestion/registry.js";
import { normalizedOfferSchema } from "../src/schemas/ingestion.schema.js";

// UYDURMA məhsullar; saytın kart quruluşu təqlid edilir.
const card = (name: string, price = "5,80", image = "https://obafiles.blob.core.windows.net/oba-plus/a.png") => `
  <a href="javascipt:void(0);">
    <figure><img src="${image}" alt=""></figure>
    <h3> ${name} </h3>
    <div class="price-color"><p><span>${price}</span> <span></span> <span>₼</span></p></div>
  </a>`;

const parse = (name: string, price?: string, image?: string) => parseObaPage(card(name, price, image))[0];

describe("parseObaPage", () => {
  it("adı, ölçünü, qiyməti və şəkli oxuyur", () => {
    const offer = parse("Nümunə Pendir 50% , 500 gr");

    expect(offer).toEqual({
      sourceKey: "nümunə pendir 50%, 500 gr",
      rawName: "Nümunə Pendir 50%, 500 gr",
      rawSize: "500 gr",
      sourceUrl: "https://oba.az/products/",
      imageUrl: "https://obafiles.blob.core.windows.net/oba-plus/a.png",
      currentPrice: "5,80",
      availability: "UNKNOWN",
    });
    expect(normalizedOfferSchema.safeParse(offer).success).toBe(true);
  });

  it.each([
    ["Nümunə Alma, kq", "1 kq"],
    ["Nümunə Düyü, 1.82-2 kq", undefined],
    ["Nümunə Fincan, 1 ədəd", "1 ədəd"],
  ])("%s → ölçü %s", (name, size) => {
    expect(parse(name).rawSize).toBe(size);
  });

  it("loqo şəkli məhsul şəkli sayılmır", () => {
    expect(parse("Nümunə, 90 gr", "1,00", "https://obafiles.blob.core.windows.net/oba-plus/Logoba_1.png").imageUrl).toBeUndefined();
  });

  it("defolt olaraq bağlıdır", () => {
    expect(adapters.has("oba")).toBe(false);
  });
});
