// The four scenes behind ?shot=start|play|collapse|won (with end an alias of won), each from a
// fresh seed-built world and played forward by the real rules, so the same seed always frames the
// same moment: the title orbit, a bridge under construction, the rim giving way, and the win screen.
import { AIR, CLOUDSTONE, LOAM, MEADOW, BASALT, AMBER, SUNSTONE } from './config.js';
import { MODE_PLAY, MODE_TITLE } from './game.js';

const colKey = (x, z) => `${x},${z}`;

/** Walk a line of cloudstone from islet `index` back to the main island's rim, with a few pillars. */
function buildBridge(game, index) {
  const world = game.world;
  const islet = world.islets()[index];
  const length = Math.hypot(islet.x, islet.z);
  const ux = -islet.x / length;
  const uz = -islet.z / length;
  const ox = Math.round(-uz);
  const oz = Math.round(ux);
  const y = Math.round(islet.topY);
  const start = islet.radius + 1.2;

  // Walk out from the islet until the main island's rim appears; that rim is the bridge's far end.
  let edge = length - 1;
  for (let s = start; s <= length - 1; s += 0.3) {
    const x = Math.round(islet.x + ux * s);
    const z = Math.round(islet.z + uz * s);
    if (world.mainColumns.has(colKey(x, z))) {
      edge = s;
      break;
    }
  }

  let placed = 0;
  let step = 0;
  for (let s = start; s <= edge; s += 0.4) {
    const x = Math.round(islet.x + ux * s);
    const z = Math.round(islet.z + uz * s);
    const deck = step % 4 === 0 ? LOAM : CLOUDSTONE;
    for (const [dx, dz] of [[0, 0], [ox, oz]]) {
      if (world.isSolid(x + dx, y, z + dz)) continue;
      world.set(x + dx, y, z + dz, deck);
      placed += 1;
    }
    if (step % 9 === 0) {
      for (let k = 1; k <= 2; k += 1) {
        if (!world.isSolid(x, y - k, z)) {
          world.set(x, y - k, z, CLOUDSTONE);
          placed += 1;
        }
      }
    }
    step += 1;
  }
  const mid = edge - Math.min(3, (edge - start) * 0.3);
  return {
    islet,
    y,
    placed,
    ux,
    uz,
    player: {
      x: Math.round(islet.x + ux * mid) + 0.5,
      z: Math.round(islet.z + uz * mid) + 0.5,
      s: mid,
    },
    edge,
    start,
  };
}

/** A camera angle in the widest gap between islets, so no isle crowds the lens. */
function gapOrbit(world, distance, height) {
  const angles = world.islets().map((islet) => Math.atan2(islet.z, islet.x)).sort((a, b) => a - b);
  let best = angles[0];
  let widest = -1;
  for (let i = 0; i < angles.length; i += 1) {
    const next = i === angles.length - 1 ? angles[0] + Math.PI * 2 : angles[i + 1];
    const gap = next - angles[i];
    if (gap > widest) {
      widest = gap;
      best = angles[i] + gap / 2;
    }
  }
  return { x: Math.cos(best) * distance, y: height, z: Math.sin(best) * distance, tx: 0, ty: 2, tz: 0 };
}

function takeSunstones(world, count, skipIslet = -1) {
  let taken = 0;
  for (let i = 0; i < world.islets().length && taken < count; i += 1) {
    if (i === skipIslet) continue;
    for (const spot of world.islets()[i].sunstones) {
      if (taken >= count) break;
      if (world.get(spot.x, spot.y, spot.z) === SUNSTONE) {
        world.set(spot.x, spot.y, spot.z, AIR);
        taken += 1;
      }
    }
  }
  return taken;
}

/** Set `game` to the named scene and return what the main loop should draw (and drop, for collapse). */
export function stageShot(name, game) {
  game.reset();
  game.run.best = 0;
  const { run, view } = game;

  if (name === 'start' || !['play', 'collapse', 'won', 'end'].includes(name)) {
    run.mode = MODE_TITLE;
    view.mode = 'orbit';
    view.orbit = { x: 31, y: 23, z: 39, tx: 0, ty: 3, tz: 0 };
    return {};
  }

  run.mode = MODE_PLAY;
  view.mode = 'fp';
  run.time = 84;
  run.nextCollapse = 11.4;

  if (name === 'play') {
    const bridge = buildBridge(game, 0);
    takeSunstones(game.world, 4, 0);
    run.sunstones = 4;
    run.collapses = 1;
    run.dug = 23;
    run.placed = bridge.placed;
    run.carried = { [MEADOW]: 2, [LOAM]: 5, [BASALT]: 3, [AMBER]: 1, [CLOUDSTONE]: 9 };
    const p = game.player.body;
    p.x = bridge.player.x;
    p.z = bridge.player.z;
    p.y = bridge.y + 1.001;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.grounded = true;
    // An over-the-shoulder view of the half-built bridge: the isle on one end, the sky isle and
    // its sunstones on the other, with the void underneath.
    const midS = bridge.start + (bridge.edge - bridge.start) * 0.5;
    const mx = bridge.islet.x + bridge.ux * midS;
    const mz = bridge.islet.z + bridge.uz * midS;
    let px = -bridge.uz;
    let pz = bridge.ux;
    if (game.world.surfaceAt(Math.round(mx + px * 14), Math.round(mz + pz * 14)) !== null) {
      px = -px;
      pz = -pz;
    }
    view.mode = 'orbit';
    view.orbit = {
      x: mx + px * 15 - bridge.ux * 3,
      y: bridge.y + 10,
      z: mz + pz * 15 - bridge.uz * 3,
      tx: mx,
      ty: bridge.y,
      tz: mz,
    };
    return {};
  }

  if (name === 'collapse') {
    takeSunstones(game.world, 6);
    run.sunstones = 6;
    run.time = 96;
    run.dug = 31;
    run.placed = 18;
    run.carried = { [MEADOW]: 1, [LOAM]: 4, [BASALT]: 2, [AMBER]: 2, [CLOUDSTONE]: 12 };
    const result = game.collapseNow();
    run.nextCollapse = 29.6;
    run.message = 'The rim gives way';
    run.messageTime = 2.6;
    const columns = result.columns;
    const focus = columns.reduce((best, c) => (Math.hypot(c.x, c.z) > Math.hypot(best.x, best.z) ? c : best), columns[0] ?? { x: 20, z: 0 });
    const outward = Math.hypot(focus.x, focus.z) || 1;
    const ox = focus.x / outward;
    const oz = focus.z / outward;
    view.mode = 'orbit';
    view.orbit = { x: focus.x + ox * 14, y: 15, z: focus.z + oz * 14, tx: focus.x - ox * 3, ty: -2, tz: focus.z - oz * 3 };
    return { columns, focus };
  }

  // won
  takeSunstones(game.world, 12);
  run.sunstones = 12;
  run.time = 203;
  run.dug = 41;
  run.placed = 33;
  run.collapses = 2;
  run.nextCollapse = 6.2;
  view.mode = 'orbit';
  view.orbit = gapOrbit(game.world, 41, 23);
  game.win();
  return {};
}
