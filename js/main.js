import { VERBS, TAGS, PARTS, PLANS, MAX_PLANS, WEATHER, CONDS, FOES, LEVELS, TASKS } from './data.js';
import * as E from './engine.js';
import { ICONS, FACES, svg } from './icons.js';
import { setSky } from './sky.js';
import { Cargo, clock, wait, tween } from './cargo.js';
import * as S from './sound.js';

const app = document.getElementById('app'), $ = (q, el = app) => el.querySelector(q), $$ = (q, el = app) => [...el.querySelectorAll(q)];
const KEY = 'koe-kak-run', num = n => String(Math.round(n * 10) / 10).replace('.', ',').replace(/\B(?=(\d{3})+$)/g, ' ');
const HEX = '<svg class="hex" viewBox="0 0 16 16" aria-label="гаек"><path d="M4.500 2h7L15 8l-3.500 6h-7L1 8z"/><circle cx="8" cy="8" r="2.800"/></svg>';
const cash = n => `${n}${HEX}`;
let run = null, busy = false, info = '', note = '', mode = null, fresh = [];
try { run = JSON.parse(localStorage.getItem(KEY)); if (run?.v !== 1) run = null; } catch { run = null; }
const save = () => { try { run ? localStorage.setItem(KEY, JSON.stringify(run)) : localStorage.removeItem(KEY); } catch { /* приватный режим */ } };

// ——— общие куски ———
const steps = (v, done = 0) => `<div class="steps">${v.map((x, i) => `<span class="${i < done ? 'done' : ''}"><b>${VERBS[x]}</b></span>`).join('')}</div>`;
const dots = p => { const n = p.give + (p.give ? p.lvl || 0 : 0); return `<span class="cost" aria-label="${n ? `даёт энергии ${n}` : `тратит энергии ${p.cost}`}">${'<i class="g"></i>'.repeat(n)}${'<i></i>'.repeat(p.cost)}</span>`; };
const power = c => PARTS[c.key].f + (c.lvl || 0) * (PARTS[c.key].give ? 5 : 12);
const verbs = (p, task) => p.v.map(v => task?.v.includes(v) ? `<b>${VERBS[v]}</b>` : VERBS[v]).join(', ') || (p.give ? 'Привод' : 'Связка');
const about = key => { const p = PARTS[key]; return [p.text, p.tags.length ? p.tags.map(t => TAGS[t]).join(', ').replace(/^./, x => x.toUpperCase()) : ''].filter(Boolean).join(' ').replace(/([^.])$/, '$1.'); };
const inside = (c, task) => { const p = { ...PARTS[c.key], lvl: c.lvl }; return `<span class="hd"><span class="num">${power(c)}</span>${dots(p)}</span>${svg(ICONS[c.key])}<span class="nm">${p.name}</span><span class="vb">${verbs(p, task)}</span>`; };
function top() {
  const lv = E.levelOf(run.n), name = run.n >= E.LAST ? 'Сверх плана' : LEVELS[lv];
  const way = run.n >= E.LAST ? '' : `<span class="way" aria-hidden="true">${[...Array(E.LAST)].map((_, i) => `<i class="${E.isBoss(i) ? 'b ' : ''}${i < run.n ? 'd' : i === run.n ? 'now' : ''}"></i>`).join('')}</span>`;
  return `<div class="top"><button data-a="home">Кое-как</button><span class="soft">${name}</span>${way}<span class="sp"></span><button data-a="sound" class="soft snd" aria-pressed="${S.soundOn()}">Звук</button><span class="money">${cash(run.money)}</span></div>`;
}
function show(html, sky = true) { app.innerHTML = html; app.scrollTop = 0; 
  if (!sky || !run) return setSky();
  setSky(run.contract.weather, run.contract.cond, band);
}
function go(screen) { run.screen = screen; info = note = ''; mode = null; save(); render(); }
const SCREENS = { contract, shop, battle, win, gift, over, moon };
const render = () => run ? SCREENS[run.screen]() : title();

// где на экране рисовать погоду: в бою над землёй, в контракте между барабанами и соперником
function band() {
  const y = (q, side) => $(q).getBoundingClientRect()[side];
  if ($('.stage')) return [y('.race', 'bottom') - 4, y('.ground', 'top')];
  if ($('.versus') && innerWidth > 760) return [Math.max(...$$('.reel > :last-child').map(x => x.getBoundingClientRect().bottom)) + 28, y('.versus', 'top')];
  return [0, 0];
}

// ——— заставка ———
let parade = 0;
function title() {
  const mine = E.shuffle(['homyak', 'kot', 'katapulta', 'shesternya', 'samovar', 'kacheli', 'lebedka', 'ventil', 'motor', 'kryuk', 'pedali', 'dron']).slice(0, innerWidth > 760 ? 7 : 5);
  show(`<main class="screen title"><h1 aria-label="Кое-как">Кое<i></i>как</h1>
    <div><div class="parade">${mine.map(k => `<span>${svg(ICONS[k])}</span>`).join('')}</div>
    <div class="foot" style="margin-top:28px"><p>Собери механизм из чего нашлось. Выполни задание. Обойди соперника.</p>
    <div class="acts"><button class="lk" data-a="rules">Как играть</button>${run ? '<button class="lk" data-a="new">Начать заново</button><button class="go" data-a="resume">Продолжить</button>' : '<button class="go" data-a="new">Начать</button>'}</div></div></div></main>`, false);
  clearInterval(parade); let i = 0;
  const tick = () => { const el = $$('.parade span'); if (!el.length) return clearInterval(parade); el.forEach((x, j) => { x.classList.toggle('on', j === i % el.length); x.firstChild.classList.toggle('run', j === i % el.length); }); i++; };
  tick(); parade = setInterval(tick, 900);
}
function rules() {
  show(`<main class="screen end"><h2 style="font-size:clamp(38px,6vw,84px)">Как играть</h2>
    <div style="max-width:62ch;font-size:17px;display:grid;gap:14px">
    <p>Детали стоят в ряд, и энергия идёт по ним слева направо. Закрашенные точки на детали дают энергию, пустые тратят. Не хватило энергии, деталь заклинило.</p>
    <p>У задания есть шаги. Их нужно закрыть по порядку: сначала деталь с первым действием, потом со вторым. Одна деталь может закрыть два шага подряд.</p>
    <p>Очки: сила, умноженная на толк. Силу дают все работающие детали, толк дают шаги. За выполненное задание толк удваивается.</p>
    <p>После запуска механизм разваливается, и ты собираешь новый. Набери за несколько запусков больше очков, чем соперник.</p>
    <p>Между заданиями открыта свалка: там новые детали и чертежи, которые работают весь забег.</p></div>
    <div class="acts"><button class="go" data-a="home">Понятно</button></div></main>`, false);
}

// ——— контракт ———
const BLURB = { task: () => steps(run.contract.task.v), weather: () => `<p class="soft">${WEATHER[run.contract.weather].text}</p>`, cond: () => `<p class="soft">${CONDS[run.contract.cond].text}</p>` };
const nameOf = w => w === 'task' ? run.contract.task.name : w === 'weather' ? WEATHER[run.contract.weather].name : CONDS[run.contract.cond].name;
function contract() {
  const c = run.contract, foe = FOES[c.foe], heads = { task: 'Задача', weather: 'Погода', cond: 'Подвох' };
  show(`<main class="screen">${top()}<section class="reels">${Object.keys(heads).map(w => `<div class="reel" data-w="${w}"><span class="soft">${heads[w]}</span><div class="win"><h2>${nameOf(w)}</h2></div><div class="bl">${BLURB[w]()}</div>${E.canReroll(run, w) ? `<button class="lk" data-a="roll" data-w="${w}"></button>` : ''}</div>`).join('')}</section>
    <section class="versus">${svg(FACES[c.foe])}<div class="who"><b>${foe.name}</b><span class="soft">${foe.text}</span></div><div class="goal"><span class="soft">Нужно очков</span><div class="num"></div></div><button class="go" data-a="next">${run.n ? 'На свалку' : 'Собирать'}</button></section></main>`);
  costs();
  if (!c.seen) { c.seen = true; save(); ['task', 'weather', 'cond'].forEach((w, i) => spin(w, 500 + i * 350)); }
}
function costs() { const c = E.rerollCost(run); $$('[data-a=roll]').forEach(b => { b.innerHTML = c ? `Перекрутить за ${cash(c)}` : 'Перекрутить бесплатно'; b.disabled = run.money < c; }); $('.goal .num').textContent = num(E.contractTarget(run)); $('.money').innerHTML = cash(run.money); }
async function spin(w, ms) {
  const el = $(`.reel[data-w=${w}]`), h = $('h2', el), bl = $('.bl', el), end = nameOf(w); if (!el) return;
  const pool = w === 'task' ? TASKS.map(t => t.name) : Object.values(w === 'weather' ? WEATHER : CONDS).map(x => x.name);
  h.className = 'spin'; bl.style.visibility = 'hidden';
  for (let t = 0; t < ms; t += 90) { h.textContent = E.pick(pool); S.click(); await wait(90); if (!h.isConnected) return; }
  h.className = 'stop'; h.textContent = end; bl.innerHTML = BLURB[w](); bl.style.visibility = ''; S.put();
}

// ——— свалка ———
function shop() {
  if (run.shop?.n !== run.n) { E.rollShop(run); save(); }
  const { task } = run.contract, miss = E.missingVerbs(run, task), full = run.plans.length >= MAX_PLANS;
  const lead = `Дальше «${task.name}»: ${task.v.map(v => `<b class="${miss.includes(v) ? 'miss' : ''}">${VERBS[v].toLowerCase()}</b>`).join(', ')}. ${miss.length ? `В колоде нечем ${miss.map(v => VERBS[v].toLowerCase()).join(' и ')}, нужная деталь есть здесь.` : 'Всё нужное в колоде есть.'}`;
  const ask = mode === 'up' ? 'Выбери деталь, которую подмотать: сила +12, а у привода сила +5 и энергия +1.' : mode === 'rm' ? 'Выбери деталь, которую выкинуть насовсем.' : info || `Твоя колода, деталей: ${run.deck.length}.`;
  const keep = app.scrollTop;
  show(`<main class="screen shop">${top()}<h2>Свалка</h2><p class="lead soft">${lead}</p>
    <section class="goods"><div class="tray">${run.shop.parts.map((it, i) => `<button class="part ${it.sold ? 'sold' : ''} ${run.money < it.price ? 'poor' : ''}" data-a="buy" data-i="${i}" ${it.sold || run.money < it.price ? 'disabled' : ''}>${inside(it, task)}<span class="tx">${about(it.key)}</span><span class="price">${cash(it.price)}</span></button>`).join('')}</div>
    <div>${run.shop.plans.map((it, i) => `<button class="plan ${it.sold ? 'sold' : ''} ${run.money < it.price || full ? 'poor' : ''}" data-a="plan" data-i="${i}" ${it.sold || run.money < it.price || full ? 'disabled' : ''}><div><b>${PLANS[it.key].name}</b><span class="soft">${PLANS[it.key].text}</span></div><span class="price">${cash(it.price)}</span></button>`).join('')}${full ? `<p class="soft">Больше ${MAX_PLANS} чертежей не унести. Продай один ниже.</p>` : ''}</div></section>
    <div class="svc"><button class="lk" data-a="reshop" ${run.money < E.shopRollCost(run) ? 'disabled' : ''}>Порыться ещё за ${cash(E.shopRollCost(run))}</button><button class="lk" data-a="up" ${run.money < E.upgradeCost(run) ? 'disabled' : ''}>Подмотать деталь за ${cash(E.upgradeCost(run))}</button><button class="lk" data-a="rm" ${run.money < E.removeCost(run) || run.deck.length <= 10 ? 'disabled' : ''}>Выкинуть деталь за ${cash(E.removeCost(run))}</button><span class="sp"></span><button class="go" data-a="fight">К заданию</button></div>
    <section class="mine ${mode ? 'picking' : ''}"><p class="soft" aria-live="polite">${ask}</p><div class="deck">${[...run.deck].sort((a, b) => Object.keys(PARTS).indexOf(a.key) - Object.keys(PARTS).indexOf(b.key)).map(c => `<button class="${c.lvl ? 'up' : ''}" data-a="deck" data-id="${c.id}">${svg(ICONS[c.key])}${PARTS[c.key].name}</button>`).join('')}</div></section>
    ${run.plans.length ? `<section class="mine"><p class="soft">Чертежи</p>${run.plans.map(k => `<div class="plan" style="padding:9px 0"><div><b style="font-size:16px">${PLANS[k].name}</b><span class="soft">${PLANS[k].text}</span></div><button class="lk" data-a="sell" data-k="${k}">Продать за ${cash(E.sellPrice(k))}</button></div>`).join('')}</section>` : ''}</main>`);
  app.scrollTop = keep;
}

// ——— бой ———
function battle() {
  const c = run.contract, b = run.battle, foe = FOES[c.foe];
  const mods = [c.weather !== 'clear' && WEATHER[c.weather], c.cond !== 'none' && CONDS[c.cond]].filter(Boolean);
  show(`<main class="screen battle ${b.size > 5 ? 'six' : ''} ${c.cond === 'reverse' ? 'rev' : ''}" style="--n:${b.size};--h:${b.handSize}">${top()}
    <section class="brief"><div><h2>${c.task.name}</h2><div id="st"></div><div class="mods">${mods.map(m => `<button data-a="tell" data-n="${m.name}" data-t="${m.text}"><b>${m.name}.</b> <span class="long">${m.text}</span></button>`).join('')}${run.plans.length ? `<span class="owned">${run.plans.map(k => `<button data-a="tell" data-n="${PLANS[k].name}" data-t="${PLANS[k].text}" style="text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px">${PLANS[k].name}</button>`).join('')}</span>` : ''}</div></div>
    <button class="foe" data-a="tell" data-n="${foe.name}" data-t="${foe.text}"><span><b>${foe.name}</b><span class="long">${foe.text}</span></span>${svg(FACES[c.foe])}</button></section>
    <div class="race" id="race"><u></u><i></i><span class="me num"></span><span class="to num"></span></div>
    <section class="stage" data-a="fast"><div class="ground"></div><p class="note" aria-live="polite"></p><div class="sum"></div><div class="slots"></div><svg id="cargo" aria-hidden="true"></svg></section>
    <section class="ctl"><p class="info"></p><button class="lk" data-a="swap"></button><button class="go" data-a="launch"></button></section>
    <section class="tray" id="hand"></section></main>`);
  fresh = b.hand.map(x => x.id); draw(); setSky(c.weather, c.cond, band); // полоса погоды известна, когда текст на месте
}
const outlook = () => E.evaluate(run, run.battle.slots);
function hint(r) {
  if (note) return note;
  if (run.n) return '';
  const b = run.battle, t = run.contract.task.v;
  if (b.launches < 3) return b.slots.length ? '' : 'Осталось собрать ещё один такой же, только лучше.';
  if (!b.slots.length) return 'Начни с привода: у него закрашенные точки, это энергия.';
  if (r.parts.some(p => p.jam)) return 'Деталь заклинило. Перетащи привод левее или убери лишнее.';
  if (r.complete) return 'Все шаги закрыты. Добавь ещё силы или запускай.';
  return `Теперь деталь с действием «${VERBS[t[r.step]]}».`;
}
function draw() {
  const b = run.battle, r = outlook(), t = run.contract.task;
  $('#st').innerHTML = steps(t.v, r.unknown ? 0 : r.step);
  race(b.score, r.unknown ? 0 : r.total);
  $('.slots').innerHTML = [...Array(b.size)].map((_, i) => {
    const c = b.slots[i]; if (!c) return '<div class="slot empty"></div>';
    const p = r.parts.find(x => x.slot === i);
    if (r.unknown) return `<button class="slot" data-a="back" data-id="${c.id}" aria-label="${c.hidden ? 'Закрытая деталь' : PARTS[c.key].name}">${c.hidden ? shut() : svg(ICONS[c.key])}<span class="f soft">?</span></button>`;
    return `<button class="slot ${p.jam ? 'jam' : ''}" data-a="back" data-id="${c.id}" aria-label="${PARTS[c.key].name}, убрать">${svg(ICONS[c.key])}<span class="f">${p.jam || `${p.f}${p.m ? `<span class="m">+${num(p.m)}</span>` : ''}`}</span><span class="en">${'<i></i>'.repeat(p.energy)}</span></button>`;
  }).join('') + '<div class="belt"></div>';
  belt(); sum(r);
  $('.note').textContent = hint(r);
  $('.info').innerHTML = info || `<span>Нажми на деталь или перетащи её на линию. В колоде ещё ${b.draw.length}, в сбросе ${b.discard.length}.</span>`;
  const sw = $('[data-a=swap]'), go = $('[data-a=launch]');
  sw.textContent = b.swaps ? `Заменить, ещё ${b.swaps}` : 'Замен нет'; sw.disabled = !b.swaps || !b.slots.length;
  go.textContent = `Запустить, ещё ${b.launches}`; go.disabled = !b.slots.length;
  $('#hand').innerHTML = b.hand.map((c, i) => `<button class="part ${c.lvl ? 'up' : ''} ${c.hidden ? 'shut' : ''} ${fresh.includes(c.id) ? 'new' : ''}" style="animation-delay:${fresh.indexOf(c.id) * 40}ms" data-a="add" data-id="${c.id}">${c.hidden ? `<span class="hd"><span class="num">?</span></span>${shut()}<span class="nm">Не видно</span><span class="vb">Откроется при запуске</span>` : inside(c, t)}</button>`).join('');
  fresh = [];
}
const shut = () => svg('<path d="M12 24c8-6 14 6 22 0s12 2 18 0M12 36c8-6 14 6 22 0s12 2 18 0M12 48c8-6 14 6 22 0s12 2 18 0"/>');
function sum(r) { $('.sum').innerHTML = r.unknown ? '<span class="num">?</span><small class="soft">В тумане не посчитать</small>' : r.parts.length ? `${r.bonus.map(x => `<em>${x[0]}: ${x[1]}</em>`).join('')}<span class="num">${num(r.total)}</span><small>Сила ${num(r.force)} × Толк ${num(r.mult)}</small>` : ''; }
function race(score, plus) {
  const b = run.battle, w = x => Math.min(100, x / b.target * 100) + '%';
  $('#race i').style.width = w(score); $('#race u').style.width = w(score + plus); $('.me').textContent = num(score); $('.to').textContent = num(b.target);
}
function belt() {
  const el = $$('.slot:not(.empty)'), bt = $('.belt'); if (!el.length) return bt.style.width = '0';
  const a = el[0], z = el.at(-1); bt.style.left = a.offsetLeft + a.offsetWidth * .14 + 'px'; bt.style.width = z.offsetLeft + z.offsetWidth * .86 - a.offsetLeft - a.offsetWidth * .14 + 'px';
}
const tell = c => c.hidden ? '<b>Не видно.</b> <span>Что это, станет ясно при запуске.</span>' : `<b>${PARTS[c.key].name}.</b> <span>${about(c.key)}</span>`;
function place(id, at) { // из руки на линию или на другое место линии
  const b = run.battle, i = b.hand.findIndex(c => c.id === id), j = b.slots.findIndex(c => c.id === id);
  if (i >= 0 && b.slots.length >= b.size) { $$('.slot').forEach(x => x.classList.add('no')); setTimeout(() => $$('.slot').forEach(x => x.classList.remove('no')), 300); S.jam(); return; }
  const c = i >= 0 ? b.hand.splice(i, 1)[0] : b.slots.splice(j, 1)[0];
  b.slots.splice(at ?? b.slots.length, 0, c); info = tell(c); note = ''; S.put(); save(); draw();
}
function back(id) { const b = run.battle, j = b.slots.findIndex(c => c.id === id); if (j < 0) return; b.hand.push(b.slots.splice(j, 1)[0]); note = ''; S.click(); save(); draw(); }

async function launch() {
  const b = run.battle; if (busy || !b.slots.length) return;
  busy = true; clock.fast = 1; note = ''; const root = $('.battle');
  b.slots.forEach(c => { c.hidden = false; }); info = '<span>Нажми на сцену, чтобы ускорить.</span>'; draw();
  root.inert = false; $$('.ctl button, #hand button').forEach(x => { x.disabled = true; });
  const r = outlook(), el = $$('.slot:not(.empty)'), stage = $('.stage').getBoundingClientRect();
  $('.note').textContent = ''; $('.sum').innerHTML = ''; $('#st').innerHTML = steps(run.contract.task.v); $$('.f, .en').forEach(x => { x.style.visibility = 'hidden'; });
  if (run.contract.weather === 'tornado' && el.length > 1) {
    const d = el.at(-1).offsetLeft - el[0].offsetLeft;
    await tween(700, k => { const h = Math.sin(k * Math.PI) * -70; el[0].style.transform = `translate(${d * k}px,${h}px) rotate(${360 * k}deg)`; el.at(-1).style.transform = `translate(${-d * k}px,${h * .5}px) rotate(${-360 * k}deg)`; });
    el[0].style.transform = `translateX(${d}px)`; el.at(-1).style.transform = `translateX(${-d}px)`;
  }
  const size = innerWidth > 760 ? 21 : 13, cargo = new Cargo($('#cargo'), size), rev = run.contract.cond === 'reverse';
  const spot = q => { const g = $('.ic', el[q.slot]).getBBox?.() || { y: 8 }, box = $('.ic', el[q.slot]).getBoundingClientRect(); return [box.left + box.width / 2 - stage.left, box.top - stage.top + Math.max(0, g.y) / 64 * box.height - size - 3]; };
  const first = spot(r.parts[0]); Object.assign(cargo.s, { x: rev ? stage.width + 50 : -50, y: stage.height - (innerWidth > 760 ? 47 : 35) - size }); cargo.draw();
  let done = 0, f = 0, m = 1;
  const big = (n, small) => { if ($('.sum')) $('.sum').innerHTML = `<span class="num">${num(n)}</span><small>${small}</small>`; };
  for (const [i, q] of r.parts.entries()) {
    const [x, y] = i ? spot(q) : first, s = el[q.slot]; await cargo.hop(x, y, i ? 320 : 480);
    if (!s.isConnected) { busy = false; return; }
    $('.f', s).style.visibility = $('.en', s).style.visibility = '';
    if (q.jam) { s.classList.add('no'); S.jam(); await wait(420); s.classList.remove('no'); continue; }
    $('.ic', s).classList.add('run'); s.classList.add('pop'); S.note(i + 2); f = q.force; m = q.mult; big(f * m, `Сила ${num(f)} × Толк ${num(m)}`);
    if (!q.steps.length) await wait(360);
    for (const v of q.steps) { done++; $('#st').innerHTML = steps(run.contract.task.v, done); S.note(done * 2 + 5); await cargo.verb(v, stage.width); }
    await wait(90); $('.ic', s).classList.remove('run');
  }
  for (const x of r.bonus) { big(r.total, `${x[0]}: ${x[1]}`); S.note(10); await wait(480); if (!$('.sum')) { busy = false; return; } }
  $('.sum').innerHTML = `<span class="num">${num(r.total)}</span><small>Сила ${num(r.force)} × Толк ${num(r.mult)}</small>`;
  if (r.complete) await cargo.hop(rev ? -90 : stage.width + 90, stage.height * .35, 520, 90);
  else { const s = cargo.s; $('.note').textContent = r.step ? 'Задание выполнено не до конца.' : 'Груз даже не заметил механизма.'; await cargo.to(500, { dy: stage.height - s.y, rot: s.rot + 130, fade: 0 }, k => k * k); }
  const res = E.launch(run); race(run.battle.score, 0); el.forEach(x => { x.style.transform = ''; x.classList.add('fall'); }); $('.belt').style.width = '0'; S.put();
  if (res.won) run.screen = 'win'; if (res.lost) run.screen = 'over'; save();
  await wait(950); clock.fast = 1; busy = false; if (!root.isConnected) return;
  if (res.won) { S.win(); return go('win'); }
  if (res.lost) { S.lose(); return go('over'); }
  info = ''; note = res.events.join(' '); fresh = run.battle.hand.map(c => c.id); draw(); $('.money').innerHTML = cash(run.money);
}

// ——— итоги ———
function win() {
  const rows = E.reward(run), b = run.battle;
  show(`<main class="screen end">${svg(FACES[run.contract.foe], 'beat')}<h2>Сработало</h2><p style="font-size:18px">${num(b.score)} против ${num(b.target)}. ${FOES[run.contract.foe].name} разводит руками.</p>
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
  show(`<main class="screen end"><h2>Развалилось</h2><p style="font-size:18px;max-width:46ch">${FOES[run.contract.foe].name}: ${num(b.target)}. Ты: ${num(b.score)}. Не хватило ${num(b.target - b.score)}.</p>
    <div class="bill"><div><span>Выполнено заданий</span><span>${run.n}</span></div><div><span>Лучший запуск</span><span>${num(run.best)}</span></div></div>
    <div class="acts"><button class="go" data-a="new">Собрать заново</button><button class="lk" data-a="quit">На заставку</button></div></main>`);
}
function moon() {
  show(`<main class="screen end"><h2>Долетело</h2><p style="font-size:18px;max-width:46ch">Из палок, пружин и синей изоленты. Космическое агентство просит чертежи.</p>
    <div class="bill"><div><span>Лучший запуск</span><span>${num(run.best)}</span></div><div><span>Деталей в колоде</span><span>${run.deck.length}</span></div></div>
    <div class="acts"><button class="go" data-a="endless">Играть дальше</button><button class="lk" data-a="new">Начать заново</button></div></main>`);
}

// ——— действия ———
const ACT = {
  new() { run = E.newRun(); go('contract'); }, resume() { render(); }, quit() { run = null; save(); title(); }, rules,
  home() { if (!busy) title(); }, sound(el) { S.toggleSound(); el.setAttribute('aria-pressed', S.soundOn()); },
  roll(el) { if (E.reroll(run, el.dataset.w)) { const { weather, cond } = run.contract; save(); costs(); spin(el.dataset.w, 550).then(() => $('.versus') && setSky(weather, cond, band)); } },
  next() { if (run.n) go('shop'); else ACT.fight(); }, fight() { E.startBattle(run); go('battle'); },
  buy(el) { if (E.buyPart(run, +el.dataset.i)) { S.note(5); save(); shop(); } }, plan(el) { if (E.buyPlan(run, +el.dataset.i)) { S.note(7); save(); shop(); } },
  reshop() { if (E.rerollShop(run)) { S.put(); save(); shop(); } }, up() { mode = mode === 'up' ? null : 'up'; shop(); $('.mine').scrollIntoView({ block: 'nearest' }); }, rm() { mode = mode === 'rm' ? null : 'rm'; shop(); $('.mine').scrollIntoView({ block: 'nearest' }); },
  deck(el) {
    const id = +el.dataset.id, c = run.deck.find(x => x.id === id);
    if (mode === 'up' && E.upgrade(run, id)) { info = `${PARTS[c.key].name}: подмотано изолентой, сила теперь ${power(c)}.`; S.note(6); }
    else if (mode === 'rm' && E.remove(run, id)) { info = `${PARTS[c.key].name}: больше не мешает.`; S.put(); }
    else info = `${PARTS[c.key].name}: сила ${power(c)}, ${verbs(PARTS[c.key]).replace(/<.*?>/g, '').toLowerCase()}. ${about(c.key)}`;
    mode = null; save(); shop();
  },
  sell(el) { E.sellPlan(run, el.dataset.k); S.put(); save(); shop(); },
  add(el) { if (!busy) place(+el.dataset.id); }, back(el) { if (!busy) back(+el.dataset.id); },
  tell(el) { if (!busy) $('.info').innerHTML = `<b>${el.dataset.n}.</b> <span>${el.dataset.t}</span>`; },
  swap() { if (!busy) { const old = new Set(run.battle.hand.map(c => c.id)); if (E.swap(run)) { fresh = run.battle.hand.filter(c => !old.has(c.id)).map(c => c.id); info = note = ''; S.click(); save(); draw(); } } },
  launch, fast() { if (busy) clock.fast = 5; },
  collect() { const last = run.n === E.LAST - 1; E.advance(run); go(last ? 'moon' : run.gift ? 'gift' : 'contract'); }, gift(el) { E.takeGift(run, el.dataset.k); S.note(7); go('contract'); }, endless() { go('contract'); },
};
let dragged = false;
app.addEventListener('click', e => { if (dragged) { dragged = false; return; } const el = e.target.closest('[data-a]'); if (el && !el.disabled) { clearInterval(el.dataset.a === 'home' ? 0 : parade); ACT[el.dataset.a](el); } });
app.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || busy || run?.screen !== 'battle') return; const el = e.target.closest('.part, .slot[data-id]'); if (!el) return; const c = [...run.battle.hand, ...run.battle.slots].find(x => x.id === +el.dataset.id); if (c && $('.info')) $('.info').innerHTML = tell(c); });

// перетаскивание
app.addEventListener('pointerdown', e => {
  dragged = false; const el = e.target.closest('[data-a=add], [data-a=back]'); if (!el || busy || e.button) return;
  const id = +el.dataset.id, x0 = e.clientX, y0 = e.clientY; let ghost = null, at = null;
  const move = m => {
    if (!ghost) { if (Math.hypot(m.clientX - x0, m.clientY - y0) < 9) return; ghost = document.createElement('div'); ghost.className = 'ghost'; ghost.append($('.ic', el).cloneNode(true)); document.body.append(ghost); el.classList.add('drag'); }
    ghost.style.left = m.clientX + 'px'; ghost.style.top = m.clientY + 'px';
    const s = $('.stage').getBoundingClientRect(), all = $$('.slot'); all.forEach(x => x.classList.remove('over')); at = null;
    if (m.clientY > s.top && m.clientY < s.bottom) {
      const others = run.battle.slots.filter(c => c.id !== id).length; at = all.findIndex(x => m.clientX < x.getBoundingClientRect().right); if (at < 0) at = all.length - 1; at = Math.min(at, others);
      all[at]?.classList.add('over');
    }
  };
  const stop = u => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop);
    if (!ghost) return; ghost.remove(); dragged = true; setTimeout(() => { dragged = false; }, 50); el.classList.remove('drag'); $$('.slot').forEach(x => x.classList.remove('over'));
    if (u.type === 'pointercancel') return; if (at !== null) place(id, at); else if (el.dataset.a === 'back') back(id);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
});
addEventListener('keydown', e => {
  if (run?.screen !== 'battle' || busy || !$('.battle') || e.metaKey || e.ctrlKey) return;
  if (/^[1-9]$/.test(e.key)) $$('#hand .part')[e.key - 1]?.click();
  if (e.key === 'Enter' && !e.target.closest('button')) launch();
  if (e.key === 'Backspace') back(run.battle.slots.at(-1)?.id);
});
addEventListener('resize', () => { if ($('.belt')) belt(); });
document.fonts?.ready.then(() => $('.belt') && belt());
title();
