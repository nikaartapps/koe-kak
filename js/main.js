import { TAGS, PARTS, PLANS, MAX_PLANS, WEATHER, CONDS, FOES, LEVELS, TASKS } from './data.js';
import * as E from './engine.js';
import * as B from './bench.js';
import { Sim, course, attached, idle, blueprint, balance, isRotor, isBelt, isFrame, cellsOf, STEP } from './sim.js';
import { View, icon, SIZE } from './view.js';
import { FACES, svg } from './faces.js';
import { SAMPLES, build, sample } from './samples.js';
import { setSky } from './sky.js';
import * as S from './sound.js';

const app = document.getElementById('app'), $ = (q, el = app) => el.querySelector(q), $$ = (q, el = app) => [...el.querySelectorAll(q)], wait = ms => new Promise(r => setTimeout(r, ms));
const KEY = 'koe-kak-run', BOX = 'koe-kak-box', num = n => String(Math.round(n * 10) / 10).replace('.', ',').replace(/\B(?=(\d{3})+$)/g, ' ');
const HEX = '<svg class="hex" viewBox="0 0 16 16" aria-label="гаек"><path d="M4.500 2h7L15 8l-3.500 6h-7L1 8z"/><circle cx="8" cy="8" r="2.800"/></svg>';
const cash = n => `${n}${HEX}`;
let run = null, info = '', mode = null;
try { run = JSON.parse(localStorage.getItem(KEY)); if (run?.v !== 2) run = null; } catch { run = null; }
const put = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* приватный режим */ } };
const save = () => put(KEY, run);

// ——— общие куски ———
const ic = key => `<canvas class="ic" data-k="${key}"></canvas>`, paint = (el = app) => $$('canvas.ic', el).forEach(c => icon(c, c.dataset.k));
const facts = c => { const p = PARTS[c.key], k = 1 + (c.lvl || 0) * .3, a = [`${num(p.m)} кг`]; if (p.torque) a.push(`момент ${num(p.torque * k)} Н·м`, `${p.speed} рад/с`); if (p.R > .2) a.push(`радиус ${num(p.R)} м`); a.push(`крепление ${Math.round(p.hp * (1 + (c.lvl || 0) * .5))} Дж`, ...p.tags.filter(t => t === 'loud').map(t => TAGS[t])); return a.join(', '); };
const tellPart = c => `<b>${PARTS[c.key].name}.</b> ${PARTS[c.key].text} <span>${facts(c)}.</span>`;
function top() {
  const lv = E.levelOf(run.n), name = run.n >= E.LAST ? 'Сверх плана' : LEVELS[lv];
  const way = run.n >= E.LAST ? '' : `<span class="way" aria-hidden="true">${[...Array(E.LAST)].map((_, i) => `<i class="${E.isBoss(i) ? 'b ' : ''}${i < run.n ? 'd' : i === run.n ? 'now' : ''}"></i>`).join('')}</span>`;
  return `<div class="top"><button data-a="home">Кое-как</button><span class="soft">${name}</span>${way}<span class="sp"></span><button data-a="sound" class="soft snd" aria-pressed="${S.soundOn()}">Звук</button><span class="money">${cash(run.money)}</span></div>`;
}
function show(html, band = null) { stop(); app.innerHTML = html; app.scrollTop = 0; if (band && run) setSky(run.contract.weather, run.contract.cond, band); else setSky(); paint(); }
function go(screen) { run.screen = screen; info = ''; mode = null; save(); render(); }
const SCREENS = { contract, shop, battle, win, gift, over, moon };
const render = () => run ? SCREENS[run.screen]() : title();
const reelBand = () => { if (!$('.versus') || innerWidth <= 760) return [0, 0]; return [Math.max(...$$('.reel > :last-child').map(x => x.getBoundingClientRect().bottom)) + 28, $('.versus').getBoundingClientRect().top]; };
const stageBand = () => { const r = $('.stage')?.getBoundingClientRect(); return r ? [r.top, r.bottom] : [0, 0]; };

// ——— кадры: один цикл на весь экран ———
let raf = 0, frame = null;
function stop() { cancelAnimationFrame(raf); raf = 0; frame = null; shopFloor = null; }
function start(fn) { let last = performance.now(); const tick = now => { raf = requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now; fn(dt); }; cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }

// ——— заставка: по ней ездят настоящие машины ———
function title() {
  show(`<main class="screen title"><h1 aria-label="Кое-как">Кое<i></i>как</h1><canvas class="demo" aria-hidden="true"></canvas>
    <div class="foot"><p>Собери механизм из шестерён, ремней и палок. Масса и инерция настоящие.</p>
    <div class="acts"><button class="lk" data-a="rules">Как играть</button><button class="lk" data-a="box">Песочница</button>${run ? '<button class="lk" data-a="new">Начать заново</button><button class="go" data-a="resume">Продолжить</button>' : '<button class="go" data-a="new">Начать</button>'}</div></div></main>`);
  const v = new View($('.demo')); let i = 0, sim = null, acc = 0;
  const next = () => { sim = new Sim({ parts: build(sample(['Полный привод', 'Шагоход', 'Тележка', 'Паук'][i++ % 4])), contract: { task: { kind: 'free' }, weather: 'clear', cond: 'none', seed: 1 }, n: 0, sandbox: true }); v.cam = null; };
  next(); start(dt => { acc += dt; while (acc > STEP) { sim.step(); acc -= STEP; } if (sim.t > 9) next(); v.world(sim, { bare: true, snap: !v.cam }); });
}
function rules() {
  const row = (k, t) => `<div>${ic(k)}<p>${t}</p></div>`;
  show(`<main class="screen how"><h2>Как играть</h2><div class="rows">
    ${row('palka', '<b>Каркас.</b> Палки, ящики и кирпичи скрепляются с соседними клетками. На них есть ось.')}
    ${row('homyak', '<b>Привод.</b> Хомяк, резинка, педали и мотор крутят то, что надето на их ось.')}
    ${row('koleso', '<b>Колесо.</b> Надень на привод, и оно поедет. Нет колёс? Ноги и квадратное колесо тоже ковыляют.')}
    ${row('shest2', '<b>Шестерни.</b> Большая от маленькой крутится втрое медленнее и втрое сильнее. Соседние шестерни крутятся в разные стороны.')}
    ${row('remen', '<b>Ремень.</b> Передаёт вращение на дальнюю ось, в ту же сторону.')}
    ${row('val', '<b>Вал.</b> Сажает две детали на одну ось, например шестерню и колесо.')}</div>
    <p>Тяжёлое труднее разогнать и труднее остановить. Удар считается в джоулях: если энергия больше, чем держит крепление, деталь оторвётся. Синий крестик на верстаке показывает центр масс.</p>
    <p>Из трёх запусков в зачёт идёт лучший. За шик доплачивают: без круглых колёс +200, сальто вместе с грузом +150, полёт дольше секунды +100.</p>
    <div class="acts"><button class="go" data-a="home">Понятно</button><button class="lk" data-a="box">В песочницу</button></div></main>`);
}

// ——— контракт ———
const BLURB = { task: () => `<p class="soft">${TASKS[run.contract.task.kind].goal}</p>`, weather: () => `<p class="soft">${WEATHER[run.contract.weather].text}</p>`, cond: () => `<p class="soft">${CONDS[run.contract.cond].text}</p>` };
const nameOf = w => w === 'task' ? run.contract.task.name : w === 'weather' ? WEATHER[run.contract.weather].name : CONDS[run.contract.cond].name;
function contract() {
  const c = run.contract, foe = FOES[c.foe], heads = { task: 'Задача', weather: 'Погода', cond: 'Подвох' };
  show(`<main class="screen">${top()}<section class="reels">${Object.keys(heads).map(w => `<div class="reel" data-w="${w}"><span class="soft">${heads[w]}</span><div class="win"><h2>${nameOf(w)}</h2></div><div class="bl">${BLURB[w]()}</div>${E.canReroll(run, w) ? `<button class="lk" data-a="roll" data-w="${w}"></button>` : ''}</div>`).join('')}</section>
    <section class="versus">${svg(FACES[c.foe])}<div class="who"><b>${foe.name}</b><span class="soft">${foe.text}</span></div><div class="goal"><span class="soft">Нужно очков</span><div class="num"></div></div><button class="go" data-a="next">${run.n ? 'На свалку' : 'Собирать'}</button></section></main>`, reelBand);
  costs();
  if (!c.seen) { c.seen = true; save(); ['task', 'weather', 'cond'].forEach((w, i) => spin(w, 500 + i * 350)); }
}
function costs() { const c = E.rerollCost(run); $$('[data-a=roll]').forEach(b => { b.innerHTML = c ? `Перекрутить за ${cash(c)}` : 'Перекрутить бесплатно'; b.disabled = run.money < c; }); $('.goal .num').textContent = num(E.target(run)); $('.money').innerHTML = cash(run.money); }
async function spin(w, ms) {
  const el = $(`.reel[data-w=${w}]`), h = $('h2', el), bl = $('.bl', el), end = nameOf(w); if (!el) return;
  const pool = w === 'task' ? Object.values(TASKS).flatMap(t => t.names) : Object.values(w === 'weather' ? WEATHER : CONDS).map(x => x.name);
  h.className = 'spin'; bl.style.visibility = 'hidden';
  for (let t = 0; t < ms; t += 90) { h.textContent = E.pick(pool); S.click(); await wait(90); if (!h.isConnected) return; }
  h.className = 'stop'; h.textContent = end; bl.innerHTML = BLURB[w](); bl.style.visibility = ''; S.put();
}

// ——— свалка ———
function shop() {
  if (run.shop?.n !== run.n) { E.rollShop(run); save(); }
  const { task, weather, cond } = run.contract, miss = E.missing(run), full = run.plans.length >= MAX_PLANS;
  const lead = `Дальше «${task.name}». ${TASKS[task.kind].goal} ${miss ? `<b class="miss">Нужна деталь «${PARTS[miss[0]].name}», она есть здесь.</b>` : `${WEATHER[weather].name}, ${CONDS[cond].name.toLowerCase()}.`}`;
  const ask = mode === 'up' ? 'Выбери деталь, которую подмотать: она станет на 30% сильнее, а крепление в полтора раза прочнее.' : mode === 'rm' ? 'Выбери деталь, которую выкинуть насовсем.' : info || `Твоя колода, деталей: ${run.deck.length}.`;
  const keep = app.scrollTop;
  show(`<main class="screen shop">${top()}<h2>Свалка</h2><p class="lead soft">${lead}</p>
    <section class="goods"><div class="tray">${run.shop.parts.map((it, i) => `<button class="part ${it.sold ? 'sold' : ''} ${run.money < it.price ? 'poor' : ''}" data-a="buy" data-i="${i}" ${it.sold || run.money < it.price ? 'disabled' : ''}>${ic(it.key)}<span class="nm">${PARTS[it.key].name}</span><span class="tx">${PARTS[it.key].text}</span><span class="kg">${facts(it)}</span><span class="price">${cash(it.price)}</span></button>`).join('')}</div>
    <div>${run.shop.plans.map((it, i) => `<button class="plan ${it.sold ? 'sold' : ''} ${run.money < it.price || full ? 'poor' : ''}" data-a="plan" data-i="${i}" ${it.sold || run.money < it.price || full ? 'disabled' : ''}><div><b>${PLANS[it.key].name}</b><span class="soft">${PLANS[it.key].text}</span></div><span class="price">${cash(it.price)}</span></button>`).join('')}${full ? `<p class="soft">Больше ${MAX_PLANS} чертежей не унести. Продай один ниже.</p>` : ''}</div></section>
    <div class="svc"><button class="lk" data-a="reshop" ${run.money < E.shopRollCost(run) ? 'disabled' : ''}>Порыться ещё за ${cash(E.shopRollCost(run))}</button><button class="lk" data-a="up" ${run.money < E.upgradeCost(run) ? 'disabled' : ''}>Подмотать деталь за ${cash(E.upgradeCost(run))}</button><button class="lk" data-a="rm" ${run.money < E.removeCost(run) || run.deck.length <= 10 ? 'disabled' : ''}>Выкинуть деталь за ${cash(E.removeCost(run))}</button><span class="sp"></span><button class="go" data-a="fight">К заданию</button></div>
    <section class="mine ${mode ? 'picking' : ''}"><p class="soft" aria-live="polite">${ask}</p><div class="deck">${[...run.deck].sort((a, b) => Object.keys(PARTS).indexOf(a.key) - Object.keys(PARTS).indexOf(b.key)).map(c => `<button class="${c.lvl ? 'up' : ''}" data-a="deck" data-id="${c.id}">${ic(c.key)}${PARTS[c.key].name}</button>`).join('')}</div></section>
    ${run.plans.length ? `<section class="mine"><p class="soft">Чертежи</p>${run.plans.map(k => `<div class="plan" style="padding:9px 0"><div><b style="font-size:16px">${PLANS[k].name}</b><span class="soft">${PLANS[k].text}</span></div><button class="lk" data-a="sell" data-k="${k}">Продать за ${cash(E.sellPrice(k))}</button></div>`).join('')}</section>` : ''}</main>`);
  app.scrollTop = keep;
}

// ——— мастерская: верстак, лоток и запуск. Общая для боя и песочницы ———
// w: { list, W, H, contract, n, plans, sandbox, hand(), use(c), give(cards), done(res), changed() }
let shopFloor = null, eat = false;
function workshop(w) {
  shopFloor = window.kk = w; w.view = new View($('.stage canvas')); w.sel = null; w.dirty = 60; w.speed = 1; w.map = () => (w.cache ||= course(w.contract, w.n));
  const again = () => { w.view.fit(); w.dirty = 60; }; w.ro = new ResizeObserver(() => { if (!w.view.cv.isConnected) w.ro.disconnect(); else again(); }); w.ro.observe($('.stage'));
  let acc = 0, snap = true, shown = '';
  start(dt => {
    if (w.sim) {
      const s = w.sim; if (!w.paused) { acc += dt * w.speed; while (acc >= STEP) { s.step(); acc -= STEP; sounds(w, s); if (s.over) break; } } w.view.world(s, {}); gauges(w, s);
      const key = s.actives().map(p => p.id + (p.d.torque ? p.on * p.dir : '')).join(); if (key !== shown) { shown = key; triggers(w, s); } if (s.over) { shown = ''; const r = s.done; halt(w); w.done(r); } return;
    }
    shown = ''; acc = 0; if (w.dirty > 0) { w.dirty--; w.view.bench(w.list, w.W, w.H, w.map(), w.contract.task.kind, { snap, cell: w.over || (w.sel ? spotOf(w.sel) : null), drag: w.drag, cargo: TASKS[w.contract.task.kind].cargo * (w.contract.cond === 'double' ? 2 : 1), fog: w.contract.weather === 'fog' }); snap = false; }
  });
  tray(w); tell(w); w.wake = () => { w.dirty = 60; };
}
const spotOf = p => isBelt(p) ? [[p.x, p.y], [p.x2, p.y2]] : cellsOf(p);
let lastHit = 0;
function sounds(w, s) { for (const e of s.events.splice(0)) { w.said = e; $('.say').textContent = e; } const now = performance.now(), k = s.sparks.at(-1); if (k && k.t === s.t && k.e > 14 && now - lastHit > 90) { lastHit = now; S.hit(k.e); } }
function gauges(w, s) { if ((w.tick = (w.tick || 0) + 1) % 4) return; const e = s.energy(), g = $('.gauge'); g.innerHTML = `<span class="num">${num(e.E < 10 ? e.E : Math.round(e.E))} Дж</span><small>${num(e.v)} м/с, ${num(e.m)} кг</small>`; const b = $('.got'); if (b) b.style.width = Math.min(100, s.progress() * 100) + '%'; }
function weigh(w) { const b = balance(w.list.filter(p => attached(w.list).has(p)), TASKS[w.contract.task.kind].cargo * (w.contract.cond === 'double' ? 2 : 1)); $('.gauge').innerHTML = `<span class="num">${num(b.m)} кг</span><small>вместе с грузом</small>`; }
function tray(w) {
  const t = $('#hand'), keep = t.scrollLeft; t.className = 'tray' + (w.sandbox ? ' all' : '');
  t.innerHTML = w.hand().map(c => `<button class="part ${c.lvl ? 'up' : ''} ${w.pick === c.id ? 'pick' : ''} ${w.fresh?.includes(c.id) ? 'new' : ''}" data-a="pick" data-id="${c.id}">${ic(c.key)}<span class="nm">${PARTS[c.key].name}</span><span class="kg">${num(PARTS[c.key].m)} кг</span></button>`).join('') || '<p class="soft">Все детали на верстаке.</p>'; w.fresh = null; paint(t); t.scrollLeft = keep; weigh(w);
}
function triggers(w, s) { // во время запуска лоток превращается в пульт
  const t = $('#hand'); t.className = 'tray fire'; const list = s.actives().sort((a, b) => (a.key === 'cargo') - (b.key === 'cargo') || !!a.d.torque - !!b.d.torque);
  const seg = (p, d, name, path) => `<button data-a="drive" data-id="${p.id}" data-d="${d}" aria-label="${PARTS[p.key].name}: ${name}" aria-pressed="${(p.on ? p.dir : 0) === d}"><svg viewBox="0 0 16 16"><path d="${path}"/></svg></button>`;
  t.innerHTML = list.map(p => p.d.torque ? `<div class="part motor"><span class="who">${ic(p.key)}<span class="nm">${PARTS[p.key].name}</span></span><span class="seg">${seg(p, -1, 'назад', 'M10 3L5 8l5 5')}${seg(p, 0, 'стоп', 'M4 4h8v8H4z')}${seg(p, 1, 'вперёд', 'M6 3l5 5-5 5')}</span></div>` : `<button class="part on" data-a="fire" data-id="${p.id}">${ic(p.key)}<span class="nm">${p.key === 'cargo' ? 'Отпустить груз' : PARTS[p.key].name}</span></button>`).join(''); paint(t);
}
const empty = w => { const p = idle(w.list)[0]; return p ? `<b>${PARTS[p.key].name}: на оси пусто, крутить нечего.</b> Перетащи колесо или ногу прямо на эту деталь или протяни от неё ремень к колесу.` : ''; };
// нетронутый пример и на ходу помнит, что в нём нажимать
const sig = l => l.map(p => [p.key, p.x, p.y, p.rot].join()).sort().join(' '), told = w => { const s = w.sandbox && SAMPLES.find(s => sig(build(s)) === sig(w.list) && (s.kind || 'free') === w.contract.task.kind); return s && `<span>${s.text}</span>`; };
function tell(w, html) {
  const p = w.sel, d = p && PARTS[p.key]; let h = html;
  if (!h && p) h = p.key === 'cargo' ? '<b>Груз.</b> Его нужно доставить. Он тоже скрепляется с соседями.' : `${empty(w) || tellPart(p)} <span class="does">${d.turn ? '<button class="lk" data-a="turn">Повернуть</button>' : ''}${d.torque ? `<button class="lk" data-a="rev">${p.rev ? 'Крутить вперёд' : 'Крутить назад'}</button><button class="lk" data-a="hold">${p.wait ? 'Включать сразу' : 'Включать вручную'}</button>` : ''}<button class="lk" data-a="off">Убрать</button></span>`;
  $('.info').innerHTML = h || (w.list.length > 1 && !w.after && run?.n !== 0 && empty(w)) || w.hint?.() || '<span>Перетащи деталь на верстак. Нажми на неё, чтобы узнать больше.</span>';
}
function changed(w) { w.pick = null; w.dirty = 60; if (w.sel && !w.list.includes(w.sel)) w.sel = null; w.changed(); tray(w); tell(w); }
function drop(w, c, x, y, end) { // ставит деталь из лотка или двигает стоящую
  const had = w.list.includes(c), card = had ? c : { ...c, rot: c.rot || 0 }, err = B.place(w.list, card, x, y, w.W, w.H, end); if (err) { S.jam(); w.pick = null; tray(w); tell(w, `<b>${err}</b>`); w.dirty = 60; return false; }
  if (!had) w.use(c, card); w.sel = card; S.put(); changed(w); return true;
}
function remove(w, p) { if (!p || p.key === 'cargo') return; w.give(B.take(w.list, p)); w.sel = null; S.click(); changed(w); }
const at = (w, cx, cy) => { const [x, y] = w.view.toWorld(cx, cy); return [Math.floor(x), Math.floor(w.map().start - .22 - y)]; };
const stackAt = (w, x, y) => [...w.list.filter(p => isRotor(p) && p.x === x && p.y === y).reverse(), ...w.list.filter(p => isBelt(p) && ((p.x === x && p.y === y) || (p.x2 === x && p.y2 === y))), ...[B.frameAt(w.list, x, y)].filter(Boolean)];
function launch(w) {
  if (w.sim) return; if (w.list.length < 2) { S.jam(); return tell(w, '<b>К грузу ещё ничего не прикреплено.</b>'); }
  const ok = attached(w.list); w.sel = w.pick = w.over = null; w.said = ''; w.sim = new Sim({ parts: w.list.filter(p => ok.has(p)), contract: w.contract, n: w.n, plans: w.plans, sandbox: w.sandbox }); w.paused = false; w.speed = 1; $('.battle').classList.add('running'); $('.say').textContent = ''; S.note(4); controls(w); tell(w, empty(w) || told(w) || '<span>Приводами можно управлять на ходу: назад, стоп, вперёд.</span>');
}
function halt(w) { w.sim = null; $('.battle').classList.remove('running'); w.view.cam = null; w.dirty = 60; w.view.look(w.W / 2, w.map().start - w.H / 2, w.view.w / (w.W + 1)); controls(w); tray(w); tell(w); if ($('.got')) $('.got').style.width = '0'; }
function controls(w) {
  const b = run?.battle, on = !!w.sim; $('.ctl .btns').innerHTML = w.sandbox
    ? on ? `<button class="lk" data-a="pause">${w.paused ? 'Дальше' : 'Пауза'}</button><button class="lk" data-a="slow">${w.speed < 1 ? 'Обычная скорость' : 'Замедлить'}</button><button class="go" data-a="end">На верстак</button>` : '<button class="lk" data-a="samples">Примеры</button><button class="lk" data-a="setup">Условия</button><button class="lk" data-a="clear">Очистить</button><button class="go" data-a="launch">Запустить</button>'
    : on ? `<button class="lk" data-a="fast">${w.speed > 1 ? 'Обычная скорость' : 'Ускорить'}</button><button class="go" data-a="end">Закончить запуск</button>` : `<button class="lk" data-a="swap" ${b.swaps && w.pick && b.draw.length ? '' : 'disabled'}>${b.swaps ? `Заменить деталь, ещё ${b.swaps}` : 'Замен нет'}</button><button class="go" data-a="launch">Запустить, ещё ${b.launches}</button>`;
}
const STAGE = (extra = '') => `<section class="stage"><canvas aria-label="Верстак"></canvas><p class="say" aria-live="polite"></p><div class="gauge"></div>${extra}</section><section class="ctl"><p class="info" aria-live="polite"></p><div class="btns"></div></section><section class="tray" id="hand"></section>`;

// ——— бой ———
function battle() {
  const c = run.contract, b = run.battle, foe = FOES[c.foe], tag = (o, key) => key === 'none' || key === 'clear' ? '' : `<button data-a="tell" data-n="${o[key].name}" data-t="${o[key].text}">${o[key].name}</button>`;
  show(`<main class="screen battle">${top()}<section class="brief"><div><h2>${TASKS[c.task.kind].goal}</h2><p class="mods">${tag(WEATHER, c.weather)}${tag(CONDS, c.cond)}${run.plans.map(k => tag(PLANS, k)).join('')}</p></div><button class="foe" data-a="tell" data-n="${foe.name}" data-t="${foe.text}">${svg(FACES[c.foe])}<span><b>${foe.name}</b><span class="soft score"></span></span></button></section><div class="race"><i></i><u class="got"></u></div>${STAGE()}</main>`, stageBand);
  const score = () => { $('.score').textContent = b.top ? `${num(b.top)} из ${num(b.target)}` : `Нужно ${num(b.target)}`; $('.race i').style.width = Math.min(100, b.top / b.target * 100) + '%'; $('.money').innerHTML = cash(run.money); };
  const w = { list: b.bench, W: b.cols, H: b.rows, contract: c, n: run.n, plans: run.plans, hand: () => b.hand, use: card => { b.hand.splice(b.hand.findIndex(x => x.id === card.id), 1); }, give: cards => b.hand.push(...cards), changed: () => { save(); controls(w); },
    hint() {
      if (w.after) return w.after; if (run.n > 1) return ''; const wheels = blueprint(b.bench).spins.filter(s => s.rotors.some(r => r.key === 'koleso'));
      if (run.n === 1) return b.launches === 3 ? '<b>Подсказка.</b> Колёс не хватает? Надень на приводы ноги, одну вверх, другую вниз. За машину без колёс дают ещё 200 очков.' : '';
      return wheels.some(s => PARTS[s.host.key].torque) ? '<b>Готово.</b> Хомяк крутит колесо, второе катится само. Запускай.' : '<b>Машина почти готова.</b> Перетащи колесо на хомяка слева: он будет крутить его ось.';
    },
    async done(r) {
      const res = E.finish(run, r); if (res.won) run.screen = 'win'; if (res.lost) run.screen = 'over'; save(); score(); controls(w); w.fresh = res.fresh; tray(w);
      w.after = `<b>${num(r.total)}.</b> ${r.rows.map(x => `${x[0]}: ${x[1]}`).join('. ')}. <span>${[w.said, ...res.events].filter(Boolean).join(' ')}</span>`; tell(w); r.ok ? S.win() : S.lose();
      if (res.won || res.lost) { run.last3 = r.rows; $('.battle').inert = true; await wait(r.ok ? 500 : 1500); if ($('.battle')) go(run.screen); }
    } };
  workshop(w); score(); controls(w); setSky(c.weather, c.cond, stageBand);
}

// ——— песочница ———
let box = null; try { box = JSON.parse(localStorage.getItem(BOX)); } catch { box = null; }
function sandbox() {
  if (!box?.list) box = { list: build(SAMPLES[0]), kind: 'free', weather: 'clear', cond: 'none', n: 3 };
  show(`<main class="screen battle box"><div class="top"><button data-a="home">Кое-как</button><span class="soft where"></span><span class="sp"></span><button data-a="sound" class="soft snd" aria-pressed="${S.soundOn()}">Звук</button></div>${STAGE('<div class="sheet" hidden></div>')}</main>`);
  const all = Object.keys(PARTS).map(key => ({ id: 'k-' + key, key, lvl: 0 }));
  const w = { sandbox: true, list: box.list, W: 7, H: 6, n: box.n, plans: [], hand: () => all, use(c, card) { card.id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }, give() {}, changed: () => put(BOX, box), done() {},
    hint: () => '<span>Все детали без счёта. Машина сохраняется сама.</span>' };
  const cond = () => { w.contract = { task: { kind: box.kind }, weather: box.weather, cond: box.cond, seed: box.seed || 7 }; w.cache = null; w.view && (w.view.cam = null, w.view.look(3.5, w.map().start - 3, w.view.w / 8), w.wake()); setSky(box.weather, box.cond, stageBand); $('.where').textContent = [box.kind === 'free' ? 'Песочница' : TASKS[box.kind].goal.slice(0, -1), box.weather !== 'clear' && WEATHER[box.weather].name, box.cond !== 'none' && CONDS[box.cond].name].filter(Boolean).join(', '); };
  w.conditions = cond; cond(); workshop(w); controls(w); setSky(box.weather, box.cond, stageBand);
}
const CONDS_BOX = ['none', 'moon', 'heavy', 'bumpy', 'weak', 'double', 'fragile'];
function sheet(what) {
  const el = $('.sheet'); if (!el.hidden && el.dataset.w === what) { el.hidden = true; return; } el.hidden = false; el.dataset.w = what;
  const opts = (k, list, name) => `<div class="opts">${list.map(x => `<button data-a="set" data-k="${k}" data-v="${x}" aria-pressed="${box[k] === x}">${name(x)}</button>`).join('')}</div>`;
  const KIND = { free: 'Свободный полигон', deliver: 'Дорога', throw: 'Овраг', lower: 'Крыша, вниз', roof: 'Крыша, вверх', put: 'Контейнер', flip: 'Шкаф', saw: 'Столб', fight: 'Соперник', moon: 'Высота' };
  el.innerHTML = what === 'samples' ? SAMPLES.map((s, i) => `${s.group ? `<h3 class="grp">${s.group}</h3>` : ''}<button class="plan" data-a="sample" data-i="${i}"><div><b>${s.name}</b><span class="soft">${s.text}</span></div></button>`).join('') : `<p class="soft">Место</p>${opts('kind', Object.keys(KIND), x => KIND[x])}<p class="soft">Погода</p>${opts('weather', Object.keys(WEATHER), x => WEATHER[x].name)}<p class="soft">Условие</p>${opts('cond', CONDS_BOX, x => CONDS[x].name)}<button class="go" data-a="setup">Готово</button>`;
}

// ——— итоги ———
function win() {
  const rows = E.reward(run), b = run.battle;
  show(`<main class="screen end">${svg(FACES[run.contract.foe], 'beat')}<h2>Сработало</h2><p style="font-size:18px">${num(b.top)} против ${num(b.target)}. ${FOES[run.contract.foe].name} разводит руками.</p>${run.last3 ? `<p class="soft">${run.last3.map(x => `${x[0]}: ${x[1]}`).join('. ')}.</p>` : ''}
    <div class="bill">${rows.map(r => `<div><span>${r[0]}</span><span>${cash(r[1])}</span></div>`).join('')}<div class="all"><span>Всего</span><span>${cash(rows.reduce((s, r) => s + r[1], 0))}</span></div></div>
    <div class="acts"><button class="go" data-a="collect">Забрать</button></div></main>`);
  $('.beat').style.width = '96px';
}
function gift() {
  show(`<main class="screen end">${top()}<h2 style="font-size:clamp(38px,6vw,84px);margin-top:auto">Чертёж в подарок</h2><p style="font-size:17px" class="soft">Работает до конца забега. ${run.plans.length >= MAX_PLANS ? 'Чертежей уже полный карман, поэтому сейчас только гайки.' : 'Выбери один.'}</p>
    <div class="gifts">${run.gift.map(k => `<button class="plan" data-a="gift" data-k="${k}" ${run.plans.length >= MAX_PLANS ? 'disabled' : ''}><div><b>${PLANS[k].name}</b><span class="soft">${PLANS[k].text}</span></div></button>`).join('')}</div>
    <div class="acts" style="margin-bottom:auto"><button class="lk" data-a="gift">Взять вместо него ${cash(5)}</button></div></main>`);
}
function over() {
  const b = run.battle;
  show(`<main class="screen end"><h2>Развалилось</h2><p style="font-size:18px;max-width:46ch">${FOES[run.contract.foe].name}: ${num(b.target)}. Ты: ${num(b.top)}. Не хватило ${num(b.target - b.top)}.</p>
    <div class="bill"><div><span>Выполнено заданий</span><span>${run.n}</span></div><div><span>Лучший запуск</span><span>${num(run.best)}</span></div><div><span>Самый сильный удар</span><span>${num(Math.round(run.hit))} Дж</span></div></div>
    <div class="acts"><button class="go" data-a="new">Собрать заново</button><button class="lk" data-a="quit">На заставку</button></div></main>`);
}
function moon() {
  show(`<main class="screen end"><h2>Долетело</h2><p style="font-size:18px;max-width:46ch">Из палок, пружин и синей изоленты. Космическое агентство просит чертежи.</p>
    <div class="bill"><div><span>Лучший запуск</span><span>${num(run.best)}</span></div><div><span>Самый сильный удар</span><span>${num(Math.round(run.hit))} Дж</span></div><div><span>Деталей в колоде</span><span>${run.deck.length}</span></div></div>
    <div class="acts"><button class="go" data-a="endless">Играть дальше</button><button class="lk" data-a="new">Начать заново</button></div></main>`);
}

// ——— действия ———
const floor = f => el => { const w = shopFloor; if (w) f(w, el); };
const ACT = {
  new() { run = E.newRun(); go('contract'); }, resume() { render(); }, quit() { run = null; save(); title(); }, rules, box: sandbox, home: title,
  sound(el) { S.toggleSound(); el.setAttribute('aria-pressed', S.soundOn()); },
  roll(el) { if (E.reroll(run, el.dataset.w)) { save(); const { weather, cond, task } = run.contract; costs(); $('.reel[data-w=cond] h2').textContent = CONDS[cond].name; $('.reel[data-w=cond] .bl').innerHTML = BLURB.cond(); spin(el.dataset.w, 550).then(() => $('.versus') && setSky(weather, cond, reelBand)); } },
  next() { if (run.n) go('shop'); else ACT.fight(); }, fight() { E.startBattle(run); go('battle'); },
  buy(el) { if (E.buyPart(run, +el.dataset.i)) { S.note(5); save(); shop(); } }, plan(el) { if (E.buyPlan(run, +el.dataset.i)) { S.note(7); save(); shop(); } },
  reshop() { if (E.rerollShop(run)) { S.put(); save(); shop(); } }, up() { mode = mode === 'up' ? null : 'up'; shop(); $('.mine').scrollIntoView({ block: 'nearest' }); }, rm() { mode = mode === 'rm' ? null : 'rm'; shop(); $('.mine').scrollIntoView({ block: 'nearest' }); },
  deck(el) {
    const id = +el.dataset.id, c = run.deck.find(x => x.id === id);
    if (mode === 'up' && E.upgrade(run, id)) { info = `<b>${PARTS[c.key].name}</b> подмотана изолентой: ${facts(c)}.`; S.note(6); }
    else if (mode === 'rm' && E.remove(run, id)) { info = `${PARTS[c.key].name}: больше не мешает.`; S.put(); } else info = tellPart(c);
    mode = null; save(); shop();
  },
  sell(el) { E.sellPlan(run, el.dataset.k); S.put(); save(); shop(); },
  collect() { const last = run.n === E.LAST - 1; E.advance(run); go(last ? 'moon' : run.gift ? 'gift' : 'contract'); }, gift(el) { E.takeGift(run, el.dataset.k); S.note(7); go('contract'); }, endless() { go('contract'); },
  tell: floor((w, el) => { w.sel = null; w.dirty = 60; tell(w, `<b>${el.dataset.n}.</b> <span>${el.dataset.t}</span>`); }),
  pick: floor((w, el) => { const c = w.hand().find(x => String(x.id) === el.dataset.id); w.sel = null; w.pick = w.pick === c.id ? null : c.id; w.dirty = 60; tray(w); controls(w); tell(w, w.pick ? tellPart(c) + ' <b>Нажми на клетку, чтобы поставить.</b>' : ''); }),
  fire: floor((w, el) => { const p = w.sim?.parts.find(q => q.side === 'me' && String(q.id) === el.dataset.id && !q.belt); if (p && w.sim.trigger(p)) S.fire(p.key); }),
  drive: floor((w, el) => { if (w.sim?.drive(w.sim.parts.find(q => q.side === 'me' && String(q.id) === el.dataset.id && !q.belt), +el.dataset.d)) S.click(); }), rev: floor(w => { w.sel.rev = !w.sel.rev; S.click(); changed(w); }),
  turn: floor(w => { B.turn(w.list, w.sel, w.W, w.H); S.click(); const s = w.sel; changed(w); w.sel = s; }), hold: floor(w => { w.sel.wait = !w.sel.wait; S.click(); changed(w); }), off: floor(w => remove(w, w.sel)),
  swap: floor(w => { const out = E.swap(run, w.pick); if (out) { w.fresh = out; S.click(); changed(w); } }),
  launch: floor(launch), end: floor(w => { if (w.sandbox) halt(w); else if (w.sim && !w.sim.done) { w.sim.finish(false); w.sim.over = true; } }),
  fast: floor(w => { w.speed = w.speed > 1 ? 1 : 2.5; controls(w); }),
  pause: floor(w => { w.paused = !w.paused; controls(w); }), slow: floor(w => { w.speed = w.speed < 1 ? 1 : .25; controls(w); }),
  clear: floor(w => { w.list.splice(0, w.list.length, { id: 0, key: 'cargo', x: 3, y: 1, rot: 0 }); S.put(); changed(w); }), samples: () => sheet('samples'), setup: () => sheet('setup'),
  sample: floor((w, el) => { const s = SAMPLES[el.dataset.i]; Object.assign(box, { kind: s.kind || 'free', weather: 'clear', cond: 'none', seed: s.seed || 7 }); w.conditions(); w.list.splice(0, w.list.length, ...build(s)); w.list.forEach((p, i) => { if (p.id) p.id = 'b' + Date.now().toString(36) + i; }); $('.sheet').hidden = true; S.note(5); changed(w); tell(w, `<b>${SAMPLES[el.dataset.i].name}.</b> <span>${SAMPLES[el.dataset.i].text}</span>`); }),
  set: floor((w, el) => { box[el.dataset.k] = el.dataset.v; put(BOX, box); w.conditions(); weigh(w); paint($('#hand')); $$(`.sheet [data-k=${el.dataset.k}]`).forEach(b => b.setAttribute('aria-pressed', b === el)); }),
};
app.addEventListener('click', e => { if (eat) { eat = false; return; } const el = e.target.closest('[data-a]'); if (el && !el.disabled) ACT[el.dataset.a](el); });

// перетаскивание: из лотка на верстак, по верстаку и обратно
app.addEventListener('pointerdown', e => {
  eat = false; const w = shopFloor; if (!w || w.sim || e.button) return; const card = e.target.closest('[data-a=pick]'), stage = e.target.closest('.stage canvas'); if (!card && !stage) return;
  const x0 = e.clientX, y0 = e.clientY, lift = e.pointerType === 'mouse' ? 0 : 46, [cx, cy] = stage ? at(w, x0, y0) : [], stack = stage ? stackAt(w, cx, cy) : []; let c = card ? w.hand().find(x => String(x.id) === card.dataset.id) : stack.includes(w.sel) ? w.sel : stack[0], ghost = null, cell = null;
  const end = c && isBelt(c) && !card && c.x2 === cx && c.y2 === cy ? 2 : 1;
  const move = m => {
    if (!c) return; if (!ghost) { if (Math.hypot(m.clientX - x0, m.clientY - y0) < 8) return; const s = w.view.cam.s * (SIZE[c.key] || 1.08); ghost = document.createElement('canvas'); ghost.className = 'ghost'; ghost.style.width = ghost.style.height = s + 'px'; document.body.append(ghost); icon(ghost, c.key); w.drag = card ? null : c; if (card) card.classList.add('drag'); w.sel = null; }
    ghost.style.left = m.clientX + 'px'; ghost.style.top = m.clientY - lift + 'px'; const r = $('.stage').getBoundingClientRect(), [x, y] = at(w, m.clientX, m.clientY - lift);
    cell = m.clientY - lift < r.bottom && x >= 0 && y >= 0 && x < w.W && y < w.H ? [x, y] : null; w.over = cell && (PARTS[c.key]?.rack ? cellsOf({ ...c, rot: c.rot || 0, x, y }) : [cell]); w.dirty = 60;
  };
  const up = u => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); w.over = w.drag = null; w.dirty = 60;
    if (ghost) { ghost.remove(); card?.classList.remove('drag'); eat = true; setTimeout(() => { eat = false; }, 60); if (u.type === 'pointercancel') return; if (cell) drop(w, c, ...cell, end); else if (!card) remove(w, c); return; }
    if (card || u.type === 'pointercancel') return;
    if (w.pick) { const p = w.hand().find(x => x.id === w.pick); if (cx >= 0 && cy >= 0 && cx < w.W && cy < w.H) drop(w, p, cx, cy); return; }
    // повторное нажатие: следующая деталь в клетке, а одиночную поворачивает
    const i = stack.indexOf(w.sel); if (i >= 0 && stack.length === 1 && PARTS[w.sel.key]?.turn) return ACT.turn(); w.sel = stack.length ? stack[(i + 1) % stack.length] : null; tell(w);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
addEventListener('keydown', e => {
  const w = shopFloor; if (!w || e.metaKey || e.ctrlKey || e.target.closest('button') && e.key === 'Enter') return;
  if (/^[1-9]$/.test(e.key) && w.sim) { const p = $$('#hand .part')[e.key - 1]; ($('.seg [data-d="0"][aria-pressed=false]', p || app) && p?.classList.contains('motor') ? $('[data-d="0"]', p) : p?.classList.contains('motor') ? $('[data-d="1"]', p) : p)?.click(); } if (e.key === 'Enter') w.sim ? ACT.end() : launch(w); if (e.key === 'r' && w.sel && PARTS[w.sel.key]?.turn && !w.sim) ACT.turn(); if (e.key === 'Backspace' && !w.sim) remove(w, w.sel);
});
if (document.fonts) document.fonts.ready.then(() => shopFloor && (shopFloor.dirty = 60));
location.hash === '#box' ? sandbox() : title();
