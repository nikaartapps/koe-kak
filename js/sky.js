// Погода тонкими линиями на фоне. Рисует 30 раз в секунду и только когда есть что рисовать.
const cv = document.getElementById('sky'), g = cv.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// band: полоса экрана, где видна погода, чтобы линии не перечёркивали текст
let kind = 'clear', moon = false, W = 0, H = 0, band = null, bits = [], last = 0, t = 0, raf = 0;
const R = (a, b) => a + Math.random() * (b - a);
const N = { wind: 9, storm: 16, fog: 13, rain: 80, thunder: 60, ice: 46, heat: 14 };
function fit() {
  const d = Math.min(devicePixelRatio || 1, 2); const r = band?.() || [0, 0]; W = innerWidth; H = Math.max(0, r[1] - r[0]); cv.style.top = r[0] + 'px'; cv.style.height = H + 'px'; cv.width = W * d; cv.height = Math.max(1, H * d); g.setTransform(d, 0, 0, d, 0, 0); seed(); draw();
}
function seed() {
  const n = Math.round((N[kind] || 0) * Math.min(1, W / 1100 + .25));
  bits = [...Array(n)].map(() => ({ x: R(-200, W), y: R(0, H), l: R(.4, 1), s: R(.6, 1.4), p: R(0, 6.28) }));
  if (moon) for (let i = 0; i < 90; i++) bits.push({ star: 1, x: R(0, W), y: R(0, H * .9), l: R(.4, 1.1), p: R(0, 6.28) });
}
const line = (...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
function draw() {
  g.clearRect(0, 0, W, H);
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#000';
  g.strokeStyle = g.fillStyle = ink; g.lineWidth = 1;
  if (moon) { g.globalAlpha = .4; const q = Math.min(W * .16, H * .3); g.beginPath(); g.arc(W * (W > 760 ? .74 : .5), H * .4, q, 0, 7); g.stroke(); g.beginPath(); g.ellipse(W * (W > 760 ? .74 : .5), H * .4, q * .5, q, .4, -1.45, 1.6); g.stroke(); }
  if (kind === 'tornado') {
    g.globalAlpha = .26; const cx = W * (W > 760 ? .74 : .6), top = 6, h = H - 8;
    for (let i = 0; i < 26; i++) { const k = i / 25, w = 10 + (1 - k) ** 1.6 * Math.min(W * .3, 210); g.beginPath(); g.ellipse(cx + Math.sin(t * 2 + k * 5) * 26 * k, top + k * h, w, w * .1 + 2, 0, t * 6 + i, t * 6 + i + 4.6); g.stroke(); }
  }
  if (kind === 'heat') { g.globalAlpha = .4; const q = Math.min(W * .16, H * .3); g.beginPath(); g.arc(W * (W > 760 ? .74 : .5), H * .4, q, 0, 7); g.stroke(); }
  for (const b of bits) {
    if (b.star) { g.globalAlpha = .35 + .3 * Math.sin(t + b.p); g.beginPath(); g.arc(b.x, b.y, b.l, 0, 7); g.fill(); continue; }
    if (kind === 'wind' || kind === 'storm') {
      const d = kind === 'wind' ? 1 : -1, L = 170 * b.l; g.globalAlpha = kind === 'wind' ? .22 : .3; b.x += d * b.s * (kind === 'wind' ? 7 : 14);
      if (b.x > W + 60) b.x = -L - 60; if (b.x < -L - 60) b.x = W + 60;
      g.beginPath(); g.moveTo(b.x, b.y); g.bezierCurveTo(b.x + L * .3, b.y - 9, b.x + L * .6, b.y + 9, b.x + L, b.y); g.stroke();
    } else if (kind === 'fog') {
      g.globalAlpha = .2; b.x += b.s * .5; const L = 420 * b.l; if (b.x > W) b.x = -L; line([b.x, b.y], [b.x + L * .7, b.y]); line([b.x + L * .75, b.y], [b.x + L, b.y]);
    } else if (kind === 'rain' || kind === 'thunder') {
      g.globalAlpha = .24; b.y += 19 * b.s; b.x -= 4 * b.s; if (b.y > H) { b.y = -30; b.x = R(0, W + 160); } line([b.x, b.y], [b.x - 6 * b.l, b.y + 28 * b.l]);
    } else if (kind === 'ice') {
      g.globalAlpha = .4; b.y += .9 * b.s; b.x += Math.sin(t + b.p) * .5; if (b.y > H) b.y = -8;
      for (let i = 0; i < 3; i++) { const a = b.p + i * 1.047, q = 4 * b.l; line([b.x - Math.cos(a) * q, b.y - Math.sin(a) * q], [b.x + Math.cos(a) * q, b.y + Math.sin(a) * q]); }
    } else if (kind === 'heat') {
      g.globalAlpha = .2; b.y -= .8 * b.s; if (b.y < -90) b.y = H; g.beginPath(); for (let i = 0; i <= 14; i++) { const y = b.y + i * 6; g[i ? 'lineTo' : 'moveTo'](b.x + Math.sin(i * .8 + t * 3 + b.p) * 4, y); } g.stroke();
    }
  }
  if (kind === 'thunder' && (still || t % 4.2 < .16)) { g.globalAlpha = .8; let x = W * (.35 + .4 * Math.abs(Math.sin(Math.floor(t / 4.2) * 7))), y = 0; const p = [[x, y]]; while (y < H - 30) p.push([x += Math.sin(y * 3.3) * 34, y += 20 + Math.abs(Math.cos(y)) * 22]); line(...p); }
  g.globalAlpha = 1;
}
function loop(now) { raf = requestAnimationFrame(loop); if (now - last < 32) return; last = now; t += .033; draw(); }
export function setSky(weather = 'clear', cond = 'none', where = null) {
  const mood = cond === 'moon' ? 'moon' : cond === 'blackout' ? 'dark' : weather, root = document.documentElement;
  root.dataset.sky = mood; kind = weather; moon = cond === 'moon';
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim();
  band = where; fit(); cancelAnimationFrame(raf); if (!still && H > 0 && (kind !== 'clear' || moon)) raf = requestAnimationFrame(loop);
}
addEventListener('resize', fit);
new ResizeObserver(() => band && Math.abs((band()[1] - band()[0]) - H) > 2 && fit()).observe(document.getElementById('app'));
