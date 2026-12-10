import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // `prisma generate` bazaya qoşulmur, ona görə boş dəyər də olar.
    url: process.env.DATABASE_URL ?? "",
  },
});
