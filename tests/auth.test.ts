import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { signToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { requireAuth, requireRole } from "../src/middleware/auth.js";
import { errorHandler } from "../src/middleware/error-handler.js";
import { createAuthLimiter } from "../src/middleware/rate-limit.js";
import { cleanDb } from "./helpers.js";

const user = { email: "user@example.com", password: "test-only-password" };
const someId = "11111111-1111-4111-8111-111111111111";

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

const register = (body: object) => request(app).post("/auth/register").send(body);
const login = (body: object) => request(app).post("/auth/login").send(body);

describe("POST /auth/register", () => {
  it("USER yaradır və passwordHash qaytarmır", async () => {
    const res = await register(user);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email: user.email, role: "USER" });
    expect(res.body).not.toHaveProperty("passwordHash");
    const saved = await prisma.user.findUniqueOrThrow({ where: { email: user.email } });
    expect(saved.passwordHash).not.toBe(user.password);
  });

  it("body-dəki role nəzərə alınmır", async () => {
    const res = await register({ ...user, role: "ADMIN" });
    expect(res.status).toBe(201);
    expect((await prisma.user.findFirstOrThrow()).role).toBe("USER");
  });

  it("təkrar email → 409 (böyük hərflə yazılsa da)", async () => {
    await register(user);
    const res = await register({ ...user, email: "USER@Example.com" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
  });

  it.each([
    ["səhv email", { email: "abc", password: "test-only-password" }],
    ["qısa parol", { email: "a@example.com", password: "123" }],
    ["72 baytdan uzun parol", { email: "a@example.com", password: "ə".repeat(40) }],
    ["boş body", {}],
  ])("%s → 400", async (_name, body) => {
    const res = await register(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(await prisma.user.count()).toBe(0);
  });

  it("səhv JSON → 400, vahid formatda", async () => {
    const res = await request(app).post("/auth/register").set("Content-Type", "application/json").send("{bad");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("BAD_REQUEST");
  });
});

describe("POST /auth/login", () => {
  it("düzgün parolla JWT qaytarır", async () => {
    const created = await register(user);
    const res = await login(user);
    expect(res.status).toBe(200);
    expect(jwt.decode(res.body.token)).toMatchObject({ sub: created.body.id, role: "USER" });
  });

  it("səhv parol və olmayan email eyni 401 cavabını verir", async () => {
    await register(user);
    const wrongPassword = await login({ ...user, password: "wrong-password" });
    const unknownEmail = await login({ ...user, email: "nobody@example.com" });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });
});

// Hələ real admin route yoxdur, ona görə middleware-lər kiçik test tətbiqində yoxlanılır.
describe("requireAuth və requireRole", () => {
  const guarded = express();
  guarded.get("/admin", requireAuth, requireRole("ADMIN"), (req, res) => {
    res.json({ id: req.user!.sub });
  });
  guarded.use(errorHandler);

  const call = (token?: string) => {
    const req = request(guarded).get("/admin");
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };

  it("token yoxdur → 401", async () => {
    expect((await call()).status).toBe(401);
  });

  it.each([
    ["zibil token", "not-a-token"],
    ["başqa secret ilə imzalanmış", jwt.sign({ sub: someId, role: "ADMIN" }, "x".repeat(32))],
    [
      "vaxtı bitmiş",
      jwt.sign({ sub: someId, role: "ADMIN", exp: 1 }, "test-only-secret-not-used-anywhere-else"),
    ],
  ])("%s → 401", async (_name, token) => {
    expect((await call(token)).status).toBe(401);
  });

  it("USER admin route-da → 403", async () => {
    const res = await call(signToken({ sub: someId, role: "USER" }));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("ADMIN keçir", async () => {
    const res = await call(signToken({ sub: someId, role: "ADMIN" }));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: someId });
  });
});

describe("təhlükəsizlik", () => {
  it("limit keçiləndə → 429", async () => {
    const limited = express();
    limited.get("/", createAuthLimiter(1), (_req, res) => {
      res.send("ok");
    });
    expect((await request(limited).get("/")).status).toBe(200);
    expect((await request(limited).get("/")).status).toBe(429);
  });

  it("olmayan ünvan → 404, vahid formatda", async () => {
    const res = await request(app).get("/yoxdur");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
