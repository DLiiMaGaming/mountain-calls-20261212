// Input: keyboard turns (arrows, WASD, vi-keys), gear keys, and mouse
// clicks on neighbouring tiles. One input, one turn.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};
const ABILITIES = { 1: 'rope', 2: 'lantern', 3: 'bell', 4: 'pick', 5: 'cloak' };

// Returns an action descriptor; main.js applies it to the run.
export function keyAction(event) {
  const key = event.key;
  if (key === 'H') return { type: 'help' };
  if (key === 'R') return { type: 'restart' };
  if (key === 'N') return { type: 'new-seed' };
  if (key === ' ' || key === '.') return { type: 'ability', id: 'wait' };
  if (key === 'f' || key === 'F') return { type: 'ability', id: 'eat' };
  if (ABILITIES[key]) return { type: 'ability', id: ABILITIES[key] };
  const move = MOVES[key];
  if (move) return { type: 'move', dx: move[0], dy: move[1] };
  return null;
}

// Click a neighbouring map tile to step or strike that way.
export function clickAction(run, px, py) {
  const MAP_X = 24, MAP_Y = 84, CELL = 20;
  const tx = Math.floor((px - MAP_X) / CELL);
  const ty = Math.floor((py - MAP_Y) / CELL);
  const dx = Math.sign(tx - run.player.x), dy = Math.sign(ty - run.player.y);
  if (!dx && !dy) return { type: 'ability', id: 'wait' };
  if (Math.abs(tx - run.player.x) <= 1 && Math.abs(ty - run.player.y) <= 1) {
    return { type: 'move', dx, dy };
  }
  // Farther click: one step toward it, so the turn economy still holds.
  return { type: 'move', dx: Math.abs(tx - run.player.x) >= Math.abs(ty - run.player.y) ? dx : 0,
           dy: Math.abs(tx - run.player.x) >= Math.abs(ty - run.player.y) ? 0 : dy };
}
