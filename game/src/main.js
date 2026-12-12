// Boot: read the seed (and screenshot scene) from the URL, hold the run,
// route input into turns, redraw. No network, no assets, ASCII only.

import { createRun, tryMove, useAbility } from './state.js';
import { draw, VIEW_W, VIEW_H } from './render.js';
import { keyAction, clickAction } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || String(Math.floor(Math.random() * 90000) + 10000);
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

let run = shot ? stageShot(shot, seed) : createRun(seed);
const ui = { help: false };

function frame() {
  draw(ctx, run, ui);
  const status = document.getElementById('status');
  if (status) status.textContent = run.log[run.log.length - 1] || '';
}
frame();

function apply(action) {
  if (!action) return;
  if (action.type === 'help') ui.help = !ui.help;
  else if (action.type === 'restart') { run = createRun(seed); ui.help = false; }
  else if (action.type === 'new-seed') {
    const next = String(Math.floor(Math.random() * 90000) + 10000);
    location.search = '?seed=' + next;
    return;
  } else if (!ui.help) {
    if (action.type === 'move') tryMove(run, action.dx, action.dy);
    if (action.type === 'ability') useAbility(run, action.id);
  }
  frame();
}

addEventListener('keydown', (event) => {
  const action = keyAction(event);
  if (action) {
    event.preventDefault();
    apply(action);
  }
});

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width) * VIEW_W;
  const py = ((event.clientY - rect.top) / rect.height) * VIEW_H;
  apply(clickAction(run, px, py));
});
