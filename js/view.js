// Рисует детали, верстак и мир тонкими линиями на холсте. Единица рисунка: метр, толщина линий постоянна в пикселях.
import { PARTS } from './data.js';
import { dirOf, isRotor, isBelt, isFrame, cellsOf, armEnd, blueprint, attached, balance, idle } from './sim.js';
const T = Math.PI * 2; let C = { ink: '#14181b', bg: '#e9edef', tape: '#1746d1', soft: '#5b656b', line: '#0003' };
export function colours() { const s = getComputedStyle(document.documentElement), v = k => s.getPropertyValue(k).trim(); C = { ink: v('--ink'), bg: v('--bg'), tape: v('--tape'), soft: v('--soft'), line: v('--line') }; }
const path = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (close) g.closePath(); };
const ring = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, T); if (fill) { g.save(); g.fillStyle = C.bg; g.globalAlpha *= fill === true ? 1 : fill; g.fill(); g.restore(); } g.stroke(); };
const line = (g, ...a) => { g.beginPath(); for (let i = 0; i < a.length; i += 4) { g.moveTo(a[i], a[i + 1]); g.lineTo(a[i + 2], a[i + 3]); } g.stroke(); };
const rect = (g, x, y, w, h, fill = true) => { g.beginPath(); g.rect(x, y, w, h); if (fill) { g.fillStyle = C.bg; g.fill(); } g.stroke(); };
const dot = (g, x, y, r = .035) => { g.beginPath(); g.arc(x, y, r, 0, T); g.fillStyle = g.strokeStyle; g.fill(); };
const spokes = (g, r0, r1, n) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i * T / n; g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); } g.stroke(); };
function gear(g, R, n, phase = 0) { const p = [], s = T / n, h = .075; for (let i = 0; i < n; i++) { const a = i * s + phase; for (const [k, r] of [[-.29, R - h], [-.17, R + h], [.17, R + h], [.29, R - h]]) p.push([Math.cos(a + k * s) * r, Math.sin(a + k * s) * r]); } path(g, p, true); g.save(); g.fillStyle = C.bg; g.globalAlpha *= .82; g.fill(); g.restore(); g.stroke(); }
const TEETH = { shest: 10, shest2: 30 };
const face = (g, x, y) => { dot(g, x, y - .02); dot(g, x + .16, y - .02); };
// каждая функция рисует деталь вокруг начала координат; o: { t, on, fired, burn, spin }
const ART = {
  palka(g) { g.save(); g.rotate(-.785); rect(g, -.56, -.05, 1.12, .1); g.restore(); g.save(); g.rotate(.785); rect(g, -.56, -.05, 1.12, .1); g.restore(); path(g, [[-.42, -.42], [.42, -.42], [.42, .42], [-.42, .42]], true); g.stroke(); },
  korobka(g) { rect(g, -.42, -.42, .84, .84); line(g, -.42, -.16, .42, -.16, -.42, .14, .42, .14, -.24, -.42, -.24, .42, .24, -.42, .24, .42); },
  kirpich(g) { rect(g, -.42, -.42, .84, .84); line(g, -.42, -.14, .42, -.14, -.42, .14, .42, .14, 0, -.42, 0, -.14, -.2, -.14, -.2, .14, .2, -.14, .2, .14, 0, .14, 0, .42); },
  rezinka(g, o) { rect(g, -.42, -.42, .84, .84); const n = o.on ? 3 + 3 * Math.max(0, 1 - (o.spent || 0) / 5) : 6; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(0, 0, .34, .1 + i * .045, i * .5 + (o.on ? (o.spin || 0) : 0), 0, T); g.stroke(); } },
  homyak(g, o) { ring(g, 0, 0, .42, true); g.save(); g.rotate(o.spin || 0); spokes(g, .35, .42, 12); g.restore(); const b = o.on ? Math.sin((o.t || 0) * 30) * .02 : 0; g.beginPath(); g.moveTo(-.24, .2 + b); g.bezierCurveTo(-.26, -.1, .1, -.16, .24, .06 + b); g.bezierCurveTo(.28, .16, .2, .2, .12, .2 + b); g.closePath(); g.stroke(); ring(g, .06, -.07 + b, .05, true); dot(g, .16, .05 + b, .022); line(g, -.12, .2, -.16, .28, .08, .2, .12, .28); },
  pedali(g, o) { rect(g, -.42, -.42, .84, .84); g.save(); g.rotate(o.spin || 0); ring(g, 0, 0, .22); spokes(g, .06, .22, 5); line(g, 0, 0, .3, -.18, 0, 0, -.3, .18, .22, -.24, .38, -.12, -.38, .12, -.22, .24); g.restore(); },
  motor(g, o) { rect(g, -.42, -.42, .84, .84); line(g, -.42, -.26, .42, -.26); dot(g, -.32, -.34); dot(g, -.22, -.34); rect(g, .1, -.38, .24, .08); g.save(); g.translate(0, .08); ring(g, 0, 0, .3); g.rotate(o.spin || 0); ring(g, 0, 0, .23); spokes(g, .05, .23, 3); g.restore(); },
  koleso(g) { ring(g, 0, 0, .64, .5); ring(g, 0, 0, .54); spokes(g, .1, .54, 7); },
  koleso2(g) { ring(g, 0, 0, 1.14, .5); ring(g, 0, 0, 1.02); spokes(g, .1, 1.02, 12); },
  shest(g, o) { gear(g, .5, TEETH.shest, o.ph); ring(g, 0, 0, .3); spokes(g, .1, .3, 5); },
  shest2(g, o) { gear(g, 1.5, TEETH.shest2, o.ph); ring(g, 0, 0, 1.26); spokes(g, .12, 1.26, 6); },
  shkiv(g) { ring(g, 0, 0, .3, .8); spokes(g, .08, .3, 3); },
  val(g) { path(g, [0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * T / 6) * .16, Math.sin(i * T / 6) * .16]), true); g.fillStyle = C.bg; g.fill(); g.stroke(); },
  plecho(g) { rect(g, -.12, -.06, 2.12, .12); line(g, .2, .06, 1.8, -.06, .2, -.06, 1.8, .06); ring(g, 0, 0, .16, true); },
  reyka(g) { rect(g, -.45, -.12, 2.9, .24); g.beginPath(); for (let x = -.4; x < 2.4; x += .314) { for (const s of [-1, 1]) { g.moveTo(x, s * .12); g.lineTo(x + .07, s * .22); g.lineTo(x + .16, s * .22); g.lineTo(x + .23, s * .12); } } g.stroke(); },
  noga(g) { rect(g, -.05, -.05, .1, .62); g.beginPath(); g.moveTo(-.12, .5); g.lineTo(.08, .5); g.lineTo(.1, .6); g.quadraticCurveTo(.32, .62, .3, .75); g.lineTo(-.12, .75); g.closePath(); g.fillStyle = C.bg; g.fill(); g.stroke(); line(g, -.12, .69, .3, .69); ring(g, 0, 0, .09, true); },
  kvadrat(g) { g.save(); g.globalAlpha *= .55; g.beginPath(); g.rect(-.45, -.45, .9, .9); g.fillStyle = C.bg; g.fill(); g.restore(); rect(g, -.45, -.45, .9, .9, false); rect(g, -.36, -.36, .72, .72, false); line(g, -.36, -.36, -.08, -.08, .36, .36, .08, .08, -.36, .36, -.08, .08, .36, -.36, .08, -.08); ring(g, 0, 0, .1); },
  mahovik(g) { ring(g, 0, 0, .8, .8); ring(g, 0, 0, .56); ring(g, 0, 0, .16); spokes(g, .16, .56, 4); for (let i = 0; i < 8; i++) dot(g, Math.cos(i * T / 8) * .68, Math.sin(i * T / 8) * .68, .03); },
  disk(g) { const p = []; for (let i = 0; i < 22; i++) { const a = i * T / 22; p.push([Math.cos(a) * .66, Math.sin(a) * .66], [Math.cos(a + .06) * .78, Math.sin(a + .06) * .78]); } path(g, p, true); g.save(); g.fillStyle = C.bg; g.globalAlpha *= .8; g.fill(); g.restore(); g.stroke(); ring(g, 0, 0, .24); dot(g, .44, 0); },
  lopasti(g) { for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * T / 3); g.beginPath(); g.moveTo(.06, 0); g.bezierCurveTo(.2, -.24, .56, -.22, .7, -.02); g.bezierCurveTo(.5, .08, .2, .1, .06, 0); g.fillStyle = C.bg; g.fill(); g.stroke(); g.restore(); } ring(g, 0, 0, .1, true); },
  pruzhina(g, o) { const h = o.fired ? 1.1 : .5; line(g, -.38, .42, .38, .42, -.38, .42 - h - .2, .38, .42 - h - .2); g.beginPath(); g.moveTo(0, .42); for (let i = 0; i < 6; i++) g.lineTo(i % 2 ? -.3 : .3, .42 - (i + .5) / 6 * (h + .2)); g.lineTo(0, .42 - h - .2); g.stroke(); },
  lyzhi(g) { line(g, -.3, -.3, -.3, .5, .3, -.3, .3, .5, -.42, -.3, .42, -.3); g.beginPath(); g.moveTo(-.55, .56); g.lineTo(.5, .56); g.quadraticCurveTo(.68, .54, .74, .3); g.moveTo(-.55, .56); g.lineTo(-.55, .5); g.lineTo(.48, .5); g.stroke(); },
  lom(g) { path(g, [[-.42, -.13], [.45, -.13], [.95, 0], [.45, .13], [-.42, .13]], true); g.fillStyle = C.bg; g.fill(); g.stroke(); line(g, .45, -.13, .45, .13, -.42, 0, .95, 0); },
  raketa(g, o) { path(g, [[-.2, .3], [-.2, -.16], [0, -.5], [.2, -.16], [.2, .3]], true); g.fillStyle = C.bg; g.fill(); g.stroke(); line(g, -.2, 0, -.4, .4, -.4, .4, -.2, .3, .2, 0, .4, .4, .4, .4, .2, .3, -.2, -.1, .2, -.1); if (o.burn) { g.beginPath(); for (let i = -2; i < 3; i++) { g.moveTo(i * .07, .34); g.lineTo(i * .12, .6 + Math.random() * .7); } g.stroke(); } },
  petarda(g) { g.save(); g.rotate(.3); rect(g, -.16, -.24, .32, .62); line(g, -.16, -.12, .16, -.12, -.16, .26, .16, .26, -.16, .18, .16, 0); g.restore(); g.beginPath(); g.moveTo(.08, -.26); g.quadraticCurveTo(.12, -.44, .28, -.4); g.stroke(); g.save(); g.translate(.32, -.4); spokes(g, .03, .09, 7); g.restore(); },
  shar(g) { g.beginPath(); g.ellipse(0, -.06, .36, .42, 0, 0, T); g.fillStyle = C.bg; g.fill(); g.stroke(); path(g, [[0, .36], [-.06, .44], [.06, .44]], true); g.stroke(); g.beginPath(); g.arc(-.04, -.1, .24, 3.3, 4.4); g.stroke(); },
  parashut(g, o) { if (!o.fired) { rect(g, -.36, -.2, .72, .56); line(g, -.36, 0, .36, 0, -.14, -.2, -.14, .36, .14, -.2, .14, .36); g.beginPath(); g.arc(0, -.2, .14, Math.PI, 0); g.stroke(); return; } rect(g, -.2, -.1, .4, .3); g.beginPath(); g.moveTo(-1.5, -1.9); g.bezierCurveTo(-1.4, -3.3, 1.4, -3.3, 1.5, -1.9); for (let i = 0; i < 4; i++) g.quadraticCurveTo(1.5 - .375 - i * .75, -2.15, .75 - i * .75, -1.9); g.fillStyle = C.bg; g.fill(); g.stroke(); line(g, -1.5, -1.9, 0, -.1, -.75, -1.9, 0, -.1, .75, -1.9, 0, -.1, 1.5, -1.9, 0, -.1, 0, -1.9, 0, -.1); },
  izolenta(g) { g.save(); g.strokeStyle = C.tape; ring(g, 0, 0, .4, true); ring(g, 0, 0, .34); ring(g, 0, 0, .28); line(g, 0, -.4, .42, -.4); g.restore(); ring(g, 0, 0, .2); },
  navoz(g) { g.beginPath(); g.moveTo(-.36, .4); g.bezierCurveTo(-.5, .26, -.36, .12, -.24, .14); g.bezierCurveTo(-.32, 0, -.18, -.1, -.08, -.1); g.bezierCurveTo(-.12, -.22, 0, -.28, .04, -.4); g.bezierCurveTo(.06, -.24, .2, -.22, .14, -.08); g.bezierCurveTo(.28, -.08, .32, .04, .26, .14); g.bezierCurveTo(.44, .14, .48, .3, .36, .4); g.closePath(); g.fillStyle = C.bg; g.fill(); g.stroke(); line(g, -.24, .14, .06, .14, -.08, -.1, .1, -.1); },
  kot(g) { g.beginPath(); g.moveTo(-.26, .42); g.bezierCurveTo(-.36, .1, -.2, 0, -.14, -.06); g.bezierCurveTo(-.28, -.14, -.28, -.3, -.24, -.46); g.lineTo(-.1, -.36); g.lineTo(.08, -.36); g.lineTo(.22, -.46); g.bezierCurveTo(.26, -.3, .26, -.14, .12, -.06); g.bezierCurveTo(.26, .06, .3, .2, .26, .42); g.closePath(); g.fillStyle = C.bg; g.fill(); g.stroke(); face(g, -.09, -.2); g.beginPath(); g.moveTo(-.26, .4); g.bezierCurveTo(-.5, .42, -.5, .2, -.42, .12); g.stroke(); },
  foe(g) { rect(g, -.42, -.42, .84, .84); ring(g, -.16, -.08, .1); ring(g, .16, -.08, .1); dot(g, -.18, -.06); dot(g, .14, -.06); line(g, -.2, .2, .2, .2, -.3, -.28, -.08, -.2, .3, -.28, .08, -.2); },
  cargo(g, o) { rect(g, -.42, -.42, .84, .84); g.save(); g.strokeStyle = C.tape; g.lineWidth *= 2.6; if (!o.broken) line(g, -.42, 0, .42, 0, 0, -.42, 0, .42); else line(g, -.42, -.2, -.1, .1, -.1, .1, .1, -.12, .1, -.12, .42, .2); g.restore(); },
};
const BASE = { plecho: 3, lopasti: 1, lom: 1 }; // поворот, при котором рисунок смотрит как в ART
export function art(g, key, o = {}) { g.save(); const p = PARTS[key]; if (p?.turn) { let k = o.rot || 0; if (key === 'plecho') k += 2; if (key === 'reyka') k += 3; g.rotate(k * T / 4); } (ART[key] || ART.korobka)(g, o); g.restore(); }
const arrow = (g, d) => { g.save(); g.strokeStyle = C.tape; g.rotate(Math.atan2(d[1], d[0])); line(g, .56, 0, .82, 0, .82, 0, .73, -.07, .82, 0, .73, .07); g.restore(); };
export const SIZE = { koleso: 1.5, koleso2: 2.5, shest2: 3.3, mahovik: 1.8, disk: 1.75, lopasti: 1.6, plecho: 2.4, reyka: 3.1, remen: 2.1, lom: 1.5, lyzhi: 1.5, shest: 1.25, val: .6, noga: 1.2, kvadrat: 1.15 };
export function icon(cv, key) { colours(); // значок в лотке и на свалке
  const d = Math.min(devicePixelRatio || 1, 3), w = cv.clientWidth || 60, h = cv.clientHeight || 60; cv.width = w * d; cv.height = h * d; const g = cv.getContext('2d'), size = SIZE[key] || 1.08, s = Math.min(w, h) * d / size;
  g.translate(w * d / 2, h * d / 2); g.scale(s, s); g.lineWidth = 1.25 * d / s; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = C.ink;
  if (key === 'remen') { g.translate(-.65, 0); belt(g, 0, 0, 1.3, 0, 0); ART.shkiv(g); g.translate(1.3, 0); ART.shkiv(g); return; }
  if (key === 'plecho') g.translate(1, 0); if (key === 'reyka') g.translate(0, 1); if (key === 'lom') g.translate(-.25, 0); if (key === 'noga') g.translate(-.08, -.33); art(g, key);
}
function belt(g, x, y, x2, y2, run) { const a = Math.atan2(y2 - y, x2 - x), nx = -Math.sin(a) * .3, ny = Math.cos(a) * .3; line(g, x + nx, y + ny, x2 + nx, y2 + ny, x - nx, y - ny, x2 - nx, y2 - ny); g.save(); g.lineWidth *= 3; g.strokeStyle = C.tape; g.setLineDash([.1, .5]); g.lineDashOffset = run * .3; line(g, x + nx, y + ny, x2 + nx, y2 + ny); g.lineDashOffset = -run * .3; line(g, x - nx, y - ny, x2 - nx, y2 - ny); g.restore(); }
const tape = (g, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = C.tape; g.fillRect(-.17, -.045, .34, .09); g.restore(); };

export class View {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.cam = null; this.fit(); }
  fit() { const d = Math.min(devicePixelRatio || 1, 2.5), r = this.cv.getBoundingClientRect(); this.d = d; this.w = r.width; this.h = r.height; this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d); }
  look(x, y, s, k = 1) { const c = this.cam; if (!c || k === 1) this.cam = { x, y, s }; else { c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.s += (s - c.s) * k; } }
  toWorld(cx, cy) { const r = this.cv.getBoundingClientRect(), c = this.cam; return [(cx - r.left - this.w / 2) / c.s + c.x, (cy - r.top - this.h / 2) / c.s + c.y]; }
  begin() { colours(); const g = this.g, c = this.cam, d = this.d; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); const s = c.s * d; g.setTransform(s, 0, 0, s, this.cv.width / 2 - c.x * s, this.cv.height / 2 - c.y * s); this.px = 1 / c.s; g.lineWidth = 1.25 * this.px; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = C.ink; }
  land(m, kind, sim) {
    const g = this.g, P = m.ground, deep = 60; g.save(); path(g, [[P[0][0] - 60, P[0][1]], ...P, [P.at(-1)[0] + 60, P.at(-1)[1]], [P.at(-1)[0] + 60, deep], [P[0][0] - 60, deep]], true); g.fillStyle = C.bg; g.fill(); path(g, P); g.stroke(); g.restore();
    for (const [x, y, w, h] of m.walls) rect(g, x - w / 2, y - h / 2, w, h);
    const flag = ({ x, y }) => { g.save(); line(g, x, y, x, y - 1.9); path(g, [[x, y - 1.9], [x + .7, y - 1.68], [x, y - 1.45]], true); g.fillStyle = C.tape; g.fill(); g.restore(); }; if (m.goal && kind !== 'put') flag(m.goal);
    if (kind === 'put') { g.save(); g.strokeStyle = C.tape; g.setLineDash([.12, .12]); line(g, m.bin.x + .2, -.06, m.bin.x + m.bin.w - .2, -.06); g.restore(); }
    if (kind === 'moon') { for (let y = 3; y <= 18; y += 3) { g.save(); g.strokeStyle = y === 18 ? C.tape : C.line; line(g, m.x0, -y, m.x1, -y); g.restore(); this.text(`${y} м`, m.x0 + .5, -y - .12, C.soft); } }
    if (!sim) { if (m.cabinet) this.cabinet(m.cabinet.x, -m.cabinet.h / 2, 0, m.cabinet); if (m.pole) this.log(m.pole.x, 0, 0, m.pole.w, m.pole.h, true); }
  }
  text(s, x, y, c) { const g = this.g; g.save(); g.fillStyle = c; g.font = `350 ${13 * this.px}px Jost, sans-serif`; g.fillText(s, x, y); g.restore(); }
  cabinet(x, y, a, { w, h }) { const g = this.g; g.save(); g.translate(x, y); g.rotate(a); rect(g, -w / 2, -h / 2, w, h); line(g, 0, -h / 2, 0, h / 2 - .2, -w / 2, h / 2 - .2, w / 2, h / 2 - .2, -.1, -.1, -.1, .15, .1, -.1, .1, .15); g.restore(); }
  log(x, y, a, w, h, foot) { const g = this.g; g.save(); g.translate(x, y); g.rotate(a); if (!foot) g.translate(0, h / 2); rect(g, -w / 2, -h, w, h); g.beginPath(); for (let i = .5; i < h - .1; i += .7) { g.moveTo(-w * .2, -i); g.lineTo(-w * .2, -i - .35); g.moveTo(w * .2, -i - .2); g.lineTo(w * .2, -i - .5); } g.stroke(); g.restore(); }
  half(x, w, h) { const g = this.g; g.save(); g.strokeStyle = C.tape; g.setLineDash([.1, .1]); line(g, x - w * 2, -h / 2, x + w * 2, -h / 2); g.restore(); }
  part(p, x, y, a, o) { const g = this.g; g.save(); g.translate(x, y); g.rotate(a); if (o.dim) g.globalAlpha = .3; art(g, p.key, o); g.restore(); }

  // ——— верстак ———
  bench(list, W, H, m, kind, o) {
    const top = m.start, X = x => x + .5, Y = y => top - y - .72, narrow = this.w < 700, s = Math.min(this.w / (W + (narrow ? .7 : 7)), (this.h - (narrow ? 62 : 74)) / (H + 1.25)); this.look(W / 2, top - H / 2 - .1 - (narrow ? 14 : 20) / s, s, o.snap ? 1 : .2); this.begin();
    const g = this.g; this.land(m, kind); if (m.pole) this.half(m.pole.x, m.pole.w, m.pole.h);
    g.save(); g.fillStyle = C.soft; g.globalAlpha = .55; for (let x = 0; x <= W; x++) for (let y = 0; y <= H; y++) { g.beginPath(); g.arc(x, top - y - .22, 1.3 * this.px, 0, T); g.fill(); } g.restore();
    if (o.cell) { g.save(); g.strokeStyle = C.tape; g.lineWidth *= 1.8; for (const [x, y] of o.cell) { g.beginPath(); g.rect(x + .03, top - y - 1.19, .94, .94); g.stroke(); } g.restore(); }
    const B = blueprint(list), ok = attached(list), dim = p => !ok.has(p) || B.loose.has(p), phase = new Map();
    // зубья сцеплены: каждую следующую шестерню доворачиваем под соседнюю
    for (const q of B.mesh) for (const [a, z] of [[q.a, q.z], [q.z, q.a]]) { const ga = a.rotors.find(r => PARTS[r.key].gear), gz = z.rotors.find(r => PARTS[r.key].gear); if (!ga || !gz) continue; if (!phase.size) phase.set(ga, 0); if (phase.has(ga) && !phase.has(gz)) phase.set(gz, mate(phase.get(ga), TEETH[ga.key], TEETH[gz.key], Math.atan2(-(z.y - a.y), z.x - a.x))); }
    for (const p of list.filter(isFrame)) { this.part(p, X(p.x), Y(p.y), 0, { rot: p.rot, dim: dim(p) || p === o.drag }); }
    for (const l of B.links) if (!l.twin && !l.held && ok.has(l.a)) tape(g, X(l.x + l.dx / 2), Y(l.y + l.dy / 2), l.dx ? 0 : T / 4); else if (l.held) { const e = armEnd(l.a), d = dirOf(l.a), b = l.a.key === 'reyka' ? .5 : .42; tape(g, X(e[0]) - d[0] * b, Y(e[1]) - d[1] * b, d[0] ? 0 : T / 4); }
    for (const p of list.filter(isRotor).sort((a, b) => (PARTS[b.key].R || 0) - (PARTS[a.key].R || 0))) this.part(p, X(p.x), Y(p.y), 0, { rot: p.rot, dim: dim(p) || p === o.drag, ph: phase.get(p) || 0 });
    for (const p of list.filter(isBelt)) { g.save(); if (dim(p)) g.globalAlpha = .3; belt(g, X(p.x), Y(p.y), X(p.x2), Y(p.y2), 0); for (const [x, y] of [[p.x, p.y], [p.x2, p.y2]]) { g.save(); g.translate(X(x), Y(y)); ART.shkiv(g); g.restore(); } g.restore(); }
    for (const p of list) { const d = PARTS[p.key]; if (d?.turn && d.tap || p.key === 'lopasti') { g.save(); g.translate(X(p.x), Y(p.y)); arrow(g, dirOf(p)); g.restore(); } if (p.rev) { g.save(); g.strokeStyle = C.tape; g.lineWidth *= 1.6; const x = X(p.x), y = Y(p.y) - .3; line(g, x + .16, y, x - .16, y, x - .16, y, x - .06, y - .09, x - .16, y, x - .06, y + .09); g.restore(); } if (p.wait) { g.save(); g.fillStyle = C.tape; g.fillRect(X(p.x) + .16, Y(p.y) - .38, .06, .2); g.fillRect(X(p.x) + .28, Y(p.y) - .38, .06, .2); g.restore(); } }
    for (const p of idle(list)) { g.save(); g.strokeStyle = C.tape; g.lineWidth *= 1.6; g.setLineDash([.14, .11]); g.beginPath(); g.arc(X(p.x), Y(p.y), .64, 0, T); g.stroke(); g.restore(); } // сюда просится колесо
    const c = balance(list.filter(p => ok.has(p)), o.cargo); if (c.m && list.length > 1) { const x = c.x, y = top - c.y - .22; g.save(); g.strokeStyle = C.tape; ring(g, x, y, .11, .9); line(g, x - .17, y, x + .17, y, x, y - .17, x, y + .17); g.restore(); }
    this.mini(m, kind, null, o.fog);
  }
  // ——— запуск ———
  world(S, o = {}) {
    const m = S.map, c = S.cargo || S.parts[0], wide = this.w < 700 ? 11.5 : 21, focus = S.pole?.top || S.kind === 'flip' && S.t > 1 ? c : c, up = Math.max(0, m.start - c.wy), s = Math.min(this.w / wide, this.h / Math.min(26, Math.max(6.2, up + 5))), narrow = this.w < 700;
    let x = focus.wx + this.w / s * .14, y = Math.min(m.start - this.h / s * .5 + 1.5, focus.wy + (up > 18 ? 0 : 2)); if (focus.wy > m.start + 1) y = focus.wy - this.h / s * .18; this.look(x, y, s, o.snap ? 1 : .09); this.begin(); const g = this.g;
    if (S.c.weather === 'tornado' && S.air) this.twister(S.twister(), m.start, S.t);
    this.land(m, S.kind, S);
    if (S.pole) { const k = m.pole; if (S.pole.cut) this.log(k.x, 0, 0, k.w, S.pole.cut, true); else { this.log(k.x, 0, 0, k.w, k.h, true); this.half(k.x, k.w, k.h); } }
    for (const p of S.props) { const v = p.b.getPosition(), a = p.b.getAngle(); if (p.kind === 'cabinet') this.cabinet(v.x, v.y, a, p); else if (p.kind === 'box') { g.save(); g.translate(v.x, v.y); g.rotate(a); rect(g, -.45, -.45, .9, .9); line(g, -.45, -.45, .45, .45, .45, -.45, -.45, .45); g.restore(); } else this.log(v.x, v.y, a, p.w, p.h); }
    const F = S.parts.filter(p => !p.d.rotor), Q = S.parts.filter(p => p.d.rotor), st = p => ({ rot: p.rot, t: S.t, on: p.run, fired: p.fired, burn: p.burn, spent: p.spent, broken: p.broken, spin: (S.axles.find(a => a.host === p)?.r.wa || 0) - p.wa, ph: p.ph || 0 });
    if (!S.ph) { S.ph = true; for (const q of S.gears) if (!q.belt) { const a = q.a.all.find(r => r.d.gear), z = q.z.all.find(r => r.d.gear); if (a && z && z.ph === undefined) { a.ph ??= 0; z.ph = mate(a.ph, TEETH[a.key], TEETH[z.key], Math.atan2(z.wy - a.wy, z.wx - a.wx)); } } }
    const flip = p => p.side === 'foe' ? -1 : 1;
    for (const p of F) { if (p.key === 'lom' && p.side === 'foe') { this.part({ key: 'lom' }, p.wx, p.wy, p.wa + Math.PI, {}); continue; } this.part(p, p.wx, p.wy, p.wa, st(p)); }
    const seen = new Set(); for (const p of F) for (const q of p.links) if (!q.d.rotor && !seen.has(q)) { const d = Math.hypot(p.wx - q.wx, p.wy - q.wy), a = Math.atan2(q.wy - p.wy, q.wx - p.wx); if (d < 1.1) tape(g, (p.wx + q.wx) / 2, (p.wy + q.wy) / 2, a); } else seen.add(p);
    for (const p of Q.sort((a, b) => b.d.R - a.d.R)) if (p.key !== 'shkiv') this.part(p, p.wx, p.wy, p.wa, st(p));
    for (const q of S.gears) if (q.belt) belt(g, q.a.r.wx, q.a.r.wy, q.z.r.wx, q.z.r.wy, q.a.r.wa - q.a.host.wa); for (const p of Q) if (p.key === 'shkiv') this.part(p, p.wx, p.wy, p.wa, {});
    for (const k of S.sparks) { const t = (S.t - k.t) / .35, r = Math.min(1.6, .25 + Math.sqrt(k.e) / 14) * (.3 + t); g.save(); g.globalAlpha = 1 - t; g.translate(k.x, k.y); spokes(g, r * .6, r, 9); g.restore(); }
    if (S.c.weather === 'fog') this.fog(c.wx, c.wy, 3.4); if (!o.bare) this.mini(m, S.kind, S, S.c.weather === 'fog');
  }
  twister(x, y, t) { const g = this.g; g.save(); g.globalAlpha = .45; for (let i = 0; i < 22; i++) { const k = i / 21, w = .25 + k ** 1.4 * 2.1; g.beginPath(); g.ellipse(x + Math.sin(t * 2 + k * 5) * .25, y - k * 6.5, w, w * .13 + .02, 0, t * 9 + i, t * 9 + i + 4.6); g.stroke(); } g.restore(); }
  fog(x, y, r) { const g = this.g, q = g.createRadialGradient(x, y, r * .6, x, y, r * 1.5), n = parseInt(C.bg.slice(1), 16), c = `${n >> 16},${n >> 8 & 255},${n & 255}`; q.addColorStop(0, `rgba(${c},0)`); q.addColorStop(1, `rgba(${c},.97)`); g.fillStyle = q; g.fillRect(x - 80, y - 80, 160, 160); }
  // вся трасса одной линией вверху сцены
  mini(m, kind, S, fog) {
    const g = this.g, d = this.d, x0 = m.x0 - 1, x1 = m.x1, W = Math.min(this.w * (this.w < 700 ? .56 : .3), 420), k = W / (x1 - x0), ox = (this.w - W) / 2, oy = (this.w < 700 ? 30 : 36) + (m.high ? 6 : 0), ky = Math.min(k, 26 / 9); g.setTransform(d, 0, 0, d, 0, 0); g.lineWidth = 1; g.save(); const P = (x, y) => [ox + (x - x0) * k, oy + Math.max(-9, Math.min(5, y)) * ky];
    if (fog) { g.restore(); return; } g.strokeStyle = C.soft; path(g, m.ground.filter(p => p[0] >= x0 && p[0] <= x1).map(p => P(...p))); g.stroke(); if (m.cabinet) { const [x, y] = P(m.cabinet.x, 0); g.strokeRect(x - 2, y - 6, 4, 6); } if (m.pole) { const [x, y] = P(m.pole.x, 0); line(g, x, y, x, y - 9); } if (m.bin) { const [x, y] = P(m.bin.x, 0), [z] = P(m.bin.x + m.bin.w, 0); line(g, x, y, x, y - 5, z, y, z, y - 5); }
    g.fillStyle = C.tape; if (m.goal) { const [x, y] = P(m.goal.x, m.goal.y); path(g, [[x, y - 9], [x + 6, y - 6.5], [x, y - 4]], true); g.fill(); g.strokeStyle = C.tape; line(g, x, y, x, y - 9); } const [x, y] = S ? P(S.cargo.wx, S.cargo.wy) : P(2.5, m.start - 1); g.fillRect(x - 2.5, y - 2.5, 5, 5); if (S?.foe) { const [u, v] = P(S.foe.wx, S.foe.wy); g.strokeStyle = C.ink; g.strokeRect(u - 2.5, v - 2.5, 5, 5); } g.restore();
  }
}
// фаза зубьев второй шестерни, чтобы зуб вошёл во впадину первой; a: направление от первой ко второй
function mate(ph, n1, n2, a) { const s1 = T / n1, s2 = T / n2, off = ((a - ph) / s1) % 1; return a + Math.PI + s2 * (.5 + off); }
