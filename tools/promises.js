// Что обещает каждый пример из песочницы. do: [секунда, деталь или [деталь, номер], ход привода]; ok: проверка через t секунд.
const cart = t => ({ t, ok: S => S.cargo.wx > 56, whole: 1 }), up = S => -S.cargo.wy, spin = (S, i) => S.axles[i].w, near = (a, b, e) => Math.abs(a - b) < e;
export const PROMISES = {
  'Тележка': cart(14), 'Редуктор': cart(34), 'Полный привод': cart(14), 'Большие колёса': cart(14), 'Паровозик': cart(14), 'Маховик': cart(14),
  'Самосвал': { t: 14, ok: S => S.cargo.wx > 56 && S.props.some(p => p.b.getPosition().x > 66) },
  'Ракетная тележка': { t: 9, do: [[.5, 'raketa'], [3, ['raketa', 1]]], ok: S => S.cargo.wx > 20 },
  'Прыгун': { t: 3, do: [[1, 'pruzhina']], ok: S => S.fly > .5 && S.cargo.wx > 10, whole: 1 },
  'Шагоход': { t: 12, ok: S => S.cargo.wx > 10, whole: 1 }, 'Паук': { t: 12, ok: S => S.cargo.wx > 10, whole: 1 }, 'Квадратный ход': { t: 30, ok: S => S.cargo.wx > 50, whole: 1 }, 'Аэросани': cart(12), 'Зубастый': { t: 6, ok: S => S.cargo.wx > 35, whole: 1 },
  'Вертолёт': { t: 14, do: [[8, ['homyak', 2], 1]], ok: S => up(S) > 12 && S.cargo.wx > 12, whole: 1 },
  'Воздушный шар': { t: 14, do: [[6, 'shar']], ok: S => S.high > 8 && up(S) < 2 },
  'Дирижабль': { t: 10, ok: S => up(S) > 3 && S.cargo.wx > 12, whole: 1 },
  'Ракета с парашютом': { t: 14, do: [[.3, 'raketa'], [.3, ['raketa', 1]], [4.5, 'parashut']], ok: S => S.solved && S.hit < 200 },
  'Катапульта': { t: 6, ok: S => S.cargo.fired && S.cargo.wx > 9.5, whole: 1 }, 'Через овраг': { t: 6, ok: S => S.solved },
  'Пружинная пушка': { t: 4, do: [[1, 'pruzhina']], ok: S => S.cargo.wx > 8 }, 'Петардный миномёт': { t: 3, do: [[.6, 'cargo'], [.8, 'petarda']], ok: S => S.high > 3 },
  'Подъёмник': { t: 3, ok: S => near(up(S), 6.7, .3), whole: 1 }, 'Толкатель': { t: 3, ok: S => S.cargo.wx > 6.3, whole: 1 },
  'Цепочка шестерён': { t: 3, ok: S => [10, -10, 10, -10].every((v, i) => near(spin(S, i), v, .5)), whole: 1 }, 'Ускоритель': { t: 3, ok: S => near(Math.abs(spin(S, 1) / spin(S, 0)), 3, .1) && Math.abs(spin(S, 1)) > 24, whole: 1 },
  'Подъёмник на колёсах': { t: 6, do: [[2, 'homyak', 0], [2, ['homyak', 1], 0], [3, 'pedali', 1]], ok: S => S.cargo.wx > 5 && up(S) > 6.3, whole: 1 },
  'Лесопилка': { t: 10, ok: S => S.solved }, 'Таран': { t: 14, ok: S => S.solved && S.cargo.wy < 2 }, 'Шкафолом': { t: 8, ok: S => S.solved }, 'Десантник': { t: 10, do: [[1.6, 'parashut']], ok: S => S.solved && !S.cargo.broken },
};
export function perform(S, q, log) { S.high = 0;
  const go = [...(q.do || [])]; for (let i = 0; i < q.t * 60; i++) { while (go.length && S.t >= go[0][0]) { const [, w, dir] = go.shift(), [k, n] = [w].flat(), p = S.mine[k][n || 0]; dir === undefined ? S.trigger(p) : S.drive(p, dir); } if (log && i % log === 0) console.log('   ', S.t.toFixed(1), 'груз', S.cargo.wx.toFixed(1), (-S.cargo.wy).toFixed(1), 'накл', (S.cargo.wa * 57).toFixed(0), S.foe ? 'враг ' + S.foe.wx.toFixed(1) : '', S.parts.filter(p => p.torn && p.side === 'me').map(p => p.key).join()); S.step(); S.high = Math.max(S.high, -S.cargo.wy); } return S;
}
export function stage(Sim, s, build) { const S = new Sim({ parts: build(s), contract: { task: { kind: s.kind || 'free' }, weather: 'clear', cond: 'none', seed: s.seed || 7 }, n: 3, sandbox: true }); S.mine = {}; S.parts.forEach(p => { if (p.side === 'me') (S.mine[p.key] ||= []).push(p); }); S.t0 = S.t; return S; }
