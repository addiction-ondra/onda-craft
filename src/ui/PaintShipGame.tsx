import { useEffect, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import { IconClose, IconStar } from './Icons';

/**
 * Barevná lodní bitva piráta Fouska – tři úrovně na výběr:
 *  1) obarvi tři bílé plachty (loď se jen pomalu houpe),
 *  2) akčnější: loď rychle pluje sem a tam, obarvi plachty i dva sudy na palubě,
 *  3) vodní balónky: každý zásah naplní loď vodou, po pěti se loď pomalu potopí
 *     a pirát Fousek se vesele koupe v nafukovacím kruhu (nikomu se nic nestane).
 * Žádná prohra, žádná časomíra.
 */
const W = 900;
const H = 500;
const SEA = 400;
const SLING = { x: 150, y: 320 };
const MAX_PULL = 115;
const POWER = 10.5;
const GRAV = 1400;
const R = 16;
const COLORS = ['#e03131', '#fcc419', '#1c7ed6', '#37b24d', '#f06595', '#fd7e14'];

interface Sail {
  /** plachta, nebo sud na palubě (úroveň 2) */
  kind: 'sail' | 'barrel';
  dx: number;
  top: number;
  w: number;
  h: number;
  color: string | null;
  wobble: number;
}

interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  flying: boolean;
  color: number;
}

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

// velké plachty – trefit se musí zvládnout i malé dítě
const newSails = (level: number): Sail[] => {
  const sails: Sail[] = [
    { kind: 'sail', dx: -110, top: 150, w: 96, h: 110, color: null, wobble: 0 },
    { kind: 'sail', dx: 0, top: 110, w: 104, h: 130, color: null, wobble: 0 },
    { kind: 'sail', dx: 110, top: 150, w: 96, h: 110, color: null, wobble: 0 },
  ];
  if (level === 1)
    sails.push(
      { kind: 'barrel', dx: -165, top: SEA - 128, w: 46, h: 52, color: null, wobble: 0 },
      { kind: 'barrel', dx: 165, top: SEA - 128, w: 46, h: 52, color: null, wobble: 0 },
    );
  return sails;
};

/** Kolik vodních balónků potopí loď (úroveň 3). */
const SINK_HITS = 5;
/** Barva vodního balónku. */
const WATER = 2;

/** Malý obrázek úrovně na tlačítku výběru. */
function LevelPic({ level }: { level: number }) {
  const sail = level === 2 ? '#fff' : ['#e03131', '#fcc419', '#1c7ed6'];
  return (
    <svg viewBox="0 0 120 90" className="paint-level-pic" aria-hidden>
      <rect width="120" height="90" rx="12" fill="#d0ebff" />
      <rect y="62" width="120" height="28" fill="#4dabf7" />
      <g transform={level === 2 ? 'translate(0 12) rotate(-8 60 60)' : undefined}>
        <path d="M22 50 H100 L90 66 H32 Z" fill="#8b4513" />
        {[40, 60, 80].map((x, i) => (
          <rect key={x} x={x - 8} y={i === 1 ? 14 : 22} width="16" height={i === 1 ? 30 : 22} fill={Array.isArray(sail) ? sail[i] : sail} stroke="#adb5bd" />
        ))}
        {level === 1 && (
          <>
            <rect x="26" y="40" width="9" height="10" fill="#f06595" />
            <rect x="88" y="40" width="9" height="10" fill="#37b24d" />
          </>
        )}
      </g>
      {level === 1 && <path d="M8 30 q8 -10 16 0 M96 22 q8 -10 16 0" stroke="#495057" strokeWidth="2" fill="none" />}
      {level === 2 && (
        <>
          <circle cx="60" cy="66" r="9" fill="#fff" stroke="#e03131" strokeWidth="5" />
          <circle cx="40" cy="58" r="3" fill="#fff" />
          <circle cx="78" cy="54" r="4" fill="#fff" />
        </>
      )}
    </svg>
  );
}

export function PaintShipGame({ game }: { game: GameController }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [won, setWon] = useState(false);
  const [round, setRound] = useState(0);
  const [level, setLevel] = useState<number | null>(null);
  const state = useRef({
    level: 0,
    sails: newSails(0),
    /** úroveň 3: kolik balónků vody je v lodi, a jak moc je potopená (0–1) */
    water: 0,
    sink: 0,
    sinking: false,
    shot: { x: SLING.x, y: SLING.y, vx: 0, vy: 0, flying: false, color: 0 } as Shot,
    drag: false,
    won: false,
    drops: [] as Drop[],
    shipX: 640,
    flag: 0,
    lastMiss: 0,
  });

  useEffect(() => {
    game.sayLine(CS.paint.pick, true);
    if (new URLSearchParams(location.search).has('test')) (window as unknown as Record<string, unknown>).__paint = state.current;
  }, [game]);

  useEffect(() => {
    if (level === null) return;
    const s = state.current;
    s.level = level;
    s.sails = newSails(level);
    s.water = 0;
    s.sink = 0;
    s.sinking = false;
    s.shot = { x: SLING.x, y: SLING.y, vx: 0, vy: 0, flying: false, color: level === 2 ? WATER : 0 };
    s.won = false;
    s.flag = 0;
    setWon(false);
  }, [round, level]);

  const pick = (l: number) => {
    game.playSfx('click');
    game.sayLine(CS.paint.intro[l]);
    setLevel(l);
    setRound((r) => r + 1);
  };

  useEffect(() => {
    if (level === null) return;
    const cv = canvas.current!;
    const g = cv.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let time = 0;

    const toLocal = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const onDown = (e: PointerEvent) => {
      const s = state.current;
      if (s.shot.flying) return;
      const p = toLocal(e);
      if (Math.hypot(p.x - s.shot.x, p.y - s.shot.y) < 90) {
        s.drag = true;
        cv.setPointerCapture?.(e.pointerId);
      }
    };
    const onMove = (e: PointerEvent) => {
      const s = state.current;
      if (!s.drag) return;
      const p = toLocal(e);
      let dx = p.x - SLING.x;
      let dy = p.y - SLING.y;
      const d = Math.hypot(dx, dy);
      if (d > MAX_PULL) {
        dx = (dx / d) * MAX_PULL;
        dy = (dy / d) * MAX_PULL;
      }
      s.shot.x = SLING.x + dx;
      s.shot.y = SLING.y + dy;
    };
    const onUp = () => {
      const s = state.current;
      if (!s.drag) return;
      s.drag = false;
      const dx = SLING.x - s.shot.x;
      const dy = SLING.y - s.shot.y;
      if (Math.hypot(dx, dy) < 15) {
        s.shot.x = SLING.x;
        s.shot.y = SLING.y;
        return;
      }
      s.shot.vx = dx * POWER;
      s.shot.vy = dy * POWER;
      s.shot.flying = true;
      game.playSfx('click');
    };
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);

    const splash = (x: number, y: number, color: string, n = 14) => {
      for (let i = 0; i < n; i++)
        state.current.drops.push({ x, y, vx: (Math.random() - 0.5) * 360, vy: -120 - Math.random() * 260, life: 0.8, color });
    };
    const reload = () => {
      const s = state.current;
      // úroveň 3: pořád vodní (modré) balónky
      const color = s.level === 2 ? WATER : (s.shot.color + 1) % COLORS.length;
      s.shot = { x: SLING.x, y: SLING.y, vx: 0, vy: 0, flying: false, color };
    };

    const step = (dt: number) => {
      const s = state.current;
      time += dt;
      // loď: 1) pomalu se houpe, 2) rychle pluje sem a tam, 3) středně – a s vodou zpomaluje
      if (s.level === 0) s.shipX = 650 + Math.sin(time * 0.3) * 40;
      else if (s.level === 1) s.shipX = 640 + Math.sin(time * 0.85) * 170;
      else s.shipX = 640 + Math.sin(time * 0.55) * 120 * (1 - s.water / (SINK_HITS + 1));
      if (s.sinking) {
        s.sink = Math.min(1, s.sink + dt * 0.45);
        if (s.sink < 1 && Math.random() < 0.5)
          s.drops.push({ x: s.shipX + (Math.random() - 0.5) * 300, y: SEA + 10, vx: 0, vy: -60 - Math.random() * 80, life: 0.8, color: '#e7f5ff' });
        if (s.sink >= 1 && !s.won) {
          s.won = true;
          setWon(true);
          game.npcGameDone('pirate', CS.npcs.pirate.doneSunk);
        }
      }
      const sh = s.shot;
      if (sh.flying) {
        sh.vy += GRAV * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        // úroveň 3: vodní balónek do trupu lodi
        if (s.level === 2 && !s.sinking) {
          const hullTop = SEA - 82 + s.water * 6;
          if (sh.x > s.shipX - 200 && sh.x < s.shipX + 205 && sh.y > hullTop - R && sh.y < SEA + 10) {
            s.water++;
            splash(sh.x, sh.y, '#74c0fc', 18);
            game.playSfx('place');
            if (s.water >= SINK_HITS) {
              s.sinking = true;
              game.playSfx('success');
              game.sayLine(CS.paint.sunk);
            } else game.sayLine(CS.paint.splash[(s.water - 1) % CS.paint.splash.length]);
            reload();
            return;
          }
        }
        for (const sail of s.level === 2 ? [] : s.sails) {
          // obarvená plachta balónek propustí – trefí se další bílá (jinak by přední plachta zakrývala zadní)
          if (sail.color) continue;
          const sx = s.shipX + sail.dx - sail.w / 2;
          if (sh.x > sx - R && sh.x < sx + sail.w + R && sh.y > sail.top - R && sh.y < sail.top + sail.h + R) {
            const color = COLORS[sh.color];
            sail.color = color;
            sail.wobble = 1;
            splash(sh.x, sh.y, color);
            game.playSfx('place');
            game.sayLine(sail.kind === 'barrel' ? `${CS.paint.colors[sh.color]} ${CS.paint.barrel}` : CS.paint.colors[sh.color]);
            reload();
            if (!s.won && s.sails.every((q) => q.color)) {
              s.won = true;
              setWon(true);
              game.npcGameDone('pirate');
            }
            return;
          }
        }
        if (sh.y > SEA) {
          splash(sh.x, SEA, '#a5d8ff', 10);
          game.playSfx('soft');
          const now = performance.now();
          if (now - s.lastMiss > 2500) {
            s.lastMiss = now;
            game.sayLine(CS.paint.miss[Math.floor(Math.random() * CS.paint.miss.length)]);
          }
          reload();
        } else if (sh.x > W + 60 || sh.x < -60) reload();
      }
      for (const sail of s.sails) sail.wobble = Math.max(0, sail.wobble - dt * 2);
      for (const d of s.drops) {
        d.vy += GRAV * 0.6 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.life -= dt;
      }
      s.drops = s.drops.filter((d) => d.life > 0);
      if (s.won) s.flag = Math.min(1, s.flag + dt * 0.8);
    };

    const draw = () => {
      const s = state.current;
      const sky = g.createLinearGradient(0, 0, 0, SEA);
      sky.addColorStop(0, '#74c0fc');
      sky.addColorStop(1, '#d0f4f7');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      // sluníčko
      g.fillStyle = '#ffe066';
      g.beginPath();
      g.arc(820, 70, 36, 0, Math.PI * 2);
      g.fill();
      // duha po výhře
      if (s.won) {
        ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => {
          g.strokeStyle = c;
          g.lineWidth = 10;
          g.globalAlpha = s.flag;
          g.beginPath();
          g.arc(s.shipX, SEA + 40, 330 - i * 11, Math.PI * 1.08, Math.PI * 1.92);
          g.stroke();
          g.globalAlpha = 1;
        });
      }
      // pirátská loď
      const bx = s.shipX;
      const bob = Math.sin(time * (s.level === 1 ? 2.6 : 1.6)) * (s.level === 1 ? 8 : 4);
      g.save();
      // úroveň 3: loď s vodou sedí níž a naklání se, při potápění zajede pod hladinu
      const sinkY = s.water * 7 + s.sink * 340;
      g.translate(bx, bob + sinkY);
      g.rotate((s.water * 0.012 + s.sink * 0.12) * (s.level === 2 ? 1 : 0));
      g.translate(-bx, 0);
      g.fillStyle = '#8b4513';
      g.beginPath();
      g.moveTo(bx - 190, SEA - 70);
      g.lineTo(bx + 200, SEA - 70);
      g.lineTo(bx + 150, SEA + 10);
      g.lineTo(bx - 150, SEA + 10);
      g.closePath();
      g.fill();
      g.fillStyle = '#5c2b12';
      g.fillRect(bx - 195, SEA - 78, 400, 12);
      g.fillStyle = '#ffd43b';
      for (const x of [-100, -30, 40, 110]) {
        g.beginPath();
        g.arc(bx + x, SEA - 35, 9, 0, Math.PI * 2);
        g.fill();
      }
      // stěžně a plachty
      for (const sail of s.sails) {
        const mx = bx + sail.dx;
        if (sail.kind === 'barrel') {
          // sud na palubě (úroveň 2) – po zásahu barevný
          const wob = Math.sin(time * 18) * 3 * sail.wobble;
          g.fillStyle = sail.color ?? '#c08552';
          g.strokeStyle = '#5c2b12';
          g.lineWidth = 3;
          g.fillRect(mx - sail.w / 2 + wob, sail.top, sail.w, sail.h);
          g.strokeRect(mx - sail.w / 2 + wob, sail.top, sail.w, sail.h);
          g.fillStyle = '#495057';
          g.fillRect(mx - sail.w / 2 + wob, sail.top + 10, sail.w, 5);
          g.fillRect(mx - sail.w / 2 + wob, sail.top + sail.h - 15, sail.w, 5);
          continue;
        }
        g.fillStyle = '#6b3f1d';
        g.fillRect(mx - 4, sail.top - 20, 8, SEA - 70 - (sail.top - 20));
        const wob = Math.sin(time * 18) * 4 * sail.wobble;
        g.fillStyle = sail.color ?? '#ffffff';
        g.strokeStyle = '#adb5bd';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(mx - sail.w / 2, sail.top);
        g.quadraticCurveTo(mx + wob, sail.top + 10, mx + sail.w / 2, sail.top);
        g.lineTo(mx + sail.w / 2 + 6, sail.top + sail.h);
        g.quadraticCurveTo(mx, sail.top + sail.h + 14, mx - sail.w / 2 - 6, sail.top + sail.h);
        g.closePath();
        g.fill();
        g.stroke();
      }
      // vlajka (po výhře vyjede nahoru)
      const fy = 120 - s.flag * 40;
      g.fillStyle = '#6b3f1d';
      g.fillRect(bx - 3, fy - 10, 6, 40);
      g.fillStyle = s.won ? '#f06595' : '#e03131';
      g.fillRect(bx + 3, fy - 10, 44, 28);
      g.fillStyle = '#ffd43b';
      g.beginPath();
      g.arc(bx + 25, fy + 4, 7, 0, Math.PI * 2);
      g.fill();
      // pirát Fousek na palubě mává (při potápění už je v kruhu ve vodě)
      if (s.sink < 0.3) {
      g.fillStyle = '#f6c9a3';
      g.fillRect(bx + 140, SEA - 125, 28, 28);
      g.fillStyle = '#212529';
      g.fillRect(bx + 138, SEA - 104, 32, 12);
      g.fillStyle = '#e03131';
      g.fillRect(bx + 138, SEA - 132, 32, 10);
      g.fillStyle = '#f8f9fa';
      g.fillRect(bx + 140, SEA - 96, 28, 26);
      }
      g.restore();
      // moře s vlnkami
      g.fillStyle = '#3d8fe0';
      g.fillRect(0, SEA, W, H - SEA);
      g.strokeStyle = 'rgba(255,255,255,0.6)';
      g.lineWidth = 3;
      for (let x = 0; x < W; x += 60) {
        const y = SEA + 25 + Math.sin(x * 0.05 + time * 2) * 4;
        g.beginPath();
        g.arc(x + 30, y, 14, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      }
      // úroveň 3: pirát Fousek se vesele koupe v nafukovacím kruhu
      if (s.sink >= 0.3) {
        const px = bx + 40;
        const py = SEA - 6 + Math.sin(time * 2.4) * 5;
        g.save();
        g.globalAlpha = Math.min(1, (s.sink - 0.3) * 3);
        g.fillStyle = '#f6c9a3';
        g.fillRect(px - 15, py - 44, 30, 30);
        g.fillStyle = '#212529';
        g.fillRect(px - 17, py - 22, 34, 10); // vousy
        g.fillStyle = '#fff';
        g.fillRect(px - 8, py - 21, 16, 3); // smích
        g.fillStyle = '#e03131';
        g.fillRect(px - 17, py - 52, 34, 10); // šátek
        g.fillStyle = '#212529';
        g.fillRect(px - 8, py - 36, 4, 4);
        g.fillRect(px + 4, py - 36, 4, 4);
        // nafukovací kruh (červeno-bílý)
        for (let i = 0; i < 8; i++) {
          g.strokeStyle = i % 2 ? '#fff' : '#e03131';
          g.lineWidth = 12;
          g.beginPath();
          g.ellipse(px, py, 38, 13, 0, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
          g.stroke();
        }
        // mávající ruka
        g.strokeStyle = '#f6c9a3';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(px + 20, py - 10);
        g.lineTo(px + 34, py - 40 + Math.sin(time * 8) * 6);
        g.stroke();
        g.restore();
      }

      // naše loďka s prakem
      g.fillStyle = '#a0522d';
      g.beginPath();
      g.moveTo(60, SEA - 20);
      g.lineTo(240, SEA - 20);
      g.lineTo(210, SEA + 15);
      g.lineTo(90, SEA + 15);
      g.closePath();
      g.fill();
      g.strokeStyle = '#8b4513';
      g.lineWidth = 12;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(SLING.x, SEA - 20);
      g.lineTo(SLING.x, SLING.y + 40);
      g.moveTo(SLING.x, SLING.y + 40);
      g.lineTo(SLING.x - 22, SLING.y);
      g.moveTo(SLING.x, SLING.y + 40);
      g.lineTo(SLING.x + 22, SLING.y);
      g.stroke();
      const sh = s.shot;
      if (!sh.flying) {
        g.strokeStyle = '#495057';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(SLING.x - 22, SLING.y);
        g.lineTo(sh.x, sh.y);
        g.lineTo(SLING.x + 22, SLING.y);
        g.stroke();
        if (s.drag) {
          let px = sh.x;
          let py = sh.y;
          const vx = (SLING.x - sh.x) * POWER;
          let vy = (SLING.y - sh.y) * POWER;
          g.fillStyle = 'rgba(255,255,255,0.9)';
          for (let i = 0; i < 22; i++) {
            for (let k = 0; k < 4; k++) {
              vy += GRAV * 0.012;
              px += vx * 0.012;
              py += vy * 0.012;
            }
            if (py > SEA) break;
            g.beginPath();
            g.arc(px, py, 5, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
      // balónek s barvou
      g.fillStyle = COLORS[sh.color];
      g.beginPath();
      g.arc(sh.x, sh.y, R, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.6)';
      g.beginPath();
      g.arc(sh.x - 5, sh.y - 6, 5, 0, Math.PI * 2);
      g.fill();
      // kapky barvy
      for (const d of s.drops) {
        g.globalAlpha = Math.max(0, d.life / 0.8);
        g.fillStyle = d.color;
        g.beginPath();
        g.arc(d.x, d.y, 6, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      step(dt);
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      cv.removeEventListener('pointerdown', onDown);
      cv.removeEventListener('pointermove', onMove);
      cv.removeEventListener('pointerup', onUp);
      cv.removeEventListener('pointercancel', onUp);
    };
  }, [game, level === null]);

  return (
    <div className="overlay dim">
      <div className="card sling-card">
        <button className="round-btn ghost close" aria-label={CS.ui.close} onClick={() => game.closeOverlay()}>
          <IconClose />
        </button>
        <div className="puzzle-head" aria-hidden>
          ⛵🎨
        </div>
        {level === null ? (
          <div className="sling-levels">
            {[0, 1, 2].map((i) => (
              <button key={i} className="sling-level" data-level={i + 1} aria-label={CS.paint.levels[i]} onClick={() => pick(i)}>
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
          <canvas ref={canvas} width={W} height={H} className="sling-canvas paint-canvas" data-level={level + 1} />
        )}
        <div className="success-actions">
          {level !== null && (
            <button className="go-btn secondary" aria-label={CS.paint.other} onClick={() => setLevel(null)}>
              ⛵
            </button>
          )}
          {level !== null && (
            <button className="go-btn secondary" aria-label={CS.sling.again} onClick={() => setRound((r) => r + 1)}>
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
