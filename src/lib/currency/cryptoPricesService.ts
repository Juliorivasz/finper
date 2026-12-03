const CRYPTO_PRICES_CACHE_KEY = "finper_crypto_prices_v1";
export const CRYPTO_PRICES_TTL_MS = 1000 * 60 * 15; // 15 minutos

const STABLECOINS = new Set(["USDT", "USDC", "DAI", "BUSD", "FDUSD", "TUSD", "USDP"]);

/**
 * Normaliza un ticker ingresado por el usuario (ej. "btc", "BTC/USDT", "eth-usd")
 * a su símbolo base en mayúsculas ("BTC", "ETH").
 */
export function normalizeCryptoTicker(rawTicker?: string | null): string | null {
  if (!rawTicker) return null;
  const cleaned = rawTicker
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9/-]/g, "");

  if (!cleaned) return null;

  // Si vino en formato par "BTC/USDT" o "BTC-USD", nos quedamos con la base
  const base = cleaned.split(/[/-]/)[0];
  if (!base || base.length < 2 || base.length > 12) return null;

  // Si termina en USDT/USD pero tiene más de 4 caracteres (ej. BTCUSDT)
  if (base.length > 4 && base.endsWith("USDT")) {
    return base.slice(0, -4);
  }
  return base;
}

export function clearCachedCryptoPrices() {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(CRYPTO_PRICES_CACHE_KEY);
    } catch {}
  }
}

interface CachedPricesPayload {
  prices: Record<string, number>;
  updatedAt: number;
}

function readCachedPrices(): Record<string, number> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CRYPTO_PRICES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPricesPayload;
    if (parsed?.prices && Date.now() - parsed.updatedAt < CRYPTO_PRICES_TTL_MS) {
      return parsed.prices;
    }
  } catch {}
  return null;
}

function writeCachedPrices(prices: Record<string, number>) {
  if (typeof window === "undefined") return;
  try {
    const existing = readCachedPrices() || {};
    localStorage.setItem(
      CRYPTO_PRICES_CACHE_KEY,
      JSON.stringify({
        prices: { ...existing, ...prices },
        updatedAt: Date.now(),
      })
    );
  } catch {}
}

/**
 * Consulta precios spot en USD/USDT desde la API pública oficial de Binance
 * para un conjunto de tickers cripto (ej. ["BTC", "ETH", "SOL"]).
 */
export async function fetchLiveCryptoPrices(
  rawTickers: string[]
): Promise<Record<string, number>> {
  const normalized = Array.from(
    new Set(
      rawTickers
        .map((t) => normalizeCryptoTicker(t))
        .filter((t): t is string => Boolean(t))
    )
  );

  if (normalized.length === 0) return {};

  const result: Record<string, number> = {};
  const cached = readCachedPrices();
  const missing: string[] = [];

  for (const ticker of normalized) {
    if (STABLECOINS.has(ticker)) {
      result[ticker] = 1;
    } else if (cached && typeof cached[ticker] === "number" && cached[ticker] > 0) {
      result[ticker] = cached[ticker];
    } else {
      missing.push(ticker);
    }
  }

  if (missing.length === 0) return result;

  // Intentamos consulta por lote primero (muy rápida en Binance)
  const symbols = missing.map((t) => `${t}USDT`);
  try {
    const url = `https://api.binance.com/api/v3/ticker/price?symbols=${encodeURIComponent(
      JSON.stringify(symbols)
    )}`;
    const res = await fetch(url, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as Array<{ symbol: string; price: string }>;
      if (Array.isArray(data)) {
        for (const item of data) {
          const ticker = item.symbol.replace(/USDT$/, "");
          const price = Number(item.price);
          if (Number.isFinite(price) && price > 0) {
            result[ticker] = price;
          }
        }
        writeCachedPrices(result);
        return result;
      }
    }
  } catch {
    // Si algún ticker de la lista no existe en Binance, el batch devuelve 400.
    // Caemos a consultas individuales en paralelo para rescatar todos los válidos.
  }

  // Fallback individual por ticker
  await Promise.all(
    missing.map(async (ticker) => {
      try {
        const res = await fetch(
          `https://api.binance.com/api/v3/ticker/price?symbol=${encodeURIComponent(
            `${ticker}USDT`
          )}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { price?: string };
        const price = Number(data?.price);
        if (Number.isFinite(price) && price > 0) {
          result[ticker] = price;
        }
      } catch {
        // Ignorar ticker no disponible en Binance
      }
    })
  );

  if (Object.keys(result).length > 0) {
    writeCachedPrices(result);
  }

  return result;
}
