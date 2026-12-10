import bcrypt from "bcrypt";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { seedAdmin } from "../src/services/admin-seed.service.js";
import { cleanDb } from "./helpers.js";

const input = { email: "Admin@Example.com", password: "test-only-password" };

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

describe("ADMIN seed", () => {
  it("ADMIN yaradır və parolu hash edir", async () => {
    const admin = await seedAdmin(input);
    expect(admin.role).toBe("ADMIN");
    expect(admin.email).toBe("admin@example.com");
    expect(admin.passwordHash).not.toBe(input.password);
    expect(await bcrypt.compare(input.password, admin.passwordHash)).toBe(true);
  });

  it("ikinci dəfə işləyəndə dublikat yaratmır", async () => {
    await seedAdmin(input);
    await seedAdmin(input);
    expect(await prisma.user.count()).toBe(1);
  });

  it("mövcud USER-i ADMIN etmir", async () => {
    await prisma.user.create({ data: { email: "admin@example.com", passwordHash: "x" } });
    await expect(seedAdmin(input)).rejects.toThrow(/USER/);
    expect((await prisma.user.findFirstOrThrow()).role).toBe("USER");
  });

  it("qısa parolu rədd edir", async () => {
    await expect(seedAdmin({ ...input, password: "123" })).rejects.toThrow();
    expect(await prisma.user.count()).toBe(0);
  });
});
