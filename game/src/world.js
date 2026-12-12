// World generation: nine connected regions from one seed, the seed's single
// quest, a true clue, gear placed before the danger it answers, and the
// changed pass the player walks back through.

import { MAP_W, MAP_H, REGIONS, GEAR, ENEMIES } from './config.js';
import { makeRng } from './random.js';

export const tileAt = (region, x, y) =>
  x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? '#' : region.tiles[y][x];

export function setTile(region, x, y, ch) {
  if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) region.tiles[y][x] = ch;
}

const SOLID = new Set(['#', '^', 'T', 'O', 'I']);
export const isSolid = (ch) => SOLID.has(ch);

// Direction from region a to region b on the 3x3 grid.
function directionBetween(a, b) {
  const A = REGIONS[a], B = REGIONS[b];
  if (B.gx > A.gx) return 'E';
  if (B.gx < A.gx) return 'W';
  if (B.gy > A.gy) return 'S';
  return 'N';
}

function exitTile(dir, rng) {
  const midX = Math.floor(MAP_W / 2) + rng.int(-4, 4);
  const midY = Math.floor(MAP_H / 2) + rng.int(-3, 3);
  if (dir === 'E') return { x: MAP_W - 1, y: midY, dir };
  if (dir === 'W') return { x: 0, y: midY, dir };
  if (dir === 'S') return { x: midX, y: MAP_H - 1, dir };
  return { x: midX, y: 0, dir };
}

// Carve an L-shaped walking path so the pass is always traversable.
function carve(region, from, to) {
  let { x, y } = from;
  const step = () => {
    if (isSolid(tileAt(region, x, y))) setTile(region, x, y, '.');
  };
  while (x !== to.x) { step(); x += Math.sign(to.x - x); }
  while (y !== to.y) { step(); y += Math.sign(to.y - y); }
  step();
}

const THEME_SCATTER = {
  pine:   [['T', 110], ['^', 18], [':', 14], [',', 60]],
  ledge:  [['^', 55], [':', 60], ['T', 20], [',', 40]],
  ice:    [['=', 150], ['^', 26], ['T', 14], [',', 20]],
  hollow: [['T', 75], ['^', 30], [':', 20], [',', 55]],
  scree:  [[':', 150], ['^', 50], ['T', 16], [',', 25]],
  mist:   [['T', 65], ['~', 36], ['^', 30], [',', 45]],
  roost:  [['^', 65], ['T', 40], [':', 42], [',', 35]],
  shrine: [['T', 50], ['^', 38], ['~', 26], [',', 55]],
  summit: [['^', 75], ['=', 55], [':', 45], [',', 15]],
};

const REGION_ENEMIES = [
  ['crow', 'goat'],
  ['goat', 'goat', 'crow'],
  ['wisp', 'goat', 'marmot'],
  ['wolf', 'crow', 'wisp'],
  ['goat', 'marmot', 'wolf'],
  ['wisp', 'wisp', 'wolf'],
  ['crow', 'crow', 'wolf', 'goat'],
  ['marmot', 'wolf', 'wisp'],
  ['wolf', 'wisp'],
];

function freeSpot(region, rng, avoid) {
  for (let tries = 0; tries < 200; tries++) {
    const x = rng.int(2, MAP_W - 3), y = rng.int(2, MAP_H - 3);
    const ch = tileAt(region, x, y);
    if (isSolid(ch) || ch === '>' || ch === '<') continue;
    if (avoid.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 4)) continue;
    return { x, y };
  }
  return { x: Math.floor(MAP_W / 2), y: Math.floor(MAP_H / 2) };
}

export function makeEnemy(kind, x, y) {
  const def = ENEMIES[kind];
  return { kind, x, y, hp: def.hp, maxHp: def.hp, intent: 'stalk', dx: 0, dy: 0,
           stunned: 0, blind: 0, lured: 0, carrying: false, alive: true };
}

export function generateWorld(seed) {
  const rng = makeRng('mountain:' + seed);
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const regions = [];

  for (let i = 0; i < 9; i++) {
    const tiles = [];
    for (let y = 0; y < MAP_H; y++) {
      const row = [];
      for (let x = 0; x < MAP_W; x++) {
        row.push(x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? '#' : '.');
      }
      tiles.push(row);
    }
    const region = { index: i, tiles, enemies: [], items: [], exits: {},
                     wind: rng.pick(['E', 'W', 'N', 'S']), changed: false,
                     visited: i === 0 };
    for (const [ch, count] of THEME_SCATTER[REGIONS[i].theme]) {
      for (let n = 0; n < count; n++) {
        setTile(region, rng.int(1, MAP_W - 2), rng.int(1, MAP_H - 2), ch);
      }
    }
    regions.push(region);
  }

  // Exits between neighbours in walking order, paths carved between them.
  for (let i = 0; i < 9; i++) {
    const region = regions[i];
    if (i > 0) {
      const back = exitTile(directionBetween(i, i - 1), rng);
      region.exits.back = { ...back, to: i - 1 };
      setTile(region, back.x, back.y, '<');
    }
    if (i < 8) {
      const on = exitTile(directionBetween(i, i + 1), rng);
      region.exits.on = { ...on, to: i + 1 };
      setTile(region, on.x, on.y, '>');
    }
    const a = region.exits.back || { x: 2, y: Math.floor(MAP_H / 2) };
    const b = region.exits.on || { x: MAP_W - 3, y: Math.floor(MAP_H / 2) };
    carve(region, { x: Math.min(Math.max(a.x, 1), MAP_W - 2), y: Math.min(Math.max(a.y, 1), MAP_H - 2) },
                  { x: Math.min(Math.max(b.x, 1), MAP_W - 2), y: Math.min(Math.max(b.y, 1), MAP_H - 2) });
    if (region.exits.back) setTile(region, region.exits.back.x, region.exits.back.y, '<');
    if (region.exits.on) setTile(region, region.exits.on.x, region.exits.on.y, '>');
  }

  // Shrine at the trailhead: the way home.
  const shrine = { x: 3, y: Math.floor(MAP_H / 2) };
  carve(regions[0], shrine, { x: 6, y: shrine.y });
  setTile(regions[0], shrine.x, shrine.y, 'S');

  // The true clue: a cairn in region 2 that names the quest and its answer.
  const clueSpot = freeSpot(regions[1], rng, []);
  setTile(regions[1], clueSpot.x, clueSpot.y, '?');
  carve(regions[1], clueSpot, { x: Math.floor(MAP_W / 2), y: Math.floor(MAP_H / 2) });

  // Gear, each piece before the danger it gates.
  for (const [id, def] of Object.entries(GEAR)) {
    const region = regions[def.region];
    const spot = freeSpot(region, rng, region.items);
    region.items.push({ id, x: spot.x, y: spot.y, taken: false });
    carve(region, spot, { x: Math.floor(MAP_W / 2), y: Math.floor(MAP_H / 2) });
  }

  // Danger gates on the walking path, each answered by earlier gear:
  // an ice wall in Frozen Tarn (crampons walk it, pick breaks it),
  // mist in Mist Stair (lantern), boulders in Raven Roost (pick).
  const iceGate = gateSpot(regions[2], rng);
  setTile(regions[2], iceGate.x, iceGate.y, 'I');
  const boulder = gateSpot(regions[6], rng);
  setTile(regions[6], boulder.x, boulder.y, 'O');
  setTile(regions[6], boulder.x, boulder.y + 1, 'O');

  // Quest object in Summit Teeth.
  const summit = regions[8];
  const questSpot = freeSpot(summit, rng, []);
  carve(summit, questSpot, { x: Math.floor(MAP_W / 2), y: Math.floor(MAP_H / 2) });
  let quest = { kind: questKind, x: questSpot.x, y: questSpot.y, done: false, bellRings: 0 };
  if (questKind === 'relic') setTile(summit, questSpot.x, questSpot.y, '*');
  if (questKind === 'curse') setTile(summit, questSpot.x, questSpot.y, 'X');
  if (questKind === 'beast') {
    summit.enemies.push(makeEnemy('beast', questSpot.x, questSpot.y));
  }

  // Ordinary enemies, seeded per region.
  for (let i = 0; i < 9; i++) {
    const region = regions[i];
    const kinds = REGION_ENEMIES[i];
    for (const kind of kinds) {
      const spot = freeSpot(region, rng, region.enemies);
      region.enemies.push(makeEnemy(kind, spot.x, spot.y));
    }
  }

  const clueText = {
    relic: 'Cairn carving, true as stone: "The Sun Relic (*) waits in Summit Teeth (region 9). Ice bars Frozen Tarn — crampons walk it. When you take the relic, the pass changes behind you."',
    curse: 'Cairn carving, true as stone: "The Curse Ward (X) stands in Summit Teeth (region 9). Only the Herd Bell, rung beside it, cracks the curse. Then the pass changes behind you."',
    beast: 'Cairn carving, true as stone: "The Pass Beast (B) lairs in Summit Teeth (region 9). Wound it, or ring the Herd Bell three times to turn it. Then the pass changes behind you."',
  }[questKind];

  return { seed, questKind, quest, regions, shrine, clueText,
           clueRead: false, phase: 'out' };
}

function gateSpot(region, rng) {
  // A tile on the carved path near the middle: the gate is met, not hidden,
  // and walking around it costs turns under enemy intents.
  for (let tries = 0; tries < 200; tries++) {
    const x = rng.int(12, MAP_W - 13), y = rng.int(6, MAP_H - 7);
    if (tileAt(region, x, y) === '.') return { x, y };
  }
  return { x: Math.floor(MAP_W / 2), y: Math.floor(MAP_H / 2) };
}

// The return: quest done, the mountain rearranges itself. Avalanche rock
// falls across old paths, ice melts to floodwater, the wind turns around,
// and wardens come out. A crack (a new walking line) always remains.
export function changePass(world) {
  const rng = makeRng('return:' + world.seed);
  world.phase = 'return';
  for (const region of world.regions) {
    region.changed = true;
    region.wind = { E: 'W', W: 'E', N: 'S', S: 'N' }[region.wind];
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        const ch = tileAt(region, x, y);
        if (ch === '=' && rng.chance(0.7)) setTile(region, x, y, '~');
        if (ch === '.' && rng.chance(0.045)) setTile(region, x, y, 'O');
        if (ch === 'T' && rng.chance(0.12)) setTile(region, x, y, ':');
      }
    }
    // Keep the way home walkable: re-carve between the exits.
    const a = region.exits.back, b = region.exits.on;
    const from = a ? { x: Math.min(Math.max(a.x, 1), MAP_W - 2), y: Math.min(Math.max(a.y, 1), MAP_H - 2) }
                   : { x: 3, y: Math.floor(MAP_H / 2) };
    const to = b ? { x: Math.min(Math.max(b.x, 1), MAP_W - 2), y: Math.min(Math.max(b.y, 1), MAP_H - 2) }
                 : { x: Math.floor(MAP_W / 2), y: Math.floor(MAP_H / 2) };
    carve(region, from, to);
    if (a) setTile(region, a.x, a.y, '<');
    if (b) setTile(region, b.x, b.y, '>');
    // Wardens on the way back, except at the shrine itself.
    if (region.index > 0 && region.index < 8) {
      const spot = freeSpot(region, rng, region.enemies);
      region.enemies.push(makeEnemy('warden', spot.x, spot.y));
    }
  }
  setTile(world.regions[0], world.shrine.x, world.shrine.y, 'S');
}
