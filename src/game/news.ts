import { isAvailable, SANTA_FROM } from './dates';
import type { NpcKind, WorldId } from './worlds';

/**
 * Novinky pro děti: když přibude nová postava, při prvních pěti spuštěních hry se ukáže
 * okno s obrázkem, ve kterém světě ji najdou, a že je čeká nová hra.
 * Nové novinky přidávej NA KONEC (id se ukládá – neměnit).
 */
export interface NewsItem {
  id: string;
  world: WorldId;
  npcs: NpcKind[];
  /** Ukázat až od tohoto dne (`RRRR-MM-DD`, místní čas). */
  from?: string;
}

export const NEWS: NewsItem[] = [
  { id: 'ice-trio', world: 'ice', npcs: ['devil', 'nicholas', 'angel'] },
  { id: 'tooth-fairy', world: 'island', npcs: ['toothFairy'] },
  { id: 'santa', world: 'pirate', npcs: ['santa'], from: SANTA_FROM },
];

/** Kolikrát se novinka ukáže. */
export const NEWS_SHOWS = 5;
/** Kolik novinek najednou (nejnovější první). */
export const NEWS_MAX = 2;

export type NewsSeen = Record<string, number>;

/** Co ukázat při tomto spuštění: nejnovější novinky, které se ještě neukázaly 5×. */
export function newsToShow(seen: NewsSeen, all: NewsItem[] = NEWS, now: Date = new Date()): NewsItem[] {
  return [...all]
    .filter((n) => isAvailable(n, now))
    .reverse()
    .filter((n) => (seen[n.id] ?? 0) < NEWS_SHOWS)
    .slice(0, NEWS_MAX);
}

export function markNewsShown(seen: NewsSeen, items: NewsItem[]): NewsSeen {
  const out = { ...seen };
  for (const n of items) out[n.id] = (out[n.id] ?? 0) + 1;
  return out;
}

/** Bezpečné načtení (poškozená data = nic neviděno). */
export function parseNewsSeen(raw: string | null): NewsSeen {
  if (!raw) return {};
  try {
    const d = JSON.parse(raw) as unknown;
    if (!d || typeof d !== 'object' || Array.isArray(d)) return {};
    const out: NewsSeen = {};
    for (const [k, v] of Object.entries(d as Record<string, unknown>)) if (typeof v === 'number' && v >= 0) out[k] = Math.floor(v);
    return out;
  } catch {
    return {};
  }
}
