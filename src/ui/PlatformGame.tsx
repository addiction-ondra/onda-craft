import { useEffect, useRef, useState } from 'react';
import type { GameController } from '../controller/GameController';
import { HERO_W, LEVEL, newPlay, stepPlay, type Input, type PlayState } from '../game/platformer';
import { CS } from '../i18n/cs';
import { IconClose, IconStar } from './Icons';

/**
 * „Duhová cesta“ – skákací hra za duhovou bránou na ostrově.
 * Nejdřív výběr hrdiny (jednorožec Leontýnka / opičák Max průzkumník), pak cesta
 * doprava přes plošinky a vodu k duhové bráně. Velká tlačítka: ◀ ▶ a skok.
 * Žádní nepřátelé ani životy; pád do vody = jen žbluňk a zpátky na břeh.
 */
type HeroKind = 'unicorn' | 'monkey';
const W = 900;
const H = 500;

/** Jednorožec Leontýnka (kreslený kódem). */
function drawUnicorn(g: CanvasRenderingContext2D, t: number, moving: boolean) {
  const leg = moving ? Math.sin(t * 14) * 6 : 0;
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#ced4da';
  g.lineWidth = 2;
  // nohy
  for (const [x, d] of [
    [10, leg],
    [20, -leg],
    [34, leg],
    [44, -leg],
  ]) {
    g.fillRect(x - 4 + d * 0.3, 44, 8, 22);
  }
  g.fillStyle = '#f783ac';
  for (const x of [10, 20, 34, 44]) g.fillRect(x - 4, 62, 8, 4);
  // tělo
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(27, 38, 26, 15, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // duhový ocásek
  ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(-2, 30 + i * 4, 9, 4, -0.5, 0, Math.PI * 2);
    g.fill();
  });
  // hlava
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(50, 18, 15, 13, 0.2, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // hříva
  ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(38 - i * 2, 10 + i * 5, 7, 5, 0.4, 0, Math.PI * 2);
    g.fill();
  });
  // roh
  g.fillStyle = '#fcc419';
  g.beginPath();
  g.moveTo(52, 6);
  g.lineTo(58, -14);
  g.lineTo(61, 7);
  g.closePath();
  g.fill();
  // oko a tvářička
  g.fillStyle = '#212529';
  g.beginPath();
  g.arc(55, 17, 3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffc9c9';
  g.beginPath();
  g.arc(59, 23, 3, 0, Math.PI * 2);
  g.fill();
}

/** Opičák Max průzkumník: klobouk, vesta, batůžek. */
function drawMonkey(g: CanvasRenderingContext2D, t: number, moving: boolean) {
  const leg = moving ? Math.sin(t * 14) * 7 : 0;
  // ocásek
  g.strokeStyle = '#8d5524';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(10, 44);
  g.quadraticCurveTo(-8, 40, -4, 22);
  g.stroke();
  // nohy
  g.fillStyle = '#8d5524';
  g.fillRect(16 + leg * 0.4, 50, 9, 16);
  g.fillRect(30 - leg * 0.4, 50, 9, 16);
  g.fillStyle = '#5c3d1e';
  g.fillRect(14 + leg * 0.4, 62, 13, 5);
  g.fillRect(28 - leg * 0.4, 62, 13, 5);
  // tělo s vestou
  g.fillStyle = '#8d5524';
  g.beginPath();
  g.ellipse(27, 40, 16, 15, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c2a36b';
  g.fillRect(14, 30, 26, 18);
  g.fillStyle = '#f3d9b1';
  g.fillRect(25, 30, 4, 18);
  g.fillStyle = '#6b4f2a';
  g.fillRect(4, 30, 10, 16); // batůžek
  // hlava
  g.fillStyle = '#8d5524';
  g.beginPath();
  g.arc(28, 16, 15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f3d9b1';
  g.beginPath();
  g.ellipse(31, 20, 10, 8, 0, 0, Math.PI * 2);
  g.fill();
  // uši
  g.fillStyle = '#8d5524';
  for (const x of [12, 44]) {
    g.beginPath();
    g.arc(x, 16, 5, 0, Math.PI * 2);
    g.fill();
  }
  // oči a úsměv
  g.fillStyle = '#212529';
  g.beginPath();
  g.arc(26, 14, 2.5, 0, Math.PI * 2);
  g.arc(35, 14, 2.5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#212529';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(31, 21, 5, 0.2, Math.PI - 0.2);
  g.stroke();
  // klobouk průzkumníka
  g.fillStyle = '#d4b483';
  g.beginPath();
  g.ellipse(28, 4, 21, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(28, -2, 13, 9, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = '#8b5a2b';
  g.fillRect(15, 0, 26, 3);
}

function HeroCard({ kind }: { kind: HeroKind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    g.clearRect(0, 0, 120, 110);
    g.save();
    g.translate(24, 26);
    g.scale(1.2, 1.2);
    (kind === 'unicorn' ? drawUnicorn : drawMonkey)(g, 0, false);
    g.restore();
  }, [kind]);
  return <canvas ref={ref} width={120} height={110} className="hero-pic" aria-hidden />;
}

export function PlatformGame({ game }: { game: GameController }) {
  const [hero, setHero] = useState<HeroKind | null>(null);
  const [round, setRound] = useState(0);
  const [won, setWon] = useState(false);
  const [stars, setStars] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<Input>({ left: false, right: false, jump: false });
  const state = useRef<PlayState>(newPlay());

  useEffect(() => {
    game.sayLine(CS.platform.pickHero, true);
  }, [game]);

  const pick = (h: HeroKind) => {
    game.playSfx('click');
    game.sayLine(CS.platform.go);
    setHero(h);
    setRound((r) => r + 1);
  };

  useEffect(() => {
    if (!hero) return;
    state.current = newPlay();
    if (new URLSearchParams(location.search).has('test')) (window as unknown as Record<string, unknown>).__platform = { state: () => state.current, input: input.current };
    setWon(false);
    setStars(0);
    const cv = canvas.current!;
    const g = cv.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let time = 0;
    let lastSplashVoice = 0;
    let starN = 0;

    const onKey = (e: KeyboardEvent, down: boolean) => {
      if (e.key === 'ArrowLeft') input.current.left = down;
      else if (e.key === 'ArrowRight') input.current.right = down;
      else if (e.key === ' ' || e.key === 'ArrowUp') input.current.jump = down;
      else return;
      e.preventDefault();
    };
    const kd = (e: KeyboardEvent) => onKey(e, true);
    const ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);

    const draw = () => {
      const s = state.current;
      const h = s.hero;
      const camX = Math.max(0, Math.min(LEVEL.width - W, h.x - W * 0.35));
      // noční pohádková obloha
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#3b2f8f');
      sky.addColorStop(1, '#9d7be0');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 40; i++) {
        const x = ((i * 137 - camX * 0.1) % W + W) % W;
        g.fillRect(x, (i * 53) % 260, 3, 3);
      }
      // kopečky v pozadí (pomalejší posun)
      g.fillStyle = '#7d5fc9';
      for (let i = -1; i < 8; i++) {
        const x = i * 260 - ((camX * 0.4) % 260);
        g.beginPath();
        g.arc(x + 130, 420, 170, Math.PI, 0);
        g.fill();
      }
      g.save();
      g.translate(-camX, 0);
      // voda pod vším
      g.fillStyle = '#4dabf7';
      g.fillRect(camX, LEVEL.groundY + 30, W, H);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      for (let x = Math.floor(camX / 60) * 60; x < camX + W; x += 60) g.fillRect(x + ((time * 30) % 60), LEVEL.groundY + 44, 26, 4);
      // země
      for (const gr of LEVEL.ground) {
        g.fillStyle = '#6e4aa0';
        g.fillRect(gr.x0, LEVEL.groundY + 10, gr.x1 - gr.x0, H);
        g.fillStyle = '#20c997';
        g.beginPath();
        g.roundRect(gr.x0, LEVEL.groundY - 6, gr.x1 - gr.x0, 30, 14);
        g.fill();
        // kytičky
        for (let x = gr.x0 + 40; x < gr.x1 - 30; x += 110) {
          g.fillStyle = '#2b8a3e';
          g.fillRect(x, LEVEL.groundY - 26, 3, 22);
          g.fillStyle = x % 220 < 110 ? '#f783ac' : '#ffd43b';
          g.beginPath();
          g.arc(x + 1, LEVEL.groundY - 28, 7, 0, Math.PI * 2);
          g.fill();
        }
      }
      // šipka „skoč“ před vodou
      for (let i = 0; i < LEVEL.ground.length - 1; i++) {
        const x = LEVEL.ground[i].x1 - 40;
        const bob = Math.sin(time * 4) * 5;
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.beginPath();
        g.moveTo(x, LEVEL.groundY - 120 + bob);
        g.lineTo(x - 18, LEVEL.groundY - 96 + bob);
        g.lineTo(x + 18, LEVEL.groundY - 96 + bob);
        g.closePath();
        g.fill();
        g.fillRect(x - 6, LEVEL.groundY - 98 + bob, 12, 22);
      }
      // plošinky
      for (const p of LEVEL.platforms) {
        g.fillStyle = '#6e4aa0';
        g.beginPath();
        g.roundRect(p.x + 8, p.y + 10, p.w - 16, p.h + 8, 10);
        g.fill();
        g.fillStyle = '#20c997';
        g.beginPath();
        g.roundRect(p.x, p.y, p.w, p.h, 13);
        g.fill();
      }
      // hvězdičky a dobrůtky
      LEVEL.stars.forEach((st, i) => {
        if (s.stars[i]) return;
        g.save();
        g.translate(st.x, st.y + Math.sin(time * 3 + i) * 4);
        g.fillStyle = '#ffd43b';
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? 9 : 20;
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
        g.restore();
      });
      LEVEL.treats.forEach((t, i) => {
        if (s.treats[i]) return;
        g.font = '40px system-ui';
        g.textAlign = 'center';
        g.fillText(hero === 'unicorn' ? '🧁' : '🍌', t.x, t.y + 14);
      });
      // motýlek (jen pro radost)
      const bx = 1300 + Math.sin(time * 0.6) * 400;
      g.font = '34px system-ui';
      g.fillText('🦋', bx, 180 + Math.sin(time * 3) * 20);
      // cíl: duhová brána
      ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => {
        g.strokeStyle = c;
        g.lineWidth = 12;
        g.beginPath();
        g.arc(LEVEL.goalX + 70, LEVEL.groundY, 120 - i * 12, Math.PI, 0);
        g.stroke();
      });
      // hrdina
      g.save();
      g.translate(h.x + (h.dir === -1 ? HERO_W : 0), h.y);
      g.scale(h.dir, 1);
      (hero === 'unicorn' ? drawUnicorn : drawMonkey)(g, time, Math.abs(h.vx) > 0 && h.onGround);
      g.restore();
      g.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      time += dt;
      const evs = stepPlay(state.current, input.current, dt);
      for (const e of evs) {
        if (e === 'jump') game.playSfx('click');
        if (e === 'star') {
          game.playSfx('collect');
          game.sayLine(CS.platform.star[starN++ % CS.platform.star.length]);
          setStars(state.current.stars.filter(Boolean).length);
        }
        if (e === 'treat') {
          game.playSfx('collect');
          game.sayLine(CS.platform.treat[hero]);
        }
        if (e === 'splash') {
          game.playSfx('soft');
          if (now - lastSplashVoice > 4000) {
            lastSplashVoice = now;
            game.sayLine(CS.platform.splash);
          }
        }
        if (e === 'win') {
          setWon(true);
          game.npcGameDone('rainbow');
        }
      }
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      input.current = { left: false, right: false, jump: false };
    };
  }, [hero, round, game]);

  /** Tlačítko, které platí, dokud je prst na něm. */
  const hold = (key: keyof Input, label: string, icon: string, cls: string) => (
    <button
      className={`go-btn secondary plat-btn ${cls}`}
      aria-label={label}
      data-plat={key}
      onPointerDown={(e) => {
        (e.target as Element).setPointerCapture?.(e.pointerId);
        input.current[key] = true;
      }}
      onPointerUp={() => (input.current[key] = false)}
      onPointerCancel={() => (input.current[key] = false)}
      onPointerLeave={() => (input.current[key] = false)}
    >
      {icon}
    </button>
  );

  return (
    <div className="overlay dim">
      <div className="card sling-card platform-card">
        <button className="round-btn ghost close" aria-label={CS.ui.close} onClick={() => game.closeOverlay()}>
          <IconClose />
        </button>
        <div className="puzzle-head" aria-hidden>
          🌈⭐ {hero && <span className="plat-stars">{stars}</span>}
        </div>
        {!hero ? (
          <div className="sling-levels">
            {(['unicorn', 'monkey'] as HeroKind[]).map((k, i) => (
              <button key={k} className="sling-level hero-level" data-hero={k} aria-label={CS.platform.heroes[i]} onClick={() => pick(k)}>
                <HeroCard kind={k} />
              </button>
            ))}
          </div>
        ) : (
          <>
            <canvas ref={canvas} width={W} height={H} className="sling-canvas platform-canvas" data-hero={hero} />
            <div className="plat-controls">
              <div className="plat-move">
                {hold('left', CS.platform.left, '◀', 'plat-left')}
                {hold('right', CS.platform.right, '▶', 'plat-right')}
              </div>
              {won ? (
                <div className="plat-move">
                  <span className="sling-won" aria-hidden>
                    <IconStar width="48" height="48" />
                    <IconStar width="48" height="48" />
                    <IconStar width="48" height="48" />
                  </span>
                  <button className="go-btn sling-done" aria-label={CS.sling.done} onClick={() => game.closeOverlay()}>
                    ✔
                  </button>
                </div>
              ) : (
                <div className="plat-move">
                  <button
                    className="go-btn secondary"
                    aria-label={CS.platform.other}
                    onClick={() => {
                      game.playSfx('click');
                      setHero(null);
                    }}
                  >
                    🦄🐵
                  </button>
                  {hold('jump', CS.platform.jump, '⬆', 'plat-jump')}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
