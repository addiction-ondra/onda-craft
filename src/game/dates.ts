/**
 * Věci, které se ve hře objeví až od určitého dne (překvapení – např. Santa Klaus od 6. 12.).
 * Datum je den v místním čase ve tvaru `RRRR-MM-DD`; od půlnoci toho dne je věc vidět.
 */
export interface Dated {
  from?: string;
}

/** Začátek dne `RRRR-MM-DD` v místním čase (neplatné datum = hned). */
export function dayStart(day: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return new Date(0);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** Je už věc vidět? */
export const isAvailable = (x: Dated, now: Date = new Date()): boolean => !x.from || now.getTime() >= dayStart(x.from).getTime();

/** Santa Klaus (postava, saně, sobi a novinka) přijede na Pirátský ostrov až na Mikuláše. */
export const SANTA_FROM = '2026-12-06';
