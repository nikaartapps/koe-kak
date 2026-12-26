// Бот проходит много забегов и показывает, где игра слишком лёгкая или тяжёлая.
// sloppy: вероятность, что бот возьмёт не лучший, а средний вариант (ближе к живому игроку).
import * as E from '../js/engine.js';
import { PARTS } from '../js/data.js';
import { fork } from 'node:child_process';
function best(run, sloppy) {
  const b = run.battle, all = [];
  const rec = (sel, rest) => {
    if (sel.length) all.push({ sel, r: E.evaluate(run, sel) });
    if (sel.length < Math.min(b.size, 5)) rest.forEach((c, i) => rec([...sel, c], rest.filter((_, j) => j !== i)));
  };
  rec([], b.hand);
  all.sort((x, y) => y.r.total - x.r.total);
  return Math.random() < sloppy ? all[Math.floor(all.length * 0.02 * Math.random())] : all[0];
}
// measure: бот не проигрывает и доигрывает все запуски; так видно, сколько очков набирается на каждом контракте.
export function play(sloppy, measure) {
  const sums = [];
  const run = E.newRun();
  while (run.n < E.LAST) {
    if (run.n) {
      E.rollShop(run);
      const miss = E.missingVerbs(run, run.contract.task);
      const val = k => PARTS[k].r * 2 + (PARTS[k].v.some(v => miss.includes(v)) ? 20 : 0);
      [...run.shop.parts].sort((a, b) => val(b.key) - val(a.key)).forEach(p => { if (val(p.key) >= 20) E.buyPart(run, run.shop.parts.indexOf(p)); });
      run.shop.plans.forEach((_, i) => E.buyPlan(run, i));
      run.shop.parts.forEach((p, i) => PARTS[p.key].r > 1 && E.buyPart(run, i));
      const weak = run.deck.find(c => ['palka', 'navoz', 'rezinka'].includes(c.key));
      if (weak && run.money >= 6) E.remove(run, weak.id);
      if (run.money >= 5) E.upgrade(run, E.pick(run.deck.filter(c => PARTS[c.key].v.length)).id);
    }
    const b = E.startBattle(run); if (measure) b.target = 1e9;
    for (;;) {
      let m = best(run, sloppy);
      while (!m.r.complete && b.swaps) {
        const need = run.contract.task.v;
        const junk = b.hand.filter(c => !PARTS[c.key].v.some(v => need.includes(v)) && !(PARTS[c.key].give > 1)).slice(0, b.size);
        if (!junk.length) break;
        b.slots = junk; b.hand = b.hand.filter(c => !junk.includes(c)); E.swap(run); m = best(run, sloppy);
      }
      b.slots = m.sel; b.hand = b.hand.filter(c => !m.sel.includes(c));
      const r = E.launch(run);
      if (measure && r.lost) { sums.push(Math.round(b.score)); break; }
      if (r.won) break;
      if (r.lost) return { n: run.n, score: b.score / b.target };
    }
    E.advance(run);
    if (run.gift) E.takeGift(run, E.pick(run.gift));
  }
  return { n: E.LAST, sums };
}
const show = (s, at) => {
  let alive = at.reduce((a, b) => a + b, 0);
  console.log(`небрежность ${s}: из ${alive} дошли до конца ${Math.round(at[E.LAST] / alive * 100)}%`);
  console.log(at.slice(0, E.LAST).map((x, i) => { const p = alive ? Math.round(x / alive * 100) : 0; alive -= x; return `${i + 1}: −${p}%`; }).join('  '));
};
if (process.argv[1].endsWith('bot.js')) {
  if (process.send) { const [s, n, m] = process.argv.slice(2).map(Number); for (let i = 0; i < n; i++) { const r = play(s, m); process.send([s, r.n, r.sums]); } process.disconnect(); }
  else if (process.argv[2] === 'measure') {
    const all = []; let left = 6;
    for (let i = 0; i < 6; i++) fork(process.argv[1], [0.7, 10, 1]).on('message', m => all.push(m[2])).on('exit', () => {
      if (--left) return;
      for (let n = 0; n < E.LAST; n++) { const v = all.map(x => x[n]).sort((a, b) => a - b), q = p => v[Math.floor(v.length * p)]; console.log(n + 1, 'цель', E.target(n), '10%', q(.1), '25%', q(.25), '50%', q(.5), '75%', q(.75)); }
    });
  } else for (const s of [0, 0.7]) {
    const N = +process.argv[2] || 60, at = Array(E.LAST + 1).fill(0); let left = 3;
    for (let i = 0; i < 3; i++) fork(process.argv[1], [s, Math.ceil(N / 3)]).on('message', ([, n]) => at[n]++).on('exit', () => --left || show(s, at));
  }
}
