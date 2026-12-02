/**
 * 极简音效：全部用 WebAudio 振荡器合成，不依赖任何音频文件。
 * 首次交互后才创建 AudioContext（浏览器自动播放策略要求）。
 */

let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function unlockAudio() {
  ac();
}

export function setMuted(v) {
  muted = !!v;
}

export function isMuted() {
  return muted;
}

function tone(freq, duration, type = 'square', gain = 0.05, delay = 0) {
  const c = ac();
  if (!c || muted) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export const sfx = {
  ui() {
    tone(660, 0.06, 'square', 0.035);
  },
  confirm() {
    tone(520, 0.07, 'square', 0.04);
    tone(780, 0.09, 'square', 0.035, 0.07);
  },
  correct() {
    tone(659, 0.09, 'triangle', 0.06);
    tone(880, 0.12, 'triangle', 0.055, 0.09);
    tone(1175, 0.16, 'triangle', 0.05, 0.19);
  },
  wrong() {
    tone(220, 0.16, 'sawtooth', 0.045);
    tone(165, 0.22, 'sawtooth', 0.04, 0.13);
  },
  hit() {
    tone(320, 0.08, 'square', 0.05);
    tone(180, 0.12, 'square', 0.045, 0.06);
  },
  heal() {
    tone(523, 0.1, 'sine', 0.055);
    tone(784, 0.14, 'sine', 0.05, 0.1);
  },
  levelup() {
    tone(523, 0.1, 'triangle', 0.05);
    tone(659, 0.1, 'triangle', 0.05, 0.1);
    tone(784, 0.12, 'triangle', 0.05, 0.2);
    tone(1047, 0.2, 'triangle', 0.05, 0.32);
  },
  victory() {
    tone(523, 0.12, 'triangle', 0.05);
    tone(659, 0.12, 'triangle', 0.05, 0.12);
    tone(784, 0.12, 'triangle', 0.05, 0.24);
    tone(1047, 0.3, 'triangle', 0.05, 0.36);
  },
  defeat() {
    tone(392, 0.2, 'sine', 0.05);
    tone(330, 0.22, 'sine', 0.05, 0.2);
    tone(262, 0.36, 'sine', 0.05, 0.42);
  },
  encounter() {
    tone(440, 0.08, 'square', 0.045);
    tone(330, 0.1, 'square', 0.045, 0.09);
    tone(294, 0.14, 'square', 0.045, 0.2);
  },
};
