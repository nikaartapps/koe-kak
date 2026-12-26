// Короткие звуки без файлов: всё синтезируется на месте.
let ac, on = localStorage.getItem('kk-sound') !== '0';
export const soundOn = () => on;
export const toggleSound = () => { on = !on; localStorage.setItem('kk-sound', on ? '1' : '0'); if (on) note(4); };
const SCALE = [0, 2, 4, 7, 9];
const hz = n => 220 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
function tone(f, t = 0, len = .35, type = 'triangle', vol = .12, to) {
  if (!on) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + len);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .006); g.gain.exponentialRampToValueAtTime(.0001, s + len);
    o.connect(g).connect(ac.destination); o.start(s); o.stop(s + len + .02);
  } catch { /* звук не важнее игры */ }
}
export const note = (n, t = 0) => { tone(hz(n), t); tone(hz(n) * 2.76, t, .08, 'sine', .04); };
export const click = () => tone(900, 0, .04, 'square', .025);
export const put = () => tone(190, 0, .09, 'triangle', .16, 90);
export const jam = () => tone(95, 0, .16, 'sawtooth', .05, 60);
export const win = () => [0, 2, 4, 5, 7, 10].forEach((n, i) => note(n + 2, i * .08));
export const lose = () => [5, 3, 1, 0].forEach((n, i) => tone(hz(n) / 2, i * .16, .4));
export const hit = e => tone(130 - Math.min(80, e / 6), 0, .06 + Math.min(.2, e / 1500), 'triangle', Math.min(.2, .03 + e / 1400), 40);
export const fire = k => k === 'petarda' ? tone(160, 0, .3, 'sawtooth', .14, 30) : k === 'raketa' ? tone(90, 0, 1.4, 'sawtooth', .05, 220) : k === 'pruzhina' ? tone(200, 0, .25, 'triangle', .14, 720) : click();
