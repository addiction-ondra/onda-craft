import { describe, expect, it } from 'vitest';
import { generateQuiz, PICK_TOPICS, WORLD_QUIZ } from './quiz';
import { WORLD_IDS } from './worlds';
import { CS, setLanguage } from '../i18n/cs';

const seeded = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296), s / 4294967296);
};

describe('úkoly z beden podle světa', () => {
  it('počítání, barvy a světová otázka odpovídají světu', () => {
    for (const w of WORLD_IDS) {
      const rng = seeded(7);
      for (let i = 0; i < 60; i++) {
        const q = generateQuiz(i, rng, w);
        expect(q.options).toHaveLength(3);
        expect(q.options).toContain(q.answer);
        if (q.kind === 'count') expect(WORLD_QUIZ[w].items).toContain(q.item);
        if (q.kind === 'color') for (const o of q.options) expect(WORLD_QUIZ[w].colors).toContain(o);
        if (q.kind === 'pick') {
          expect(q.topic).toBe(WORLD_QUIZ[w].pick);
          expect(PICK_TOPICS[q.topic!].right).toContain(q.answer);
          expect(new Set(q.options).size).toBe(3);
        }
      }
    }
  });

  it('ke všem obrázkům a hlasům jsou texty (česky i anglicky)', () => {
    for (const lang of ['cs', 'en'] as const) {
      setLanguage(lang);
      for (const w of WORLD_IDS) {
        for (const it of WORLD_QUIZ[w].items) {
          expect(CS.quiz.count[it], `${lang} ${it}`).toBeTruthy();
          expect(CS.quiz.countEmoji[it]).toBeTruthy();
        }
        for (const c of WORLD_QUIZ[w].colors) expect(CS.quiz.colorNames[c], `${lang} ${c}`).toBeTruthy();
      }
      for (const t of Object.values(PICK_TOPICS))
        for (const o of [...t.right, ...t.other]) {
          expect(CS.quiz.pickEmoji[o], o).toBeTruthy();
          expect(CS.quiz.pickNames[o], `${lang} ${o}`).toBeTruthy();
        }
      for (const s of PICK_TOPICS.sound.right) expect(CS.quiz.sounds[s]).toBeTruthy();
      expect(CS.meetIce.length).toBeGreaterThanOrEqual(6);
      expect(CS.meetPirate.length).toBeGreaterThanOrEqual(6);
    }
    setLanguage('cs');
  });
});
