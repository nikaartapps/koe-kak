// Снимки экранов в скрытом Chrome, без зависимостей: node tools/shots.mjs <папка> <ширина> <высота> play|sky
// Сам играет ботом: собирает лучший механизм через правила и нажимает настоящие кнопки.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const [dir, W = 1280, H = 800, part = 'play', base = 'http://localhost:8137/'] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const prof = mkdtempSync(tmpdir() + '/kk-'), port = 9300 + (process.pid % 500);
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless', '--no-first-run', '--mute-audio', `--user-data-dir=${prof}`, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: 'ignore' });
const zz = ms => new Promise(r => setTimeout(r, ms));
const bye = () => { ch.kill(); setTimeout(() => { try { rmSync(prof, { recursive: true, force: true }); } catch {} process.exit(); }, 600); };
try {
  let page; for (let i = 0; i < 50 && !page; i++) { await zz(200); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch {} }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait = {}; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) wait[d.id]?.(d.result || d); if (d.method === 'Runtime.exceptionThrown') console.log('ОШИБКА', d.params.exceptionDetails.exception?.description); };
  const cmd = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const js = async s => { const r = await cmd('Runtime.evaluate', { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) console.log('ОШИБКА', r.exceptionDetails.exception?.description); return r.result?.value; };
  const shot = async n => { const r = await cmd('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${dir}/${n}.png`, Buffer.from(r.data, 'base64')); };
  await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: W < 700 });
  const nav = async () => { await cmd('Page.navigate', { url: base }); await zz(400); if ((await js(`return location.href`)) === 'about:blank') await cmd('Page.navigate', { url: base }); for (let i = 0; i < 60 && !(await js(`return !!document.querySelector('.screen') && document.fonts.check('100 20px Jost')`)); i++) await zz(100); await zz(700); if (!(await js(`return !!document.querySelector('.screen')`))) console.log('экран не открылся', await js(`return location.href + ' ' + document.readyState + ' ' + document.body.innerHTML.slice(0, 200) + await import('/js/main.js').then(() => ' ok', e => ' ' + e.stack)`)); };
  const click = q => js(`document.querySelector('${q}')?.click()`);
  const over = () => js(`return document.documentElement.scrollWidth - innerWidth + ' ' + (document.querySelector('.screen').scrollHeight - innerHeight)`);
  const BEST = `const E = await import('./js/engine.js'); const run = JSON.parse(localStorage.getItem('koe-kak-run')); const b = run.battle; let top = null; const rec = (s, rest) => { if (s.length) { const r = E.evaluate(run, s); if (!top || r.total > top.t) top = { t: r.total, ids: s.map(c => c.id) }; } if (s.length < Math.min(5, b.size)) rest.forEach((c, i) => rec([...s, c], rest.filter((_, j) => j !== i))); }; rec([], b.hand); for (const i of top.ids) document.querySelector('#hand [data-id="' + i + '"]').click();`;
  if (part === 'play') {
  await nav(); await shot('1-title'); await click('[data-a=new]'); await zz(2200); await shot('2-contract');
  await click('[data-a=next]'); await zz(700); await shot('3-hand'); await js(BEST); await zz(500); await shot('4-built');
  await click('[data-a=launch]'); await zz(1900); await shot('5-run1'); await zz(1200); await shot('6-run2');
  const where = () => js(`return document.querySelector('.battle') ? 'battle' : document.querySelector('[data-a=collect]') ? 'win' : document.querySelector('.shop') ? 'shop' : document.querySelector('[data-a=roll]') ? 'contract' : document.querySelector('.gifts') ? 'gift' : document.querySelector('[data-a=quit]') ? 'over' : '?'`);
  let seen = new Set(), n = 0;
  for (let i = 0; i < 40 && n < 4; i++) {
    const w = await where(); if (!seen.has(w) || w === 'battle') console.log(w, 'выход за край:', await over());
    if (w === 'battle') { const free = await js(`return !document.querySelector('[data-a=launch]').disabled || !document.querySelector('#hand button')?.disabled`); if (free) { if (!(await js(`return document.querySelectorAll('.slot:not(.empty)').length`))) await js(BEST); if (n) { await zz(300); await shot(`b${n + 1}`); } await click('[data-a=launch]'); await zz(300); } await click('.stage'); await zz(1200); continue; }
    if (!seen.has(w)) { await zz(1700); await shot('7-' + w); seen.add(w); }
    if (w === 'over') break;
    if (w === 'win') { n++; await click('[data-a=collect]'); } if (w === 'contract') await click('[data-a=next]');
    if (w === 'shop') { await click('[data-a=buy]:not(:disabled)'); await zz(100); await shot('8-shop-after'); await click('[data-a=fight]'); } if (w === 'gift') await click('[data-a=gift][data-k]');
    await zz(500);
  }
  } else { await nav();
  // проверка тем: подставляем условия и смотрим бой
  for (const [w, c, f] of [['clear', 'moon', 'kosmos'], ['tornado', 'none', 'ded'], ['fog', 'reverse', 'belka'], ['heat', 'double', 'kran'], ['rain', 'blackout', 'prorab']]) {
    await js(`const E = await import('./js/engine.js'); const D = await import('./js/data.js'); const r = E.newRun(); r.n = 9; r.plans = ['mesto', 'karman', 'gost']; r.contract = { task: D.TASKS.at(-7), weather: '${w}', cond: '${c}', foe: '${f}', rolls: 0, seen: true }; E.startBattle(r); r.screen = 'battle'; localStorage.setItem('koe-kak-run', JSON.stringify(r));`);
    await nav(); await click('[data-a=resume]'); await zz(500); await js(BEST); await zz(1300); await shot(`w-${w}-${c}`); console.log(w, c, 'выход за край:', await over());
  } }
} catch (e) { console.log(e); } finally { bye(); }
