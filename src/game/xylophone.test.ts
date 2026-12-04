import { describe, expect, it } from 'vitest';
import { BARS, newXylo, nextBar, phraseTiming, SONG, songTiming, tapBar } from './xylophone';

describe('Santův xylofon', () => {
  it('písnička používá jen prvních 5 destiček a začíná třikrát E', () => {
    const all = SONG.flat().map(([b]) => b);
    expect(Math.max(...all)).toBeLessThan(5);
    expect(SONG[0].slice(0, 3).map(([b]) => BARS[b].name)).toEqual(['E', 'E', 'E']);
    expect(SONG.length).toBe(4);
  });

  it('svítící destička posouvá dál, jiná jen zahraje (bez trestu)', () => {
    let s = newXylo();
    expect(nextBar(s)).toBe(2);
    const w = tapBar(s, 0);
    expect(w.result).toBe('other');
    expect(w.state.idx).toBe(0);
    expect(w.state.wrong).toBe(1);
    s = tapBar(w.state, 2).state;
    expect(s.idx).toBe(1);
    expect(s.wrong).toBe(0);
  });

  it('celá písnička: kousky za sebou, na konci „song“', () => {
    let s = newXylo();
    const results: string[] = [];
    while (!s.done) {
      const r = tapBar(s, nextBar(s)!);
      results.push(r.result);
      s = r.state;
    }
    expect(results.filter((r) => r === 'phrase')).toHaveLength(SONG.length - 1);
    expect(results[results.length - 1]).toBe('song');
    expect(results).toHaveLength(SONG.flat().length);
    expect(nextBar(s)).toBeNull();
    expect(tapBar(s, 2).result).toBe('other');
  });

  it('časování předehrávky jde po sobě', () => {
    const t = phraseTiming(1);
    for (let i = 1; i < t.length; i++) expect(t[i][1]).toBe(t[i - 1][1] + t[i - 1][2]);
    expect(songTiming()).toHaveLength(SONG.flat().length);
  });
});
