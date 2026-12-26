// Снимки экранов в скрытом Chrome, без зависимостей: node tools/shots.mjs <папка> <ширина> <высота> play|box
// Нажимает настоящие кнопки и перетаскивает детали мышью.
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
  await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: W < 700 }); if (W < 700) await cmd('Emulation.setTouchEmulationEnabled', { enabled: true });
  const nav = async () => { await cmd('Page.navigate', { url: base }); await zz(400); if ((await js(`return location.href`)) === 'about:blank') await cmd('Page.navigate', { url: base }); for (let i = 0; i < 60 && !(await js(`return !!document.querySelector('.screen') && document.fonts.check('100 20px Jost')`)); i++) await zz(100); await zz(700); if (!(await js(`return !!document.querySelector('.screen')`))) console.log('экран не открылся', await js(`return location.href + ' ' + document.readyState + ' ' + document.body.innerHTML.slice(0, 200) + await import('/js/main.js').then(() => ' ok', e => ' ' + e.stack)`)); };
  const click = q => js(`document.querySelector('${q}')?.click()`);
  const over = async n => console.log(n, 'выход за край:', await js(`return document.documentElement.scrollWidth - innerWidth + ' ' + (document.querySelector('.screen').scrollHeight - innerHeight)`));
  // настоящее перетаскивание: от детали в лотке к клетке верстака
  const drag = async (key, cx, cy) => {
    const p = JSON.parse(await js(`const c = document.querySelector('#hand canvas[data-k=${key}]').getBoundingClientRect(), r = document.querySelector('.stage').getBoundingClientRect(), b = window.kk.view.cam, t = window.kk.map().start; return JSON.stringify([c.left + c.width / 2, c.top + c.height / 2, r.left + r.width / 2 + (${cx} + .5 - b.x) * b.s, r.top + r.height / 2 + (t - ${cy} - .72 - b.y) * b.s])`));
    if (W < 700) { // телефон: настоящие касания, деталь висит над пальцем на 46 точек выше
      const t = (type, x, y) => cmd('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await t('touchStart', p[0], p[1]); for (let i = 1; i <= 12; i++) { await t('touchMove', p[0] + (p[2] - p[0]) * i / 12, p[1] + (p[3] + 46 - p[1]) * i / 12); await zz(16); } if (key === shotKey) await shot('3-drag'); await t('touchEnd'); return;
    }
    const m = (type, x, y) => cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 }); await m('mousePressed', p[0], p[1]); for (let i = 1; i <= 6; i++) await m('mouseMoved', p[0] + (p[2] - p[0]) * i / 6, p[1] + (p[3] - p[1]) * i / 6); if (key === shotKey) await shot('3-drag'); await m('mouseReleased', p[2], p[3]);
  }; let shotKey = 'koleso';
  if (part === 'play') {
    await nav(); await zz(900); await shot('1-title'); await over('заставка'); await click('[data-a=rules]'); await zz(200); await shot('1-rules'); await over('правила'); await click('[data-a=home]'); await click('[data-a=new]'); await zz(2300); await shot('2-contract'); await over('контракт');
    await click('[data-a=next]'); await zz(900); await shot('3-hand'); await over('бой'); await drag('koleso', 1, 0); shotKey = ''; await zz(600); await shot('4-built'); console.log(await js(`return document.querySelector('.info').innerText`));
    await click('[data-a=launch]'); await zz(1500); await shot('5-run'); for (let i = 0; i < 200 && !(await js(`return !!document.querySelector('[data-a=collect]')`)); i++) await zz(100); await zz(300); await shot('6-win'); await click('[data-a=collect]'); await zz(2500); await shot('7-contract'); await click('[data-a=next]'); await zz(400); await shot('8-shop'); await click('[data-a=buy]:not(:disabled)'); await click('[data-a=fight]'); await zz(900); await shot('9-battle2'); await over('бой 2');
    await js(`document.querySelector('[data-a=pick]').click()`); await zz(200); await shot('9-pick'); await click('[data-a=launch]'); await zz(300); console.log(await js(`return document.querySelector('.info').innerText`));
  } else { await nav(); await click('[data-a=box]'); await zz(700); await shot('b-box'); await over('песочница');
    for (const [i, t] of (process.env.ONLY ? process.env.ONLY.split(',').map(i => [+i, 2500]) : [[0, 5000], [1, 6500], [2, 3300], [3, 700], [4, 1500], [5, 5000]])) { await click('[data-a=samples]'); if (i === 1) { await zz(100); await shot('b-samples'); } await click(`[data-a=sample][data-i="${i}"]`); await zz(900); await shot('b' + i); await click('[data-a=launch]'); await zz(t); await shot('b' + i + '-run'); await click('[data-a=end]'); await zz(200); }
    await click('[data-a=setup]'); await zz(100); await shot('b-setup'); for (const [k, w, c] of [['fight', 'rain', 'none'], ['saw', 'fog', 'none'], ['moon', 'clear', 'moon'], ['put', 'tornado', 'bumpy'], ['flip', 'heat', 'none'], ['lower', 'storm', 'none']]) { await js(`for (const [a, b] of [['kind', '${k}'], ['weather', '${w}'], ['cond', '${c}']]) document.querySelector('.sheet [data-k=' + a + '][data-v=' + b + ']').click(); document.querySelector('.sheet').hidden = true;`); await zz(700); await shot('w-' + k); await click('[data-a=launch]'); await zz(1600); await shot('w-' + k + '-run'); await click('[data-a=end]'); await click('[data-a=setup]'); }
  }
} catch (e) { console.log(e); } finally { bye(); }
