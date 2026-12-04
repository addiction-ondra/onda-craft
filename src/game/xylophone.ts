/**
 * „Santův xylofon“ (čistá logika): dítě zahraje melodii Rolničky, rolničky (lidová vánoční,
 * známá i jako Jingle Bells). Melodie je rozdělená na 4 krátké kousky. Každý kousek nejdřív
 * zahraje Santa (destičky se rozsvěcují), pak dítě ťuká na destičku, která svítí.
 * Ťuknutí na jinou destičku jen zahraje její tón (nic se nepokazí, žádný trest).
 */
export interface Bar {
  /** Česky jméno tónu (C, D, E, F, G, A, H, C). */
  name: string;
  freq: number;
  color: string;
}

/** Osm barevných destiček od nejdelší (nejhlubší) po nejkratší. */
export const BARS: Bar[] = [
  { name: 'C', freq: 523.25, color: '#e03131' },
  { name: 'D', freq: 587.33, color: '#f76707' },
  { name: 'E', freq: 659.25, color: '#fcc419' },
  { name: 'F', freq: 698.46, color: '#40c057' },
  { name: 'G', freq: 783.99, color: '#1c7ed6' },
  { name: 'A', freq: 880.0, color: '#7048e8' },
  { name: 'H', freq: 987.77, color: '#e64980' },
  { name: 'C²', freq: 1046.5, color: '#f06595' },
];

const C = 0;
const D = 1;
const E = 2;
const F = 3;
const G = 4;

/** Rolničky, rolničky – refrén ve 4 kouscích (index destičky + délka v dobách). */
export const SONG: Array<Array<[number, number]>> = [
  // Rol-nič-ky, rol-nič-ky
  [
    [E, 1],
    [E, 1],
    [E, 2],
    [E, 1],
    [E, 1],
    [E, 2],
  ],
  // kdo-pak vám dal hlas
  [
    [E, 1],
    [G, 1],
    [C, 1.5],
    [D, 0.5],
    [E, 4],
  ],
  // (třetí řádek) – samé F, pak E
  [
    [F, 1],
    [F, 1],
    [F, 1.5],
    [F, 0.5],
    [F, 1],
    [E, 1],
    [E, 1],
    [E, 0.5],
    [E, 0.5],
  ],
  // a konec dolů
  [
    [G, 1],
    [G, 1],
    [F, 1],
    [D, 1],
    [C, 4],
  ],
];

/** Délka jedné doby při předehrávání (ms). */
export const BEAT_MS = 340;

export interface XyloState {
  phrase: number;
  idx: number;
  /** Kolikrát po sobě dítě ťuklo vedle (pro nápovědu hlasem). */
  wrong: number;
  done: boolean;
}

export type XyloResult = 'ok' | 'phrase' | 'song' | 'other';

export const newXylo = (): XyloState => ({ phrase: 0, idx: 0, wrong: 0, done: false });

/** Která destička teď svítí (null = písnička je dohraná). */
export const nextBar = (s: XyloState): number | null => (s.done ? null : SONG[s.phrase][s.idx][0]);

/** Dítě ťuklo na destičku `bar`. Vždy zazní její tón; dál se jde jen se svítící destičkou. */
export function tapBar(s: XyloState, bar: number): { state: XyloState; result: XyloResult } {
  const want = nextBar(s);
  if (want === null || bar !== want) return { state: s.done ? s : { ...s, wrong: s.wrong + 1 }, result: 'other' };
  const idx = s.idx + 1;
  if (idx < SONG[s.phrase].length) return { state: { ...s, idx, wrong: 0 }, result: 'ok' };
  const phrase = s.phrase + 1;
  if (phrase < SONG.length) return { state: { phrase, idx: 0, wrong: 0, done: false }, result: 'phrase' };
  return { state: { ...s, idx, wrong: 0, done: true }, result: 'song' };
}

/** Časování kousku pro předehrávání: [destička, začátek v ms, délka v ms]. */
export function phraseTiming(phrase: number): Array<[number, number, number]> {
  let t = 0;
  return SONG[phrase].map(([bar, beats]) => {
    const at = t;
    t += beats * BEAT_MS;
    return [bar, at, beats * BEAT_MS];
  });
}

/** Celá písnička za sebou (oslava na konci). */
export function songTiming(): Array<[number, number, number]> {
  let off = 0;
  const out: Array<[number, number, number]> = [];
  for (let p = 0; p < SONG.length; p++) {
    const tm = phraseTiming(p);
    for (const [b, at, len] of tm) out.push([b, off + at, len]);
    const last = tm[tm.length - 1];
    off += last[1] + last[2];
  }
  return out;
}
