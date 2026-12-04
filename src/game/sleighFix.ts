/**
 * „Oprav Santovi saně“ (čistá logika). Dítě přetahuje díly na svítící obrysy na saních.
 * Každý správně položený díl něco rozpohybuje (vrtulka se točí, komínek kouří, lucerna svítí…),
 * a když jsou všechny díly na místě, saně se sobi vzlétnou. Žádná prohra: díl položený
 * jinam se jen vrátí zpátky (a hlas poradí, ať zkusí jiné místo).
 * Souřadnice jako v obrázku: 900 × 560, y roste dolů.
 */
export const FIX_W = 900;
export const FIX_H = 560;

export type PartId = 'runners' | 'propeller' | 'chimney' | 'lantern' | 'bells' | 'sack';

export interface PartDef {
  id: PartId;
  /** Kam na saně patří (střed obrysu). */
  slot: { x: number; y: number };
  /** Kde čeká v přihrádce dole. */
  tray: { x: number; y: number };
}

/** Pořadí = pořadí nápovědy (zespodu nahoru: lyžiny, pak ostatní). */
export const PARTS: PartDef[] = [
  { id: 'runners', slot: { x: 430, y: 352 }, tray: { x: 95, y: 490 } },
  { id: 'propeller', slot: { x: 205, y: 235 }, tray: { x: 235, y: 490 } },
  { id: 'chimney', slot: { x: 300, y: 140 }, tray: { x: 375, y: 490 } },
  { id: 'sack', slot: { x: 445, y: 165 }, tray: { x: 515, y: 490 } },
  { id: 'lantern', slot: { x: 628, y: 128 }, tray: { x: 655, y: 490 } },
  { id: 'bells', slot: { x: 690, y: 262 }, tray: { x: 800, y: 490 } },
];

/** Jak blízko obrysu musí dítě díl pustit (velkorysé – malé prstíky). */
export const SNAP = 120;

export interface FixState {
  placed: PartId[];
  done: boolean;
}

export type DropResult = 'placed' | 'wrong' | 'miss';

export const newFix = (): FixState => ({ placed: [], done: false });

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Dítě pustilo díl `id` na místo (x, y). */
export function dropPart(s: FixState, id: PartId, x: number, y: number): { state: FixState; result: DropResult } {
  if (s.done || s.placed.includes(id)) return { state: s, result: 'miss' };
  const def = PARTS.find((p) => p.id === id)!;
  if (dist(def.slot, { x, y }) <= SNAP) {
    const placed = [...s.placed, id];
    return { state: { placed, done: placed.length === PARTS.length }, result: 'placed' };
  }
  // u jiného volného obrysu = „tenhle patří jinam“ (jen jemná rada)
  const other = PARTS.some((p) => p.id !== id && !s.placed.includes(p.id) && dist(p.slot, { x, y }) <= SNAP * 0.8);
  return { state: s, result: other ? 'wrong' : 'miss' };
}

/** Který díl ukázat v nápovědě (první ještě nepoložený). */
export const hintPart = (s: FixState): PartDef | null => PARTS.find((p) => !s.placed.includes(p.id)) ?? null;
