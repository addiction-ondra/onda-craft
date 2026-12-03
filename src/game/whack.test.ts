import { describe, expect, it } from 'vitest';
import { hitWhack, newWhack, pickWho, scoreAfter, tickWhack, WHACK_GOAL, WHACK_LEVELS, type WhackState } from './whack';

const seq = (...vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

describe('čertíci ve sněhu (bouchni krtka)', () => {
  it('čertík přidá hvězdičku, anděl jednu vezme (ne pod nulu), Mikuláš vrátí na nulu', () => {
    expect(scoreAfter(3, 'devil')).toBe(4);
    expect(scoreAfter(WHACK_GOAL, 'devil')).toBe(WHACK_GOAL);
    expect(scoreAfter(3, 'angel')).toBe(2);
    expect(scoreAfter(0, 'angel')).toBe(0);
    expect(scoreAfter(9, 'nicholas')).toBe(0);
  });

  it('tři úrovně: těžší = rychlejší a víc postav najednou', () => {
    expect(WHACK_LEVELS).toHaveLength(3);
    for (let i = 1; i < 3; i++) {
      expect(WHACK_LEVELS[i].showMs).toBeLessThan(WHACK_LEVELS[i - 1].showMs);
      expect(WHACK_LEVELS[i].maxUp).toBeGreaterThanOrEqual(WHACK_LEVELS[i - 1].maxUp);
    }
    // čertík vykukuje aspoň tak často jako anděl a Mikuláš dohromady
    for (const l of WHACK_LEVELS) expect(l.weights.devil).toBeGreaterThanOrEqual(l.weights.angel + l.weights.nicholas);
  });

  it('pickWho podle vah', () => {
    const l = WHACK_LEVELS[0];
    expect(pickWho(l, () => 0)).toBe('devil');
    expect(pickWho(l, () => 0.75)).toBe('angel');
    expect(pickWho(l, () => 0.99)).toBe('nicholas');
  });

  it('první vykouknutí je čertík, postava po čase zaleze, víc než maxUp jich nevykoukne', () => {
    const l = WHACK_LEVELS[0];
    let s = newWhack(0);
    s = tickWhack(s, 100, l, () => 0.99);
    expect(s.moles).toHaveLength(0);
    s = tickWhack(s, 1000, l, () => 0.99);
    expect(s.moles).toHaveLength(1);
    expect(s.moles[0].who).toBe('devil');
    s = tickWhack(s, 2600, l, () => 0.99); // pořád vidět, maxUp = 1 → nikdo další
    expect(s.moles).toHaveLength(1);
    s = tickWhack(s, 1000 + l.showMs + 1, l, () => 0.99);
    expect(s.moles.every((m) => m.id !== 1)).toBe(true);
  });

  it('postavy se nikdy nepotkají v jedné díře', () => {
    const l = WHACK_LEVELS[2];
    let s: WhackState = newWhack(0);
    const rnd = seq(0.1, 0.5, 0.9, 0.3, 0.7);
    for (let t = 0; t < 20000; t += 50) {
      s = tickWhack(s, t, l, rnd);
      const holes = s.moles.map((m) => m.hole);
      expect(new Set(holes).size).toBe(holes.length);
      expect(s.moles.filter((m) => !m.hit).length).toBeLessThanOrEqual(l.maxUp);
    }
  });

  it('ťuknutí: trefa čertíka, prázdná díra nic, 10 čertíků = výhra', () => {
    let s: WhackState = { ...newWhack(0), moles: [{ id: 1, hole: 2, who: 'devil', until: 5000, hit: false }] };
    expect(hitWhack(s, 0, 100).who).toBeNull();
    const r = hitWhack(s, 2, 100);
    expect(r.who).toBe('devil');
    expect(r.state.score).toBe(1);
    // podruhé stejnou postavu trefit nejde
    expect(hitWhack(r.state, 2, 150).who).toBeNull();
    s = { ...r.state, score: WHACK_GOAL - 1, moles: [{ id: 2, hole: 4, who: 'devil', until: 5000, hit: false }, { id: 3, hole: 5, who: 'angel', until: 5000, hit: false }] };
    const w = hitWhack(s, 4, 200);
    expect(w.state.won).toBe(true);
    expect(w.state.moles.every((m) => m.hit)).toBe(true);
    // po výhře už nikdo nevykoukne
    expect(tickWhack(w.state, 99999, WHACK_LEVELS[0]).moles).toHaveLength(0);
  });

  it('Mikuláš vrátí hru na nulu, anděl vezme jednu', () => {
    const base = { ...newWhack(0), score: 6 };
    const a = hitWhack({ ...base, moles: [{ id: 1, hole: 0, who: 'angel', until: 900, hit: false }] }, 0, 10);
    expect(a.state.score).toBe(5);
    const n = hitWhack({ ...base, moles: [{ id: 1, hole: 0, who: 'nicholas', until: 900, hit: false }] }, 0, 10);
    expect(n.state.score).toBe(0);
    expect(n.state.won).toBe(false);
  });
});
