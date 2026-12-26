// Проверки правил и физики: npm test
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import * as B from '../js/bench.js';
import { Sim, attached, blueprint } from '../js/sim.js';
import { SAMPLES, build } from '../js/samples.js';
import { PARTS, TASKS, WEATHER, CONDS } from '../js/data.js';
let id = 1, n = 0; const P = (key, x, y, o = {}) => ({ key, x, y, rot: 0, lvl: 0, id: key === 'cargo' ? 0 : id++, ...o });
const sim = (parts, o = {}) => new Sim({ parts, contract: { task: { kind: o.kind || 'free' }, weather: o.weather || 'clear', cond: o.cond || 'none', seed: o.seed || 5 }, n: o.n || 1, sandbox: o.sandbox ?? true });
const go = (S, t) => { for (let i = 0; i < t * 60; i++) S.step(); return S; }, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a}, ждали ${b}`);
const test = (name, f) => { f(); n++; console.log('ок ', name); };
const base = () => [P('kirpich', 0, 0), P('palka', 1, 0), P('palka', 2, 0), P('kirpich', 3, 0), P('kirpich', 4, 0), P('palka', 0, 1), P('cargo', 4, 1)];
const speed = (S, i) => S.axles[i].w;

test('шестерни 1:3 дают втрое меньше оборотов и обратный ход', () => { const S = go(sim([...base(), P('palka', 1, 1), P('palka', 2, 1), P('palka', 3, 1), P('homyak', 1, 2), P('palka', 2, 2), P('palka', 3, 2), P('shest', 1, 2), P('shest2', 3, 2)]), 3); near(speed(S, 0), 10, .3, 'малая'); near(speed(S, 1), -10 / 3, .2, 'большая'); });
test('ремень крутит в ту же сторону с той же скоростью', () => { const S = go(sim([...base(), P('homyak', 1, 1), P('palka', 2, 1), P('palka', 3, 1), P('remen', 1, 1, { x2: 3, y2: 1 })]), 3); near(speed(S, 0), 10, .3, 'первая'); near(speed(S, 1), 10, .3, 'вторая'); });
test('рейка поднимает груз', () => { const S = go(sim(build(SAMPLES[4])), 2); assert.ok(-S.cargo.wy > 4, `высота ${-S.cargo.wy}`); });
test('тяжёлая машина разгоняется медленнее', () => { const car = x => go(sim([P('homyak', 0, 0), P('palka', 1, 0), P('homyak', 2, 0), P('koleso', 0, 0), P('koleso', 2, 0), P('cargo', 1, 1), ...x]), .7).energy().v; const a = car([]), b = car([P('kirpich', 0, 1), P('kirpich', 2, 1)]); assert.ok(b < a * .8, `${b} против ${a}`); });
test('покой: машина без привода никуда не едет и не ломается', () => { const S = go(sim(base()), 5); near(S.cargo.wx, 4.5, .05, 'сдвиг'); assert.equal(S.parts.filter(p => p.torn).length, 0); });
test('сильный удар отрывает детали, слабый нет', () => { const f = h => { const S = sim([P('cargo', 1, 0), P('palka', 0, 0), P('palka', 2, 0)]); for (const p of S.parts) p.body.setPosition({ x: p.body.getPosition().x, y: p.body.getPosition().y - h }); go(S, 2.5); return S.parts.filter(p => p.torn).length; }; assert.equal(f(.5), 0); assert.ok(f(9) > 0); });
test('хрупкий груз разбивается', () => { const S = sim([P('cargo', 1, 0), P('palka', 0, 0)], { cond: 'fragile' }); for (const p of new Set(S.parts.map(p => p.body))) p.setPosition({ x: p.getPosition().x, y: p.getPosition().y - 5 }); go(S, 2); assert.ok(S.cargo.broken); });
test('на Луне лопасти бесполезны, в жару хомяк спит, в дождь ракета молчит', () => { const S = go(sim(build(SAMPLES[5]), { cond: 'moon' }), 3); assert.ok(-S.cargo.wy < 1.5); assert.ok(Math.abs(go(sim(build(SAMPLES[0]).filter(p => p.key !== 'rezinka'), { weather: 'heat' }), 3).cargo.wx - 2.5) < .5); const R = sim([P('cargo', 0, 0), P('raketa', 1, 0)], { weather: 'rain' }); assert.equal(R.trigger(R.parts.find(p => p.key === 'raketa')), false); });
for (const [i, ok] of [S => S.cargo.wx > 14, S => S.cargo.wx > 8, S => S.cargo.wx > 14, S => S.cargo.wx > 5, S => -S.cargo.wy > 4, S => -S.cargo.wy > 8].entries()) test(`пример «${SAMPLES[i].name}»`, () => { const L = build(SAMPLES[i]); assert.equal(attached(L).size, L.length); assert.equal(blueprint(L).loose.size, 0); const S = go(sim(L), 6); assert.ok(ok(S), `груз ${S.cargo.wx}, ${-S.cargo.wy}`); });
test('каждый пример переживает все места, погоды и условия', () => { for (const s of SAMPLES) for (const kind of Object.keys(TASKS)) { const S = go(sim(build(s), { kind, weather: E.pick(Object.keys(WEATHER)), cond: E.pick(Object.keys(CONDS)) }), 2); assert.ok(Number.isFinite(S.cargo.wx + S.cargo.wy + S.energy().E)); } });
test('верстак: ось, вал, переезд, снятие', () => {
  const L = [P('cargo', 2, 1)], h = P('homyak'); assert.ok(B.place(L, P('koleso'), 2, 0, 5, 4)); assert.equal(B.place(L, h, 2, 0, 5, 4), ''); assert.equal(B.place(L, P('koleso'), 2, 0, 5, 4), ''); assert.ok(B.place(L, P('shest'), 2, 0, 5, 4)); assert.equal(B.place(L, P('val'), 2, 0, 5, 4), ''); assert.equal(B.place(L, P('shest'), 2, 0, 5, 4), ''); assert.ok(B.place(L, P('disk'), 2, 0, 5, 4));
  B.place(L, h, 0, 0, 5, 4); assert.ok(L.slice(1).every(p => p.x === 0 && p.y === 0)); assert.equal(B.take(L, h).length, 4); assert.equal(L.length, 1);
});
test('верстак: 20000 случайных действий не теряют деталей и не накладывают каркас', () => {
  const L = [P('cargo', 2, 1)]; let hand = Object.keys(PARTS).concat(Object.keys(PARTS)).map(k => ({ key: k, id: id++, lvl: 0 })); const total = hand.length;
  for (let i = 0; i < 20000; i++) { const k = Math.random(), x = E.rnd(6) - 0, y = E.rnd(4); if (k < .5 && hand.length) { const c = E.pick(hand), q = { ...c, rot: 0 }; if (!B.place(L, q, x, y, 5, 4)) hand = hand.filter(p => p !== c); } else { const p = E.pick(L); if (k < .8) B.place(L, p, x, y, 5, 4, 1 + E.rnd(2)); else if (k < .9) B.turn(L, p, 5, 4); else if (p.id) hand.push(...B.take(L, p)); }
    assert.equal(hand.length + L.length - 1, total); assert.equal(new Set(L.map(p => p.id)).size, L.length); const seen = new Set(); for (const p of L.filter(p => !PARTS[p.key]?.rotor && !PARTS[p.key]?.belt)) for (const c of PARTS[p.key]?.rack ? [0, 1, 2].map(j => { const d = [[0, 1], [1, 0], [0, -1], [-1, 0]][p.rot % 4]; return [p.x + d[0] * j, p.y + d[1] * j]; }) : [[p.x, p.y]]) { assert.ok(!seen.has(c.join()), 'наложение ' + p.key); seen.add(c.join()); assert.ok(c[0] >= 0 && c[1] >= 0 && c[0] < 5 && c[1] < 4, 'за краем ' + p.key); }
    for (const p of L) if (PARTS[p.key]?.belt) { assert.ok(p.x !== p.x2 || p.y !== p.y2, 'ремень на одной оси'); assert.ok(!blueprint(L).loose.has(p), 'ремень без оси'); } }
});
test('забег: первая машина собирается одним колесом', () => { const r = E.newRun(); E.startBattle(r); const b = r.battle, c = b.hand.find(x => x.key === 'koleso'); assert.ok(c); assert.equal(B.place(b.bench, { ...c, rot: 0 }, 1, 0, b.cols, b.rows), ''); const S = new Sim({ parts: b.bench, contract: r.contract, n: 0 }); const res = S.run(); assert.ok(res.ok, `дошла на ${res.best}`); assert.ok(E.finish(r, res).won); });
test('забег: 300 контрактов, лавок и боёв без сбоев', () => { for (let i = 0; i < 25; i++) { const r = E.newRun(); for (let j = 0; j < 12; j++) { if (r.n) { E.rollShop(r); assert.equal(r.shop.parts.length, 4); const m = E.missing(r); if (m) assert.ok(r.shop.parts.some(p => m.includes(p.key))); E.buyPart(r, 0); } E.startBattle(r); assert.ok(r.battle.hand.filter(c => c.key === 'koleso').length >= 1); E.finish(r, { total: 5000, hit: 1 }); JSON.parse(JSON.stringify(r)); E.advance(r); if (r.gift) E.takeGift(r, r.gift[0]); assert.ok(Number.isFinite(r.money)); } } });
console.log(`Всего ${n}, всё сходится.`);
