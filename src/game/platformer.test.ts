import { describe, expect, it } from 'vitest';
import { HERO_H, LEVEL, newPlay, stepPlay } from './platformer';

describe('Duhová cesta', () => {
  it('jen chůze doprava: do vody, jemně zpátky na břeh (bez trestu)', () => {
    const s = newPlay();
    for (let i = 0; i < 400; i++) stepPlay(s, { left: false, right: true, jump: false }, 1 / 60);
    expect(s.splashes).toBeGreaterThan(0);
    expect(s.won).toBe(false);
    expect(s.hero.x).toBeLessThan(LEVEL.ground[1].x0);
  });

  it('chůze doprava a skákání: dojde do cíle a posbírá hvězdičky', () => {
    const s = newPlay();
    let t = 0;
    for (let i = 0; i < 60 * 40 && !s.won; i++) {
      t += 1 / 60;
      stepPlay(s, { left: false, right: true, jump: Math.floor(t * 3) % 2 === 0 }, 1 / 60);
    }
    expect(s.won).toBe(true);
    expect(s.stars.filter(Boolean).length).toBeGreaterThan(3);
  });

  it('na plošinku se dá vyskočit ze země', () => {
    const s = newPlay();
    s.hero.x = LEVEL.platforms[0].x + 20;
    s.hero.safeX = s.hero.x;
    stepPlay(s, { left: false, right: false, jump: true }, 1 / 60);
    for (let i = 0; i < 40; i++) stepPlay(s, { left: false, right: false, jump: false }, 1 / 60);
    expect(s.hero.y + HERO_H).toBe(LEVEL.platforms[0].y);
  });
});
