import { describe, expect, it } from 'vitest';
import { dropPart, hintPart, newFix, PARTS, SNAP } from './sleighFix';

describe('Oprav Santovi saně', () => {
  it('díl puštěný kousek vedle obrysu zapadne na místo', () => {
    const p = PARTS[0];
    const r = dropPart(newFix(), p.id, p.slot.x + SNAP * 0.6, p.slot.y - 20);
    expect(r.result).toBe('placed');
    expect(r.state.placed).toEqual([p.id]);
  });

  it('díl u cizího obrysu se vrátí (jen rada), mimo saně se tiše vrátí', () => {
    const s = newFix();
    const lantern = PARTS.find((p) => p.id === 'lantern')!;
    const r = dropPart(s, 'runners', lantern.slot.x, lantern.slot.y);
    expect(r.result).toBe('wrong');
    expect(r.state).toBe(s);
    expect(dropPart(s, 'runners', 5, 5).result).toBe('miss');
  });

  it('obrysy jsou od sebe dost daleko, ať se díly nepletou', () => {
    for (const a of PARTS)
      for (const b of PARTS) if (a !== b) expect(Math.hypot(a.slot.x - b.slot.x, a.slot.y - b.slot.y)).toBeGreaterThan(SNAP * 0.75);
  });

  it('všech šest dílů = saně jsou opravené; nápověda ukazuje další díl', () => {
    let s = newFix();
    for (const p of PARTS) {
      expect(hintPart(s)?.id).toBe(p.id);
      s = dropPart(s, p.id, p.slot.x, p.slot.y).state;
    }
    expect(s.done).toBe(true);
    expect(hintPart(s)).toBeNull();
    expect(dropPart(s, 'sack', 0, 0).result).toBe('miss');
  });
});
