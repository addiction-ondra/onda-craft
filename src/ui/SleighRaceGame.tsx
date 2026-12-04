import { useEffect, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import {
  CRASH_S,
  curveAt,
  newRace,
  PLAYER_D,
  RACE_LEVELS,
  raceProgress,
  steer,
  stepRace,
  type RaceItem,
  type RaceLevel,
  type RaceState,
} from '../game/sleighRace';
import { CS } from '../i18n/cs';
import { IconStar } from './Icons';

/**
 * Závod na saních – pohled zezadu na Santovy saně se dvěma soby. Cesta ze sněhu se zatáčí
 * mezi kopci pod večerní oblohou se září. Prst posouvá saně doleva a doprava (saně jedou
 * tam, kde je prst). Sněhuláci, ledové kostky a hromádky sněhu jsou překážky – po nárazu se
 * saně zatočí, odskočí a sobi je vrátí na volnou stopu. Hvězdičky se sbírají. Bez prohry.
 */
const W = 900;
const H = 560;
const HORIZON = 205;
const PLAYER_Y = 478;
/** Hloubka → řádek obrazovky: y = HORIZON + K / d. */
const K = (PLAYER_Y - HORIZON) * PLAYER_D;
const DRAW_D = 70;
/** Perspektiva v řádku saní. */
const P0 = (PLAYER_Y - HORIZON) / (H - HORIZON);
/** Jak daleko od středu cesty saně můžou (část poloviční šířky cesty). */
const LAT = 0.78;
const HINT_MS = 6000;

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const halfW = (p: number) => 10 + 400 * p;
const depthToY = (d: number) => HORIZON + K / d;

interface View {
  s: RaceState;
  curve: number;
  bg: number;
  time: number;
  touchedAt: number;
  puffs: Array<{ x: number; y: number; vx: number; vy: number; t: number }>;
  sparkles: Array<{ x: number; y: number; t: number }>;
}

function drawSky(g: CanvasRenderingContext2D, v: View): void {
  const sky = g.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#1b2a5b');
  sky.addColorStop(0.55, '#5f3dc4');
  sky.addColorStop(1, '#f783ac');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, HORIZON + 2);
  // hvězdy
  for (let i = 0; i < 46; i++) {
    const x = (((i * 197) % W) + v.bg * 0.2 + W * 4) % W;
    const y = (i * 71) % (HORIZON - 60);
    g.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(v.time * 2 + i));
    g.fillStyle = '#fff';
    g.fillRect(x, y, 3, 3);
  }
  g.globalAlpha = 1;
  // měsíc
  g.fillStyle = '#fff9db';
  g.beginPath();
  g.arc(760 + v.bg * 0.05, 58, 30, 0, Math.PI * 2);
  g.fill();
  // polární záře – vlnité pruhy
  for (const [c, off, a] of [
    ['#63e6be', 0, 0.28],
    ['#b197fc', 1.7, 0.22],
  ] as Array<[string, number, number]>) {
    g.fillStyle = c;
    g.globalAlpha = a;
    g.beginPath();
    for (let x = 0; x <= W; x += 20) {
      const y = 70 + Math.sin(x / 120 + v.time * 0.6 + off) * 22 + off * 14;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    for (let x = W; x >= 0; x -= 20) g.lineTo(x, 112 + Math.sin(x / 90 + v.time * 0.5 + off) * 14 + off * 14);
    g.fill();
  }
  g.globalAlpha = 1;
  // zasněžené kopce a stromky na obzoru (posouvají se v zatáčkách)
  for (const [col, amp, base, speed] of [
    ['#bac8ff', 34, HORIZON - 10, 0.35],
    ['#dbe4ff', 22, HORIZON + 2, 0.7],
  ] as Array<[string, number, number, number]>) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, HORIZON + 4);
    for (let x = 0; x <= W; x += 15) g.lineTo(x, base - Math.abs(Math.sin((x + v.bg * speed) / 110)) * amp);
    g.lineTo(W, HORIZON + 4);
    g.fill();
  }
  for (let i = 0; i < 12; i++) {
    const x = ((((i * 83 + v.bg * 0.7) % (W + 80)) + W + 80) % (W + 80)) - 40;
    g.fillStyle = '#2b8a3e';
    g.beginPath();
    g.moveTo(x, HORIZON - 30 - (i % 3) * 6);
    g.lineTo(x - 12, HORIZON + 2);
    g.lineTo(x + 12, HORIZON + 2);
    g.fill();
  }
}

/** Střed cesty na řádku s perspektivou p (0 = obzor, 1 = dole). */
function roadCenter(v: View, p: number, camX: number): number {
  return W / 2 + v.curve * (1 - p) * (1 - p) * 330 - camX * halfW(p) * LAT;
}

function drawRoad(g: CanvasRenderingContext2D, v: View, camX: number): void {
  const L = RACE_LEVELS[v.s.level].length;
  for (let y = H; y > HORIZON; y -= 2) {
    const p = (y - HORIZON) / (H - HORIZON);
    const d = K / (y - HORIZON);
    const z = v.s.dist + d;
    const cx = roadCenter(v, p, camX);
    const hw = halfW(p);
    const band = Math.floor(z / 3) % 2 === 0;
    // sníh vedle cesty
    g.fillStyle = band ? '#f8f9fa' : '#e7f5ff';
    g.fillRect(0, y - 2, W, 2);
    // cesta z ledu
    g.fillStyle = band ? '#a5d8ff' : '#c5e4ff';
    g.fillRect(cx - hw, y - 2, hw * 2, 2);
    // okraj jako cukrová hůlka
    const edge = hw * 0.09;
    g.fillStyle = band ? '#e03131' : '#fff';
    g.fillRect(cx - hw - edge, y - 2, edge, 2);
    g.fillRect(cx + hw, y - 2, edge, 2);
    // čárky mezi stopami
    if (Math.floor(z / 2) % 2 === 0) {
      g.fillStyle = 'rgba(255,255,255,0.75)';
      const dw = Math.max(1, hw * 0.025);
      g.fillRect(cx - hw * 0.31 * 1 - dw, y - 2, dw * 2, 2);
      g.fillRect(cx + hw * 0.31 - dw, y - 2, dw * 2, 2);
    }
    // cílová čára
    if (Math.abs(z - L) < 0.6) {
      const n = 10;
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 === (Math.floor((z - L) * 2) & 1) ? '#212529' : '#fff';
        g.fillRect(cx - hw + (i * hw * 2) / n, y - 2, (hw * 2) / n, 2);
      }
    }
  }
}

function drawStar(g: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, color = '#ffd43b'): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = color;
  g.strokeStyle = '#f08c00';
  g.lineWidth = Math.max(1, r * 0.12);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

function drawItem(g: CanvasRenderingContext2D, it: RaceItem, x: number, y: number, sc: number, time: number): void {
  const u = 110 * sc;
  if (it.kind === 'star') {
    g.globalAlpha = 0.35;
    g.fillStyle = '#fff3bf';
    g.beginPath();
    g.arc(x, y - u * 0.55, u * 0.5, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    drawStar(g, x, y - u * 0.55, u * 0.38, Math.sin(time * 3 + it.id) * 0.4);
    return;
  }
  // stín
  g.fillStyle = 'rgba(30,60,120,0.18)';
  g.beginPath();
  g.ellipse(x, y, u * 0.5, u * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  if (it.kind === 'snowman') {
    g.fillStyle = '#fff';
    g.strokeStyle = '#a5d8ff';
    g.lineWidth = Math.max(1, u * 0.03);
    for (const [cy, r] of [
      [0.32, 0.32],
      [0.78, 0.24],
      [1.12, 0.17],
    ]) {
      g.beginPath();
      g.arc(x, y - u * cy, u * r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#e03131'; // šála
    g.fillRect(x - u * 0.2, y - u * 0.98, u * 0.4, u * 0.08);
    g.fillStyle = '#1b1b1b';
    g.fillRect(x - u * 0.08, y - u * 1.17, u * 0.04, u * 0.04);
    g.fillRect(x + u * 0.04, y - u * 1.17, u * 0.04, u * 0.04);
    g.fillStyle = '#f76707'; // mrkev
    g.beginPath();
    g.moveTo(x, y - u * 1.11);
    g.lineTo(x + u * 0.03, y - u * 1.07);
    g.lineTo(x - u * 0.03, y - u * 1.07);
    g.fill();
    g.fillStyle = '#1b1b1b'; // úsměv
    for (let i = -2; i <= 2; i++) g.fillRect(x + i * u * 0.035 - u * 0.012, y - u * 1.03 + Math.abs(i) * -u * 0.01, u * 0.024, u * 0.024);
  } else if (it.kind === 'ice') {
    const s = u * 0.62;
    g.fillStyle = '#74c0fc';
    g.fillRect(x - s / 2, y - s, s, s);
    g.fillStyle = '#d0ebff';
    g.beginPath();
    g.moveTo(x - s / 2, y - s);
    g.lineTo(x - s / 2 + s * 0.2, y - s * 1.2);
    g.lineTo(x + s / 2 + s * 0.2, y - s * 1.2);
    g.lineTo(x + s / 2, y - s);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(x - s * 0.36, y - s * 0.86, s * 0.12, s * 0.5);
  } else {
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(x, y - u * 0.05, u * 0.55, u * 0.32, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = '#e7f5ff';
    g.beginPath();
    g.ellipse(x + u * 0.12, y - u * 0.05, u * 0.3, u * 0.2, 0, Math.PI, 0);
    g.fill();
  }
}

/** Stromky a cukrové hůlky podél cesty. */
function drawSide(g: CanvasRenderingContext2D, v: View, camX: number, near: boolean): void {
  const first = Math.ceil((v.s.dist + 1) / 8) * 8;
  for (let z = first + DRAW_D; z >= first; z -= 8) {
    const d = z - v.s.dist;
    if (d < 1.2 || near !== d < PLAYER_D) continue;
    const y = depthToY(d);
    if (y > H + 200) continue;
    const p = (y - HORIZON) / (H - HORIZON);
    const cx = roadCenter(v, p, camX);
    const hw = halfW(p);
    const u = 120 * p;
    for (const side of [-1, 1]) {
      const x = cx + side * hw * 1.35;
      if ((z / 8) % 2 === 0) {
        // stromek
        g.fillStyle = '#2b8a3e';
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.moveTo(x, y - u * (1.4 - k * 0.35));
          g.lineTo(x - u * (0.28 + k * 0.08), y - u * (0.75 - k * 0.3));
          g.lineTo(x + u * (0.28 + k * 0.08), y - u * (0.75 - k * 0.3));
          g.fill();
        }
        g.fillStyle = '#fff';
        g.fillRect(x - u * 0.2, y - u * 0.98, u * 0.4, u * 0.05);
      } else {
        // cukrová hůlka
        g.lineWidth = Math.max(2, u * 0.08);
        g.lineCap = 'round';
        g.strokeStyle = '#fff';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y - u * 0.9);
        g.arc(x - side * u * 0.12, y - u * 0.9, u * 0.12, 0, Math.PI, true);
        g.stroke();
        g.strokeStyle = '#e03131';
        g.setLineDash([u * 0.08, u * 0.08]);
        g.stroke();
        g.setLineDash([]);
      }
    }
  }
}

function drawReindeerBack(g: CanvasRenderingContext2D, x: number, y: number, k: number, phase: number): void {
  const fur = '#8b5a2b';
  g.save();
  g.translate(x, y + Math.abs(Math.sin(phase)) * -6 * k);
  // nohy (cval)
  g.fillStyle = '#6b4423';
  for (const [dx, o] of [
    [-16, 0],
    [16, Math.PI],
  ] as Array<[number, number]>) {
    const lift = Math.max(0, Math.sin(phase + o)) * 12;
    g.fillRect(dx * k - 6 * k, 4 * k, 12 * k, (30 - lift) * k);
  }
  g.fillStyle = fur;
  g.beginPath();
  g.ellipse(0, 0, 30 * k, 26 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f8f9fa'; // ocásek
  g.beginPath();
  g.arc(0, -6 * k, 7 * k, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = fur; // hlava za tělem
  g.beginPath();
  g.ellipse(0, -36 * k, 16 * k, 15 * k, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#d9b38c';
  g.lineWidth = 5 * k;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 7 * k, -46 * k);
    g.lineTo(s * 20 * k, -74 * k);
    g.moveTo(s * 14 * k, -60 * k);
    g.lineTo(s * 28 * k, -62 * k);
    g.moveTo(s * 18 * k, -70 * k);
    g.lineTo(s * 12 * k, -82 * k);
    g.stroke();
  }
  g.fillStyle = '#c92a2a'; // postroj
  g.fillRect(-30 * k, -6 * k, 60 * k, 7 * k);
  g.restore();
}

function drawSleighBack(g: CanvasRenderingContext2D, x: number, y: number, rot: number, lift: number): void {
  g.save();
  g.translate(x, y - lift);
  g.rotate(rot);
  // lyžiny
  g.strokeStyle = '#fab005';
  g.lineWidth = 9;
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 66, 34);
    g.lineTo(s * 66, 10);
    g.stroke();
  }
  g.fillStyle = 'rgba(30,60,120,0.2)';
  g.beginPath();
  g.ellipse(0, 40 + lift, 96, 14, 0, 0, Math.PI * 2);
  g.fill();
  // Santa (záda) a pytel s dárky
  g.fillStyle = '#a5714a';
  g.beginPath();
  g.ellipse(42, -52, 30, 34, 0.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2f9e44';
  g.fillRect(30, -92, 22, 20);
  g.fillStyle = '#e03131';
  g.beginPath();
  g.ellipse(-14, -50, 40, 42, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f8f9fa';
  g.beginPath();
  g.ellipse(-14, -92, 26, 10, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e03131';
  g.beginPath();
  g.moveTo(-36, -96);
  g.quadraticCurveTo(-12, -150, 18, -120);
  g.lineTo(8, -98);
  g.fill();
  g.fillStyle = '#f8f9fa';
  g.beginPath();
  g.arc(20, -120, 9, 0, Math.PI * 2);
  g.fill();
  // korba saní
  g.fillStyle = '#e03131';
  g.strokeStyle = '#fab005';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-88, 18);
  g.lineTo(-92, -38);
  g.quadraticCurveTo(-90, -52, -74, -50);
  g.lineTo(74, -50);
  g.quadraticCurveTo(90, -52, 92, -38);
  g.lineTo(88, 18);
  g.quadraticCurveTo(0, 30, -88, 18);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = '#fab005';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-60, -10);
  g.quadraticCurveTo(-30, -34, 0, -10);
  g.quadraticCurveTo(30, 14, 60, -10);
  g.stroke();
  // lucerničky
  for (const s of [-1, 1]) {
    g.fillStyle = '#ffe066';
    g.beginPath();
    g.arc(s * 80, -30, 8, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

export function SleighRaceGame({ game, onOther }: { game: GameController; onOther: () => void }) {
  const [level, setLevel] = useState<RaceLevel | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (level === null) game.sayLine(CS.santa.race.pick);
  }, [game, level]);
  if (level === null)
    return (
      <div className="sling-levels race-levels">
        {RACE_LEVELS.map((_, i) => (
          <button
            key={i}
            className="sling-level"
            data-level={i + 1}
            aria-label={CS.santa.race.levels[i]}
            onClick={() => {
              game.playSfx('jingle');
              setLevel(i as RaceLevel);
            }}
          >
            <span className="archery-mode-pic" aria-hidden>
              🛷
            </span>
            <span className="sling-level-stars" aria-hidden>
              {Array.from({ length: i + 1 }, (_, k) => (
                <IconStar key={k} width="28" height="28" />
              ))}
            </span>
          </button>
        ))}
      </div>
    );
  return (
    <RaceRound
      key={`${level}-${round}`}
      game={game}
      level={level}
      onOther={onOther}
      onLevels={() => setLevel(null)}
      onAgain={() => setRound((n) => n + 1)}
    />
  );
}

function RaceRound({
  game,
  level,
  onOther,
  onLevels,
  onAgain,
}: {
  game: GameController;
  level: RaceLevel;
  onOther: () => void;
  onLevels: () => void;
  onAgain: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState({ progress: 0, stars: 0, won: false });
  const view = useRef<View>({ s: newRace(level), curve: 0, bg: 0, time: 0, touchedAt: 0, puffs: [], sparkles: [] });

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext('2d');
    if (!g) return;
    const v = view.current;
    v.touchedAt = performance.now();
    game.sayLine(CS.santa.race.start);
    game.playSfx('jingle');
    if (new URLSearchParams(location.search).has('test')) (window as unknown as Record<string, unknown>).__race = v;
    let lastVoice = 0;
    let raf = 0;
    let last = performance.now();
    let doneCalled = false;

    const toX = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      v.s = steer(v.s, (px - W / 2) / (W * 0.3));
      v.touchedAt = performance.now();
    };
    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
      toX(e);
    };
    const onMove = (e: PointerEvent) => {
      if (e.buttons || e.pointerType === 'touch') toX(e);
    };
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);

    const step = (dt: number) => {
      v.time += dt;
      const before = v.s;
      const r = stepRace(v.s, dt);
      v.s = r.state;
      const moved = v.s.dist - before.dist;
      // zatáčka se mění plynule; pozadí se v zatáčce posouvá
      v.curve += (curveAt(v.s.dist + 20) - v.curve) * Math.min(1, dt * 2);
      v.bg -= v.curve * moved * 6;
      const now = performance.now();
      const sx = roadCenter(v, P0, v.s.x * 0.6) + v.s.x * halfW(P0) * LAT;
      if (r.event === 'star') {
        game.playSfx('collect');
        for (let i = 0; i < 8; i++) v.sparkles.push({ x: sx + (Math.random() - 0.5) * 120, y: PLAYER_Y - 60 - Math.random() * 60, t: 0 });
        if (now - lastVoice > 3500 && Math.random() < 0.6) {
          lastVoice = now;
          game.sayLine(pick(CS.santa.race.star));
        }
      } else if (r.event === 'bump') {
        game.playSfx('bump');
        for (let i = 0; i < 14; i++)
          v.puffs.push({
            x: sx + (Math.random() - 0.5) * 80,
            y: PLAYER_Y,
            vx: (Math.random() - 0.5) * 260,
            vy: -120 - Math.random() * 160,
            t: 0,
          });
        lastVoice = now;
        game.sayLine(pick(CS.santa.race.bump));
      } else if (r.event === 'finish' && !doneCalled) {
        doneCalled = true;
        game.playSfx('jingle');
        game.npcGameDone('santa', CS.santa.race.finish);
      }
      for (const p of v.puffs) {
        p.t += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 420 * dt;
      }
      v.puffs = v.puffs.filter((p) => p.t < 0.9);
      for (const p of v.sparkles) {
        p.t += dt;
        p.y -= 60 * dt;
      }
      v.sparkles = v.sparkles.filter((p) => p.t < 0.8);
      const progress = raceProgress(v.s);
      setHud((h) =>
        h.stars !== v.s.stars || h.won !== v.s.won || Math.abs(h.progress - progress) > 0.01
          ? { progress, stars: v.s.stars, won: v.s.won }
          : h,
      );
    };

    const draw = () => {
      const s = v.s;
      const camX = s.x * 0.6;
      drawSky(g, v);
      drawRoad(g, v, camX);
      drawSide(g, v, camX, false);
      // věci na cestě od nejvzdálenějších
      const items = s.items.filter((i) => !i.hit || i.kind !== 'star').filter((i) => i.z - s.dist > 1.2 && i.z - s.dist < DRAW_D);
      items.sort((a, b) => b.z - a.z);
      for (const it of items) {
        const d = it.z - s.dist;
        const y = depthToY(d);
        const p = (y - HORIZON) / (H - HORIZON);
        let x = roadCenter(v, p, camX) + it.x * halfW(p) * LAT;
        let yy = y;
        if (it.hit) {
          // odhozená překážka odletí stranou
          x += (it.x <= 0 ? -1 : 1) * 120;
          yy -= 40;
        }
        drawItem(g, it, x, yy, p, v.time);
      }
      // cílová brána
      const L = RACE_LEVELS[s.level].length;
      const dF = L - s.dist;
      if (dF > 1.2 && dF < DRAW_D) {
        const y = depthToY(dF);
        const p = (y - HORIZON) / (H - HORIZON);
        const cx = roadCenter(v, p, camX);
        const hw = halfW(p) * 1.15;
        const top = y - 190 * p;
        g.lineWidth = Math.max(2, 10 * p);
        for (const sd of [-1, 1]) {
          g.strokeStyle = '#fff';
          g.beginPath();
          g.moveTo(cx + sd * hw, y);
          g.lineTo(cx + sd * hw, top);
          g.stroke();
        }
        const n = 12;
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < 2; j++) {
            g.fillStyle = (i + j) % 2 ? '#212529' : '#f8f9fa';
            g.fillRect(cx - hw + (i * hw * 2) / n, top + j * 18 * p, (hw * 2) / n + 1, 18 * p);
          }
        }
      }
      // spřežení: sobi vepředu, saně dole
      const sx = roadCenter(v, P0, camX) + s.x * halfW(P0) * LAT;
      const crash = s.crashT !== null ? s.crashT / CRASH_S : 0;
      const spin = s.crashT !== null ? Math.sin(crash * Math.PI * 2) * 0.5 : 0;
      const lift = s.crashT !== null ? Math.sin(crash * Math.PI) * 60 : 0;
      const phase = v.time * 12;
      const dy = depthToY(PLAYER_D + 2.4);
      const dp = (dy - HORIZON) / (H - HORIZON);
      const dx = roadCenter(v, dp, camX) + s.x * halfW(dp) * LAT;
      g.strokeStyle = '#c92a2a';
      g.lineWidth = 3;
      for (const sd of [-1, 1]) {
        g.beginPath();
        g.moveTo(sx + sd * 50, PLAYER_Y - 40 - lift);
        g.lineTo(dx + sd * 30, dy - 10);
        g.stroke();
      }
      drawReindeerBack(g, dx - 34, dy, 0.85, phase);
      drawReindeerBack(g, dx + 34, dy, 0.85, phase + 1.3);
      drawSleighBack(g, sx, PLAYER_Y, spin, lift);
      drawSide(g, v, camX, true);
      // sníh po nárazu a třpytky po hvězdičce
      g.fillStyle = '#fff';
      for (const p of v.puffs) {
        g.globalAlpha = 1 - p.t / 0.9;
        g.beginPath();
        g.arc(p.x, p.y, 10, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      for (const p of v.sparkles) drawStar(g, p.x, p.y, 10 * (1 - p.t), p.t * 6, '#fff3bf');
      // nápověda: ručička ukazuje „posouvej doleva a doprava“
      if (!s.won && performance.now() - v.touchedAt > HINT_MS) {
        g.font = '64px system-ui';
        g.fillText('👆', W / 2 - 30 + Math.sin(v.time * 3) * 160, H - 30);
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
    };
  }, [game]);

  return (
    <>
      <div className="race-hud" aria-hidden>
        <div className="race-track">
          <span className="race-sled" style={{ left: `${hud.progress * 100}%` }}>
            🛷
          </span>
          <span className="race-flag">🏁</span>
        </div>
        <span className="race-stars" data-stars={hud.stars}>
          ⭐ {hud.stars}
        </span>
      </div>
      <canvas ref={canvas} width={W} height={H} className="sling-canvas race-canvas" data-won={hud.won ? 1 : 0} />
      <div className="success-actions">
        <button className="go-btn secondary" aria-label={CS.santa.other} onClick={onOther}>
          🎅
        </button>
        <button className="go-btn secondary" aria-label={CS.whack.other} onClick={onLevels}>
          ⭐
        </button>
        <button className="go-btn secondary" aria-label={CS.sling.again} onClick={onAgain}>
          🔄
        </button>
        {hud.won && (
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
