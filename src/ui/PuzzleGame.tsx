import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import { IconClose, IconStar } from './Icons';
import imgIce from '../assets/puzzle-ice.jpg';
import imgBook from '../assets/puzzle-book.jpg';
import imgRobots from '../assets/puzzle-robots.jpg';

/**
 * Puzzle princezny Vločky – 3 úrovně s obrázky od rodičů (Ondra, Laura a Frený):
 * 6, 9 a 12 dílků. Dílky se posouvají prstem; blízko správného místa zacvaknou.
 * Na šířku je „šuplík“ s dílky vedle desky, na výšku pod ní.
 */
const LEVELS: Array<{ img: string; cols: number; rows: number }> = [
  { img: imgIce, cols: 3, rows: 2 },
  { img: imgBook, cols: 3, rows: 3 },
  { img: imgRobots, cols: 4, rows: 3 },
];

interface Piece {
  id: number;
  x: number;
  y: number;
  locked: boolean;
}

const shuffled = (n: number): number[] => {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function PuzzleGame({ game }: { game: GameController }) {
  const [level, setLevel] = useState<number | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    game.sayLine(CS.puzzle.pick, true);
  }, [game]);

  const pick = (l: number) => {
    game.playSfx('click');
    game.sayLine(CS.puzzle.hint);
    setLevel(l);
    setRound((r) => r + 1);
  };

  return (
    <div className="overlay dim">
      <div className={`card puzzle-card ${level !== null ? 'wide' : ''}`}>
        <button className="round-btn ghost close" aria-label={CS.ui.close} onClick={() => game.closeOverlay()}>
          <IconClose />
        </button>
        <div className="puzzle-head" aria-hidden>
          👸🧩
        </div>
        {level === null ? (
          <div className="sling-levels">
            {LEVELS.map((l, i) => (
              <button key={i} className="sling-level" data-level={i + 1} aria-label={CS.puzzle.levels[i]} onClick={() => pick(i)}>
                <span className="puzzle-level-pic" style={{ backgroundImage: `url(${l.img})`, aspectRatio: `${l.cols} / ${l.rows}` }} />
                <span className="sling-level-stars" aria-hidden>
                  {Array.from({ length: i + 1 }, (_, k) => (
                    <IconStar key={k} width="28" height="28" />
                  ))}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Board key={`${level}-${round}`} game={game} level={level} onOther={() => setLevel(null)} onAgain={() => setRound((r) => r + 1)} />
        )}
      </div>
    </div>
  );
}

function Board({ game, level, onOther, onAgain }: { game: GameController; level: number; onOther: () => void; onAgain: () => void }) {
  const { img, cols: COLS, rows: ROWS } = LEVELS[level];
  const N = COLS * ROWS;
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ cell: 120, side: true });
  const { cell, side } = size;
  const boardW = cell * COLS;
  const boardH = cell * ROWS;
  const GAP = side ? 24 : 16;
  const tray = side ? { x: boardW + GAP, y: 0 } : { x: 0, y: boardH + GAP };
  const order = useMemo(() => shuffled(N), [N]);
  const trayPos = (id: number) => {
    const k = order.indexOf(id);
    return { x: tray.x + (k % COLS) * cell, y: tray.y + Math.floor(k / COLS) * cell };
  };
  const [pieces, setPieces] = useState<Piece[]>(() => Array.from({ length: N }, (_, id) => ({ id, x: 0, y: 0, locked: false })));
  const [drag, setDrag] = useState<{ id: number; dx: number; dy: number } | null>(null);
  const done = pieces.every((p) => p.locked);
  const reported = useRef(false);

  useEffect(() => {
    // velikost dílku: vejít se do okna (na šířku deska + šuplík vedle sebe, na výšku pod sebou)
    const measure = () => {
      // šířka karty (bez okrajů) – deska i šuplík se musí vejít dovnitř
      const card = wrap.current?.closest('.card') as HTMLElement | null;
      const w = Math.min(window.innerWidth - 60, (card?.clientWidth ?? 980) - 48);
      const h = window.innerHeight - 190;
      const landscape = window.innerWidth > window.innerHeight * 1.1;
      const c = landscape ? Math.min(160, (w - 24) / (2 * COLS), h / ROWS) : Math.min(560 / COLS, (w - 4) / COLS, (h - 16) / (2 * ROWS));
      setSize({ cell: Math.max(44, Math.floor(c)), side: landscape });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [COLS, ROWS]);

  // po změně velikosti srovnat pozice
  useEffect(() => {
    setPieces((ps) =>
      ps.map((p) => (p.locked ? { ...p, x: (p.id % COLS) * cell, y: Math.floor(p.id / COLS) * cell } : { ...p, ...trayPos(p.id) })),
    );
  }, [cell, side]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true;
      window.setTimeout(() => game.npcGameDone('princess'), 300);
    }
  }, [done, game]);

  const local = (e: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const down = (e: React.PointerEvent, p: Piece) => {
    if (p.locked || done) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const l = local(e);
    setDrag({ id: p.id, dx: l.x - p.x, dy: l.y - p.y });
    game.playSfx('click');
  };

  const move = (e: React.PointerEvent) => {
    if (!drag) return;
    const l = local(e);
    setPieces((ps) => ps.map((p) => (p.id === drag.id ? { ...p, x: l.x - drag.dx, y: l.y - drag.dy } : p)));
  };

  const up = () => {
    if (!drag) return;
    const p = pieces.find((q) => q.id === drag.id)!;
    setDrag(null);
    const cx = p.x + cell / 2;
    const cy = p.y + cell / 2;
    const col = Math.floor(cx / cell);
    const row = Math.floor(cy / cell);
    const onBoard = cx < boardW && cy < boardH && col >= 0 && col < COLS && row >= 0 && row < ROWS;
    const slot = row * COLS + col;
    const tx = (p.id % COLS) * cell;
    const ty = Math.floor(p.id / COLS) * cell;
    const near = Math.hypot(p.x - tx, p.y - ty) < cell * 0.45;
    if (near || (onBoard && slot === p.id)) {
      // zacvakne na správné místo
      setPieces((ps) => ps.map((q) => (q.id === p.id ? { ...q, x: tx, y: ty, locked: true } : q)));
      game.playSfx('place');
      if (pieces.filter((q) => q.locked).length + 1 < pieces.length) game.sayLine(CS.puzzle.good[Math.floor(Math.random() * CS.puzzle.good.length)]);
    } else {
      // vrátí se do šuplíku – žádný trest
      if (onBoard) game.sayLine(CS.puzzle.again);
      game.playSfx('soft');
      setPieces((ps) => ps.map((q) => (q.id === p.id ? { ...q, ...trayPos(q.id) } : q)));
    }
  };

  const areaW = side ? boardW * 2 + GAP : boardW;
  const areaH = side ? boardH : boardH * 2 + GAP;

  return (
    <>
      <div ref={wrap} className="puzzle-area" data-level={level + 1} style={{ width: areaW, height: areaH, maxWidth: 'none' }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="puzzle-board" style={{ width: boardW, height: boardH, backgroundImage: `url(${img})` }}>
          {Array.from({ length: N }, (_, i) => (
            <div key={i} className="puzzle-slot" style={{ left: (i % COLS) * cell, top: Math.floor(i / COLS) * cell, width: cell, height: cell }} />
          ))}
        </div>
        {pieces.map((p) => (
          <div
            key={p.id}
            className={`puzzle-piece ${p.locked ? 'locked' : ''} ${drag?.id === p.id ? 'dragging' : ''}`}
            data-piece={p.id}
            onPointerDown={(e) => down(e, p)}
            style={{
              left: p.x,
              top: p.y,
              width: cell,
              height: cell,
              backgroundImage: `url(${img})`,
              backgroundSize: `${boardW}px ${boardH}px`,
              backgroundPosition: `-${(p.id % COLS) * cell}px -${Math.floor(p.id / COLS) * cell}px`,
            }}
          />
        ))}
      </div>
      <div className="success-actions">
        <button className="go-btn secondary" aria-label={CS.puzzle.other} onClick={onOther}>
          🧩
        </button>
        <button className="go-btn secondary" aria-label={CS.sling.again} onClick={onAgain}>
          🔄
        </button>
        {done && (
          <div className="puzzle-done">
            <div className="quiz-stars" aria-hidden>
              <IconStar width="56" height="56" />
              <IconStar width="56" height="56" />
              <IconStar width="56" height="56" />
            </div>
            <button className="go-btn sling-done" aria-label={CS.ui.continue} onClick={() => game.closeOverlay()}>
              ✔
            </button>
          </div>
        )}
      </div>
    </>
  );
}
