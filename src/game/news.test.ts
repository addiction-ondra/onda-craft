import { describe, expect, it } from 'vitest';
import { markNewsShown, NEWS, NEWS_MAX, NEWS_SHOWS, newsToShow, parseNewsSeen, type NewsItem } from './news';
import { WORLDS } from './worlds';

const items: NewsItem[] = [
  { id: 'a', world: 'ice', npcs: ['devil'] },
  { id: 'b', world: 'island', npcs: ['toothFairy'] },
  { id: 'c', world: 'pirate', npcs: ['pirate'] },
];

describe('novinky (nové postavy)', () => {
  it('ukáže nejnovější novinky, nejvýš dvě najednou', () => {
    expect(newsToShow({}, items).map((n) => n.id)).toEqual(['c', 'b']);
    expect(NEWS_MAX).toBe(2);
  });

  it('každá novinka se ukáže při prvních 5 spuštěních, pak už ne', () => {
    let seen = {};
    for (let i = 0; i < NEWS_SHOWS; i++) {
      const show = newsToShow(seen, items.slice(0, 1));
      expect(show).toHaveLength(1);
      seen = markNewsShown(seen, show);
    }
    expect(newsToShow(seen, items.slice(0, 1))).toHaveLength(0);
  });

  it('starší novinka přijde na řadu, když nová už dost svítila', () => {
    const seen = { c: NEWS_SHOWS, b: NEWS_SHOWS };
    expect(newsToShow(seen, items).map((n) => n.id)).toEqual(['a']);
  });

  it('poškozená data = nic neviděno', () => {
    expect(parseNewsSeen(null)).toEqual({});
    expect(parseNewsSeen('{')).toEqual({});
    expect(parseNewsSeen('[1]')).toEqual({});
    expect(parseNewsSeen('{"a":2,"b":"x","c":-1}')).toEqual({ a: 2 });
  });

  it('každá postava z novinek opravdu stojí v uvedeném světě', () => {
    const ids = new Set<string>();
    for (const n of NEWS) {
      expect(ids.has(n.id)).toBe(false);
      ids.add(n.id);
      const kinds = WORLDS[n.world].npcs.map((x) => x.kind);
      for (const k of n.npcs) expect(kinds).toContain(k);
    }
  });
});
