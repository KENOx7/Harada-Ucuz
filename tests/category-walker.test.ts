import { describe, expect, it } from "vitest";
import { walkCategories } from "../src/ingestion/category-walker.js";

const walker = () =>
  walkCategories(["a"], (c, p) => `https://example.com/${c}?page=${p}`, (html) => ({ offers: [html], hasNext: false }), { retryWaitMs: 0 });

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

  it("bir kateqoriya açılmasa, onu ötürüb növbətiyə keçir", async () => {
    const fetchPage = walkCategories(["a", "b", "c"], (c) => c, (html) => ({ offers: [html], hasNext: false }), { retryWaitMs: 0 });
    const get = async (url: string) => {
      if (url === "b") throw new TypeError("terminated");
      return new Response(url);
    };

    expect(await fetchPage(1, get)).toEqual({ offers: ["a"], hasMore: true });
    expect(await fetchPage(2, get)).toMatchObject({ offers: [], hasMore: true, error: expect.stringContaining("b, səhifə 1") });
    expect(await fetchPage(3, get)).toEqual({ offers: ["c"], hasMore: false });
  });

  it("parallel: 2-ci səhifədən sonra bir neçə səhifə birlikdə çəkilir", async () => {
    const asked: string[] = [];
    const fetchPage = walkCategories(
      ["a", "b"],
      (c, p) => `${c}${p}`,
      (html) => ({ offers: html ? [html] : [], hasNext: html !== "" && html !== "a6" }),
      { retryWaitMs: 0, parallel: 4 },
    );
    const get = async (url: string) => {
      asked.push(url);
      return new Response(["a7", "a8", "a9", "b2", "b3", "b4", "b5"].includes(url) ? "" : url);
    };

    expect(await fetchPage(1, get)).toEqual({ offers: ["a1"], hasMore: true });
    expect(await fetchPage(2, get)).toEqual({ offers: ["a2", "a3", "a4", "a5"], hasMore: true });
    expect(await fetchPage(3, get)).toEqual({ offers: ["a6"], hasMore: true });
    expect(await fetchPage(4, get)).toEqual({ offers: ["b1"], hasMore: true });
    expect(await fetchPage(5, get)).toEqual({ offers: [], hasMore: false });
    expect(asked.slice(0, 5)).toEqual(["a1", "a2", "a3", "a4", "a5"]);
  });

  it("ardıcıl 3 kateqoriya açılmasa dayanır", async () => {
    const fetchPage = walkCategories(["a", "b", "c", "d", "e"], (c) => c, (html) => ({ offers: [html], hasNext: false }), { retryWaitMs: 0 });
    const get = async (url: string) => {
      if (url !== "a") throw new TypeError("terminated");
      return new Response(url);
    };

    await fetchPage(1, get);
    await fetchPage(2, get);
    await fetchPage(3, get);
    await expect(fetchPage(4, get)).rejects.toThrow("3 dəfə");
  });
});
