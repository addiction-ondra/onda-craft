import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import { IconClose, IconStar } from './Icons';
import puzzleImage from '../assets/puzzle-ice.jpg';

const COLS = 3;
const ROWS = 2;

interface Piece {
  id: number;
  x: number;
  y: number;
  locked: boolean;
}

/** Puzzle princezny Vločky: dílky se posouvají prstem na správné místo (zacvaknou). */
export function PuzzleGame({ game }: { game: GameController }) {
  // obrázek ledového království s dětmi a Freným (dodal rodič)
  const image = puzzleImage;
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(480);
  const cell = W / COLS;
  const boardH = cell * ROWS;
  const trayTop = boardH + 16;
  // výchozí pozice v „šuplíku“ pod deskou – zamíchané
  const order = useMemo(() => [3, 0, 5, 1, 4, 2], []);
  const trayPos = (id: number) => {
    const k = order.indexOf(id);
    return { x: (k % COLS) * cell, y: trayTop + Math.floor(k / COLS) * cell };
  };
  const [pieces, setPieces] = useState<Piece[]>(() => Array.from({ length: COLS * ROWS }, (_, id) => ({ id, x: 0, y: 0, locked: false })));
  const [drag, setDrag] = useState<{ id: number; dx: number; dy: number } | null>(null);
  const done = pieces.every((p) => p.locked);

  useEffect(() => {
    // vejít se na šířku i na výšku (deska 2 řady + šuplík 2 řady + hlavička)
    const measure = () =>
      setW(Math.max(240, Math.min(560, (wrap.current?.clientWidth ?? 480) - 4, ((window.innerHeight - 150) * COLS) / (2 * ROWS + 0.3))));
    measure();
    window.addEventListener('resize', measure);
    game.sayLine(CS.puzzle.hint, true);
    return () => window.removeEventListener('resize', measure);
  }, [game]);

  // po změně velikosti srovnat pozice
  useEffect(() => {
    setPieces((ps) =>
      ps.map((p) => (p.locked ? { ...p, x: (p.id % COLS) * cell, y: Math.floor(p.id / COLS) * cell } : { ...p, ...trayPos(p.id) })),
    );
  }, [W]);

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
    const onBoard = cy < boardH && col >= 0 && col < COLS && row >= 0 && row < ROWS;
    const slot = row * COLS + col;
    const tx = (p.id % COLS) * cell;
    const ty = Math.floor(p.id / COLS) * cell;
    const near = Math.hypot(p.x - tx, p.y - ty) < cell * 0.45;
    if (near || (onBoard && slot === p.id)) {
      // zacvakne na správné místo
      setPieces((ps) => ps.map((q) => (q.id === p.id ? { ...q, x: tx, y: ty, locked: true } : q)));
      game.playSfx('place');
      const nowDone = pieces.filter((q) => q.locked).length + 1 === pieces.length;
      if (nowDone) {
        window.setTimeout(() => game.npcGameDone('princess'), 300);
      } else {
        game.sayLine(CS.puzzle.good[Math.floor(Math.random() * CS.puzzle.good.length)]);
      }
    } else {
      // vrátí se do šuplíku – žádný trest
      if (onBoard) game.sayLine(CS.puzzle.again);
      game.playSfx('soft');
      setPieces((ps) => ps.map((q) => (q.id === p.id ? { ...q, ...trayPos(q.id) } : q)));
    }
  };

  return (
    <div className="overlay dim">
      <div className="card puzzle-card">
        <button className="round-btn ghost close" aria-label={CS.ui.close} onClick={() => game.closeOverlay()}>
          <IconClose />
        </button>
        <div className="puzzle-head" aria-hidden>
          👸🧩
        </div>
        <div ref={wrap} className="puzzle-area" style={{ height: trayTop + cell * ROWS }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="puzzle-board" style={{ width: W, height: boardH, backgroundImage: `url(${image})` }}>
            {Array.from({ length: COLS * ROWS }, (_, i) => (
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
                backgroundImage: `url(${image})`,
                backgroundSize: `${W}px ${boardH}px`,
                backgroundPosition: `-${(p.id % COLS) * cell}px -${Math.floor(p.id / COLS) * cell}px`,
              }}
            />
          ))}
        </div>
        {done && (
          <div className="puzzle-done">
            <div className="quiz-stars" aria-hidden>
              <IconStar width="64" height="64" />
              <IconStar width="64" height="64" />
              <IconStar width="64" height="64" />
            </div>
            <button className="go-btn" aria-label={CS.ui.continue} onClick={() => game.closeOverlay()}>
              ✔
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
