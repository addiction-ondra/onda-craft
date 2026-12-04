/**
 * „Létající balónky“ – druhá hra u lukostřelce Tomíka (čistá logika, bez kreslení).
 * Zpoza kopečků stoupají barevné balónky, dítě míří a šíp s přísavkou je trefí (prásk!).
 * Občas přeletí oblohou opička v horkovzdušném balónu (po zásahu udělá looping a letí dál)
 * nebo Santa se soby a saněmi (po zásahu z něj vypadnou dárky). Obojí je bonus +1.
 * 10 bodů = hotovo. Bez časomíry a bez prohry – minutý šíp jen spadne do trávy.
 * Souřadnice jako na plátně lukostřelby: 900 × 560, y roste dolů.
 */
export const BW = 900;
export const BH = 560;
export const BALLOON_GOAL = 10;
/** Kolik balónků najednou nejvýš letí. */
export const MAX_BALLOONS = 5;
/** Tolerance zásahu (dětský prst a pohyb balónku během letu šípu). */
export const HIT_SLACK = 1.3;

export const BALLOON_COLORS = ['#e03131', '#1c7ed6', '#fcc419', '#2f9e44', '#9775fa', '#f76707', '#f06595'] as const;
/** Některé balónky mají písmenko, číslo nebo hvězdičku (jen pro radost). */
export const BALLOON_LABELS = ['A', 'B', 'C', '1', '2', '3', '7', '★'] as const;

export interface Balloon {
  id: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  color: string;
  label: string | null;
  /** fáze houpání ze strany na stranu */
  phase: number;
}

export type SpecialKind = 'monkey' | 'santa';

export interface Special {
  kind: SpecialKind;
  x: number;
  y: number;
  vx: number;
  /** po zásahu: čas od zásahu (s); null = zatím netrefený */
  hitT: number | null;
}

export interface Gift {
  x: number;
  y: number;
  vy: number;
  color: string;
  /** leží v trávě */
  landed: boolean;
}

export interface Pop {
  x: number;
  y: number;
  color: string;
  t: number;
}

export interface BalloonState {
  balloons: Balloon[];
  special: Special | null;
  gifts: Gift[];
  pops: Pop[];
  score: number;
  won: boolean;
  time: number;
  nextBalloon: number;
  nextSpecial: number;
  /** který zvláštní letec byl naposledy (střídají se) */
  lastSpecial: SpecialKind | null;
  nextId: number;
}

export type Rnd = () => number;
export type ShotResult = 'balloon' | 'monkey' | 'santa' | null;

/** Kde se při zásahu Santy válí dárky: tráva pod obzorem. */
export const GRASS_Y = 360;
/** Balónky startují schované za kopečky (obzor ~330) a vylétají nad ně. */
export const SPAWN_Y = 440;
/** Balónek jde trefit, jen když z něj kus vykukuje nad kopečky. */
export const VISIBLE_Y = 365;
/** Délka loopingu opičky (s) a jeho poloměr. */
export const LOOP_S = 1.6;
export const LOOP_R = 70;

export const newBalloons = (): BalloonState => ({
  balloons: [],
  special: null,
  gifts: [],
  pops: [],
  score: 0,
  won: false,
  time: 0,
  nextBalloon: 0.3,
  // první zvláštní letec až po chvíli, ať si dítě nejdřív vyzkouší balónky
  nextSpecial: 14,
  lastSpecial: null,
  nextId: 1,
});

function spawnBalloon(s: BalloonState, rnd: Rnd): Balloon {
  const r = 38 + rnd() * 14;
  const labeled = rnd() < 0.45;
  return {
    id: s.nextId,
    x: 80 + rnd() * (BW - 160),
    y: SPAWN_Y,
    r,
    vy: 42 + rnd() * 26,
    color: BALLOON_COLORS[Math.floor(rnd() * BALLOON_COLORS.length) % BALLOON_COLORS.length],
    label: labeled ? BALLOON_LABELS[Math.floor(rnd() * BALLOON_LABELS.length) % BALLOON_LABELS.length] : null,
    phase: rnd() * Math.PI * 2,
  };
}

/** Pozice zvláštního letce včetně loopingu (opička po zásahu opíše kruh). */
export function specialPos(sp: Special): { x: number; y: number; spin: number } {
  if (sp.kind === 'monkey' && sp.hitT !== null && sp.hitT < LOOP_S) {
    const a = (sp.hitT / LOOP_S) * Math.PI * 2;
    // kruh začíná i končí v bodě zásahu; letí nahoru a dokola
    return { x: sp.x + Math.sin(a) * LOOP_R * Math.sign(sp.vx), y: sp.y - (1 - Math.cos(a)) * LOOP_R, spin: a * Math.sign(sp.vx) };
  }
  return { x: sp.x, y: sp.y, spin: 0 };
}

/** Posune hru o dt sekund. */
export function stepBalloons(s: BalloonState, dt: number, rnd: Rnd = Math.random): BalloonState {
  const time = s.time + dt;
  let { nextBalloon, nextSpecial, nextId, lastSpecial } = s;
  // balónky stoupají a mírně se houpou; nahoře zmizí
  let balloons = s.balloons.map((b) => ({ ...b, y: b.y - b.vy * dt })).filter((b) => b.y > -b.r * 2.5);
  if (!s.won && time >= nextBalloon && balloons.length < MAX_BALLOONS) {
    balloons = [...balloons, spawnBalloon({ ...s, nextId }, rnd)];
    nextId++;
    nextBalloon = time + 0.9 + rnd() * 1.0;
  }
  // zvláštní letec přeletí oblohu zleva doprava nebo zprava doleva
  let special = s.special;
  if (special) {
    const looping = special.kind === 'monkey' && special.hitT !== null && special.hitT < LOOP_S;
    special = {
      ...special,
      // během loopingu opička stojí na místě kruhu, pak letí dál
      x: looping ? special.x : special.x + special.vx * dt,
      hitT: special.hitT === null ? null : special.hitT + dt,
    };
    if (special.x < -260 || special.x > BW + 260) special = null;
  } else if (!s.won && time >= nextSpecial) {
    const kind: SpecialKind = lastSpecial === 'monkey' ? 'santa' : lastSpecial === 'santa' ? 'monkey' : rnd() < 0.5 ? 'monkey' : 'santa';
    const fromLeft = rnd() < 0.5;
    special = {
      kind,
      x: fromLeft ? -200 : BW + 200,
      y: 90 + rnd() * 70,
      vx: (fromLeft ? 1 : -1) * (kind === 'santa' ? 120 : 85),
      hitT: null,
    };
    lastSpecial = kind;
    nextSpecial = time + 22 + rnd() * 10;
  }
  // dárky padají do trávy a zůstanou tam ležet
  const gifts = s.gifts.map((g) => {
    if (g.landed) return g;
    const vy = g.vy + 900 * dt;
    const y = g.y + vy * dt;
    return y >= GRASS_Y + 60 ? { ...g, y: GRASS_Y + 60, vy: 0, landed: true } : { ...g, y, vy };
  });
  const pops = s.pops.map((p) => ({ ...p, t: p.t + dt })).filter((p) => p.t < 0.6);
  return { ...s, time, balloons, special, gifts, pops, nextBalloon, nextSpecial, nextId, lastSpecial };
}

/** Kde je balónek teď (s houpáním). */
export const balloonX = (b: Balloon, time: number): number => b.x + Math.sin(time * 1.4 + b.phase) * 14;

/** Šíp dopadl na bod (x, y). Trefí zvláštního letce nebo nejbližší balónek. */
export function shootBalloons(s: BalloonState, x: number, y: number, rnd: Rnd = Math.random): { state: BalloonState; hit: ShotResult } {
  if (s.won) return { state: s, hit: null };
  const sp = s.special;
  if (sp && sp.hitT === null) {
    const p = specialPos(sp);
    // opička: koš + balón nad ním; Santa: saně se soby (široké)
    const inside =
      sp.kind === 'monkey' ? Math.abs(x - p.x) < 75 && y > p.y - 120 && y < p.y + 70 : Math.abs(x - p.x) < 150 && Math.abs(y - p.y) < 60;
    if (inside) {
      let gifts = s.gifts;
      if (sp.kind === 'santa') {
        const colors = ['#e03131', '#2f9e44', '#1c7ed6', '#fcc419'];
        gifts = [
          ...gifts,
          ...colors.map((c, i) => ({ x: p.x - 60 + i * 40 + rnd() * 10, y: p.y + 10, vy: -120 - rnd() * 80, color: c, landed: false })),
        ];
      }
      const score = Math.min(BALLOON_GOAL, s.score + 1);
      return { state: { ...s, special: { ...sp, hitT: 0 }, gifts, score, won: score >= BALLOON_GOAL }, hit: sp.kind };
    }
  }
  let best: Balloon | null = null;
  let bestD = Infinity;
  for (const b of s.balloons) {
    const d = Math.hypot(x - balloonX(b, s.time), (y - b.y) * 0.85);
    if (b.y - b.r * 1.18 < VISIBLE_Y && d < b.r * HIT_SLACK && d < bestD) {
      best = b;
      bestD = d;
    }
  }
  if (!best) return { state: s, hit: null };
  const hitB = best;
  const score = Math.min(BALLOON_GOAL, s.score + 1);
  return {
    state: {
      ...s,
      balloons: s.balloons.filter((b) => b !== hitB),
      pops: [...s.pops, { x: balloonX(hitB, s.time), y: hitB.y, color: hitB.color, t: 0 }],
      score,
      won: score >= BALLOON_GOAL,
    },
    hit: 'balloon',
  };
}

/** Kam ukáže nápověda: balónek nejvýš nad trávou (nejlíp vidět), jinak null. */
export function hintBalloon(s: BalloonState): { x: number; y: number } | null {
  const visible = s.balloons.filter((b) => b.y < VISIBLE_Y - 40 && b.y > 60);
  if (visible.length === 0) return null;
  const b = visible.reduce((a, c) => (c.y > a.y ? c : a));
  return { x: balloonX(b, s.time), y: b.y };
}
