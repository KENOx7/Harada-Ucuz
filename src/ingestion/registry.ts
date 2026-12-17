import { env } from "../lib/env.js";
import { arazAdapter } from "./araz.adapter.js";
import { bazarstoreAdapter } from "./bazarstore.adapter.js";
import { bravoAdapter } from "./bravo.adapter.js";
import { neptunAdapter } from "./neptun.adapter.js";
import { obaAdapter } from "./oba.adapter.js";
import { disabledAdapters } from "./disabled-adapters.js";
import type { StoreAdapter } from "./store-adapter.js";

// Mənbə allowlist-i: yalnız burada qeydiyyatda olan marketdən import edilə bilər.
// Defolt olaraq boşdur: heç bir marketdən yazılı icazə alınmayıb (docs/source-audit.md).
// Layihə sahibi ENABLED_SOURCES ilə mənbəni şüurlu şəkildə aktiv edə bilər.
export const adapters = new Map<string, StoreAdapter>();

const available = [bazarstoreAdapter, arazAdapter, obaAdapter, neptunAdapter, bravoAdapter];

for (const adapter of available) {
  if (env.ENABLED_SOURCES.includes(adapter.storeSlug)) {
    adapters.set(adapter.storeSlug, adapter);
    disabledAdapters.delete(adapter.storeSlug);
  }
}
