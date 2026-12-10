// Deaktiv adapterlər: bu marketlərdən heç bir sorğu göndərilmir.
// Səbəblərin sübutu: docs/source-audit.md (audit tarixi 11.12.2026).
//
// Yazılı icazə alınanda: marketi buradan sil, adapterini yaz və registry.ts-ə əlavə et.
export type DisabledAdapter = {
  // PENDING = icazə gözlənilir; BLOCKED = avtomatik import mümkün deyil.
  status: "PENDING" | "BLOCKED";
  reason: string;
};

export const disabledAdapters = new Map<string, DisabledAdapter>([
  [
    "oba",
    {
      status: "PENDING",
      reason: "Təkrar istifadə icazəsi yoxdur. Veb kataloqda sabit məhsul açarı (SKU) və məhsul ünvanı da yoxdur.",
    },
  ],
  [
    "bazarstore",
    {
      status: "PENDING",
      reason: "Təkrar istifadə icazəsi yoxdur. Texniki cəhətdən ən uyğun namizəddir.",
    },
  ],
  [
    "araz",
    {
      status: "PENDING",
      reason: "Təkrar istifadə icazəsi yoxdur, istifadə şərtləri tapılmayıb. Promo PDF-i də eyni icazəyə bağlıdır.",
    },
  ],
  [
    "bravo",
    {
      status: "BLOCKED",
      reason: "Təkrar istifadə icazəsi yoxdur, veb kataloq da yoxdur (yalnız flipbook). Onlayn mağazası Wolt-dur (üçüncü tərəf).",
    },
  ],
]);
