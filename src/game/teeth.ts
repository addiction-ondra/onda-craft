/**
 * „Zoubky září“ – hra Zoubkové víly (čistá logika, bez kreslení).
 * Malý Kazík (veselý, ne strašidelný) pobíhá mezi zoubky. Když chvíli sedí na zoubku,
 * udělá na něm kaz (hnědý flíček). Dítě kartáčkem:
 *  - drhne flíček, dokud nezmizí (čistý zoubek),
 *  - odežene Kazíka, když sedí na zoubku (kaz se pak neudělá).
 * Kazík má na každou úroveň jen pár pokusů (`goal`); každý pokus skončí buď kazem, nebo
 * odehnáním. Po posledním pokusu uteče – a když jsou všechny zoubky čisté, je hotovo.
 * Žádná časomíra, žádná prohra: kazy jen čekají, až je dítě vyčistí.
 */
export interface TeethLevel {
  /** počet zoubků (polovina nahoře, polovina dole) */
  teeth: number;
  /** kolikrát Kazík zkusí udělat kaz */
  goal: number;
  /** jak dlouho Kazík sedí na zoubku, než udělá kaz (ms) */
  sitMs: number;
  /** jak dlouho běží k dalšímu zoubku (ms) */
  runMs: number;
  /** kolik „drhnutí“ (px pohybu kartáčku) vyčistí celý kaz */
  scrub: number;
}

export const TEETH_LEVELS: TeethLevel[] = [
  { teeth: 6, goal: 4, sitMs: 2800, runMs: 1100, scrub: 240 },
  { teeth: 10, goal: 6, sitMs: 2100, runMs: 850, scrub: 360 },
  { teeth: 12, goal: 8, sitMs: 1600, runMs: 650, scrub: 480 },
];

export type KazikPhase = 'run' | 'sit' | 'gone';

export interface TeethState {
  /** špína každého zoubku: 0 = čistý, 1 = čerstvý kaz */
  dirt: number[];
  kazik: { tooth: number; phase: KazikPhase; until: number };
  /** Kazíkovy pokusy (kaz nebo odehnání) */
  tries: number;
  made: number;
  shooed: number;
  cleaned: number;
  won: boolean;
}

export type TeethEvent = 'kaz' | 'clean' | 'shoo' | 'gone' | 'win';
export type Rnd = () => number;

/** Kam Kazík poběží: raději na čistý zoubek (jinak na jakýkoli jiný). */
export function nextTooth(dirt: number[], from: number, rnd: Rnd): number {
  const others = dirt.map((_, i) => i).filter((i) => i !== from);
  const clean = others.filter((i) => dirt[i] === 0);
  const pool = clean.length > 0 ? clean : others;
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
}

export function newTeeth(level: TeethLevel, now: number, rnd: Rnd = Math.random): TeethState {
  const dirt = Array.from({ length: level.teeth }, () => 0);
  return {
    dirt,
    // na začátku chvíli počká, ať se dítě rozkouká
    kazik: { tooth: nextTooth(dirt, -1, rnd), phase: 'run', until: now + level.runMs + 800 },
    tries: 0,
    made: 0,
    shooed: 0,
    cleaned: 0,
    won: false,
  };
}

/** Body na ukazateli: vyčištěné kazy + odehnání Kazíka (na konci = goal). */
export const teethPoints = (s: TeethState): number => s.cleaned + s.shooed;

const allClean = (dirt: number[]) => dirt.every((d) => d === 0);

/** Kazík se přesune jinam, nebo – po posledním pokusu – uteče. */
function moveOn(s: TeethState, level: TeethLevel, now: number, rnd: Rnd, ev: TeethEvent[]): TeethState {
  if (s.tries >= level.goal) {
    ev.push('gone');
    const won = allClean(s.dirt);
    if (won) ev.push('win');
    return { ...s, kazik: { ...s.kazik, phase: 'gone', until: now }, won };
  }
  return { ...s, kazik: { tooth: nextTooth(s.dirt, s.kazik.tooth, rnd), phase: 'run', until: now + level.runMs } };
}

/** Posune hru v čase (Kazík doběhne, posedí, udělá kaz). */
export function tickTeeth(s: TeethState, now: number, level: TeethLevel, rnd: Rnd = Math.random): { state: TeethState; events: TeethEvent[] } {
  const ev: TeethEvent[] = [];
  if (s.won || s.kazik.phase === 'gone' || now < s.kazik.until) return { state: s, events: ev };
  if (s.kazik.phase === 'run') return { state: { ...s, kazik: { ...s.kazik, phase: 'sit', until: now + level.sitMs } }, events: ev };
  // dosezeno – kaz
  const dirt = s.dirt.map((d, i) => (i === s.kazik.tooth ? 1 : d));
  ev.push('kaz');
  const state = moveOn({ ...s, dirt, tries: s.tries + 1, made: s.made + 1 }, level, now, rnd, ev);
  return { state, events: ev };
}

/**
 * Kartáček přejel po zoubku `tooth` o `dist` px (0 = jen ťuknutí).
 * Sedí-li tam Kazík, uteče (odehnání). Kaz se drhnutím postupně ztrácí.
 */
export function brushTooth(
  s: TeethState,
  tooth: number,
  dist: number,
  now: number,
  level: TeethLevel,
  rnd: Rnd = Math.random,
): { state: TeethState; events: TeethEvent[] } {
  const ev: TeethEvent[] = [];
  if (s.won || tooth < 0 || tooth >= s.dirt.length) return { state: s, events: ev };
  let state = s;
  if (state.kazik.phase === 'sit' && state.kazik.tooth === tooth) {
    ev.push('shoo');
    state = moveOn({ ...state, tries: state.tries + 1, shooed: state.shooed + 1 }, level, now, rnd, ev);
  }
  if (state.dirt[tooth] > 0 && dist > 0) {
    const left = Math.max(0, state.dirt[tooth] - dist / level.scrub);
    const dirt = state.dirt.map((d, i) => (i === tooth ? left : d));
    let cleaned = state.cleaned;
    if (left === 0) {
      cleaned++;
      ev.push('clean');
    }
    state = { ...state, dirt, cleaned };
    if (left === 0 && state.kazik.phase === 'gone' && allClean(dirt) && !state.won) {
      state = { ...state, won: true };
      ev.push('win');
    }
  }
  return { state, events: ev };
}

/**
 * Nápověda při nečinnosti (jako u kreslicích miniher): čekat → zvýraznit flíček → ukázat kartáček.
 * 0 = nic, 1 = zvýraznit, 2 = ukázat pohyb.
 */
export function hintStage(idleMs: number): 0 | 1 | 2 {
  if (idleMs >= 11000) return 2;
  if (idleMs >= 6000) return 1;
  return 0;
}

/** Zoubek, na který ukáže nápověda (nejšpinavější), nebo −1. */
export function hintTooth(s: TeethState): number {
  let best = -1;
  for (let i = 0; i < s.dirt.length; i++) if (s.dirt[i] > 0 && (best < 0 || s.dirt[i] > s.dirt[best])) best = i;
  return best;
}
