import { useEffect, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import { IconClose, IconStar } from './Icons';

/** Obrázky na kartičkách (vlastní výběr – moře a piráti, bez strašidel). */
const SYMBOLS: Array<{ id: string; emoji: string }> = [
  { id: 'parrot', emoji: '🦜' },
  { id: 'anchor', emoji: '⚓' },
  { id: 'shell', emoji: '🐚' },
  { id: 'crab', emoji: '🦀' },
  { id: 'palm', emoji: '🌴' },
  { id: 'fish', emoji: '🐠' },
  { id: 'octopus', emoji: '🐙' },
  { id: 'whale', emoji: '🐳' },
  { id: 'boat', emoji: '⛵' },
  { id: 'turtle', emoji: '🐢' },
];

/** Tři úrovně: počet dvojic a počet sloupců mřížky. */
const LEVELS: Array<{ pairs: number; cols: number }> = [
  { pairs: 3, cols: 3 },
  { pairs: 4, cols: 4 },
  { pairs: 6, cols: 4 },
];

interface Card {
  key: number;
  id: string;
  emoji: string;
  open: boolean;
  matched: boolean;
}

function deal(pairs: number): Card[] {
  const pick = [...SYMBOLS].sort(() => Math.random() - 0.5).slice(0, pairs);
  const cards = [...pick, ...pick].map((s, i) => ({ key: i, id: s.id, emoji: s.emoji, open: false, matched: false }));
  return cards.sort(() => Math.random() - 0.5).map((c, i) => ({ ...c, key: i }));
}

/** Malý náhled úrovně: mřížka kartiček (víc kartiček = těžší). */
function LevelPic({ level }: { level: number }) {
  const { pairs, cols } = LEVELS[level];
  const n = pairs * 2;
  const rows = Math.ceil(n / cols);
  return (
    <svg viewBox="0 0 120 90" className="paint-level-pic" aria-hidden>
      <rect width="120" height="90" rx="12" fill="#f3f0ff" />
      {Array.from({ length: n }, (_, i) => {
        const w = 100 / cols;
        const h = 76 / rows;
        return <rect key={i} x={10 + (i % cols) * w + 2} y={7 + Math.floor(i / cols) * h + 2} width={w - 4} height={h - 4} rx="4" fill={i < 2 ? '#fff9db' : '#9775fa'} />;
      })}
    </svg>
  );
}

/** Pexeso kostlivce Kostíka: najdi dvě stejné kartičky. Bez časomíry, bez počítání tahů. */
export function MemoryGame({ game }: { game: GameController }) {
  const [level, setLevel] = useState<number | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const busy = useRef(false);
  const won = cards.length > 0 && cards.every((c) => c.matched);
  const reported = useRef(false);

  useEffect(() => {
    game.sayLine(CS.memory.pick, true);
  }, [game]);

  useEffect(() => {
    if (won && !reported.current) {
      reported.current = true;
      window.setTimeout(() => game.npcGameDone('skeleton'), 400);
    }
  }, [won, game]);

  const start = (l: number) => {
    reported.current = false;
    busy.current = false;
    game.playSfx('click');
    setLevel(l);
    setCards(deal(LEVELS[l].pairs));
    game.sayLine(CS.memory.hint);
  };

  const flip = (card: Card) => {
    if (busy.current || card.open || card.matched) return;
    game.playSfx('click');
    const open = cards.filter((c) => c.open && !c.matched);
    const next = cards.map((c) => (c.key === card.key ? { ...c, open: true } : c));
    setCards(next);
    if (open.length !== 1) return;
    const first = open[0];
    if (first.id === card.id) {
      // dvojice – zůstane otočená
      game.playSfx('collect');
      game.sayLine(`${CS.memory.names[card.id] ?? ''}! ${CS.memory.pair[Math.floor(Math.random() * CS.memory.pair.length)]}`);
      setCards(next.map((c) => (c.id === card.id ? { ...c, matched: true } : c)));
      return;
    }
    // nejsou stejné – chvíli se ukážou a zase se otočí (žádný trest)
    busy.current = true;
    game.playSfx('soft');
    window.setTimeout(() => {
      game.sayLine(CS.memory.again);
      setCards((cs) => cs.map((c) => (c.matched ? c : { ...c, open: false })));
      busy.current = false;
    }, 1100);
  };

  const cols = level === null ? 4 : LEVELS[level].cols;
  const rows = level === null ? 2 : Math.ceil((LEVELS[level].pairs * 2) / cols);

  return (
    <div className="overlay dim">
      <div className="card memory-card">
        <button className="round-btn ghost close" aria-label={CS.ui.close} onClick={() => game.closeOverlay()}>
          <IconClose />
        </button>
        <div className="puzzle-head" aria-hidden>
          🦴🃏
        </div>
        {level === null ? (
          <div className="sling-levels">
            {LEVELS.map((_, i) => (
              <button key={i} className="sling-level" data-level={i + 1} aria-label={CS.memory.levels[i]} onClick={() => start(i)}>
                <LevelPic level={i} />
                <span className="sling-level-stars" aria-hidden>
                  {Array.from({ length: i + 1 }, (_, k) => (
                    <IconStar key={k} width="28" height="28" />
                  ))}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="memory-grid" data-level={level + 1} style={{ gridTemplateColumns: `repeat(${cols}, minmax(56px, 1fr))`, ['--rows' as string]: rows }}>
            {cards.map((c) => (
              <button
                key={c.key}
                className={`memory-tile ${c.open || c.matched ? 'open' : ''} ${c.matched ? 'matched' : ''}`}
                data-symbol={c.id}
                aria-label={c.open || c.matched ? CS.memory.names[c.id] : '?'}
                onClick={() => flip(c)}
              >
                <span className="memory-face">{c.open || c.matched ? c.emoji : ''}</span>
              </button>
            ))}
          </div>
        )}
        <div className="success-actions">
          {level !== null && (
            <button
              className="go-btn secondary"
              aria-label={CS.memory.other}
              onClick={() => {
                game.playSfx('click');
                setLevel(null);
                setCards([]);
              }}
            >
              🃏
            </button>
          )}
          {level !== null && (
            <button className="go-btn secondary" aria-label={CS.sling.again} onClick={() => start(level)}>
              🔄
            </button>
          )}
          {won && (
            <>
              <span className="sling-won" aria-hidden>
                <IconStar width="56" height="56" />
                <IconStar width="56" height="56" />
                <IconStar width="56" height="56" />
              </span>
              <button className="go-btn sling-done" aria-label={CS.sling.done} onClick={() => game.closeOverlay()}>
                ✔
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
