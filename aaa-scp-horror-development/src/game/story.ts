import type { DocDef, TermDef } from './types';
import type { Flags } from './state';

export const CHAPTERS = ['', 'ИНЦИДЕНТ', 'ТЁМНЫЕ КОРИДОРЫ', 'НАРУШЕНИЕ ИЗОЛЯЦИИ', 'СБОЙ ПИТАНИЯ', 'ПУТИ НАЗАД НЕТ', 'ФИНАЛЬНАЯ ЭВАКУАЦИЯ'];

export const DOCS: Record<string, DocDef> = {
  lounge_note: { id: 'lounge_note', title: 'Рукописная записка', style: 'handwritten', body: 'Мара —\nif you wake up before I\'m back: DON\'T go to the lift. The alarms were a drill for the first ten minutes, then they weren\'t.\nНе выключай фонарь. Не своди с него глаз.\nI\'m trying the Архив Archive. I need a Level-1 card — Tom left his on his desk in the office.\n— Эллис' },
  office_memo: { id: 'office_memo', title: 'СЛУЖЕБНАЯ ЗАПИСКА — персонал сектора A', from: 'Администрация', date: '14 НОЯ 21:02', style: 'memo', body: 'Вниманию всего персонала сектора A: сегодня в 21:30 запланирован перенос объекта «SCP-173» из камеры 7 в лабораторию изучения аномалий (сектор B). Сотрудникам, не участвующим в операции, оставаться в своих секторах.\nДиректор лично распорядился не пользоваться лифтом в одиночку.\nReminder: server room maintenance credentials are kept in the Архив Archive, bottom shelf, NOT on a sticky note on a monitor, Janice.' },
  meeting_minutes: { id: 'meeting_minutes', title: 'Протокол — проверка содержания', from: 'д-р Эймс', date: '14 НОЯ 18:40', style: 'report', body: 'Повестка: ухудшение состояния защиты камеры 7.\n— Техническая служба reports hairline fractures in Cell 7 door seals.\n— д-р Эймс recommends moving the sculpture to the Test Lab for inspection. Director approves, over objection by Security.\n— Охрана напоминает: «Нужно трое наблюдателей, непрерывный зрительный контакт, без исключений. Моргаем по очереди».\n— Поручение: мистеру Окафору подготовить грузовой лифт к перевозке.' },
  director_diary: { id: 'director_diary', title: 'Director\'s Diary', from: 'Л. Харгроув', date: '14 НОЯ 20:55', style: 'handwritten', body: 'They think I don\'t see what the transfer is about. Budget review in the morning. A moving crew means a moving target — and a moving target means somebody takes the fall.\nI put the old evacuation protocol in my safe. Second half of the combination is in the server maintenance log; I can\'t be trusted with numbers anymore, apparently.\nГосподи, как же я ненавижу это здание.' },
  evac_protocol: { id: 'evac_protocol', title: 'ПРОТОКОЛ ЭВАКУАЦИИ — РЕДАКЦИЯ 6', from: 'Командование комплекса', style: 'report', body: 'В случае полного нарушения режима содержания:\n1. Персоналу следовать в сектор эвакуации (E) по СЛУЖЕБНОМУ МАРШРУТУ: выход из сектора A → служебный коридор → исследования → грузовой лифт → сектор содержания → аварийный коридор → инженерный сектор.\n2. Для доступа в сектор D нужна карта 4-го уровня. Для выхода из сектора A — карта 2-го уровня.\n3. Сектор эвакуации работает ТОЛЬКО от резервного питания. Инженерная служба должна запустить резервный генератор: установить три силовых предохранителя и выполнить последовательность холодного запуска блока выключателей B.\n4. Для открытия внешних ворот нужны ключ эвакуации, код аварийного шлюза и одновременное включение ОБОИХ рычагов сброса давления. Нужны два человека, время — 25 секунд.\n5. Не открывайте двери, за которыми не можете видеть.' },
  recep_log: { id: 'recep_log', title: 'Журнал стойки регистрации', from: 'Стойка регистрации', date: '14 НОЯ 21:31', style: 'log', body: '21:28 — Свет мигает. По громкой связи: «Тревога содержания».\n21:31 — Лифт шумит. Внутри никого. Позвонил в охрану. Линия не работает.\n21:33 — Heard shouting from the corridor. Locked myself in the counter. It\'s very quiet now.\nВсё думаю: если перестану смотреть на дверь, не окажется ли она открытой?' },
  srv_credentials: { id: 'srv_credentials', title: 'ИТ — данные для обслуживания', from: 'Отдел ИТ', style: 'memo', body: 'ТЕРМИНАЛ СЕРВЕРНОЙ\nпользователь: maint\nпароль: ORION-7\n(меняется каждый квартал — не отправлять по почте)\n\nВнизу приписано ручкой: «Директор хочет сменить код сейфа. Он сообщил мне ПЕРВУЮ часть: 58. Вторую я записал в журнале обслуживания на терминале. Сожги эту записку».' },
  safe_note_a: { id: 'safe_note_a', title: 'Клейкая записка', style: 'handwritten', body: 'Director\'s safe\nпервые две цифры: 58\nостальное — в журнале обслуживания серверной' },
  archive_incident: { id: 'archive_incident', title: 'Отчёт об инциденте 173-А', from: 'Архив', style: 'report', body: 'SCP-173: класс «Евклид» → «Кетер», переклассифицирован в 21:34.\nПричины переклассификации: (1) зафиксировано перемещение более чем на 10 м за время одного моргания; (2) объект научился выжидать.\nПротокол наблюдения: не менее трёх наблюдателей. О каждом моргании предупреждать вслух, моргать по очереди.\nДополнение: объекту не нравятся углы, из которых видны две двери. Вам тоже не должны.' },
  security_log: { id: 'security_log', title: 'Пост охраны A — журнал смены', from: 'Сержант Руни', date: '14 НОЯ 21:36', style: 'log', body: '21:34 — Камера 7: дверь запечатана, статуя ИСЧЕЗЛА. Никто не видел, как она вышла.\n21:35 — Двое наших выведены из строя в служебном коридоре. Лица обращены к южной заслонке.\n21:36 — Locking down the access system. Shutting the Director in. (He wanted to go to the lift.) If someone reads this: the card you need for the Sector A exit is in his safe. I\'m taking the radio and going to the corridor.' },
  maint_sheet: { id: 'maint_sheet', title: 'Узел J-7 — схема переключения', from: 'Техническая служба', style: 'memo', body: 'Чтобы снять блокировку с ЗАСЛОНКИ ШАХТЫ (R-2):\nSW1 ▲ ВВЕРХ\nSW2 ▼ ВНИЗ\nSW3 ▲ ВВЕРХ\nSW4 ▲ ВВЕРХ\nSW5 ▼ ВНИЗ\nSW6 ▼ ВНИЗ\nЗатем нажмите ПРИМЕНИТЬ. Если лампы не загорятся зелёным, верните все переключатели обратно и попробуйте снова. НЕ делайте это, стоя спиной к коридору.' },
  junction_note: { id: 'junction_note', title: 'Нацарапано на панели', style: 'handwritten', body: 'оно идёт по коридору, когда мигает свет
три шага — и ты уже слышишь его
не отводи взгляд, даже если глаза горят' },
  staff_email: { id: 'staff_email', title: 'Распечатка электронного письма', from: 'д-р Эймс → Dr. Ruiz', date: '14 НОЯ 17:12', style: 'memo', body: 'Locker L-04 in the Anomaly Test Lab is mine; everything of value is in there, including my Level-3 card (they never give us spares). Combination is on the whiteboard in Lab 1 — yes, I know, I know. Please don\'t take the card to lunch like last time.' },
  store_inventory: { id: 'store_inventory', title: 'Инвентарная ведомость — склад оборудования', style: 'log', body: 'Силовой предохранитель генератора (250 А): выдано 3 шт. → склад, пост охраны C, инженерная мастерская.\nБатарейки для фонаря, упаковка 12 шт.: осталось 2.\nЛом: инженерная мастерская.\nВыдано: очиститель линз, лента, 1 ящик для статуи (пустой).' },
  staff_diary: { id: 'staff_diary', title: 'Личный дневник — доктор Руис', style: 'handwritten', body: 'They made us transfer it by hand. By HAND. I carried the foot of the crate and kept counting my blinks like a child.\nIt moved when Pete sneezed. I\'m writing this in the locker so nobody has to see my face.' },
  lab_board: { id: 'lab_board', title: 'Доска — лаборатория 1', style: 'handwritten', body: 'SUN: calibrate spectrometer\nMON: cultures\nTUE: inventory (L-04 → Ames\' birthday: 26.04. I\'m not saying it again.)\nWED: —\nlocker code L-04: 2 6 0 4' },
  lab_notes: { id: 'lab_notes', title: 'Журнал испытаний — лаборатория 2', style: 'report', date: '14 НОЯ', body: 'Объект подвергнут: инфракрасному сканированию, тепловизионной съёмке, записи высокоскоростной камерой (2000 кадров/с).
Результат: на записи ничего нет. Даже размытого силуэта. Ничего. На одном кадре он стоит в углу, на следующем — уже перед объективом.
Вывод: наблюдение — не метод исследования, а лишь временная аренда безопасности.' },
  med_report: { id: 'med_report', title: 'Медицинский отчёт — 3 пострадавших', from: 'Медсестра Патель', style: 'report', body: 'All three found with the same injury: cervical fracture, an instant and clean one. No defensive wounds.\nThe survivors will not close their eyes. One of them has torn his eyelid trying to keep it open.\nPlease remember: you may blink. You must. It\'s just that it needs to be you who chooses when.' },
  proc_log: { id: 'proc_log', title: 'Цех переработки — заметки смены', style: 'log', body: 'Hall is an echo chamber; you hear it before you see it — a scrape like a sack of gravel dragged across concrete. If the sound stops, it\'s behind you.\nFreight lift to Sector C is behind the lobby. Needs a Level-3 card. Lift is slow. It will not be slower than the thing.' },
  elevator_notice: { id: 'elevator_notice', title: 'ОБЪЯВЛЕНИЕ — ГРУЗОВОЙ ЛИФТ', style: 'memo', body: 'Для грузового лифта в сектор C нужна карта 3-го уровня.
Аварийная ЛЕСТНИЦА (дверь K) выведена из эксплуатации после инцидента 2019 года. Пользоваться лестницей запрещено.
(Приписка ручкой: «А оно может».)' },
  gate_log: { id: 'gate_log', title: 'Журнал ворот', style: 'log', body: 'Ворота сектора содержания. Служебный шлюз — две двери никогда не открываются одновременно.' },
  guard_last: { id: 'guard_last', title: 'Охрана — последняя запись', from: 'Рядовой Новак', style: 'handwritten', body: 'I counted. I held my eyes open for 40 minutes. Then the lights flickered and I\'m on the floor.\nIf you find this: the duty code for the control room is on a sticky note in the Observation Gallery. The sculpture came out of Cell 7 through the east wall... but it left the chamber door open for us. It wants us to follow.' },
  tech_note: { id: 'tech_note', title: 'Техническая заметка', style: 'memo', body: 'Щитовая: не включать выключатель 4.' },
  cell_scrawl: { id: 'cell_scrawl', title: 'Нацарапано на стене', style: 'handwritten', body: 'DON\'T BLINK\nDON\'T BLINK\ndon\'t\nit reads you by your eyelids' },
  guard_note: { id: 'guard_note', title: 'Пост охраны — записка', style: 'memo', body: 'Шкафчик 3 — запасной предохранитель для генератора (инженеры просили его, но никто так и не забрал).
Батарейки: левая полка.' },
  chamber_log: { id: 'chamber_log', title: 'Журнал камеры камеры содержания', style: 'log', body: '21:34:12 — Тревога уплотнения двери.
21:34:13 — Камера 7: SCP-173 на месте. Три наблюдателя.
21:34:14 — Скачок напряжения. Камера 7: камера пуста.
21:34:15 — Сообщение: наблюдатель № 2 получил травму шеи.
21:34:17 — Дверь 7 взломана ИЗНУТРИ.' },
  obs_note: { id: 'obs_note', title: 'Клейкая записка', style: 'handwritten', body: 'Control room duty code (changed today):\n7 2 9 1\n— don\'t leave it on the monitor again, Pete' },
  breach_order: { id: 'breach_order', title: 'ПРИКАЗ ОБ ЭВАКУАЦИИ — командование комплекса', from: 'Командование комплекса', style: 'report', body: 'СЕКТОР C: полная потеря контроля над содержанием. Всем сотрудникам сектора немедленно пройти к эвакуационным выходам.
Резервный генератор необходимо вручную запустить в инженерном секторе (D). После запуска комплекс перейдёт в режим автоматической блокировки. Все гермодвери машинного зала закроются — это предусмотрено конструкцией. В служебный канал можно попасть через технический люк H-12 в вентиляционной установке.
Возьмите лом. Люк проржавел.' },
  emg_log: { id: 'emg_log', title: 'Аварийный коридор — надпись на стене', style: 'handwritten', body: 'D-tunnel is the only way to Engineering. It was already cracked in 2017. If the generators ever start, DON\'T stand in the tunnel.' },
  eng_log: { id: 'eng_log', title: 'Engineering — foreman\'s log', style: 'log', body: 'Для генератора нужны три силовых предохранителя (250 А) — по одному в каждый разъём на панели, а ЗАТЕМ рычаг запуска.
Перед этим необходимо выполнить холодный запуск блока выключателей B в щитовой, соблюдая правильную последовательность. Она указана на планшете в комнате.
Люк H-12 в вентиляционной установке проржавел. Используйте лом.' },
  startup_seq: { id: 'startup_seq', title: 'Блок выключателей B — холодный запуск', from: 'Engineering', style: 'memo', body: 'ПОСЛЕДОВАТЕЛЬНОСТЬ ХОЛОДНОГО ЗАПУСКА:
B1 ВКЛ.
B2 ВКЛ.
B3 ВЫКЛ.
B4 ВКЛ.
B5 ВЫКЛ.
B6 ВЫКЛ.
B7 ВКЛ.
B8 ВКЛ.
Затем нажмите «ПРИМЕНИТЬ». Зелёные индикаторы означают, что генератор готов к запуску.' },
  serv_log: { id: 'serv_log', title: 'Обрезок бумаги', style: 'handwritten', body: 'long. narrow. no corners. no cover.\nrun when you\'re sure it\'s still in the doorway.\nit moves the second you\'re not looking at it. it MOVES.' },
  evac_log: { id: 'evac_log', title: 'Коридор эвакуации — последняя запись по радио', style: 'log', date: '14 НОЯ 22:15', body: 'It came from the ventilation lines. I don\'t know how. Nobody was looking.\nPillars every 12 m. Use them: it can\'t see you, but you can see it past the edge.\nGate key is in the Последний пост охраны. The airlock needs the override code the guard wrote down.' },
  barracks_note: { id: 'barracks_note', title: 'Казарма — доска', style: 'handwritten', body: 'We\'re waiting for the Foundation recovery team.\nIf you are reading this and it\'s dark — go to the guard post, take the key, GO.' },
  guard_final: { id: 'guard_final', title: 'Карточка дежурного у ворот', from: 'Последний пост охраны', style: 'memo', body: 'OUTER GATE PROCEDURE\n1. Evacuation Key into the slot.\n2. Override keypad: 0 4 5 1\n3. Both pressure release levers, A and B, pulled within 25 seconds. Two people. If you are alone: run.\n4. Airlock must be unsealed from the Последний пост охраны terminal first.' },
};

export const TERMS: Record<string, TermDef> = {
  t_recep: { id: 't_recep', title: 'ИНФОРМАЦИОННЫЙ ТЕРМИНАЛ РЕГИСТРАТУРЫ', pages: [
    { id: 'notice', title: 'АКТУАЛЬНОЕ ОБЪЯВЛЕНИЕ', body: 'ТРЕВОГА СОДЕРЖАНИЯ — КРАСНЫЙ УРОВЕНЬ\\nКомплекс 19 заблокирован. Персоналу сектора A оставаться на местах.\\nСистема контроля доступа НЕ РАБОТАЕТ (сбой питания). Электронные замки включены.\\nРезервное питание: не запущено.' },
    { id: 'dir', title: 'СПРАВОЧНИК', body: 'A  АДМИНИСТРАЦИЯ  Комната отдыха · Офис · Конференц-зал · Кабинет директора · Архив · Серверная · Пост охраны\\nAB СЛУЖЕБНЫЙ СЕКТОР  Служебный коридор (40 м) · Техническая · Шахта\\nB  ИССЛЕДОВАНИЯ  Атриум · Лаборатории · Медблок · Цех · Грузовой лифт\\nC  СОДЕРЖАНИЕ  Ворота · Главный коридор · Камеры · Камера 7 · Пост наблюдения\\nD  ИНЖЕНЕРНЫЙ СЕКТОР  Генераторы · Щитовая · Мастерская · Вентиляционная\\nE  ЭВАКУАЦИЯ  Контроль доступа · Коридор · Пост охраны · Шлюз · Двор' },
    { id: 'route', title: 'МАРШРУТ ЭВАКУАЦИИ', body: 'Эвакуация проходит через сектор E. Самый короткий доступный путь — СЛУЖЕБНЫЙ МАРШРУТ:\\n  Выход A (ур. 2) → Служебный коридор → Исследовательский сектор → Грузовой лифт (ур. 3) → Сектор содержания → Аварийный коридор (ур. 4) → Инженерный сектор → Служебный канал → E.\\nДля архива нужна карта 1-го уровня. Данные для входа в серверную см. в отделе ИТ.' },
  ] },
  t_server: { id: 't_server', title: 'СЕРВЕРНАЯ — ОБСЛУЖИВАНИЕ', login: { password: 'ORION-7', hint: 'пользователь: maint · пароль указан в листе учётных данных ИТ' }, pages: [
    { id: 'status', title: 'СОСТОЯНИЕ СИСТЕМЫ', body: 'ПИТАНИЕ ....... АВАРИЙНОЕ\\nКОНТРОЛЬ ДОСТУПА . НЕ РАБОТАЕТ\\nСЕТЬ .......... НЕСТАБИЛЬНА\\nКАМЕРЫ ........ 14/38 В СЕТИ' },
    { id: 'maint', title: 'ЖУРНАЛ ОБСЛУЖИВАНИЯ', body: '14 НОЯ 19:02 — Сброс кода сейфа директора. По запросу: вторая половина комбинации — 31. (Первую половину передали ему на бумаге.)\\n14 НОЯ 20:11 — Заменён вентилятор серверной стойки № 4.\\n14 НОЯ 21:34 — Сработал сторожевой таймер контроля доступа. Требуется ручное восстановление.' },
    { id: 'mail', title: 'ПОЧТА', body: 'ОТ: сержант Руни\\nТЕМА: восстановление после нарушения содержания\\nПосле восстановления контроля доступа с консоли серверной снова заработают двери поста охраны и кабинета директора. Директор находится там. С ним всё хорошо. Он единственный, с кем всё хорошо.' },
  ], actions: [{ label: 'ВОССТАНОВИТЬ КОНТРОЛЬ ДОСТУПА', flag: 'accessRestored', msg: 'КОНТРОЛЬ ДОСТУПА ВОССТАНОВЛЕН — электронные замки сектора A работают.', sound: 'power_up' }] },
  t_security: { id: 't_security', title: 'ПОСТ ОХРАНЫ A — КАМЕРЫ И ЖУРНАЛ', cams: ['cam_corr', 'cam_recep', 'cam_hall'], pages: [
    { id: 'log', title: 'ЖУРНАЛ СОБЫТИЙ', body: '21:34 Нарушение содержания SCP-173 (камера 7).\\n21:35 Два сотрудника потеряны — южная заслонка служебного коридора.\\n21:36 Оператор заблокировал систему доступа сектора A.\\nПРИМЕЧАНИЕ: наблюдение через камеры засчитывается. Если вы видите объект на мониторе, это равносильно прямому наблюдению.' },
    { id: 'routes', title: 'МАРШРУТЫ', body: 'Выход из сектора A (карта 2-го уровня) ведёт в служебный коридор длиной 40 м. В дальнем конце заслонка шахты обесточена: используйте узел J-7 в технической комнате (северная сторона коридора).' },
  ] },
  t_lab: { id: 't_lab', title: 'ТЕРМИНАЛ ЛАБОРАТОРИИ 1', pages: [
    { id: 'rep', title: 'ГРАФИК ИСПЫТАНИЙ', body: 'Хранилище образцов запечатано (заварено после инцидента в 19:00). Окно: бронированное стекло.\\nНЕ ОСТАВЛЯТЬ ХРАНИЛИЩЕ БЕЗ НАБЛЮДЕНИЯ. (Камера хранилища не работает.)' },
    { id: 'lockers', title: 'ПРАВИЛА ИСПОЛЬЗОВАНИЯ ШКАФЧИКОВ', body: 'Напоминание: шкафчики лаборатории открываются четырёхзначными кодами. НЕ записывайте их на доске.' },
  ] },
  t_control: { id: 't_control', title: 'ЦЕНТРАЛЬНЫЙ ПОСТ НАБЛЮДЕНИЯ', cams: ['cam_spine', 'cam_173', 'cam_gen', 'cam_serv'], pages: [
    { id: 'breach', title: 'ЖУРНАЛ НАРУШЕНИЙ', body: 'Камера SCP-173: ПУСТА. Дверь 7 вскрыта изнутри.\\nПоследнее известное направление: служебный коридор (сектор AB).\\nКомандование комплекса: эвакуация через инженерный сектор. Резервный генератор: ручной запуск.' },
    { id: 'power', title: 'СОСТОЯНИЕ ПИТАНИЯ', body: 'ОСНОВНАЯ СЕТЬ ........ ОТКЛЮЧЕНА\\nРЕЗЕРВНЫЙ ГЕНЕРАТОР .. НЕ РАБОТАЕТ\\nНЕОБХОДИМО: 3 × предохранителя 250 А · БЛОК ВЫКЛЮЧАТЕЛЕЙ B (холодный запуск) · РЫЧАГ ПУСКА\\nПОСЛЕДНИЕ МЕСТА УЧЁТА: склад оборудования, пост охраны C, инженерная мастерская.' },
    { id: 'route', title: 'АВАРИЙНЫЙ МАРШРУТ', body: 'Камера 3 (восточная дверь) → аварийный коридор → тоннель D (ур. 4) → машинный зал.\\nКоридор не рассчитан на бег. Впрочем, он вообще ни на что не рассчитан.' },
  ] },
  t_work: { id: 't_work', title: 'ТЕРМИНАЛ ИНЖЕНЕРНОЙ МАСТЕРСКОЙ', pages: [
    { id: 'map', title: 'СХЕМА ОБСЛУЖИВАНИЯ', body: 'Машинный зал (D1) — южная дверь: служебный канал (ЗАПЕЧАТАН при блокировке).\\nВентиляционная установка (D4) — южная стена: ТЕХНИЧЕСКИЙ ЛЮК H-12 → служебный канал (52 м, узкий) → выход к эвакуации.' },
    { id: 'lock', title: 'РЕЖИМ БЛОКИРОВКИ', body: 'При запуске резервного питания машинный зал автоматически заблокируется. Ожидается обрушение тоннеля D (известный дефект конструкции). Используйте лом, чтобы открыть люк H-12.' },
  ], actions: [{ label: 'ОТМЕТИТЬ H-12 НА КАРТЕ', flag: 'knowsHatch', msg: 'Маршрут отмечен: вентиляционная установка → люк H-12 → служебный канал.' }] },
  t_access: { id: 't_access', title: 'ЭВАКУАЦИОННЫЙ КПП — КОНТРОЛЬ ДОСТУПА', pages: [
    { id: 'info', title: 'КОНТРОЛЬНЫЙ ПУНКТ', body: 'Резервное питание: ВКЛЮЧЕНО.\\nПредъявите карту 4-го уровня и подтвердите личность, чтобы открыть дверь в коридор.\\nДлина эвакуационного коридора — 40 м. Не бегите. (Пожалуйста, бегите.)' },
  ], actions: [{ label: 'ПОДТВЕРДИТЬ ЛИЧНОСТЬ (4-Й УРОВЕНЬ)', flag: 'identityVerified', requires: ['item:card4', 'backupPower'], msg: 'ЛИЧНОСТЬ ПОДТВЕРЖДЕНА — дверь в коридор разблокирована.', sound: 'beep_ok' }] },
  t_guard: { id: 't_guard', title: 'ПОСЛЕДНИЙ ПОСТ ОХРАНЫ', pages: [
    { id: 'status', title: 'СОСТОЯНИЕ ВОРОТ', body: 'ШЛЮЗ 4: ЗАПЕЧАТАН\\nВНЕШНИЕ ВОРОТА: ЗАБЛОКИРОВАНЫ\\nДАВЛЕНИЕ: 1,4 бар\\nЗаписка оператора: «Я положил ключ от ворот в ящик стола, а код отмены блокировки — на карточку дежурного. Если никто не придёт, уйду через задний выход».' },
  ], actions: [{ label: 'РАЗБЛОКИРОВАТЬ ШЛЮЗ 4', flag: 'airlockUnsealed', requires: ['backupPower'], msg: 'ШЛЮЗ 4 РАЗБЛОКИРОВАН. Внутренняя дверь откроется.', sound: 'door_blast' }] },
};

export interface CamDef { id: string; label: string; pos: [number, number, number]; look: [number, number, number]; }
export const CAMS: Record<string, CamDef> = {
  cam_corr: { id: 'cam_corr', label: 'КАМЕРА A-03 — ГЛАВНЫЙ КОРИДОР', pos: [54.8, 2.7, 19.1], look: [10, 1.2, 20] },
  cam_recep: { id: 'cam_recep', label: 'КАМЕРА A-01 — РЕГИСТРАТУРА', pos: [5.2, 4.2, 23.2], look: [16, 0.5, 34] },
  cam_hall: { id: 'cam_hall', label: 'КАМЕРА AB-02 — СЛУЖЕБНЫЙ КОРИДОР', pos: [94.8, 2.7, 19.4], look: [58, 1.2, 20.4] },
  cam_spine: { id: 'cam_spine', label: 'КАМЕРА C-01 — ГЛАВНЫЙ КОРИДОР', pos: [146, 5.1, 53.4], look: [145, 0.8, 114] },
  cam_173: { id: 'cam_173', label: 'КАМЕРА C-07 — КАМЕРА 7', pos: [170.5, 5.3, 90], look: [156, 0.5, 102] },
  cam_gen: { id: 'cam_gen', label: 'КАМЕРА D-02 — МАШИННЫЙ ЗАЛ', pos: [182, 6.5, 46], look: [200, 0.5, 72] },
  cam_serv: { id: 'cam_serv', label: 'КАМЕРА D-05 — СЛУЖЕБНЫЙ КАНАЛ', pos: [181.4, 2.5, 94], look: [226, 1.4, 94.2] },
};

export const PUZZLES = {
  junction: { title: 'ПАНЕЛЬ ПЕРЕКЛЮЧЕНИЯ J-7', labels: ['SW1', 'SW2', 'SW3', 'SW4', 'SW5', 'SW6'], solution: '101100', flag: 'junctionFixed', ok: 'ЗАСЛОНКА R-2 ПОД ПИТАНИЕМ — шахта открыта.', hint: 'Установите переключатели (▲ вверх / ▼ вниз), затем нажмите «ПРИМЕНИТЬ».' },
  breakers: { title: 'БЛОК ВЫКЛЮЧАТЕЛЕЙ B', labels: ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8'], solution: '11010011', flag: 'breakersSet', ok: 'ПОСЛЕДОВАТЕЛЬНОСТЬ ХОЛОДНОГО ЗАПУСКА ПРИНЯТА — генератор готов.', hint: 'ВКЛ. = вверх. Следуйте последовательности холодного запуска.' },
  aircode: { title: 'КОД АВАРИЙНОГО ШЛЮЗА', code: '0451', flag: 'airCodeOk', ok: 'КОД ПРИНЯТ.' },
};

export interface ObjDef { id: string; ch: number; text: string; done: (f: Flags) => boolean; }
export const OBJECTIVES: ObjDef[] = [
  { id: 'o1', ch: 1, text: 'Выйдите из комнаты отдыха и выясните, что произошло', done: (f) => f.has('leftLounge') },
  { id: 'o2', ch: 1, text: 'Найдите карту 1-го уровня (открытый офис)', done: (f) => f.has('item:card1') },
  { id: 'o3', ch: 1, text: 'Найдите данные для входа в архиве', done: (f) => f.has('read:srv_credentials') },
  { id: 'o4', ch: 1, text: 'Войдите в терминал серверной и восстановите контроль доступа', done: (f) => f.has('accessRestored') },
  { id: 'o5', ch: 1, text: 'Откройте сейф директора (найдите обе части комбинации)', done: (f) => f.has('safeOpen') },
  { id: 'o6', ch: 1, text: 'Используйте карту 2-го уровня у выхода из сектора A', done: (f) => f.has('dopen:d_exitA') },
  { id: 'o7', ch: 2, text: 'Пересеките служебный коридор и разблокируйте заслонку шахты на узле J-7', done: (f) => f.has('junctionFixed') },
  { id: 'o8', ch: 2, text: 'Доберитесь до шлюза дезактивации исследовательского сектора', done: (f) => f.has('inResearch') },
  { id: 'o9', ch: 2, text: 'Найдите карту 3-го уровня (лаборатория аномалий — шкафчик L-04)', done: (f) => f.has('item:card3') },
  { id: 'o10', ch: 2, text: 'На грузовом лифте доберитесь до сектора C', done: (f) => f.has('inC') },
  { id: 'o11', ch: 3, text: 'Найдите код дежурного для комнаты управления (галерея наблюдения)', done: (f) => f.has('read:obs_note') },
  { id: 'o12', ch: 3, text: 'Заберите карту 4-го уровня с центрального поста наблюдения', done: (f) => f.has('item:card4') },
  { id: 'o13', ch: 3, text: 'Через камеру 3 пройдите в аварийный коридор и откройте дверь сектора D (4-й уровень)', done: (f) => f.has('dopen:d_emgE') },
  { id: 'o14', ch: 4, text: 'Найдите три силовых предохранителя (склад, пост охраны и мастерская)', done: (f) => f.has('fusesAll') },
  { id: 'o15', ch: 4, text: 'Выполните холодный запуск блока выключателей B в щитовой', done: (f) => f.has('breakersSet') },
  { id: 'o16', ch: 4, text: 'Установите три предохранителя и потяните рычаг запуска генератора', done: (f) => f.has('backupPower') },
  { id: 'o17', ch: 5, text: 'БЛОКИРОВКА — ищите другой путь. Откройте ломом люк H-12 в вентиляционной установке', done: (f) => f.has('dopen:d_hatch') },
  { id: 'o18', ch: 5, text: 'Пробегите по служебному каналу до эвакуационного КПП', done: (f) => f.has('inE') },
  { id: 'o19', ch: 6, text: 'Подтвердите личность на терминале контроля доступа', done: (f) => f.has('identityVerified') },
  { id: 'o20', ch: 6, text: 'Заберите ключ эвакуации на последнем посту охраны', done: (f) => f.has('item:evackey') },
  { id: 'o21', ch: 6, text: 'Разблокируйте шлюз 4 через терминал последнего поста охраны', done: (f) => f.has('airlockUnsealed') },
  { id: 'o22', ch: 6, text: 'В шлюзе вставьте ключ и введите код отмены блокировки (0451)', done: (f) => f.has('keyIn') && f.has('airCodeOk') },
  { id: 'o23', ch: 6, text: 'Потяните ОБА рычага сброса давления в течение 25 секунд', done: (f) => f.has('gateOpen') },
  { id: 'o24', ch: 6, text: 'Выбирайтесь наружу', done: (f) => f.has('ended') },
];

export const SUBS = {
  radio1: ['СЕРЖАНТ РУНИ', '…—тор A, кто-нибудь слышит? Мара, если это ты — нарушение содержания в секторе C. Объект вышел. Не теряй зрительный контакт, повторяю, не—'],
  radio1b: ['СЕРЖАНТ РУНИ', '—Карта 1-го уровня в офисе. Потом архив, затем серверная. Восстанови контроль доступа. Не выключай фонарь. —кхрр—'],
  first: ['', 'Лампа в дальнем конце коридора не горит. Под ней стоит что-то бледное.'],
  pa1: ['ГРОМКАЯ СВЯЗЬ КОМПЛЕКСА', 'ВНИМАНИЕ. НАРУШЕНИЕ. СОДЕРЖАНИЯ. В СЕКТОРЕ C. ВСЕМУ ПЕРСОНАЛУ. СЛЕДОВАТЬ. В ЭВАКУАЦИОННЫЙ. СЕКТОР E.'],
  lab: ['', 'За стеклом хранилища образцов — силуэт, которого раньше там не было.'],
  control: ['ЦЕНТР УПРАВЛЕНИЯ', 'Говорит центральный пост управления. Если кто-нибудь на связи: генератор в инженерном секторе — единственный путь наружу. Три предохранителя. Мы не можем… —кхрр—'],
  gen: ['КОМАНДОВАНИЕ КОМПЛЕКСА', 'Резервный генератор запущен. АКТИВИРОВАНА БЛОКИРОВКА. Люк H-12. Вам нужно — —кхрр—'],
  ecorr: ['РУНИ (ПО РАЦИИ)', 'Ворота в дальнем конце. Ключ на посту охраны. Не— не отводи взгляд от—'],
  end: ['', 'Холодный воздух. Небо. Позади закрываются ворота.'],
};
