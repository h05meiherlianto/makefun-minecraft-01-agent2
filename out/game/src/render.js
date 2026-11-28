// Painting Skyfall Isle with three.js: the sky and its sun, drifting clouds, far-off isles, the
// block world as one baked-shaded mesh (rebuilt when blocks change), a hover outline, and the
// tumbling chunks that the collapse knocks off the rim.
import * as THREE from 'three';
import { AIR, BLOCKS, PLAYER, SKY } from './config.js';

const FACE_DEFS = [
  // [dir, corners (CCW seen from outside), shade]
  { dir: [1, 0, 0], shade: 0.98, corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { dir: [-1, 0, 0], shade: 0.82, corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { dir: [0, 1, 0], shade: 1.07, corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { dir: [0, -1, 0], shade: 0.58, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], shade: 0.9, corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { dir: [0, 0, -1], shade: 0.74, corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

const baseColors = BLOCKS.map((b) => new THREE.Color(b.color));

/** A tiny stable jitter per block so a flat wall reads as stacked stones, not a painted plane. */
function blockJitter(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Build one BufferGeometry holding every visible face of the world, shaded per face and block. */
function buildGeometry(world) {
  const positions = [];
  const colors = [];
  const push = (x, y, z) => positions.push(x, y, z);
  for (const [key, id] of world.blocks) {
    if (!id || id === AIR) continue;
    const [x, y, z] = key.split(',').map(Number);
    const color = baseColors[id];
    if (!color) continue;
    const jitter = 0.94 + blockJitter(x, y, z) * 0.12;
    for (const face of FACE_DEFS) {
      const [dx, dy, dz] = face.dir;
      if (world.isSolid(x + dx, y + dy, z + dz)) continue;
      const shade = face.shade * jitter;
      // Non-indexed geometry: each quad is two triangles, so six vertices per face.
      for (const index of [0, 1, 2, 0, 2, 3]) {
        const corner = face.corners[index];
        push(x + corner[0], y + corner[1], z + corner[2]);
        colors.push(color.r * shade, color.g * shade, color.b * shade);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

/** A soft round sprite texture drawn in code, for the sun and its glow. */
function sunTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,252,232,1)');
  gradient.addColorStop(0.22, 'rgba(255,238,190,0.95)');
  gradient.addColorStop(0.55, 'rgba(255,214,140,0.35)');
  gradient.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSky() {
  const geometry = new THREE.SphereGeometry(420, 32, 20);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(SKY.top) },
      midColor: { value: new THREE.Color(SKY.mid) },
      horizonColor: { value: new THREE.Color(SKY.horizon) },
      belowColor: { value: new THREE.Color(SKY.below) },
    },
    vertexShader: `
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 belowColor;
      varying vec3 vLocal;
      void main() {
        float h = normalize(vLocal).y;
        vec3 low = mix(horizonColor, midColor, smoothstep(-0.03, 0.18, h));
        low = mix(low, belowColor, smoothstep(0.0, -0.4, h));
        vec3 sky = mix(low, topColor, smoothstep(0.12, 0.62, h));
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  const sphere = new THREE.Mesh(geometry, material);
  sphere.renderOrder = -10;
  return sphere;
}

function createSun() {
  const group = new THREE.Group();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  glow.scale.set(74, 74, 1);
  glow.material.opacity = 0.85;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(9, 40),
    new THREE.MeshBasicMaterial({ color: SKY.sun, fog: false }),
  );
  disc.position.z = 1;
  group.add(glow, disc);
  group.position.set(-150, 96, -150);
  group.lookAt(0, 0, 0);
  return group;
}

/** Flattened boxes that drift in the sky, and the small far isles that give the void a horizon. */
function createClouds(rand) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: SKY.cloud, transparent: true, opacity: 0.78, fog: true });
  const puffs = [];
  for (let i = 0; i < 26; i += 1) {
    const puff = new THREE.Group();
    const pieces = 3 + Math.floor(rand() * 3);
    for (let p = 0; p < pieces; p += 1) {
      const width = 7 + rand() * 13;
      const box = new THREE.Mesh(new THREE.BoxGeometry(width, 1.6 + rand() * 2, 5 + rand() * 8), material);
      box.position.set((rand() - 0.5) * 14, (rand() - 0.5) * 2.4, (rand() - 0.5) * 8);
      puff.add(box);
    }
    const angle = rand() * Math.PI * 2;
    const dist = 62 + rand() * 135;
    puff.position.set(Math.cos(angle) * dist, -22 + rand() * 50, Math.sin(angle) * dist);
    puff.userData.drift = 0.4 + rand() * 0.7;
    group.add(puff);
    puffs.push(puff);
  }
  group.userData.puffs = puffs;
  return group;
}

function createFarIsles(rand) {
  const group = new THREE.Group();
  const stone = new THREE.MeshBasicMaterial({ color: 0x7b6a58, fog: true });
  const moss = new THREE.MeshBasicMaterial({ color: 0x6f9c57, fog: true });
  for (let i = 0; i < 9; i += 1) {
    const isle = new THREE.Group();
    const width = 4 + rand() * 9;
    const depth = 3 + rand() * 8;
    const top = new THREE.Mesh(new THREE.BoxGeometry(width, 1, depth), moss);
    top.position.y = 0.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(width * 0.7, 3 + rand() * 5, depth * 0.7), stone);
    body.position.y = -2 - rand() * 2;
    isle.add(top, body);
    const angle = rand() * Math.PI * 2;
    const dist = 75 + rand() * 95;
    isle.position.set(Math.cos(angle) * dist, -8 + rand() * 26, Math.sin(angle) * dist);
    isle.rotation.y = rand() * Math.PI;
    group.add(isle);
  }
  return group;
}

export function createRender(canvas, seed) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY.fog, 72, 250);

  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.08, 600);
  camera.rotation.order = 'YXZ';

  let randState = seed * 2654435761;
  const rand = () => {
    randState = (randState + 0x6d2b79f5) | 0;
    let t = randState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  scene.add(createSky());
  scene.add(createSun());
  const clouds = createClouds(rand);
  scene.add(clouds);
  scene.add(createFarIsles(rand));

  const islandMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
  const islandMesh = new THREE.Mesh(new THREE.BufferGeometry(), islandMaterial);
  islandMesh.frustumCulled = false;
  scene.add(islandMesh);

  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
    new THREE.LineBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.85 }),
  );
  outline.visible = false;
  outline.renderOrder = 3;
  scene.add(outline);

  const glowTexture = sunTexture();
  const glowGroup = new THREE.Group();
  scene.add(glowGroup);

  const chunkGroup = new THREE.Group();
  scene.add(chunkGroup);
  const chunks = [];
  const chunkGeometry = new THREE.BoxGeometry(1, 1, 1);
  const chunkMaterials = new Map();

  function chunkMaterial(colorHex, shade) {
    const k = `${colorHex}-${shade.toFixed(2)}`;
    if (!chunkMaterials.has(k)) {
      const color = new THREE.Color(colorHex).multiplyScalar(shade);
      chunkMaterials.set(k, new THREE.MeshBasicMaterial({ color, fog: true }));
    }
    return chunkMaterials.get(k);
  }

  function rebuild(world) {
    islandMesh.geometry.dispose();
    islandMesh.geometry = buildGeometry(world);
    // A warm halo on every sunstone still in the world, so the goals read from a distance.
    while (glowGroup.children.length) {
      const sprite = glowGroup.children.pop();
      sprite.material.dispose();
    }
    for (const spot of world.sunstones()) {
      if (world.get(spot.x, spot.y, spot.z) !== 6) continue;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        fog: false,
      }));
      sprite.position.set(spot.x + 0.5, spot.y + 0.5, spot.z + 0.5);
      sprite.scale.set(2.3, 2.3, 1);
      glowGroup.add(sprite);
    }
  }

  function setTarget(hit) {
    if (!hit) {
      outline.visible = false;
      return;
    }
    outline.visible = true;
    outline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  }

  /** Kick the rim's blocks loose as a handful of tumbling chunks per column. */
  function spawnCollapse(columns) {
    for (const column of columns) {
      const shade = 0.78 + rand() * 0.3;
      const byY = new Map(column.blocks.map((block) => [block.y, block.id]));
      let y = column.minY;
      while (y <= column.maxY) {
        const height = Math.min(1 + Math.floor(rand() * 2), column.maxY - y + 1);
        const id = byY.get(y + height - 1) ?? byY.get(y) ?? 3;
        const mesh = new THREE.Mesh(chunkGeometry, chunkMaterial(BLOCKS[id].color, shade));
        mesh.scale.set(0.96, height, 0.96);
        mesh.position.set(column.x + 0.5, y + height / 2, column.z + 0.5);
        chunkGroup.add(mesh);
        const angle = Math.atan2(column.z + 0.5, column.x + 0.5);
        chunks.push({
          mesh,
          vx: Math.cos(angle) * (1 + rand() * 2.5),
          vy: -2.5 - rand() * 3.5,
          vz: Math.sin(angle) * (1 + rand() * 2.5),
          spin: (rand() - 0.5) * 1.6,
          spinX: (rand() - 0.5) * 0.9,
          life: 5 + rand() * 2,
          age: 0,
          height,
        });
        y += height;
        if (chunks.length > 320) break;
      }
      if (chunks.length > 320) break;
    }
  }

  function stepEffects(dt) {
    for (let i = chunks.length - 1; i >= 0; i -= 1) {
      const c = chunks[i];
      c.age += dt;
      c.vy -= 17 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.z += c.spin * dt;
      c.mesh.rotation.x += c.spinX * dt;
      if (c.age > c.life - 1.2) {
        const fade = Math.max(0.001, 1 - (c.age - (c.life - 1.2)) / 1.2);
        c.mesh.scale.set(0.96 * fade, c.height * fade, 0.96 * fade);
      }
      if (c.age > c.life || c.mesh.position.y < -60) {
        chunkGroup.remove(c.mesh);
        chunks.splice(i, 1);
      }
    }
    for (const puff of clouds.userData.puffs) {
      puff.position.x += puff.userData.drift * dt;
      if (puff.position.x > 200) puff.position.x = -200;
    }
  }

  function draw(view, dt = 0) {
    stepEffects(dt);
    if (view.mode === 'orbit') {
      camera.position.set(view.orbit.x, view.orbit.y, view.orbit.z);
      camera.lookAt(view.orbit.tx ?? 0, view.orbit.ty ?? 4, view.orbit.tz ?? 0);
    } else {
      const p = view.player;
      camera.position.set(p.x, p.y + PLAYER.eye, p.z);
      camera.rotation.y = view.yaw;
      camera.rotation.x = view.pitch;
      camera.rotation.z = 0;
    }
    renderer.render(scene, camera);
  }

  function resize(width, height) {
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }

  resize(window.innerWidth, window.innerHeight);
  return { renderer, scene, camera, rebuild, setTarget, spawnCollapse, stepEffects, draw, resize, chunks };
}
