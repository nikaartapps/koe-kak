// Мир одного запуска: собирает детали в твёрдые тела на Planck.js (Box2D), считает силы, поломки и выполнение задания.
// Ось y смотрит вниз. Единицы настоящие: метры, килограммы, секунды, ньютоны, джоули.
import * as planck from './vendor/planck.mjs';
import { PARTS, TASKS, ROUND } from './data.js';
const { World, Vec2, Box, Circle, Polygon, Chain, RevoluteJoint, PrismaticJoint, GearJoint } = planck;
const CAT = { me: [1, 2], foe: [8, 16] }; // каркас и вращающиеся части; ось проходит сквозь свой каркас
export const STEP = 1 / 60, LIMIT = 30, FLOOR = 0;
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // вверх, вправо, вниз, влево
const SIDE = { plecho: 3, lopasti: 1, lom: 1, noga: 2 }; // куда деталь смотрит без поворота; остальные вверх
export const dirOf = p => DIR[((SIDE[p.key] || 0) + (p.rot || 0)) % 4];
export const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ——— разбор чертежа: кто с кем скреплён, что на какой оси, какие зубья сцеплены (нужно и симуляции, и верстаку) ———
const def = p => PARTS[p.key] || {};
export const isRotor = p => !!def(p).rotor, isBelt = p => !!def(p).belt, isFrame = p => !isRotor(p) && !isBelt(p);
export const cellsOf = p => { if (!def(p).rack) return [[p.x, p.y]]; const [dx, dy] = dirOf(p); return [0, 1, 2].map(i => [p.x + dx * i, p.y - dy * i]); }; // на чертеже y растёт вверх
export const armEnd = p => { const [dx, dy] = dirOf(p), k = def(p).rack ? 3 : 2; return [p.x + dx * k, p.y - dy * k]; };
export function blueprint(parts) {
  const frames = parts.filter(isFrame), rot = parts.filter(isRotor), cell = new Map(); frames.forEach(f => cellsOf(f).forEach(([x, y]) => cell.set(x + ',' + y, f)));
  const at = (x, y) => cell.get(x + ',' + y), spin = new Map(), links = [], held = new Map(), loose = new Set();
  const axle = (x, y, r) => { const h = at(x, y); if (!h || !def(h).host) return null; const k = x + ',' + y; if (!spin.has(k)) spin.set(k, { x, y, host: h, rotors: [] }); if (r) spin.get(k).rotors.push(r); return spin.get(k); };
  for (const r of rot) if (!axle(r.x, r.y, r)) loose.add(r);
  const belts = []; for (const b of parts.filter(isBelt)) { const p = axle(b.x, b.y), q = axle(b.x2, b.y2); if (p && q && p !== q) belts.push({ b, a: p, z: q }); else loose.add(b); }
  // рейка едет, если рядом с ней есть маленькая шестерня
  const racks = []; for (const f of frames) if (def(f).rack) { const d = dirOf(f); let g = null; for (const [x, y] of cellsOf(f)) for (const sgn of [1, -1]) { const s = spin.get((x + sgn * Math.abs(d[1])) + ',' + (y + sgn * Math.abs(d[0]))); if (!g && s && s.host !== f && s.rotors.some(r => r.key === 'shest')) g = { s, x, y }; } if (g) racks.push({ f, s: g.s, x: g.x, y: g.y }); }
  const slide = new Set(racks.map(r => r.f));
  const hold = p => { const q = at(...armEnd(p)); if (q && !held.has(q) && !slide.has(q)) { held.set(q, p); links.push({ a: p, b: q, held: true }); } };
  for (const r of rot) if (def(r).arm && !loose.has(r) && at(...armEnd(r)) !== at(r.x, r.y)) hold(r); racks.forEach(r => hold(r.f));
  const seen = new Set(); for (const [k, f] of cell) { const [x, y] = k.split(',').map(Number); for (const [dx, dy] of [[1, 0], [0, 1]]) { const q = at(x + dx, y + dy); if (!q || q === f || held.has(q) || held.has(f) || slide.has(q) || slide.has(f)) continue; const id = [f.id, q.id].sort().join(); links.push({ a: f, b: q, x, y, dx, dy, twin: seen.has(id) }); seen.add(id); } }
  const S = [...spin.values()], mesh = []; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const d = Math.hypot(S[i].x - S[j].x, S[i].y - S[j].y); for (const a of S[i].rotors) for (const b of S[j].rotors) if (def(a).gear && def(b).gear && Math.abs(def(a).R + def(b).R - d) < .01) mesh.push({ a: S[i], z: S[j], k: def(b).R / def(a).R }); }
  return { links, spins: S, mesh, belts, racks, loose, at };
}
// приводы, на оси которых ничего нет: они крутятся вхолостую
export function idle(parts) { const B = blueprint(parts), busy = new Set([...B.spins.filter(s => s.rotors.length).map(s => s.host), ...B.belts.flatMap(b => [b.a.host, b.z.host])]); return parts.filter(p => def(p).torque && !busy.has(p)); }
export function attached(parts) { // всё, что связано с грузом: креплениями, осями, рейками
  const core = parts.find(p => p.key === 'cargo') || parts[0], B = blueprint(parts), seen = new Set([core]), q = [core], pairs = B.links.map(l => [l.a, l.b]); B.spins.forEach(s => s.rotors.forEach(r => pairs.push([s.host, r]))); B.racks.forEach(r => pairs.push([r.f, r.s.host])); B.belts.forEach(b => pairs.push([b.b, b.a.host], [b.b, b.z.host]));
  while (q.length) { const p = q.pop(); for (const [a, b] of pairs) { const o = a === p ? b : b === p ? a : null; if (o && !seen.has(o)) { seen.add(o); q.push(o); } } } return seen;
}
export function balance(parts, cargo) { let m = 0, x = 0, y = 0; for (const p of parts) { const k = p.key === 'cargo' ? cargo : PARTS[p.key].m, c = isBelt(p) ? [[p.x, p.y], [p.x2, p.y2]] : cellsOf(p); m += k; for (const [cx, cy] of c) { x += k * (cx + .5) / c.length; y += k * (cy + .5) / c.length; } } return m ? { m, x: x / m, y: y / m } : { m: 0 }; }

// ——— трасса ———
export function course(c, n) {
  const R = rng(c.seed || 1), kind = c.task.kind, flat = (a, b, y = 0) => [[a, y], [b, y]], hard = Math.min(n, 14);
  const o = { ground: [], walls: [], start: 0, x0: -6, x1: 30, floor: 9 };
  if (kind === 'deliver') {
    // дорога бывает четырёх видов: волны, ступеньки, ямы и одна большая горка
    const D = 13 + hard * .6, k = .5 + hard * .035, G = o.ground, end = 5 + D, type = n < 1 ? 0 : Math.floor(R() * 4); o.x1 = end + 7; G.push([-7, -5], [-6.9, 0], [6.5, 0]);
    if (type === 0) { const w = 6.5 + R() * 2, f = R() * 6; for (let x = 7; x <= o.x1; x += .5) G.push([x, -clamp((x - 6.5) / 3) * clamp((o.x1 - x) / 3) * k * .6 * (1 + Math.sin(x * 2 * Math.PI / w + f))]); }
    if (type === 1) { let y = 0; const N = Math.floor((end - 8) / 2.2), up = Math.ceil(N / 2); for (let i = 0; i < N; i++) { const x = 8 + i * 2.2; G.push([x, -y]); y += (i < up ? 1 : -1) * k * .26; if (i === N - 1 || y < 0) y = 0; G.push([x + .04, -y]); } }
    if (type === 2) for (let x = 8; x < end - 3.5; x += 3.8 + R()) { const d = k * (.3 + R() * .3); G.push([x, 0], [x + 1, d], [x + 1.7, d], [x + 2.7, 0]); }
    if (type === 3) { const h = 1.2 + k * 1.4, l = h * 3.4, m = (6.5 + end) / 2; G.push([m - Math.min(l, m - 7), 0], [m - .6, -h], [m + .6, -h], [m + Math.min(l, end - 1 - m), 0]); }
    if (G.at(-1)[0] < o.x1 - .01) G.push([o.x1, 0]); G.push([o.x1 + .1, -5]); const at = x => { for (let i = 1; i < G.length; i++) if (G[i][0] >= x) { const a = G[i - 1], b = G[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 0; }; o.goal = { x: end, y: at(end) };
  } else if (kind === 'throw') {
    const G = 3.6 + hard * .2; o.gap = [6.2, 6.2 + G]; o.x1 = 6.2 + G + 14; o.ground.push([-7, -5], [-6.9, 0], [6.2, 0], [6.25, 7], [6.15 + G, 7], [6.2 + G, .6], [o.x1, .6], [o.x1 + .1, -5]); o.goal = { x: 6.2 + G + .6, y: .6 };
  } else if (kind === 'lower') {
    const T = 3.6 + hard * .28; o.high = T; o.x1 = 22; o.ground.push([-7, -T - 5], [-6.9, -T], [6, -T], [6.05, 0], [o.x1, 0], [o.x1 + .1, -5]); o.start = -T; o.goal = { x: 8, y: 0 };
  } else if (kind === 'fight') { o.x0 = -4; o.x1 = 17; o.ground.push([-3.95, 7], [-4, 0], [15, 0], [15.05, 7]); }
  else {
    o.ground.push([-7, -5], [-6.9, 0]); const H = 1.3 + hard * .04;
    if (kind === 'roof') { o.roof = { x: 9, h: H }; o.x1 = 18; o.ground.push([9, 0], [9.03, -H], [o.x1, -H], [o.x1 + .1, -H - 5]); o.goal = { x: 9.6, y: -H }; }
    else { o.x1 = kind === 'moon' ? 14 : 20; if (kind === 'moon') o.x0 = -9; o.ground.push([o.x1, 0], [o.x1 + .1, -5]); }
    if (kind === 'put') { const h = 1 + hard * .02; o.bin = { x: 9, w: 2.6, h }; o.walls.push([9, -h / 2, .12, h], [11.6, -h / 2, .12, h]); o.goal = { x: 10.3, y: 0 }; }
    if (kind === 'flip') o.cabinet = { x: 9.5, w: 1, h: 2.3 + hard * .04, m: 9 + hard * 1.1 };
    if (kind === 'saw') o.pole = { x: 9.5, w: .34, h: (n < 6 ? [1.5, 3.4] : [1.5, 3.4, 5.4])[Math.floor(R() * (n < 6 ? 2 : 3))] };
  }
  if (kind === 'free') { o.ground.length = 0; o.x0 = -14; o.x1 = 72; o.ground.push([-14.1, -6], [-14, 0], [13, 0], [17, -.9], [19, -.9], [23, 0], [28, 0], [30, -.4], [32, 0], [34, -.4], [36, 0], [42, 0], [54, -2], [72, -2], [72.1, -9]); }
  if (c.cond === 'bumpy') { const g = []; o.ground.forEach((p, i) => { const q = o.ground[i + 1]; g.push(p); if (q && q[0] - p[0] > .9) for (let x = p[0] + .8; x < q[0] - .5; x += .8) if (x > 6 || x < -1) g.push([x, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]) - R() * .2]); }); o.ground = g; }
  return o;
}

export class Sim {
  constructor({ parts, contract: c, n, plans = [], sandbox = false }) {
    this.sandbox = sandbox;
    this.c = c; this.kind = c.task.kind; this.n = n; this.plan = k => plans.includes(k); this.t = 0; this.best = 0; this.hit = 0; this.events = []; this.sparks = []; this.done = null; this.held = 0; this.still = 0; this.top = 0;
    this.air = c.cond !== 'moon'; this.g = 10 * (c.cond === 'moon' ? 1 / 6 : c.cond === 'heavy' ? 1.5 : 1);
    this.mu = c.weather === 'ice' ? .17 : c.weather === 'rain' ? .5 : .85;
    this.world = new World({ gravity: Vec2(0, this.g) }); this.map = course(c, n);
    this.earth = this.world.createBody(); this.earth.createFixture({ shape: new Chain(this.map.ground.map(p => Vec2(p[0], p[1]))), friction: this.mu, filterCategoryBits: 32 });
    for (const [x, y, w, h] of this.map.walls) this.earth.createFixture({ shape: new Box(w / 2, h / 2, Vec2(x, y)), friction: .4, filterCategoryBits: 32 });
    this.parts = []; this.axles = []; this.gears = []; this.slides = []; this.props = []; this.cuts = new Map(); this.dirty = false; this.pending = []; this.blows = [];
    this.spawn(parts, 0, this.map.start, 'me'); this.cargo = this.parts.find(p => p.key === 'cargo'); this.own = this.parts.filter(p => p !== this.cargo && !p.belt).length; this.gone = 0;
    this.dry = this.own ? this.parts.reduce((s, p) => s + (p === this.cargo ? 0 : p.m), 0) : 0;
    if (this.kind === 'fight') this.spawnFoe();
    if (this.map.cabinet) { const k = this.map.cabinet; this.cabinet = this.prop(k.x, -k.h / 2, k.w, k.h, k.m, 'cabinet'); }
    if (this.map.pole) { const k = this.map.pole; this.pole = { b: this.world.createBody({ position: Vec2(k.x, 0) }), t: 0 }; this.pole.b.createFixture({ shape: new Box(k.w / 2, k.h / 2, Vec2(0, -k.h / 2)), friction: .3, userData: { pole: true }, filterCategoryBits: 32 }); }
    if (this.kind === 'free') for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) this.prop(62 + x * .95 + (y % 2) * .1, -2.45 - y * .9, .9, .9, 1.2, 'box');
    this.world.on('post-solve', (ct, imp) => this.impact(ct, imp));
    this.regroup(); this.x0 = this.pos(this.cargo).x; this.wa0 = this.cargo.wa; this.spin = this.fly = this.air0 = 0; this.round = this.parts.some(p => p.side === 'me' && ROUND.includes(p.key));
  }
  prop(x, y, w, h, m, kind) { const b = this.world.createBody({ type: 'dynamic', position: Vec2(x, y) }); b.createFixture({ shape: new Box(w / 2, h / 2), density: m / (w * h), friction: .6, userData: { kind }, filterCategoryBits: 32 }); const p = { b, w, h, m, kind }; this.props.push(p); return p; }
  spawn(list, ox, oy, side, flip = false) {
    const c = this.c, W = Math.max(...list.map(p => p.x)), made = new Map(), B = blueprint(list), X = x => ox + (flip ? W - x : x) + .5, Y = y => oy - y - .72;
    const make = (q, key, x, y) => {
      const d = PARTS[key] || (key === 'shkiv' ? { rotor: 1, R: .3, m: .2, hp: 120 } : {}), lvl = q.lvl || 0, strong = (1 + lvl * .5) * (this.plan('svarka') && side === 'me' ? 2 : 1) * (c.cond === 'weak' ? .5 : 1);
      const p = { key, id: q.id, side, rot: q.rot || 0, eff: 1 + lvl * .3, m: key === 'cargo' ? TASKS[this.kind].cargo * (c.cond === 'double' ? 2 : 1) : q.m || d.m, hp: (d.hp || 120) * strong, d, links: new Set(), wx: X(x), wy: Y(y), wa: 0, on: !!d.torque && !q.wait, dir: q.rev ? -1 : 1, spent: 0, gx: x, gy: y };
      if (key === 'cargo') p.limit = c.cond === 'fragile' || this.kind === 'lower' ? 45 : Infinity; this.parts.push(p); return p;
    }, tie = (a, b) => { a.links.add(b); b.links.add(a); };
    for (const q of list) if (!isBelt(q)) made.set(q, make(q, q.key, q.x, q.y));
    for (const l of B.links) tie(made.get(l.a), made.get(l.b));
    const ax = new Map(); for (const s of B.spins) { const r = s.rotors.map(x => made.get(x)); for (const b of B.belts) if (b.a === s || b.z === s) { const p = make(b.b, 'shkiv', s.x, s.y); p.belt = true; r.push(p); } if (!r.length) continue; r.slice(1).forEach(p => tie(r[0], p)); const a = { host: made.get(s.host), r: r[0], all: r }; ax.set(s, a); this.axles.push(a); }
    for (const m of B.mesh) this.gears.push({ a: ax.get(m.a), z: ax.get(m.z), k: m.k }); for (const b of B.belts) this.gears.push({ a: ax.get(b.a), z: ax.get(b.z), k: -1, belt: true });
    for (const r of B.racks) { const f = made.get(r.f), d = dirOf(r.f), g = ax.get(r.s), cx = r.x - r.s.x, cy = -(r.y - r.s.y), up = -cy * .5 * d[0] + cx * .5 * d[1]; this.slides.push({ f, host: g.host, g, d, k: -1 / up, at: Math.abs(r.x - r.f.x) + Math.abs(r.y - r.f.y) }); }
    for (const p of made.values()) if (p.key === 'izolenta') for (const q of p.links) q.hp *= 4;
    return made;
  }
  spawnFoe() {
    const k = Math.min(this.n, 12), big = k > 5, L = [{ key: 'foe', x: 1, y: 1, m: 3 + k * .5 }, { key: 'korobka', x: 0, y: 1 }, { key: 'korobka', x: 2, y: 1 }, { key: 'homyak', x: 0, y: 0 }, { key: 'homyak', x: 2, y: 0 }, { key: 'koleso', x: 0, y: 0 }, { key: 'koleso', x: 2, y: 0 }];
    if (k > 3) L.push({ key: 'kirpich', x: 1, y: 0 }); L.forEach((p, i) => { p.id = 'f' + i; }); if (big) { L[3].key = L[4].key = 'pedali'; L.push({ key: 'lom', x: 3, y: 1 }); } L.forEach((p, i) => { p.id = 'f' + i; });
    const m = this.spawn(L, 9.5, 0, 'foe', true); this.foe = [...m.values()].find(p => p.key === 'foe'); this.foeX = this.foe.wx;
  }
  // ——— сборка тел: каждое связное множество деталей становится одним твёрдым телом ———
  shapeOf(p) {
    const cat = CAT[p.side], rotor = p.d.rotor, o = { friction: this.mu * .8, restitution: .05, userData: p, filterCategoryBits: cat[rotor ? 1 : 0], filterMaskBits: 0xffff & ~(rotor ? cat[0] | cat[1] : cat[1]) }, r = .42, a = p.la + p.rot * Math.PI / 2, disc = (R, mu = this.mu * .8) => ({ ...o, shape: new Circle(Vec2(p.lx, p.ly), R), friction: mu, area: Math.PI * R * R });
    if (p.d.arm) { const d = dirOf(p); return [{ ...o, shape: new Box(1, .06, this.spot(p, d[0], d[1]), p.la + (d[0] ? 0 : Math.PI / 2)), area: .24 }]; }
    if (p.d.rack) { const d = dirOf(p); return [{ ...o, shape: new Box(1.45, .2, this.spot(p, d[0], d[1]), p.la + (d[0] ? 0 : Math.PI / 2)), area: 2.9 * .4 }]; }
    if (p.d.leg) { const d = dirOf(p); return [{ ...o, shape: new Box(.33, .06, this.spot(p, d[0] * .33, d[1] * .33), p.la + (d[0] ? 0 : Math.PI / 2)), area: .08 }, { ...o, shape: new Circle(this.spot(p, d[0] * .62, d[1] * .62), .13), friction: this.mu * 1.5, area: .053 }].map((f, _, l) => ({ ...f, area: l[0].area + l[1].area })); }
    if (p.d.square) return [{ ...o, shape: new Box(.45, .45, Vec2(p.lx, p.ly), p.la), friction: this.mu * 1.25, area: .81 }];
    if (p.key.startsWith('koleso')) return [disc(p.d.R, this.mu * 1.25)]; if (rotor) return [disc(p.d.R)]; if (p.key === 'shar' || p.key === 'navoz') return [disc(.45)];
    if (p.key === 'lyzhi') return [{ ...o, shape: new Polygon([[-.7, .35], [-.5, .6], [.5, .6], [.7, .35], [.42, -.3], [-.42, -.3]].map(v => this.spot(p, v[0], v[1]))), friction: .03, area: .95 }];
    if (p.key === 'lom') return [{ ...o, shape: new Polygon([[-.45, -.13], [.45, -.13], [.95, 0], [.45, .13], [-.45, .13]].map(v => { const c = Math.cos(p.rot * Math.PI / 2), q = Math.sin(p.rot * Math.PI / 2); return this.spot(p, v[0] * c - v[1] * q, v[0] * q + v[1] * c); })), area: .3 }];
    return [{ ...o, shape: new Box(r, r, Vec2(p.lx, p.ly), p.la), area: 4 * r * r }];
  }
  spot(p, x, y) { const c = Math.cos(p.la), s = Math.sin(p.la); return Vec2(p.lx + c * x - s * y, p.ly + s * x + c * y); }
  pose(p) { if (p.body) { const v = p.body.getWorldPoint(Vec2(p.lx, p.ly)); p.wx = v.x; p.wy = v.y; p.wa = p.body.getAngle() + p.la; } return p; }
  pos(p) { this.pose(p); return { x: p.wx, y: p.wy }; }
  regroup() {
    this.dirty = false; const left = new Set(this.parts), dead = new Set(), drop = o => { if (o.j) this.world.destroyJoint(o.j); o.j = null; }; this.gears.forEach(drop); this.slides.forEach(s => { drop(s.gj ||= {}); drop(s); }); this.axles.forEach(drop);
    while (left.size) {
      const first = left.values().next().value, comp = [first]; left.delete(first); for (const p of comp) for (const q of p.links) if (left.has(q)) { left.delete(q); comp.push(q); }
      const old = first.body; if (old && old.members === comp.length && comp.every(p => p.body === old)) continue;
      comp.forEach(p => this.pose(p)); const b = this.world.createBody({ type: 'dynamic', position: Vec2(first.wx, first.wy), angle: first.wa, linearDamping: this.air ? .03 : 0, angularDamping: .1, bullet: comp.length < 3 });
      const c = Math.cos(first.wa), s = Math.sin(first.wa), was = comp.map(p => p.body);
      for (const p of comp) { const dx = p.wx - first.wx, dy = p.wy - first.wy; p.lx = c * dx + s * dy; p.ly = -s * dx + c * dy; p.la = p.wa - first.wa; p.body = b; for (const f of this.shapeOf(p)) b.createFixture({ ...f, density: p.m / f.area }); }
      b.members = comp.length; const src = was.find(Boolean); if (src) { const w = b.getWorldCenter(); b.setLinearVelocity(src.getLinearVelocityFromWorldPoint(w)); b.setAngularVelocity(src.getAngularVelocity()); }
      was.forEach(x => x && dead.add(x));
    }
    dead.forEach(b => this.world.destroyBody(b));
    for (const a of this.axles) { const { host: h, r } = a; if (h.body === r.body) continue; a.j = this.world.createJoint(new RevoluteJoint({ bodyA: h.body, bodyB: r.body, localAnchorA: this.spot(h, 0, 0), localAnchorB: this.spot(r, 0, 0), referenceAngle: 0, enableMotor: true, motorSpeed: 0, maxMotorTorque: .05, collideConnected: false })); }
    for (const s of this.slides) { const { f, host: h, d } = s; if (f.body === h.body || !h.body) continue; s.off ||= [f.wx - h.wx, f.wy - h.wy]; const c = Math.cos(h.la), q = Math.sin(h.la); s.j = this.world.createJoint(new PrismaticJoint({ bodyA: h.body, bodyB: f.body, localAnchorA: this.spot(h, ...s.off), localAnchorB: this.spot(f, 0, 0), localAxisA: Vec2(c * d[0] - q * d[1], q * d[0] + c * d[1]), referenceAngle: h.la - f.la, enableLimit: true, lowerTranslation: s.at - 2.3, upperTranslation: s.at + .3, /* пока зубья рейки достают до шестерни */ collideConnected: true })); if (s.g.j && s.g.host.body === h.body) s.gj.j = this.world.createJoint(new GearJoint({}, h.body, f.body, s.g.j, s.j, s.k)); }
    for (const g of this.gears) if (g.a.j && g.z.j && g.a.host.body === g.z.host.body) g.j = this.world.createJoint(new GearJoint({}, g.a.r.body, g.z.r.body, g.a.j, g.z.j, g.k));
  }
  dead(p) { const { cond, weather } = this.c, t = p.d.tags || []; return p.side === 'me' && ((cond === 'quiet' && t.includes('loud')) || (weather === 'rain' && t.includes('fire')) || (weather === 'heat' && t.includes('live')) || (!this.air && ['shar', 'parashut', 'lopasti'].includes(p.key))); }
  cut(p) { // деталь отрывается от всего; если она держала ось, ось падает вместе с тем, что на ней
    for (const q of p.links) q.links.delete(p); p.links.clear(); const off = o => { if (o.j) this.world.destroyJoint(o.j); o.j = null; }, gone = a => a.host === p || a.r === p || a.all.includes(p);
    const A = this.axles.filter(gone), G = this.gears.filter(g => A.includes(g.a) || A.includes(g.z)), S = this.slides.filter(x => x.f === p || x.host === p || A.includes(x.g)); G.forEach(off); S.forEach(x => { off(x.gj ||= {}); off(x); });
    A.forEach(a => { off(a); if (a.host !== p && a.all.length > 1) { a.all = a.all.filter(x => x !== p); a.all.slice(1).forEach(x => { a.all[0].links.add(x); x.links.add(a.all[0]); }); a.r = a.all[0]; } else a.off = true; });
    this.axles = this.axles.filter(a => !a.off); this.gears = this.gears.filter(g => !G.includes(g)); this.slides = this.slides.filter(x => !S.includes(x)); this.dirty = true;
  }
  // ——— удар: энергия, которую погасило столкновение, E = J²/2 · (1/m₁ + 1/m₂) ———
  impact(ct, imp) { const J = imp.normalImpulses.reduce((s, x) => s + x, 0); if (J >= .5) this.blows.push({ ct, J, fa: ct.getFixtureA(), fb: ct.getFixtureB() }); }
  // за один шаг тело может удариться сразу несколькими деталями: энергия делится между ними по импульсу
  settle() {
    const sum = new Map(), key = h => { let m = sum.get(h.fa.getBody()); if (!m) sum.set(h.fa.getBody(), m = new Map()); return m; }; for (const h of this.blows) { const m = key(h), b = h.fb.getBody(); m.set(b, (m.get(b) || 0) + h.J); }
    for (const h of this.blows) {
      const a = h.fa.getUserData(), b = h.fb.getUserData(), A = h.fa.getBody(), Bd = h.fb.getBody(), ma = A.getMass(), mb = Bd.getMass(), im = (ma ? 1 / ma : 0) + (mb ? 1 / mb : 0), E = h.J * key(h).get(Bd) * im / 2; if (E < 6) continue;
      if ((a?.side === 'me' || b?.side === 'me') && this.t > .3) this.hit = Math.max(this.hit, E);
      if (E > 14) { const m = h.ct.getWorldManifold(null); if (m?.points?.[0]) this.sparks.push({ x: m.points[0].x, y: m.points[0].y, e: E, t: this.t }); }
      if (this.t > .3) for (const [p, q] of [[a, b], [b, a]]) if (p?.key && !(q?.pole && p.key === 'disk' && this.t - (p.hot ?? -9) < .5)) this.pending.push([p, E * (q?.key === 'lom' && q.side !== p.side ? 3 : 1)]);
    }
    this.blows.length = 0;
  }
  actives() { return this.parts.filter(p => p.side === 'me' && !p.fired && ((p.d.tap && !this.dead(p) && (!p.d.torque || this.axles.some(a => a.host === p))) || (p.key === 'cargo' && (p.links.size > 0)))); }
  branch(p, q) { const seen = new Set([p, q]), list = [q]; for (const x of list) for (const y of x.links) if (y === p && x !== q) return null; else if (!seen.has(y)) { seen.add(y); list.push(y); } return list; }
  neighbour(p, d) { return [...p.links].find(q => { const c = Math.cos(p.la), s = Math.sin(p.la), dx = q.lx - p.lx, dy = q.ly - p.ly, x = c * dx + s * dy, y = -s * dx + c * dy; return Math.abs(x - d[0]) < .2 && Math.abs(y - d[1]) < .2; }); }
  trigger(p) {
    if (!p || p.fired || this.done) return false; const d = dirOf(p), k = p.eff * (this.plan('tugaya') ? 1.4 : 1); this.pose(p); const c = Math.cos(p.wa), s = Math.sin(p.wa), wx = c * d[0] - s * d[1], wy = s * d[0] + c * d[1];
    if (p.key === 'cargo') { p.fired = true; this.cut(p); return true; }
    if (this.dead(p)) return false;
    if (p.d.torque) return this.drive(p, p.on ? 0 : p.dir);
    p.fired = true; p.at = this.t;
    if (p.key === 'pruzhina') {
      const E = 150 * k, q = this.neighbour(p, d);
      if (q && this.branch(p, q)) { p.links.delete(q); q.links.delete(p); this.regroup(); this.shove(p, q.body, wx, wy, E); }
      else { let hit = null, best = 1.5; this.world.rayCast(Vec2(p.wx, p.wy), Vec2(p.wx + wx * 1.5, p.wy + wy * 1.5), (f, pt, nn, fr) => { if (f.getBody() === p.body) return -1; if (fr * 1.5 < best) { best = fr * 1.5; hit = f.getBody(); } return fr; }); if (hit) this.shove(p, hit, wx, wy, E); else p.miss = true; }
    }
    if (p.key === 'petarda') { this.sparks.push({ x: p.wx, y: p.wy, e: 400, t: this.t }); this.cut(p); this.regroup(); p.gone = true; for (let b = this.world.getBodyList(); b; b = b.getNext()) if (b.isDynamic() && b !== p.body) { const w = b.getWorldCenter(), dx = w.x - p.wx, dy = w.y - p.wy, l = Math.hypot(dx, dy); if (l < 3.5) { const m = b.getMass(), j = Math.sqrt(2 * 170 * k * m) * (1 - l / 4) * .8, u = l || 1; b.applyLinearImpulse(Vec2(dx / u * j, dy / u * j - j * .15), w, true); } } this.kill(p); }
    if (p.key === 'shar') { this.cut(p); this.regroup(); this.kill(p); }
    return true;
  }
  // привод: 1 вперёд, -1 назад, 0 стоп. После «стоп» держит ось, как тормоз
  drive(p, dir) { if (!p?.d.torque || this.done || this.dead(p)) return false; p.on = dir !== 0; p.brake = !dir; if (dir) p.dir = dir; return true; }
  kill(p) { this.world.destroyBody(p.body); this.parts = this.parts.filter(q => q !== p); this.gone++; }
  // полная кинетическая энергия машины: движение плюс вращение
  energy() { let E = 0, m = 0, px = 0, py = 0; for (const b of new Set(this.parts.filter(p => p.side === 'me').map(p => p.body))) { const v = b.getLinearVelocity(), M = b.getMass(), w = b.getAngularVelocity(), c = b.getWorldCenter(), I = b.getInertia() - M * b.getLocalCenter().lengthSquared(); E += M * (v.x * v.x + v.y * v.y) / 2 + I * w * w / 2; m += M; px += M * v.x; py += M * v.y; } return { E, m, v: Math.hypot(px, py) / (m || 1) }; }
  shove(p, b, wx, wy, E) { const ma = p.body.getMass(), mb = b.getMass(), im = 1 / ma + (mb ? 1 / mb : 0), J = Math.sqrt(2 * E / im), at = Vec2(p.wx + wx * .5, p.wy + wy * .5); p.body.applyLinearImpulse(Vec2(-wx * J, -wy * J), at, true); if (mb) b.applyLinearImpulse(Vec2(wx * J, wy * J), b.getWorldCenter(), true); }
  wind() { const w = this.c.weather; return this.air ? w === 'wind' ? 5 : w === 'storm' ? -5 : 0 : 0; }
  forces() {
    const w = this.wind(), torn = this.c.weather === 'tornado' && this.air ? this.twister() : null;
    const thin = p => 1 / (1 + Math.max(0, this.map.start - p.wy - 20) / 40); // выше двадцати метров воздух редеет
    const boost = side => (1 + .4 * this.parts.filter(p => p.key === 'navoz' && p.side === side && p.links.size).length) * (side === 'me' && this.plan('smazka') ? 1.4 : 1);
    for (const a of this.axles) { const h = a.host, run = h.on && !this.dead(h) && !(h.d.time && h.spent > h.d.time); if (run) h.spent += STEP; h.run = run; if (a.j) { const spent = h.d.time && h.spent > h.d.time; a.j.setMotorSpeed(run ? h.d.speed * h.dir * (h.side === 'foe' ? -1 : 1) : 0); a.j.setMaxMotorTorque(run || (h.brake && !spent) ? h.d.torque * h.eff * boost(h.side) : .05); if (run || h.brake) h.body.setAwake(true); a.w = a.j.getJointSpeed(); a.all.forEach(p => { p.w = a.w; }); } }
    for (const p of this.parts) {
      this.pose(p); const b = p.body, at = Vec2(p.wx, p.wy), v = b.getLinearVelocityFromWorldPoint(at), push = (x, y) => b.applyForce(Vec2(x, y), at, true), d = dirOf(p), c = Math.cos(p.wa), s = Math.sin(p.wa), dx = c * d[0] - s * d[1], dy = s * d[0] + c * d[1], dead = this.dead(p);
      if (w) push((p.key === 'shar' ? 1.1 : .5) * (w - v.x * .4), 0);
      if (torn) { const x = p.wx - torn, y = p.wy - this.map.start; if (Math.abs(x) < 1.8 && y > -6) push(-x * 5, -14 * (1 - Math.abs(x) / 1.8)); }
      if (p.key === 'shar' && !dead) push(-v.x * .5, -(p.m * this.g + 18 * thin(p) * p.eff * (this.plan('geliy') ? 1.5 : 1) * (this.c.weather === 'heat' ? 1.5 : 1)) - v.y * Math.abs(v.y) * .25);
      if (p.key === 'raketa' && p.fired && this.t - p.at < 2 + this.plan('dozhig')) { push(dx * 90 * p.eff, dy * 90 * p.eff); p.burn = true; } else p.burn = false;
      if (p.key === 'lopasti' && !dead && p.w) { const a = this.axles.find(x => x.all.includes(p)); if (a) { const h = a.host, q = Math.cos(h.wa), z = Math.sin(h.wa), ax = v.x * (q * d[0] - z * d[1]) + v.y * (z * d[0] + q * d[1]), W = Math.abs(p.w), F = clamp(W * (W - ax * .6) * .62, 0, 110) * thin(p) * p.eff; h.body.applyForce(Vec2((q * d[0] - z * d[1]) * F, (z * d[0] + q * d[1]) * F), at, true); b.applyTorque(-p.w * Math.abs(p.w) * .03, true); } }
      if (p.key === 'parashut' && p.fired && !dead) { const rx = v.x - w, sp = Math.hypot(rx, v.y), f = Math.min(sp * sp * 4.5 * p.eff, sp * b.getMass() * 25); if (sp > .1) b.applyForce(Vec2(-rx / sp * f, -v.y / sp * f), b.getWorldPoint(this.spot(p, 0, -1)), true); }
      if (p.key === 'kot' && !dead) { let a = b.getAngle() % (2 * Math.PI); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; const I = b.getInertia(); b.applyTorque(clamp(-a * I * 40 - b.getAngularVelocity() * I * 9, -160, 160), true); }
    }
  }
  twister() { return 9 + Math.sin(this.t * .7) * 6; }
  saw() {
    for (const p of this.parts) if (p.key === 'disk' && Math.abs(p.w || 0) > 3) p.hot = this.t; // раскрученный диск вгрызается в столб, а не бьётся о него
    if (!this.pole || this.pole.cut) return; const k = this.map.pole; let on = false;
    for (const p of this.parts) if (p.key === 'disk' && Math.abs(p.w || 0) > 3) for (let e = p.body.getContactList(); e; e = e.next) { const c = e.contact; if (!c.isTouching()) continue; const a = c.getFixtureA().getUserData(), b = c.getFixtureB().getUserData(); if ((a === p && b?.pole) || (b === p && a?.pole)) { on = true; this.pole.y = p.wy; this.pole.t += STEP * Math.min(1.6, Math.abs(p.w) / 8) * p.eff; this.sparks.push({ x: k.x - k.w / 2, y: p.wy, e: 20, t: this.t }); } }
    this.pole.on = on;
    if (this.pole.t > .7) { const h1 = clamp(-this.pole.y, .2, k.h - .2), h2 = k.h - h1; this.pole.cut = h1; this.pole.q = 1 - Math.abs(h1 - h2) / k.h; this.world.destroyBody(this.pole.b); const s = this.world.createBody({ position: Vec2(k.x, 0) }); s.createFixture({ shape: new Box(k.w / 2, h1 / 2, Vec2(0, -h1 / 2)), friction: .3, filterCategoryBits: 32 }); this.pole.top = this.prop(k.x, -h1 - h2 / 2, k.w, h2, h2 * 1.5, 'log'); this.pole.top.b.applyLinearImpulse(Vec2(h2 * 1.2, 0), Vec2(k.x, -k.h), true); }
  }
  step() {
    if (this.over) return; this.t += STEP; if (!this.done) this.forces(); this.world.step(STEP, 10, 6); this.settle(); this.saw();
    for (const [p, E] of this.pending) { if (!this.parts.includes(p)) continue; if (p === this.cargo && E > p.limit && !p.broken) { p.broken = E; this.cut(p); this.events.push(`Груз разбился: удар ${Math.round(E)} Дж.`); } else if (E > p.hp && (p.links.size || this.axles.some(a => a.host === p || a.all.includes(p)))) { this.cut(p); p.torn = true; } } this.pending.length = 0;
    // груз на плече срывается, когда летит вперёд и вверх под сорок пять градусов
    const g = this.cargo, arm = [...g.links].find(q => q.d.arm); if (arm && this.t > .15) { const v = g.body.getLinearVelocityFromWorldPoint(Vec2(g.wx, g.wy)); if (v.x > 3 && v.y < 0 && -v.y < v.x * 1.15) { g.fired = true; this.cut(g); } }
    if (!this.stuck && this.t > 1) for (const s of this.slides) if (s.j && s.g.host.run && Math.abs(s.g.w || 0) < .1 && Math.abs(s.j.getJointTranslation()) < .5) { this.stuck = true; this.events.push('Рейка не идёт. Попробуй задний ход или сцепи шестерню с другим концом рейки.'); }
    if (this.dirty) this.regroup(); this.sparks = this.sparks.filter(s => this.t - s.t < .35);
    this.parts.forEach(p => this.pose(p)); if (!this.done) this.trick(); this.judge();
  }
  // ——— насколько выполнено задание: 0…1 ———
  progress() {
    const c = this.cargo, x = c.wx, y = c.wy, m = this.map, v = c.body.getLinearVelocity(), slow = Math.hypot(v.x, v.y) < 1.5; this.top = Math.max(this.top, -y);
    switch (this.kind) {
      case 'deliver': return clamp((x - this.x0) / (m.goal.x - this.x0));
      case 'throw': return x > m.gap[1] && y < m.goal.y ? 1 : clamp((x - 3) / (m.gap[1] - 3)) * .85;
      case 'lower': return y > -1.4 && slow && x > 6 ? (c.broken ? .4 : 1) : c.broken ? .4 : clamp((x - this.x0) / (6.5 - this.x0)) * .5;
      case 'roof': return x > 9.35 && y < -m.roof.h && y > -m.roof.h - 4 && slow ? 1 : clamp((x - this.x0) / (9 - this.x0)) * .45 + clamp((this.top - 1.5) / m.roof.h) * .4;
      case 'put': return x > m.bin.x && x < m.bin.x + m.bin.w && y > -m.bin.h - .3 && slow ? 1 : clamp((x - this.x0) / (m.bin.x - this.x0)) * .5 + (x > m.bin.x - 1 ? clamp((this.top - .5) / m.bin.h) * .3 : 0);
      case 'flip': return clamp(Math.abs(this.cabinet.b.getAngle()) / 1.35);
      case 'saw': return this.pole.cut ? (this.pole.q > .6 ? 1 : .4 + this.pole.q * .5) : clamp((this.parts.filter(p => p.key === 'disk').reduce((a, p) => Math.max(a, p.wx), -9) - this.x0) / 8) * .25 + clamp(this.pole.t / .7) * .15;
      case 'fight': return this.foe.wy > 2 ? 1 : clamp((this.foe.wx - this.foeX) / (15 - this.foeX)) * .8;
      case 'moon': return clamp(this.top / 18);
      default: return 0;
    }
  }
  judge() {
    if (this.sandbox || this.kind === 'free') { if (this.kind !== 'free' && !this.solved && this.progress() >= 1 && (this.held += STEP) > .3) { this.solved = this.t; this.events.push('Задание выполнено.'); } return; } if (this.done) { this.after = (this.after || 0) + STEP; if (this.after > 1.1) this.over = true; return; }
    const p = this.progress(), fell = this.cargo.wy > 5; if (!(p >= 1) || this.held > 0 || ['moon', 'fight', 'flip', 'saw'].includes(this.kind)) this.best = Math.max(this.best, Math.min(p, .99));
    this.held = p >= 1 ? this.held + STEP : 0; const slow = this.parts.concat(this.props.map(q => ({ body: q.b }))).every(q => { const v = q.body.getLinearVelocity(); return Math.hypot(v.x, v.y) < .12; }); this.still = slow ? this.still + STEP : 0;
    if (this.held > (['moon', 'fight', 'flip', 'saw', 'deliver'].includes(this.kind) ? .05 : .5)) this.finish(true); else if (this.t > LIMIT || (fell && this.kind !== 'fight') || (fell && this.foe.wy < 2) || (this.still > (this.actives().some(a => a.key !== 'cargo' && !(a.d.torque && a.on)) ? 5 : 2.2) && this.t > 1.5)) this.finish(false);
  }
  // шик: за необычные машины доплачивают
  style() {
    const r = [], moves = !['throw', 'moon'].includes(this.kind); if (moves && !this.round) r.push(['Без круглых колёс', 200]); if (this.spin > 6) r.push(['Сальто вместе с грузом', 150]); if (this.fly > 1) r.push([`Полёт ${this.fly.toFixed(1).replace('.', ',')} с`, 100]); return r;
  }
  trick() {
    const g = this.cargo, me = new Set(this.parts.filter(p => p.side === 'me').map(p => p.body)); if (!g.links.size) { this.air0 = 0; return; } this.spin = Math.max(this.spin, Math.abs(g.wa - this.wa0));
    let down = false; for (const b of me) for (let e = b.getContactList(); e && !down; e = e.next) if (e.contact.isTouching() && !me.has(e.other)) down = true; this.air0 = down ? 0 : this.air0 + STEP; if (this.t > .5) this.fly = Math.max(this.fly, this.air0);
  }
  finish(ok) { this.done = this.result(ok); }
  result(ok) {
    const whole = this.own ? this.parts.filter(p => p.side === 'me' && p !== this.cargo && !p.torn && !p.belt).length : 0, frac = clamp((whole + this.gone) / (this.own || 1)), rows = [];
    if (!ok) rows.push([`Выполнено на ${Math.round(this.best * 100)}%`, Math.round(500 * this.best)]);
    else { rows.push(['Задание выполнено', 800]); rows.push(...this.style()); rows.push([`Скорость: ${this.t.toFixed(1).replace('.', ',')} с`, Math.round(300 * (1 - this.t / LIMIT) * (this.plan('gonka') ? 2 : 1))]); rows.push(['Машина цела', Math.round(200 * frac * (this.plan('gost') ? 2 : 1))]); if (this.kind === 'saw') rows.push(['Ровный распил', Math.round(150 * this.pole.q)]); if (this.plan('minimal') && this.dry <= 7) rows.push(['Меньше значит больше', 250]); }
    if (this.plan('kinetika') && this.hit) rows.push([`Удар ${Math.round(this.hit)} Дж`, Math.min(250, Math.round(this.hit / 2))]);
    return { ok, rows, total: rows.reduce((s, r) => s + r[1], 0), best: this.best, t: this.t, hit: this.hit };
  }
  run(plan = []) { while (!this.over) { for (const [t, i] of plan) if (Math.abs(this.t - t) < STEP / 2) { const p = this.parts.find(q => q.side === 'me' && q.id === i); if (p) this.trigger(p); } this.step(); } return this.done; }
}
