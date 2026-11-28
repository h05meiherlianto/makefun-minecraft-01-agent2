// Small synthesised sounds, built with the Web Audio API from oscillators and noise so the game
// carries no audio files. Everything is best-effort: a browser that blocks audio still plays.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume?.();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      context = new Ctx();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(frequency, duration, { type = 'sine', gain = 0.5, slide = 0, delay = 0 } = {}) {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(24, frequency + slide), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function noise(duration, { gain = 0.6, delay = 0 } = {}) {
    if (!ensure()) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const amp = context.createGain();
    amp.gain.value = gain;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    source.start(start);
  }

  return {
    unlock: ensure,
    dig: () => {
      noise(0.12, { gain: 0.5 });
      tone(150, 0.08, { type: 'triangle', gain: 0.25, slide: -60 });
    },
    place: () => tone(220, 0.1, { type: 'triangle', gain: 0.3, slide: 90 }),
    sunstone: () => {
      tone(660, 0.16, { type: 'sine', gain: 0.4 });
      tone(990, 0.22, { type: 'sine', gain: 0.28, delay: 0.08 });
    },
    collapse: () => {
      noise(0.9, { gain: 0.8 });
      tone(90, 0.7, { type: 'sawtooth', gain: 0.18, slide: -45 });
    },
    win: () => {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.5, { type: 'triangle', gain: 0.3, delay: i * 0.13 }));
    },
    lose: () => {
      [392, 330, 262, 196].forEach((freq, i) => tone(freq, 0.45, { type: 'sawtooth', gain: 0.14, delay: i * 0.14 }));
    },
  };
}
