import { describe, expect, it } from 'vitest';
import { dayStart, isAvailable, SANTA_FROM } from './dates';
import { NEWS, newsToShow } from './news';
import { WORLDS } from './worlds';

describe('věci od určitého dne', () => {
  it('Santa Klaus je vidět až od 6. 12. 2026 (od půlnoci místního času)', () => {
    expect(isAvailable({ from: SANTA_FROM }, new Date(2026, 11, 5, 23, 59))).toBe(false);
    expect(isAvailable({ from: SANTA_FROM }, new Date(2026, 11, 6, 0, 0))).toBe(true);
    expect(isAvailable({}, new Date(2000, 0, 1))).toBe(true);
    expect(dayStart('nesmysl').getTime()).toBe(0);
  });

  it('Santa, saně, sobi i novinka mají stejné datum', () => {
    const p = WORLDS.pirate;
    expect(p.npcs.find((n) => n.kind === 'santa')?.from).toBe(SANTA_FROM);
    expect(p.props?.find((n) => n.kind === 'sleigh')?.from).toBe(SANTA_FROM);
    expect(p.animals.filter((a) => a.kind.startsWith('reindeer')).every((a) => a.from === SANTA_FROM)).toBe(true);
    expect(NEWS.find((n) => n.id === 'santa')?.from).toBe(SANTA_FROM);
    // Frený a ostatní postavy jsou vidět vždycky
    expect(p.animals.find((a) => a.kind === 'dog')?.from).toBeUndefined();
  });

  it('okno s novinkami: Santa se ukáže až od 6. 12.', () => {
    expect(newsToShow({}, NEWS, new Date(2026, 11, 4)).map((n) => n.id)).not.toContain('santa');
    expect(newsToShow({}, NEWS, new Date(2026, 11, 6, 8)).map((n) => n.id)).toContain('santa');
  });
});
