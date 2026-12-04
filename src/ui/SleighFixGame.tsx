import { useEffect, useRef, useState, type ReactElement } from 'react';
import type { GameController } from '../controller/GameController';
import { dropPart, FIX_H, FIX_W, hintPart, newFix, PARTS, type PartId } from '../game/sleighFix';
import { CS } from '../i18n/cs';
import { IconStar } from './Icons';

/**
 * Oprav Santovi saně: díly dole se přetahují na svítící obrysy. Každý díl po položení
 * „ožije“ (vrtulka se točí, komínek kouří, lucerna svítí, rolničky zvoní…). Když je vše
 * na místě, přiběhnou sobi, Santa si sedne do saní a celé spřežení vzlétne.
 */
const HINT_MS = 8000;
/** Zmenšení dílů v přihrádce (lyžiny jsou dlouhé). */
const TRAY_SCALE: Record<PartId, number> = { runners: 0.34, propeller: 0.75, chimney: 0.8, sack: 0.62, lantern: 0.9, bells: 0.85 };
/** Zvuk, když díl zapadne. */
const PART_SFX: Record<PartId, 'place' | 'whoosh' | 'puff' | 'ding' | 'jingle' | 'collect'> = {
  runners: 'place',
  propeller: 'whoosh',
  chimney: 'puff',
  lantern: 'ding',
  bells: 'jingle',
  sack: 'collect',
};

const GOLD = '#fab005';

function Runners() {
  return (
    <g className="part-runners">
      {[-140, -20, 100].map((x) => (
        <rect key={x} x={x - 5} y={-28} width={10} height={28} rx={3} fill={GOLD} stroke="#e67700" strokeWidth={2} />
      ))}
      <path d="M-195 0 H150 Q200 0 202 -34 Q203 -56 180 -50" fill="none" stroke={GOLD} strokeWidth={13} strokeLinecap="round" />
      <path d="M-195 0 H150 Q200 0 202 -34" fill="none" stroke="#fff3bf" strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function Propeller() {
  return (
    <g className="part-propeller">
      <rect x={0} y={-6} width={34} height={12} rx={4} fill="#868e96" />
      <g className="prop-blades">
        <ellipse cx={0} cy={-30} rx={12} ry={30} fill="#74c0fc" stroke="#1c7ed6" strokeWidth={3} />
        <ellipse cx={0} cy={30} rx={12} ry={30} fill="#74c0fc" stroke="#1c7ed6" strokeWidth={3} />
        <circle cx={0} cy={0} r={11} fill="#e03131" stroke="#fff" strokeWidth={3} />
      </g>
    </g>
  );
}

function Chimney() {
  return (
    <g className="part-chimney">
      <g className="smoke" aria-hidden>
        <circle cx={0} cy={-58} r={13} />
        <circle cx={8} cy={-58} r={10} />
        <circle cx={-6} cy={-58} r={9} />
      </g>
      <rect x={-17} y={-38} width={34} height={70} rx={4} fill="#495057" stroke="#212529" strokeWidth={3} />
      <rect x={-24} y={-48} width={48} height={14} rx={4} fill="#343a40" />
      <rect x={-17} y={4} width={34} height={12} fill="#f76707" className="stove-glow" />
    </g>
  );
}

function Sack() {
  return (
    <g className="part-sack">
      <rect x={-46} y={-62} width={30} height={30} rx={4} fill="#e03131" stroke="#fff" strokeWidth={3} />
      <rect x={-6} y={-72} width={32} height={34} rx={4} fill="#2f9e44" stroke="#fff" strokeWidth={3} />
      <rect x={24} y={-58} width={26} height={26} rx={4} fill="#1c7ed6" stroke="#fff" strokeWidth={3} />
      <path d="M-66 40 Q-80 -10 -50 -36 L50 -36 Q80 -10 66 40 Q0 58 -66 40 Z" fill="#a5714a" stroke="#7a4f2f" strokeWidth={4} />
      <path d="M-38 -36 Q0 -22 38 -36" fill="none" stroke="#7a4f2f" strokeWidth={6} />
    </g>
  );
}

function Lantern() {
  return (
    <g className="part-lantern">
      <circle className="lantern-glow" cx={0} cy={2} r={52} fill="#ffe066" />
      <path d="M-10 -40 Q0 -56 10 -40" fill="none" stroke="#495057" strokeWidth={4} />
      <rect x={-22} y={-38} width={44} height={10} rx={3} fill={GOLD} />
      <rect className="lantern-glass" x={-17} y={-28} width={34} height={48} rx={5} fill="#fff3bf" stroke={GOLD} strokeWidth={5} />
      <rect x={-22} y={20} width={44} height={10} rx={3} fill={GOLD} />
    </g>
  );
}

function Bells() {
  return (
    <g className="part-bells">
      <path d="M-58 -12 Q0 8 58 -12" fill="none" stroke="#c92a2a" strokeWidth={10} strokeLinecap="round" />
      {[-34, 0, 34].map((x, i) => (
        <g key={x} className={`bell bell-${i}`} transform={`translate(${x} ${i === 1 ? 0 : -4})`}>
          <path d="M-14 22 Q-14 0 0 -2 Q14 0 14 22 Z" fill={GOLD} stroke="#e67700" strokeWidth={2.5} />
          <circle cx={0} cy={24} r={4} fill="#e67700" />
        </g>
      ))}
    </g>
  );
}

const PART_PIC: Record<PartId, () => ReactElement> = {
  runners: Runners,
  propeller: Propeller,
  chimney: Chimney,
  sack: Sack,
  lantern: Lantern,
  bells: Bells,
};

/** Santa stojí vedle saní a mává (dokud nejsou opravené). */
function StandingSanta() {
  return (
    <g className="fix-santa" transform="translate(95 300)">
      <rect x={-34} y={40} width={26} height={50} rx={8} fill="#c92a2a" />
      <rect x={8} y={40} width={26} height={50} rx={8} fill="#c92a2a" />
      <rect x={-38} y={84} width={32} height={14} rx={6} fill="#212529" />
      <rect x={6} y={84} width={32} height={14} rx={6} fill="#212529" />
      <path d="M-48 50 Q-50 -40 0 -44 Q50 -40 48 50 Z" fill="#e03131" />
      <rect x={-50} y={40} width={100} height={12} rx={5} fill="#f8f9fa" />
      <rect x={-49} y={8} width={98} height={11} fill="#212529" />
      <rect x={-9} y={7} width={18} height={13} rx={2} fill={GOLD} />
      <g className="santa-wave">
        <rect x={38} y={-48} width={18} height={50} rx={8} fill="#e03131" />
        <circle cx={47} cy={-52} r={11} fill="#212529" />
      </g>
      <rect x={-58} y={-34} width={18} height={50} rx={8} fill="#e03131" transform="rotate(14 -49 -34)" />
      <circle cx={0} cy={-70} r={30} fill="#f6c9a3" />
      <path d="M-30 -66 Q-34 -12 0 -6 Q34 -12 30 -66 Q20 -50 0 -54 Q-20 -50 -30 -66 Z" fill="#f8f9fa" />
      <circle cx={-10} cy={-76} r={4} fill="#1b1b1b" />
      <circle cx={10} cy={-76} r={4} fill="#1b1b1b" />
      <circle cx={0} cy={-64} r={6} fill="#ffa8a8" />
      <path d="M-32 -88 Q-10 -134 30 -112 L26 -92 Z" fill="#e03131" />
      <circle cx={32} cy={-112} r={9} fill="#f8f9fa" />
      <rect x={-36} y={-96} width={70} height={14} rx={7} fill="#f8f9fa" />
    </g>
  );
}

/** Santa sedí v saních (po opravě). */
function SeatedSanta() {
  return (
    <g className="seated-santa" transform="translate(380 172)">
      <path d="M-40 44 Q-42 -20 0 -22 Q42 -20 40 44 Z" fill="#e03131" />
      <circle cx={0} cy={-44} r={26} fill="#f6c9a3" />
      <path d="M-26 -40 Q-28 6 0 10 Q28 6 26 -40 Q16 -28 0 -31 Q-16 -28 -26 -40 Z" fill="#f8f9fa" />
      <circle cx={-9} cy={-50} r={3.5} fill="#1b1b1b" />
      <circle cx={9} cy={-50} r={3.5} fill="#1b1b1b" />
      <path d="M-28 -60 Q-8 -100 28 -82 L24 -64 Z" fill="#e03131" />
      <circle cx={30} cy={-82} r={8} fill="#f8f9fa" />
      <rect x={-31} y={-68} width={60} height={12} rx={6} fill="#f8f9fa" />
      <g className="santa-wave">
        <rect x={30} y={-30} width={15} height={40} rx={7} fill="#e03131" />
        <circle cx={37} cy={-34} r={9} fill="#212529" />
      </g>
    </g>
  );
}

/** Sob z boku (čelem doprava). */
function Reindeer({ x, y, k = 1, dark = false }: { x: number; y: number; k?: number; dark?: boolean }) {
  const fur = dark ? '#7a4f2f' : '#8b5a2b';
  return (
    <g className="fix-reindeer" transform={`translate(${x} ${y}) scale(${k})`}>
      <g className="rd-legs">
        <rect x={-46} y={18} width={11} height={52} rx={5} fill={fur} />
        <rect x={-26} y={18} width={11} height={52} rx={5} fill={fur} />
        <rect x={22} y={18} width={11} height={52} rx={5} fill={fur} />
        <rect x={40} y={18} width={11} height={52} rx={5} fill={fur} />
      </g>
      <ellipse cx={0} cy={6} rx={62} ry={30} fill={fur} />
      <ellipse cx={4} cy={20} rx={40} ry={12} fill="#f1e3c6" />
      <circle cx={-62} cy={-4} r={9} fill="#f8f9fa" />
      <path d="M38 -6 L58 -52 L80 -46 L62 0 Z" fill={fur} />
      <ellipse cx={78} cy={-58} rx={26} ry={18} fill={fur} />
      <ellipse cx={98} cy={-52} rx={12} ry={9} fill="#f1e3c6" />
      <circle cx={106} cy={-55} r={5} fill="#343a40" />
      <circle cx={80} cy={-64} r={4} fill="#1b1b1b" />
      <path
        d="M64 -72 L56 -110 M60 -96 L44 -104 M58 -84 L48 -86 M76 -74 L84 -112 M82 -98 L98 -106"
        stroke="#d9b38c"
        strokeWidth={6}
        strokeLinecap="round"
      />
      <path d="M44 -14 Q60 -6 72 -32" fill="none" stroke="#c92a2a" strokeWidth={8} />
      <circle cx={58} cy={-6} r={7} fill={GOLD} />
    </g>
  );
}

/** Rozbité saně (červená korba), na kterou se přidávají díly. */
function SleighBody() {
  return (
    <g className="sleigh-body">
      <path
        d="M235 330 L235 175 Q235 158 252 158 L296 158 Q312 158 312 176 L312 214 L560 214 Q598 214 610 180 Q622 148 650 150 Q672 154 662 176 Q648 206 640 244 Q628 330 556 330 Z"
        fill="#e03131"
        stroke={GOLD}
        strokeWidth={7}
        strokeLinejoin="round"
      />
      <path
        d="M260 300 Q300 250 360 290 Q420 330 470 280 Q520 240 580 290"
        fill="none"
        stroke={GOLD}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <rect x={318} y={204} width={140} height={18} rx={8} fill="#2f9e44" />
      <circle cx={520} cy={262} r={10} fill={GOLD} />
    </g>
  );
}

const svgPoint = (svg: SVGSVGElement, cx: number, cy: number) => {
  const r = svg.getBoundingClientRect();
  return { x: ((cx - r.left) / r.width) * FIX_W, y: ((cy - r.top) / r.height) * FIX_H };
};

export function SleighFixGame({ game, onOther }: { game: GameController; onOther: () => void }) {
  const [round, setRound] = useState(0);
  return <FixRound key={round} game={game} onOther={onOther} onAgain={() => setRound((n) => n + 1)} />;
}

function FixRound({ game, onOther, onAgain }: { game: GameController; onOther: () => void; onAgain: () => void }) {
  const [s, setS] = useState(newFix);
  const [drag, setDrag] = useState<{ id: PartId; x: number; y: number } | null>(null);
  const [justPlaced, setJustPlaced] = useState<PartId | null>(null);
  const [phase, setPhase] = useState<'fix' | 'reindeer' | 'fly' | 'won'>('fix');
  const [hint, setHint] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const lastAction = useRef(performance.now());
  const lastWrong = useRef(0);

  useEffect(() => {
    game.sayLine(CS.santa.fix.start);
  }, [game]);

  // nápověda při nečinnosti: díl a jeho místo se rozzáří a ručička ukáže cestu
  useEffect(() => {
    if (phase !== 'fix') return;
    const id = window.setInterval(() => {
      if (!hint && performance.now() - lastAction.current > HINT_MS) {
        setHint(true);
        game.sayLine(CS.santa.fix.idle);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [game, hint, phase]);

  // hotovo: přiběhnou sobi, pak celé spřežení vzlétne
  useEffect(() => {
    if (!s.done) return;
    const t1 = window.setTimeout(() => {
      setPhase('reindeer');
      game.playSfx('jingle');
    }, 700);
    const t2 = window.setTimeout(() => {
      setPhase('fly');
      game.playSfx('whoosh');
      game.npcGameDone('santa', CS.santa.fix.done);
    }, 2100);
    const t3 = window.setTimeout(() => setPhase('won'), 4600);
    return () => [t1, t2, t3].forEach((t) => window.clearTimeout(t));
  }, [s.done, game]);

  const touch = () => {
    lastAction.current = performance.now();
    if (hint) setHint(false);
  };

  const onDown = (id: PartId) => (e: React.PointerEvent) => {
    if (!svg.current || s.done) return;
    e.preventDefault();
    touch();
    svg.current.setPointerCapture(e.pointerId);
    const p = svgPoint(svg.current, e.clientX, e.clientY);
    setDrag({ id, x: p.x, y: p.y - 30 });
    game.playSfx('click');
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag || !svg.current) return;
    const p = svgPoint(svg.current, e.clientX, e.clientY);
    setDrag({ ...drag, x: p.x, y: p.y - 30 });
  };
  const onUp = () => {
    if (!drag) return;
    touch();
    const r = dropPart(s, drag.id, drag.x, drag.y);
    setDrag(null);
    if (r.result === 'placed') {
      setS(r.state);
      setJustPlaced(drag.id);
      game.playSfx(PART_SFX[drag.id]);
      if (!r.state.done) game.sayLine(CS.santa.fix.placed[drag.id]);
    } else if (r.result === 'wrong') {
      game.playSfx('soft');
      if (performance.now() - lastWrong.current > 4000) {
        lastWrong.current = performance.now();
        game.sayLine(CS.santa.fix.wrong);
      }
    }
  };

  const hp = hint && phase === 'fix' ? hintPart(s) : null;
  const placedCls = (id: PartId) => `fix-placed on-${id} ${justPlaced === id ? 'just' : ''}`;
  const fixed = (id: PartId) => s.placed.includes(id);

  return (
    <div className="fix-wrap" data-placed={s.placed.length} data-phase={phase}>
      <div className="dots-progress fix-progress" aria-hidden>
        {PARTS.map((p) => (
          <span key={p.id} className={`dots-step ${fixed(p.id) ? 'done' : ''}`} />
        ))}
      </div>
      <svg
        ref={svg}
        className="fix-svg"
        viewBox={`0 0 ${FIX_W} ${FIX_H}`}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="img"
        aria-label={CS.santa.games[0]}
      >
        <defs>
          <linearGradient id="fix-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a5d8ff" />
            <stop offset="1" stopColor="#e7f5ff" />
          </linearGradient>
        </defs>
        <rect width={FIX_W} height={FIX_H} fill="url(#fix-sky)" />
        <rect y={230} width={FIX_W} height={60} fill="#4dabf7" />
        <path d="M0 290 Q450 270 900 290 V560 H0 Z" fill="#f3d9a4" />
        {/* spřežení: sobi, saně, díly – po opravě celé vzlétne */}
        <g className={`fix-team ${phase === 'fly' || phase === 'won' ? 'fly' : ''}`}>
          <g className={`fix-deer ${phase === 'fix' ? 'away' : 'here'}`}>
            {phase !== 'fix' && <path d="M650 236 Q690 250 760 278" fill="none" stroke="#c92a2a" strokeWidth={5} />}
            <Reindeer x={805} y={268} k={0.82} dark />
            <Reindeer x={770} y={300} />
          </g>
          <g className={`fix-sleigh ${fixed('runners') ? 'standing' : 'broken'}`}>
            <SleighBody />
            {s.done && <SeatedSanta />}
            {PARTS.map((p) => {
              const Pic = PART_PIC[p.id];
              if (fixed(p.id))
                return (
                  <g key={p.id} className={placedCls(p.id)} transform={`translate(${p.slot.x} ${p.slot.y})`}>
                    <Pic />
                  </g>
                );
              return (
                <g
                  key={p.id}
                  className={`fix-ghost ${hp?.id === p.id ? 'hint' : ''} ${drag?.id === p.id ? 'target' : ''}`}
                  data-slot={p.id}
                  transform={`translate(${p.slot.x} ${p.slot.y})`}
                >
                  <Pic />
                </g>
              );
            })}
          </g>
        </g>
        {!s.done && <StandingSanta />}
        {/* přihrádka s díly */}
        {!s.done && <rect x={20} y={432} width={860} height={116} rx={22} fill="#e9c58f" stroke="#c49a5c" strokeWidth={4} />}
        {PARTS.filter((p) => !fixed(p.id) && drag?.id !== p.id).map((p) => {
          const Pic = PART_PIC[p.id];
          return (
            <g
              key={p.id}
              className={`fix-part ${hp?.id === p.id ? 'hint' : ''}`}
              data-part={p.id}
              style={{ transform: `translate(${p.tray.x}px, ${p.tray.y}px) scale(${TRAY_SCALE[p.id]})` }}
              onPointerDown={onDown(p.id)}
            >
              <rect x={-110} y={-90} width={220} height={180} fill="transparent" />
              <Pic />
            </g>
          );
        })}
        {drag && (
          <g className="fix-part dragging" style={{ transform: `translate(${drag.x}px, ${drag.y}px) scale(0.95)` }}>
            {(() => {
              const Pic = PART_PIC[drag.id];
              return <Pic />;
            })()}
          </g>
        )}
        {hp && (
          <text className="fix-hand" fontSize={58} aria-hidden>
            👆
            <animateTransform
              attributeName="transform"
              type="translate"
              values={`${hp.tray.x - 10} ${hp.tray.y + 40}; ${hp.slot.x - 10} ${hp.slot.y + 40}; ${hp.slot.x - 10} ${hp.slot.y + 40}`}
              keyTimes="0; 0.7; 1"
              dur="2.2s"
              repeatCount="indefinite"
            />
          </text>
        )}
        {(phase === 'fly' || phase === 'won') && (
          <g className="fix-sparkles" aria-hidden>
            {Array.from({ length: 14 }, (_, i) => (
              <text
                key={i}
                x={80 + ((i * 131) % 760)}
                y={60 + ((i * 89) % 300)}
                fontSize={30}
                style={{ animationDelay: `${(i % 7) * 0.15}s` }}
              >
                ✨
              </text>
            ))}
          </g>
        )}
      </svg>
      <div className="success-actions">
        <button className="go-btn secondary" aria-label={CS.santa.other} onClick={onOther}>
          🎅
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
