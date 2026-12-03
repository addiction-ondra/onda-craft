/**
 * „Čertíci ve sněhu“ – hra ve stylu „bouchni krtka“ (čistá logika, bez kreslení).
 * Ze sněhových děr vykukují čertíci, anděl a Mikuláš.
 *  - čertík: ťuknout → +1 hvězdička
 *  - anděl: nechat být (ťuknutí vezme 1 hvězdičku, nikdy pod nulu)
 *  - Mikuláš: nechat být (ťuknutí = hraje se znovu od nuly; přání rodiče)
 * Cíl: 10 hvězdiček. Bez časomíry, bez životů – hra běží, dokud dítě nevyhraje nebo neodejde.
 */
export type Who = 'devil' | 'angel' | 'nicholas';

export interface WhackLevel {
  /** počet děr a sloupců mřížky */
  holes: number;
  cols: number;
  /** jak dlouho postava vykukuje (ms) */
  showMs: number;
  /** průměrná pauza mezi vykouknutími (ms) */
  gapMs: number;
  /** kolik postav může vykukovat najednou */
  maxUp: number;
  /** jak často se která postava objeví (váhy) */
  weights: Record<Who, number>;
}

export const WHACK_GOAL = 10;

export const WHACK_LEVELS: WhackLevel[] = [
  { holes: 6, cols: 3, showMs: 2400, gapMs: 1000, maxUp: 1, weights: { devil: 7, angel: 2, nicholas: 1 } },
  { holes: 9, cols: 3, showMs: 1700, gapMs: 700, maxUp: 2, weights: { devil: 6, angel: 2, nicholas: 2 } },
  { holes: 9, cols: 3, showMs: 1200, gapMs: 450, maxUp: 3, weights: { devil: 5, angel: 3, nicholas: 2 } },
];

/** Jak dlouho zůstane ťuknutá postava vidět (reakce), než zaleze. */
export const HIT_SHOW_MS = 450;

export interface Mole {
  id: number;
  hole: number;
  who: Who;
  /** do kdy je vidět (ms) */
  until: number;
  hit: boolean;
}

export interface WhackState {
  score: number;
  moles: Mole[];
  nextAt: number;
  nextId: number;
  won: boolean;
}

export type Rnd = () => number;

export const newWhack = (now: number): WhackState => ({ score: 0, moles: [], nextAt: now + 900, nextId: 1, won: false });

/** Nové skóre po ťuknutí na postavu. */
export function scoreAfter(score: number, who: Who): number {
  if (who === 'devil') return Math.min(WHACK_GOAL, score + 1);
  if (who === 'angel') return Math.max(0, score - 1);
  return 0;
}

export function pickWho(level: WhackLevel, rnd: Rnd): Who {
  const order: Who[] = ['devil', 'angel', 'nicholas'];
  const total = order.reduce((s, w) => s + level.weights[w], 0);
  let r = rnd() * total;
  for (const w of order) {
    r -= level.weights[w];
    if (r < 0) return w;
  }
  return 'devil';
}

/** Posune hru v čase: schované postavy zmizí, nové vykouknou. */
export function tickWhack(s: WhackState, now: number, level: WhackLevel, rnd: Rnd = Math.random): WhackState {
  let moles = s.moles.filter((m) => m.until > now);
  let { nextAt, nextId } = s;
  if (!s.won && now >= nextAt) {
    const up = moles.filter((m) => !m.hit).length;
    const free = Array.from({ length: level.holes }, (_, i) => i).filter((h) => !moles.some((m) => m.hole === h));
    if (up < level.maxUp && free.length > 0) {
      const hole = free[Math.min(free.length - 1, Math.floor(rnd() * free.length))];
      // první postava hry je vždy čertík (dítě hned vidí, na koho ťukat)
      const who = s.score === 0 && nextId === 1 ? 'devil' : pickWho(level, rnd);
      moles = [...moles, { id: nextId, hole, who, until: now + level.showMs, hit: false }];
      nextId++;
    }
    nextAt = now + level.gapMs * (0.6 + 0.8 * rnd());
  }
  if (moles.length === s.moles.length && nextAt === s.nextAt && moles.every((m, i) => m === s.moles[i])) return s;
  return { ...s, moles, nextAt, nextId };
}

/** Ťuknutí na díru. Vrací nový stav a koho dítě trefilo (null = nikoho). */
export function hitWhack(s: WhackState, hole: number, now: number): { state: WhackState; who: Who | null } {
  if (s.won) return { state: s, who: null };
  const m = s.moles.find((q) => q.hole === hole && !q.hit && q.until > now);
  if (!m) return { state: s, who: null };
  const score = scoreAfter(s.score, m.who);
  const moles = s.moles.map((q) => (q === m ? { ...q, hit: true, until: now + HIT_SHOW_MS } : q));
  const won = score >= WHACK_GOAL;
  // po výhře se ostatní postavy schovají
  return { state: { ...s, score, won, moles: won ? moles.filter((q) => q.hit) : moles }, who: m.who };
}
