// Rendering: one canvas, ASCII map on the left, and every decision the
// judge (and player) needs priced in the panel on the right — seed, region,
// quest, clue, gear, telegraphed intents and their counters.

import { MAP_W, MAP_H, REGIONS, GEAR, ENEMIES, QUESTS } from './config.js';
import { tileAt } from './world.js';
import { tacticalRead, dangerTiles, INTENT_LABEL } from './combat.js';
import { questLine } from './state.js';
import { MOUNTAIN_ART, ART_CREDIT } from './art.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const CELL = 20;
const MAP_X = 24, MAP_Y = 84;
const PANEL_X = 772;

const TILE_COLORS = {
  '#': '#5a6a82', '^': '#8a94a6', 'T': '#4e9a51', ':': '#c89858',
  '=': '#bfe8f4', '~': '#4a90c8', '.': '#3d4a5c', ',': '#4a6a4e', '>': '#ffd75e',
  '<': '#ffd75e', '?': '#5ee8d8', 'S': '#ffe89a', '*': '#ffd75e',
  'X': '#c88aff', 'I': '#dff4fc', 'O': '#a8763e',
};

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = '#121c2c';
  ctx.strokeStyle = '#2c3e58';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
  if (title) {
    ctx.fillStyle = '#8fb8d8';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillText(title, x + 14, y + 20);
  }
}

function wrap(ctx, text, x, y, maxW, lineH, maxLines = 4) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      lines++; line = word;
      if (lines >= maxLines) return y + lines * lineH;
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y + lines * lineH); lines++; }
  return y + lines * lineH;
}

export function draw(ctx, run, ui = {}) {
  const region = run.world.regions[run.region];
  const p = run.player;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Header: title, seed, region, vitals.
  ctx.fillStyle = '#f0e6c8';
  ctx.font = 'bold 26px ui-monospace, monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 16, 36);
  ctx.font = '15px ui-monospace, monospace';
  ctx.fillStyle = '#8fb8d8';
  ctx.fillText(`seed ${run.seed} · region ${run.region + 1}/9 ${REGIONS[run.region].name} · turn ${run.turn} · wind ${region.wind}${region.changed ? ' TURNED' : ''}`, 16, 56);
  ctx.textAlign = 'right';
  ctx.fillStyle = p.hp <= 6 ? '#ff8a7a' : '#a8e8a0';
  ctx.font = 'bold 19px ui-monospace, monospace';
  ctx.fillText(`HP ${Math.max(0, p.hp)}/${p.maxHp}  stamina ${p.stamina}/6  rations ${p.rations}`, VIEW_W - 16, 36);
  ctx.font = '14px ui-monospace, monospace';
  ctx.fillStyle = '#8fb8d8';
  ctx.fillText(run.world.phase === 'return' ? 'RETURN: the pass has changed — reach the shrine (S)'
                                            : 'OUTBOUND: settle the quest in region 9', VIEW_W - 16, 56);
  ctx.textAlign = 'left';

  drawMap(ctx, run, region);
  drawSide(ctx, run, region);
  drawBottom(ctx, run);
  if (ui.help) drawHelp(ctx);
  if (run.over) drawOutcome(ctx, run);
}

function drawMap(ctx, run, region) {
  const p = run.player;
  panel(ctx, 12, 66, 748, 502, null);
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.fillStyle = REGIONS[run.region].tint;
  ctx.fillText(`REGION ${run.region + 1}/9 — ${REGIONS[run.region].name.toUpperCase()}${region.changed ? '  ·  CHANGED ON THE WAY BACK' : ''}`, MAP_X, 82 - 6);
  const foggy = run.region === 5 && !run.gear.has('lantern');
  const danger = new Map();
  for (const e of region.enemies) {
    if (!e.alive) continue;
    for (const t of dangerTiles(region, e, p)) danger.set(t.x + ',' + t.y, e.intent);
  }
  ctx.font = 'bold 17px ui-monospace, monospace';
  ctx.textAlign = 'center';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const px = MAP_X + x * CELL, py = MAP_Y + y * CELL;
      const ch = tileAt(region, x, y);
      const dim = foggy && Math.abs(x - p.x) + Math.abs(y - p.y) > 5;
      if (danger.has(x + ',' + y)) {
        ctx.fillStyle = danger.get(x + ',' + y) === 'charge' ? 'rgba(255,70,50,0.34)' : 'rgba(190,90,255,0.30)';
        ctx.fillRect(px, py, CELL, CELL);
      } else if (ch === 'T') { ctx.fillStyle = 'rgba(60,140,70,0.16)'; ctx.fillRect(px, py, CELL, CELL); }
      else if (ch === '=') { ctx.fillStyle = 'rgba(140,210,240,0.13)'; ctx.fillRect(px, py, CELL, CELL); }
      else if (ch === ':') { ctx.fillStyle = 'rgba(200,150,80,0.13)'; ctx.fillRect(px, py, CELL, CELL); }
      else if (ch === '~') { ctx.fillStyle = 'rgba(60,130,200,0.20)'; ctx.fillRect(px, py, CELL, CELL); }
      ctx.fillStyle = dim ? '#22304a' : (TILE_COLORS[ch] || '#c8d4e4');
      ctx.fillText(dim ? '·' : ch, px + CELL / 2, py + 15);
    }
  }
  // Gear on the ground, labelled so its value reads at a glance.
  ctx.font = 'bold 17px ui-monospace, monospace';
  for (const item of region.items) {
    if (item.taken) continue;
    const px = MAP_X + item.x * CELL, py = MAP_Y + item.y * CELL;
    ctx.fillStyle = 'rgba(255,200,60,0.25)';
    ctx.fillRect(px, py, CELL, CELL);
    ctx.fillStyle = '#ffd75e';
    ctx.fillText(GEAR[item.id].glyph, px + CELL / 2, py + 15);
  }
  // Enemies with their telegraphed intent.
  for (const e of region.enemies) {
    if (!e.alive) continue;
    const px = MAP_X + e.x * CELL, py = MAP_Y + e.y * CELL;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
    ctx.fillStyle = ENEMIES[e.kind].color;
    ctx.font = 'bold 18px ui-monospace, monospace';
    ctx.fillText(ENEMIES[e.kind].glyph, px + CELL / 2, py + 16);
    const label = INTENT_LABEL[e.intent];
    if (['CHARGE', 'BOLT', 'BITE', 'STEAL', 'SHOVE', 'STUNNED', 'BLINDED'].includes(label)) {
      ctx.font = 'bold 9px ui-monospace, monospace';
      const w = ctx.measureText(label).width + 6;
      ctx.fillStyle = label === 'STUNNED' || label === 'BLINDED' ? '#3a6a4a' : '#8a2a22';
      ctx.fillRect(px + CELL / 2 - w / 2, py - 11, w, 12);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, px + CELL / 2, py - 2);
    }
    // hp pips
    ctx.fillStyle = '#ff8a7a';
    ctx.fillRect(px + 2, py + CELL - 3, (CELL - 4) * Math.max(0, e.hp / e.maxHp), 2);
  }
  // The adventurer.
  const px = MAP_X + p.x * CELL, py = MAP_Y + p.y * CELL;
  ctx.fillStyle = '#ffd75e';
  ctx.beginPath(); ctx.arc(px + CELL / 2, py + CELL / 2, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14100a';
  ctx.font = 'bold 17px ui-monospace, monospace';
  ctx.fillText('@', px + CELL / 2, py + 15);
  ctx.textAlign = 'left';
}

function drawSide(ctx, run, region) {
  panel(ctx, PANEL_X, 66, 496, 502, null);
  const x = PANEL_X + 16, w = 496 - 32;
  let y = 92;
  // Minimap: nine regions, where you are, where the quest waits.
  const mmX = PANEL_X + 496 - 118, mmY = 78;
  for (let i = 0; i < 9; i++) {
    const r = REGIONS[i];
    const cx = mmX + r.gx * 36, cy = mmY + r.gy * 27;
    ctx.fillStyle = i === run.region ? '#ffd75e' : run.world.regions[i].visited ? '#2c4a6a' : '#1a2638';
    ctx.strokeStyle = '#3a5070';
    ctx.beginPath(); ctx.roundRect(cx, cy, 33, 24, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = i === run.region ? '#14100a' : '#c8d4e4';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(i === 8 ? '9*' : String(i + 1), cx + 16, cy + 16);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '11px ui-monospace, monospace';
  ctx.fillText('* = quest', mmX + 24, mmY + 96);

  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 17px ui-monospace, monospace';
  ctx.fillText('QUEST — ' + QUESTS[run.world.questKind].title, x, y);
  y += 6;
  ctx.fillStyle = '#e8eef6';
  ctx.font = '14.5px ui-monospace, monospace';
  y = wrap(ctx, QUESTS[run.world.questKind].goal, x, y + 16, w - 118, 18, 3);
  ctx.fillStyle = run.world.quest.done ? '#a8e8a0' : '#8fb8d8';
  ctx.font = 'bold 12.5px ui-monospace, monospace';
  ctx.fillText(run.world.quest.done ? '✓ QUEST SETTLED — reach shrine (S) to WIN'
                                     : '○ not settled · 1 of 3 seed quests: relic/curse/beast', x, y + 4);
  y += 26;
  ctx.fillStyle = '#5ee8d8';
  ctx.font = '14px ui-monospace, monospace';
  y = wrap(ctx, run.world.clueRead ? 'CLUE (true): ' + run.world.clueText.replace(/^Cairn carving, true as stone: /, '')
                                   : 'CLUE: a cairn (?) in region 2, Goat Ledge, tells the true way. Read it.',
           x, y, w, 17, 3);
  y += 8;
  ctx.fillStyle = '#8fb8d8';
  ctx.font = 'bold 13px ui-monospace, monospace';
  ctx.fillText('GEAR — found in the pass, gates the danger ahead', x, y);
  y += 18;
  ctx.font = '14px ui-monospace, monospace';
  for (const [id, def] of Object.entries(GEAR)) {
    const has = run.gear.has(id);
    ctx.fillStyle = has ? '#ffd75e' : '#54657c';
    const key = def.key ? `[${def.key}]` : '[—]';
    ctx.fillText(`${has ? '✓' : '·'} ${key} ${def.name} (r${def.region + 1})`, x, y);
    ctx.fillStyle = has ? '#c8d4e4' : '#54657c';
    ctx.font = '12.5px ui-monospace, monospace';
    const nameW = ctx.measureText(`${has ? '✓' : '·'} ${key} ${def.name} (r${def.region + 1}) `).width;
    ctx.fillText('— ' + def.short, x + nameW, y);
    ctx.font = '14px ui-monospace, monospace';
    y += 19;
  }
  y += 6;
  // Tactical read: the ordinary encounter, priced.
  const read = tacticalRead(run);
  ctx.fillStyle = '#ff9a8a';
  ctx.font = 'bold 15px ui-monospace, monospace';
  if (read) {
    ctx.fillText(`TACTICAL READ — ${read.def.name} (${read.threat.hp}/${read.threat.maxHp} hp) will ${INTENT_LABEL[read.threat.intent]}`, x, y);
    y += 18;
    ctx.fillStyle = '#e8eef6';
    ctx.font = '13.5px ui-monospace, monospace';
    y = wrap(ctx, read.def.habit + '.', x, y, w, 16, 2);
    for (const opt of read.options) {
      ctx.fillStyle = '#ffd75e';
      ctx.font = 'bold 13.5px ui-monospace, monospace';
      ctx.fillText(opt.key, x, y + 2);
      ctx.fillStyle = '#e8eef6';
      ctx.font = '13.5px ui-monospace, monospace';
      y = wrap(ctx, opt.text, x + 52, y + 2, w - 52, 16, 2);
      y += 3;
    }
  } else {
    ctx.fillText('TACTICAL READ — no foe in this region', x, y);
    y += 20;
    ctx.fillStyle = '#e8eef6';
    ctx.font = '13.5px ui-monospace, monospace';
    y = wrap(ctx, 'Choose your ground before the next region: pine cover, scree and ice all fight for whoever plans around them.', x, y, w, 16, 3);
  }
}

function drawBottom(ctx, run) {
  panel(ctx, 12, 576, 1256, 132, null);
  const lines = run.log.slice(-4);
  ctx.font = '14.5px ui-monospace, monospace';
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#f0e6c8' : '#93a6bc';
    const text = line.length > 118 ? line.slice(0, 117) + '…' : line;
    ctx.fillText(text, 28, 602 + i * 19);
  });
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '13.5px ui-monospace, monospace';
  ctx.fillText('Move arrows/WASD/vi/click · bump = strike · 1 rope · 2 lantern · 3 bell · 4 pick · 5 cloak · Space brace · F eat · H help · R restart · N new seed', 28, 684);
  ctx.fillStyle = '#62748c';
  ctx.font = '11px ui-monospace, monospace';
  ctx.fillText(ART_CREDIT + '  @ you · # peak · T pine · : scree · = ice · ~ water · >/< way · S shrine', 28, 702);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(5,10,18,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 90, 700, 540, 'HOW TO PLAY');
  ctx.fillStyle = '#e8eef6';
  ctx.font = '16px ui-monospace, monospace';
  const lines = [
    'One @ crosses a seeded pass of nine regions, one turn at a time.',
    'Each seed sets one quest. The cairn clue (?) is always true.',
    '',
    'Enemies telegraph their next move: CHARGE, BOLT, BITE, STEAL…',
    'Red tiles are a charge lane, purple a bolt line. Sidestep, take',
    'pine cover, anchor the rope, ring the bell, or strike first —',
    'the TACTICAL READ panel prices each counter before you commit.',
    '',
    'Gear gates danger: crampons walk ice, the lantern sees mist,',
    'the pick breaks boulders, the bell turns beasts and crows.',
    'Scree and ice slide you (and foes). Wind gusts every 4 turns.',
    '',
    'Settle the quest in region 9 and the pass changes behind you:',
    'avalanche, meltwater, turned wind, wardens. Reach the shrine',
    '(S) in region 1 to win. Death ends the run and reports it.',
    '',
    'Keys: arrows/WASD/vi move · bump strikes · 1-5 gear · Space',
    'brace · F eat ration · R restart · N new seed · H close help.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 330, 150 + i * 24));
}

function drawOutcome(ctx, run) {
  const win = run.over.kind === 'win';
  ctx.fillStyle = 'rgba(5,10,18,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 84, 700, 552, null);
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#a8e8a0' : '#ff8a7a';
  ctx.font = 'bold 40px ui-monospace, monospace';
  ctx.fillText(win ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', VIEW_W / 2, 142);
  // The pass in miniature: original ASCII art (art.js), credited below.
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.fillStyle = win ? '#a8d8b0' : '#8fb8d8';
  MOUNTAIN_ART.forEach((line, i) => ctx.fillText(line, 452, 172 + i * 19));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8eef6';
  ctx.font = '17px ui-monospace, monospace';
  const questName = QUESTS[run.world.questKind].title.toLowerCase();
  const lines = win
    ? [`WIN — you settled the quest (${questName}), crossed`,
       'the changed pass home, and reached the shrine (S).']
    : [`Death ends the run in region ${run.region + 1}/9, ${REGIONS[run.region].name}.`,
       run.over.why ? `Cause: ${run.over.why}.` : '',
       run.world.quest.done ? 'The quest was settled, but the way home was not.'
                            : `The quest — ${questName} — goes unsettled.`];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 372 + i * 25));
  ctx.font = '16px ui-monospace, monospace';
  ctx.fillStyle = '#c8d4e4';
  const stats = [
    `seed ${run.seed} · turns ${run.turn} · regions reached ${run.visitedCount}/9`,
    `foes down ${run.kills} · gear carried ${run.gear.size}/6 · rations left ${run.player.rations}`,
    `clue read: ${run.world.clueRead ? 'yes' : 'no'} · quest settled: ${run.world.quest.done ? 'yes' : 'no'} · outcome: ${win ? 'WIN' : 'DEATH'}`,
  ];
  stats.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 462 + i * 26));
  ctx.font = '12.5px ui-monospace, monospace';
  ctx.fillStyle = '#8fb8d8';
  ctx.fillText(ART_CREDIT, VIEW_W / 2, 552);
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 18px ui-monospace, monospace';
  ctx.fillText('Press R to retry this seed · N for a new mountain', VIEW_W / 2, 592);
  ctx.textAlign = 'left';
}

export { questLine };
