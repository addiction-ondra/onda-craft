import { describe, expect, it } from 'vitest';
import { brushTooth, hintStage, hintTooth, newTeeth, nextTooth, teethPoints, tickTeeth, TEETH_LEVELS, type TeethState } from './teeth';

const L = TEETH_LEVELS[0];
const r0 = () => 0;

/** Nechá Kazíka doběhnout a dosedět (udělá kaz). */
function letKazikWork(s: TeethState, now: number): { s: TeethState; now: number } {
  let t = Math.max(now, s.kazik.until);
  s = tickTeeth(s, t, L, r0).state; // doběhl → sedí
  t = s.kazik.until;
  s = tickTeeth(s, t, L, r0).state; // dosezeno → kaz
  return { s, now: t };
}

describe('Zoubky září (Kazík)', () => {
  it('tři úrovně: víc zoubků, víc pokusů, rychlejší Kazík', () => {
    expect(TEETH_LEVELS).toHaveLength(3);
    for (let i = 1; i < 3; i++) {
      expect(TEETH_LEVELS[i].teeth).toBeGreaterThan(TEETH_LEVELS[i - 1].teeth);
      expect(TEETH_LEVELS[i].goal).toBeGreaterThan(TEETH_LEVELS[i - 1].goal);
      expect(TEETH_LEVELS[i].sitMs).toBeLessThan(TEETH_LEVELS[i - 1].sitMs);
    }
    for (const l of TEETH_LEVELS) {
      expect(l.teeth % 2).toBe(0);
      expect(l.goal).toBeLessThanOrEqual(l.teeth);
    }
  });

  it('Kazík běží raději na čistý zoubek', () => {
    expect(nextTooth([1, 1, 0, 1], 0, r0)).toBe(2);
    expect(nextTooth([1, 1], 0, r0)).toBe(1);
  });

  it('Kazík doběhne, posedí a udělá kaz', () => {
    let s = newTeeth(L, 0, r0);
    expect(s.dirt.every((d) => d === 0)).toBe(true);
    const tooth = s.kazik.tooth;
    expect(tickTeeth(s, 10, L, r0).state).toBe(s); // ještě běží
    s = tickTeeth(s, s.kazik.until, L, r0).state;
    expect(s.kazik.phase).toBe('sit');
    const r = tickTeeth(s, s.kazik.until, L, r0);
    expect(r.events).toContain('kaz');
    expect(r.state.dirt[tooth]).toBe(1);
    expect(r.state.kazik.phase).toBe('run');
    expect(r.state.kazik.tooth).not.toBe(tooth);
  });

  it('drhnutí kaz postupně vyčistí; ťuknutí bez pohybu kaz nesmaže', () => {
    let { s, now } = letKazikWork(newTeeth(L, 0, r0), 0);
    const dirty = s.dirt.findIndex((d) => d > 0);
    expect(brushTooth(s, dirty, 0, now, L).state.dirt[dirty]).toBe(1);
    const half = brushTooth(s, dirty, L.scrub / 2, now, L);
    expect(half.state.dirt[dirty]).toBeCloseTo(0.5);
    expect(half.events).not.toContain('clean');
    const done = brushTooth(half.state, dirty, L.scrub, now, L);
    expect(done.state.dirt[dirty]).toBe(0);
    expect(done.events).toContain('clean');
    expect(done.state.cleaned).toBe(1);
    s = done.state;
    expect(teethPoints(s)).toBe(1);
  });

  it('kartáček odežene sedícího Kazíka – kaz se neudělá', () => {
    let s = newTeeth(L, 0, r0);
    s = tickTeeth(s, s.kazik.until, L, r0).state; // sedí
    const tooth = s.kazik.tooth;
    const r = brushTooth(s, tooth, 0, 100, L, r0);
    expect(r.events).toContain('shoo');
    expect(r.state.shooed).toBe(1);
    expect(r.state.kazik.tooth).not.toBe(tooth);
    expect(r.state.kazik.phase).toBe('run');
    expect(r.state.dirt[tooth]).toBe(0);
  });

  it('po posledním pokusu Kazík uteče; výhra až po vyčištění všech kazů', () => {
    let s = newTeeth(L, 0, r0);
    let now = 0;
    let events: string[] = [];
    for (let i = 0; i < L.goal; i++) {
      now = Math.max(now, s.kazik.until);
      s = tickTeeth(s, now, L, r0).state;
      now = s.kazik.until;
      const r = tickTeeth(s, now, L, r0);
      s = r.state;
      events = r.events;
    }
    expect(events).toContain('gone');
    expect(s.kazik.phase).toBe('gone');
    expect(s.made).toBe(L.goal);
    expect(s.won).toBe(false);
    // utekl – už nic nedělá
    expect(tickTeeth(s, now + 99999, L, r0).state).toBe(s);
    // vyčistit všechno
    let win = false;
    for (let i = 0; i < s.dirt.length; i++) {
      const r = brushTooth(s, i, 9999, now, L, r0);
      s = r.state;
      if (r.events.includes('win')) win = true;
    }
    expect(win).toBe(true);
    expect(s.won).toBe(true);
    expect(teethPoints(s)).toBe(L.goal);
  });

  it('když jsou poslední pokus odehnání a zoubky čisté, je hned výhra', () => {
    let s = newTeeth(L, 0, r0);
    s = { ...s, tries: L.goal - 1, shooed: L.goal - 1 };
    s = tickTeeth(s, s.kazik.until, L, r0).state;
    const r = brushTooth(s, s.kazik.tooth, 0, 0, L, r0);
    expect(r.events).toEqual(['shoo', 'gone', 'win']);
    expect(r.state.won).toBe(true);
  });

  it('nápověda: čekat → zvýraznit → ukázat, na nejšpinavější zoubek', () => {
    expect(hintStage(1000)).toBe(0);
    expect(hintStage(7000)).toBe(1);
    expect(hintStage(12000)).toBe(2);
    const s = { ...newTeeth(L, 0, r0), dirt: [0, 0.3, 1, 0, 0, 0] };
    expect(hintTooth(s)).toBe(2);
    expect(hintTooth(newTeeth(L, 0, r0))).toBe(-1);
  });
});
