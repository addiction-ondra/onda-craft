/**
 * „Závod na saních“ (čistá logika). Pohled zezadu na saně se soby, cesta ubíhá dopředu.
 * Dítě posouvá prstem doleva a doprava a saně jedou tam, kde je prst. Na cestě jsou
 * sněhuláci, ledové kostky a hromádky sněhu (vyhnout se) a hvězdičky (posbírat).
 * Náraz netrestá: saně se jen zatočí, odskočí a vrátí se na volnou stopu.
 * Bez časomíry a bez prohry – do cíle se dojede vždycky.
 *
 * Souřadnice: `dist` = ujetá vzdálenost po trati, `x` = boční poloha (−1 vlevo … 1 vpravo).
 */
export type RaceLevel = 0 | 1 | 2;
export type ItemKind = 'snowman' | 'ice' | 'snowpile' | 'star';

export interface RaceItem {
  id: number;
  z: number;
  x: number;
  kind: ItemKind;
  /** Už sebraná hvězdička / odhozená překážka (už nic nedělá). */
  hit: boolean;
}

export interface RaceState {
  level: RaceLevel;
  dist: number;
  x: number;
  /** Kam chce dítě saně posunout (poloha prstu). */
  targetX: number;
  items: RaceItem[];
  /** Po nárazu: čas od nárazu (s); null = jede se normálně. */
  crashT: number | null;
  /** Kam se saně po nárazu vrátí (volná stopa). */
  safeX: number;
  /** Chvíli po nárazu se nic dalšího nestane. */
  calm: number;
  stars: number;
  bumps: number;
  won: boolean;
}

export const RACE_LEVELS = [
  { length: 620, speed: 15, gap: 26, double: 0 },
  { length: 760, speed: 18, gap: 22, double: 0.15 },
  { length: 900, speed: 21, gap: 19, double: 0.3 },
] as const;

/** Saně jsou kousek před kamerou (v této hloubce se srážejí s věcmi). */
export const PLAYER_D = 3;
/** Stopy, kam se staví překážky a hvězdičky. */
export const LANES = [-0.62, 0, 0.62] as const;
/** Jak blízko (bočně) se věc dotkne saní. */
export const HIT_X = 0.36;
export const CRASH_S = 1.1;
const STEER = 3.2;

export type Rnd = () => number;

/** Trať: cesta se střídavě stáčí doleva a doprava (jen pro oko – řízení to neovlivní). */
export function curveAt(z: number): number {
  return Math.sin(z / 47) * 0.8 + Math.sin(z / 19 + 1) * 0.25;
}

export function newRace(level: RaceLevel, rnd: Rnd = Math.random): RaceState {
  const L = RACE_LEVELS[level];
  const items: RaceItem[] = [];
  let id = 1;
  // prvních pár metrů volno, ať se dítě rozkouká; na konci volno před cílem
  for (let z = 45; z < L.length - 25; z += L.gap * (0.8 + rnd() * 0.4)) {
    const lane = Math.floor(rnd() * 3) % 3;
    const kinds: ItemKind[] = ['snowman', 'ice', 'snowpile'];
    items.push({ id: id++, z, x: LANES[lane], kind: kinds[Math.floor(rnd() * 3) % 3], hit: false });
    // občas dvě překážky vedle sebe – jedna stopa zůstane vždy volná
    if (rnd() < L.double) {
      const lane2 = (lane + 1 + Math.floor(rnd() * 2)) % 3;
      items.push({ id: id++, z, x: LANES[lane2], kind: kinds[Math.floor(rnd() * 3) % 3], hit: false });
    }
    // hvězdička mezi překážkami v jiné stopě
    const sl = (lane + 1 + Math.floor(rnd() * 2)) % 3;
    items.push({ id: id++, z: z + L.gap / 2, x: LANES[sl], kind: 'star', hit: false });
  }
  return { level, dist: 0, x: 0, targetX: 0, items, crashT: null, safeX: 0, calm: 0, stars: 0, bumps: 0, won: false };
}

/** Prst ukazuje, kam saně jet (−1 … 1). */
export const steer = (s: RaceState, targetX: number): RaceState => ({ ...s, targetX: Math.max(-1, Math.min(1, targetX)) });

/** Nejbližší stopa, kde v kousku před saněmi není překážka. */
export function safeLane(s: RaceState, from: number): number {
  const ahead = s.items.filter((i) => i.kind !== 'star' && !i.hit && i.z > s.dist + PLAYER_D - 1 && i.z < s.dist + PLAYER_D + 18);
  const lanes = [...LANES].sort((a, b) => Math.abs(a - from) - Math.abs(b - from));
  return lanes.find((l) => !ahead.some((i) => Math.abs(i.x - l) < HIT_X)) ?? 0;
}

export type RaceEvent = 'star' | 'bump' | 'finish' | null;

/** Posune závod o dt sekund. */
export function stepRace(s: RaceState, dt: number): { state: RaceState; event: RaceEvent } {
  if (s.won) return { state: s, event: null };
  const L = RACE_LEVELS[s.level];
  let { x, crashT, calm, stars, bumps, safeX, targetX } = s;
  // po nárazu jede pomaleji, pak zase zrychlí
  const slow = crashT !== null ? 0.35 : 1;
  const dist = Math.min(L.length, s.dist + L.speed * slow * dt);
  if (crashT !== null) {
    crashT += dt;
    // odhodí ho to a sklouzne na volnou stopu
    x += (safeX - x) * Math.min(1, dt * 4);
    if (crashT >= CRASH_S) {
      crashT = null;
      x = safeX;
    }
  } else {
    const d = targetX - x;
    x += Math.sign(d) * Math.min(Math.abs(d), STEER * dt);
  }
  calm = Math.max(0, calm - dt);
  let event: RaceEvent = null;
  let items = s.items;
  const pz = dist + PLAYER_D;
  for (const it of s.items) {
    if (it.hit || Math.abs(it.z - pz) > 0.9 || Math.abs(it.x - x) > HIT_X) continue;
    if (it.kind === 'star') {
      stars++;
      event = 'star';
      items = items.map((q) => (q === it ? { ...q, hit: true } : q));
    } else if (crashT === null && calm === 0) {
      bumps++;
      event = 'bump';
      items = items.map((q) => (q === it ? { ...q, hit: true } : q));
      crashT = 0;
      calm = CRASH_S + 1;
      safeX = safeLane({ ...s, dist, items }, x);
      // saně zůstanou na volné stopě, dokud dítě prstem neukáže jinam
      targetX = safeX;
    }
  }
  const won = dist >= L.length;
  if (won) event = 'finish';
  return { state: { ...s, dist, x, targetX, crashT, calm, stars, bumps, safeX, items, won }, event };
}

/** Kolik trati už je za námi (0 … 1) – ukazatel s saněmi a cílovou vlajkou. */
export const raceProgress = (s: RaceState): number => s.dist / RACE_LEVELS[s.level].length;
