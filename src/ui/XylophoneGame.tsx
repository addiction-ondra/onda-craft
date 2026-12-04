import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { BARS, newXylo, nextBar, phraseTiming, SONG, songTiming, tapBar, type XyloState } from '../game/xylophone';
import { CS } from '../i18n/cs';
import { IconStar } from './Icons';

/**
 * Santův xylofon – Rolničky, rolničky. Každý kousek písničky nejdřív zahraje Santa
 * (destičky se rozsvěcují), pak dítě ťuká na destičku, která svítí a nad kterou poskakuje
 * palička. Jiná destička jen zahraje svůj tón – nic se nepokazí. Po celé písničce ji
 * xylofon zahraje celou s rolničkami a je hotovo. Vychytávky: rolničky, zvoneček a hvězdička.
 */
const IDLE_MS = 7000;

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

function JingleBells() {
  return (
    <svg viewBox="0 0 80 120" className="xylo-gadget-svg" aria-hidden>
      <path d="M40 6 Q14 30 18 60 Q22 92 40 114" fill="none" stroke="#c92a2a" strokeWidth="10" strokeLinecap="round" />
      {[
        [22, 26],
        [14, 52],
        [18, 78],
        [32, 102],
      ].map(([x, y]) => (
        <g key={y}>
          <circle cx={x + 10} cy={y} r="12" fill="#fab005" stroke="#e67700" strokeWidth="2.5" />
          <circle cx={x + 10} cy={y + 5} r="3.5" fill="#7a4f00" />
          <path d={`M${x + 10} ${y + 5} v6`} stroke="#7a4f00" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx={x + 6} cy={y - 5} r="3" fill="#fff3bf" />
        </g>
      ))}
    </svg>
  );
}

function HandBell() {
  return (
    <svg viewBox="0 0 80 120" className="xylo-gadget-svg" aria-hidden>
      <rect x="34" y="6" width="12" height="34" rx="6" fill="#8b5a2b" />
      <path d="M12 96 Q14 44 40 40 Q66 44 68 96 Z" fill="#fcc419" stroke="#e67700" strokeWidth="3" />
      <rect x="8" y="92" width="64" height="10" rx="5" fill="#f59f00" />
      <circle cx="40" cy="108" r="8" fill="#e67700" />
      <path d="M24 60 Q26 50 34 48" stroke="#fff3bf" strokeWidth="4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function XylophoneGame({ game, onOther }: { game: GameController; onOther: () => void }) {
  const [round, setRound] = useState(0);
  return <XyloRound key={round} game={game} onOther={onOther} onAgain={() => setRound((n) => n + 1)} />;
}

function XyloRound({ game, onOther, onAgain }: { game: GameController; onOther: () => void; onAgain: () => void }) {
  const [xs, setXs] = useState<XyloState>(newXylo);
  const [phase, setPhase] = useState<'listen' | 'play' | 'finale' | 'won'>('listen');
  const [lit, setLit] = useState<number | null>(null);
  const [hits, setHits] = useState<Array<{ id: number; bar: number }>>([]);
  const [gadget, setGadget] = useState<{ which: string; n: number } | null>(null);
  const timers = useRef<number[]>([]);
  const lastTap = useRef(performance.now());
  const lastHint = useRef(0);
  const hitId = useRef(0);

  const later = useCallback((ms: number, f: () => void) => {
    timers.current.push(window.setTimeout(f, ms));
  }, []);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  /** Santa předehraje kousek písničky; pak hraje dítě. */
  const demo = useCallback(
    (phrase: number, delay: number) => {
      setPhase('listen');
      const tm = phraseTiming(phrase);
      for (const [bar, at, len] of tm) {
        later(delay + at, () => {
          game.playNote(BARS[bar].freq);
          setLit(bar);
        });
        later(delay + at + Math.min(len, 260), () => setLit(null));
      }
      const end = delay + tm[tm.length - 1][1] + tm[tm.length - 1][2];
      later(end + 150, () => {
        setPhase('play');
        lastTap.current = performance.now();
        if (phrase === 0) game.sayLine(CS.santa.xylo.yourTurn);
      });
    },
    [game, later],
  );

  useEffect(() => {
    game.sayLine(CS.santa.xylo.start);
    demo(0, 5200);
  }, [game, demo]);

  // nápověda při nečinnosti
  useEffect(() => {
    if (phase !== 'play') return;
    const id = window.setInterval(() => {
      const now = performance.now();
      if (now - lastTap.current > IDLE_MS && now - lastHint.current > 12000) {
        lastHint.current = now;
        game.sayLine(CS.santa.xylo.hint);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [game, phase]);

  const finale = () => {
    setPhase('finale');
    game.playSfx('jingle');
    const all = songTiming();
    const start = 900;
    for (const [bar, at, len] of all) {
      later(start + at, () => {
        game.playNote(BARS[bar].freq);
        setLit(bar);
      });
      later(start + at + Math.min(len, 260), () => setLit(null));
    }
    const end = start + all[all.length - 1][1] + all[all.length - 1][2];
    // rolničky na začátku každého kousku
    let off = start;
    for (let p = 0; p < SONG.length; p++) {
      later(off, () => game.playSfx('jingle'));
      const tm = phraseTiming(p);
      off += tm[tm.length - 1][1] + tm[tm.length - 1][2];
    }
    later(end + 200, () => {
      setPhase('won');
      game.npcGameDone('santa', CS.santa.xylo.done);
    });
  };

  const tap = (bar: number) => {
    game.playNote(BARS[bar].freq);
    lastTap.current = performance.now();
    const id = ++hitId.current;
    setHits((h) => [...h.slice(-6), { id, bar }]);
    later(900, () => setHits((h) => h.filter((q) => q.id !== id)));
    if (phase !== 'play') return;
    const r = tapBar(xs, bar);
    setXs(r.state);
    if (r.result === 'phrase') {
      setPhase('listen');
      game.sayLine(pick(CS.santa.xylo.phrase));
      demo(r.state.phrase, 1900);
    } else if (r.result === 'song') {
      finale();
    } else if (r.result === 'other' && r.state.wrong >= 2 && performance.now() - lastHint.current > 5000) {
      lastHint.current = performance.now();
      game.sayLine(CS.santa.xylo.hint);
    }
  };

  const poke = (which: 'jingle' | 'bell' | 'star') => {
    setGadget((g) => ({ which, n: (g?.n ?? 0) + 1 }));
    if (which === 'jingle') game.playSfx('jingle');
    else if (which === 'bell') game.playSfx('ding');
    else {
      // hvězdička: kouzelný běh po všech destičkách nahoru
      BARS.forEach((b, i) => {
        later(i * 70, () => {
          game.playNote(b.freq);
          if (phase === 'play' || phase === 'won') setLit(i);
        });
      });
      later(BARS.length * 70 + 120, () => setLit(null));
    }
  };

  const want = phase === 'play' ? nextBar(xs) : null;
  const phraseIdx = Math.min(xs.phrase, SONG.length - 1);
  const notes = SONG[phraseIdx];
  const gcls = (w: string) => (gadget?.which === w ? `poke-${gadget.n % 2}` : '');

  return (
    <div className="xylo-wrap" data-phase={phase} data-phrase={xs.phrase} data-idx={xs.idx}>
      <div className="dots-progress xylo-progress" aria-hidden>
        {SONG.map((_, i) => (
          <span key={i} className={`dots-step ${i < xs.phrase || xs.done ? 'done' : i === xs.phrase ? 'now' : ''}`} />
        ))}
      </div>
      <div className="xylo-melody" aria-hidden>
        {phase === 'listen' && <span className="xylo-ear">👂</span>}
        {notes.map(([bar, beats], i) => (
          <span
            key={i}
            className={`xylo-note ${xs.done || i < xs.idx ? 'played' : i === xs.idx && phase === 'play' ? 'now' : ''}`}
            style={{ background: BARS[bar].color, width: `${18 + beats * 9}px`, height: `${18 + beats * 9}px` }}
          />
        ))}
      </div>
      <div className="xylo-stage">
        <button
          className={`xylo-gadget gadget-jingle ${gcls('jingle')}`}
          aria-label={CS.santa.xylo.jingle}
          onPointerDown={() => poke('jingle')}
        >
          <JingleBells />
        </button>
        <div className="xylo">
          <span className="xylo-rail top" aria-hidden />
          <span className="xylo-rail bottom" aria-hidden />
          {BARS.map((b, i) => (
            <button
              key={b.name}
              className={`xylo-bar ${want === i ? 'next' : ''} ${lit === i ? 'lit' : ''}`}
              data-bar={i}
              aria-label={`${CS.santa.xylo.bar} ${b.name}`}
              style={{ background: b.color, height: `${100 - i * 5.5}%` }}
              onPointerDown={(e) => {
                e.preventDefault();
                tap(i);
              }}
            >
              <span className="xylo-nail top" aria-hidden />
              <span className="xylo-nail bottom" aria-hidden />
              {want === i && (
                <span className="xylo-mallet" aria-hidden>
                  <span className="xylo-mallet-head" />
                </span>
              )}
              {hits
                .filter((h) => h.bar === i)
                .map((h) => (
                  <span key={h.id} className="xylo-float" aria-hidden>
                    ♪
                  </span>
                ))}
            </button>
          ))}
        </div>
        <div className="xylo-side">
          <button className={`xylo-star ${gcls('star')}`} aria-label={CS.santa.xylo.star} onPointerDown={() => poke('star')}>
            <IconStar width="100%" height="100%" />
          </button>
          <button className={`xylo-gadget gadget-bell ${gcls('bell')}`} aria-label={CS.santa.xylo.bell} onPointerDown={() => poke('bell')}>
            <HandBell />
          </button>
        </div>
      </div>
      <div className="success-actions">
        <button className="go-btn secondary" aria-label={CS.santa.other} onClick={onOther}>
          🎅
        </button>
        <button
          className="go-btn secondary"
          aria-label={CS.santa.xylo.again}
          disabled={phase !== 'play'}
          onClick={() => {
            game.playSfx('click');
            demo(xs.phrase, 300);
          }}
        >
          👂
        </button>
        <button className="go-btn secondary" aria-label={CS.sling.again} onClick={onAgain}>
          🔄
        </button>
        {phase === 'won' && (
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
  );
}
