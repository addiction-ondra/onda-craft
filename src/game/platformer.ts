/**
 * „Duhová cesta“ – jednoduchá skákací hra (čistá logika, bez kreslení).
 * Hrdina (jednorožec Leontýnka nebo opičák Max) jde doprava, skáče na plošinky,
 * sbírá hvězdičky a dojde k duhové bráně. Žádní nepřátelé, žádné životy:
 * spadne-li do vody, jen ho to jemně vrátí na břeh.
 * Souřadnice: x doprava, y dolů (jako na obrazovce), jednotky = body herní plochy.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Level {
  width: number;
  /** horní hrana země */
  groundY: number;
  /** kusy země (mezi nimi je voda) */
  ground: Array<{ x0: number; x1: number }>;
  platforms: Rect[];
  stars: Array<{ x: number; y: number }>;
  treats: Array<{ x: number; y: number }>;
  goalX: number;
}

export const HERO_W = 54;
export const HERO_H = 66;
export const SPEED = 260;
export const GRAVITY = 1800;
export const JUMP_V = 760;

export const LEVEL: Level = {
  width: 3400,
  groundY: 430,
  ground: [
    { x0: -200, x1: 900 },
    { x0: 1030, x1: 1700 },
    { x0: 1830, x1: 2600 },
    { x0: 2730, x1: 3600 },
  ],
  platforms: [
    { x: 360, y: 330, w: 170, h: 26 },
    { x: 620, y: 250, w: 170, h: 26 },
    { x: 1180, y: 320, w: 190, h: 26 },
    { x: 1440, y: 240, w: 170, h: 26 },
    { x: 2000, y: 320, w: 200, h: 26 },
    { x: 2280, y: 240, w: 170, h: 26 },
    { x: 2900, y: 320, w: 190, h: 26 },
  ],
  stars: [
    { x: 445, y: 290 },
    { x: 705, y: 210 },
    { x: 965, y: 330 },
    { x: 1275, y: 280 },
    { x: 1525, y: 200 },
    { x: 1765, y: 330 },
    { x: 2100, y: 280 },
    { x: 2365, y: 200 },
    { x: 2665, y: 330 },
    { x: 2995, y: 280 },
  ],
  treats: [
    { x: 250, y: 390 },
    { x: 1600, y: 390 },
    { x: 3150, y: 390 },
  ],
  goalX: 3250,
};

export interface Hero {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  /** kam se dívá: 1 doprava, -1 doleva */
  dir: 1 | -1;
  /** poslední bezpečné místo na zemi (sem se vrátí po pádu do vody) */
  safeX: number;
}

export interface PlayState {
  hero: Hero;
  stars: boolean[];
  treats: boolean[];
  splashes: number;
  won: boolean;
}

export interface Input {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export const newPlay = (level: Level = LEVEL): PlayState => ({
  hero: { x: 80, y: level.groundY - HERO_H, vx: 0, vy: 0, onGround: true, dir: 1, safeX: 80 },
  stars: level.stars.map(() => false),
  treats: level.treats.map(() => false),
  splashes: 0,
  won: false,
});

const groundAt = (level: Level, x0: number, x1: number) => level.ground.some((g) => x1 > g.x0 + 6 && x0 < g.x1 - 6);

export type PlayEvent = 'jump' | 'star' | 'treat' | 'splash' | 'win';

/** Jeden krok fyziky. Vrací události (pro zvuk a hlas). */
export function stepPlay(s: PlayState, input: Input, dt: number, level: Level = LEVEL): PlayEvent[] {
  const ev: PlayEvent[] = [];
  if (s.won) return ev;
  const h = s.hero;
  h.vx = (input.right ? SPEED : 0) - (input.left ? SPEED : 0);
  if (h.vx > 0) h.dir = 1;
  if (h.vx < 0) h.dir = -1;
  if (input.jump && h.onGround) {
    h.vy = -JUMP_V;
    h.onGround = false;
    ev.push('jump');
  }
  h.vy += GRAVITY * dt;
  const prevBottom = h.y + HERO_H;
  h.x = Math.max(0, Math.min(level.width - HERO_W, h.x + h.vx * dt));
  h.y += h.vy * dt;
  h.onGround = false;
  const bottom = h.y + HERO_H;
  // přistání na plošince (jen shora – zespodu se dá proskočit)
  if (h.vy >= 0) {
    for (const p of level.platforms) {
      if (h.x + HERO_W > p.x + 4 && h.x < p.x + p.w - 4 && prevBottom <= p.y + 1 && bottom >= p.y) {
        h.y = p.y - HERO_H;
        h.vy = 0;
        h.onGround = true;
      }
    }
    if (!h.onGround && prevBottom <= level.groundY + 1 && bottom >= level.groundY && groundAt(level, h.x, h.x + HERO_W)) {
      h.y = level.groundY - HERO_H;
      h.vy = 0;
      h.onGround = true;
    }
  }
  if (h.onGround && h.y + HERO_H === level.groundY) h.safeX = h.x;
  // spadl do vody – žbluňk a zpátky na břeh (bez trestu)
  if (h.y > level.groundY + 60) {
    const g = [...level.ground].reverse().find((q) => q.x0 < h.safeX + 1) ?? level.ground[0];
    h.x = Math.min(Math.max(h.safeX, g.x0 + 10), g.x1 - HERO_W - 40);
    h.y = level.groundY - HERO_H;
    h.vy = 0;
    h.onGround = true;
    s.splashes++;
    ev.push('splash');
  }
  // sbírání
  const cx = h.x + HERO_W / 2;
  const cy = h.y + HERO_H / 2;
  level.stars.forEach((st, i) => {
    if (!s.stars[i] && Math.abs(st.x - cx) < 46 && Math.abs(st.y - cy) < 56) {
      s.stars[i] = true;
      ev.push('star');
    }
  });
  level.treats.forEach((t, i) => {
    if (!s.treats[i] && Math.abs(t.x - cx) < 46 && Math.abs(t.y - cy) < 56) {
      s.treats[i] = true;
      ev.push('treat');
    }
  });
  if (h.x + HERO_W >= level.goalX) {
    s.won = true;
    ev.push('win');
  }
  return ev;
}
