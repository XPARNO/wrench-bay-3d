// Synthesised workshop sounds, no audio files.
let ac, noise; export const audio = { muted: false };
export function play(name, d = .85) {
  if (audio.muted) return; try { ac ??= new (self.AudioContext || self.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { return; }
  const t = ac.currentTime; if (!noise) { noise = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate); const a = noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const hit = (at, f, len, v, q = 1.2) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.001, t + at + len); s.connect(b).connect(g).connect(ac.destination); s.start(t + at); s.stop(t + at + len); };
  const hum = (f, end, len, v, type = 'sawtooth') => { const o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(); o.type = type; l.type = 'lowpass'; l.frequency.value = 900; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(end, t + len); g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + len * .7); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(l).connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
  const E = {
    impact() { for (let i = 0; i * .043 < d; i++) hit(i * .043, 950 + (i % 3) * 160, .036, .55); hum(120, 185, d + .06, .06); }, impactIn() { hum(95, 200, d * .55, .05); for (let i = 0; i * .043 < d * .5; i++) hit(d * .5 + i * .043, 1100, .036, .5); hum(180, 150, d, .04); },
    seat() { hit(0, 2600, .025, .3, 5); hit(.03, 900, .03, .2); }, pull() { hit(0, 380, .22, .07, .8); }, click() { hit(0, 3300, .016, .34, 5); }, torque() { hit(0, 2500, .03, .75, 5); hit(.03, 1300, .05, .45); }, tray() { hit(0, 5200, .05, .28, 9); hit(.07, 6100, .07, .18, 9); hit(.12, 4700, .05, .12, 9); },
    creak() { hit(0, 620, .16, .16, 9); hit(.08, 480, .14, .12, 9); }, press() { hit(0, 180, .1, .6); hit(.03, 1400, .05, .3, 3); },
    drip() { for (let i = 0; i < 4; i++) hit(i * .13, 2100 - i * 160, .04, .2, 12); }, pump() { hit(0, 700, .12, .14, .9); hit(.1, 1900, .03, .12, 4); }, gurgle() { for (let i = 0; i < 4; i++) hit(i * .05, 420 + (i * 173 % 300), .06, .16, 7); }, pour() { for (let i = 0; i * .06 < d; i++) hit(i * .06, 620 + (i * 211 % 420), .08, .09, 5); },
    grab() { hit(0, 420, .07, .34); }, slide() { hit(0, 700, .3, .1, .7); }, scrape() { hit(0, 1500, .26, .14, 2); hit(.1, 900, .2, .1, 2); }, stow() { hit(0, 240, .12, .32); }, thud() { hit(0, 130, .14, .7); hit(.02, 900, .05, .25); }, tick() { hit(0, 1800, .02, .14, 4); }, select() { hit(0, 2300, .014, .12, 6); },
    lift() { hum(68, 74, 2.1, .08); hit(2.05, 300, .12, .4); }, latch() { hit(0, 900, .05, .5); hit(.07, 260, .12, .5); }, engine() { for (let i = 0; i < 7; i++) hit(i * .1, 230, .07, .5); hum(44, 33, 2.6, .16); }, cash() { hit(0, 5200, .05, .3, 8); hit(.09, 6800, .12, .3, 8); }, no() { hum(150, 120, .14, .05, 'triangle'); },
  }; E[name]?.();
}
