// Combat: telegraphed intents and terrain. Every ordinary enemy shows what
// it will do next turn, and the ground (pine cover, scree, ice, wind) prices
// each counter differently — that choice is the game.

import { ENEMIES } from './config.js';
import { tileAt, isSolid } from './world.js';

export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function lineClear(region, a, b) {
  // Pine and rock block a wisp's bolt and a goat's charge lane.
  let x = a.x, y = a.y;
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let i = 1; i < steps; i++) {
    x = a.x + Math.round(((b.x - a.x) * i) / steps);
    y = a.y + Math.round(((b.y - a.y) * i) / steps);
    const ch = tileAt(region, x, y);
    if (ch === 'T' || ch === '^' || ch === '#' || ch === 'O') return false;
  }
  return true;
}

// Tiles a telegraphed charge/bolt will cross, for the danger overlay.
export function dangerTiles(region, enemy, player) {
  const tiles = [];
  if (enemy.intent !== 'charge' && enemy.intent !== 'bolt') return tiles;
  let { x, y } = enemy;
  for (let i = 0; i < 9; i++) {
    x += enemy.dx; y += enemy.dy;
    const ch = tileAt(region, x, y);
    if (isSolid(ch)) break;
    tiles.push({ x, y });
    if (x === player.x && y === player.y && enemy.intent === 'bolt') break;
  }
  return tiles;
}

// Decide next turn's intent from where the player stands now. Intents are
// honest: what is shown is what happens, unless the player changes it.
export function chooseIntent(region, enemy, player, hidden) {
  if (!enemy.alive) return;
  if (enemy.stunned > 0) { enemy.intent = 'stunned'; return; }
  if (enemy.blind > 0) { enemy.intent = 'blind'; return; }
  if (hidden) { enemy.intent = 'search'; return; }
  const dx = Math.sign(player.x - enemy.x), dy = Math.sign(player.y - enemy.y);
  const sameLane = enemy.x === player.x || enemy.y === player.y;
  const d = dist(enemy, player);
  switch (enemy.kind) {
    case 'goat':
    case 'beast':
      if (sameLane && d >= 2 && d <= 7 && lineClear(region, enemy, player)) {
        enemy.intent = 'charge'; enemy.dx = dx; enemy.dy = dy;
      } else enemy.intent = d <= 1 ? 'bite' : 'stalk';
      break;
    case 'wisp':
      if (sameLane && d >= 2 && d <= 8 && lineClear(region, enemy, player)) {
        enemy.intent = 'bolt'; enemy.dx = dx; enemy.dy = dy;
      } else enemy.intent = 'drift';
      break;
    case 'crow':
      enemy.intent = enemy.carrying ? 'flee' : (d <= 3 ? 'steal' : 'stalk');
      break;
    case 'marmot':
      enemy.intent = d <= 2 ? 'shove' : 'guard';
      break;
    default: // wolf, warden
      enemy.intent = d <= 1 ? 'bite' : 'stalk';
  }
}

export const INTENT_LABEL = {
  charge: 'CHARGE', bolt: 'BOLT', bite: 'BITE', steal: 'STEAL', flee: 'FLEE',
  shove: 'SHOVE', guard: 'GUARD', stalk: 'STALK', drift: 'DRIFT',
  stunned: 'STUNNED', blind: 'BLINDED', search: 'SEARCHING',
};

// Price the counters to the most dangerous telegraphed intent. The panel
// shows these; the player still has to spend the turn and the ground.
export function tacticalRead(run) {
  const region = run.world.regions[run.region];
  const foes = region.enemies.filter((e) => e.alive);
  const threat = foes.find((e) => e.intent === 'charge')
    || foes.find((e) => e.intent === 'bolt')
    || foes.find((e) => e.intent === 'bite' || e.intent === 'steal' || e.intent === 'shove')
    || foes[0];
  if (!threat) return null;
  const def = ENEMIES[threat.kind];
  const p = run.player;
  const options = [];
  const lane = dangerTiles(region, threat, p);
  const inLane = lane.some((t) => t.x === p.x && t.y === p.y);
  const nearPine = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) =>
    tileAt(region, p.x + dx, p.y + dy) === 'T');

  if (threat.intent === 'charge') {
    options.push({ key: 'move', text: inLane
      ? `Sidestep off the lane — the ${def.name} overshoots${lane.length > 3 ? ' into the scree and stuns itself' : ''}`
      : 'Hold your ground off the lane; it charges past you' });
    if (run.gear.has('rope')) options.push({ key: '1', text: 'Anchor the rope — no knockback, charger stunned, costs stamina' });
    if (run.gear.has('bell')) options.push({ key: '3', text: 'Ring the bell — lure it sideways toward the sound' });
    options.push({ key: 'bump', text: `Strike first for ${strikeDamage(run)} — but eat the ${def.dmg}-damage charge if it lives` });
  } else if (threat.intent === 'bolt') {
    options.push({ key: 'move', text: nearPine
      ? 'Step behind the pine — cover blocks the bolt outright'
      : 'Break the line: any pine or rock between you stops the bolt' });
    if (run.gear.has('lantern')) options.push({ key: '2', text: 'Lantern flash — blind it before it fires' });
    options.push({ key: 'Space', text: `Brace — take ${Math.max(1, def.dmg - 1)} instead of ${def.dmg}, keep your tile` });
  } else if (threat.intent === 'steal') {
    options.push({ key: 'bump', text: 'Swat it now (3 hp) before it takes a ration' });
    if (run.gear.has('bell')) options.push({ key: '3', text: 'Ring the bell — crows scatter for 3 turns' });
    options.push({ key: 'move', text: 'Back away — it only steals from beside you' });
  } else if (threat.intent === 'bite' || threat.intent === 'shove') {
    const allyNear = foes.some((e) => e !== threat && dist(e, p) <= 1);
    options.push({ key: 'bump', text: `Strike for ${strikeDamage(run)}${allyNear && threat.kind === 'wolf' ? ' — but its ally makes the bite +2' : ''}` });
    options.push({ key: 'move', text: nearPine ? 'Retreat into pine cover — bites lose 1 damage there' : 'Retreat toward pine cover or scree it must cross' });
    if (run.gear.has('cloak')) options.push({ key: '5', text: 'Cloak-hide in the pines — it loses you, next strike x2' });
  } else {
    options.push({ key: 'move', text: `${def.habit}. Close in, or let it come to ground you choose.` });
    const adjacent = foes.some((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
    if (run.gear.has('rope') && adjacent) options.push({ key: '1', text: 'Rope-pull the adjacent foe onto scree or ice' });
    else if (nearPine) options.push({ key: 'move', text: 'Take the pine cover beside you before it closes in' });
    else options.push({ key: 'Space', text: 'Brace and bank stamina for the fight you choose' });
  }
  return { threat, def, options: options.slice(0, 4), inLane };
}

export function strikeDamage(run) {
  let dmg = 3;
  if (run.gear.has('pick')) dmg += 2;
  if (run.gear.has('crampons')) dmg += 1;
  if (run.hidden) dmg *= 2;
  return dmg;
}
