import { useEffect, useRef, useState, type ReactElement } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import { hitWhack, newWhack, tickWhack, WHACK_GOAL, WHACK_LEVELS, type Who, type WhackState } from '../game/whack';
import { IconClose, IconStar } from './Icons';

/**
 * „Čertíci ve sněhu“ (čertík, Mikuláš a anděl v Ledovém království) – hra ve stylu bouchni krtka.
 * Ťukni na čertíka (+1 hvězdička). Anděla nech (ťuknutí = −1), Mikuláše nech (ťuknutí = znovu od nuly).
 * 10 hvězdiček = výhra. Žádná časomíra ani prohra – hra prostě běží dál.
 */

/** Veselý chlupatý čertík s růžky a vyplazeným jazýčkem. */
export function DevilPic() {
  return (
    <svg viewBox="0 0 100 100" className="whack-pic" aria-hidden>
      <path d="M30 22 L24 4 L40 16 Z" fill="#f1e3c6" />
      <path d="M70 22 L76 4 L60 16 Z" fill="#f1e3c6" />
      <circle cx="50" cy="48" r="34" fill="#4a3426" />
      <ellipse cx="50" cy="54" rx="24" ry="22" fill="#e8a07a" />
      <circle cx="41" cy="48" r="5" fill="#1b1b1b" />
      <circle cx="59" cy="48" r="5" fill="#1b1b1b" />
      <circle cx="42.5" cy="46.5" r="1.6" fill="#fff" />
      <circle cx="60.5" cy="46.5" r="1.6" fill="#fff" />
      <circle cx="33" cy="58" r="4" fill="#ff8787" />
      <circle cx="67" cy="58" r="4" fill="#ff8787" />
      <path d="M40 62 Q50 72 60 62" stroke="#7a1f1f" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M50 66 q6 0 6 8 q-6 4 -8 -2 z" fill="#e64980" />
      <rect x="22" y="80" width="56" height="20" rx="8" fill="#4a3426" />
    </svg>
  );
}

/** Mikuláš s vysokou čepicí, bílým vousem a zlatou berlou. */
export function NicholasPic() {
  return (
    <svg viewBox="0 0 100 100" className="whack-pic" aria-hidden>
      <path d="M86 98 L86 24 q0 -12 -10 -12 q-8 0 -8 8" stroke="#fab005" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M32 34 L36 6 Q50 -2 64 6 L68 34 Z" fill="#f8f9fa" stroke="#fab005" strokeWidth="2" />
      <rect x="47" y="10" width="6" height="20" fill="#fab005" />
      <rect x="41" y="16" width="18" height="6" fill="#fab005" />
      <rect x="30" y="32" width="40" height="6" rx="2" fill="#fab005" />
      <ellipse cx="50" cy="52" rx="20" ry="16" fill="#f6c9a3" />
      <circle cx="43" cy="49" r="3.6" fill="#1b1b1b" />
      <circle cx="57" cy="49" r="3.6" fill="#1b1b1b" />
      <path d="M30 56 Q50 98 70 56 Q60 66 50 64 Q40 66 30 56 Z" fill="#f8f9fa" stroke="#dee2e6" strokeWidth="1.5" />
      <path d="M40 60 Q50 54 60 60" stroke="#f8f9fa" strokeWidth="6" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="56" r="3.5" fill="#ff8787" />
      <rect x="18" y="84" width="64" height="16" rx="7" fill="#c92a2a" />
    </svg>
  );
}

/** Anděl se svatozáří, zlatými vlásky a křídly. */
export function AngelPic() {
  return (
    <svg viewBox="0 0 100 100" className="whack-pic" aria-hidden>
      <path d="M26 60 Q2 50 8 80 Q18 74 30 76 Z" fill="#e7f5ff" stroke="#a5d8ff" strokeWidth="2" />
      <path d="M74 60 Q98 50 92 80 Q82 74 70 76 Z" fill="#e7f5ff" stroke="#a5d8ff" strokeWidth="2" />
      <ellipse cx="50" cy="12" rx="17" ry="5" fill="none" stroke="#ffd43b" strokeWidth="4" />
      <circle cx="50" cy="44" r="25" fill="#f5d76e" />
      <ellipse cx="50" cy="49" rx="19" ry="18" fill="#f6c9a3" />
      <circle cx="43" cy="47" r="3.6" fill="#1b1b1b" />
      <circle cx="57" cy="47" r="3.6" fill="#1b1b1b" />
      <circle cx="37" cy="55" r="3.5" fill="#ff8787" />
      <circle cx="63" cy="55" r="3.5" fill="#ff8787" />
      <path d="M44 58 Q50 63 56 58" stroke="#c92a2a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M28 100 L36 70 L64 70 L72 100 Z" fill="#f8f9fa" stroke="#dee2e6" strokeWidth="1.5" />
      <rect x="34" y="76" width="32" height="5" fill="#74c0fc" />
    </svg>
  );
}

const PIC: Record<Who, () => ReactElement> = { devil: DevilPic, angel: AngelPic, nicholas: NicholasPic };
const BADGE: Record<Who, string> = { devil: '+1', angel: '−1', nicholas: '0' };

/** Náhled úrovně: počet děr a čertíci (víc čertíků = rychlejší). */
function LevelPic({ level }: { level: number }) {
  const { holes, cols } = WHACK_LEVELS[level];
  const rows = Math.ceil(holes / cols);
  const ups = new Set(level === 0 ? [1] : level === 1 ? [0, 5] : [0, 4, 8]);
  return (
    <svg viewBox="0 0 120 90" className="paint-level-pic" aria-hidden>
      <rect width="120" height="90" rx="12" fill="#e7f5ff" />
      {Array.from({ length: holes }, (_, i) => {
        const cx = 20 + (i % cols) * 40;
        const cy = (rows === 2 ? 32 : 20) + Math.floor(i / cols) * (rows === 2 ? 34 : 26);
        return (
          <g key={i}>
            <ellipse cx={cx} cy={cy + 6} rx="15" ry="6" fill="#495057" />
            {ups.has(i) && (
              <>
                <circle cx={cx} cy={cy - 2} r="9" fill="#4a3426" />
                <circle cx={cx} cy={cy} r="5.5" fill="#e8a07a" />
                <path d={`M${cx - 7} ${cy - 8} l-2 -6 l5 4 z M${cx + 7} ${cy - 8} l2 -6 l-5 4 z`} fill="#f1e3c6" />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function WhackGame({ game }: { game: GameController }) {
  const [level, setLevel] = useState<number | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    game.sayLine(CS.whack.pick, true);
  }, [game]);

  const start = (l: number) => {
    game.playSfx('click');
    game.sayLine(CS.whack.hint);
    setLevel(l);
    setRound((r) => r + 1);
  };

  return (
    <div className="overlay dim">
      <div className="card whack-card">
        <button className="round-btn ghost close" aria-label={CS.ui.close} onClick={() => game.closeOverlay()}>
          <IconClose />
        </button>
        <div className="whack-head" aria-hidden>
          <DevilPic />
          <NicholasPic />
          <AngelPic />
        </div>
        {level === null ? (
          <div className="sling-levels">
            {WHACK_LEVELS.map((_, i) => (
              <button key={i} className="sling-level" data-level={i + 1} aria-label={CS.whack.levels[i]} onClick={() => start(i)}>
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
          <Board
            key={round}
            game={game}
            level={level}
            onOther={() => {
              game.playSfx('click');
              setLevel(null);
            }}
            onAgain={() => start(level)}
          />
        )}
      </div>
    </div>
  );
}

function Board({ game, level, onOther, onAgain }: { game: GameController; level: number; onOther: () => void; onAgain: () => void }) {
  const lv = WHACK_LEVELS[level];
  const rows = Math.ceil(lv.holes / lv.cols);
  const [s, setS] = useState<WhackState>(() => newWhack(performance.now()));
  const stateRef = useRef(s);
  stateRef.current = s;
  const reported = useRef(false);
  const hits = useRef(0);

  // čas běží: postavy vykukují a zalézají
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 60) return;
      last = t;
      const next = tickWhack(stateRef.current, t, lv);
      if (next !== stateRef.current) {
        stateRef.current = next;
        setS(next);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [lv]);

  useEffect(() => {
    if (s.won && !reported.current) {
      reported.current = true;
      window.setTimeout(() => game.npcGameDone('nicholas'), 500);
    }
  }, [s.won, game]);

  const tap = (hole: number) => {
    const r = hitWhack(stateRef.current, hole, performance.now());
    if (!r.who) return;
    stateRef.current = r.state;
    setS(r.state);
    if (r.who === 'devil') {
      game.playSfx('collect');
      hits.current++;
      if (r.state.won) return;
      if (r.state.score === WHACK_GOAL - 2) game.sayLine(CS.whack.almost);
      else if (hits.current % 2 === 1) game.sayLine(CS.whack.devil[Math.floor(Math.random() * CS.whack.devil.length)]);
    } else {
      // žádný trest navíc – jen jemný zvuk a vysvětlení
      game.playSfx('soft');
      game.sayLine(r.who === 'angel' ? CS.whack.angel : CS.whack.nicholas);
    }
  };

  return (
    <div className="whack-main" data-level={level + 1}>
      <div className="whack-board" style={{ ['--rows' as string]: rows, ['--cols' as string]: lv.cols }}>
        {Array.from({ length: lv.holes }, (_, h) => {
          const m = s.moles.find((q) => q.hole === h);
          const Pic = m ? PIC[m.who] : null;
          return (
            <button
              key={h}
              className={`whack-hole ${m ? 'up' : ''} ${m?.hit ? 'hit' : ''}`}
              data-hole={h}
              data-who={m && !m.hit ? m.who : undefined}
              aria-label={m ? CS.whack.names[m.who] : CS.whack.hole}
              onPointerDown={(e) => {
                e.preventDefault();
                tap(h);
              }}
            >
              {Pic && m && (
                <span key={m.id} className={`whack-who who-${m.who}`}>
                  <Pic />
                </span>
              )}
              <span className="whack-snow" aria-hidden />
              {m?.hit && (
                <span className={`whack-badge badge-${m.who}`} aria-hidden>
                  {BADGE[m.who]}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="whack-side">
        <div className="whack-score" data-score={s.score} aria-label={`${s.score} / ${WHACK_GOAL}`}>
          {Array.from({ length: WHACK_GOAL }, (_, i) => (
            <span key={i} className={`whack-star ${i < s.score ? 'on' : ''}`} aria-hidden>
              <IconStar width="100%" height="100%" />
            </span>
          ))}
        </div>
        <div className="success-actions">
          <button className="go-btn secondary" aria-label={CS.whack.other} onClick={onOther}>
            ⭐
          </button>
          <button className="go-btn secondary" aria-label={CS.sling.again} onClick={onAgain}>
            🔄
          </button>
          {s.won && (
            <button className="go-btn sling-done" aria-label={CS.sling.done} onClick={() => game.closeOverlay()}>
              ✔
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
