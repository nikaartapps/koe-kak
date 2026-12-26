// Верстак: правила, по которым детали ставятся на клетки. Меняет переданный список деталей на месте.
import { PARTS } from './data.js';
import { isRotor, isBelt, isFrame, cellsOf } from './sim.js';
const name = p => PARTS[p.key].name;
export const frameAt = (L, x, y) => L.find(p => isFrame(p) && cellsOf(p).some(c => c[0] === x && c[1] === y));
const hostAt = (L, x, y) => { const f = frameAt(L, x, y); return f && PARTS[f.key]?.host ? f : null; };
const rotorsAt = (L, x, y, not) => L.filter(p => p !== not && isRotor(p) && p.x === x && p.y === y);
const room = (L, p, x, y) => rotorsAt(L, x, y, p).length < 1 + (p.key === 'val' || rotorsAt(L, x, y, p).some(r => r.key === 'val') ? 1 : 0) + (p.key !== 'val' && rotorsAt(L, x, y, p).some(r => r.key === 'val') ? 1 : 0);
const inside = (p, W, H) => cellsOf(p).every(([x, y]) => x >= 0 && y >= 0 && x < W && y < H);
// всё, что сидит на осях каркасной детали: переезжает вместе с ней
export const riders = (L, f) => PARTS[f.key]?.host ? L.filter(p => p !== f && ((isRotor(p) && p.x === f.x && p.y === f.y) || (isBelt(p) && ((p.x === f.x && p.y === f.y) || (p.x2 === f.x && p.y2 === f.y))))) : [];
const shift = (p, f, dx, dy) => { if (isBelt(p)) { if (p.x === f.x && p.y === f.y) { p.x += dx; p.y += dy; } else { p.x2 += dx; p.y2 += dy; } } else { p.x += dx; p.y += dy; } };
// вернёт '' при успехе или объяснение, почему нельзя
export function place(L, part, x, y, W, H, end = 1) {
  const on = L.includes(part);
  if (x < 0 || y < 0 || x >= W || y >= H) return 'Здесь уже не верстак.';
  if (isRotor(part)) {
    if (!hostAt(L, x, y)) return `${name(part)}: нужна ось. Надень на палку, ящик, кирпич или привод.`;
    if (!room(L, part, x, y)) return 'Ось занята. Чтобы посадить на неё две детали, добавь вал.';
    part.x = x; part.y = y; if (!on) L.push(part); return '';
  }
  if (isBelt(part)) {
    if (!hostAt(L, x, y)) return 'Ремень надевается на ось: на палку, ящик, кирпич или привод.';
    if (on) { const o = end === 1 ? [part.x2, part.y2] : [part.x, part.y]; if (o[0] === x && o[1] === y) return 'Концы ремня должны быть на разных осях.'; if (end === 1) { part.x = x; part.y = y; } else { part.x2 = x; part.y2 = y; } return ''; }
    const far = q => Math.abs(q.x - x) + Math.abs(q.y - y), to = L.filter(q => PARTS[q.key]?.host && far(q) > 0).sort((a, b) => (rotorsAt(L, b.x, b.y).length - rotorsAt(L, a.x, a.y).length) || (far(a) - far(b)))[0];
    if (!to) return 'Ремню нужна вторая ось.'; Object.assign(part, { x, y, x2: to.x, y2: to.y }); L.push(part); return '';
  }
  const want = { ...part, x, y }; if (!inside(want, W, H)) return 'Деталь не помещается на верстак.';
  const hit = [...new Set(cellsOf(want).map(c => frameAt(L.filter(q => q !== part), ...c)).filter(Boolean))];
  if (hit.length) {
    if (!on || hit.length > 1 || PARTS[part.key]?.rack || PARTS[hit[0].key]?.rack) return 'Клетка занята.';
    const q = hit[0], a = riders(L, part), b = riders(L, q), from = { x: part.x, y: part.y }, to = { x: q.x, y: q.y }, dx = to.x - from.x, dy = to.y - from.y, both = a.filter(p => b.includes(p));
    if (PARTS[q.key]?.host || !b.length) { a.filter(p => !both.includes(p)).forEach(p => shift(p, from, dx, dy)); b.filter(p => !both.includes(p)).forEach(p => shift(p, to, -dx, -dy)); both.forEach(p => { [p.x, p.y, p.x2, p.y2] = [p.x2, p.y2, p.x, p.y]; }); }
    Object.assign(part, to); Object.assign(q, from); return '';
  }
  if (on) { const f = { x: part.x, y: part.y }; riders(L, part).forEach(p => shift(p, f, x - f.x, y - f.y)); }
  part.x = x; part.y = y; if (!on) L.push(part); return '';
}
export function turn(L, p, W, H) { const old = p.rot || 0; for (let i = 1; i < 5; i++) { p.rot = (old + i) % 4; if (isRotor(p) || (inside(p, W, H) && cellsOf(p).every(c => { const f = L.find(q => q !== p && isFrame(q) && cellsOf(q).some(k => k[0] === c[0] && k[1] === c[1])); return !f; }))) return; } p.rot = old; }
// снимает деталь и всё, что на ней держалось; возвращает снятое
export function take(L, p) { const out = [p, ...(isFrame(p) ? riders(L, p) : [])]; if (p.key === 'val') { const r = rotorsAt(L, p.x, p.y, p); out.push(...r.slice(1)); } out.forEach(q => L.splice(L.indexOf(q), 1)); return out.map(({ x, y, x2, y2, rot, wait, rev, ...c }) => c); }
