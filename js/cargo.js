// Груз: ящик, который проезжает по механизму и по-настоящему выполняет каждый шаг задания.
export const clock = { fast: 1 };
export const wait = ms => new Promise(r => setTimeout(r, ms / clock.fast));
const ease = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, back = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
export const tween = (ms, fn, e = ease) => new Promise(done => {
  let k = 0, last = performance.now(), over = false;
  const end = () => { if (!over) { over = true; fn(1); done(); } };
  setTimeout(end, ms / clock.fast + 400); // если вкладка скрыта и кадров нет
  const f = now => { if (over) return; k += (now - last) * clock.fast / ms; last = now; if (k >= 1) return end(); fn(e(Math.max(0, k))); requestAnimationFrame(f); };
  requestAnimationFrame(f);
});

export class Cargo {
  constructor(svg, h) {
    this.svg = svg; this.h = h; // h: половина стороны
    this.s = { x: -60, y: 0, dy: 0, rot: 0, lid: 0, split: 0, morph: 0, wrap: 0, item: 0, add: 0, fade: 1 };
    this.addon = ['parachute', 'skis', 'balloon'][Math.floor(Math.random() * 3)];
  }
  draw() {
    const { x, y, dy, rot, lid, split, morph, wrap, item, add, fade } = this.s, h = this.h, g = split * h * .55, n = v => v.toFixed(1);
    const roof = -h - morph * h * .8, eave = -h + morph * h * .45;
    const half = d => `<path d="M${n(d * g)} ${h}L${n(d * (h + g))} ${h}L${n(d * (h + g))} ${n(eave)}L${n(d * g)} ${n(roof)}${split > .02 && morph < .98 ? 'Z' : ''}"/>`;
    let s = half(-1) + half(1);
    if (lid > .02 && morph < .5) s += `<path d="M${-h - g} ${-h}l${n(Math.cos(-lid * 2) * h * 2)} ${n(Math.sin(-lid * 2) * h * 2)}"/>`;
    if (morph > .5) s += `<path d="M${-h * .25} ${h}v${-h * .8}h${h * .5}v${h * .8}"/>`;
    if (item > .02) s += `<circle cx="0" cy="${n(-h * (item > 1 ? 1 : item) * 2.1)}" r="${h * .34}"/>`;
    if (wrap > .02) s += `<g class="tape" style="stroke-width:3.5"><path d="M${-h - g} 0h${n((h + g) * 2 * Math.min(1, wrap * 2))}"/>${wrap > .5 ? `<path d="M0 ${n(roof)}v${n((h - roof) * (wrap * 2 - 1))}"/>` : ''}</g>`;
    let up = ''; const q = add * h;
    if (add > .02) up = this.addon === 'parachute' ? `<path d="M${-1.6 * q} ${-h - 1.5 * q}C${-1.5 * q} ${-h - 3.3 * q} ${1.5 * q} ${-h - 3.3 * q} ${1.6 * q} ${-h - 1.5 * q}q${-.8 * q} ${-.5 * q} ${-1.6 * q} 0q${-.8 * q} ${-.5 * q} ${-1.6 * q} 0L${-h} ${-h}M${1.6 * q} ${-h - 1.5 * q}L${h} ${-h}M0 ${-h - 1.5 * q}V${-h}"/>`
      : this.addon === 'skis' ? `<path d="M${-1.6 * q} ${h + 5}H${1.5 * q}q${.5 * q} 0 ${.6 * q} ${-.6 * q}M${-h * .6} ${h}v5M${h * .6} ${h}v5"/>`
      : `<circle cx="0" cy="${-h - 2.2 * q}" r="${q}"/><path d="M0 ${-h - 1.2 * q}V${-h}"/>`;
    this.svg.innerHTML = `<g class="ic" opacity="${fade}" transform="translate(${n(x)} ${n(y + dy)})"><g transform="rotate(${n(rot)})">${s}</g>${up}</g>`;
  }
  to(ms, goal, e) { const a = { ...this.s }; return tween(ms, k => { for (const q in goal) this.s[q] = a[q] + (goal[q] - a[q]) * k; this.draw(); }, e); }
  async hop(x, y, ms = 300, up = 26) {
    const a = { ...this.s }, top = Math.min(a.y + a.dy, y) - up, tilt = Math.round(a.rot / 90) * 90;
    await tween(ms, k => { const s = this.s; s.x = a.x + (x - a.x) * k; s.y = (1 - k) ** 2 * (a.y + a.dy) + 2 * k * (1 - k) * (2 * top - (a.y + a.dy + y) / 2) + k * k * y; s.dy = 0; s.rot = a.rot + (tilt - a.rot) * k; this.draw(); }, k => k);
  }
  async verb(v, width) {
    const s = this.s, h = this.h;
    if (v === 'lift') await this.to(420, { dy: -h * 3 }, back);
    if (v === 'lower') { await this.to(160, { dy: s.dy - h * 1.6 }); await this.to(480, { dy: 0 }); }
    if (v === 'move') { const x = s.x; await this.to(260, { x: width + 80 }, k => k * k); s.x = -80; await this.to(320, { x }, k => 1 - (1 - k) ** 2); }
    if (v === 'throw') { const a = { ...s }; await tween(620, k => { s.dy = a.dy * (1 - k) - 4 * k * (1 - k) * h * 7; s.rot = a.rot + 360 * k; this.draw(); }, k => k); s.rot = a.rot; }
    if (v === 'open') { if (s.wrap) await this.to(120, { wrap: 0 }); await this.to(360, { lid: 1 }, back); }
    if (v === 'flip') await this.to(460, { rot: s.rot + 180 }, back);
    if (v === 'balance') await this.to(560, { rot: s.rot + 45, dy: s.dy - h * .42 }, k => 1 - Math.cos(k * 11) * (1 - k) ** 2);
    if (v === 'pack') { s.item = 0; await this.to(200, { lid: 0, split: s.split * .15 }); await this.to(360, { wrap: 1 }); }
    if (v === 'put') { s.item = 1.6; const o = s.lid; await this.to(120, { lid: 1 }); await this.to(300, { item: .01 }, k => k * k); if (!o) await this.to(100, { lid: 0 }); }
    if (v === 'take') { s.item = 0; await this.to(120, { lid: 1 }); await this.to(360, { item: 1 }, back); }
    if (v === 'saw') await this.to(400, { split: 1 }, back);
    if (v === 'join') await this.to(460, { split: 0, morph: 1, lid: 0 }, back);
    if (v === 'mod') await this.to(420, { add: 1 }, back);
  }
}
