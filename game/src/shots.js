// Screenshot scenes (?shot=encounter|quest|return|end). Each stages a legal
// mid-run state through the game's own state — gear earned by that region,
// intents chosen by the real combat rules — and renders it unchanged.

import { MAP_H } from './config.js';
import { createRun, log } from './state.js';
import { changePass, tileAt, setTile, makeEnemy } from './world.js';
import { chooseIntent } from './combat.js';

function clearAround(region, x, y, r = 2) {
  for (let j = y - r; j <= y + r; j++) {
    for (let i = x - r; i <= x + r; i++) {
      const ch = tileAt(region, i, j);
      if (ch !== '#' && ch !== '>' && ch !== '<') setTile(region, i, j, '.');
    }
  }
}

function markTaken(run) {
  for (const region of run.world.regions)
    for (const item of region.items) if (run.gear.has(item.id)) item.taken = true;
}

function refresh(run) {
  const region = run.world.regions[run.region];
  for (const e of region.enemies) chooseIntent(region, e, run.player, run.hidden);
}

export function stageShot(name, seed) {
  const run = createRun(seed);
  if (name === 'quest') {
    // Region 3, Frozen Tarn, on a curse seed (12011): clue read, crampons
    // earned, ice gate ahead — a second quest variant, proven on screen.
    run.region = 2;
    run.world.clueRead = true;
    run.gear = new Set(['rope', 'lantern', 'crampons']);
    run.turn = 41; run.visitedCount = 3;
    run.player.x = 10; run.player.y = 12;
    const region = run.world.regions[2];
    region.visited = true;
    clearAround(region, 10, 12, 3);
    for (let x = 11; x <= 17; x++) setTile(region, x, 12, '=');
    setTile(region, 18, 12, 'I');
    region.enemies = [makeEnemy('wisp', 10, 6), makeEnemy('marmot', 15, 15)];
    run.log = [];
    log(run, 'Region 3/9 — Frozen Tarn. The ice wall (I) bars the path east.');
    log(run, 'Crampons walk ice without sliding; the pick would break it. Gear shapes the route.');
    markTaken(run); refresh(run);
    return run;
  }
  if (name === 'return') {
    // Quest settled: the changed pass on the way home.
    run.world.quest.done = true;
    changePass(run.world);
    run.region = 5;
    run.world.clueRead = true;
    run.gear = new Set(['rope', 'lantern', 'crampons', 'bell', 'pick', 'cloak']);
    run.turn = 168; run.visitedCount = 9; run.kills = 7;
    run.player.hp = 13; run.player.rations = 1;
    run.player.x = 14; run.player.y = 12;
    const region = run.world.regions[5];
    clearAround(region, 14, 12, 2);
    setTile(region, 17, 10, 'O'); setTile(region, 17, 11, 'O'); setTile(region, 18, 11, 'O');
    for (let x = 10; x <= 13; x++) setTile(region, x, 15, '~');
    region.enemies = [makeEnemy('warden', 19, 12), makeEnemy('wisp', 14, 6)];
    run.log = [];
    log(run, 'THE PASS HAS CHANGED: avalanche rock (O), meltwater (~), turned wind, wardens (W).');
    log(run, 'Quest settled. Walk back through regions 5→1 and reach the shrine (S) to WIN. Death still ends the run.');
    markTaken(run); refresh(run);
    return run;
  }
  if (name === 'end') {
    run.region = 4;
    run.world.clueRead = true;
    run.gear = new Set(['rope', 'lantern', 'crampons', 'bell']);
    run.turn = 97; run.visitedCount = 5; run.kills = 5;
    run.player.hp = 0; run.player.rations = 1;
    run.player.x = 16; run.player.y = 12;
    const region = run.world.regions[4];
    clearAround(region, 16, 12, 3);
    region.enemies = [makeEnemy('goat', 11, 12), makeEnemy('wolf', 17, 11)];
    run.over = { kind: 'death', why: 'The Crag Goat charges home' };
    run.log = [];
    log(run, 'The Crag Goat charges home — you take 3. HP 0/20.');
    log(run, 'The mountain keeps you. Press R to retry this seed.');
    markTaken(run); refresh(run);
    return run;
  }
  // Cover: an ordinary encounter in Scree Throat, priced by the panel.
  run.region = 4;
  run.world.clueRead = true;
  run.gear = new Set(['rope', 'lantern', 'crampons', 'bell']);
  run.turn = 73; run.visitedCount = 5; run.kills = 4;
  run.player.hp = 16; run.player.rations = 2; run.player.stamina = 5;
  run.player.x = 16; run.player.y = 12;
  const region = run.world.regions[4];
  region.visited = true;
  clearAround(region, 16, 12, 4);
  for (let x = 10; x <= 15; x++) setTile(region, x, 12, ':');
  setTile(region, 16, 10, 'T'); setTile(region, 17, 10, 'T'); setTile(region, 15, 10, 'T');
  setTile(region, 18, 13, '^');
  region.enemies = [
    makeEnemy('goat', 11, 12),
    makeEnemy('wolf', 18, 11),
    makeEnemy('crow', 20, 8),
  ];
  region.enemies[1].hp = 5;
  run.log = [];
  log(run, 'Region 5/9 — Scree Throat. A Crag Goat paws the scree, lining up its charge.');
  log(run, 'Red tiles are the charge lane. Sidestep, anchor, ring, or strike first — your turn.');
  markTaken(run); refresh(run);
  return run;
}

export { MAP_H };
