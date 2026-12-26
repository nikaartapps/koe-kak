// Бот-изобретатель: получает случайную руку и ищет рабочую машину перебором и мелкими правками.
// node tools/bot.js run играет забеги целиком; node tools/bot.js [задание] показывает по каждому заданию и этапу, как часто оно вообще решается.
import { fork } from 'node:child_process';
import * as E from '../js/engine.js';
import { TASKS, PARTS } from '../js/data.js';
import { Sim, attached, blueprint, isRotor, isBelt, isFrame } from '../js/sim.js';
const R = Math.random, D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const clean = b => { const s = attached(b); return b.filter(p => s.has(p)); };
const cellOk = (m, p, W, H) => p.x >= 0 && p.y >= 0 && p.x < W && p.y < H && (isRotor(p) ? m.filter(q => q !== p && isRotor(q) && q.x === p.x && q.y === p.y).length < 1 + m.some(q => q.key === 'val' && q.x === p.x && q.y === p.y) : isBelt(p) || !m.some(q => q !== p && isFrame(q) && q.x === p.x && q.y === p.y));
const onto = (m, c, W, H) => { const H1 = m.filter(p => PARTS[p.key]?.host); if (!H1.length) return null; const h = E.pick(R() < .5 ? (H1.filter(p => PARTS[p.key].torque).length ? H1.filter(p => PARTS[p.key].torque) : H1) : H1), p = { ...c, x: h.x, y: h.y, rot: E.rnd(4) }; if (isBelt(p)) { const g = E.pick(H1); p.x2 = g.x; p.y2 = g.y; return g === h ? null : p; } return cellOk(m, p, W, H) ? p : null; };
function random(hand, W, H) {
  const m = [{ id: 0, key: 'cargo', x: E.rnd(W), y: E.rnd(2) + (R() < .8 ? 1 : 0), rot: 0 }], pool = E.shuffle(hand); let n = 2 + E.rnd(6);
  for (const c of pool.filter(isFrame)) { if (!n--) break; for (let t = 0; t < 12; t++) { const q = E.pick(m), [dx, dy] = E.pick(D), p = { ...c, x: q.x + dx, y: R() < .3 ? 0 : q.y + dy, rot: R() < .6 ? 0 : E.rnd(4) }; if (cellOk(m, p, W, H)) { m.push(p); break; } } }
  for (const c of pool.filter(p => !isFrame(p))) if (R() < (c.key === 'koleso' ? .8 : .3)) { const p = onto(m, c, W, H); if (p) m.push(p); } return m;
}
function mutate(s, hand, W, H) {
  const m = s.m.map(p => ({ ...p })), plan = s.plan.map(p => [...p]), k = R();
  if (k < .25) { const p = E.pick(m), q = isFrame(p) ? { ...p, x: E.rnd(W), y: E.rnd(H) } : onto(m.filter(o => o !== p), p, W, H); if (q) { const i = m.indexOf(p), o = isFrame(q) && m.find(o => o !== p && isFrame(o) && o.x === q.x && o.y === q.y); if (o) { o.x = p.x; o.y = p.y; } m[i] = q; } }
  else if (k < .4) { E.pick(m).rot = E.rnd(4); } else if (k < .5 && m.length > 2) { m.splice(1 + E.rnd(m.length - 1), 1); }
  else if (k < .78) { const c = E.pick(hand); if (c && !m.some(p => p.id === c.id)) { const p = isFrame(c) ? { ...c, x: E.rnd(W), y: E.rnd(H), rot: E.rnd(4) } : onto(m, c, W, H); if (p && cellOk(m, p, W, H)) m.push(p); } }
  else if (plan.length) { const p = E.pick(plan); p[0] = R() < .5 ? Math.max(.1, p[0] + (R() - .5)) : R() * 7; }
  return { m, plan };
}
export function solve(run, budget = 260, goal = Infinity) {
  const b = run.battle, hand = b.hand, W = b.cols, H = b.rows, fix = s => { s.m = clean(s.m); s.plan = s.m.filter(p => ['cargo', 'pruzhina', 'raketa', 'petarda', 'shar', 'parashut'].includes(p.key)).map(p => s.plan.find(q => q[1] === p.id) || [p.key === 'cargo' || p.key === 'shar' ? 99 : R() * 5, p.id]); return s; };
  const go = s => { const r = new Sim({ parts: s.m, contract: run.contract, n: run.n, plans: run.plans }).run(s.plan); s.r = r; s.v = r.total + r.best * 50 - s.m.length; return s; }; let pool = [];
  for (let i = 0; i < budget; i++) { const s = go(fix(i < budget * .3 || R() < .1 ? { m: random(hand, W, H), plan: [] } : mutate(E.pick(pool.slice(0, 6)), hand, W, H))); pool.push(s); pool.sort((x, y) => y.v - x.v); pool.length = Math.min(pool.length, 12); if (pool[0].r.total >= goal) break; }
  return pool[0];
}
// забег целиком: случайные покупки, три запуска, все погоды и подвохи
function play(budget) {
  const r = E.newRun(); for (;;) {
    if (r.n) { E.rollShop(r); for (let i = 0; i < 4; i++) E.buyPart(r, i); for (let i = 0; i < 2; i++) E.buyPlan(r, i); }
    E.startBattle(r); let res; for (;;) { const s = solve(r, budget, r.battle.target); res = E.finish(r, s.r); if (res.won || res.lost) break; }
    if (res.lost) return [r.n, r.contract.task.kind, r.contract.weather, r.contract.cond, r.battle.top + ' из ' + r.battle.target].join(' '); if (r.n === E.LAST - 1) return E.LAST + ' долетел'; E.advance(r); if (r.gift) E.takeGift(r, r.gift[0]);
  }
}
if (process.argv[1].endsWith('bot.js') && process.argv[2] === 'run') {
  if (process.send) { for (let i = 0; i < 4; i++) process.send(play(150)); process.disconnect(); } else { const all = []; for (let i = 0; i < 6; i++) fork(process.argv[1], ['run']).on('message', m => all.push(m)); process.on('exit', () => console.log(all.sort((a, b) => parseInt(a) - parseInt(b)).join('\n'))); }
} else if (process.argv[1].endsWith('bot.js')) {
  if (process.send) { const [, , kind, N] = process.argv; for (const n of [1, 5, 10]) { const v = []; let show = ''; for (let i = 0; i < N; i++) { const r = E.newRun(); r.n = n; for (let j = 0; j < n; j++) E.addCard(r, E.pick(['disk', 'pedali', 'raketa', 'shar', 'reyka', 'lopasti', 'pruzhina', 'kirpich', 'izolenta', 'motor', 'koleso2', 'plecho'])); if (kind === 'saw') E.addCard(r, 'disk'); r.contract = { task: { kind }, weather: 'clear', cond: 'none', foe: 'sosed', seed: 1 + E.rnd(999) }; E.startBattle(r); const s = solve(r, 260); v.push(s.r); show = s.m.map(p => `${p.key}${p.rot || ''}@${p.x},${p.y}`).join(' ') + ' ' + JSON.stringify(s.plan.filter(p => p[0] < 20).map(p => [+p[0].toFixed(1), p[1]])); } v.sort((a, b) => a.total - b.total); process.send([kind, n, v.filter(x => x.ok).length / N, v.map(x => x.total), show]); } process.disconnect(); }
  else for (const k of process.argv[2] ? [process.argv[2]] : Object.keys(TASKS).filter(k => k !== 'free')) fork(process.argv[1], [k, 6]).on('message', ([kind, n, ok, v, show]) => console.log(kind.padEnd(8), 'этап', String(n + 1).padEnd(3), 'решено', Math.round(ok * 100) + '%', v.join(' '), n === 5 ? '\n    ' + show : ''));
}
