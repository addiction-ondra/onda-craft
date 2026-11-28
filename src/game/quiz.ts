import type { BlockType } from './blocks';
import type { WorldId } from './worlds';

/**
 * Úkoly z beden s otazníkem. Jen data – zobrazení je v ui/QuizOverlay.tsx,
 * texty a hlas v i18n/cs.ts. Vždy 3 možnosti, právě jedna správná.
 */
export type QuizKind = 'count' | 'color' | 'shape' | 'letter' | 'pick';
export const QUIZ_KINDS: QuizKind[] = ['count', 'color', 'shape', 'letter', 'pick'];

export const COUNT_ITEMS = [
  'apple',
  'star',
  'fish',
  'flower',
  'balloon',
  'snowflake',
  'penguin',
  'mitten',
  'snowman',
  'coin',
  'parrot',
  'shell',
  'crab',
] as const;
export type CountItem = (typeof COUNT_ITEMS)[number];

/**
 * Úkoly se liší podle světa: co se počítá, jaké barvy (podle palety světa)
 * a jedna „světová“ otázka (pick): ostrov – kdo dělá jaký zvuk, Ledové
 * království – co patří do zimy, Pirátský ostrov – kdo bydlí v moři.
 */
export const WORLD_QUIZ: Record<WorldId, { items: CountItem[]; colors: BlockType[]; pick: PickTopic }> = {
  island: { items: ['apple', 'star', 'fish', 'flower', 'balloon'], colors: ['red', 'blue', 'sand', 'grass', 'wood', 'stone'], pick: 'sound' },
  ice: { items: ['snowflake', 'penguin', 'mitten', 'snowman', 'star'], colors: ['ice', 'snow', 'stone', 'wood', 'red', 'blue'], pick: 'winter' },
  pirate: { items: ['coin', 'parrot', 'shell', 'crab', 'fish'], colors: ['red', 'sand', 'blue', 'wood', 'stone', 'grass'], pick: 'sea' },
};

export type PickTopic = 'sound' | 'winter' | 'sea';
/** Světová otázka: správné odpovědi a „jiné“ (ze kterých se berou nesprávné možnosti). */
export const PICK_TOPICS: Record<PickTopic, { right: string[]; other: string[] }> = {
  sound: { right: ['sheep', 'cow', 'dog', 'cat', 'duck', 'chick'], other: ['sheep', 'cow', 'dog', 'cat', 'duck', 'chick'] },
  winter: { right: ['mitten', 'scarf', 'sled', 'snowman', 'skates'], other: ['sunglasses', 'swimsuit', 'icecream', 'shorts', 'bucket'] },
  sea: { right: ['fish', 'octopus', 'crab', 'whale', 'turtle'], other: ['cow', 'horse', 'pig', 'chick', 'rabbit'] },
};

/** Barvy pro starší volání bez světa. */
export const QUIZ_COLORS: BlockType[] = WORLD_QUIZ.island.colors;

export const SHAPES = ['circle', 'square', 'triangle', 'star', 'heart'] as const;
export type Shape = (typeof SHAPES)[number];

/** Písmena s obrázkovým slovem, které dítě zná. */
export const LETTERS = ['O', 'L', 'F', 'M', 'T', 'A', 'P', 'K'] as const;
export type Letter = (typeof LETTERS)[number];

export interface Quiz {
  kind: QuizKind;
  /** Správná odpověď (číslo jako text, barva, tvar nebo písmeno). */
  answer: string;
  /** 3 možnosti v náhodném pořadí. */
  options: string[];
  /** U počítání: co se počítá. */
  item?: CountItem;
  /** U světové otázky: téma. */
  topic?: PickTopic;
}

const pick = <T>(arr: readonly T[], rng: () => number): T => arr[Math.floor(rng() * arr.length)];

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Správná odpověď + 2 jiné, zamíchané. */
function withDistractors(answer: string, pool: readonly string[], rng: () => number): string[] {
  const others = shuffle(
    pool.filter((p) => p !== answer),
    rng,
  ).slice(0, 2);
  return shuffle([answer, ...others], rng);
}

/** Vytvoří úkol. Druh se střídá podle `index` (bedny po sobě dají různé úkoly). */
export function generateQuiz(index: number, rng: () => number = Math.random, world: WorldId = 'island'): Quiz {
  const kind = QUIZ_KINDS[((index % QUIZ_KINDS.length) + QUIZ_KINDS.length) % QUIZ_KINDS.length];
  const w = WORLD_QUIZ[world];
  switch (kind) {
    case 'count': {
      // Počítání do 5 – pro předškoláka přiměřené.
      const n = 1 + Math.floor(rng() * 5);
      const pool = ['1', '2', '3', '4', '5', '6'];
      return { kind, answer: String(n), options: withDistractors(String(n), pool, rng), item: pick(w.items, rng) };
    }
    case 'color': {
      const answer = pick(w.colors, rng);
      return { kind, answer, options: withDistractors(answer, w.colors, rng) };
    }
    case 'shape': {
      const answer = pick(SHAPES, rng);
      return { kind, answer, options: withDistractors(answer, SHAPES, rng) };
    }
    case 'letter': {
      const answer = pick(LETTERS, rng);
      return { kind, answer, options: withDistractors(answer, LETTERS, rng) };
    }
    case 'pick': {
      const t = PICK_TOPICS[w.pick];
      const answer = pick(t.right, rng);
      const wrong = shuffle(
        t.other.filter((o) => o !== answer),
        rng,
      ).slice(0, 2);
      return { kind, answer, options: shuffle([answer, ...wrong], rng), topic: w.pick };
    }
  }
}

export const isCorrect = (q: Quiz, option: string): boolean => q.answer === option;

/** Krátký „otisk“ úkolu – podle něj se pozná opakování. */
export const quizKey = (q: Quiz): string => `${q.kind}:${q.answer}:${q.item ?? q.topic ?? ''}`;

/**
 * Nový úkol, který není mezi nedávnými (`recent` = otisky posledních úkolů).
 * Druh se střídá podle `index`, odpověď se losuje, dokud není nová.
 */
export function generateFreshQuiz(index: number, recent: string[], rng: () => number = Math.random, world: WorldId = 'island'): Quiz {
  let q = generateQuiz(index, rng, world);
  for (let i = 0; i < 30 && recent.includes(quizKey(q)); i++) q = generateQuiz(index, rng, world);
  return q;
}
