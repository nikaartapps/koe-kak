// Правила без интерфейса: этот файл работает и в браузере, и в node (для проверок и бота).
import { PARTS, STARTER, PLANS, MAX_PLANS, TASKS, FINAL_TASK, WEATHER, CONDS, FOES, NORMAL_FOES, LEVELS, MOTION } from './data.js';

export const rnd = n => Math.floor(Math.random() * n);
export const pick = a => a[rnd(a.length)];
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const PER_LEVEL = 3;
export const LAST = LEVELS.length * PER_LEVEL;
const TARGETS = [280, 340, 380, 460, 540, 560, 660, 700, 720, 800, 850, 1080];

export const target = n => n < LAST ? TARGETS[n] : Math.round(TARGETS[LAST - 1] * 1.35 ** (n - LAST + 1) / 10) * 10;
export const levelOf = n => Math.min(Math.floor(n / PER_LEVEL), LEVELS.length - 1);
export const isBoss = n => n % PER_LEVEL === PER_LEVEL - 1;

export function newRun() {
  const run = { v: 1, n: 0, money: 4, uid: 0, deck: [], plans: [], best: 0, removed: 0, screen: 'contract' };
  STARTER.forEach(k => addCard(run, k));
  run.contract = rollContract(run);
  return run;
}
export const addCard = (run, key) => { const c = { id: ++run.uid, key, lvl: 0 }; run.deck.push(c); return c; };
export const deckVerbs = run => new Set(run.deck.flatMap(c => PARTS[c.key].v));
export const missingVerbs = (run, task) => { const have = deckVerbs(run); return task.v.filter(v => !have.has(v)); };

// ——— контракт: задача, погода, подвох ———
function rollTask(run, not) {
  const n = run.n;
  if (n === LAST - 1) return FINAL_TASK;
  const tier = n < 3 ? [1] : n < 5 ? [1, 2] : n < 8 ? [2] : n < 10 ? [2, 3] : [3];
  const miss = n === 0 ? 0 : 1;
  const pool = TASKS.filter(t => tier.includes(t.t) && t.name !== not && missingVerbs(run, t).length <= miss);
  return pick(pool.length ? pool : TASKS.filter(t => tier.includes(t.t) && t.name !== not));
}
function rollWeather(run, not) {
  if (run.n === 0) return 'clear';
  return pick(Object.keys(WEATHER).filter(k => k !== not && (run.n < 3 || k !== 'clear')));
}
function rollCond(run, foe, not) {
  if (run.n < 2) return 'none';
  if (run.n === LAST - 1) return 'moon';
  const bad = FOES[foe].bad || [];
  return pick(Object.keys(CONDS).filter(k => k !== not && !bad.includes(k) && (run.n < 5 || k !== 'none')));
}
export function rollContract(run) {
  const foe = isBoss(run.n) ? Object.keys(FOES).find(k => FOES[k].boss === levelOf(run.n)) : run.n === 0 ? 'sosed' : pick(NORMAL_FOES);
  return { task: rollTask(run), weather: rollWeather(run), cond: rollCond(run, foe), foe, rolls: 0 };
}
export const canReroll = (run, what) => run.n > 0 && !(run.n === LAST - 1 && what !== 'weather') && !(what === 'cond' && run.n < 2);
export const rerollCost = run => run.contract.rolls === 0 ? 0 : run.contract.rolls * 2;
export function reroll(run, what) {
  const cost = rerollCost(run), c = run.contract;
  if (!canReroll(run, what) || run.money < cost) return false;
  run.money -= cost; c.rolls++;
  if (what === 'task') c.task = rollTask(run, c.task.name);
  if (what === 'weather') c.weather = rollWeather(run, c.weather);
  if (what === 'cond') c.cond = rollCond(run, c.foe, c.cond);
  return true;
}
export const contractTarget = run => Math.round(target(run.n) * (CONDS[run.contract.cond].k || 1) / 10) * 10;

// ——— свалка ———
const price = key => [0, 3, 5, 8][PARTS[key].r];
function rollPart(run) {
  const x = Math.random(), lv = levelOf(run.n);
  const r = x < 0.06 + lv * 0.08 ? 3 : x < 0.45 + lv * 0.1 ? 2 : 1;
  return pick(Object.keys(PARTS).filter(k => PARTS[k].r === r));
}
export function rollShop(run) {
  const keys = [];
  const miss = missingVerbs(run, run.contract.task);
  if (miss.length) keys.push(pick(Object.keys(PARTS).filter(k => PARTS[k].v.includes(miss[0]) && PARTS[k].r < 3)));
  while (keys.length < 4) { const k = rollPart(run); if (!keys.includes(k)) keys.push(k); }
  const plans = shuffle(Object.keys(PLANS).filter(k => !run.plans.includes(k))).slice(0, 2);
  run.shop = {
    parts: shuffle(keys).map(key => ({ key, price: price(key) })), plans: plans.map(key => ({ key, price: PLANS[key].price })),
    rolls: run.shop?.n === run.n ? run.shop.rolls : 0, fixed: run.shop?.n === run.n ? run.shop.fixed : 0, n: run.n,
  };
}
export const shopRollCost = run => 1 + run.shop.rolls;
export const upgradeCost = run => 3 + run.shop.fixed * 2;
export const removeCost = run => 2 + run.removed;
export function buyPart(run, i) {
  const it = run.shop.parts[i];
  if (!it || it.sold || run.money < it.price) return false;
  run.money -= it.price; it.sold = true; addCard(run, it.key); return true;
}
export function buyPlan(run, i) {
  const it = run.shop.plans[i];
  if (!it || it.sold || run.money < it.price || run.plans.length >= MAX_PLANS) return false;
  run.money -= it.price; it.sold = true; run.plans.push(it.key); return true;
}
export const sellPrice = key => Math.floor(PLANS[key].price / 2);
export function sellPlan(run, key) { run.plans = run.plans.filter(k => k !== key); run.money += sellPrice(key); }
export function upgrade(run, id) {
  const cost = upgradeCost(run); if (run.money < cost) return false;
  run.money -= cost; run.shop.fixed++; run.deck.find(c => c.id === id).lvl++; return true;
}
export function remove(run, id) {
  const cost = removeCost(run); if (run.money < cost || run.deck.length <= 10) return false;
  run.money -= cost; run.removed++; run.deck = run.deck.filter(c => c.id !== id); return true;
}
export function rerollShop(run) {
  const cost = shopRollCost(run); if (run.money < cost) return false;
  run.money -= cost; run.shop.rolls++; rollShop(run); return true;
}

// ——— бой ———
export function startBattle(run) {
  const { cond, foe } = run.contract, has = k => run.plans.includes(k);
  const b = {
    draw: shuffle(run.deck.map(c => ({ ...c }))), hand: [], slots: [], discard: [], score: 0, target: contractTarget(run),
    size: 5 + has('mesto') - (cond === 'cramped') - (foe === 'kran'),
    handSize: 7 + has('karman'), launches: 3 + has('dubl') - (cond === 'deadline'),
    swaps: cond === 'tender' || foe === 'prorab' ? 1 : 3, drawn: 0,
  };
  run.battle = b;
  if (run.n === 0) { // первая рука всегда собирается
    const order = ['rezinka', ...run.contract.task.v.map(v => run.deck.find(c => PARTS[c.key].v.includes(v)).key)];
    for (const k of order.reverse()) { const i = b.draw.findIndex(c => c.key === k); if (i >= 0) b.draw.push(...b.draw.splice(i, 1)); }
  }
  refill(run);
  return b;
}
export function refill(run) {
  const b = run.battle, fresh = [];
  while (b.hand.length + b.slots.length < b.handSize) {
    if (!b.draw.length) { if (!b.discard.length) break; b.draw = shuffle(b.discard); b.discard = []; }
    const c = b.draw.pop(); b.drawn++;
    c.hidden = run.contract.weather === 'fog' && b.drawn % 3 === 0;
    b.hand.push(c); fresh.push(c.id);
  }
  return fresh;
}
export function swap(run) {
  const b = run.battle; if (!b.swaps || !b.slots.length) return false;
  b.swaps--; b.discard.push(...b.slots); b.slots = []; refill(run); return true;
}
// Порядок, в котором энергия проходит детали (индексы мест)
export function flow(run, n) {
  const o = [...Array(n).keys()];
  if (run.contract.weather === 'tornado' && n > 1) [o[0], o[n - 1]] = [o[n - 1], o[0]];
  return run.contract.cond === 'reverse' ? o.reverse() : o;
}

export function evaluate(run, cards) {
  const { task, weather, cond, foe } = run.contract, plan = k => run.plans.includes(k);
  const order = flow(run, cards.length), seq = order.map(i => cards[i]);
  const count = tag => seq.filter(c => PARTS[c.key].tags.includes(tag)).length;
  let energy = 0, force = 0, mult = 1, step = 0, worked = 0, loud = 0, taped = false;
  let next = { add: 0, mul: 1, free: false, cost: 0 }, prev = null;
  const out = [], seen = new Set();
  seq.forEach((c, i) => {
    const p = PARTS[c.key], left = seq[i - 1], right = seq[i + 1], is = t => p.tags.includes(t);
    const v = c.key === 'zerkalo' ? (prev?.v || []) : p.v, does = (...a) => a.some(x => v.includes(x));
    const noisy = is('loud') && left?.key !== 'podushka' && right?.key !== 'podushka';
    let cost = p.cost + next.cost;
    if (weather === 'ice' && does('balance')) cost++;
    if (cond === 'moon' && does('lower')) cost++;
    if (next.free) cost = 0;
    let jam = '';
    if (weather === 'rain' && is('fire')) jam = 'погасло';
    else if (weather === 'heat' && is('live')) jam = 'спит';
    else if (cond === 'quiet' && noisy) jam = 'шумит';
    else if (cond === 'blackout' && is('el')) jam = 'нет света';
    else if (foe === 'kosmos' && seen.has(c.key)) jam = 'повтор';
    else if (c.key === 'kot' && right) jam = 'не последний';
    else if (energy < cost) jam = 'нет энергии';
    seen.add(c.key);
    if (jam && plan('sinyaya') && !taped) { taped = true; jam = ''; }
    const r = { slot: order[i], id: c.id, jam, f: 0, m: 0, steps: [], v };
    const boost = next; next = { add: 0, mul: 1, free: false, cost: 0 };
    if (!jam) {
      energy = Math.max(0, energy - cost);
      let f = p.f + c.lvl * (p.give ? 5 : 12) + boost.add;
      if (c.key === 'zerkalo') f += prev?.f || 0;
      if (c.key === 'palka') f += 5 * count('wood');
      if (c.key === 'magnit') f += 7 * count('metal');
      if (c.key === 'mahovik') f += 12 * energy;
      if (plan('zodchestvo') && is('wood')) f += 8;
      f *= boost.mul;
      if (does(...MOTION)) f *= weather === 'wind' ? 1.5 : weather === 'storm' ? 0.5 : 1;
      if (weather === 'thunder') f *= is('el') ? 2 : is('metal') ? 0.5 : 1;
      if (weather === 'ice' && does('move')) f *= 2;
      if (weather === 'heat' && is('fire')) f *= 2;
      if (cond === 'moon' && does('lift', 'throw')) f *= 2;
      if (cond === 'woodday' && is('wood')) f *= 2;
      if (plan('provodka') && is('el')) f *= 2;
      if (plan('kostyor') && is('fire')) f *= 2;
      if (foe === 'babka' && noisy) f *= 0.5;
      if (cond === 'fragile') f = Math.min(f, 25);
      if (foe === 'kruzhok' && i === 0) f = 0;
      r.f = Math.round(f);
      energy += p.give + (p.give ? c.lvl : 0) + (c.key === 'homyak' && i === 0 ? 2 : 0);
      let m = 0;
      if (c.key === 'navoz' && (left?.key === 'palka' || right?.key === 'palka')) m += 2;
      if (c.key === 'podushka' || c.key === 'golub') m += 1;
      if (plan('metallolom') && is('metal')) m += 0.5;
      if (plan('zoopark') && is('live')) m += 2;
      if (plan('tryapki') && is('soft')) m += 1;
      if (plan('rev') && noisy) m += 1;
      if (c.key === 'svechka') next.add = 12;
      if (c.key === 'shesternya') next.mul = 2;
      if (c.key === 'izolenta') next.free = true;
      if (c.key === 'petarda') next.cost = 1;
      const used = new Set();
      while (step < task.v.length && v.includes(task.v[step]) && !used.has(task.v[step])) {
        used.add(task.v[step]); r.steps.push(task.v[step]); step++; m += step + plan('gost'); // шаги дорожают: +1, +2, +3, +4
      }
      r.m = m; force += r.f; mult += m; worked++; if (noisy) loud++;
    }
    prev = { f: r.f, v };
    r.energy = energy; r.force = force; r.mult = mult; out.push(r);
  });
  const bonus = [];
  if (plan('zapas') && energy) { force += energy * 12; bonus.push(['Запас хода', `сила +${energy * 12}`]); }
  if (plan('smeta') && run.money && worked) { const x = Math.min(60, run.money * 2); force += x; bonus.push(['Раздутая смета', `сила +${x}`]); }
  const complete = step === task.v.length;
  if (complete) { mult *= 2; bonus.push(['Задание выполнено', 'толк ×2']); }
  if (plan('tishina') && worked && !loud) { mult *= 1.5; bonus.push(['Тихий час', 'толк ×1,5']); }
  if (plan('minimal') && worked && seq.length <= 3) { mult *= 2; bonus.push(['Меньше значит больше', 'толк ×2']); }
  if (plan('cepochka') && worked >= 5) { mult *= 1.5; bonus.push(['Длинная цепочка', 'толк ×1,5']); }
  mult = Math.round(mult * 100) / 100;
  return { parts: out, force, mult, total: Math.round(force * mult), step, complete, energy, bonus, unknown: cards.some(c => c.hidden) };
}

// Запуск: считает очки, убирает детали в сброс, применяет характер соперника. Возвращает разбор и что случилось.
export function launch(run) {
  const b = run.battle, res = evaluate(run, b.slots), foe = run.contract.foe, events = [];
  b.score += res.total; b.launches--; run.best = Math.max(run.best, res.total);
  b.discard.push(...b.slots); b.slots = [];
  const won = b.score >= b.target;
  if (!won && b.launches > 0) {
    if (foe === 'belka' && b.hand.length) { const c = b.hand.splice(rnd(b.hand.length), 1)[0]; b.discard.push(c); events.push(c.hidden ? 'Белка утащила закрытую деталь.' : `Белка утащила деталь «${PARTS[c.key].name}».`); }
    if (foe === 'ded') { const x = Math.round(b.target * 0.1); b.target += x; events.push(`Дед докрутил ещё ${x} очков.`); }
    if (foe === 'vorona' && run.money) { run.money--; events.push('Ворона унесла гайку.'); }
    refill(run);
  }
  return { ...res, won, lost: !won && b.launches <= 0, events };
}
export function reward(run) {
  const b = run.battle, c = CONDS[run.contract.cond];
  const rows = [['Работа', isBoss(run.n) ? 10 : 7]];
  if (b.launches) rows.push(['Лишние запуски', b.launches * 2]);
  if (c.pay) rows.push([c.name, c.pay]);
  if (run.plans.includes('premiya')) rows.push(['Премия', 3]);
  return rows;
}
export function advance(run) {
  run.money += reward(run).reduce((s, r) => s + r[1], 0);
  if (isBoss(run.n) && run.n < LAST - 1) run.gift = shuffle(Object.keys(PLANS).filter(k => !run.plans.includes(k))).slice(0, 3);
  run.n++; run.battle = null; run.contract = rollContract(run);
}
export function takeGift(run, key) { // после босса чертёж бесплатно; если места нет, вместо него гайки
  if (key && run.plans.length < MAX_PLANS) run.plans.push(key); else run.money += 5;
  run.gift = null;
}
