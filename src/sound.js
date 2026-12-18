/*
 * Small sound effects, made on the fly with Web Audio: no sound files to load.
 * Every function does nothing outside a browser, before the first tap, or when sound is off.
 */
let ctx = null;
let noise = null; // plain white noise
let paper = null; // crinkly noise: white noise in tiny grains of uneven loudness, like paper fibres
let on = true;
const last = {};

export function setSound(value) { on = !!value; }

function audio() {
  if (!on || typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    const n = ctx.sampleRate;
    noise = ctx.createBuffer(1, n, n);
    paper = ctx.createBuffer(1, n, n);
    const white = noise.getChannelData(0);
    const crinkle = paper.getChannelData(0);
    const grain = Math.round(n / 1500);
    let level = 0;
    for (let i = 0; i < n; i++) {
      white[i] = Math.random() * 2 - 1;
      if (i % grain === 0) level = Math.random() ** 3;
      crinkle[i] = white[i] * (0.25 + level);
    }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Skip a sound asked for again within `gap` ms, so instant dealing doesn't roar.
function often(name, gap) {
  const now = Date.now();
  if (now - (last[name] || 0) < gap) return true;
  last[name] = now;
  return false;
}

function envelope(a, t, peak, length, attack = 0.004, out = a.destination) {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  g.connect(out);
  return g;
}

/*
 * One burst of filtered noise. `from` and `to` sweep the filter, which is what makes
 * a card sliding off the deck sound like paper moving rather than a hiss.
 */
function burst(a, t, { buffer = paper, type = 'bandpass', from = 3000, to = from, q = 0.7, peak = 0.3, length = 0.08, attack = 0.004, pan = 0 }) {
  const src = a.createBufferSource();
  src.buffer = buffer;
  const f = a.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  if (to !== from) f.frequency.exponentialRampToValueAtTime(to, t + length);
  let out = a.destination;
  if (pan && a.createStereoPanner) {
    const p = a.createStereoPanner();
    p.pan.value = pan;
    p.connect(out);
    out = p;
  }
  src.connect(f).connect(envelope(a, t, peak, length, attack, out));
  src.start(t, Math.random() * Math.max(0, buffer.duration - length - 0.05), length + 0.03);
}

// A card landing: a papery slide, the crisp edge, then a soft thump on the felt.
function cardDown(a, t, { slide = 0.07, peak = 1, pan = 0 } = {}) {
  const v = 0.85 + Math.random() * 0.3;
  burst(a, t, { from: 5500 * v, to: 1800 * v, q: 0.6, peak: 0.22 * peak, length: slide, attack: 0.012, pan });
  burst(a, t + slide * 0.8, { buffer: noise, type: 'highpass', from: 2800 * v, q: 0.5, peak: 0.3 * peak, length: 0.018, attack: 0.001, pan });
  burst(a, t + slide * 0.8, { buffer: noise, type: 'lowpass', from: 260, q: 0.9, peak: 0.35 * peak, length: 0.05, attack: 0.002, pan });
}

function tone(a, t, freq, { type = 'sine', peak = 0.15, length = 0.25 } = {}) {
  const o = a.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.connect(envelope(a, t, peak, length));
  o.start(t);
  o.stop(t + length + 0.02);
}

export const sound = {
  click() {
    const a = audio();
    if (!a || often('click', 40)) return;
    tone(a, a.currentTime, 1400, { type: 'triangle', peak: 0.06, length: 0.035 });
  },
  card() {
    const a = audio();
    if (!a || often('card', 70)) return;
    cardDown(a, a.currentTime, { pan: (Math.random() - 0.5) * 0.3 });
  },
  flip() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    // Lift the corner, then the card snaps over and lands face up.
    burst(a, t, { from: 1800, to: 3500, q: 0.8, peak: 0.12, length: 0.06, attack: 0.02 });
    cardDown(a, t + 0.06, { slide: 0.04, peak: 0.8 });
  },
  shuffle() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    // The riffle: cards from two halves flick past the thumbs, fast in the middle, slowing at the end.
    let at = t + 0.04;
    for (let i = 0; i < 46; i++) {
      const slow = i > 36 ? (i - 36) * 0.004 : 0;
      at += 0.011 + Math.random() * 0.007 + slow;
      burst(a, at, { buffer: noise, type: 'bandpass', from: 3500 + Math.random() * 4000, q: 1.4, peak: 0.1 + Math.random() * 0.12, length: 0.007 + Math.random() * 0.006, attack: 0.001, pan: i % 2 ? 0.35 : -0.35 });
    }
    // Paper rustle under the flicks.
    burst(a, t, { from: 4200, to: 2600, q: 0.5, peak: 0.06, length: at - t + 0.05, attack: 0.08 });
    // The bridge: the cards cascade back together.
    burst(a, at + 0.06, { from: 6500, to: 1400, q: 0.6, peak: 0.16, length: 0.24, attack: 0.03 });
    // Square the deck: two light taps on the felt.
    const sq = at + 0.36;
    for (const d of [0, 0.11]) burst(a, sq + d, { buffer: noise, type: 'lowpass', from: 320, q: 1, peak: 0.3, length: 0.05, attack: 0.002 });
    burst(a, sq + 0.11, { buffer: noise, type: 'highpass', from: 2500, peak: 0.12, length: 0.015, attack: 0.001 });
  },
  chip() {
    const a = audio();
    if (!a || often('chip', 60)) return;
    const t = a.currentTime;
    tone(a, t, 2400, { type: 'triangle', peak: 0.07, length: 0.05 });
    tone(a, t + 0.045, 3100, { type: 'triangle', peak: 0.05, length: 0.06 });
  },
  win() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => tone(a, t + i * 0.09, f, { peak: 0.11, length: 0.35 }));
  },
  lose() {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    tone(a, t, 330, { type: 'triangle', peak: 0.09, length: 0.22 });
    tone(a, t + 0.14, 247, { type: 'triangle', peak: 0.09, length: 0.34 });
  },
  push() {
    const a = audio();
    if (!a) return;
    tone(a, a.currentTime, 440, { type: 'triangle', peak: 0.08, length: 0.25 });
  },
};

// One listener for every button and link in the app, so new controls click too.
export function listenForClicks(root = document) {
  root.addEventListener('click', (e) => {
    const el = e.target.closest?.('button, a[href], [role="button"], input[type="checkbox"], input[type="radio"], select');
    if (el && !el.disabled && !el.closest('[data-silent]')) sound.click();
  }, true);
}
