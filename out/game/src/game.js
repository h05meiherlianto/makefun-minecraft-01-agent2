// The rules of a run on Skyfall Isle: the floating world and the player, the blocks in the pack,
// the sunstones gathered, the collapse clock, and how a run ends. One step advances the player,
// counts down to the next edge collapse and applies the dig or place a click asked for.
import {
  COLLAPSE_INTERVAL,
  HOTBAR,
  PLAYER,
  START_CARRIED,
  SUNSTONE,
  SUNSTONES_TOTAL,
  VOID_Y,
} from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(seed) {
  const world = createWorld(seed);
  const player = createPlayer(world);
  const events = [];
  const view = { yaw: 0, pitch: -0.12, mode: 'fp', orbit: { x: 26, y: 22, z: 34, tx: 0, ty: 4, tz: 0 } };
  const run = {
    mode: MODE_TITLE,
    time: 0,
    sunstones: 0,
    nextCollapse: COLLAPSE_INTERVAL,
    carried: { ...START_CARRIED },
    slot: HOTBAR.length - 1,
    dug: 0,
    placed: 0,
    collapses: 0,
    score: 0,
    best: 0,
    reason: '',
    message: '',
    messageTime: 0,
    target: null,
  };

  function emit(event) {
    events.push(event);
  }

  function drainEvents() {
    return events.splice(0);
  }

  function reset() {
    world.generate(seed);
    player.spawn();
    Object.assign(run, {
      time: 0,
      sunstones: 0,
      nextCollapse: COLLAPSE_INTERVAL,
      carried: { ...START_CARRIED },
      slot: HOTBAR.length - 1,
      dug: 0,
      placed: 0,
      collapses: 0,
      score: 0,
      reason: '',
      message: '',
      messageTime: 0,
      target: null,
    });
    view.yaw = 0;
    view.pitch = -0.12;
    view.mode = 'fp';
    events.length = 0;
  }

  function say(message, seconds = 2.4) {
    run.message = message;
    run.messageTime = seconds;
  }

  function scoreNow() {
    const base = run.sunstones * 1000 + Math.floor(run.time) * 4 + run.dug * 10 + run.placed * 5;
    return run.mode === MODE_WON ? base + 2000 : base;
  }

  function win() {
    run.mode = MODE_WON;
    run.score = scoreNow();
    run.reason = 'All twelve sunstones are yours.';
    emit({ type: 'win' });
  }

  function lose(reason) {
    if (run.mode !== MODE_PLAY) return;
    run.mode = MODE_LOST;
    run.score = scoreNow();
    run.reason = reason;
    emit({ type: 'lose' });
  }

  function start() {
    reset();
    run.mode = MODE_PLAY;
    view.mode = 'fp';
    say(`Gather ${SUNSTONES_TOTAL} sunstones before the isle falls`, 3.4);
    emit({ type: 'start' });
  }

  /** Peel the rim now; used by the clock and by the staged screenshots. */
  function collapseNow() {
    const result = world.collapseEdge();
    run.collapses += 1;
    if (result.columns.length > 0) emit({ type: 'collapse', columns: result.columns, removed: result.removed });
    if (world.mainSolidColumns().size === 0) lose('The last of the isle fell away.');
    return result;
  }

  function dig(hit) {
    if (run.mode !== MODE_PLAY || !hit) return false;
    const id = world.get(hit.x, hit.y, hit.z);
    if (!id) return false;
    world.set(hit.x, hit.y, hit.z, 0);
    run.target = null;
    emit({ type: 'dig', id });
    if (id === SUNSTONE) {
      run.sunstones += 1;
      emit({ type: 'sunstone', count: run.sunstones });
      say(`Sunstone ${run.sunstones} of ${SUNSTONES_TOTAL}`, 2.6);
      if (run.sunstones >= SUNSTONES_TOTAL) win();
      return true;
    }
    run.carried[id] = (run.carried[id] ?? 0) + 1;
    run.dug += 1;
    return true;
  }

  /** True when a unit cube at cell would overlap the player's body. */
  function overlapsPlayer(x, y, z) {
    const p = player.body;
    return (
      p.x + PLAYER.radius > x &&
      p.x - PLAYER.radius < x + 1 &&
      p.z + PLAYER.radius > z &&
      p.z - PLAYER.radius < z + 1 &&
      p.y + PLAYER.height > y &&
      p.y < y + 1
    );
  }

  function place(hit) {
    if (run.mode !== MODE_PLAY || !hit) return false;
    const id = HOTBAR[run.slot];
    if (!id || (run.carried[id] ?? 0) <= 0) return false;
    const x = hit.x + hit.normal.x;
    const y = hit.y + hit.normal.y;
    const z = hit.z + hit.normal.z;
    if (world.isSolid(x, y, z)) return false;
    if (!world.hasNeighbor(x, y, z)) return false;
    if (overlapsPlayer(x, y, z)) return false;
    world.set(x, y, z, id);
    run.carried[id] -= 1;
    run.placed += 1;
    emit({ type: 'place', id });
    return true;
  }

  function aim(origin, direction) {
    if (run.mode !== MODE_PLAY) return null;
    return world.raycast(origin, direction, PLAYER.reach);
  }

  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.nextCollapse -= dt;
    if (run.messageTime > 0) run.messageTime = Math.max(0, run.messageTime - dt);
    if (run.nextCollapse <= 0) {
      collapseNow();
      run.nextCollapse += COLLAPSE_INTERVAL;
      if (run.mode === MODE_PLAY) say('The rim gives way', 2.4);
    }
    if (run.mode !== MODE_PLAY) return;

    player.update(dt, controls.wishX ?? 0, controls.wishZ ?? 0, Boolean(controls.jump), Boolean(controls.sprint));
    if (player.body.y < VOID_Y) lose('You fell into the cloud sea.');
    else if (world.mainSolidColumns().size === 0) lose('The last of the isle fell away.');
  }

  reset();
  return {
    world,
    player,
    run,
    view,
    reset,
    start,
    step,
    aim,
    dig,
    place,
    collapseNow,
    drainEvents,
    scoreNow,
    say,
    win,
    lose,
    overlapsPlayer,
  };
}
