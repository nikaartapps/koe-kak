// Портреты соперников: тонкие линии в поле 64×64, земля на y=60.
const l = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}"/>`;
const p = d => `<path d="${d}"/>`;
const c = (x, y, r, k = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${k}/>`;
const r = (x, y, w, h, q = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}"/>`;
const e = (x, y, a, b) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}"/>`;
const a = (cls, x, y, s) => `<g class="a-${cls}" style="transform-origin:${x}px ${y}px">${s}</g>`;
const dot = (x, y, q = 1.2) => `<circle cx="${x}" cy="${y}" r="${q}" class="dot"/>`;
const tape = s => `<g class="tape">${s}</g>`;
const polar = (x, y, q, t) => [x + q * Math.cos(t), y + q * Math.sin(t)].map(v => v.toFixed(1)).join(' ');
const gear = (x, y, q, n, h = 4) => {
  let d = ''; const s = Math.PI * 2 / n;
  for (let i = 0; i < n; i++) { const t = i * s; d += `${i ? 'L' : 'M'}${polar(x, y, q, t)}L${polar(x, y, q + h, t + s * .14)}L${polar(x, y, q + h, t + s * .42)}L${polar(x, y, q, t + s * .56)}`; }
  return p(d + 'Z');
};
const spokes = (x, y, q1, q2, n, o = 0) => p([...Array(n)].map((_, i) => { const t = o + i * Math.PI * 2 / n; return `M${polar(x, y, q1, t)}L${polar(x, y, q2, t)}`; }).join(''));
const teeth = (x1, x2, y, n, h) => { const s = (x2 - x1) / n; let d = `M${x1} ${y}`; for (let i = 0; i < n; i++) d += `l${s / 2} ${h}l${s / 2} ${-h}`; return p(d); };

export const FACES = {
  sosed: p('M16 60c0-10 6-14 14-14s14 4 14 14M20 26c0-14 20-14 20 0v6c0 14-20 14-20 0z') + p('M20 24c4-1 8-2 10-6 3 4 6 5 10 5') + dot(26, 29) + dot(34, 29) + l(27, 37, 33, 37) + a('shake', 52, 40, p('M44 34h12v8H44zM50 42l1 12h5l-1-12M44 38h-8')),
  belka: p('M34 60c10 0 12-10 9-18-2-5-6-7-5-13 0-6-4-9-9-9l-2-5-2 6c-6 2-9 6-10 9 3 3 7 4 11 3-5 5-7 12-5 19H16v8z') + dot(24, 26) + a('swing', 42, 58, p('M40 60C62 58 62 36 54 28c-6-7-3-14 3-14-12-6-21 6-15 17')) + c(17, 44, 4) + p('M13 42h8'),
  babka: p('M14 60c0-10 6-14 18-14s18 4 18 14') + p('M16 30c0-24 32-24 32 0 0 6-3 12-16 18-13-6-16-12-16-18z') + p('M22 30c0-14 20-14 20 0s-20 14-20 0z') + c(27.500, 30, 3) + c(36.500, 30, 3) + l(30.500, 30, 33.500, 30) + l(29, 37, 35, 36) + p('M32 48l-6 7M32 48l6 7'),
  ded: p('M14 60c0-8 6-12 10-13M50 60c0-8-6-12-10-13') + p('M12 22h40c-2-10-10-13-20-13S14 12 12 22z') + p('M18 22v8c0 28 28 28 28 0v-8') + dot(27, 28) + dot(37, 28) + p('M24 37c4-4 12-4 16 0-4 1-12 1-16 0zM26 42l-1 6M32 42v10M38 42l1 6'),
  vorona: p('M10 52c12-2 14-8 16-18 2-12 18-14 21-3l11 4-11 3c0 16-14 20-23 18z') + dot(40, 29) + p('M22 50c8 0 14-4 16-12M30 56v4M37 55v5M27 60h5M34 60h6') + c(57, 41, 2),
  kruzhok: r(16, 18, 32, 26, 2) + p('M32 18v-8M12 28v8M52 28v8M22 60V50h20v10M28 44v6M36 44v6') + c(32, 8, 2) + c(25, 29, 4) + c(39, 29, 4) + p('M24 38h16M28 38v-2M32 38v-2M36 38v-2'),
  prorab: p('M12 26h40M16 26c0-22 32-22 32 0M29 10v10h6V10') + p('M18 26v8c0 16 28 16 28 0v-8') + dot(26, 31) + dot(38, 31) + p('M24 38c5-3 11-3 16 0') + p('M14 60c0-8 6-12 12-13M50 60c0-8-6-12-12-13M26 47l6 7 6-7'),
  kran: p('M20 60V14M28 60V14M20 60l8-10-8-10 8-10-8-10M4 14h54M20 14l4-8 4 8M24 6L56 14M24 6L6 14M12 60h24') + r(4, 14, 8, 6) + a('swing', 50, 14, l(50, 14, 50, 34) + p('M50 34c5 1 5 8 0 8-3 0-4-2-4-4')),
  kosmos: p('M10 60h44M26 60l6-14 6 14') + a('swing', 32, 44, p('M14 16c-4 18 12 34 30 30zM29 31L46 14') + c(47, 13, 2)) + p('M52 22c3-4 2-9-1-13M57 25c5-7 4-15-1-20'),
};
export const svg = (s, k = '') => `<svg class="ic ${k}" viewBox="0 0 64 64" aria-hidden="true">${s}</svg>`;
