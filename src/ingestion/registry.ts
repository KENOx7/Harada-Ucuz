import type { StoreAdapter } from "./store-adapter.js";

// Mənbə allowlist-i: yalnız burada qeydiyyatda olan marketdən import edilə bilər.
// Hazırda boşdur, çünki heç bir marketdən icazə alınmayıb (docs/source-audit.md).
export const adapters = new Map<string, StoreAdapter>();
