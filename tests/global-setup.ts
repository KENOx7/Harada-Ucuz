import "dotenv/config";
import { execSync } from "node:child_process";

// Testlərdən əvvəl migration-ları test bazasına tətbiq edir.
export default function setup() {
  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
    stdio: "pipe",
  });
}
