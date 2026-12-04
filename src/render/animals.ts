import * as THREE from 'three';
import type { CharacterId } from '../game/characters';
import { isStandable } from '../game/pathfinding';
import { WORLD_D, WORLD_H, WORLD_W, type Vec3, type World } from '../game/world';
import type { BlockType } from '../game/blocks';
import { blockCanvases } from './textures';

/** Bublina nad zvířátkem: obrázek jídla, které chce, nebo srdíčko po nakrmení. */
export type Bubble = { food: BlockType } | 'heart' | 'talk' | 'dog' | 'alert' | 'map' | 'target' | 'notes' | null;

const bubbleCache = new Map<string, THREE.SpriteMaterial>();
function bubbleMaterial(b: Exclude<Bubble, null>): THREE.SpriteMaterial {
  const key = typeof b === 'string' ? b : b.food;
  let m = bubbleCache.get(key);
  if (m) return m;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  // bílá „myšlenková“ bublina s ocáskem
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#495057';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(64, 56, 46, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(56, 112, 8, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  if (b === 'dog') {
    // obličej pejska Freného (bílý buldoček s hnědým čumákem)
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#495057';
    g.lineWidth = 3;
    for (const s of [-1, 1]) {
      g.beginPath(); // netopýří uši
      g.moveTo(64 + s * 14, 40);
      g.lineTo(64 + s * 30, 20);
      g.lineTo(64 + s * 32, 46);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.beginPath();
    g.arc(64, 58, 24, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#8d5524'; // hnědý čumák a flíček u oka
    g.beginPath();
    g.ellipse(64, 68, 13, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(74, 50, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1b1b1b';
    g.beginPath();
    g.arc(55, 51, 3.5, 0, Math.PI * 2);
    g.arc(74, 51, 3.5, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(64, 64, 5, 3.5, 0, 0, Math.PI * 2);
    g.fill();
  } else if (b === 'alert') {
    // „potřebuji pomoc“: dva červené vykřičníky
    g.fillStyle = '#e03131';
    for (const x of [52, 76]) {
      g.fillRect(x - 5, 26, 10, 30);
      g.beginPath();
      g.arc(x, 70, 6, 0, Math.PI * 2);
      g.fill();
    }
  } else if (b === 'notes') {
    // hudební noty (víla zpívá)
    g.fillStyle = '#7048e8';
    const note = (x: number, y: number) => {
      g.beginPath();
      g.ellipse(x, y, 9, 7, -0.4, 0, Math.PI * 2);
      g.fill();
      g.fillRect(x + 6, y - 32, 4, 32);
    };
    note(46, 70);
    note(80, 62);
    g.fillRect(52, 30, 34, 7);
    g.save();
    g.translate(56, 34);
    g.rotate(-0.24);
    g.fillRect(0, 0, 34, 7);
    g.restore();
  } else if (b === 'target') {
    // terč: barevné kruhy (lukostřelba)
    for (const [r, c] of [
      [34, '#e03131'],
      [26, '#ffffff'],
      [18, '#1c7ed6'],
      [10, '#fcc419'],
    ] as Array<[number, string]>) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(64, 56, r, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#495057';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(64, 56, 34, 0, Math.PI * 2);
    g.stroke();
  } else if (b === 'map') {
    // malá mapa s tečkovanou cestou
    g.fillStyle = '#fff3bf';
    g.strokeStyle = '#8a5a2b';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(30, 36);
    g.lineTo(52, 28);
    g.lineTo(76, 36);
    g.lineTo(98, 28);
    g.lineTo(98, 78);
    g.lineTo(76, 86);
    g.lineTo(52, 78);
    g.lineTo(30, 86);
    g.closePath();
    g.fill();
    g.stroke();
    g.setLineDash([5, 5]);
    g.strokeStyle = '#e8590c';
    g.beginPath();
    g.moveTo(38, 74);
    g.quadraticCurveTo(60, 40, 86, 48);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#c92a2a';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(82, 42);
    g.lineTo(92, 52);
    g.moveTo(92, 42);
    g.lineTo(82, 52);
    g.stroke();
  } else if (b === 'talk') {
    // „mluví“: tři tečky
    g.fillStyle = '#495057';
    for (const x of [40, 64, 88]) {
      g.beginPath();
      g.arc(x, 56, 9, 0, Math.PI * 2);
      g.fill();
    }
  } else if (b === 'heart') {
    g.fillStyle = '#ff4d6d';
    g.beginPath();
    g.moveTo(64, 84);
    g.bezierCurveTo(20, 56, 34, 22, 64, 40);
    g.bezierCurveTo(94, 22, 108, 56, 64, 84);
    g.fill();
  } else {
    g.imageSmoothingEnabled = false;
    g.drawImage(blockCanvases(b.food).top, 34, 26, 60, 60);
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 3;
    g.strokeRect(34, 26, 60, 60);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  m = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  bubbleCache.set(key, m);
  return m;
}

export type AnimalKind = 'dog' | 'sheep' | 'chick' | 'reindeer' | 'reindeer2';
export type NpcKind =
  | 'princess'
  | 'snowman'
  | 'boat'
  | 'pirate'
  | 'skeleton'
  | 'ship'
  | 'penguin'
  | 'xmasTree'
  | 'archer'
  | 'target'
  | 'rainbow'
  | 'singer'
  | 'devil'
  | 'nicholas'
  | 'angel'
  | 'toothFairy'
  | 'santa'
  | 'sleigh';
export type CreatureKind = AnimalKind | CharacterId | NpcKind;
export const isNpcKind = (k: CreatureKind): k is NpcKind =>
  k === 'princess' ||
  k === 'snowman' ||
  k === 'boat' ||
  k === 'pirate' ||
  k === 'skeleton' ||
  k === 'ship' ||
  k === 'penguin' ||
  k === 'xmasTree' ||
  k === 'archer' ||
  k === 'target' ||
  k === 'rainbow' ||
  k === 'singer' ||
  k === 'devil' ||
  k === 'nicholas' ||
  k === 'angel' ||
  k === 'toothFairy' ||
  k === 'santa' ||
  k === 'sleigh';

export const isCharacterKind = (k: CreatureKind): k is CharacterId => k === 'ondra' || k === 'lauriska';

const mats = new Map<string, THREE.MeshLambertMaterial>();
const mat = (color: string) => {
  let m = mats.get(color);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color });
    mats.set(color, m);
  }
  return m;
};

function box(w: number, h: number, d: number, color: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  return m;
}

/** Končetina otáčená v kloubu (pivot nahoře) – kvůli animaci chůze. */
function limb(w: number, h: number, d: number, color: string, x: number, pivotY: number, z: number, foot?: string): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, pivotY, z);
  g.add(box(w, h, d, color, 0, -h / 2, 0));
  if (foot) g.add(box(w + 0.02, 0.07, d + 0.06, foot, 0, -h + 0.035, 0.02));
  return g;
}

interface Model {
  root: THREE.Group;
  legs: THREE.Group[];
  arms: THREE.Group[];
  height: number;
  /** Mávající ruka (princezna). */
  wave?: THREE.Group;
  /** Části, které se rozpadají a skládají (sněhulák): [střed, hlava]. */
  parts?: THREE.Group[];
  /** Tančící kostlivec: [levá ruka, pravá ruka, lebka]. */
  dance?: THREE.Group[];
  /** Tučňák: tělo, které se kolébá a občas zatočí jako krasobruslař. */
  skater?: THREE.Group;
  /** Vánoční stromeček: hvězda, která se točí a svítí. */
  star?: THREE.Group;
  /** Zoubková víla: mávající křídla (poletuje sem a tam nad dvěma poli). */
  wings?: THREE.Group[];
}

const EYE = '#1b1b1b';
const SKIN = '#f6c9a3';

/** Pejsek Frený – bílý francouzský buldoček s hnědým čumákem a hnědými flíčky. */
function buildBulldog(): Model {
  const g = new THREE.Group();
  const white = '#f8f9fa';
  const brown = '#8d5524';
  const pink = '#ffc9c9';
  // zavalité tělo
  g.add(box(0.44, 0.32, 0.56, white, 0, 0.36, 0));
  g.add(box(0.4, 0.3, 0.16, white, 0, 0.4, 0.26)); // hrudník
  // hnědé flíčky na těle (lehce vystupují)
  g.add(box(0.012, 0.14, 0.18, brown, 0.226, 0.4, -0.06));
  g.add(box(0.012, 0.1, 0.12, brown, -0.226, 0.34, 0.08));
  g.add(box(0.16, 0.012, 0.16, brown, -0.06, 0.526, -0.12));
  g.add(box(0.1, 0.012, 0.1, brown, 0.1, 0.526, 0.1));
  // velká hranatá hlava
  g.add(box(0.42, 0.34, 0.32, white, 0, 0.62, 0.36));
  // flíček kolem oka
  g.add(box(0.13, 0.12, 0.012, brown, 0.1, 0.7, 0.522));
  // krátký hnědý čumák s černým nosem
  g.add(box(0.26, 0.15, 0.1, brown, 0, 0.53, 0.56));
  g.add(box(0.1, 0.06, 0.03, EYE, 0, 0.58, 0.615));
  g.add(box(0.06, 0.06, 0.02, EYE, -0.1, 0.71, 0.525));
  g.add(box(0.06, 0.06, 0.02, EYE, 0.1, 0.71, 0.53));
  // netopýří uši – vztyčené, uvnitř růžové
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(s * 0.15, 0.79, 0.36);
    ear.rotation.z = -s * 0.25;
    ear.add(box(0.13, 0.2, 0.05, white, 0, 0.1, 0));
    ear.add(box(0.08, 0.14, 0.012, pink, 0, 0.09, 0.03));
    g.add(ear);
  }
  // pahýlek ocásku
  g.add(box(0.07, 0.07, 0.07, white, 0, 0.48, -0.31));
  const legs = [
    limb(0.11, 0.2, 0.11, white, -0.14, 0.22, 0.18),
    limb(0.11, 0.2, 0.11, white, 0.14, 0.22, -0.18),
    limb(0.11, 0.2, 0.11, white, 0.14, 0.22, 0.18),
    limb(0.11, 0.2, 0.11, white, -0.14, 0.22, -0.18),
  ];
  legs.forEach((l) => g.add(l));
  return { root: g, legs, arms: [], height: 0.9 };
}

function buildSheep(): Model {
  const g = new THREE.Group();
  g.add(box(0.5, 0.4, 0.66, '#ffffff', 0, 0.45, 0));
  g.add(box(0.28, 0.28, 0.24, '#f1e3d3', 0, 0.58, 0.4));
  g.add(box(0.06, 0.06, 0.02, EYE, -0.07, 0.62, 0.53));
  g.add(box(0.06, 0.06, 0.02, EYE, 0.07, 0.62, 0.53));
  g.add(box(0.32, 0.1, 0.2, '#ffffff', 0, 0.75, 0.38));
  const legs = [
    limb(0.1, 0.26, 0.1, '#5c4033', -0.15, 0.26, 0.2),
    limb(0.1, 0.26, 0.1, '#5c4033', 0.15, 0.26, -0.2),
    limb(0.1, 0.26, 0.1, '#5c4033', 0.15, 0.26, 0.2),
    limb(0.1, 0.26, 0.1, '#5c4033', -0.15, 0.26, -0.2),
  ];
  legs.forEach((l) => g.add(l));
  return { root: g, legs, arms: [], height: 0.9 };
}

function buildChick(): Model {
  const g = new THREE.Group();
  g.add(box(0.28, 0.26, 0.3, '#ffd43b', 0, 0.28, 0));
  g.add(box(0.2, 0.2, 0.2, '#ffe066', 0, 0.48, 0.1));
  g.add(box(0.08, 0.05, 0.08, '#f76707', 0, 0.46, 0.24));
  g.add(box(0.04, 0.04, 0.02, EYE, -0.05, 0.52, 0.2));
  g.add(box(0.04, 0.04, 0.02, EYE, 0.05, 0.52, 0.2));
  const legs = [limb(0.04, 0.15, 0.04, '#f76707', -0.06, 0.15, 0), limb(0.04, 0.15, 0.04, '#f76707', 0.06, 0.15, 0)];
  legs.forEach((l) => g.add(l));
  return { root: g, legs, arms: [], height: 0.6 };
}

/** Kluk Ondra: hnědé vlasy, modré tričko, džíny. */
function buildOndra(): Model {
  const g = new THREE.Group();
  const legs = [limb(0.15, 0.42, 0.16, '#364fc7', -0.09, 0.46, 0, '#343a40'), limb(0.15, 0.42, 0.16, '#364fc7', 0.09, 0.46, 0, '#343a40')];
  legs.forEach((l) => g.add(l));
  g.add(box(0.4, 0.42, 0.22, '#4dabf7', 0, 0.66, 0)); // tričko
  g.add(box(0.41, 0.06, 0.23, '#1c7ed6', 0, 0.56, 0)); // proužek
  const arms = [limb(0.11, 0.38, 0.12, '#4dabf7', -0.26, 0.85, 0), limb(0.11, 0.38, 0.12, '#4dabf7', 0.26, 0.85, 0)];
  for (const a of arms) {
    a.add(box(0.1, 0.1, 0.11, SKIN, 0, -0.33, 0)); // dlaň
    g.add(a);
  }
  // hlava
  g.add(box(0.38, 0.36, 0.34, SKIN, 0, 1.06, 0));
  g.add(box(0.06, 0.07, 0.02, EYE, -0.08, 1.09, 0.17));
  g.add(box(0.06, 0.07, 0.02, EYE, 0.08, 1.09, 0.17));
  g.add(box(0.12, 0.03, 0.02, '#c92a2a', 0, 0.98, 0.17)); // úsměv
  // krátké hnědé vlasy s ofinou
  const hair = '#6b3f1d';
  g.add(box(0.4, 0.1, 0.36, hair, 0, 1.27, 0));
  g.add(box(0.4, 0.07, 0.06, hair, 0, 1.2, 0.16));
  g.add(box(0.4, 0.22, 0.06, hair, 0, 1.13, -0.16));
  g.add(box(0.04, 0.16, 0.34, hair, -0.2, 1.16, 0));
  g.add(box(0.04, 0.16, 0.34, hair, 0.2, 1.16, 0));
  return { root: g, legs, arms, height: 1.34 };
}

/** Holčička Laura: dlouhé světlé vlasy s copem, růžové šatičky. */
function buildLaura(): Model {
  const g = new THREE.Group();
  const legs = [limb(0.12, 0.34, 0.13, SKIN, -0.08, 0.38, 0, '#e64980'), limb(0.12, 0.34, 0.13, SKIN, 0.08, 0.38, 0, '#e64980')];
  legs.forEach((l) => g.add(l));
  const dress = '#f783ac';
  g.add(box(0.46, 0.24, 0.3, dress, 0, 0.42, 0)); // sukýnka
  g.add(box(0.36, 0.3, 0.2, dress, 0, 0.68, 0)); // živůtek
  g.add(box(0.47, 0.04, 0.31, '#ffffff', 0, 0.32, 0)); // lem
  const arms = [limb(0.1, 0.34, 0.11, SKIN, -0.23, 0.8, 0), limb(0.1, 0.34, 0.11, SKIN, 0.23, 0.8, 0)];
  arms.forEach((a) => g.add(a));
  g.add(box(0.36, 0.34, 0.32, SKIN, 0, 1.0, 0));
  g.add(box(0.06, 0.07, 0.02, EYE, -0.08, 1.03, 0.16));
  g.add(box(0.06, 0.07, 0.02, EYE, 0.08, 1.03, 0.16));
  g.add(box(0.05, 0.03, 0.02, '#ff8fab', -0.13, 0.96, 0.16)); // tvářičky
  g.add(box(0.05, 0.03, 0.02, '#ff8fab', 0.13, 0.96, 0.16));
  g.add(box(0.1, 0.03, 0.02, '#c92a2a', 0, 0.93, 0.16));
  // dlouhé světlé vlasy
  const hair = '#f5d76e';
  g.add(box(0.4, 0.1, 0.36, hair, 0, 1.2, 0));
  g.add(box(0.4, 0.06, 0.06, hair, 0, 1.14, 0.15));
  g.add(box(0.4, 0.46, 0.07, hair, 0, 0.98, -0.17));
  g.add(box(0.05, 0.36, 0.34, hair, -0.2, 1.03, 0));
  g.add(box(0.05, 0.36, 0.34, hair, 0.2, 1.03, 0));
  g.add(box(0.1, 0.3, 0.1, hair, 0, 0.76, -0.24)); // cop
  g.add(box(0.16, 0.08, 0.06, '#9775fa', 0, 1.2, -0.2)); // mašle
  return { root: g, legs, arms, height: 1.26 };
}

/** Princezna Vločka – vlastní postava: modré šaty, zlatá korunka, hnědé vlasy v drdolu. */
function buildPrincess(dress = '#4dabf7', light = '#a5d8ff', shoes = '#74c0fc', hair = '#8d5524'): Model {
  const g = new THREE.Group();
  const legs = [limb(0.11, 0.2, 0.12, SKIN, -0.07, 0.22, 0, shoes), limb(0.11, 0.2, 0.12, SKIN, 0.07, 0.22, 0, shoes)];
  legs.forEach((l) => g.add(l));
  g.add(box(0.6, 0.2, 0.42, dress, 0, 0.2, 0)); // široká sukně
  g.add(box(0.5, 0.2, 0.36, dress, 0, 0.4, 0));
  g.add(box(0.4, 0.18, 0.3, light, 0, 0.58, 0));
  g.add(box(0.36, 0.26, 0.22, dress, 0, 0.78, 0)); // živůtek
  for (const [x, y] of [
    [-0.18, 0.3],
    [0.2, 0.46],
    [-0.12, 0.62],
  ])
    g.add(box(0.05, 0.05, 0.02, '#ffffff', x, y, 0.22)); // vločky na šatech
  const armL = limb(0.1, 0.32, 0.11, light, -0.24, 0.88, 0);
  armL.rotation.z = 0.2;
  g.add(armL);
  const armR = limb(0.1, 0.32, 0.11, light, 0.24, 0.88, 0);
  armR.add(box(0.1, 0.1, 0.11, SKIN, 0, -0.3, 0));
  g.add(armR);
  g.add(box(0.36, 0.34, 0.32, SKIN, 0, 1.08, 0));
  g.add(box(0.06, 0.07, 0.02, EYE, -0.08, 1.11, 0.16));
  g.add(box(0.06, 0.07, 0.02, EYE, 0.08, 1.11, 0.16));
  g.add(box(0.1, 0.03, 0.02, '#e64980', 0, 1.0, 0.16));
  g.add(box(0.4, 0.1, 0.36, hair, 0, 1.28, 0));
  g.add(box(0.4, 0.3, 0.06, hair, 0, 1.12, -0.17));
  g.add(box(0.2, 0.2, 0.18, hair, 0, 1.36, -0.1)); // drdol
  // zlatá korunka
  g.add(box(0.34, 0.06, 0.3, '#ffd43b', 0, 1.36, 0.02));
  for (const x of [-0.12, 0, 0.12]) g.add(box(0.06, 0.1, 0.06, '#fab005', x, 1.43, 0.12));
  g.add(box(0.05, 0.05, 0.03, '#4dabf7', 0, 1.42, 0.16));
  return { root: g, legs: [], arms: [], height: 1.48, wave: armR };
}

/** Sněhulák Bobek – vlastní postava: černý klobouček, červená šála, mrkvový nos. */
function buildSnowman(): Model {
  const g = new THREE.Group();
  const snow = '#f8f9fa';
  g.add(box(0.62, 0.5, 0.62, snow, 0, 0.25, 0)); // spodní koule
  const mid = new THREE.Group();
  mid.position.y = 0.5;
  mid.add(box(0.46, 0.4, 0.46, snow, 0, 0.2, 0));
  mid.add(box(0.06, 0.06, 0.02, EYE, 0, 0.3, 0.24)); // knoflíky
  mid.add(box(0.06, 0.06, 0.02, EYE, 0, 0.14, 0.24));
  for (const s of [-1, 1]) {
    const arm = box(0.4, 0.05, 0.05, '#6b3f1d', s * 0.4, 0.26, 0); // ruce z větviček
    arm.rotation.z = s * 0.4;
    mid.add(arm);
  }
  mid.add(box(0.5, 0.08, 0.5, '#e03131', 0, 0.4, 0)); // šála
  g.add(mid);
  const head = new THREE.Group();
  head.position.y = 0.94;
  head.add(box(0.36, 0.34, 0.36, snow, 0, 0.17, 0));
  head.add(box(0.05, 0.05, 0.02, EYE, -0.08, 0.22, 0.19));
  head.add(box(0.05, 0.05, 0.02, EYE, 0.08, 0.22, 0.19));
  const nose = box(0.06, 0.06, 0.2, '#ff922b', 0, 0.15, 0.27);
  head.add(nose);
  head.add(box(0.12, 0.03, 0.02, '#495057', 0, 0.07, 0.19)); // úsměv
  head.add(box(0.4, 0.04, 0.4, '#212529', 0, 0.36, 0)); // klobouček
  head.add(box(0.26, 0.2, 0.26, '#212529', 0, 0.48, 0));
  g.add(head);
  return { root: g, legs: [], arms: [], height: 1.5, parts: [mid, head] };
}

/** Loďka s plachtou – na ní se pluje do dalšího světa. */
function buildBoat(): Model {
  const g = new THREE.Group();
  const wood = '#a0522d';
  g.add(box(1.4, 0.24, 0.7, wood, 0, 0.12, 0));
  g.add(box(1.6, 0.12, 0.8, '#8b4513', 0, 0.3, 0));
  g.add(box(0.2, 0.2, 0.6, wood, 0.75, 0.38, 0)); // příď
  g.add(box(0.06, 1.2, 0.06, '#6b3f1d', 0, 0.9, 0)); // stěžeň
  const sail = new THREE.Mesh(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0.05, 1.45, 0),
      new THREE.Vector3(0.05, 0.5, 0),
      new THREE.Vector3(0.7, 0.55, 0),
    ]),
    mat('#fff9db'),
  );
  (sail.material as THREE.Material).side = THREE.DoubleSide;
  sail.geometry.computeVertexNormals();
  g.add(sail);
  g.add(box(0.3, 0.16, 0.02, '#e03131', 0.18, 1.5, 0)); // vlaječka
  g.rotation.y = Math.PI / 2;
  const root = new THREE.Group();
  root.add(g);
  return { root, legs: [], arms: [], height: 1.4 };
}

/** Pirát Fousek – vlastní postava: červený šátek, černé vousy, pruhované triko, papoušek na rameni. */
function buildPirate(): Model {
  const g = new THREE.Group();
  const legs = [limb(0.13, 0.36, 0.14, '#1c3d7a', -0.09, 0.38, 0, '#3b2414'), limb(0.13, 0.36, 0.14, '#1c3d7a', 0.09, 0.38, 0, '#3b2414')];
  legs.forEach((l) => g.add(l));
  // pruhované triko
  g.add(box(0.4, 0.42, 0.24, '#f8f9fa', 0, 0.6, 0));
  for (const y of [0.46, 0.6, 0.74]) g.add(box(0.41, 0.05, 0.25, '#e03131', 0, y, 0));
  g.add(box(0.42, 0.06, 0.26, '#3b2414', 0, 0.41, 0)); // opasek
  g.add(box(0.08, 0.07, 0.02, '#ffd43b', 0, 0.41, 0.135)); // přezka
  const armL = limb(0.1, 0.36, 0.11, '#f8f9fa', -0.26, 0.8, 0);
  armL.add(box(0.1, 0.1, 0.11, SKIN, 0, -0.34, 0));
  g.add(armL);
  const armR = limb(0.1, 0.36, 0.11, '#f8f9fa', 0.26, 0.8, 0);
  armR.add(box(0.1, 0.1, 0.11, SKIN, 0, -0.34, 0));
  g.add(armR);
  // hlava
  g.add(box(0.36, 0.34, 0.32, SKIN, 0, 1.0, 0));
  g.add(box(0.06, 0.07, 0.02, EYE, -0.08, 1.05, 0.16));
  g.add(box(0.06, 0.07, 0.02, EYE, 0.08, 1.05, 0.16));
  g.add(box(0.08, 0.06, 0.04, '#e8a87c', 0, 0.99, 0.17)); // nos
  // velké černé vousy (Fousek!)
  g.add(box(0.38, 0.14, 0.06, '#212529', 0, 0.88, 0.15));
  g.add(box(0.24, 0.1, 0.06, '#212529', 0, 0.79, 0.15));
  g.add(box(0.16, 0.03, 0.02, '#fff', 0, 0.92, 0.19)); // úsměv mezi vousy
  // červený šátek s uzlíkem
  g.add(box(0.4, 0.12, 0.36, '#e03131', 0, 1.2, 0));
  g.add(box(0.12, 0.12, 0.08, '#e03131', 0, 1.14, -0.2));
  for (const [x, z] of [
    [-0.1, 0.18],
    [0.1, 0.18],
  ])
    g.add(box(0.04, 0.04, 0.01, '#fff', x, 1.22, z)); // puntíky
  // papoušek na rameni
  const parrot = new THREE.Group();
  parrot.position.set(0.24, 0.86, 0);
  parrot.add(box(0.12, 0.16, 0.12, '#40c057', 0, 0.08, 0));
  parrot.add(box(0.11, 0.1, 0.11, '#40c057', 0, 0.21, 0.02));
  parrot.add(box(0.04, 0.04, 0.06, '#ffd43b', 0, 0.2, 0.1)); // zobák
  parrot.add(box(0.03, 0.03, 0.01, EYE, 0.05, 0.23, 0.07));
  parrot.add(box(0.06, 0.12, 0.04, '#e03131', 0, -0.02, -0.07)); // ocásek
  g.add(parrot);
  return { root: g, legs: [], arms: [], height: 1.3, wave: armR };
}

/** Kostlivec Kostík – veselý tanečník: kulatá lebka s úsměvem, kostičky, fialový šátek. */
function buildSkeleton(): Model {
  const g = new THREE.Group();
  const bone = '#f1f3f5';
  const dark = '#343a40';
  for (const x of [-0.09, 0.09]) {
    g.add(box(0.06, 0.38, 0.06, bone, x, 0.2, 0));
    g.add(box(0.12, 0.05, 0.16, bone, x, 0.02, 0.03)); // chodidla
  }
  g.add(box(0.3, 0.08, 0.16, bone, 0, 0.42, 0)); // pánev
  g.add(box(0.06, 0.36, 0.06, bone, 0, 0.62, 0)); // páteř
  for (const y of [0.56, 0.66, 0.76]) g.add(box(0.3, 0.04, 0.16, bone, 0, y, 0)); // žebra
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group();
    a.position.set(s * 0.2, 0.8, 0);
    a.add(box(0.06, 0.32, 0.06, bone, 0, -0.16, 0));
    a.add(box(0.1, 0.08, 0.08, bone, 0, -0.34, 0)); // ruka
    g.add(a);
    arms.push(a);
  }
  const skull = new THREE.Group();
  skull.position.y = 0.88;
  skull.add(box(0.38, 0.32, 0.34, bone, 0, 0.18, 0));
  skull.add(box(0.28, 0.08, 0.28, bone, 0, 0.02, 0.02)); // čelist
  // velké kulaté oči s jiskrou – přátelský výraz
  for (const x of [-0.09, 0.09]) {
    skull.add(box(0.11, 0.11, 0.02, dark, x, 0.2, 0.17));
    skull.add(box(0.03, 0.03, 0.01, '#fff', x + 0.02, 0.23, 0.185));
  }
  skull.add(box(0.04, 0.04, 0.02, dark, 0, 0.11, 0.17)); // nosík
  skull.add(box(0.18, 0.03, 0.02, dark, 0, 0.04, 0.15)); // úsměv
  skull.add(box(0.4, 0.08, 0.36, '#9775fa', 0, 0.34, 0)); // fialový šátek
  skull.add(box(0.1, 0.1, 0.06, '#9775fa', 0.12, 0.3, -0.18));
  g.add(skull);
  return { root: g, legs: [], arms: [], height: 1.3, dance: [arms[0], arms[1], skull] };
}

/** Pirátská loď piráta Fouska (stojí na moři mimo ostrov). Přátelská – vlajka s hvězdou. */
function buildShip(): Model {
  const g = new THREE.Group();
  const hull = '#8b4513';
  const dark = '#5c2b12';
  // moře pod lodí (ostrov stojí v moři)
  const sea = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.1, 3.2),
    new THREE.MeshLambertMaterial({ color: '#3d8fe0', transparent: true, opacity: 0.85 }),
  );
  sea.position.y = -0.1;
  g.add(sea);
  g.add(box(3.6, 0.5, 1.3, hull, 0, 0.25, 0));
  g.add(box(3.8, 0.16, 1.4, dark, 0, 0.55, 0));
  g.add(box(0.5, 0.5, 1.2, hull, -1.7, 0.7, 0)); // záď
  g.add(box(0.5, 0.3, 0.6, hull, 2.0, 0.5, 0)); // příď
  for (const x of [-0.9, 0, 0.9]) g.add(box(0.18, 0.18, 0.02, '#ffd43b', x, 0.35, 0.66)); // okénka
  for (const [x, h] of [
    [-0.6, 2.2],
    [0.8, 2.6],
  ]) {
    g.add(box(0.1, h, 0.1, '#6b3f1d', x, 0.6 + h / 2, 0));
    g.add(box(0.06, 1.0, 1.1, '#fff9db', x + 0.1, 0.9 + h / 2, 0)); // plachta
    g.add(box(0.06, 0.08, 1.2, '#6b3f1d', x + 0.1, 1.42 + h / 2, 0)); // ráhno
  }
  // vlajka: červená s žlutou hvězdou
  g.add(box(0.02, 0.3, 0.5, '#e03131', 0.8, 3.65, 0.27));
  g.add(box(0.03, 0.1, 0.1, '#ffd43b', 0.8, 3.65, 0.27));
  g.rotation.y = Math.PI / 2; // podél okraje ostrova
  const root = new THREE.Group();
  root.add(g);
  return { root, legs: [], arms: [], height: 3.8 };
}

/** Tučňák Pepík – kolébavý krasobruslař na zamrzlém jezeře. */
function buildPenguin(): Model {
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  const black = '#212529';
  g.add(box(0.44, 0.62, 0.38, black, 0, 0.36, 0)); // tělo
  g.add(box(0.32, 0.5, 0.04, '#f8f9fa', 0, 0.32, 0.19)); // bílé bříško
  g.add(box(0.36, 0.3, 0.32, black, 0, 0.8, 0.02)); // hlava
  g.add(box(0.24, 0.16, 0.02, '#f8f9fa', 0, 0.8, 0.18)); // bílý obličej
  g.add(box(0.05, 0.06, 0.02, EYE, -0.06, 0.84, 0.195));
  g.add(box(0.05, 0.06, 0.02, EYE, 0.06, 0.84, 0.195));
  g.add(box(0.1, 0.06, 0.12, '#ff922b', 0, 0.76, 0.24)); // zobáček
  for (const s of [-1, 1]) {
    const wing = box(0.06, 0.4, 0.22, black, s * 0.25, 0.42, 0);
    wing.rotation.z = s * 0.25;
    g.add(wing);
    g.add(box(0.14, 0.04, 0.2, '#ff922b', s * 0.1, 0.02, 0.06)); // nožičky
  }
  g.add(box(0.4, 0.07, 0.36, '#e03131', 0, 0.64, 0.02)); // červená šála
  g.add(box(0.08, 0.18, 0.05, '#e03131', 0.12, 0.55, 0.18));
  return { root, legs: [], arms: [], height: 0.98, skater: g };
}

/** Vánoční stromeček s barevnými ozdobami a zlatou hvězdou. */
function buildXmasTree(): Model {
  const g = new THREE.Group();
  g.add(box(0.2, 0.3, 0.2, '#8d5524', 0, 0.15, 0)); // kmínek
  const layers: Array<[number, number]> = [
    [0.95, 0.42],
    [0.75, 0.82],
    [0.55, 1.18],
    [0.32, 1.5],
  ];
  for (const [w, y] of layers) g.add(box(w, 0.36, w, '#2b8a3e', 0, y, 0));
  // ozdoby (koule) na stranách vrstev
  const balls = ['#e03131', '#fcc419', '#1c7ed6', '#f06595', '#e03131', '#fcc419'];
  let i = 0;
  for (const [w, y] of layers.slice(0, 3))
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      g.add(box(0.09, 0.09, 0.09, balls[i++ % balls.length], (dx * w) / 2, y - 0.08, (dz * w) / 2));
  const star = new THREE.Group();
  star.position.y = 1.82;
  const gold = new THREE.MeshLambertMaterial({ color: '#ffd43b', emissive: '#f08c00' });
  for (const r of [0, Math.PI / 4]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.06), gold);
    m.rotation.z = r;
    star.add(m);
  }
  g.add(star);
  // dárek pod stromečkem
  g.add(box(0.22, 0.18, 0.22, '#e64980', 0.36, 0.09, 0.3));
  g.add(box(0.04, 0.19, 0.23, '#ffd43b', 0.36, 0.09, 0.3));
  return { root: g, legs: [], arms: [], height: 2.0, star };
}

/** Lukostřelec Tomík – zelená tunika, klobouček s pírkem, luk v ruce (vlastní postava). */
function buildArcher(): Model {
  const g = new THREE.Group();
  const legs = [limb(0.14, 0.42, 0.15, '#5c3d1e', -0.09, 0.46, 0, '#3b2414'), limb(0.14, 0.42, 0.15, '#5c3d1e', 0.09, 0.46, 0, '#3b2414')];
  legs.forEach((l) => g.add(l));
  g.add(box(0.42, 0.46, 0.24, '#2f9e44', 0, 0.68, 0)); // tunika
  g.add(box(0.43, 0.06, 0.25, '#8d5524', 0, 0.5, 0)); // opasek
  g.add(box(0.12, 0.34, 0.1, '#8d5524', -0.12, 0.75, -0.15)); // toulec na zádech
  for (const x of [-0.15, -0.1]) g.add(box(0.04, 0.06, 0.04, '#e03131', x, 0.95, -0.15)); // přísavky šípů
  // levá ruka natažená dopředu drží luk
  const armL = limb(0.11, 0.38, 0.12, '#2f9e44', -0.26, 0.88, 0);
  armL.rotation.x = -1.35;
  armL.add(box(0.1, 0.1, 0.11, SKIN, 0, -0.34, 0));
  const bow = new THREE.Group();
  bow.position.set(0, -0.36, 0.04);
  for (let i = -3; i <= 3; i++) {
    const seg = box(0.05, 0.1, 0.05, '#8b4513', 0, i * 0.09, -Math.abs(i) * Math.abs(i) * 0.012);
    bow.add(seg);
  }
  bow.add(box(0.01, 0.62, 0.01, '#f8f9fa', 0, 0, 0.1)); // tětiva
  bow.rotation.x = 1.35;
  armL.add(bow);
  g.add(armL);
  const armR = limb(0.11, 0.38, 0.12, '#2f9e44', 0.26, 0.88, 0);
  armR.rotation.x = -0.9;
  armR.add(box(0.1, 0.1, 0.11, SKIN, 0, -0.34, 0));
  g.add(armR);
  // hlava s kloboučkem a pírkem
  g.add(box(0.38, 0.36, 0.34, SKIN, 0, 1.06, 0));
  g.add(box(0.06, 0.07, 0.02, EYE, -0.08, 1.09, 0.17));
  g.add(box(0.06, 0.07, 0.02, EYE, 0.08, 1.09, 0.17));
  g.add(box(0.12, 0.03, 0.02, '#c92a2a', 0, 0.98, 0.17));
  g.add(box(0.4, 0.08, 0.38, '#6b3f1d', 0, 1.22, 0)); // vlasy
  g.add(box(0.46, 0.05, 0.44, '#2b8a3e', 0, 1.29, 0)); // krempa
  g.add(box(0.3, 0.14, 0.3, '#2b8a3e', 0, 1.38, -0.02)); // klobouček
  const feather = box(0.03, 0.26, 0.06, '#e03131', 0.14, 1.46, -0.08);
  feather.rotation.z = -0.5;
  g.add(feather);
  return { root: g, legs: [], arms: [], height: 1.5 };
}

/** Čertík – chlupatý, veselý, s malými růžky, ocáskem a vyplazeným jazykem (žádné vidle). */
function buildDevil(): Model {
  const g = new THREE.Group();
  const fur = '#4a3426';
  const furDark = '#2f2018';
  const legs = [limb(0.14, 0.4, 0.15, fur, -0.09, 0.44, 0, furDark), limb(0.14, 0.4, 0.15, fur, 0.09, 0.44, 0, furDark)];
  legs.forEach((l) => g.add(l));
  g.add(box(0.44, 0.48, 0.28, fur, 0, 0.66, 0)); // chlupaté tělo
  g.add(box(0.26, 0.3, 0.02, '#6b4a36', 0, 0.66, 0.15)); // světlejší bříško
  const arms = [limb(0.11, 0.36, 0.12, fur, -0.28, 0.86, 0), limb(0.11, 0.36, 0.12, fur, 0.28, 0.86, 0)];
  arms[0].rotation.z = -0.5; // ruce vesele nahoru
  arms[1].rotation.z = 0.5;
  arms.forEach((a) => g.add(a));
  // ocásek se střapcem
  const tail = box(0.05, 0.05, 0.36, furDark, 0, 0.52, -0.3);
  tail.rotation.x = 0.5;
  g.add(tail);
  g.add(box(0.1, 0.1, 0.1, '#c92a2a', 0, 0.62, -0.46));
  // hlava: chlupy kolem, obličej, růžky
  g.add(box(0.42, 0.4, 0.36, fur, 0, 1.08, 0));
  g.add(box(0.3, 0.26, 0.02, '#e8a07a', 0, 1.05, 0.18));
  g.add(box(0.06, 0.07, 0.02, EYE, -0.07, 1.1, 0.195));
  g.add(box(0.06, 0.07, 0.02, EYE, 0.07, 1.1, 0.195));
  g.add(box(0.06, 0.04, 0.02, '#ff8787', -0.12, 1.02, 0.195)); // tvářičky
  g.add(box(0.06, 0.04, 0.02, '#ff8787', 0.12, 1.02, 0.195));
  g.add(box(0.12, 0.03, 0.02, '#7a1f1f', 0, 0.98, 0.195)); // úsměv
  g.add(box(0.06, 0.08, 0.02, '#e64980', 0.02, 0.94, 0.2)); // vyplazený jazýček
  for (const x of [-0.13, 0.13]) {
    const horn = box(0.07, 0.16, 0.07, '#f1e3c6', x, 1.34, 0.02);
    horn.rotation.z = x < 0 ? 0.35 : -0.35;
    g.add(horn);
  }
  return { root: g, legs, arms: [], height: 1.45 };
}

/** Mikuláš – dlouhý bílý plášť, červený kabát, vysoká čepice (mitra), bílý vous a zlatá berla. */
function buildNicholas(): Model {
  const g = new THREE.Group();
  const red = '#c92a2a';
  const gold = '#fab005';
  g.add(box(0.48, 0.62, 0.3, '#f8f9fa', 0, 0.32, 0)); // dlouhá bílá sukně až na zem
  g.add(box(0.5, 0.06, 0.32, gold, 0, 0.06, 0)); // zlatý lem
  g.add(box(0.5, 0.42, 0.3, red, 0, 0.82, 0)); // červený kabát
  g.add(box(0.08, 0.95, 0.02, gold, 0, 0.55, 0.16)); // zlatý pruh vepředu
  const armL = limb(0.12, 0.4, 0.13, red, -0.3, 1.0, 0);
  armL.rotation.z = -0.15;
  armL.add(box(0.1, 0.1, 0.11, '#f8f9fa', 0, -0.36, 0)); // bílé rukavice
  g.add(armL);
  // pravá ruka drží berlu
  const armR = limb(0.12, 0.4, 0.13, red, 0.3, 1.0, 0);
  armR.rotation.x = -0.5;
  armR.add(box(0.1, 0.1, 0.11, '#f8f9fa', 0, -0.36, 0));
  g.add(armR);
  const staff = new THREE.Group();
  staff.position.set(0.36, 0, 0.2);
  staff.add(box(0.05, 1.7, 0.05, gold, 0, 0.85, 0));
  staff.add(box(0.2, 0.05, 0.05, gold, 0.08, 1.72, 0));
  staff.add(box(0.05, 0.16, 0.05, gold, 0.18, 1.66, 0));
  g.add(staff);
  // hlava s bílým vousem
  g.add(box(0.38, 0.34, 0.34, SKIN, 0, 1.2, 0));
  g.add(box(0.06, 0.06, 0.02, EYE, -0.08, 1.25, 0.175));
  g.add(box(0.06, 0.06, 0.02, EYE, 0.08, 1.25, 0.175));
  g.add(box(0.06, 0.04, 0.02, '#ff8787', 0, 1.19, 0.18)); // nos
  g.add(box(0.4, 0.34, 0.06, '#f8f9fa', 0, 1.0, 0.16)); // vous
  g.add(box(0.3, 0.05, 0.04, '#f8f9fa', 0, 1.14, 0.19)); // knír
  // mitra (vysoká čepice) se zlatým křížkem
  g.add(box(0.36, 0.42, 0.3, '#f8f9fa', 0, 1.57, 0));
  g.add(box(0.37, 0.05, 0.31, gold, 0, 1.38, 0));
  g.add(box(0.26, 0.1, 0.22, '#f8f9fa', 0, 1.82, 0));
  g.add(box(0.04, 0.16, 0.02, gold, 0, 1.6, 0.16));
  g.add(box(0.12, 0.04, 0.02, gold, 0, 1.62, 0.16));
  return { root: g, legs: [], arms: [], height: 1.95 };
}

/** Anděl – bílé šaty, zlaté vlasy, svatozář a křídla. */
function buildAngel(): Model {
  const g = new THREE.Group();
  const dress = '#f8f9fa';
  g.add(box(0.5, 0.6, 0.32, dress, 0, 0.32, 0)); // dlouhé šaty
  g.add(box(0.4, 0.34, 0.26, dress, 0, 0.78, 0));
  g.add(box(0.42, 0.05, 0.28, '#74c0fc', 0, 0.64, 0)); // modrá šerpa
  const arms = [limb(0.11, 0.36, 0.12, dress, -0.26, 0.92, 0), limb(0.11, 0.36, 0.12, dress, 0.26, 0.92, 0)];
  arms.forEach((a) => {
    a.rotation.x = -0.6; // ruce sepjaté před sebou
    a.add(box(0.1, 0.1, 0.11, SKIN, 0, -0.33, 0));
    g.add(a);
  });
  // křídla
  for (const s of [-1, 1]) {
    const wing = box(0.06, 0.5, 0.34, '#e7f5ff', s * 0.26, 0.98, -0.24);
    wing.rotation.y = s * 0.6;
    wing.rotation.z = s * -0.25;
    g.add(wing);
  }
  // hlava, zlaté vlasy, svatozář
  g.add(box(0.36, 0.34, 0.32, SKIN, 0, 1.12, 0));
  g.add(box(0.06, 0.06, 0.02, EYE, -0.07, 1.14, 0.165));
  g.add(box(0.06, 0.06, 0.02, EYE, 0.07, 1.14, 0.165));
  g.add(box(0.06, 0.04, 0.02, '#ff8787', -0.12, 1.07, 0.165));
  g.add(box(0.06, 0.04, 0.02, '#ff8787', 0.12, 1.07, 0.165));
  g.add(box(0.1, 0.03, 0.02, '#c92a2a', 0, 1.04, 0.165));
  g.add(box(0.4, 0.1, 0.36, '#f5d76e', 0, 1.3, 0)); // vlasy
  g.add(box(0.4, 0.3, 0.08, '#f5d76e', 0, 1.12, -0.16));
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 6, 20), mat('#ffd43b'));
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, 1.48, 0);
  g.add(halo);
  return { root: g, legs: [], arms: [], height: 1.55 };
}

/** Zoubková víla – malá, v růžových šatech, s průsvitnými křídly, hůlkou s hvězdou a zoubkem v ruce. */
function buildToothFairy(): Model {
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  const pink = '#f783ac';
  g.add(box(0.36, 0.34, 0.26, pink, 0, 0.3, 0)); // sukýnka
  g.add(box(0.44, 0.06, 0.32, '#fcc2d7', 0, 0.14, 0)); // volánek
  g.add(box(0.28, 0.26, 0.2, '#faa2c1', 0, 0.58, 0)); // živůtek
  for (const x of [-0.07, 0.07]) g.add(box(0.07, 0.16, 0.08, SKIN, x, 0.06, 0)); // nožičky
  // ruce: levá drží zoubek, pravá hůlku s hvězdou
  const armL = limb(0.08, 0.26, 0.09, SKIN, -0.19, 0.68, 0);
  armL.rotation.x = -0.9;
  armL.add(box(0.1, 0.12, 0.08, '#ffffff', 0, -0.3, 0.02)); // zoubek
  g.add(armL);
  const armR = limb(0.08, 0.26, 0.09, SKIN, 0.19, 0.68, 0);
  armR.rotation.x = -1.2;
  armR.add(box(0.03, 0.34, 0.03, '#fab005', 0, -0.4, 0)); // hůlka
  const star = new THREE.Group();
  star.position.set(0, -0.6, 0);
  star.add(box(0.14, 0.04, 0.04, '#ffd43b', 0, 0, 0));
  star.add(box(0.04, 0.14, 0.04, '#ffd43b', 0, 0, 0));
  star.add(box(0.08, 0.08, 0.05, '#fff3bf', 0, 0, 0));
  armR.add(star);
  g.add(armR);
  // hlava s drdolem a korunkou
  g.add(box(0.3, 0.28, 0.26, SKIN, 0, 0.86, 0));
  g.add(box(0.05, 0.05, 0.02, EYE, -0.06, 0.88, 0.135));
  g.add(box(0.05, 0.05, 0.02, EYE, 0.06, 0.88, 0.135));
  g.add(box(0.05, 0.03, 0.02, '#ff8787', -0.1, 0.82, 0.135));
  g.add(box(0.05, 0.03, 0.02, '#ff8787', 0.1, 0.82, 0.135));
  g.add(box(0.08, 0.025, 0.02, '#c92a2a', 0, 0.79, 0.135));
  g.add(box(0.32, 0.08, 0.28, '#b5651d', 0, 1.02, 0)); // vlásky
  g.add(box(0.32, 0.2, 0.06, '#b5651d', 0, 0.9, -0.12));
  g.add(box(0.14, 0.12, 0.12, '#b5651d', 0, 1.1, -0.06)); // drdol
  g.add(box(0.2, 0.05, 0.04, '#ffd43b', 0, 1.08, 0.1)); // korunka
  // křídla (mávají)
  const wings: THREE.Group[] = [];
  for (const sd of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(sd * 0.08, 0.66, -0.12);
    const wm = new THREE.MeshLambertMaterial({ color: '#d0ebff', transparent: true, opacity: 0.8 });
    const up = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.34, 0.02), wm);
    up.position.set(sd * 0.22, 0.12, 0);
    const low = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.02), wm);
    low.position.set(sd * 0.16, -0.14, 0);
    w.add(up, low);
    wings.push(w);
    g.add(w);
  }
  return { root, legs: [], arms: [], height: 1.75, wings };
}

/** Terč na stojanu (barevné kruhy) – míří se na něj při lukostřelbě. */
function buildTarget(): Model {
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  // stojan
  for (const z of [-0.3, 0.3]) {
    const leg = box(0.08, 1.3, 0.08, '#8b5a2b', -0.12, 0.62, z);
    leg.rotation.z = -0.15;
    g.add(leg);
  }
  g.add(box(0.08, 0.08, 0.7, '#8b5a2b', -0.05, 0.35, 0));
  // terč: soustředné kruhy otočené k lukostřelci (+x)
  const rings: Array<[number, string]> = [
    [0.55, '#e03131'],
    [0.43, '#f8f9fa'],
    [0.31, '#1c7ed6'],
    [0.19, '#fcc419'],
  ];
  rings.forEach(([r, c], i) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.08, 28), mat(c));
    disc.rotation.z = Math.PI / 2;
    disc.position.set(0.02 + i * 0.012, 1.05, 0);
    g.add(disc);
  });
  // dva šípy s přísavkou už drží na terči
  for (const [y, z] of [
    [1.15, 0.12],
    [0.92, -0.18],
  ]) {
    g.add(box(0.05, 0.08, 0.08, '#e03131', 0.1, y, z)); // přísavka
    g.add(box(0.42, 0.025, 0.025, '#fcc419', 0.33, y, z)); // šíp
  }
  return { root, legs: [], arms: [], height: 1.65 };
}

/** Duhová brána – vchod do skákací hry „Duhová cesta“. */
function buildRainbow(): Model {
  const g = new THREE.Group();
  const colors = ['#e03131', '#fd7e14', '#fcc419', '#40c057', '#228be6', '#7950f2'];
  // oblouk z kostiček: pro každou barvu půlkruh
  colors.forEach((c, i) => {
    const r = 1.05 - i * 0.11;
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI;
      const b = box(0.13, 0.13, 0.2, c, Math.cos(a) * r, 0.1 + Math.sin(a) * r, 0);
      g.add(b);
    }
  });
  // obláčky u paty duhy
  for (const x of [-1, 1]) {
    g.add(box(0.36, 0.2, 0.3, '#f8f9fa', x * 0.95, 0.1, 0));
    g.add(box(0.22, 0.16, 0.26, '#f8f9fa', x * 0.95 + x * 0.12, 0.26, 0));
  }
  g.rotation.y = Math.PI / 2;
  g.scale.setScalar(1.45); // větší – ať je z dálky vidět
  const root = new THREE.Group();
  root.add(g);
  return { root, legs: [], arms: [], height: 1.75 };
}

/** Sob ze Santova spřežení – hnědý, světlé bříško, parohy, červený obojek se zlatou rolničkou (černý čumáček). */
function buildReindeer(light = false): Model {
  const g = new THREE.Group();
  const fur = light ? '#b07a4a' : '#8b5a2b';
  const belly = '#f1e3c6';
  g.add(box(0.4, 0.36, 0.7, fur, 0, 0.5, 0));
  g.add(box(0.3, 0.08, 0.5, belly, 0, 0.33, 0));
  g.add(box(0.12, 0.12, 0.08, '#f8f9fa', 0, 0.62, -0.38)); // ocásek
  // krk a hlava
  g.add(box(0.2, 0.3, 0.2, fur, 0, 0.78, 0.3));
  g.add(box(0.28, 0.26, 0.34, fur, 0, 0.98, 0.42));
  g.add(box(0.18, 0.14, 0.14, belly, 0, 0.92, 0.6)); // čumák
  g.add(box(0.08, 0.06, 0.04, '#343a40', 0, 0.96, 0.67)); // černý nos
  g.add(box(0.05, 0.06, 0.02, EYE, -0.08, 1.04, 0.6));
  g.add(box(0.05, 0.06, 0.02, EYE, 0.08, 1.04, 0.6));
  for (const sx of [-1, 1]) {
    g.add(box(0.06, 0.12, 0.04, fur, sx * 0.17, 1.08, 0.36)); // ouško
    // parohy: kmen a dvě větvičky
    g.add(box(0.05, 0.28, 0.05, '#d9b38c', sx * 0.1, 1.24, 0.4));
    g.add(box(0.16, 0.05, 0.05, '#d9b38c', sx * 0.17, 1.3, 0.4));
    g.add(box(0.05, 0.12, 0.05, '#d9b38c', sx * 0.24, 1.37, 0.4));
    g.add(box(0.05, 0.1, 0.05, '#d9b38c', sx * 0.1, 1.42, 0.34));
  }
  // obojek s rolničkou
  g.add(box(0.24, 0.06, 0.24, '#c92a2a', 0, 0.74, 0.3));
  g.add(box(0.08, 0.08, 0.08, '#fcc419', 0, 0.68, 0.43));
  const legs = [
    limb(0.09, 0.32, 0.09, fur, -0.13, 0.33, 0.24, '#5c4033'),
    limb(0.09, 0.32, 0.09, fur, 0.13, 0.33, -0.24, '#5c4033'),
    limb(0.09, 0.32, 0.09, fur, 0.13, 0.33, 0.24, '#5c4033'),
    limb(0.09, 0.32, 0.09, fur, -0.13, 0.33, -0.24, '#5c4033'),
  ];
  legs.forEach((l) => g.add(l));
  return { root: g, legs, arms: [], height: 1.45 };
}

/** Santa Claus – červený kabát s bílým lemem, pásek, bílý vous, čepice s bambulí; mává (potřebuje pomoct). */
function buildSanta(): Model {
  const g = new THREE.Group();
  const coat = '#e03131';
  const white = '#f8f9fa';
  const legs = [limb(0.15, 0.3, 0.16, coat, -0.12, 0.34, 0, '#212529'), limb(0.15, 0.3, 0.16, coat, 0.12, 0.34, 0, '#212529')];
  legs.forEach((l) => g.add(l));
  g.add(box(0.56, 0.5, 0.42, coat, 0, 0.6, 0)); // bříško
  g.add(box(0.58, 0.08, 0.44, white, 0, 0.36, 0)); // lem kabátu
  g.add(box(0.58, 0.08, 0.44, '#212529', 0, 0.62, 0)); // pásek
  g.add(box(0.12, 0.1, 0.02, '#fcc419', 0, 0.62, 0.23)); // přezka
  g.add(box(0.08, 0.36, 0.02, white, 0, 0.62, 0.22)); // bílý pruh
  const armL = limb(0.13, 0.36, 0.14, coat, -0.34, 0.8, 0);
  armL.rotation.z = -0.2;
  armL.add(box(0.13, 0.06, 0.15, white, 0, -0.3, 0));
  armL.add(box(0.11, 0.1, 0.12, '#212529', 0, -0.37, 0)); // rukavice
  g.add(armL);
  const armR = limb(0.13, 0.36, 0.14, coat, 0.34, 0.8, 0);
  armR.add(box(0.13, 0.06, 0.15, white, 0, -0.3, 0));
  armR.add(box(0.11, 0.1, 0.12, '#212529', 0, -0.37, 0));
  g.add(armR);
  // hlava, růžové tváře, velký bílý vous
  g.add(box(0.38, 0.34, 0.34, SKIN, 0, 1.03, 0));
  g.add(box(0.06, 0.06, 0.02, EYE, -0.08, 1.09, 0.175));
  g.add(box(0.06, 0.06, 0.02, EYE, 0.08, 1.09, 0.175));
  g.add(box(0.07, 0.05, 0.02, '#ff8787', -0.14, 1.02, 0.175));
  g.add(box(0.07, 0.05, 0.02, '#ff8787', 0.14, 1.02, 0.175));
  g.add(box(0.07, 0.06, 0.04, '#ffa8a8', 0, 1.03, 0.19)); // nos
  g.add(box(0.42, 0.3, 0.08, white, 0, 0.86, 0.15)); // vous
  g.add(box(0.28, 0.05, 0.04, white, 0, 0.98, 0.2)); // knír
  // čepice s bambulí (trochu nakřivo)
  g.add(box(0.42, 0.08, 0.38, white, 0, 1.22, 0));
  const hat = new THREE.Group();
  hat.position.set(0, 1.26, 0);
  hat.rotation.z = -0.35;
  hat.add(box(0.32, 0.18, 0.3, coat, 0, 0.09, 0));
  hat.add(box(0.2, 0.14, 0.2, coat, 0.04, 0.24, 0));
  hat.add(box(0.12, 0.12, 0.12, white, 0.08, 0.36, 0));
  g.add(hat);
  return { root: g, legs: [], arms: [], height: 1.65, wave: armR };
}

/** Santovy saně po havárii – nakloněné, jedna lyžina upadla, pytel a dárky okolo. */
function buildSleigh(): Model {
  const root = new THREE.Group();
  const g = new THREE.Group();
  const red = '#c92a2a';
  const gold = '#fab005';
  g.rotation.z = 0.22; // nakloněné na bok
  g.rotation.y = 0.15;
  g.position.y = 0.08;
  g.add(box(0.95, 0.32, 0.6, red, 0, 0.35, 0)); // korba
  g.add(box(0.2, 0.5, 0.6, red, -0.42, 0.55, 0)); // opěradlo vzadu
  g.add(box(0.14, 0.22, 0.6, red, 0.5, 0.42, 0)); // příď
  g.add(box(0.98, 0.04, 0.62, gold, 0, 0.52, 0)); // zlatý lem
  g.add(box(0.7, 0.08, 0.46, '#2f9e44', -0.05, 0.53, 0)); // zelený polštář
  // jedna lyžina drží (zlatá), druhá upadla na zem
  g.add(box(1.1, 0.05, 0.06, gold, 0.05, 0.1, 0.26));
  g.add(box(0.06, 0.18, 0.06, gold, -0.3, 0.18, 0.26));
  g.add(box(0.06, 0.18, 0.06, gold, 0.3, 0.18, 0.26));
  g.add(box(0.08, 0.2, 0.06, gold, 0.6, 0.18, 0.26));
  root.add(g);
  const runner = box(1.0, 0.05, 0.06, gold, 0.15, 0.03, -0.55);
  runner.rotation.y = 0.5;
  root.add(runner);
  // pytel s dárky a vysypané dárky
  root.add(box(0.36, 0.4, 0.34, '#a5714a', -0.35, 0.62, 0.02));
  root.add(box(0.14, 0.08, 0.14, '#8b5a2b', -0.35, 0.86, 0.02));
  const gifts: Array<[number, number, string, number]> = [
    [0.55, 0.45, '#1c7ed6', 0.18],
    [0.7, -0.25, '#2f9e44', 0.16],
    [-0.62, 0.5, '#fcc419', 0.15],
    [0.25, -0.62, '#9775fa', 0.14],
  ];
  for (const [x, z, c, sz] of gifts) {
    const b = new THREE.Group();
    b.position.set(x, sz / 2, z);
    b.rotation.y = x * 2;
    b.add(box(sz, sz, sz, c, 0, 0, 0));
    b.add(box(sz + 0.01, sz + 0.01, 0.03, '#f8f9fa', 0, 0, 0));
    b.add(box(0.03, sz + 0.01, sz + 0.01, '#f8f9fa', 0, 0, 0));
    root.add(b);
  }
  return { root, legs: [], arms: [], height: 1.0 };
}

function buildModel(kind: CreatureKind): Model {
  switch (kind) {
    case 'dog':
      return buildBulldog();
    case 'sheep':
      return buildSheep();
    case 'chick':
      return buildChick();
    case 'ondra':
      return buildOndra();
    case 'lauriska':
      return buildLaura();
    case 'princess':
      return buildPrincess();
    case 'snowman':
      return buildSnowman();
    case 'boat':
      return buildBoat();
    case 'pirate':
      return buildPirate();
    case 'skeleton':
      return buildSkeleton();
    case 'ship':
      return buildShip();
    case 'penguin':
      return buildPenguin();
    case 'xmasTree':
      return buildXmasTree();
    case 'archer':
      return buildArcher();
    case 'target':
      return buildTarget();
    case 'rainbow':
      return buildRainbow();
    case 'singer':
      // vločková víla ve fialových šatech se světlými vlasy
      return buildPrincess('#9775fa', '#d0bfff', '#7048e8', '#f5d76e');
    case 'devil':
      return buildDevil();
    case 'nicholas':
      return buildNicholas();
    case 'angel':
      return buildAngel();
    case 'toothFairy':
      return buildToothFairy();
    case 'santa':
      return buildSanta();
    case 'sleigh':
      return buildSleigh();
    case 'reindeer':
      return buildReindeer();
    case 'reindeer2':
      return buildReindeer(true);
  }
}

/** Zvířátko nebo postavička. Zvířátka se toulají sama, postavičky chodí, kam jim dítě ukáže. */
export class Animal {
  readonly group = new THREE.Group();
  readonly isCharacter: boolean;
  /** Stojí na místě (princezna, sněhulák, loďka) – netoulá se. */
  readonly isStatic: boolean;
  private model: Model;
  private cell: Vec3;
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();
  private t = 1;
  private segDur = 0.5;
  private path: Vec3[] = [];
  private onArrive: ((ok: boolean) => void) | null = null;
  private wait = 1 + Math.random() * 2;
  private phase = 0;
  private jump = 0;
  private jumpV = 0;
  private spin = 0;
  private heading = 0;
  private marker: THREE.Group;
  private time = Math.random() * 10;
  private bubble: THREE.Sprite | null = null;
  private bubbleTimer = 0;
  /** Chodí za dětmi (Frený) – sám se netoulá, cestu mu dává ovladač. */
  follower = false;
  private speed = 2.4;
  /** Kolik kostek je tvor vysoký pro hledání cesty (děti 2, zvířátka 1). */
  readonly bodyHeight: number;

  constructor(
    readonly kind: CreatureKind,
    start: Vec3,
    world: World,
  ) {
    this.isCharacter = isCharacterKind(kind);
    this.isStatic = isNpcKind(kind);
    this.bodyHeight = this.isCharacter ? 2 : 1;
    const lvl = this.isCharacter ? start.y : (world.standLevel(start.x, start.z, start.y) ?? 1);
    this.cell = { x: start.x, y: lvl, z: start.z };
    this.to.set(start.x + 0.5, lvl, start.z + 0.5);
    this.from.copy(this.to);
    this.model = buildModel(kind);
    this.group.add(this.model.root);
    this.group.position.copy(this.to);
    this.heading = this.isCharacter ? Math.PI / 4 : 0;

    // měkký stín
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 16),
      new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.18, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.01;
    this.group.add(shadow);

    // neviditelná „klikací“ krabička – malé postavičky se trefují snáz
    const hitW = kind === 'boat' ? 1.7 : kind === 'ship' ? 2.5 : 0.8;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(hitW, this.model.height, hitW), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = this.model.height / 2;
    this.model.root.add(hit);
    this.model.root.traverse((o) => (o.userData.animal = this));

    // značka vybrané postavičky: zlatý kruh pod nohama a skákající šipka nad hlavou
    this.marker = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffd43b',
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.5, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.3, 4),
      new THREE.MeshLambertMaterial({ color: '#ffd43b', emissive: '#e67700' }),
    );
    arrow.rotation.x = Math.PI;
    arrow.position.y = this.model.height + 0.45;
    arrow.name = 'arrow';
    this.marker.add(ring, arrow);
    this.marker.visible = false;
    this.group.add(this.marker);
  }

  get standCell(): Vec3 {
    return { ...this.cell };
  }

  get walking(): boolean {
    return this.t < 1 || this.path.length > 0;
  }

  /** Okamžitě přesune na místo (nový svět). */
  teleport(p: Vec3): void {
    this.path = [];
    this.onArrive = null;
    this.cell = { ...p };
    this.to.set(p.x + 0.5, p.y, p.z + 0.5);
    this.from.copy(this.to);
    this.t = 1;
  }

  /** Zobrazí bublinu (null = skrýt). `seconds` > 0 = sama zmizí. */
  setBubble(b: Bubble, seconds = 0): void {
    if (this.bubble) {
      this.group.remove(this.bubble);
      this.bubble = null;
    }
    this.bubbleTimer = seconds;
    if (!b) return;
    this.bubble = new THREE.Sprite(bubbleMaterial(b));
    this.bubble.scale.setScalar(1.15);
    this.bubble.position.y = this.model.height + 0.75;
    this.bubble.renderOrder = 10;
    this.group.add(this.bubble);
  }

  /** Otočí se čelem k místu (např. ke kamarádovi). */
  faceTowards(p: Vec3): void {
    const dx = p.x - this.cell.x;
    const dz = p.z - this.cell.z;
    if (dx || dz) this.heading = Math.atan2(dx, dz);
  }

  /** Chvíli zůstane na místě (např. pejsek v novém domečku). */
  rest(seconds: number): void {
    this.wait = seconds;
  }

  /** Odpočívá (pohlazení, domeček) – za dětmi zatím nepůjde. */
  get resting(): boolean {
    return this.wait > 0;
  }

  setSelected(on: boolean): void {
    this.marker.visible = on;
  }

  /** Reakce na ťuknutí – radostný poskok s otočkou. */
  poke(): void {
    if (this.jump <= 0.001) this.jumpV = 4.2;
    this.spin = Math.PI * 2;
  }

  /** Projde zadanou cestu (pole po poli). `onArrive(true)` = došel na konec. */
  walk(path: Vec3[], onArrive?: (ok: boolean) => void, speed = 2.4): void {
    this.speed = speed;
    this.path = [...path];
    this.onArrive = onArrive ?? null;
    if (path.length === 0) this.finish(true);
  }

  private finish(ok: boolean): void {
    const cb = this.onArrive;
    this.onArrive = null;
    this.path = [];
    cb?.(ok);
  }

  private startSegment(next: Vec3, speed: number): void {
    const dx = next.x - this.cell.x;
    const dz = next.z - this.cell.z;
    if (dx || dz) this.heading = Math.atan2(dx, dz);
    this.from.set(this.cell.x + 0.5, this.cell.y, this.cell.z + 0.5);
    this.to.set(next.x + 0.5, next.y, next.z + 0.5);
    this.cell = { ...next };
    this.t = 0;
    this.segDur = 1 / speed + (next.y !== this.from.y ? 0.12 : 0);
  }

  update(dt: number, world: World, blocked: (x: number, z: number) => boolean): void {
    this.time += dt;

    // Někdo postavil kostku přímo na postavičku/zvířátko → vyleze nahoru.
    if (this.t >= 1 && this.kind !== 'boat' && this.kind !== 'ship') {
      let y = this.cell.y;
      if (this.isCharacter) {
        while (y < WORLD_H - 2 && !isStandable(world, { ...this.cell, y }) && world.has({ ...this.cell, y })) y++;
      } else {
        y = world.standLevel(this.cell.x, this.cell.z, this.cell.y) ?? y;
      }
      if (y !== this.cell.y) {
        this.cell.y = y;
        this.to.y = y;
      }
    }

    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.segDur);
      this.phase += dt * (this.isCharacter ? 11 : 13);
    } else if (this.path.length > 0) {
      const next = this.path.shift()!;
      const ok = isStandable(world, next, this.bodyHeight) && next.y - this.cell.y <= 1;
      if (ok) this.startSegment(next, this.speed);
      else this.finish(false); // cestu mezitím někdo zastavěl
    } else {
      if (this.onArrive) this.finish(true);
      this.phase = 0;
      if (this.follower) {
        this.wait = Math.max(0, this.wait - dt);
      } else if (!this.isCharacter && !this.isStatic) {
        this.wait -= dt;
        if (this.wait <= 0) {
          this.wait = 1.5 + Math.random() * 3;
          this.wander(world, blocked);
        }
      }
    }

    // skok po ťuknutí
    if (this.jumpV !== 0 || this.jump > 0) {
      this.jumpV -= 14 * dt;
      this.jump = Math.max(0, this.jump + this.jumpV * dt);
      if (this.jump === 0 && this.jumpV < 0) this.jumpV = 0;
    }
    if (this.spin > 0) this.spin = Math.max(0, this.spin - dt * 9);

    const moving = this.t < 1;
    const p = new THREE.Vector3().lerpVectors(this.from, this.to, this.t);
    const climb = this.from.y !== this.to.y ? Math.sin(Math.PI * this.t) * 0.45 : 0;
    const bob = moving ? Math.abs(Math.sin(this.phase)) * (this.isCharacter ? 0.05 : 0.1) : 0;
    this.group.position.set(p.x, p.y + climb + bob + this.jump, p.z);
    this.model.root.rotation.y = this.heading + this.spin;

    // chůze: nohy a ruce se střídají
    const swing = moving ? Math.sin(this.phase) * 0.7 : 0;
    this.model.legs.forEach((l, i) => (l.rotation.x = i % 2 ? -swing : swing));
    this.model.arms.forEach((a, i) => (a.rotation.x = i % 2 ? swing : -swing));
    this.animateSpecial();

    if (this.bubble) {
      this.bubble.position.y = this.model.height + 0.75 + Math.sin(this.time * 2.5) * 0.06;
      if (this.bubbleTimer > 0) {
        this.bubbleTimer -= dt;
        if (this.bubbleTimer <= 0) this.setBubble(null);
      }
    }

    if (this.marker.visible) {
      const arrow = this.marker.getObjectByName('arrow');
      if (arrow) {
        arrow.position.y = this.model.height + 0.45 + Math.abs(Math.sin(this.time * 4)) * 0.2;
        arrow.rotation.y += dt * 3;
      }
    }
  }

  /** Mávání princezny, rozpadání a skládání sněhuláka, houpání loďky. */
  private animateSpecial(): void {
    const t = this.time;
    if (this.model.wave) {
      // ruka nahoře a mává
      this.model.wave.rotation.z = -2.4 + Math.sin(t * 6) * 0.45;
    }
    if (this.model.parts) {
      const [mid, head] = this.model.parts;
      // 7 s cyklus: stojí → rozpadne se → zase se složí
      const c = t % 7;
      let k = 0; // 0 = složený, 1 = rozpadlý
      if (c > 4.6 && c <= 5.2) k = (c - 4.6) / 0.6;
      else if (c > 5.2 && c <= 6.0) k = 1;
      else if (c > 6.0) k = 1 - (c - 6.0);
      const e = k * k * (3 - 2 * k);
      mid.position.set(0.45 * e, 0.5 - 0.5 * e, 0.1 * e);
      mid.rotation.z = -1.2 * e;
      head.position.set(-0.5 * e, 0.94 - 0.8 * e, 0.3 * e);
      head.rotation.z = 0.9 * e;
      if (k === 0) head.position.y = 0.94 + Math.abs(Math.sin(t * 2)) * 0.03;
    }
    if (this.model.dance) {
      // Kostík tančí: ruce nahoru a dolů, lebka se kývá do rytmu
      const [l, r, skull] = this.model.dance;
      l.rotation.z = -0.4 - Math.abs(Math.sin(t * 4)) * 1.6;
      r.rotation.z = 0.4 + Math.abs(Math.sin(t * 4 + 1.5)) * 1.6;
      skull.rotation.z = Math.sin(t * 4) * 0.18;
      skull.position.y = 0.88 + Math.abs(Math.sin(t * 8)) * 0.04;
    }
    if (this.model.skater) {
      // kolébání a každých 6 s piruetka
      const c = t % 6;
      this.model.skater.rotation.z = Math.sin(t * 5) * 0.08;
      this.model.skater.rotation.y = c > 5 ? (c - 5) * Math.PI * 2 : 0;
    }
    if (this.model.star) {
      this.model.star.rotation.y = t * 1.5;
      const k = 1 + Math.abs(Math.sin(t * 3)) * 0.15;
      this.model.star.scale.setScalar(k);
    }
    if (this.model.wings) {
      // let tam a zpátky přes dvě pole (12 s cyklus), mírné vznášení, natočení po směru letu
      const k = (1 - Math.cos((t / 6) * Math.PI)) / 2; // 0 → 1 → 0
      const dir = Math.sin((t / 6) * Math.PI); // > 0 letí k +x
      this.model.root.position.set(k, 0.55 + Math.sin(t * 3) * 0.08, 0);
      this.model.root.rotation.y = Math.abs(dir) > 0.08 ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI / 4;
      const flap = Math.sin(t * 22) * 0.7;
      this.model.wings[0].rotation.y = flap;
      this.model.wings[1].rotation.y = -flap;
      if (this.bubble) this.bubble.position.x = k;
    }
    if (this.kind === 'ship') {
      this.model.root.position.y = Math.sin(t * 1.2) * 0.06 - 0.15;
      this.model.root.rotation.x = Math.sin(t * 0.9) * 0.03;
    }
    if (this.kind === 'boat') {
      this.model.root.position.y = Math.sin(t * 1.8) * 0.05 - 0.15;
      this.model.root.rotation.z = Math.sin(t * 1.3) * 0.05;
    }
  }

  private wander(world: World, blocked: (x: number, z: number) => boolean): void {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].sort(() => Math.random() - 0.5);
    for (const [dx, dz] of dirs) {
      const nx = this.cell.x + dx;
      const nz = this.cell.z + dz;
      if (nx < 0 || nz < 0 || nx >= WORLD_W || nz >= WORLD_D) continue;
      if (blocked(nx, nz)) continue;
      const lvl = world.standLevel(nx, nz, this.cell.y);
      if (lvl === null || Math.abs(lvl - this.cell.y) > 1) continue;
      this.startSegment({ x: nx, y: lvl, z: nz }, 1.3);
      return;
    }
  }
}
