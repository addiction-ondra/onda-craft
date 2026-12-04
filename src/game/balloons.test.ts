import { describe, expect, it } from 'vitest';
import {
  BALLOON_GOAL,
  balloonX,
  BW,
  GRASS_Y,
  hintBalloon,
  LOOP_R,
  LOOP_S,
  MAX_BALLOONS,
  newBalloons,
  shootBalloons,
  specialPos,
  stepBalloons,
  type BalloonState,
  VISIBLE_Y,
} from './balloons';

const seq = (...v: number[]) => {
  let i = 0;
  return () => v[i++ % v.length];
};

/** Nechá hru běžet `sec` sekund. */
const run = (s: BalloonState, sec: number, rnd = seq(0.2, 0.7, 0.4, 0.9, 0.1)) => {
  for (let t = 0; t < sec; t += 0.05) s = stepBalloons(s, 0.05, rnd);
  return s;
};

describe('Létající balónky (lukostřelba)', () => {
  it('balónky vylétají zpoza kopečků, nejvýš 5 najednou, nahoře zmizí', () => {
    let s = run(newBalloons(), 0.4);
    expect(s.balloons.length).toBeGreaterThan(0);
    const b = s.balloons[0];
    expect(b.y).toBeGreaterThan(VISIBLE_Y);
    // schovaný za kopečkem ještě trefit nejde
    expect(shootBalloons(s, balloonX(b, s.time), b.y).hit).toBeNull();
    s = run(s, 4);
    const b2 = s.balloons.find((x) => x.id === b.id)!;
    expect(b2.y).toBeLessThan(b.y);
    for (let i = 0; i < 20; i++) {
      s = run(s, 1);
      expect(s.balloons.length).toBeLessThanOrEqual(MAX_BALLOONS);
      for (const q of s.balloons) {
        expect(q.x).toBeGreaterThanOrEqual(80);
        expect(q.x).toBeLessThanOrEqual(BW - 80);
      }
    }
    expect(s.balloons.some((x) => x.id === b.id)).toBe(false);
  });

  it('trefa balónku: prásk, +1; vedle nic (bez trestu)', () => {
    let s = run(newBalloons(), 3);
    const b = s.balloons[0];
    const miss = shootBalloons(s, 5, 5);
    expect(miss.hit).toBeNull();
    expect(miss.state).toBe(s);
    const r = shootBalloons(s, balloonX(b, s.time) + b.r * 0.9, b.y);
    expect(r.hit).toBe('balloon');
    expect(r.state.score).toBe(1);
    expect(r.state.balloons.some((x) => x.id === b.id)).toBe(false);
    expect(r.state.pops).toHaveLength(1);
    s = r.state;
  });

  it('10 balónků = výhra; pak už nové nepřiletí', () => {
    let s: BalloonState = { ...newBalloons(), score: BALLOON_GOAL - 1 };
    s = run(s, 3);
    const b = s.balloons[0];
    const r = shootBalloons(s, balloonX(b, s.time), b.y);
    expect(r.state.won).toBe(true);
    s = run(r.state, 30);
    expect(s.balloons).toHaveLength(0);
    expect(s.special).toBeNull();
    expect(shootBalloons(s, 400, 200).hit).toBeNull();
  });

  it('po chvíli přiletí opička nebo Santa a střídají se', () => {
    let s = run(newBalloons(), 15);
    expect(s.special).not.toBeNull();
    const first = s.special!.kind;
    s = run(s, 40);
    expect(s.lastSpecial).not.toBe(first);
  });

  it('opička v balónu: po zásahu udělá looping a letí dál', () => {
    let s: BalloonState = { ...newBalloons(), special: { kind: 'monkey', x: 400, y: 150, vx: 85, hitT: null } };
    const r = shootBalloons(s, 400, 100);
    expect(r.hit).toBe('monkey');
    expect(r.state.score).toBe(1);
    s = r.state;
    // během loopingu opíše kruh (nahoru a zpět) a nepostupuje dopředu
    s = stepBalloons(s, LOOP_S / 2, () => 0.5);
    const mid = specialPos(s.special!);
    expect(mid.y).toBeCloseTo(150 - 2 * LOOP_R, 0);
    expect(s.special!.x).toBe(400);
    s = stepBalloons(s, LOOP_S / 2 + 0.01, () => 0.5);
    s = stepBalloons(s, 1, () => 0.5);
    expect(s.special!.x).toBeGreaterThan(400);
    // podruhé už stejnou opičku trefit nejde (letí dál)
    expect(shootBalloons(s, specialPos(s.special!).x, 150).hit).not.toBe('monkey');
  });

  it('Santa: po zásahu vypadnou dárky a zůstanou ležet v trávě', () => {
    let s: BalloonState = { ...newBalloons(), special: { kind: 'santa', x: 450, y: 130, vx: 120, hitT: null } };
    const r = shootBalloons(s, 480, 140, () => 0.5);
    expect(r.hit).toBe('santa');
    expect(r.state.gifts.length).toBeGreaterThanOrEqual(3);
    s = r.state;
    for (let i = 0; i < 60; i++) s = stepBalloons(s, 0.05, () => 0.5);
    expect(s.gifts.every((g) => g.landed && g.y === GRASS_Y + 60)).toBe(true);
  });

  it('nápověda ukáže na viditelný balónek', () => {
    expect(hintBalloon(newBalloons())).toBeNull();
    const s = run(newBalloons(), 6);
    const h = hintBalloon(s);
    expect(h).not.toBeNull();
    expect(shootBalloons(s, h!.x, h!.y).hit).toBe('balloon');
  });
});
