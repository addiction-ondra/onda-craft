import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import { brushTooth, hintStage, hintTooth, newTeeth, teethPoints, tickTeeth, TEETH_LEVELS, type TeethEvent, type TeethState } from '../game/teeth';
import { IconClose, IconStar } from './Icons';
import { KazikPic, ToothFairyPic } from './NpcPics';

/**
 * „Zoubky září“ – hra Zoubkové víly. Kartáčkem (tažením prstu) se drhnou hnědé flíčky,
 * které dělá malý Kazík, a Kazík se dá z zoubku odehnat. Bez časomíry, bez prohry.
 */

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

/** Malý zoubek pro ukazatel postupu a náhledy úrovní. */
function ToothIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 40 44" className={`teeth-progress-tooth ${on ? 'on' : ''}`} aria-hidden>
      <path
        d="M6 12 q0 -10 10 -10 q4 0 4 3 q0 -3 4 -3 q10 0 10 10 q-1 14 -5 26 q-2 5 -4 -1 l-5 -12 l-5 12 q-2 6 -4 1 q-4 -12 -5 -26 z"
        fill={on ? '#fff' : '#e9ecef'}
        stroke={on ? '#74c0fc' : '#ced4da'}
        strokeWidth="2.5"
      />
      {on && <path d="M30 6 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 z" fill="#ffd43b" />}
    </svg>
  );
}

/** Kartáček na zuby (rukojeť + štětinky). */
function BrushPic() {
  return (
    <svg viewBox="0 0 120 40" className="teeth-brush-pic" aria-hidden>
      <rect x="30" y="16" width="88" height="12" rx="6" fill="#4dabf7" />
      <rect x="2" y="14" width="34" height="14" rx="5" fill="#e7f5ff" stroke="#4dabf7" strokeWidth="2" />
      {[6, 12, 18, 24, 30].map((x) => (
        <rect key={x} x={x} y="2" width="4" height="13" rx="2" fill="#fff" stroke="#a5d8ff" strokeWidth="1" />
      ))}
    </svg>
  );
}

function LevelPic({ level }: { level: number }) {
  const n = TEETH_LEVELS[level].teeth / 2;
  return (
    <svg viewBox="0 0 120 90" className="paint-level-pic" aria-hidden>
      <rect width="120" height="90" rx="14" fill="#ffc9c9" />
      <rect x="8" y="10" width="104" height="70" rx="30" fill="#c92a2a" />
      {Array.from({ length: n * 2 }, (_, i) => {
        const w = 92 / n;
        const top = i < n;
        const x = 14 + (i % n) * w;
        return <rect key={i} x={x + 1} y={top ? 16 : 52} width={w - 2} height="22" rx="5" fill="#fff" />;
      })}
      <circle cx="60" cy="45" r="9" fill="#9775fa" />
    </svg>
  );
}

export function TeethGame({ game }: { game: GameController }) {
  const [level, setLevel] = useState<number | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    game.sayLine(CS.teeth.pick, true);
  }, [game]);

  const start = (l: number) => {
    game.playSfx('click');
    game.sayLine(CS.teeth.hint);
    setLevel(l);
    setRound((r) => r + 1);
  };

  return (
    <div className="overlay dim">
      <div className="card teeth-card">
        <button className="round-btn ghost close" aria-label={CS.ui.close} onClick={() => game.closeOverlay()}>
          <IconClose />
        </button>
        <div className="whack-head teeth-head" aria-hidden>
          <ToothFairyPic />
          <KazikPic />
        </div>
        {level === null ? (
          <div className="sling-levels">
            {TEETH_LEVELS.map((_, i) => (
              <button key={i} className="sling-level" data-level={i + 1} aria-label={CS.teeth.levels[i]} onClick={() => start(i)}>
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

interface Spot {
  x: number;
  y: number;
}

function Board({ game, level, onOther, onAgain }: { game: GameController; level: number; onOther: () => void; onAgain: () => void }) {
  const lv = TEETH_LEVELS[level];
  const half = lv.teeth / 2;
  const [s, setS] = useState<TeethState>(() => newTeeth(lv, performance.now()));
  const ref = useRef(s);
  ref.current = s;
  const mouth = useRef<HTMLDivElement>(null);
  const toothEls = useRef<Array<HTMLDivElement | null>>([]);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [brush, setBrush] = useState<Spot | null>(null);
  const [shine, setShine] = useState<Record<number, number>>({});
  const [foam, setFoam] = useState<number | null>(null);
  const [hint, setHint] = useState<0 | 1 | 2>(0);
  const lastBrush = useRef(performance.now());
  const hintSaid = useRef(false);
  const lastVoice = useRef(0);
  const down = useRef<{ x: number; y: number } | null>(null);
  const reported = useRef(false);

  // středy zoubků (kam běží Kazík)
  useLayoutEffect(() => {
    const measure = () => {
      const m = mouth.current?.getBoundingClientRect();
      if (!m) return;
      setSpots(
        toothEls.current.map((el) => {
          const r = el?.getBoundingClientRect();
          return r ? { x: r.left - m.left + r.width / 2, y: r.top - m.top + r.height / 2 } : { x: 0, y: 0 };
        }),
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [lv.teeth]);

  const say = (text: string, gapMs = 2500) => {
    const now = performance.now();
    if (now - lastVoice.current < gapMs) return;
    lastVoice.current = now;
    game.sayLine(text);
  };

  const handle = (events: TeethEvent[], tooth?: number) => {
    for (const e of events) {
      if (e === 'kaz') {
        game.playSfx('soft');
        say(pick(CS.teeth.kaz), 6000);
      } else if (e === 'clean') {
        game.playSfx('collect');
        if (tooth !== undefined) setShine((sh) => ({ ...sh, [tooth]: performance.now() }));
        say(pick(CS.teeth.clean), 1500);
      } else if (e === 'shoo') {
        game.playSfx('place');
        say(pick(CS.teeth.shoo), 1500);
      } else if (e === 'gone' && !events.includes('win')) {
        lastVoice.current = 0;
        say(CS.teeth.gone);
      }
    }
  };

  // čas: Kazík běhá a dělá flíčky; nápověda při nečinnosti
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (t - last < 80) return;
      last = t;
      const r = tickTeeth(ref.current, t, lv);
      if (r.state !== ref.current) {
        ref.current = r.state;
        setS(r.state);
        handle(r.events);
      }
      const stage = hintTooth(ref.current) >= 0 && !ref.current.won ? hintStage(t - lastBrush.current) : 0;
      setHint((h) => (h === stage ? h : stage));
      if (stage >= 1 && !hintSaid.current) {
        hintSaid.current = true;
        lastVoice.current = 0;
        say(CS.teeth.idle);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [lv]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (s.won && !reported.current) {
      reported.current = true;
      window.setTimeout(() => game.npcGameDone('toothFairy'), 400);
    }
  }, [s.won, game]);

  const toothAt = (x: number, y: number): number => {
    const el = document.elementFromPoint(x, y)?.closest('[data-tooth]');
    return el ? Number(el.getAttribute('data-tooth')) : -1;
  };

  const local = (e: React.PointerEvent) => {
    const m = mouth.current!.getBoundingClientRect();
    return { x: e.clientX - m.left, y: e.clientY - m.top };
  };

  const scrub = (tooth: number, dist: number) => {
    lastBrush.current = performance.now();
    hintSaid.current = false;
    if (tooth < 0) return;
    const r = brushTooth(ref.current, tooth, dist, performance.now(), lv);
    if (r.state !== ref.current) {
      ref.current = r.state;
      setS(r.state);
    }
    if (dist > 0 && ref.current.dirt[tooth] > 0) setFoam(tooth);
    handle(r.events, tooth);
  };

  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    down.current = { x: e.clientX, y: e.clientY };
    setBrush(local(e));
    scrub(toothAt(e.clientX, e.clientY), 0);
  };

  const onMove = (e: React.PointerEvent) => {
    if (!down.current) return;
    const d = Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y);
    down.current = { x: e.clientX, y: e.clientY };
    setBrush(local(e));
    scrub(toothAt(e.clientX, e.clientY), d);
  };

  const onUp = () => {
    down.current = null;
    setBrush(null);
    setFoam(null);
  };

  const k = s.kazik;
  const kSpot = spots[k.tooth];
  const hintAt = hint > 0 ? hintTooth(s) : -1;
  const now = performance.now();

  return (
    <div className="teeth-main" data-level={level + 1}>
      <div
        ref={mouth}
        className="teeth-mouth"
        style={{ ['--half' as string]: half }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {[0, 1].map((row) => (
          <div key={row} className={`teeth-row ${row === 0 ? 'top' : 'bottom'}`}>
            {Array.from({ length: half }, (_, c) => {
              const i = row * half + c;
              const d = s.dirt[i];
              return (
                <div
                  key={i}
                  ref={(el) => {
                    toothEls.current[i] = el;
                  }}
                  className={`tooth ${d > 0 ? 'dirty' : ''} ${i === hintAt ? 'hint' : ''} ${now - (shine[i] ?? -9999) < 900 ? 'shine' : ''} ${foam === i ? 'foam' : ''}`}
                  data-tooth={i}
                  data-dirt={d > 0 ? Math.ceil(d * 10) : 0}
                  aria-label={d > 0 ? CS.teeth.dirty : CS.teeth.tooth}
                >
                  {d > 0 && <span className="tooth-spot" style={{ opacity: 0.35 + d * 0.65, transform: `scale(${0.55 + d * 0.45})` }} />}
                </div>
              );
            })}
          </div>
        ))}
        {kSpot && (
          <div
            className={`kazik ${k.phase}`}
            data-phase={k.phase}
            data-tooth={k.phase === 'sit' ? k.tooth : undefined}
            aria-label={CS.teeth.kazik}
            style={{
              left: k.phase === 'gone' ? -120 : kSpot.x,
              top: kSpot.y,
              transitionDuration: `${k.phase === 'gone' ? 900 : lv.runMs}ms`,
            }}
          >
            <KazikPic />
          </div>
        )}
        {hint === 2 && hintAt >= 0 && spots[hintAt] && (
          <div className="teeth-demo" style={{ left: spots[hintAt].x, top: spots[hintAt].y }} aria-hidden>
            <BrushPic />
          </div>
        )}
        {brush && (
          <div className="teeth-brush" style={{ left: brush.x, top: brush.y }} aria-hidden>
            <BrushPic />
          </div>
        )}
      </div>
      <div className="whack-side teeth-side">
        <div className="teeth-progress" data-points={teethPoints(s)} aria-label={`${teethPoints(s)} / ${lv.goal}`}>
          {Array.from({ length: lv.goal }, (_, i) => (
            <ToothIcon key={i} on={i < teethPoints(s)} />
          ))}
        </div>
        <div className="success-actions">
          <button className="go-btn secondary" aria-label={CS.teeth.other} onClick={onOther}>
            🦷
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
