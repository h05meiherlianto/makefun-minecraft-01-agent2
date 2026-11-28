// The player's body in the voxel world: a small box that falls, jumps, and is stopped by solid
// blocks, with a spawn on the isle's crown. Axis-by-axis movement against the block grid keeps
// walking and landing simple and solid.
import { PLAYER } from './config.js';

const EPS = 1e-4;

export function createPlayer(world) {
  const body = { x: 0, y: 20, z: 0, vx: 0, vy: 0, vz: 0, grounded: false };

  function box() {
    return {
      minX: body.x - PLAYER.radius,
      maxX: body.x + PLAYER.radius,
      minY: body.y,
      maxY: body.y + PLAYER.height,
      minZ: body.z - PLAYER.radius,
      maxZ: body.z + PLAYER.radius,
    };
  }

  /** The nearest solid block the body box overlaps, as a range of cells. */
  function overlaps() {
    const b = box();
    const hits = [];
    for (let x = Math.floor(b.minX); x <= Math.floor(b.maxX); x += 1) {
      for (let y = Math.floor(b.minY); y <= Math.floor(b.maxY); y += 1) {
        for (let z = Math.floor(b.minZ); z <= Math.floor(b.maxZ); z += 1) {
          if (world.isSolid(x, y, z)) hits.push({ x, y, z });
        }
      }
    }
    return hits;
  }

  function moveX(amount) {
    body.x += amount;
    const hits = overlaps();
    if (hits.length === 0) return;
    if (amount > 0) body.x = Math.min(...hits.map((h) => h.x)) - PLAYER.radius - EPS;
    else body.x = Math.max(...hits.map((h) => h.x)) + 1 + PLAYER.radius + EPS;
    body.vx = 0;
  }

  function moveZ(amount) {
    body.z += amount;
    const hits = overlaps();
    if (hits.length === 0) return;
    if (amount > 0) body.z = Math.min(...hits.map((h) => h.z)) - PLAYER.radius - EPS;
    else body.z = Math.max(...hits.map((h) => h.z)) + 1 + PLAYER.radius + EPS;
    body.vz = 0;
  }

  function moveY(amount) {
    body.y += amount;
    body.grounded = false;
    const hits = overlaps();
    if (hits.length === 0) return;
    if (amount < 0) {
      body.y = Math.max(...hits.map((h) => h.y)) + 1 + EPS;
      body.vy = 0;
      body.grounded = true;
    } else {
      body.y = Math.min(...hits.map((h) => h.y)) - PLAYER.height - EPS;
      body.vy = 0;
    }
  }

  /** Find a standable column near the middle, highest block included. */
  function spawn() {
    let spot = null;
    for (let ring = 0; ring < 24 && !spot; ring += 1) {
      for (let dx = -ring; dx <= ring && !spot; dx += 1) {
        for (let dz = -ring; dz <= ring && !spot; dz += 1) {
          if (Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue;
          const y = world.surfaceAt(dx, dz);
          if (y !== null) spot = { x: dx, z: dz, y };
        }
      }
    }
    if (!spot) spot = { x: 0, z: 0, y: 8 };
    body.x = spot.x + 0.5;
    body.z = spot.z + 0.5;
    body.y = spot.y + 1.001;
    body.vx = 0;
    body.vy = 0;
    body.vz = 0;
    body.grounded = true;
    return spot;
  }

  function update(dt, wishX, wishZ, jump, sprint) {
    const speed = sprint ? PLAYER.sprint : PLAYER.walk;
    const len = Math.hypot(wishX, wishZ) || 1;
    const targetX = (wishX / len) * speed * (wishX || wishZ ? 1 : 0);
    const targetZ = (wishZ / len) * speed * (wishX || wishZ ? 1 : 0);
    const blend = Math.min(1, PLAYER.accel * dt);
    body.vx += (targetX - body.vx) * blend;
    body.vz += (targetZ - body.vz) * blend;

    if (jump && body.grounded) {
      body.vy = PLAYER.jump;
      body.grounded = false;
    }
    body.vy -= PLAYER.gravity * dt;
    body.vy = Math.max(body.vy, -42);

    moveX(body.vx * dt);
    moveZ(body.vz * dt);
    moveY(body.vy * dt);

    if (body.y < -80) resetFall();
  }

  function resetFall() {
    spawn();
  }

  return { body, spawn, update, box, overlaps };
}
