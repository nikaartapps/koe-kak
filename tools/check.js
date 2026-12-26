// Проверки правил: node tools/check.js
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { PARTS, PLANS, TASKS, VERBS, FINAL_TASK, WEATHER, CONDS, FOES } from '../js/data.js';
import { ICONS, FACES } from '../js/icons.js';
const run = (v, o = {}) => ({ ...E.newRun(), money: 0, plans: o.plans || [], contract: { task: { v }, weather: o.w || 'clear', cond: o.c || 'none', foe: o.foe || 'sosed' } });
const ev = (r, ...keys) => E.evaluate(r, keys.map((key, id) => ({ id, key, lvl: 0 })));
for (const k in PARTS) { assert(ICONS[k], 'нет рисунка ' + k); PARTS[k].v.forEach(v => assert(VERBS[v])); }
for (const k in FOES) assert(FACES[k], 'нет портрета ' + k);
for (const v in VERBS) assert(Object.values(PARTS).some(p => p.v.includes(v) && p.r < 3), 'не купить действие ' + v);
[...TASKS, FINAL_TASK].forEach(t => t.v.forEach(v => assert(VERBS[v], t.name)));
let r = ev(run(['lift', 'move']), 'rezinka', 'rychag', 'telezhka');
assert(r.complete); assert.equal(r.force, 26); assert.equal(r.mult, 8); assert.equal(r.total, 208);
assert(!ev(run(['lift', 'move']), 'rezinka', 'telezhka', 'rychag').complete, 'порядок важен');
assert.equal(ev(run(['lift']), 'rychag', 'rezinka').parts[0].jam, 'нет энергии');
assert(ev(run(['lift'], { c: 'reverse' }), 'rychag', 'rezinka').complete);
assert(ev(run(['lift'], { w: 'tornado' }), 'rychag', 'rezinka').complete);
assert(ev(run(['take', 'lift']), 'rezinka', 'kryuk').complete, 'одна деталь закрывает два шага');
assert.equal(ev(run(['throw']), 'kot', 'rezinka').parts[0].jam, 'не последний');
assert.equal(ev(run(['saw'], { c: 'quiet' }), 'rezinka', 'pila').parts[1].jam, 'шумит');
assert(ev(run(['saw'], { c: 'quiet' }), 'rezinka', 'pila', 'podushka').complete, 'подушка глушит');
assert(ev(run(['lift'], { plans: ['sinyaya'] }), 'rychag').complete);
assert.equal(ev(run(['lift'], { foe: 'kosmos' }), 'rezinka', 'rezinka').parts[1].jam, 'повтор');
// деталей в бою не становится больше или меньше; первая рука всегда закрывает задание
for (let i = 0; i < 400; i++) {
  const g = E.newRun(), b = E.startBattle(g), t = g.contract.task.v;
  assert(b.hand.some(c => PARTS[c.key].give > 1) && t.every(v => b.hand.some(c => PARTS[c.key].v.includes(v))));
  g.contract.weather = E.pick(Object.keys(WEATHER)); g.contract.cond = E.pick(Object.keys(CONDS)); g.contract.foe = E.pick(Object.keys(FOES)); g.plans = E.shuffle(Object.keys(PLANS)).slice(0, 5); E.startBattle(g);
  for (;;) { const q = g.battle; q.slots = q.hand.splice(0, q.size); if (q.swaps && i % 2) { E.swap(g); q.slots = q.hand.splice(0, q.size); } const x = E.launch(g); assert(Number.isFinite(x.total) && x.total >= 0); assert.equal(q.hand.length + q.draw.length + q.discard.length, 18); if (x.won || x.lost) break; }
}
for (let i = 0; i < 300; i++) { const g = E.newRun(); g.n = i % 15; g.contract = E.rollContract(g); E.rollShop(g); const m = E.missingVerbs(g, g.contract.task); if (m.length) assert(g.shop.parts.some(p => PARTS[p.key].v.includes(m[0]))); assert(!(FOES[g.contract.foe].bad || []).includes(g.contract.cond)); }
console.log('Все проверки прошли.');
