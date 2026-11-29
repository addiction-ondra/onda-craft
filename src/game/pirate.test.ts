import { describe, expect, it } from 'vitest';
import { findPath, isStandable, reachableCells } from './pathfinding';
import { generatePirateWorld, isUnlocked, PIRATE_PLANS, WORLDS } from './worlds';
import { isPlanMission, missionsFor, planSlots, reduceMission, startMission } from './missions';
import { flagsToFill, mastSlots, pierSlots, squareSlots } from './pirateMissions';
import { treasureReady, TREASURE_FOUND, worldKeys } from './rewards';
import type { MissionState } from './missions';
import type { World } from './world';

const seeded = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296), s / 4294967296);
};

/** Položí kostku a pošle událost do reduceru. */
const place = (w: World, st: MissionState, pos: { x: number; y: number; z: number }, block: 'wood' | 'red' | 'sand' | 'stone') => {
  w.setRaw(pos, block);
  return reduceMission(st, { kind: 'placed', block, pos }, w);
};

describe('Pirátský ostrov', () => {
  it('písek, tráva, palmy, laguna a sudy místo beden', () => {
    const w = generatePirateWorld();
    expect(w.count('sand')).toBeGreaterThan(60);
    expect(w.count('water')).toBeGreaterThan(15);
    expect(w.count('barrel')).toBeGreaterThan(0);
    expect(w.count('question')).toBe(0);
    expect(w.count('gift')).toBe(0);
  });

  it('otevře se klíčem z Ledového království', () => {
    expect(isUnlocked('pirate', ['island'])).toBe(false);
    expect(isUnlocked('pirate', ['island', 'ice'])).toBe(true);
  });

  it('5 misí, všechna svítící místa jsou volná a dá se k nim dojít', () => {
    expect(missionsFor('pirate').map((m) => m.id)).toEqual(['coins', 'mast', 'flags', 'square', 'pier']);
    const w = generatePirateWorld();
    const reach = reachableCells(w, [WORLDS.pirate.spawn.ondra]);
    for (const m of missionsFor('pirate')) {
      if (!isPlanMission(m.id)) continue;
      for (const s of planSlots(m.id)) expect(w.has(s.pos), `${m.id} ${JSON.stringify(s.pos)} volné`).toBe(false);
    }
    // stožár a čtverec stojí na zemi, kam se dá dojít
    for (const s of [...mastSlots().slice(0, 1), ...squareSlots()])
      expect(reach.has(`${s.pos.x},1,${s.pos.z}`), JSON.stringify(s.pos)).toBe(true);
    // molo vede od břehu nad vodu
    for (const s of pierSlots()) expect(w.get({ ...s.pos, y: 0 })).toBe('water');
    expect(reach.has(`${pierSlots()[0].pos.x + 1},1,${pierSlots()[0].pos.z}`)).toBe(true);
  });

  it('k červenému X pod palmou se dá dojít', () => {
    const w = generatePirateWorld();
    const x = WORLDS.pirate.treasureX!;
    expect(isStandable(w, x)).toBe(true);
    expect(findPath(w, WORLDS.pirate.spawn.ondra, x).reached).toBe(true);
  });

  it('stožár jen ze dřeva, odspodu – 4 kostky', () => {
    const w = generatePirateWorld();
    let st = startMission('mast', w);
    const [a, b, c, d] = mastSlots().map((s) => s.pos);
    let r = place(w, st, a, 'stone');
    expect(r.feedback).toBe('gentle-hint');
    w.deleteRaw(a);
    st = r.state;
    for (const p of [a, b, c]) {
      r = place(w, st, p, 'wood');
      expect(r.feedback).toBe('progress');
      st = r.state;
    }
    r = place(w, st, d, 'wood');
    expect(r.feedback).toBe('complete');
  });

  it('vlajky: červená, písek, červená → písek, červená, písek', () => {
    const w = generatePirateWorld();
    let st = startMission('flags', w);
    const first = { x: PIRATE_PLANS.flags.x0, y: 1, z: PIRATE_PLANS.flags.z };
    expect(w.get(first)).toBe('red');
    const todo = flagsToFill();
    let r = place(w, st, todo[0].pos, 'red');
    expect(r.feedback).toBe('gentle-hint');
    w.deleteRaw(todo[0].pos);
    st = r.state;
    for (const s of todo) {
      r = place(w, st, s.pos, s.block as 'red' | 'sand');
      st = r.state;
    }
    expect(r.feedback).toBe('complete');
  });

  it('čtverec z 8 kostek (jakýkoli materiál) a molo ze 3 prken', () => {
    const w = generatePirateWorld();
    let st = startMission('square', w);
    let r = { state: st, feedback: 'none' as string };
    for (const s of squareSlots()) {
      r = place(w, st, s.pos, 'stone');
      st = r.state;
    }
    expect(r.feedback).toBe('complete');
    st = startMission('pier', w);
    for (const s of pierSlots()) {
      r = place(w, st, s.pos, 'wood');
      st = r.state;
    }
    expect(r.feedback).toBe('complete');
  });

  it('zlaté mince se schovají a sbírají', () => {
    const w = generatePirateWorld();
    let st = startMission('coins', w, seeded(3));
    expect(st.targets).toHaveLength(4);
    for (const t of st.targets) expect(w.get(t)).toBe('gold');
    let r = reduceMission(st, { kind: 'collected', pos: st.targets[0] }, w);
    for (const t of [...st.targets.slice(1)]) {
      r = reduceMission(r.state, { kind: 'collected', pos: t }, w);
    }
    expect(r.feedback).toBe('complete');
    st = r.state;
    expect(st.done).toBe(true);
  });

  it('poklad: X až se všemi třemi klíči, po vykopání už ne', () => {
    expect(treasureReady(['island', 'ice'])).toBe(false);
    expect(treasureReady(['island', 'ice', 'pirate'])).toBe(true);
    expect(treasureReady(['island', 'ice', 'pirate', TREASURE_FOUND])).toBe(false);
    expect(worldKeys(['island', TREASURE_FOUND, 'ice'])).toEqual(['island', 'ice']);
  });
});

describe('jazyk hry (uložení v5)', () => {
  it('uložení v4 se načte, jazyk je čeština; v5 si pamatuje angličtinu', async () => {
    const { deserialize, serialize } = await import('./storage');
    const { DEFAULT_SETTINGS } = await import('./settings');
    const v5 = JSON.parse(
      JSON.stringify(
        serialize({
          current: 'island',
          worlds: {},
          settings: { ...DEFAULT_SETTINGS, lang: 'en' },
          material: null,
          keys: ['island'],
        } as never),
      ),
    );
    expect(v5.version).toBe(6);
    expect(deserialize(JSON.stringify(v5)).settings.lang).toBe('en');
    const v4 = { ...v5, version: 4, settings: { ...v5.settings } };
    delete v4.settings.lang;
    const loaded = deserialize(JSON.stringify(v4));
    expect(loaded.settings.lang).toBe('cs');
    expect(loaded.keys).toEqual(['island']);
  });
});

describe('lukostřelba na ostrově', () => {
  it('lukostřelec je za řekou – dojde se k němu po postavení mostu', async () => {
    const { WORLDS } = await import('./worlds');
    const { findPath } = await import('./pathfinding');
    const def = WORLDS.island;
    const w = def.generate();
    const archer = def.npcs.find((n) => n.kind === 'archer')!.pos;
    const side = { x: archer.x + 1, y: 1, z: archer.z };
    expect(findPath(w, def.spawn.ondra, side).reached).toBe(false);
    // most přes řeku (mise „Most přes řeku“)
    for (const z of [7, 8]) w.setRaw({ x: 4, y: 1, z }, 'wood');
    expect(findPath(w, def.spawn.ondra, side).reached).toBe(true);
    expect(w.has(archer)).toBe(false);
    expect(w.has(def.props![0].pos)).toBe(false);
  });
});

describe('uložení v6: domeček pryč, duhové kostky', () => {
  it('ze starého ostrova zmizí jen domeček, dětská stavba zůstane', async () => {
    const { deserialize } = await import('./storage');
    const { generateDefaultWorld, HOUSE } = await import('./world');
    const w = generateDefaultWorld();
    // starý ostrov: domeček (zeď + střecha) a dětská kostka hned vedle
    for (let x = HOUSE.x0; x <= HOUSE.x1; x++) w.setRaw({ x, y: 3, z: HOUSE.z0 }, 'roof');
    w.setRaw({ x: HOUSE.x0, y: 1, z: HOUSE.z0 }, 'wall');
    w.setRaw({ x: 8, y: 1, z: 2 }, 'red');
    w.deleteRaw({ x: 10, y: 1, z: 1 });
    const blocks = [...w.entries()]
      .map(([k, t]) => {
        const [x, y, z] = k.split(',').map(Number);
        return [x, y, z, ['grass', 'wood', 'stone', 'red', 'sand', 'blue', 'water', 'log', 'leaves', 'wall', 'roof'].indexOf(t)];
      })
      .filter((b) => (b[3] as number) >= 0);
    const raw = JSON.stringify({
      version: 5,
      current: 'island',
      worlds: { island: { blocks, completed: [], characters: [] } },
      settings: {},
      keys: [],
    });
    const loaded = deserialize(raw);
    if (!loaded.world) throw new Error('svět se nenačetl');
    expect(loaded.world!.count('wall')).toBe(0);
    for (let x = HOUSE.x0; x <= HOUSE.x1; x++) expect(loaded.world!.has({ x, y: 3, z: HOUSE.z0 })).toBe(false);
    expect(loaded.world!.get({ x: 8, y: 1, z: 2 })).toBe('red');
    expect(loaded.world!.count('rainbow')).toBeGreaterThan(0);
  });
});

describe('Ledové království bez stromů, s pódiem', () => {
  it('nový svět nemá stromy; ze starého se stromy odstraní a přibude pódium', async () => {
    const { generateIceWorld, iceFixtures, ICE_TREES, ICE_STAGE } = await import('./worlds');
    const { addTree } = await import('./world');
    const w = generateIceWorld();
    expect(w.count('log')).toBe(0);
    const old = generateIceWorld();
    for (let x = ICE_STAGE.x0; x <= ICE_STAGE.x1; x++) for (let z = ICE_STAGE.z0; z <= ICE_STAGE.z1; z++) old.deleteRaw({ x, y: 1, z });
    for (const [x, z] of ICE_TREES) addTree(old, x, z, true);
    old.setRaw({ x: 2, y: 1, z: 12 }, 'snow'); // dětská stavba zůstane
    iceFixtures(old);
    expect(old.count('log')).toBe(0);
    expect(old.count('leaves')).toBe(0);
    expect(old.get({ x: 2, y: 1, z: 12 })).toBe('snow');
    expect(old.get({ x: ICE_STAGE.x0, y: 1, z: ICE_STAGE.z0 })).toBe('wood');
  });
});
