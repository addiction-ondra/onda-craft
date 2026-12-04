/**
 * Společné kreslení pro obě lukostřelecké hry (terč i balónky) – plátno 900 × 560,
 * pohled z první osoby: luk s rukou vpravo dole, červený zaměřovač, letící šíp s přísavkou.
 */
export const AW = 900;
export const AH = 560;
export const BOW = { x: 640, y: 455 };
/** Zaměřovač je kousek nad prstem, ať ho prst nezakrývá. */
export const AIM_OFFSET = 85;
/** Jak dlouho letí šíp (s). */
export const FLIGHT = 0.42;

export interface Pt {
  x: number;
  y: number;
}
export interface ArrowFlight {
  tx: number;
  ty: number;
  t: number;
}

/** Letící šíp: z luku rovně do zamířeného místa, zmenšuje se do dálky. */
export function drawFlightArrow(g: CanvasRenderingContext2D, f: ArrowFlight | null): void {
  if (!f) return;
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

/** Luk a ruka vpravo dole (jako z pohledu střelce); `arrowReady` = nasazený šíp. */
export function drawBowAndHand(g: CanvasRenderingContext2D, aim: Pt, aiming: boolean, arrowReady: boolean): void {
  const ang = Math.atan2(aim.y - BOW.y, aim.x - BOW.x);
  g.save();
  g.translate(BOW.x, BOW.y);
  g.rotate(ang + Math.PI / 2);
  g.strokeStyle = '#8b4513';
  g.lineWidth = 14;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(0, 70, 150, Math.PI * 1.2, Math.PI * 1.8);
  g.stroke();
  const pull = aiming ? 45 : 8;
  const end1 = { x: Math.cos(Math.PI * 1.2) * 150, y: 70 + Math.sin(Math.PI * 1.2) * 150 };
  const end2 = { x: Math.cos(Math.PI * 1.8) * 150, y: 70 + Math.sin(Math.PI * 1.8) * 150 };
  g.strokeStyle = '#f8f9fa';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(end1.x, end1.y);
  g.lineTo(0, end1.y + 10 + pull);
  g.lineTo(end2.x, end2.y);
  g.stroke();
  if (arrowReady) {
    g.fillStyle = '#e8590c';
    g.fillRect(-4, -80, 8, end1.y + 10 + pull + 80);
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
  g.lineTo(AW, AH - 10);
  g.lineTo(AW - 70, AH + 20);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#2f9e44';
  g.fillRect(AW - 110, AH - 40, 140, 60); // rukáv
}

/** Červený zaměřovač. */
export function drawAim(g: CanvasRenderingContext2D, aim: Pt): void {
  const { x, y } = aim;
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
