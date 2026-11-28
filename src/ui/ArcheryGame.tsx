import { useEffect, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import { IconClose, IconStar } from './Icons';

/**
 * Lukostřelba s lukostřelcem Tomíkem – pohled z první osoby.
 * Prstem se posouvá červený zaměřovač (kousek nad prstem, ať ho prst nezakrývá),
 * po zvednutí prstu letí šíp s přísavkou rovně na zamířené místo a na terči drží.
 * Pět zásahů = hotovo. Po třech zásazích se terč začne pomalu pohybovat.
 * Žádná prohra, žádná časomíra – minutý šíp jen spadne do trávy.
 */
const W = 900;
const H = 560;
const HORIZON = 300;
const R = 108;
const RINGS: Array<[number, string]> = [
  [R, '#e03131'],
  [R * 0.78, '#f8f9fa'],
  [R * 0.56, '#1c7ed6'],
  [R * 0.34, '#f8f9fa'],
  [R * 0.2, '#fcc419'],
];
const GOAL = 5;
const FLIGHT = 0.42;
const AIM_OFFSET = 85;
const HINT_MS = 7000;
const BOW = { x: 640, y: 455 };

interface Stuck {
  dx: number;
  dy: number;
  t: number;
}
interface Flight {
  tx: number;
  ty: number;
  t: number;
}
interface Fallen {
  x: number;
  y: number;
  t: number;
}

export function ArcheryGame({ game }: { game: GameController }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hits, setHits] = useState(0);
  const [won, setWon] = useState(false);
  const [round, setRound] = useState(0);
  const state = useRef({
    aim: { x: 300, y: 380 },
    aiming: false,
    flight: null as Flight | null,
    stuck: [] as Stuck[],
    fallen: [] as Fallen[],
    hits: 0,
    won: false,
    targetX: W / 2,
    targetY: 250,
    lastAction: performance.now(),
    lastMiss: 0,
  });

  useEffect(() => {
    game.sayLine(`${CS.npcs.archer.hello} ${CS.archery.aim}`);
    if (new URLSearchParams(location.search).has('test')) (window as unknown as Record<string, unknown>).__archery = state.current;
  }, [game]);

  useEffect(() => {
    const s = state.current;
    s.stuck = [];
    s.fallen = [];
    s.flight = null;
    s.hits = 0;
    s.won = false;
    s.aim = { x: 300, y: 380 };
    s.lastAction = performance.now();
    setHits(0);
    setWon(false);
  }, [round]);

  useEffect(() => {
    const cv = canvas.current!;
    const g = cv.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let time = 0;

    const toLocal = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const setAim = (e: PointerEvent) => {
      const p = toLocal(e);
      state.current.aim = { x: Math.max(20, Math.min(W - 20, p.x)), y: Math.max(20, Math.min(H - 60, p.y - AIM_OFFSET)) };
    };
    const onDown = (e: PointerEvent) => {
      const s = state.current;
      if (s.flight || s.won) return;
      cv.setPointerCapture?.(e.pointerId);
      s.aiming = true;
      s.lastAction = performance.now();
      setAim(e);
    };
    const onMove = (e: PointerEvent) => {
      const s = state.current;
      if (!s.aiming) return;
      s.lastAction = performance.now();
      setAim(e);
    };
    const onUp = () => {
      const s = state.current;
      if (!s.aiming) return;
      s.aiming = false;
      s.flight = { tx: s.aim.x, ty: s.aim.y, t: 0 };
      game.playSfx('click');
    };
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);

    const land = (f: Flight) => {
      const s = state.current;
      const dx = f.tx - s.targetX;
      const dy = f.ty - s.targetY;
      const d = Math.hypot(dx, dy);
      if (d <= R) {
        s.stuck.push({ dx, dy, t: 0 });
        s.hits++;
        setHits(s.hits);
        game.playSfx('place');
        if (s.hits >= GOAL) {
          s.won = true;
          setWon(true);
          game.npcGameDone('archer');
        } else if (s.hits === 3) {
          game.sayLine(CS.archery.moving);
        } else if (d < RINGS[4][0]) {
          game.sayLine(CS.archery.bull);
        } else {
          game.sayLine(CS.archery.hit[s.hits % CS.archery.hit.length]);
        }
      } else {
        // minul – šíp jemně spadne do trávy
        s.fallen.push({ x: f.tx, y: Math.max(f.ty, HORIZON + 40), t: 0 });
        game.playSfx('soft');
        const now = performance.now();
        if (now - s.lastMiss > 3000) {
          s.lastMiss = now;
          game.sayLine(CS.archery.miss[Math.floor(Math.random() * CS.archery.miss.length)]);
        }
      }
    };

    const step = (dt: number) => {
      const s = state.current;
      time += dt;
      // po třech zásazích se terč pomalu kývá ze strany na stranu
      s.targetX = s.hits >= 3 && !s.won ? W / 2 + Math.sin(time * 0.7) * 150 : s.targetX + (W / 2 - s.targetX) * Math.min(1, dt * 2);
      if (s.flight) {
        s.flight.t += dt / FLIGHT;
        if (s.flight.t >= 1) {
          const f = s.flight;
          s.flight = null;
          land(f);
        }
      }
      for (const a of s.stuck) a.t += dt;
      for (const a of s.fallen) a.t += dt;
      s.fallen = s.fallen.filter((a) => a.t < 2.5);
    };

    /** Šíp s přísavkou zepředu (zapíchnutý v terči): přísavka + kousek dříku. */
    const stuckArrow = (x: number, y: number, k: number, wob: number) => {
      g.save();
      g.translate(x, y);
      g.rotate(wob);
      g.strokeStyle = '#e8590c';
      g.lineWidth = 7 * k;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(46 * k, 52 * k);
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(40 * k, 46 * k);
      g.lineTo(58 * k, 52 * k);
      g.lineTo(46 * k, 64 * k);
      g.closePath();
      g.fill();
      g.fillStyle = '#e03131';
      g.beginPath();
      g.ellipse(0, 0, 13 * k, 11 * k, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.beginPath();
      g.arc(-3 * k, -3 * k, 4 * k, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };

    const draw = () => {
      const s = state.current;
      // obloha a krajina
      const sky = g.createLinearGradient(0, 0, 0, HORIZON);
      sky.addColorStop(0, '#74c0fc');
      sky.addColorStop(1, '#d0ebff');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, HORIZON);
      g.fillStyle = '#ffe066';
      g.beginPath();
      g.arc(780, 70, 34, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#8ce99a';
      g.beginPath();
      g.moveTo(0, HORIZON);
      g.quadraticCurveTo(200, HORIZON - 70, 420, HORIZON);
      g.quadraticCurveTo(650, HORIZON - 90, W, HORIZON);
      g.fill();
      // stromy v dálce (kostičkové)
      for (const [x, h] of [
        [70, 90],
        [150, 70],
        [760, 100],
        [850, 75],
      ]) {
        g.fillStyle = '#8d5524';
        g.fillRect(x - 6, HORIZON - h * 0.45, 12, h * 0.45);
        g.fillStyle = '#2f9e44';
        g.fillRect(x - 30, HORIZON - h, 60, h * 0.6);
      }
      const grass = g.createLinearGradient(0, HORIZON, 0, H);
      grass.addColorStop(0, '#69db7c');
      grass.addColorStop(1, '#40c057');
      g.fillStyle = grass;
      g.fillRect(0, HORIZON, W, H - HORIZON);
      // terč na stojanu
      const tx = s.targetX;
      const ty = s.targetY;
      g.strokeStyle = '#8b5a2b';
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(tx - 50, ty + 40);
      g.lineTo(tx - 80, HORIZON + 55);
      g.moveTo(tx + 50, ty + 40);
      g.lineTo(tx + 80, HORIZON + 55);
      g.stroke();
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.beginPath();
      g.ellipse(tx, HORIZON + 58, 110, 14, 0, 0, Math.PI * 2);
      g.fill();
      for (const [r, c] of RINGS) {
        g.fillStyle = c;
        g.beginPath();
        g.arc(tx, ty, r, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = '#495057';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(tx, ty, R, 0, Math.PI * 2);
      g.stroke();
      // zapíchnuté šípy (při zásahu se chvilku chvějí)
      for (const a of s.stuck) stuckArrow(tx + a.dx, ty + a.dy, 0.75, a.t < 0.6 ? Math.sin(a.t * 40) * 0.12 * (1 - a.t / 0.6) : 0);
      // šípy v trávě
      for (const a of s.fallen) {
        g.globalAlpha = Math.max(0, 1 - a.t / 2.5);
        g.save();
        g.translate(a.x, a.y);
        g.rotate(-0.25);
        g.fillStyle = '#e8590c';
        g.fillRect(-28, -3, 56, 6);
        g.fillStyle = '#e03131';
        g.beginPath();
        g.ellipse(-32, 0, 6, 9, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.globalAlpha = 1;
      }
      // letící šíp: z luku rovně do zamířeného místa, zmenšuje se do dálky
      if (s.flight) {
        const f = s.flight;
        const k = f.t;
        const x = BOW.x + (f.tx - BOW.x) * k;
        const y = BOW.y + (f.ty - BOW.y) * k;
        const scale = 1 - 0.65 * k;
        const ang = Math.atan2(f.ty - BOW.y, f.tx - BOW.x);
        g.save();
        g.translate(x, y);
        g.rotate(ang);
        g.fillStyle = '#e8590c';
        g.fillRect(-90 * scale, -4 * scale, 90 * scale, 8 * scale);
        g.fillStyle = '#fff';
        g.fillRect(-92 * scale, -10 * scale, 20 * scale, 20 * scale);
        g.fillStyle = '#e03131';
        g.beginPath();
        g.ellipse(4 * scale, 0, 9 * scale, 13 * scale, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      // luk a ruka (vpravo dole, jako z pohledu střelce)
      const ang = Math.atan2(s.aim.y - BOW.y, s.aim.x - BOW.x);
      g.save();
      g.translate(BOW.x, BOW.y);
      g.rotate(ang + Math.PI / 2);
      g.strokeStyle = '#8b4513';
      g.lineWidth = 14;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(0, 70, 150, Math.PI * 1.2, Math.PI * 1.8);
      g.stroke();
      const pull = s.aiming ? 45 : 8;
      const end1 = { x: Math.cos(Math.PI * 1.2) * 150, y: 70 + Math.sin(Math.PI * 1.2) * 150 };
      const end2 = { x: Math.cos(Math.PI * 1.8) * 150, y: 70 + Math.sin(Math.PI * 1.8) * 150 };
      g.strokeStyle = '#f8f9fa';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(end1.x, end1.y);
      g.lineTo(0, end1.y + 10 + pull);
      g.lineTo(end2.x, end2.y);
      g.stroke();
      // nasazený šíp s přísavkou (když zrovna neletí)
      if (!s.flight && !s.won) {
        g.fillStyle = '#e8590c';
        g.fillRect(-4, -80 + 0, 8, end1.y + 10 + pull + 80);
        g.fillStyle = '#e03131';
        g.beginPath();
        g.ellipse(0, -84, 12, 9, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      g.fillStyle = '#f6c9a3';
      g.strokeStyle = '#c98a6b';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(BOW.x - 18, BOW.y);
      g.lineTo(BOW.x + 18, BOW.y);
      g.lineTo(W, H - 10);
      g.lineTo(W - 70, H + 20);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#2f9e44';
      g.fillRect(W - 110, H - 40, 140, 60); // rukáv
      // zaměřovač
      if (!s.won) {
        const { x, y } = s.aim;
        g.strokeStyle = '#e03131';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(x, y, 30, 0, Math.PI * 2);
        g.stroke();
        g.lineWidth = 3;
        for (const [ax, ay, bx, by] of [
          [x - 48, y, x - 18, y],
          [x + 18, y, x + 48, y],
          [x, y - 48, x, y - 18],
          [x, y + 18, x, y + 48],
        ]) {
          g.beginPath();
          g.moveTo(ax, ay);
          g.lineTo(bx, by);
          g.stroke();
        }
        g.fillStyle = '#e03131';
        g.beginPath();
        g.arc(x, y, 4, 0, Math.PI * 2);
        g.fill();
      }
      // nápověda po nečinnosti: ručička ukáže, kam posunout zaměřovač
      if (!s.won && !s.aiming && !s.flight && performance.now() - s.lastAction > HINT_MS) {
        const k = (time % 2) / 2;
        const hx = s.aim.x + (s.targetX - s.aim.x) * k;
        const hy = s.aim.y + AIM_OFFSET + (s.targetY - s.aim.y) * k;
        g.font = '54px system-ui';
        g.fillText('👆', hx - 20, hy + 20);
      }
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
  }, [game]);

  return (
    <div className="overlay dim">
      <div className="card sling-card">
        <button className="round-btn ghost close" aria-label={CS.ui.close} onClick={() => game.closeOverlay()}>
          <IconClose />
        </button>
        <div className="puzzle-head" aria-hidden>
          🏹🎯
        </div>
        <div className="dots-progress archery-hits" aria-hidden>
          {Array.from({ length: GOAL }, (_, i) => (
            <span key={i} className={`dots-step ${i < hits ? 'done' : i === hits ? 'now' : ''}`} />
          ))}
        </div>
        <canvas ref={canvas} width={W} height={H} className="sling-canvas archery-canvas" />
        <div className="success-actions">
          <button className="go-btn secondary" aria-label={CS.sling.again} onClick={() => setRound((r) => r + 1)}>
            🔄
          </button>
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
