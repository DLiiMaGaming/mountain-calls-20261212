// Run state and the turn engine: move, bump, abilities, enemy turns,
// terrain, wind, quest, death and the walk home.

import { MAP_W, MAP_H, REGIONS, GEAR, ENEMIES } from './config.js';
import { generateWorld, changePass, tileAt, setTile, isSolid, makeEnemy } from './world.js';
import { chooseIntent, dist, strikeDamage } from './combat.js';

export function createRun(seed) {
  const world = generateWorld(seed);
  const run = {
    world, seed, region: 0,
    player: { x: 4, y: Math.floor(MAP_H / 2), hp: 20, maxHp: 20, stamina: 6, rations: 3 },
    gear: new Set(), turn: 0, kills: 0, hidden: false, anchored: false,
    over: null, log: [], visitedCount: 1,
  };
  log(run, `Seed ${seed}. ${questLine(run)}`);
  log(run, 'Read the cairn (?) in Goat Ledge — its clue is always true.');
  refreshIntents(run);
  return run;
}

export const regionOf = (run) => run.world.regions[run.region];
export const questLine = (run) =>
  ({ relic: 'Quest: recover the Sun Relic (*) in region 9, return to the shrine (S).',
     curse: 'Quest: ring the Herd Bell beside the Curse Ward (X) in region 9, return to the shrine (S).',
     beast: 'Quest: drive out the Pass Beast (B) in region 9, return to the shrine (S).' })[run.world.questKind];

export function log(run, text) {
  run.log.push(text);
  if (run.log.length > 30) run.log.shift();
}

function refreshIntents(run) {
  const region = regionOf(run);
  for (const e of region.enemies) chooseIntent(region, e, run.player, run.hidden);
}

function enemyAt(region, x, y) {
  return region.enemies.find((e) => e.alive && e.x === x && e.y === y);
}

function hurt(run, dmg, why) {
  const p = run.player;
  if (tileAt(regionOf(run), p.x, p.y) === 'T') dmg = Math.max(1, dmg - 1);
  p.hp -= dmg;
  log(run, `${why} — you take ${dmg}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
  if (p.hp <= 0 && !run.over) {
    run.over = { kind: 'death', why };
    log(run, 'The mountain keeps you.');
  }
}

function slide(run, dx, dy) {
  // Ice and scree carry you one extra tile unless crampons bite.
  if (run.gear.has('crampons')) return;
  const region = regionOf(run), p = run.player;
  const ch = tileAt(region, p.x, p.y);
  if (ch !== '=' && ch !== ':') return;
  const nx = p.x + dx, ny = p.y + dy;
  if (!isSolid(tileAt(region, nx, ny)) && !enemyAt(region, nx, ny)) {
    p.x = nx; p.y = ny;
    log(run, ch === '=' ? 'The ice slides you onward.' : 'Scree skids under your boots.');
  }
}

function enterRegion(run, index, fromDir) {
  run.region = index;
  const region = regionOf(run);
  if (!region.visited) { region.visited = true; run.visitedCount++; }
  const exit = fromDir === 'on' ? region.exits.back : region.exits.on;
  const fallback = { x: Math.floor(MAP_W / 2), y: Math.floor(MAP_H / 2) };
  const at = exit || fallback;
  run.player.x = Math.min(Math.max(at.x, 1), MAP_W - 2);
  run.player.y = Math.min(Math.max(at.y, 1), MAP_H - 2);
  // Step inward off the exit tile.
  if (at.x === 0) run.player.x = 1;
  if (at.x === MAP_W - 1) run.player.x = MAP_W - 2;
  if (at.y === 0) run.player.y = 1;
  if (at.y === MAP_H - 1) run.player.y = MAP_H - 2;
  run.hidden = false;
  log(run, `Region ${index + 1}/9 — ${REGIONS[index].name}. Wind ${region.wind}${region.changed ? ' (turned)' : ''}.`);
  if (index === 5 && !run.gear.has('lantern')) {
    log(run, 'Mist closes in: without the Storm Lantern you see only a few tiles.');
  }
}

function pickupCheck(run) {
  const region = regionOf(run), p = run.player;
  for (const item of region.items) {
    if (!item.taken && item.x === p.x && item.y === p.y) {
      item.taken = true;
      run.gear.add(item.id);
      log(run, `Gear: ${GEAR[item.id].name} — ${GEAR[item.id].does}.`);
    }
  }
  const ch = tileAt(region, p.x, p.y);
  if (ch === '?') {
    run.world.clueRead = true;
    log(run, run.world.clueText);
  }
  if (ch === '*' && run.world.questKind === 'relic' && !run.world.quest.done) {
    setTile(region, p.x, p.y, '.');
    completeQuest(run, 'You lift the Sun Relic. Behind you, the pass groans and changes.');
  }
  if (ch === 'S' && run.world.phase === 'return' && !run.over) {
    run.over = { kind: 'win' };
    log(run, 'Home. The mountain lets you go — this time.');
  }
}

function completeQuest(run, text) {
  run.world.quest.done = true;
  log(run, text);
  changePass(run.world);
  log(run, 'THE PASS HAS CHANGED: avalanche rock, meltwater, turned wind, wardens. Walk back to the shrine (S) in region 1.');
}

export function tryMove(run, dx, dy) {
  if (run.over) return;
  const region = regionOf(run), p = run.player;
  const nx = p.x + dx, ny = p.y + dy;
  const foe = enemyAt(region, nx, ny);
  if (foe) { strike(run, foe); endTurn(run); return; }
  const ch = tileAt(region, nx, ny);
  if (ch === 'I') {
    if (run.gear.has('crampons')) { p.x = nx; p.y = ny; log(run, 'Crampons bite the ice wall; you climb through.'); }
    else if (run.gear.has('pick')) { setTile(region, nx, ny, '='); log(run, 'The pick shatters the ice wall.'); }
    else { log(run, 'An ice wall bars the way. Crampons walk it; a pick breaks it. Both lie behind you.'); return; }
    afterMove(run, dx, dy); return;
  }
  if (ch === 'O') {
    if (run.gear.has('pick')) { setTile(region, nx, ny, ':'); log(run, 'The pick splits the boulder into scree.'); endTurn(run); }
    else log(run, 'A boulder blocks the path. The Ice Pick (region 5) breaks these — or walk around.');
    return;
  }
  if (isSolid(ch)) { log(run, ch === 'T' ? 'Pine cover: step beside it, hide in it with the cloak (5).' : 'Mountain. No way through.'); return; }
  if (ch === '>' && region.exits.on) { enterRegion(run, region.exits.on.to, 'on'); endTurn(run); return; }
  if (ch === '<' && region.exits.back) { enterRegion(run, region.exits.back.to, 'back'); endTurn(run); return; }
  p.x = nx; p.y = ny;
  run.hidden = false;
  afterMove(run, dx, dy);
}

function afterMove(run, dx, dy) {
  slide(run, dx, dy);
  pickupCheck(run);
  endTurn(run);
}

function strike(run, foe) {
  const dmg = strikeDamage(run);
  foe.hp -= dmg;
  run.hidden = false;
  log(run, `You strike the ${ENEMIES[foe.kind].name} for ${dmg} (${Math.max(0, foe.hp)}/${foe.maxHp} left).`);
  if (foe.hp <= 0) killFoe(run, foe);
}

function killFoe(run, foe) {
  foe.alive = false;
  run.kills++;
  log(run, `The ${ENEMIES[foe.kind].name} is down.`);
  if (foe.carrying) { run.player.rations++; log(run, 'You recover your ration.'); }
  if (foe.kind === 'beast' && !run.world.quest.done) {
    completeQuest(run, 'The Pass Beast breaks and flees over the teeth of the summit.');
  }
}

export function useAbility(run, id) {
  if (run.over) return;
  const region = regionOf(run), p = run.player;
  const foes = region.enemies.filter((e) => e.alive);
  const spend = (n) => {
    if (p.stamina < n) { log(run, 'No stamina. Wait (Space) or eat (F).'); return false; }
    p.stamina -= n; return true;
  };
  if (id === 'wait') {
    p.stamina = Math.min(6, p.stamina + 2);
    log(run, 'You brace and breathe. +2 stamina, blows land softer this turn.');
    run.bracing = true; endTurn(run); return;
  }
  if (id === 'eat') {
    if (p.rations <= 0) { log(run, 'No rations left. Crows know where they went.'); return; }
    p.rations--; p.hp = Math.min(p.maxHp, p.hp + 6); p.stamina = 6;
    log(run, `You eat a ration. HP ${p.hp}/${p.maxHp}, stamina full.`);
    endTurn(run); return;
  }
  if (!run.gear.has(id)) { log(run, `You do not carry the ${GEAR[id].name} yet.`); return; }
  if (id === 'rope') {
    const adjacent = foes.find((e) => dist(e, p) === 1);
    if (adjacent) {
      if (!spend(2)) return;
      const dx = Math.sign(p.x - adjacent.x), dy = Math.sign(p.y - adjacent.y);
      const nx = adjacent.x + dx * 2, ny = adjacent.y + dy * 2;
      if (!isSolid(tileAt(region, nx, ny))) {
        adjacent.x = nx; adjacent.y = ny;
        const ground = tileAt(region, nx, ny);
        if (ground === ':' || ground === '=') { adjacent.stunned = 2; log(run, `Rope-pull: the ${ENEMIES[adjacent.kind].name} skids onto ${ground === ':' ? 'scree' : 'ice'} and stuns itself.`); }
        else log(run, `Rope-pull drags the ${ENEMIES[adjacent.kind].name} off its ground.`);
      } else log(run, 'No room to pull it anywhere worse.');
    } else {
      if (!spend(1)) return;
      run.anchored = true;
      log(run, 'You anchor the rope: wind and charges cannot move you this turn.');
    }
  }
  if (id === 'lantern') {
    if (!spend(2)) return;
    let blinded = 0;
    for (const e of foes) if (dist(e, p) <= 5 && (e.kind === 'wisp' || e.kind === 'wolf' || e.kind === 'warden')) { e.blind = 2; blinded++; }
    log(run, blinded ? `Lantern flash: ${blinded} foe(s) blinded, intents broken.` : 'Lantern flash lights the mist; nothing close enough to blind.');
  }
  if (id === 'bell') {
    if (!spend(1)) return;
    let scattered = 0;
    for (const e of foes) {
      if (e.kind === 'crow') { e.stunned = Math.max(e.stunned, 3); scattered++; }
      if (e.kind === 'goat' || e.kind === 'beast') { e.lured = 2; e.intent = 'stalk'; }
    }
    log(run, `The Herd Bell rings out.${scattered ? ` ${scattered} crow(s) scatter.` : ''} Beasts turn toward the sound.`);
    const q = run.world.quest;
    if (run.world.questKind === 'curse' && !q.done && run.region === 8 && dist(p, q) <= 2) {
      setTile(region, q.x, q.y, '.');
      completeQuest(run, 'The bell cracks the Curse Ward. Cold air rushes out of the mountain.');
    }
    if (run.world.questKind === 'beast' && !q.done && run.region === 8) {
      q.bellRings++;
      log(run, `Bell-rings against the Beast: ${q.bellRings}/3.`);
      if (q.bellRings >= 3) {
        const beast = foes.find((e) => e.kind === 'beast');
        if (beast) beast.alive = false;
        completeQuest(run, 'The third ring turns the Pass Beast; it flees the summit.');
      }
    }
  }
  if (id === 'pick') {
    const adjacent = foes.find((e) => dist(e, p) === 1);
    if (!spend(2)) return;
    if (adjacent) {
      adjacent.hp -= 6; run.hidden = false;
      log(run, `Pick swing: 6 into the ${ENEMIES[adjacent.kind].name}.`);
      if (adjacent.hp <= 0) killFoe(run, adjacent);
    } else log(run, 'The pick bites rock and ice; bump a boulder or ice wall to break it.');
  }
  if (id === 'cloak') {
    const nearPine = [[1,0],[-1,0],[0,1],[0,-1],[0,0]].some(([dx, dy]) =>
      tileAt(region, p.x + dx, p.y + dy) === 'T');
    if (!nearPine) { log(run, 'The Pine Cloak needs pines: stand beside a T.'); return; }
    if (!spend(1)) return;
    run.hidden = true;
    log(run, 'You vanish into the pines. Foes search; your next strike is doubled.');
  }
  endTurn(run);
}

function enemyStep(run, e, tx, ty) {
  const region = regionOf(run);
  const options = [[Math.sign(tx - e.x), 0], [0, Math.sign(ty - e.y)],
                   [Math.sign(ty - e.y), 0], [0, Math.sign(tx - e.x)]];
  for (const [dx, dy] of options) {
    if (!dx && !dy) continue;
    const nx = e.x + dx, ny = e.y + dy;
    if (isSolid(tileAt(region, nx, ny)) || enemyAt(region, nx, ny)) continue;
    if (nx === run.player.x && ny === run.player.y) continue;
    e.x = nx; e.y = ny;
    const ground = tileAt(region, nx, ny);
    if ((ground === ':' || ground === '=') && e.kind !== 'wisp') {
      const sx = nx + dx, sy = ny + dy;
      if (!isSolid(tileAt(region, sx, sy)) && !enemyAt(region, sx, sy)) { e.x = sx; e.y = sy; }
    }
    return true;
  }
  return false;
}

function enemyTurn(run) {
  const region = regionOf(run), p = run.player;
  for (const e of region.enemies) {
    if (!e.alive || run.over) continue;
    const def = ENEMIES[e.kind];
    if (e.stunned > 0) { e.stunned--; continue; }
    if (e.blind > 0) { e.blind--; enemyStep(run, e, e.x + (e.x - p.x), e.y + (e.y - p.y)); continue; }
    const d = dist(e, p);
    switch (e.intent) {
      case 'charge': {
        let moved = 0, hit = false;
        while (moved < 7) {
          const nx = e.x + e.dx, ny = e.y + e.dy;
          if (nx === p.x && ny === p.y) { hit = true; break; }
          if (isSolid(tileAt(region, nx, ny)) || enemyAt(region, nx, ny)) break;
          e.x = nx; e.y = ny; moved++;
        }
        if (hit) {
          hurt(run, run.bracing ? Math.max(1, def.dmg - 1) : def.dmg, `The ${def.name} charges home`);
          if (!run.anchored && !run.over) {
            const nx = p.x + e.dx, ny = p.y + e.dy;
            if (!isSolid(tileAt(region, nx, ny)) && !enemyAt(region, nx, ny)) { p.x = nx; p.y = ny; }
          } else if (run.anchored) { e.stunned = 2; log(run, 'Your anchor holds; the charger stuns itself on the rope.'); }
        } else {
          const ground = tileAt(region, e.x, e.y);
          if (ground === ':' || ground === '=') { e.stunned = 2; log(run, `The ${def.name} overshoots onto ${ground === ':' ? 'scree' : 'ice'} and stuns itself.`); }
          else log(run, `The ${def.name} charges past where you stood.`);
        }
        break;
      }
      case 'bolt':
        if (e.x === p.x || e.y === p.y) hurt(run, run.bracing ? Math.max(1, def.dmg - 1) : def.dmg, 'A mist bolt finds you');
        else log(run, 'The mist bolt cracks past you — the line was broken.');
        break;
      case 'bite': {
        if (d <= 1) {
          const ally = region.enemies.some((o) => o.alive && o !== e && dist(o, p) <= 1);
          const bonus = (e.kind === 'wolf' || e.kind === 'warden') && ally ? 2 : 0;
          hurt(run, def.dmg + bonus - (run.bracing ? 1 : 0), `The ${def.name} bites${bonus ? ' with its ally flanking' : ''}`);
        } else enemyStep(run, e, p.x, p.y);
        break;
      }
      case 'steal':
        if (d <= 1 && p.rations > 0) {
          p.rations--; e.carrying = true;
          log(run, `The crow snatches a ration! Rations left: ${p.rations}. Swat it to get it back.`);
        } else enemyStep(run, e, p.x, p.y);
        break;
      case 'flee': enemyStep(run, e, e.x + (e.x - p.x) * 2, e.y + (e.y - p.y) * 2); break;
      case 'shove':
        if (d <= 1) {
          hurt(run, def.dmg, 'The marmot shoves you');
          const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
          const nx = p.x + dx, ny = p.y + dy;
          if (!run.anchored && !isSolid(tileAt(region, nx, ny))) { p.x = nx; p.y = ny; slide(run, dx, dy); }
        } else enemyStep(run, e, p.x, p.y);
        break;
      case 'guard': break;
      case 'search': enemyStep(run, e, e.x + ((run.turn + e.x) % 3) - 1, e.y + ((run.turn + e.y) % 3) - 1); break;
      default: // stalk, drift
        if (e.lured > 0) { e.lured--; enemyStep(run, e, p.x, p.y); }
        else if (d > 1) enemyStep(run, e, p.x, p.y);
        else if (e.kind === 'wisp') enemyStep(run, e, e.x + (e.x - p.x), e.y + (e.y - p.y));
    }
  }
}

function windGust(run) {
  if (run.turn % 4 !== 0 || run.turn === 0) return;
  const region = regionOf(run), p = run.player;
  const dir = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] }[region.wind];
  log(run, `Wind gust ${region.wind}${region.changed ? ' (the turned wind)' : ''}.`);
  const ground = tileAt(region, p.x, p.y);
  if (!run.anchored && ground !== 'T') {
    const nx = p.x + dir[0], ny = p.y + dir[1];
    if (!isSolid(tileAt(region, nx, ny)) && !enemyAt(region, nx, ny)) { p.x = nx; p.y = ny; }
  }
  for (const e of region.enemies) {
    if (!e.alive || e.kind === 'marmot') continue;
    const nx = e.x + dir[0], ny = e.y + dir[1];
    if (!isSolid(tileAt(region, nx, ny)) && !enemyAt(region, nx, ny) &&
        !(nx === p.x && ny === p.y)) { e.x = nx; e.y = ny; }
  }
}

function endTurn(run) {
  if (run.over) { refreshIntents(run); return; }
  run.turn++;
  enemyTurn(run);
  windGust(run);
  run.anchored = false;
  run.bracing = false;
  if (run.turn % 25 === 0 && run.player.rations > 0) {
    run.player.rations--;
    log(run, `The climb eats a ration. Rations left: ${run.player.rations}.`);
  }
  pickupCheck(run);
  refreshIntents(run);
}

export { makeEnemy };
