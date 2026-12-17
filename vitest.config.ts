import "dotenv/config";
import { defineConfig } from "vitest/config";

const testUrl = process.env.TEST_DATABASE_URL;

// Testlər cədvəlləri silir: yalnız adı "_test" ilə bitən bazaya icazə var.
if (!testUrl || !new URL(testUrl).pathname.endsWith("_test")) {
  throw new Error('TEST_DATABASE_URL təyin edilməli və baza adı "_test" ilə bitməlidir.');
}

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: testUrl,
      DATA_MODE: "live",
      JWT_SECRET: "test-only-secret-not-used-anywhere-else",
      AUTH_RATE_LIMIT: "1000", // limit ayrıca testdə yoxlanılır
      ENABLED_SOURCES: "", // testlər heç vaxt real sayta sorğu göndərmir
    },
    globalSetup: "./tests/global-setup.ts",
    fileParallelism: false, // bütün fayllar eyni bazanı istifadə edir
  },
});
