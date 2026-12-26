// Готовые машины для песочницы: [ключ, x, y, поворот, x2, y2, { wait, rev }]. kind и seed: место, где её пробовать. Что каждая делает своё дело, проверяет tools/check.js.
const HELI = [['cargo', 2, 0], ['kot', 2, 1], ['homyak', 1, 1], ['homyak', 3, 1, 0, null, null, { rev: true }], ['lopasti', 1, 1, 3], ['lopasti', 3, 1, 3], ['homyak', 2, 2, 0, null, null, { wait: true }], ['lopasti', 2, 2, 0]],
  CATA = [['kirpich', 2, 0], ['kirpich', 3, 0], ['kirpich', 4, 0], ['kirpich', 5, 0], ['palka', 3, 1], ['palka', 4, 1], ['palka', 5, 1], ['palka', 3, 2], ['palka', 4, 2], ['motor', 5, 2, 0, null, null, { rev: true }], ['shest', 5, 2], ['shest2', 3, 2], ['val', 3, 2], ['plecho', 3, 2], ['cargo', 1, 2]];
export const SAMPLES = [
  { group: 'Ездят', name: 'Тележка', text: 'Хомяк и резинка крутят по колесу. Доезжает до ящиков в конце полигона.', parts: [['cargo', 2, 1], ['rezinka', 1, 0], ['palka', 2, 0], ['homyak', 3, 0], ['koleso', 1, 0], ['koleso', 3, 0]] },
  { name: 'Редуктор', text: 'Маленькая шестерня крутит большую: скорость втрое ниже, сила втрое выше. Ремень отдаёт её второму колесу.', parts: [['cargo', 0, 1], ['homyak', 1, 1], ['palka', 2, 1], ['palka', 3, 1], ['palka', 1, 0], ['palka', 2, 0], ['palka', 3, 0], ['shest', 1, 1], ['shest2', 3, 1], ['val', 3, 1], ['shest', 3, 1], ['shest', 3, 0], ['val', 3, 0], ['koleso', 3, 0], ['koleso', 1, 0], ['remen', 3, 0, 0, 1, 0]] },
  { name: 'Полный привод', text: 'Одни педали и ремень на вторую ось.', parts: [['cargo', 3, 1], ['pedali', 4, 0], ['palka', 1, 0], ['palka', 2, 0], ['palka', 3, 0], ['koleso', 1, 0], ['koleso', 4, 0], ['remen', 4, 0, 0, 1, 0]] },
  { name: 'Большие колёса', text: 'За оборот проезжают почти вдвое больше.', parts: [['cargo', 3, 1], ['pedali', 1, 0], ['palka', 2, 0], ['palka', 3, 0], ['pedali', 4, 0], ['koleso2', 1, 0], ['koleso2', 4, 0]] },
  { name: 'Самосвал', text: 'Мотор и кирпичи: разгоняется долго, зато ящики разлетаются.', parts: [['cargo', 3, 1], ['motor', 4, 0], ['palka', 3, 0], ['palka', 2, 0], ['motor', 1, 0], ['koleso2', 1, 0], ['koleso2', 4, 0], ['kirpich', 2, 1]] },
  { name: 'Паровозик', text: 'Один мотор и два ремня крутят три оси.', parts: [['cargo', 3, 1], ['palka', 1, 0], ['palka', 2, 0], ['motor', 3, 0], ['palka', 4, 0], ['palka', 5, 0], ['koleso', 1, 0], ['koleso', 3, 0], ['koleso', 5, 0], ['remen', 3, 0, 0, 1, 0], ['remen', 3, 0, 0, 5, 0]] },
  { name: 'Маховик', text: 'Резинка кончается через пять секунд, а тяжёлые маховики катят дальше сами.', parts: [['cargo', 2, 1], ['rezinka', 1, 0], ['palka', 2, 0], ['rezinka', 3, 0], ['mahovik', 1, 0], ['mahovik', 3, 0]] },
  { name: 'Ракетная тележка', text: 'Колёса без привода. Поджигай ракеты внизу по одной.', parts: [['cargo', 2, 1], ['palka', 1, 0], ['palka', 2, 0], ['palka', 3, 0], ['koleso', 1, 0], ['koleso', 3, 0], ['raketa', 1, 1, 1], ['raketa', 3, 1, 1]] },
  { name: 'Прыгун', text: 'Нажми на пружину внизу, и машина подпрыгнет на ходу.', parts: [['cargo', 2, 1], ['homyak', 1, 0], ['pruzhina', 2, 0, 2], ['homyak', 3, 0], ['koleso', 1, 0], ['koleso', 3, 0]] },

  { group: 'Без колёс', name: 'Шагоход', text: 'Две ноги на педалях шагают по очереди. По ровному идёт бодро, в горку с трудом.', parts: [['cargo', 2, 1], ['pedali', 1, 0], ['palka', 2, 0], ['pedali', 3, 0], ['noga', 1, 0], ['noga', 3, 0, 2]] },
  { name: 'Паук', text: 'На каждой оси по две ноги, посаженные через вал.', parts: [['cargo', 2, 1], ['pedali', 1, 0], ['palka', 2, 0], ['pedali', 3, 0], ['noga', 1, 0], ['val', 1, 0], ['noga', 1, 0, 2], ['noga', 3, 0, 1], ['val', 3, 0], ['noga', 3, 0, 3]] },
  { name: 'Квадратный ход', text: 'Квадратные колёса едут, но трясёт.', parts: [['cargo', 2, 1], ['homyak', 1, 0], ['palka', 2, 0], ['homyak', 3, 0], ['kvadrat', 1, 0], ['kvadrat', 3, 0]] },
  { name: 'Аэросани', text: 'Лыжи скользят, лопасти тянут вперёд.', parts: [['cargo', 2, 1], ['lyzhi', 1, 0], ['palka', 2, 0], ['lyzhi', 3, 0], ['homyak', 1, 1], ['lopasti', 1, 1]] },
  { name: 'Зубастый', text: 'Большие шестерни вместо колёс цепляются зубьями за землю.', parts: [['cargo', 3, 2], ['pedali', 1, 1], ['palka', 2, 1], ['palka', 3, 1], ['palka', 4, 1], ['pedali', 5, 1], ['shest2', 1, 1], ['shest2', 5, 1]] },

  { group: 'Летают', name: 'Вертолёт', text: 'Два хомяка поднимают, кот держит равновесие. Крутятся в разные стороны, чтобы не сносило. Третий хомяк толкает вперёд, включи его внизу.', parts: HELI },
  { name: 'Воздушный шар', text: 'Три шарика поднимают груз. Лопни один внизу, и он опустится.', parts: [['cargo', 3, 1], ['palka', 3, 2], ['palka', 2, 2], ['palka', 4, 2], ['shar', 3, 3], ['shar', 2, 3], ['shar', 4, 3]] },
  { name: 'Дирижабль', text: 'Шарики держат, хомяк с лопастями толкает вперёд.', parts: [['cargo', 3, 0], ['homyak', 3, 1], ['lopasti', 3, 1], ['palka', 3, 2], ['palka', 2, 2], ['palka', 4, 2], ['shar', 3, 3], ['shar', 2, 3], ['shar', 4, 3], ['shar', 1, 2], ['shar', 5, 2]] },
  { name: 'Ракета с парашютом', kind: 'moon', text: 'Подожги обе ракеты, а на спуске раскрой парашют.', parts: [['cargo', 3, 1], ['kot', 3, 0], ['raketa', 2, 1], ['raketa', 4, 1], ['parashut', 3, 2]] },

  { group: 'Бросают', name: 'Катапульта', text: 'Мотор через шестерни раскручивает плечо, груз срывается сам.', parts: CATA },
  { name: 'Пружинная пушка', text: 'Нажми на пружину, и она вытолкнет груз.', parts: [['kirpich', 1, 0], ['kirpich', 2, 0], ['kirpich', 1, 1], ['pruzhina', 2, 1, 1], ['cargo', 3, 1]] },
  { name: 'Петардный миномёт', text: 'Петарда под грузом. Сначала отпусти груз, потом взрывай.', parts: [['cargo', 3, 1], ['petarda', 3, 0], ['kirpich', 2, 0]] },
  { name: 'Через овраг', kind: 'throw', text: 'Та же катапульта перебрасывает груз на другой берег.', parts: CATA },

  { group: 'Механизмы', name: 'Подъёмник', text: 'Шестерня гонит рейку на два метра вверх. Назад опускает, стоп держит.', parts: [['kirpich', 2, 0], ['kirpich', 3, 0], ['kirpich', 4, 0], ['palka', 4, 1], ['palka', 4, 2], ['pedali', 4, 3], ['shest', 4, 3], ['reyka', 3, 1], ['cargo', 3, 4]] },
  { name: 'Толкатель', text: 'Рейка лежит на боку и выдвигает груз вперёд.', parts: [['kirpich', 0, 0], ['kirpich', 1, 0], ['kirpich', 2, 0], ['kirpich', 3, 0], ['palka', 0, 1], ['pedali', 3, 1], ['reyka', 1, 2, 1], ['cargo', 4, 2], ['shest', 3, 1]] },
  { name: 'Цепочка шестерён', text: 'Соседние шестерни крутятся в разные стороны, скорость одна.', parts: [['cargo', 0, 0], ['kirpich', 1, 0], ['kirpich', 2, 0], ['kirpich', 3, 0], ['kirpich', 4, 0], ['homyak', 1, 1], ['palka', 2, 1], ['palka', 3, 1], ['palka', 4, 1], ['shest', 1, 1], ['shest', 2, 1], ['shest', 3, 1], ['shest', 4, 1]] },
  { name: 'Ускоритель', text: 'Большая шестерня крутит маленькую: обороты втрое выше.', parts: [['cargo', 0, 0], ['kirpich', 1, 0], ['kirpich', 2, 0], ['kirpich', 3, 0], ['kirpich', 4, 0], ['palka', 2, 1], ['pedali', 2, 2], ['palka', 3, 2], ['palka', 4, 2], ['shest2', 2, 2], ['shest', 4, 2]] },
  { name: 'Подъёмник на колёсах', text: 'Едет, а педали наверху поднимают груз, когда включишь.', parts: [['homyak', 1, 0], ['kirpich', 2, 0], ['kirpich', 3, 0], ['homyak', 4, 0], ['koleso', 1, 0], ['koleso', 4, 0], ['palka', 4, 1], ['palka', 4, 2], ['pedali', 4, 3, 0, null, null, { wait: true }], ['shest', 4, 3], ['reyka', 3, 1], ['cargo', 3, 4]] },

  { group: 'Для заданий', name: 'Лесопилка', kind: 'saw', seed: 1, text: 'Подъезжает и пилит столб ровно посередине.', parts: [['cargo', 1, 1], ['homyak', 1, 0], ['palka', 2, 0], ['palka', 3, 0], ['koleso', 1, 0], ['koleso', 3, 0], ['palka', 2, 1], ['palka', 3, 1], ['motor', 4, 1], ['disk', 4, 1]] },
  { name: 'Таран', kind: 'fight', text: 'Тяжёлая машина сталкивает соперника с площадки.', parts: [['cargo', 1, 1], ['motor', 1, 0], ['kirpich', 2, 0], ['motor', 3, 0], ['koleso', 1, 0], ['koleso', 3, 0], ['kirpich', 2, 1], ['kirpich', 3, 1]] },
  { name: 'Шкафолом', kind: 'flip', text: 'Разгоняется и бьёт в шкаф повыше.', parts: [['cargo', 1, 1], ['pedali', 1, 0], ['palka', 2, 0], ['pedali', 3, 0], ['koleso', 1, 0], ['koleso', 3, 0], ['palka', 2, 1], ['palka', 3, 1], ['kirpich', 3, 2]] },
  { name: 'Десантник', kind: 'lower', text: 'Съезжает с крыши. Раскрой парашют, как только окажешься в воздухе.', parts: [['cargo', 2, 1], ['homyak', 1, 0], ['palka', 2, 0], ['homyak', 3, 0], ['koleso', 1, 0], ['koleso', 3, 0], ['parashut', 2, 2]] },
];
let id = 1; export const build = s => s.parts.map(([key, x, y, rot = 0, x2, y2, more]) => ({ key, x, y, rot, lvl: 0, id: key === 'cargo' ? 0 : 's' + id++, ...(x2 == null ? {} : { x2, y2 }), ...more }));
export const sample = name => SAMPLES.find(s => s.name === name);
