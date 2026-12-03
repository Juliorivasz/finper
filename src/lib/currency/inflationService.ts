const INFLATION_CACHE_KEY = "finper_ipc_argentina_v1";
export const INFLATION_TTL_MS = 1000 * 60 * 60 * 24; // 24 horas (el IPC es mensual)

export interface IpcMonthEntry {
  fecha: string; // "YYYY-MM-DD"
  monthKey: string; // "YYYY-MM"
  valor: number; // % mensual (ej. 2.7 = 2.7%)
}

interface CachedIpcPayload {
  entries: IpcMonthEntry[];
  updatedAt: number;
}

export function clearCachedInflationData() {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(INFLATION_CACHE_KEY);
    } catch {}
  }
}

function readCache(): IpcMonthEntry[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(INFLATION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedIpcPayload;
    if (
      Array.isArray(parsed?.entries) &&
      parsed.entries.length > 0 &&
      Date.now() - parsed.updatedAt < INFLATION_TTL_MS
    ) {
      return parsed.entries;
    }
  } catch {}
  return null;
}

function writeCache(entries: IpcMonthEntry[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      INFLATION_CACHE_KEY,
      JSON.stringify({ entries, updatedAt: Date.now() })
    );
  } catch {}
}

/**
 * Obtiene la serie histórica mensual de Inflación IPC Argentina (INDEC)
 * desde la API pública de ArgentinaDatos.
 */
export async function fetchArgentinaInflationSeries(): Promise<IpcMonthEntry[]> {
  const cached = readCache();
  if (cached) return cached;

  try {
    const res = await fetch(
      "https://api.argentinadatos.com/v1/finanzas/indices/inflacion",
      { cache: "no-store" }
    );
    if (!res.ok) return [];

    const raw = (await res.json()) as Array<{ fecha?: string; valor?: number }>;
    if (!Array.isArray(raw)) return [];

    // Nos quedamos con datos desde 2018 en adelante para mantener el caché liviano
    const entries: IpcMonthEntry[] = [];
    for (const item of raw) {
      if (!item?.fecha || typeof item.valor !== "number" || !Number.isFinite(item.valor)) {
        continue;
      }
      const monthKey = item.fecha.slice(0, 7);
      if (monthKey < "2018-01") continue;
      entries.push({
        fecha: item.fecha,
        monthKey,
        valor: item.valor,
      });
    }

    entries.sort((a, b) => a.monthKey.localeCompare(b.monthKey));
    if (entries.length > 0) {
      writeCache(entries);
    }
    return entries;
  } catch (err) {
    console.warn("No se pudo obtener el IPC desde ArgentinaDatos:", err);
    return [];
  }
}
