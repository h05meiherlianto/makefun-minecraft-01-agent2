// Keyboard and mouse for a desktop browser: pointer-locked look, WASD movement, jump, sprint,
// hotbar keys and wheel, and the two mining clicks. Reads into a small snapshot each frame.
import { PLAYER } from './config.js';

const MOVE_KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  const clicks = { dig: false, place: false };
  let slot = -1;
  let restart = false;
  let locked = false;
  const look = { yaw: 0, pitch: -0.12 };

  const onKeyDown = (event) => {
    if (event.code === 'Tab') event.preventDefault();
    held.add(event.code);
    if (/^Digit[1-9]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    if (event.code === 'KeyR') restart = true;
    if (event.code === 'Space') event.preventDefault();
  };
  const onKeyUp = (event) => held.delete(event.code);
  const onBlur = () => held.clear();
  const onMouseMove = (event) => {
    if (!locked) return;
    look.yaw -= event.movementX * PLAYER.mouseSensitivity;
    look.pitch -= event.movementY * PLAYER.mouseSensitivity;
    look.pitch = Math.max(-1.52, Math.min(1.52, look.pitch));
  };
  const onMouseDown = (event) => {
    if (!locked) return;
    if (event.button === 0) clicks.dig = true;
    if (event.button === 2) clicks.place = true;
  };
  const onWheel = (event) => {
    if (!locked) return;
    event.preventDefault();
    slot = slot < 0 ? 0 : slot;
    slot = (slot + (event.deltaY > 0 ? 1 : -1) + 5) % 5;
  };
  const onContextMenu = (event) => event.preventDefault();
  const onLockChange = () => {
    locked = document.pointerLockElement === canvas;
    if (!locked) held.clear();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('contextmenu', onContextMenu);
  document.addEventListener('pointerlockchange', onLockChange);
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0 && !locked) canvas.requestPointerLock?.();
  });

  function lock() {
    try {
      const result = canvas.requestPointerLock?.();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
      // Pointer lock can be refused; the pause screen offers the way back in.
    }
  }

  function unlock() {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }

  function wish() {
    let right = 0;
    let forward = 0;
    for (const code of held) {
      const dir = MOVE_KEYS[code];
      if (!dir) continue;
      right += dir[0];
      forward += dir[1];
    }
    right = Math.max(-1, Math.min(1, right));
    forward = Math.max(-1, Math.min(1, forward));
    if (right === 0 && forward === 0) return { x: 0, z: 0 };
    const sin = Math.sin(look.yaw);
    const cos = Math.cos(look.yaw);
    const x = right * cos - forward * sin;
    const z = right * -sin - forward * cos;
    return { x, z };
  }

  function takeClicks() {
    const out = { dig: clicks.dig, place: clicks.place };
    clicks.dig = false;
    clicks.place = false;
    return out;
  }

  function takeSlot() {
    const value = slot;
    slot = -1;
    return value;
  }

  function takeRestart() {
    const value = restart;
    restart = false;
    return value;
  }

  return {
    look,
    lock,
    unlock,
    wish,
    takeClicks,
    takeSlot,
    takeRestart,
    jump: () => held.has('Space'),
    sprint: () => held.has('ShiftLeft') || held.has('ShiftRight'),
    isLocked: () => locked,
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onLockChange);
    },
  };
}
