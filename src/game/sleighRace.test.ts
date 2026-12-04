import { describe, expect, it } from 'vitest';
import {
  CRASH_S,
  HIT_X,
  LANES,
  newRace,
  PLAYER_D,
  RACE_LEVELS,
  raceProgress,
  safeLane,
  steer,
  stepRace,
  type RaceState,
} from './sleighRace';

const seq = (...v: number[]) => {
  let i = 0;
  return () => v[i++ % v.length];
};
const run = (s: RaceState, sec: number) => {
  const events: string[] = [];
  for (let t = 0; t < sec; t += 0.05) {
    const r = stepRace(s, 0.05);
    s = r.state;
    if (r.event) events.push(r.event);
  }
  return { s, events };
};

describe('Závod na saních', () => {
  it('trať: začátek volný, vždy zůstane volná stopa, hvězdičky mezi překážkami', () => {
    for (const lvl of [0, 1, 2] as const) {
      const s = newRace(lvl, seq(0.1, 0.5, 0.9, 0.3, 0.7, 0.05));
      expect(Math.min(...s.items.map((i) => i.z))).toBeGreaterThanOrEqual(45);
      const rows = new Map<number, number>();
      for (const i of s.items) if (i.kind !== 'star') rows.set(i.z, (rows.get(i.z) ?? 0) + 1);
      for (const n of rows.values()) expect(n).toBeLessThan(LANES.length);
      expect(s.items.some((i) => i.kind === 'star')).toBe(true);
    }
  });

  it('saně jedou plynule tam, kam ukazuje prst', () => {
    let s = steer(
      newRace(0, () => 0.5),
      5,
    );
    expect(s.targetX).toBe(1);
    s = run(s, 0.1).s;
    expect(s.x).toBeGreaterThan(0);
    expect(s.x).toBeLessThan(1);
    s = run(s, 1).s;
    expect(s.x).toBe(1);
  });

  it('hvězdička se sebere; náraz saně odhodí na volnou stopu a pak jedou dál', () => {
    const base = newRace(0, () => 0.5);
    let s: RaceState = { ...base, items: [{ id: 1, z: PLAYER_D + 2, x: 0, kind: 'star', hit: false }] };
    const a = run(s, 0.5);
    expect(a.s.stars).toBe(1);
    expect(a.events).toContain('star');
    s = {
      ...base,
      items: [
        { id: 2, z: PLAYER_D + 2, x: 0, kind: 'snowman', hit: false },
        { id: 3, z: PLAYER_D + 9, x: 0, kind: 'ice', hit: false },
      ],
    };
    const b = run(s, 0.3);
    expect(b.events).toContain('bump');
    expect(b.s.crashT).not.toBeNull();
    const after = run(b.s, CRASH_S + 0.1).s;
    expect(after.crashT).toBeNull();
    expect(Math.abs(after.x - 0)).toBeGreaterThanOrEqual(HIT_X); // uhnul ze stopy, kde je další překážka
    expect(after.targetX).toBe(after.x); // a zůstane tam, dokud dítě neukáže jinam
    expect(after.bumps).toBe(1);
  });

  it('volná stopa: nejbližší bez překážky před saněmi', () => {
    const base = newRace(0, () => 0.5);
    const s: RaceState = {
      ...base,
      items: [
        { id: 1, z: PLAYER_D + 5, x: 0, kind: 'ice', hit: false },
        { id: 2, z: PLAYER_D + 6, x: LANES[2], kind: 'ice', hit: false },
      ],
    };
    expect(safeLane(s, 0.1)).toBe(LANES[0]);
  });

  it('do cíle se dojede vždycky – i když dítě nic nedělá', () => {
    const { s, events } = run(newRace(2, seq(0.2, 0.8, 0.4, 0.6)), RACE_LEVELS[2].length / RACE_LEVELS[2].speed / 0.35 + 5);
    expect(s.won).toBe(true);
    expect(raceProgress(s)).toBe(1);
    expect(events).toContain('finish');
    expect(stepRace(s, 0.1).state).toBe(s);
  });
});
