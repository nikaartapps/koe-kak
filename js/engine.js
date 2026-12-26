// Правила забега: контракты, колода, свалка, бой. Без интерфейса и без физики.
import { PARTS, STARTER, PLANS, MAX_PLANS, TASKS, WEATHER, CONDS, FOES, NORMAL_FOES, LEVELS, MOVERS, ROUND } from './data.js';
export const rnd = n => Math.floor(Math.random() * n);
export const pick = a => a[rnd(a.length)];
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const PER_LEVEL = 3, LAST = LEVELS.length * PER_LEVEL;
const TARGETS = [400, 400, 400, 450, 500, 600, 800, 900, 950, 1000, 1050, 1100];
export const levelOf = n => Math.min(Math.floor(n / PER_LEVEL), LEVELS.length - 1);
export const isBoss = n => n % PER_LEVEL === PER_LEVEL - 1;
export const target = run => (run.n < LAST ? TARGETS[run.n] : Math.min(1350, TARGETS[LAST - 1] + (run.n - LAST + 1) * 20)) + (FOES[run.contract.foe].add || 0);

export function newRun() {
  const run = { v: 2, n: 0, money: 4, uid: 0, deck: [], plans: [], best: 0, hit: 0, removed: 0, screen: 'contract' };
  STARTER.forEach(k => addCard(run, k)); run.contract = rollContract(run); return run;
}
export const addCard = (run, key) => { const c = { id: ++run.uid, key, lvl: 0 }; run.deck.push(c); return c; };
export const missing = run => { const need = TASKS[run.contract.task.kind].needs; return need && !run.deck.some(c => need.includes(c.key)) ? need : null; };

function rollTask(run, not) {
  const n = run.n; if (n === 0) return { kind: 'deliver', name: 'Посылка соседу' }; if (n === LAST - 1) return { kind: 'moon', name: TASKS.moon.names[0] };
  const kind = pick(Object.keys(TASKS).filter(k => TASKS[k].from <= n && k !== not && k !== run.last)); return { kind, name: pick(TASKS[kind].names) };
}
// сочетания, при которых задание теряет смысл
const CLASH = { moon: ['tornado', 'wind', 'storm', 'heat'] };
function rollWeather(run, not, cond) { if (run.n === 0) return 'clear'; return pick(Object.keys(WEATHER).filter(k => k !== not && !(CLASH[cond] || []).includes(k) && (run.n < 3 || k !== 'clear') && (run.n > 3 || !['tornado', 'ice'].includes(k)))); }
function rollCond(run, not, weather, kind) { if (run.n < 2) return 'none'; return pick(Object.keys(CONDS).filter(k => k !== not && !(CLASH[k] || []).includes(weather) && (run.n < 6 || k !== 'none') && !(kind === 'moon' && ['moon', 'heavy', 'bumpy'].includes(k)) && !(kind === 'saw' && k === 'quiet'))); }
export function rollContract(run) {
  const foe = isBoss(run.n) ? Object.keys(FOES).find(k => FOES[k].boss === levelOf(run.n)) : run.n === 0 ? 'sosed' : pick(NORMAL_FOES), task = rollTask(run), cond = rollCond(run, null, null, task.kind);
  return { task, cond, weather: rollWeather(run, null, cond), foe, rolls: 0, seed: 1 + rnd(1e6) };
}
export const canReroll = (run, w) => run.n > 0 && !(w === 'task' && run.n === LAST - 1) && !(w === 'cond' && run.n < 2);
export const rerollCost = run => run.contract.rolls * 2;
export function reroll(run, w) {
  const cost = rerollCost(run), c = run.contract; if (!canReroll(run, w) || run.money < cost) return false; run.money -= cost; c.rolls++;
  if (w === 'task') { c.task = rollTask(run, c.task.kind); c.seed = 1 + rnd(1e6); if (c.task.kind === 'saw' && c.cond === 'quiet') c.cond = 'none'; }
  if (w === 'weather') c.weather = rollWeather(run, c.weather, c.cond); if (w === 'cond') c.cond = rollCond(run, c.cond, c.weather, c.task.kind); return true;
}
// ——— свалка ———
const price = k => [0, 3, 5, 8][PARTS[k].r];
export function rollShop(run) {
  const keys = [], lv = levelOf(run.n), miss = missing(run); if (miss) keys.push(miss[0]);
  while (keys.length < 4) { const x = Math.random(), r = x < .08 + lv * .06 ? 3 : x < .55 + lv * .08 ? 2 : 1, k = pick(Object.keys(PARTS).filter(k => PARTS[k].r === r)); if (!keys.includes(k)) keys.push(k); }
  const same = run.shop?.n === run.n; run.shop = { n: run.n, rolls: same ? run.shop.rolls : 0, fixed: same ? run.shop.fixed : 0, parts: shuffle(keys).map(key => ({ key, price: price(key) })), plans: shuffle(Object.keys(PLANS).filter(k => !run.plans.includes(k))).slice(0, 2).map(key => ({ key, price: PLANS[key].price })) };
}
export const shopRollCost = run => 1 + run.shop.rolls, upgradeCost = run => 3 + run.shop.fixed * 2, removeCost = run => 2 + run.removed, sellPrice = k => Math.floor(PLANS[k].price / 2);
export function buyPart(run, i) { const it = run.shop.parts[i]; if (!it || it.sold || run.money < it.price) return false; run.money -= it.price; it.sold = true; addCard(run, it.key); return true; }
export function buyPlan(run, i) { const it = run.shop.plans[i]; if (!it || it.sold || run.money < it.price || run.plans.length >= MAX_PLANS) return false; run.money -= it.price; it.sold = true; run.plans.push(it.key); return true; }
export function sellPlan(run, k) { run.plans = run.plans.filter(x => x !== k); run.money += sellPrice(k); }
export function upgrade(run, id) { const c = upgradeCost(run); if (run.money < c) return false; run.money -= c; run.shop.fixed++; run.deck.find(x => x.id === id).lvl++; return true; }
export function remove(run, id) { const c = removeCost(run); if (run.money < c || run.deck.length <= 10) return false; run.money -= c; run.removed++; run.deck = run.deck.filter(x => x.id !== id); return true; }
export function rerollShop(run) { const c = shopRollCost(run); if (run.money < c) return false; run.money -= c; run.shop.rolls++; rollShop(run); return true; }
// ——— бой: рука, верстак, запуски ———
export function startBattle(run) {
  const { cond, foe, task } = run.contract, has = k => run.plans.includes(k);
  const b = { draw: shuffle(run.deck.map(c => ({ ...c }))), hand: [], bench: [], top: 0, target: target(run), cols: 5 + has('polka'), rows: cond === 'cramped' ? 3 : 4, launches: 3 + has('dubl') - (cond === 'hurry'), swaps: foe === 'prorab' ? 0 : 3 };
  run.battle = b; b.bench.push({ id: 0, key: 'cargo', x: 2, y: 1, rot: 0 });
  if (cond === 'stolen') { b.draw = b.draw.filter(c => !ROUND.includes(c.key)); ['noga', 'noga', 'kvadrat'].forEach((key, i) => b.draw.splice(rnd(b.draw.length + 1), 0, { id: 'x' + i, key, lvl: 0 })); }
  // в первой руке всегда есть на чём ехать (не обязательно колёса), чем крутить, из чего строить и то, без чего задание не сделать
  const grab = f => { const i = b.draw.findIndex(f); if (i >= 0) b.hand.push(...b.draw.splice(i, 1)); }, mover = c => MOVERS.includes(c.key), first = b.draw.find(mover)?.key;
  grab(mover); grab(c => c.key === first) ; if (b.hand.length < 2) grab(mover); [...new Set(TASKS[task.kind].needs || [])].slice(0, 3).forEach(k => grab(c => c.key === k));
  for (const f of [c => PARTS[c.key].torque, c => PARTS[c.key].torque, c => ['palka', 'korobka'].includes(c.key), c => ['palka', 'korobka'].includes(c.key)]) grab(f);
  deal(run, 10 + 2 * has('karman') - b.hand.length);
  if (run.n === 0) { // первая машина почти готова: остаётся надеть колесо на привод
    b.bench[0].x = 2; let all = [...b.hand, ...b.draw]; for (const [k, x, y] of [['homyak', 1, 0], ['palka', 2, 0], ['palka', 3, 0], ['koleso', 3, 0]]) { const c = all.find(c => c.key === k); all = all.filter(q => q !== c); b.hand = b.hand.filter(q => q !== c); b.draw = b.draw.filter(q => q !== c); b.bench.push({ ...c, x, y, rot: 0 }); }
    if (!b.hand.some(c => c.key === 'koleso')) { const i = b.draw.findIndex(c => c.key === 'koleso'); b.hand.unshift(...b.draw.splice(i, 1)); }
    deal(run, 8 - b.hand.length); }
  return b;
}
export function deal(run, n) { const b = run.battle, out = []; while (n-- > 0 && b.draw.length) { const c = b.draw.pop(); b.hand.push(c); out.push(c.id); } return out; }
export function swap(run, id) { const b = run.battle, i = b.hand.findIndex(c => c.id === id); if (i < 0 || !b.swaps || !b.draw.length) return null; b.swaps--; const [c] = b.hand.splice(i, 1), out = deal(run, 1); b.draw.unshift(c); return out; }
export function finish(run, res) {
  const b = run.battle, foe = run.contract.foe, ev = []; b.launches--; b.top = Math.max(b.top, res.total); run.best = Math.max(run.best, res.total); run.hit = Math.max(run.hit, res.hit); let fresh = [];
  const won = b.top >= b.target, lost = !won && b.launches <= 0;
  if (!won && !lost) {
    if (foe !== 'kran') { fresh = deal(run, 2); if (fresh.length) ev.push('Подвезли ещё деталей.'); }
    if (foe === 'belka' && b.hand.length) { const c = b.hand.splice(rnd(b.hand.length), 1)[0]; ev.push(`Белка утащила деталь «${PARTS[c.key].name}».`); fresh = fresh.filter(i => i !== c.id); }
    if (foe === 'ded') { b.target += 50; ev.push('Дед добавил себе 50 очков.'); } if (foe === 'vorona' && run.money) { run.money--; ev.push('Ворона унесла гайку.'); }
  }
  return { won, lost, events: ev, fresh };
}
export function reward(run) { const c = CONDS[run.contract.cond], rows = [['Работа', isBoss(run.n) ? 10 : 7]]; if (run.battle.launches) rows.push(['Лишние запуски', run.battle.launches * 2]); if (c.pay) rows.push([c.name, c.pay]); if (run.plans.includes('premiya')) rows.push(['Премия', 3]); return rows; }
export function advance(run) { run.money += reward(run).reduce((s, r) => s + r[1], 0); run.last = run.contract.task.kind; if (isBoss(run.n) && run.n < LAST - 1) run.gift = shuffle(Object.keys(PLANS).filter(k => !run.plans.includes(k))).slice(0, 3); run.n++; run.battle = null; run.contract = rollContract(run); }
export function takeGift(run, k) { if (k && run.plans.length < MAX_PLANS) run.plans.push(k); else run.money += 5; run.gift = null; }
