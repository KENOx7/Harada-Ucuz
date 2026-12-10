import { describe, expect, it, vi } from "vitest";
import { fetchFromSource } from "../src/ingestion/fetch-from-source.js";

const hosts = ["fixture.example.com"];
const url = "https://fixture.example.com/list";
const status = (code: number, headers = {}) => new Response("", { status: code, headers });

describe("fetchFromSource", () => {
  it.each([
    "https://evil.example.com/list",
    "http://fixture.example.com/list",
    "https://fixture.example.com.evil.com/",
    "not a url",
  ])("icazəsiz ünvana sorğu getmir: %s", async (bad) => {
    const fetchFn = vi.fn();
    await expect(fetchFromSource(bad, hosts, { fetchFn })).rejects.toThrow("icazəli siyahıda deyil");
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("429 → artan fasilə ilə təkrar edir", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(status(429))
      .mockResolvedValueOnce(status(429))
      .mockResolvedValueOnce(status(200));
    const wait = vi.fn(async () => {});

    expect((await fetchFromSource(url, hosts, { fetchFn, wait })).status).toBe(200);
    expect(wait.mock.calls).toEqual([[1000], [2000]]);
  });

  it("Retry-After başlığına əməl edir", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(status(429, { "retry-after": "7" }))
      .mockResolvedValueOnce(status(200));
    const wait = vi.fn(async () => {});

    await fetchFromSource(url, hosts, { fetchFn, wait });
    expect(wait).toHaveBeenCalledWith(7000);
  });

  it("3 təkrardan sonra dayanır", async () => {
    const fetchFn = vi.fn(async () => status(429));
    await expect(fetchFromSource(url, hosts, { fetchFn, wait: async () => {} })).rejects.toThrow("429");
    expect(fetchFn).toHaveBeenCalledTimes(4);
  });

  it("çox uzun Retry-After gözlənilmir", async () => {
    const fetchFn = vi.fn(async () => status(429, { "retry-after": "3600" }));
    const wait = vi.fn(async () => {});
    await expect(fetchFromSource(url, hosts, { fetchFn, wait })).rejects.toThrow("uzun gözləmə");
    expect(wait).not.toHaveBeenCalled();
  });

  it("başqa xəta kodu təkrar edilmir", async () => {
    const fetchFn = vi.fn(async () => status(503));
    await expect(fetchFromSource(url, hosts, { fetchFn })).rejects.toThrow("503");
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("cavab gecikəndə timeout olur", async () => {
    const fetchFn = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
      })) as typeof fetch;
    // AbortSignal.timeout prosesi açıq saxlamır, ona görə testdə ayrıca taymer var.
    const keepAlive = setTimeout(() => {}, 1000);

    await expect(fetchFromSource(url, hosts, { fetchFn, timeoutMs: 20 })).rejects.toThrow("vaxt bitdi");
    clearTimeout(keepAlive);
  });
});
