import { useEffect, useRef, useState, type ReactElement } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import { hitWhack, newWhack, tickWhack, WHACK_GOAL, WHACK_LEVELS, type Who, type WhackState } from '../game/whack';
import { IconClose, IconStar } from './Icons';
import { AngelPic, DevilPic, NicholasPic } from './NpcPics';

/**
 * „Čertíci ve sněhu“ (čertík, Mikuláš a anděl v Ledovém království) – hra ve stylu bouchni krtka.
 * Ťukni na čertíka (+1 hvězdička). Anděla nech (ťuknutí = −1), Mikuláše nech (ťuknutí = znovu od nuly).
 * 10 hvězdiček = výhra. Žádná časomíra ani prohra – hra prostě běží dál.
 */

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
