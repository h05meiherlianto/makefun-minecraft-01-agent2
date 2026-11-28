// The voxel world: a floating main island plus four small isles in the sky, each holding three
// sunstones. Blocks live in a sparse map keyed "x,y,z"; columns of the main island are tracked so
// the collapse can peel the outer ring and never touch what the player builds beyond it.
import { AIR, AMBER, BASALT, CLOUDSTONE, LOAM, MEADOW, SUNSTONE, WORLD_RADIUS } from './config.js';
import { createRandom, fbm2, hash2 } from './random.js';

const NEIGHBORS8 = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];
const FACES6 = [
  [1, 0, 0], [-1, 0, 0],
  [0, 1, 0], [0, -1, 0],
  [0, 0, 1], [0, 0, -1],
];

const keyOf = (x, y, z) => `${x},${y},${z}`;
const colKey = (x, z) => `${x},${z}`;

export function createWorld(seed) {
  const blocks = new Map();
  const mainColumns = new Set();
  let islets = [];
  let sunstones = [];
  let revision = 0;

  function clear() {
    blocks.clear();
    mainColumns.clear();
    islets = [];
    sunstones = [];
    revision += 1;
  }

  function get(x, y, z) {
    return blocks.get(keyOf(x, y, z)) ?? AIR;
  }

  function isSolid(x, y, z) {
    const id = blocks.get(keyOf(x, y, z));
    return id !== undefined && id !== AIR;
  }

  function set(x, y, z, id) {
    const k = keyOf(x, y, z);
    if (id === AIR) blocks.delete(k);
    else blocks.set(k, id);
    revision += 1;
  }

  function columnTop(x, z) {
    let top = -Infinity;
    for (const [k, id] of blocks) {
      if (!id) continue;
      const [bx, by, bz] = k.split(',').map(Number);
      if (bx === x && bz === z && by > top) top = by;
    }
    return top;
  }

  function generateMainIsle(rand) {
    const radius = WORLD_RADIUS;
    const phase = rand() * Math.PI * 2;
    for (let x = -radius; x <= radius; x += 1) {
      for (let z = -radius; z <= radius; z += 1) {
        const dist = Math.hypot(x, z);
        const angle = Math.atan2(z, x);
        // The outline wobbles so the rim is not a tidy circle.
        const wobble = 0.8 + 0.2 * fbm2(seed, Math.cos(angle) * 2.2 + 9, Math.sin(angle) * 2.2 - 4, 3);
        const limit = radius * wobble;
        if (dist > limit) continue;
        const d = Math.min(1, dist / limit);
        const top = Math.round(
          7.2 - 3.1 * d * d + 2.4 * (fbm2(seed, x * 0.12, z * 0.12, 7) - 0.5) + Math.sin(angle * 3 + phase) * 0.5,
        );
        const deep = Math.round(1 + 7.5 * (1 - d * d) * (0.5 + 0.65 * fbm2(seed, x * 0.1 + 5, z * 0.1 - 2, 11)));
        for (let y = -deep; y <= top; y += 1) {
          let id = BASALT;
          if (y === top) id = fbm2(seed, x * 0.3, z * 0.3, 13) > 0.64 ? AMBER : MEADOW;
          else if (y >= top - 2) id = LOAM;
          // A few pale cloudstone pockets shine through the basalt underside.
          else if (hash2(seed, x, z, 19) > 0.975 && y < top - 3) id = CLOUDSTONE;
          set(x, y, z, id);
        }
        mainColumns.add(colKey(x, z));
      }
    }
  }

  function generateIslet(cx, cz, topY, radius) {
    for (let x = Math.floor(cx - radius - 1); x <= Math.ceil(cx + radius + 1); x += 1) {
      for (let z = Math.floor(cz - radius - 1); z <= Math.ceil(cz + radius + 1); z += 1) {
        const dist = Math.hypot(x - cx, z - cz);
        if (dist > radius) continue;
        const d = dist / radius;
        const top = topY - Math.round(d * d * 0.8);
        for (let y = Math.round(top - 1 - 2.2 * (1 - d * d)); y <= top; y += 1) {
          let id = BASALT;
          if (y === top) id = MEADOW;
          else if (y >= top - 1) id = LOAM;
          set(x, y, z, id);
        }
      }
    }
    // Three sunstones rise from the isle's crown in a little cairn.
    const crown = [
      [0, 0], [1, 0], [0, 1],
    ];
    const spots = [];
    for (const [dx, dz] of crown) {
      const x = Math.round(cx) + dx;
      const z = Math.round(cz) + dz;
      let y = topY;
      while (isSolid(x, y, z) && y < topY + 3) y += 1;
      set(x, y, z, SUNSTONE);
      spots.push({ x, y, z });
    }
    sunstones.push(...spots);
    return { x: cx, z: cz, topY, radius, sunstones: spots };
  }

  function generate(seedValue = seed) {
    clear();
    const rand = createRandom(seedValue);
    generateMainIsle(rand);
    const baseAngle = rand() * Math.PI * 2;
    islets = [];
    for (let i = 0; i < 4; i += 1) {
      const angle = baseAngle + (i * Math.PI) / 2 + (rand() - 0.5) * 0.4;
      const dist = 33 + rand() * 4;
      islets.push(generateIslet(Math.cos(angle) * dist, Math.sin(angle) * dist, 6, 2.6 + rand() * 0.6));
    }
  }

  /** The highest solid block in a column, or null. */
  function surfaceAt(x, z) {
    for (let y = 24; y >= -30; y -= 1) if (isSolid(x, y, z)) return y;
    return null;
  }

  function mainSolidColumns() {
    const cols = new Set();
    for (const k of blocks.keys()) {
      const parts = k.split(',');
      const ck = colKey(Number(parts[0]), Number(parts[2]));
      if (mainColumns.has(ck)) cols.add(ck);
    }
    return cols;
  }

  function mainBlockCount() {
    let count = 0;
    for (const k of blocks.keys()) {
      const parts = k.split(',');
      if (mainColumns.has(colKey(Number(parts[0]), Number(parts[2])))) count += 1;
    }
    return count;
  }

  /**
   * Peel one ring off the main island: every solid column with an empty column beside it. Returns
   * the removed blocks grouped by column so the renderer can drop them as tumbling chunks.
   */
  function collapseEdge() {
    const solid = mainSolidColumns();
    const boundary = [];
    for (const ck of solid) {
      const [x, z] = ck.split(',').map(Number);
      for (const [dx, dz] of NEIGHBORS8) {
        if (!solid.has(colKey(x + dx, z + dz))) {
          boundary.push([x, z]);
          break;
        }
      }
    }
    const columns = [];
    let removed = 0;
    for (const [x, z] of boundary) {
      const stack = [];
      for (let y = -30; y <= 24; y += 1) {
        const k = keyOf(x, y, z);
        const id = blocks.get(k);
        if (id === undefined) continue;
        stack.push({ x, y, z, id });
        blocks.delete(k);
        removed += 1;
      }
      mainColumns.delete(colKey(x, z));
      if (stack.length > 0) {
        columns.push({
          x,
          z,
          minY: stack[0].y,
          maxY: stack[stack.length - 1].y,
          blocks: stack,
        });
      }
    }
    revision += 1;
    return { columns, removed };
  }

  /** Walk a ray through the voxel grid, returning the first solid block and the face it hit. */
  function raycast(origin, direction, maxDistance) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = direction.x > 0 ? 1 : -1;
    const stepY = direction.y > 0 ? 1 : -1;
    const stepZ = direction.z > 0 ? 1 : -1;
    const tDeltaX = Math.abs(1 / (direction.x || 1e-9));
    const tDeltaY = Math.abs(1 / (direction.y || 1e-9));
    const tDeltaZ = Math.abs(1 / (direction.z || 1e-9));
    const frac = (v) => v - Math.floor(v);
    let tMaxX = (direction.x > 0 ? 1 - frac(origin.x) : frac(origin.x)) * tDeltaX;
    let tMaxY = (direction.y > 0 ? 1 - frac(origin.y) : frac(origin.y)) * tDeltaY;
    let tMaxZ = (direction.z > 0 ? 1 - frac(origin.z) : frac(origin.z)) * tDeltaZ;
    let normal = { x: 0, y: 0, z: 0 };
    let travelled = 0;
    // Skip the block the camera is inside, if any, so a head in a wall does not eat the click.
    if (isSolid(x, y, z)) {
      // Still return it: placing needs the face.
      return { x, y, z, id: get(x, y, z), normal };
    }
    while (travelled <= maxDistance) {
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        travelled = tMaxX;
        tMaxX += tDeltaX;
        normal = { x: -stepX, y: 0, z: 0 };
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        travelled = tMaxY;
        tMaxY += tDeltaY;
        normal = { x: 0, y: -stepY, z: 0 };
      } else {
        z += stepZ;
        travelled = tMaxZ;
        tMaxZ += tDeltaZ;
        normal = { x: 0, y: 0, z: -stepZ };
      }
      const id = get(x, y, z);
      if (id !== AIR) return { x, y, z, id, normal };
    }
    return null;
  }

  /** True when a solid block touches the cell on any of its six faces. */
  function hasNeighbor(x, y, z) {
    for (const [dx, dy, dz] of FACES6) if (isSolid(x + dx, y + dy, z + dz)) return true;
    return false;
  }

  generate();
  return {
    blocks,
    islets: () => islets,
    sunstones: () => sunstones,
    get,
    set,
    isSolid,
    surfaceAt,
    columnTop,
    mainSolidColumns,
    mainBlockCount,
    collapseEdge,
    raycast,
    hasNeighbor,
    generate,
    mainColumns,
    revision: () => revision,
    get seed() {
      return seed;
    },
  };
}
