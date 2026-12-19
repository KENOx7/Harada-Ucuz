// Müqayisə olunan marketlər: loqo + ad. Statik, serverdə hazırlanır.
export const STORES = [
  ["araz", "Araz", "araz.png"],
  ["bazarstore", "Bazarstore", "bazarstore.png"],
  ["bravo", "Bravo", "bravo.png"],
  ["neptun", "Neptun", "neptun.png"],
  ["oba", "OBA", "oba.ico"],
] as const;

export function StoreStrip({ className = "store-strip" }: { className?: string }) {
  return (
    <ul className={className} aria-label="Müqayisə olunan marketlər">
      {STORES.map(([slug, name, file]) => (
        <li key={slug}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/logos/${file}`} alt="" width={28} height={28} loading="lazy" />
          <span>{name}</span>
        </li>
      ))}
    </ul>
  );
}
