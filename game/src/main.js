// Boot and the one loop: a fixed 1/60 s simulation step, the view drawn from the player's eyes,
// the HUD refreshed from the run, and the title, paused and end screens wired to the game.
//
// ?seed=N fixes the world. ?shot=start|play|collapse|won stages that scene, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, PLAYER, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createRender } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 100000);
const MAX_FRAME = 0.1;

const canvas = document.getElementById('game');
const game = createGame(seed);
const render = createRender(canvas, seed);
const input = createInput(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

let best = readBest();
game.run.best = best;
let settled = false;

const hud = createHud({
  onPlay: () => startRun(),
  onResume: () => resumeRun(),
  onRestart: () => startRun(),
});

function syncLook() {
  input.look.yaw = game.view.yaw;
  input.look.pitch = game.view.pitch;
}

function startRun() {
  game.start();
  game.run.best = best;
  settled = false;
  syncLook();
  audio.unlock();
  input.lock();
}

function resumeRun() {
  if (game.run.mode !== MODE_PAUSED) return;
  game.run.mode = MODE_PLAY;
  audio.unlock();
  input.lock();
}

document.addEventListener('pointerlockchange', () => {
  if (!input.isLocked() && game.run.mode === MODE_PLAY) {
    game.run.mode = MODE_PAUSED;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
});

function lookDirection() {
  const cp = Math.cos(game.view.pitch);
  return {
    x: -Math.sin(game.view.yaw) * cp,
    y: Math.sin(game.view.pitch),
    z: -Math.cos(game.view.yaw) * cp,
  };
}

function handleEvents() {
  for (const event of game.drainEvents()) {
    if (event.type === 'dig') audio.dig();
    else if (event.type === 'place') audio.place();
    else if (event.type === 'sunstone') {
      audio.sunstone();
      hud.flash('hurt');
    } else if (event.type === 'collapse') {
      audio.collapse();
      hud.flash('collapse');
      render.spawnCollapse(event.columns);
    } else if (event.type === 'win') audio.win();
    else if (event.type === 'lose') audio.lose();
  }
}

function settleScore() {
  if (settled || (game.run.mode !== MODE_WON && game.run.mode !== MODE_LOST)) return;
  settled = true;
  if (game.run.score > best) {
    best = game.run.score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Storage can be off: the best then lasts this visit only.
    }
  }
  game.run.best = best;
}

let last = performance.now();
let accumulator = 0;
let lastRevision = -1;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;

  if (input.takeRestart() && game.run.mode !== MODE_TITLE) startRun();

  if (game.run.mode === MODE_PLAY) {
    game.view.yaw = input.look.yaw;
    game.view.pitch = input.look.pitch;
    const wish = input.wish();
    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      game.step(STEP, {
        wishX: wish.x,
        wishZ: wish.z,
        jump: input.jump(),
        sprint: input.sprint(),
      });
      accumulator -= STEP;
      steps += 1;
    }
    const slot = input.takeSlot();
    if (slot >= 0) game.run.slot = slot;

    const p = game.player.body;
    const origin = { x: p.x, y: p.y + PLAYER.eye, z: p.z };
    const direction = lookDirection();
    let hit = game.aim(origin, direction);
    const clicks = input.takeClicks();
    if (clicks.dig && hit) {
      game.dig(hit);
      hit = game.aim(origin, direction);
    }
    if (clicks.place && hit) {
      if (game.place(hit)) hit = game.aim(origin, direction);
    }
    render.setTarget(hit);
  } else {
    accumulator = 0;
    input.takeClicks();
    render.setTarget(null);
  }

  handleEvents();
  settleScore();

  const revision = game.world.revision();
  if (revision !== lastRevision) {
    lastRevision = revision;
    render.rebuild(game.world);
  }

  hud.update(game);
  render.draw(
    {
      mode: game.view.mode,
      orbit: game.view.orbit,
      player: game.player.body,
      yaw: game.view.yaw,
      pitch: game.view.pitch,
    },
    dt,
  );
}

function runShot(name) {
  const staged = stageShot(name, game);
  game.drainEvents();
  lastRevision = game.world.revision();
  render.rebuild(game.world);
  if (staged.columns) {
    render.spawnCollapse(staged.columns);
    render.stepEffects(0.95);
  }
  hud.update(game);
  document.body.classList.toggle('orbit', game.view.mode === 'orbit');
  let painted = 0;
  function paint() {
    hud.update(game);
    render.draw(
      {
        mode: game.view.mode,
        orbit: game.view.orbit,
        player: game.player.body,
        yaw: game.view.yaw,
        pitch: game.view.pitch,
      },
      0,
    );
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

window.addEventListener('resize', () => {
  render.resize(window.innerWidth, window.innerHeight);
});

window.__skyfall = { game, render, hud };

if (shot) runShot(shot);
else requestAnimationFrame(frame);
