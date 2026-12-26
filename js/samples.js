// Готовые машины для песочницы: [ключ, x, y, поворот, x2, y2]. Проверяются в tools/check.js.
export const SAMPLES = [
  { name: 'Тележка', text: 'Хомяк и резинка крутят по колесу.', parts: [['cargo', 2, 1], ['rezinka', 1, 0], ['palka', 2, 0], ['homyak', 3, 0], ['koleso', 1, 0], ['koleso', 3, 0]] },
  { name: 'Редуктор', text: 'Маленькая шестерня крутит большую: скорость втрое ниже, сила втрое выше.', parts: [['cargo', 0, 1], ['homyak', 1, 1], ['palka', 2, 1], ['palka', 3, 1], ['palka', 1, 0], ['palka', 2, 0], ['palka', 3, 0], ['shest', 1, 1], ['shest2', 3, 1], ['val', 3, 1], ['shest', 3, 1], ['shest', 3, 0], ['val', 3, 0], ['koleso', 3, 0], ['koleso', 1, 0]] },
  { name: 'Полный привод', text: 'Одни педали и ремень на вторую ось.', parts: [['cargo', 3, 1], ['pedali', 4, 0], ['palka', 1, 0], ['palka', 2, 0], ['palka', 3, 0], ['koleso', 1, 0], ['koleso', 4, 0], ['remen', 4, 0, 0, 1, 0]] },
  { name: 'Катапульта', text: 'Плечо раскручивается, груз срывается сам.', parts: [['kirpich', 2, 0], ['kirpich', 3, 0], ['kirpich', 4, 0], ['motor', 3, 1], ['palka', 4, 1], ['plecho', 3, 1], ['cargo', 1, 1]] },
  { name: 'Подъёмник', text: 'Шестерня гонит рейку вверх.', parts: [['kirpich', 1, 0], ['palka', 2, 0], ['kirpich', 3, 0], ['pedali', 2, 1], ['shest', 2, 1], ['reyka', 3, 1], ['cargo', 3, 4]] },
  { name: 'Вертолёт', text: 'Два хомяка крутят лопасти, кот держит равновесие.', parts: [['cargo', 2, 0], ['kot', 2, 1], ['homyak', 1, 1], ['homyak', 3, 1], ['lopasti', 1, 1, 3], ['lopasti', 3, 1, 3]] },
];
let id = 1; export const build = s => s.parts.map(([key, x, y, rot = 0, x2, y2]) => ({ key, x, y, rot, lvl: 0, id: key === 'cargo' ? 0 : 's' + id++, ...(x2 === undefined ? {} : { x2, y2 }) }));
