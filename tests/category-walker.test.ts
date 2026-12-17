import { describe, expect, it } from "vitest";
import { walkCategories } from "../src/ingestion/category-walker.js";

const walker = () =>
  walkCategories(["a"], (c, p) => `https://example.com/${c}?page=${p}`, (html) => ({ offers: [html], hasNext: false }), 0);

describe("walkCategories: bağlantı kəsiləndə", () => {
  it("təkrar cəhd edir və davam edir", async () => {
    let calls = 0;
    const get = async () => {
      if (++calls < 3) throw new TypeError("terminated");
      return new Response("ok");
    };

    expect(await walker()(1, get)).toEqual({ offers: ["ok"], hasMore: false });
    expect(calls).toBe(3);
  });

  it("3 cəhddən sonra xəta verir", async () => {
    let calls = 0;
    const get = async () => {
      calls++;
      throw new TypeError("terminated");
    };

    await expect(walker()(1, get)).rejects.toThrow("3 dəfə");
    expect(calls).toBe(3);
  });
});
