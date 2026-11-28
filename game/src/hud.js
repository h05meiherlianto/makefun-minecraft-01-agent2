// The heads-up display and the three full screens (title, paused, end) as plain DOM over the
// canvas: sunstones, the collapse countdown, the carried blocks, score, and the restart button.
import { BLOCKS, COLLAPSE_INTERVAL, COLLAPSE_WARN, HOTBAR, SUNSTONES_TOTAL } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const hex = (value) => `#${value.toString(16).padStart(6, '0')}`;

export function createHud({ onPlay, onResume, onRestart }) {
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('overlay');
  const title = document.getElementById('screen-title');
  const pause = document.getElementById('screen-pause');
  const end = document.getElementById('screen-end');
  const sunCount = document.getElementById('sun-count');
  const timerValue = document.getElementById('timer-value');
  const timerFill = document.getElementById('timer-fill');
  const timerPanel = document.getElementById('timer-panel');
  const scoreValue = document.getElementById('score-value');
  const message = document.getElementById('message');
  const vignette = document.getElementById('vignette');
  const hotbar = document.getElementById('hotbar');
  const bestTitle = document.getElementById('best-title');
  const endTitle = document.getElementById('end-title');
  const endKicker = document.getElementById('end-kicker');
  const endReason = document.getElementById('end-reason');
  const endSun = document.getElementById('end-sun');
  const endTime = document.getElementById('end-time');
  const endScore = document.getElementById('end-score');
  const endBest = document.getElementById('end-best');
  const slots = [];
  let lastMode = null;
  let lastSun = -1;
  let lastScore = -1;
  let lastSlot = -1;
  let flashTimer = 0;

  HOTBAR.forEach((id, index) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `
      <span class="slot-key">${index + 1}</span>
      <span class="slot-block" style="background:${hex(BLOCKS[id].color)}"></span>
      <span class="slot-name">${BLOCKS[id].name}</span>
      <span class="slot-count">0</span>
    `;
    hotbar.appendChild(slot);
    slots.push(slot);
  });

  document.getElementById('play-button').addEventListener('click', onPlay);
  document.getElementById('resume-button').addEventListener('click', onResume);
  document.getElementById('restart-button').addEventListener('click', onRestart);
  document.getElementById('retry-button').addEventListener('click', onRestart);

  function showScreen(which) {
    overlay.classList.toggle('visible', which !== null);
    title.classList.toggle('visible', which === 'title');
    pause.classList.toggle('visible', which === 'pause');
    end.classList.toggle('visible', which === 'end');
    hud.classList.toggle('visible', which !== 'title');
  }

  function flash(kind) {
    vignette.className = `flash-${kind}`;
    window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => {
      vignette.className = '';
    }, 700);
  }

  function update(game) {
    const { run } = game;
    if (run.mode === MODE_TITLE) {
      showScreen('title');
      hud.classList.remove('visible');
      bestTitle.textContent = run.best > 0 ? String(run.best) : '—';
      lastMode = run.mode;
      return;
    }
    if (run.mode === MODE_PAUSED) {
      showScreen('pause');
      lastMode = run.mode;
      return;
    }
    if (run.mode === MODE_WON || run.mode === MODE_LOST) {
      if (lastMode !== run.mode) {
        showScreen('end');
        const won = run.mode === MODE_WON;
        end.classList.toggle('won', won);
        endKicker.textContent = won ? 'THE SKY IS YOURS' : 'THE SKY TAKES IT BACK';
        endTitle.textContent = won ? 'Isle Secured' : 'The Isle Fell';
        endReason.textContent = run.reason;
        endSun.textContent = `${run.sunstones} / ${SUNSTONES_TOTAL}`;
        endTime.textContent = `${Math.floor(run.time)}s`;
        endScore.textContent = String(run.score);
        endBest.textContent = run.best > 0 ? String(run.best) : String(run.score);
      }
      hud.classList.add('visible');
      lastMode = run.mode;
      return;
    }
    if (run.mode === MODE_PLAY) {
      showScreen(null);
      lastMode = run.mode;
      if (sunCount.textContent !== `${run.sunstones}`) sunCount.textContent = String(run.sunstones);
      const seconds = Math.max(0, Math.ceil(run.nextCollapse));
      timerValue.textContent = `${seconds}s`;
      timerFill.style.width = `${Math.max(0, Math.min(1, run.nextCollapse / COLLAPSE_INTERVAL)) * 100}%`;
      const warn = run.nextCollapse <= COLLAPSE_WARN;
      timerPanel.classList.toggle('warn', warn);
      const score = game.scoreNow();
      if (score !== lastScore) {
        scoreValue.textContent = String(score);
        lastScore = score;
      }
      if (run.slot !== lastSlot) {
        slots.forEach((slot, index) => slot.classList.toggle('selected', index === run.slot));
        lastSlot = run.slot;
      }
      HOTBAR.forEach((id, index) => {
        const count = run.carried[id] ?? 0;
        const el = slots[index].querySelector('.slot-count');
        if (el.textContent !== String(count)) el.textContent = String(count);
        slots[index].classList.toggle('empty', count === 0);
      });
      if (lastSun !== run.sunstones) lastSun = run.sunstones;
      if (run.messageTime > 0 && run.message) {
        message.textContent = run.message;
        message.classList.add('visible');
      } else {
        message.classList.remove('visible');
      }
    }
  }

  return { update, flash };
}
