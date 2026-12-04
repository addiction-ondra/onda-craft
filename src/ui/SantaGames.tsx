import { useEffect, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import { IconClose } from './Icons';
import { SleighFixGame } from './SleighFixGame';
import { SleighRaceGame } from './SleighRaceGame';
import { XylophoneGame } from './XylophoneGame';

export type SantaGame = 'fix' | 'race' | 'xylo';
const GAMES: SantaGame[] = ['fix', 'race', 'xylo'];

/** Malý xylofon jako obrázek na tlačítku. */
export function XyloIcon() {
  const colors = ['#e03131', '#f76707', '#fcc419', '#40c057', '#1c7ed6'];
  return (
    <svg viewBox="0 0 100 80" className="santa-pick-svg" aria-hidden>
      <rect x="6" y="22" width="88" height="6" rx="3" fill="#8b5a2b" />
      <rect x="6" y="56" width="88" height="6" rx="3" fill="#8b5a2b" />
      {colors.map((c, i) => (
        <rect key={c} x={10 + i * 17} y={10 + i * 3} width="13" height={60 - i * 6} rx="3" fill={c} />
      ))}
      <path d="M70 6 L92 30" stroke="#8b5a2b" strokeWidth="4" strokeLinecap="round" />
      <circle cx="68" cy="4" r="6" fill="#f8f9fa" stroke="#adb5bd" strokeWidth="2" />
    </svg>
  );
}

const PICS: Record<SantaGame, () => React.ReactElement> = {
  fix: () => (
    <span className="santa-pick-emoji" aria-hidden>
      🛷🔧
    </span>
  ),
  race: () => (
    <span className="santa-pick-emoji" aria-hidden>
      🛷🏁
    </span>
  ),
  xylo: () => <XyloIcon />,
};

/**
 * „Pomoz Santovi“ – Santa Claus na Pirátském ostrově. Nejdřív výběr ze tří her obrázkem:
 * oprav saně, závod na saních, xylofon (Rolničky). Každá hra má ✖, 🔄 a po výhře velké ✔.
 */
export function SantaGames({ game }: { game: GameController }) {
  const [which, setWhich] = useState<SantaGame | null>(null);
  useEffect(() => {
    game.sayLine(CS.santa.pick, true);
  }, [game]);
  const choose = (g: SantaGame) => {
    game.playSfx('jingle');
    setWhich(g);
  };
  const back = () => {
    setWhich(null);
    game.sayLine(CS.santa.pick);
  };
  return (
    <div className="overlay dim">
      <div className={`card sling-card santa-card ${which ? `santa-${which}` : ''}`} data-santa={which ?? 'pick'}>
        <button className="round-btn ghost close" aria-label={CS.ui.close} onClick={() => game.closeOverlay()}>
          <IconClose />
        </button>
        <div className="puzzle-head" aria-hidden>
          🎅
        </div>
        {which === null && (
          <div className="sling-levels santa-picker">
            {GAMES.map((g, i) => {
              const Pic = PICS[g];
              return (
                <button key={g} className="sling-level santa-pick" data-game={g} aria-label={CS.santa.games[i]} onClick={() => choose(g)}>
                  <Pic />
                </button>
              );
            })}
          </div>
        )}
        {which === 'fix' && <SleighFixGame game={game} onOther={back} />}
        {which === 'race' && <SleighRaceGame game={game} onOther={back} />}
        {which === 'xylo' && <XylophoneGame game={game} onOther={back} />}
      </div>
    </div>
  );
}
