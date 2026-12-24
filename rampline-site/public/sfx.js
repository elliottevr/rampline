// All sound is synthesised, so there is nothing to download.
let ac, out, nb, md; export function tap() { if (!ac) return null; if (!md) { md = ac.createMediaStreamDestination(); out.connect(md); } return md.stream; }
 export const vol = { v: .6 };
export function wake() { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.connect(c); c.connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state === 'suspended') ac.resume().catch(() => { }); out.gain.value = vol.v; }
const n = (f, q, a, d, type = 'lowpass', f2, at = 0) => { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .02); };
const o = (f, f2, a, d, type = 'sine', at = 0) => { const t = ac.currentTime + at, s = ac.createOscillator(), g = ac.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); s.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(g); g.connect(out); s.start(t); s.stop(t + d + .02); };
const S = {
  ar: k => { n(3200, .6, .5 * k, .12, 'lowpass', 500); o(190, 55, .5 * k, .1, 'triangle'); n(6000, 1, .16 * k, .04, 'highpass'); },
  pump: k => { n(1900, .5, .95 * k, .34, 'lowpass', 160); o(130, 36, .85 * k, .24); n(2600, 2, .22 * k, .06, 'bandpass', 0, .34); n(1700, 2, .26 * k, .07, 'bandpass', 0, .5); },
  sniper: k => { n(5200, .4, .9 * k, .6, 'lowpass', 180); o(240, 34, .8 * k, .3, 'triangle'); n(900, .7, .3 * k, .9, 'lowpass', 90, .06); },
  build: k => { n(900, 3, .5 * k, .07, 'bandpass'); o(250, 120, .3 * k, .07, 'triangle'); n(1300, 4, .36 * k, .06, 'bandpass', 0, .07); o(330, 160, .2 * k, .06, 'triangle', .07); o(900, 1500, .05 * k, .2, 'sine', .02); },
  brk: k => { n(1500, .8, .6 * k, .3, 'bandpass', 300); for (let i = 0; i < 4; i++) n(700 + Math.random() * 1500, 5, .35 * k, .05, 'bandpass', 0, i * .045); },
  thud: k => { n(700, 2, .35 * k, .06, 'bandpass'); }, hit: () => { o(1250, 900, .22, .07, 'square'); }, head: () => { o(1900, 1500, .24, .08, 'square'); o(2600, 2400, .18, .16, 'sine', .03); }, shield: () => { o(700, 1500, .25, .12, 'triangle'); },
  crack: () => { for (let i = 0; i < 5; i++) o(1800 + Math.random() * 2600, 900, .14, .09, 'triangle', i * .02); n(5000, 1, .3, .2, 'highpass'); }, hurt: () => { o(170, 80, .5, .13, 'sawtooth'); n(600, 1, .3, .1); },
  step: k => { n(420 + Math.random() * 160, 1.3, .2 * k, .07, 'bandpass'); }, jump: k => { n(520, 1, .16 * k, .12, 'bandpass', 900); }, land: k => { n(260, 1, .5 * k, .13, 'lowpass', 90); },
  reload: () => { n(2300, 4, .22, .05, 'bandpass'); n(1500, 4, .3, .05, 'bandpass', 0, .16); }, edit: () => { o(700, 1150, .1, .06, 'sine'); }, swap: () => { n(1900, 3, .16, .05, 'bandpass'); }, dry: () => { n(2500, 6, .2, .03, 'bandpass'); }, beep: () => { o(660, 660, .2, .12, 'triangle'); }, go: () => { o(990, 990, .28, .35, 'triangle'); },
  sizzle: k => { n(5200, .8, .4 * k, .45, 'highpass'); o(300, 900, .2 * k, .2, 'triangle'); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => o(f, f, .22, .3, 'triangle', i * .1)), lose: () => [392, 330, 262].forEach((f, i) => o(f, f, .22, .3, 'triangle', i * .14)),
};
export function play(name, k = 1) { if (!ac || ac.state !== 'running' || k < .02) return; try { S[name]?.(k); } catch { } }
