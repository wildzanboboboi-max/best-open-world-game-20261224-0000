// Synthesised sound only: a soft pluck for pickups, a two-note bell for a
// delivery, a low thock for bumping a tree, and a quiet wind-and-birds bed
// made from filtered noise. Nothing loads; the context starts on first input.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  coin() { tone(1180, 0.14, 'sine', 0.06, 1760); },
  herb() { tone(660, 0.18, 'triangle', 0.07, 880); },
  well() { tone(520, 0.4, 'sine', 0.08, 390); setTimeout(() => tone(780, 0.35, 'sine', 0.05), 120); },
  bell() { tone(880, 0.7, 'sine', 0.1); setTimeout(() => tone(1318, 0.9, 'sine', 0.08), 160); },
  bump() { tone(120, 0.1, 'square', 0.04, 80); },
  engine(on) { if (on) tone(90, 0.35, 'sawtooth', 0.035, 160); else tone(160, 0.3, 'sawtooth', 0.03, 70); },
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.55, 'triangle', 0.09), i * 170)); },
};
