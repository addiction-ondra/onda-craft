import { useEffect, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { CS } from '../i18n/cs';
import {
  BALLOON_GOAL,
  balloonX,
  hintBalloon,
  newBalloons,
  shootBalloons,
  specialPos,
  stepBalloons,
  type Balloon,
  type BalloonState,
  type Special,
} from '../game/balloons';
import { IconStar } from './Icons';
import { AH, AIM_OFFSET, AW, drawAim, drawBowAndHand, drawFlightArrow, FLIGHT, type ArrowFlight } from './archeryDraw';

/**
 * Létající balónky u lukostřelce Tomíka – míří se stejně jako na terč (zaměřovač nad prstem,
 * po zvednutí prstu letí šíp). Občas přeletí opička v horkovzdušném balónu (looping)
 * nebo Santa se soby (vypadnou dárky). 10 bodů = hotovo, bez prohry.
 */
const HORIZON = 330;
const HINT_MS = 7000;

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function drawBalloon(g: CanvasRenderingContext2D, b: Balloon, x: number): void {
  const { y, r } = b;
  // provázek
  g.strokeStyle = 'rgba(80,90,100,0.7)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x, y + r * 1.2);
  g.bezierCurveTo(x - 10, y + r * 1.7, x + 10, y + r * 2.1, x - 4, y + r * 2.6);
  g.stroke();
  // uzlík
  g.fillStyle = shade(b.color, 0.75);
  g.beginPath();
  g.moveTo(x - 7, y + r * 1.22);
  g.lineTo(x + 7, y + r * 1.22);
  g.lineTo(x, y + r * 1.1);
  g.fill();
  // balónek s přechodem a odleskem
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.25);
  grad.addColorStop(0, shade(b.color, 1.35));
  grad.addColorStop(0.55, b.color);
  grad.addColorStop(1, shade(b.color, 0.7));
  g.fillStyle = grad;
  g.beginPath();
  g.ellipse(x, y, r, r * 1.18, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.beginPath();
  g.ellipse(x - r * 0.42, y - r * 0.5, r * 0.16, r * 0.3, -0.5, 0, Math.PI * 2);
  g.fill();
  if (b.label) {
    g.font = `900 ${Math.round(r * 0.95)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(60,40,70,0.8)';
    g.strokeText(b.label, x, y + 2);
    g.fillStyle = '#fff';
    g.fillText(b.label, x, y + 2);
  }
}

/** Opička v horkovzdušném balónu (pruhovaný balón, proutěný koš, opička mává). */
function drawMonkey(g: CanvasRenderingContext2D, sp: Special, time: number): void {
  const p = specialPos(sp);
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.spin * 0.15);
  // balón
  const stripes = ['#e03131', '#fcc419', '#e03131', '#fcc419', '#e03131'];
  for (let i = 0; i < stripes.length; i++) {
    g.fillStyle = stripes[i];
    g.beginPath();
    g.ellipse(0, -80, 62 - i * 12.4, 66, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.ellipse(-22, -105, 10, 20, -0.4, 0, Math.PI * 2);
  g.fill();
  // lana
  g.strokeStyle = '#6b4a2b';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-30, -28);
  g.lineTo(-20, 20);
  g.moveTo(30, -28);
  g.lineTo(20, 20);
  g.stroke();
  // opička v koši
  g.fillStyle = '#8d5524';
  g.beginPath();
  g.arc(0, 8, 17, 0, Math.PI * 2);
  g.fill();
  for (const ex of [-16, 16]) {
    g.beginPath();
    g.arc(ex, 4, 7, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#f2c79b';
  g.beginPath();
  g.ellipse(0, 12, 11, 9, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1b1b1b';
  g.beginPath();
  g.arc(-5, 6, 2.2, 0, Math.PI * 2);
  g.arc(5, 6, 2.2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#7a3e1d';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 13, 5, 0.2, Math.PI - 0.2);
  g.stroke();
  // mávající ruka
  g.strokeStyle = '#8d5524';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(14, 22);
  g.lineTo(30, 6 + Math.sin(time * 8) * 6);
  g.stroke();
  // proutěný koš
  g.fillStyle = '#b8860b';
  g.fillRect(-24, 20, 48, 30);
  g.strokeStyle = '#8b6508';
  g.lineWidth = 2;
  for (let i = -18; i <= 18; i += 9) {
    g.beginPath();
    g.moveTo(i, 20);
    g.lineTo(i, 50);
    g.stroke();
  }
  g.restore();
}

/** Santa v saních se dvěma soby (bez červeného nosu – vlastní postavy). */
function drawSanta(g: CanvasRenderingContext2D, sp: Special, time: number): void {
  const p = specialPos(sp);
  const dir = Math.sign(sp.vx) || 1;
  g.save();
  g.translate(p.x, p.y + Math.sin(time * 3) * 5);
  g.scale(dir, 1);
  // sobi vpředu (ve směru letu)
  for (const rx of [70, 125]) {
    const bob = Math.sin(time * 9 + rx) * 4;
    g.fillStyle = '#9c6b3f';
    g.fillRect(rx - 22, -6 + bob, 44, 20); // tělo
    g.fillRect(rx + 14, -22 + bob, 12, 20); // krk
    g.beginPath();
    g.ellipse(rx + 26, -24 + bob, 11, 8, 0, 0, Math.PI * 2); // hlava
    g.fill();
    g.fillStyle = '#5c3d1e';
    g.beginPath();
    g.arc(rx + 35, -24 + bob, 3.5, 0, Math.PI * 2); // hnědý čumáček
    g.fill();
    g.fillStyle = '#1b1b1b';
    g.beginPath();
    g.arc(rx + 28, -27 + bob, 1.8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6b4a2b';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(rx + 22, -31 + bob); // parohy
    g.lineTo(rx + 16, -44 + bob);
    g.lineTo(rx + 10, -48 + bob);
    g.moveTo(rx + 17, -41 + bob);
    g.lineTo(rx + 22, -48 + bob);
    g.stroke();
    g.lineWidth = 4;
    for (const lx of [-16, -6, 8, 16]) {
      g.beginPath();
      g.moveTo(rx + lx, 12 + bob);
      g.lineTo(rx + lx + Math.sin(time * 12 + lx) * 5, 28 + bob);
      g.stroke();
    }
  }
  // postroj
  g.strokeStyle = '#c92a2a';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(30, 0);
  g.lineTo(110, 0);
  g.stroke();
  // saně
  g.fillStyle = '#c92a2a';
  g.beginPath();
  g.moveTo(-70, -10);
  g.lineTo(30, -10);
  g.quadraticCurveTo(42, 8, 30, 22);
  g.lineTo(-62, 22);
  g.closePath();
  g.fill();
  g.strokeStyle = '#fab005';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-78, 32);
  g.lineTo(34, 32);
  g.quadraticCurveTo(50, 30, 46, 18);
  g.stroke();
  // pytel s dárky
  g.fillStyle = '#8d5524';
  g.beginPath();
  g.ellipse(-48, -22, 22, 20, 0, 0, Math.PI * 2);
  g.fill();
  // Santa
  g.fillStyle = '#e03131';
  g.fillRect(-20, -34, 30, 28);
  g.fillStyle = '#f6c9a3';
  g.beginPath();
  g.arc(-5, -44, 11, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.ellipse(-3, -36, 12, 9, 0, 0, Math.PI * 2); // vous
  g.fill();
  g.fillStyle = '#e03131';
  g.beginPath();
  g.moveTo(-17, -50);
  g.lineTo(8, -50);
  g.lineTo(-14, -70);
  g.fill();
  g.fillStyle = '#fff';
  g.fillRect(-18, -53, 27, 6);
  g.beginPath();
  g.arc(-15, -71, 4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1b1b1b';
  g.beginPath();
  g.arc(0, -46, 1.8, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawGift(g: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  g.fillStyle = color;
  g.fillRect(x - 15, y - 15, 30, 30);
  g.fillStyle = '#fff3bf';
  g.fillRect(x - 3, y - 15, 6, 30);
  g.fillRect(x - 15, y - 3, 30, 6);
  g.beginPath();
  g.ellipse(x - 6, y - 19, 6, 4, -0.5, 0, Math.PI * 2);
  g.ellipse(x + 6, y - 19, 6, 4, 0.5, 0, Math.PI * 2);
  g.fill();
}

export function BalloonGame({ game, onOther }: { game: GameController; onOther: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [won, setWon] = useState(false);
  const [round, setRound] = useState(0);
  const st = useRef({
    s: newBalloons() as BalloonState,
    aim: { x: 300, y: 300 },
    aiming: false,
    flight: null as ArrowFlight | null,
    fallen: [] as Array<{ x: number; y: number; t: number }>,
    lastAction: performance.now(),
    lastMiss: 0,
    announced: null as Special | null,
  });

  useEffect(() => {
    game.sayLine(CS.archery.balloons.start);
    if (new URLSearchParams(location.search).has('test')) (window as unknown as Record<string, unknown>).__balloons = st.current;
  }, [game]);

  useEffect(() => {
    const r = st.current;
    r.s = newBalloons();
    r.flight = null;
    r.fallen = [];
    r.lastAction = performance.now();
    setScore(0);
    setWon(false);
  }, [round]);

  useEffect(() => {
    const cv = canvas.current!;
    const g = cv.getContext('2d')!;
    let raf = 0;
    let last = performance.now();

    const toLocal = (e: PointerEvent) => {
      const rc = cv.getBoundingClientRect();
      return { x: ((e.clientX - rc.left) / rc.width) * AW, y: ((e.clientY - rc.top) / rc.height) * AH };
    };
    const setAim = (e: PointerEvent) => {
      const p = toLocal(e);
      st.current.aim = { x: Math.max(20, Math.min(AW - 20, p.x)), y: Math.max(20, Math.min(AH - 60, p.y - AIM_OFFSET)) };
    };
    const onDown = (e: PointerEvent) => {
      const r = st.current;
      if (r.flight || r.s.won) return;
      cv.setPointerCapture?.(e.pointerId);
      r.aiming = true;
      r.lastAction = performance.now();
      setAim(e);
    };
    const onMove = (e: PointerEvent) => {
      if (!st.current.aiming) return;
      st.current.lastAction = performance.now();
      setAim(e);
    };
    const onUp = () => {
      const r = st.current;
      if (!r.aiming) return;
      r.aiming = false;
      r.flight = { tx: r.aim.x, ty: r.aim.y, t: 0 };
      game.playSfx('click');
    };
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);

    const land = (f: ArrowFlight) => {
      const r = st.current;
      const res = shootBalloons(r.s, f.tx, f.ty);
      r.s = res.state;
      if (res.hit) {
        setScore(r.s.score);
        if (res.hit === 'balloon') game.playSfx('collect');
        else game.playSfx('success');
        if (r.s.won) {
          setWon(true);
          game.npcGameDone('archer', CS.archery.balloons.done);
        } else if (res.hit === 'monkey') game.sayLine(CS.archery.balloons.monkey);
        else if (res.hit === 'santa') game.sayLine(CS.archery.balloons.santa);
        else game.sayLine(pick(CS.archery.balloons.pop));
      } else {
        r.fallen.push({ x: f.tx, y: Math.max(f.ty, HORIZON + 40), t: 0 });
        game.playSfx('soft');
        const now = performance.now();
        if (now - r.lastMiss > 3500) {
          r.lastMiss = now;
          game.sayLine(pick(CS.archery.balloons.miss));
        }
      }
    };

    const step = (dt: number) => {
      const r = st.current;
      r.s = stepBalloons(r.s, dt);
      // zvláštní letec se ohlásí, když přiletí
      if (r.s.special && r.s.special !== r.announced && r.s.special.hitT === null && r.announced?.kind !== r.s.special.kind) {
        r.announced = r.s.special;
        game.sayLine(r.s.special.kind === 'monkey' ? CS.archery.balloons.monkeyComing : CS.archery.balloons.santaComing);
      }
      if (!r.s.special) r.announced = null;
      if (r.flight) {
        r.flight.t += dt / FLIGHT;
        if (r.flight.t >= 1) {
          const f = r.flight;
          r.flight = null;
          land(f);
        }
      }
      for (const a of r.fallen) a.t += dt;
      r.fallen = r.fallen.filter((a) => a.t < 2.5);
    };

    const draw = () => {
      const r = st.current;
      const s = r.s;
      const time = s.time;
      // obloha
      const sky = g.createLinearGradient(0, 0, 0, HORIZON);
      sky.addColorStop(0, '#4dabf7');
      sky.addColorStop(1, '#d0ebff');
      g.fillStyle = sky;
      g.fillRect(0, 0, AW, AH);
      // sluníčko a mráčky
      g.fillStyle = '#ffe066';
      g.beginPath();
      g.arc(800, 70, 36, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)';
      for (const [cx, cy] of [
        [120 + ((time * 8) % 1000) - 100, 60],
        [470 + ((time * 5) % 1000) - 200, 110],
        [720 - ((time * 6) % 900) + 200, 200],
      ]) {
        const x = (((cx % 1100) + 1100) % 1100) - 100;
        g.beginPath();
        g.arc(x, cy, 26, 0, Math.PI * 2);
        g.arc(x + 28, cy - 10, 30, 0, Math.PI * 2);
        g.arc(x + 58, cy, 24, 0, Math.PI * 2);
        g.fill();
      }
      // zvláštní letec za balónky (je daleko)
      if (s.special) (s.special.kind === 'monkey' ? drawMonkey : drawSanta)(g, s.special, time);
      // balónky (vylétají zpoza kopečků)
      for (const b of s.balloons) drawBalloon(g, b, balloonX(b, time));
      // kopečky
      g.fillStyle = '#69db7c';
      g.beginPath();
      g.moveTo(0, HORIZON + 30);
      g.quadraticCurveTo(220, HORIZON - 40, 470, HORIZON + 20);
      g.quadraticCurveTo(700, HORIZON - 50, AW, HORIZON + 10);
      g.lineTo(AW, AH);
      g.lineTo(0, AH);
      g.fill();
      g.fillStyle = '#40c057';
      g.fillRect(0, HORIZON + 60, AW, AH);
      // dárky v trávě / padající
      for (const gift of s.gifts) drawGift(g, gift.x, gift.y, gift.color);
      // prásk – konfety
      for (const p of s.pops) {
        const k = p.t / 0.6;
        g.globalAlpha = 1 - k;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          g.fillStyle = i % 2 ? p.color : '#fff3bf';
          g.fillRect(p.x + Math.cos(a) * 70 * k - 4, p.y + Math.sin(a) * 70 * k - 4, 8, 8);
        }
        g.globalAlpha = 1;
      }
      // šípy v trávě
      for (const a of r.fallen) {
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
      drawFlightArrow(g, r.flight);
      drawBowAndHand(g, r.aim, r.aiming, !r.flight && !s.won);
      if (!s.won) drawAim(g, r.aim);
      // nápověda po nečinnosti: ručička ukáže na balónek
      if (!s.won && !r.aiming && !r.flight && performance.now() - r.lastAction > HINT_MS) {
        const h = hintBalloon(s);
        if (h) {
          const k = (time % 2) / 2;
          const hx = r.aim.x + (h.x - r.aim.x) * k;
          const hy = r.aim.y + AIM_OFFSET + (h.y - r.aim.y) * k;
          g.font = '54px system-ui';
          g.fillText('👆', hx - 20, hy + 20);
        }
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
    <>
      <div className="dots-progress archery-hits balloon-hits" data-score={score} aria-hidden>
        {Array.from({ length: BALLOON_GOAL }, (_, i) => (
          <span key={i} className={`dots-step ${i < score ? 'done' : i === score ? 'now' : ''}`} />
        ))}
      </div>
      <canvas ref={canvas} width={AW} height={AH} className="sling-canvas archery-canvas balloon-canvas" />
      <div className="success-actions">
        <button className="go-btn secondary" aria-label={CS.archery.other} onClick={onOther}>
          🎯
        </button>
        <button className="go-btn secondary" aria-label={CS.sling.again} onClick={() => setRound((n) => n + 1)}>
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
    </>
  );
}
