import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { disabledAdapters } from "../src/ingestion/disabled-adapters.js";
import { adapters } from "../src/ingestion/registry.js";
import { signToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { fixtureAdapter, fixtureOffer } from "./fixture-adapter.js";
import { cleanDb } from "./helpers.js";

const adminAuth = `Bearer ${signToken({ sub: "11111111-1111-4111-8111-111111111111", role: "ADMIN" })}`;

async function importFor(slug: string) {
  const store = await prisma.store.create({
    data: { slug, name: slug, baseUrl: "https://example.com" },
  });
  return request(app).post(`/admin/stores/${store.id}/import`).set("Authorization", adminAuth);
}

beforeEach(cleanDb);
afterEach(() => {
  adapters.clear();
  vi.unstubAllGlobals();
});
afterAll(() => prisma.$disconnect());

describe("deaktiv adapterlər", () => {
  it("auditdəki 4 marketin hamısı deaktivdir və aktiv adapter yoxdur", () => {
    expect([...disabledAdapters.keys()].sort()).toEqual(["araz", "bazarstore", "bravo", "oba"]);
    expect(disabledAdapters.get("bravo")?.status).toBe("BLOCKED");
    expect(adapters.size).toBe(0);
  });

  it.each(["oba", "bazarstore", "araz", "bravo"])(
    "%s importu → 409 səbəblə, sorğu getmir, heç nə yazılmır",
    async (slug) => {
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      const res = await importFor(slug);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("ADAPTER_DISABLED");
      expect(res.body.error.message).toContain(disabledAdapters.get(slug)!.reason);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(await prisma.storeOffer.count()).toBe(0);
      expect(await prisma.priceObservation.count()).toBe(0);
    },
  );

  it("registry-yə əlavə olunsa belə deaktiv market import edilmir", async () => {
    adapters.set("bazarstore", fixtureAdapter([[fixtureOffer("a")]], { storeSlug: "bazarstore" }));

    expect((await importFor("bazarstore")).body.error.code).toBe("ADAPTER_DISABLED");
    expect(await prisma.storeOffer.count()).toBe(0);
  });
});
