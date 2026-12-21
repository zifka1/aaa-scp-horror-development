import type { Circuit, DecalDef, DoorDef, Flicker, InteractDef, LevelDef, LightDef, PropDef, RoomDef, Sector, TriggerDef, WallPropDef } from './types';

/**
 * LEVEL LAYOUT — hand authored. Coordinates: see types.ts (metres, +X east, +Z south, wall centre-lines).
 * Map overview (x →, z ↓):
 *   A  Administration  x 4..56,   z 4..40      A_lounge (start) → A_corr spine → reception/archive/server/security
 *   AB Service         x 56..100, z 8..44      40 m service hall → junction shutter → narrow riser → Research airlock
 *   B  Research        x 78..126, z 44..92     hub + labs + medical + process hall → freight lift
 *   C  Containment     x 128..172,z 40..118    gate airlock → 66 m containment spine, cells, SCP-173 chamber, control
 *   D  Engineering     x 164..232,z 44..96     tunnel → 36×48 generator hall, switchgear, workshop, vent plant, service duct
 *   E  Evacuation      x 180..232,z 96..190    access control → 40 m evac corridor → airlock → exterior yard
 */
const rooms: RoomDef[] = [];
const doors: DoorDef[] = [];
const props: PropDef[] = [];
const wallProps: WallPropDef[] = [];
const decals: DecalDef[] = [];
const lights: LightDef[] = [];
const interacts: InteractDef[] = [];
const triggers: TriggerDef[] = [];

const R = (id: string, sector: Sector, name: string, x0: number, z0: number, x1: number, z1: number, h: number, wall: string, floor: string, ceil: string, reverb: number, x: Partial<RoomDef> = {}) =>
  rooms.push({ id, sector, name, x0, z0, x1, z1, h, wall, floor, ceil, reverb, ...x });
const D = (d: DoorDef) => doors.push(d);
const P = (room: string, t: string, x: number, z: number, r = 0, o?: Record<string, any>, y?: number, a?: number) => props.push({ t, room, x, z, r, o, y, a });
const W = (room: string, t: string, side: 'N' | 'S' | 'E' | 'W', along: number, y: number, o?: Record<string, any>) => wallProps.push({ t, room, side, along, y, o });
const DC = (room: string, kind: string, surf: DecalDef['surf'], a: number, b: number, w: number, h: number, text?: string, rot?: number) => decals.push({ room, kind, surf, a, b, w, h, text, rot });
const LT = (room: string, kind: LightDef['kind'], x: number, z: number, circuit: Circuit, flicker: Flicker = 'none', x2: Partial<LightDef> = {}) => lights.push({ room, kind, x, z, circuit, flicker, ...x2 });
const I = (d: InteractDef) => interacts.push(d);
const TR = (id: string, x0: number, z0: number, x1: number, z1: number, event: string, o: Partial<TriggerDef> = {}) => triggers.push({ id, x0, z0, x1, z1, event, once: true, ...o });

const loc = (x: number, z: number, r: number, lx: number, lz: number): [number, number] => { const t = r * Math.PI / 2; return [x + lx * Math.cos(t) + lz * Math.sin(t), z - lx * Math.sin(t) + lz * Math.cos(t)]; };
/** desk + chair + monitor + keyboard, all anchored to the desk's local frame (front = user side) */
const deskset = (room: string, x: number, z: number, r: number, o: { scr?: string; off?: boolean; chair?: boolean; chairA?: number; paper?: boolean; mug?: boolean; lamp?: boolean } = {}) => {
  P(room, 'desk', x, z, r);
  const m = loc(x, z, r, -0.3, -0.12); P(room, 'monitor', m[0], m[1], r, { screen: o.scr ?? 'G', off: o.off }, 0.75);
  const k = loc(x, z, r, -0.3, 0.16); P(room, 'keyboard', k[0], k[1], r, undefined, 0.75);
  if (o.chair !== false) { const c = loc(x, z, r, 0, 0.8); P(room, 'chair', c[0], c[1], (r + 2) % 4, undefined, undefined, o.chairA); }
  if (o.paper) { const p = loc(x, z, r, 0.4, 0.05); P(room, 'paper', p[0], p[1], r, undefined, 0.75, 0.4); }
  if (o.mug) { const p = loc(x, z, r, 0.15, 0.1); P(room, 'mug', p[0], p[1], r, undefined, 0.75); }
  if (o.lamp) { const p = loc(x, z, r, 0.62, -0.25); P(room, 'lamp', p[0], p[1], r, undefined, 0.75); }
};

/* =============================== ROOMS =============================== */
// --- Sector A: administration
R('A_lounge', 'A', 'КОМНАТА ОТДЫХА', 4, 6, 16, 18, 3.0, 'wallAdmin', 'floorCarpet', 'ceilTile', 0.2);
R('A_office', 'A', 'ОТКРЫТЫЙ ОФИС', 16, 8, 28, 18, 3.0, 'wallAdmin', 'floorCarpet', 'ceilTile', 0.25);
R('A_meeting', 'A', 'КОНФЕРЕНЦ-ЗАЛ', 28, 8, 38, 18, 3.0, 'wallAdmin', 'floorCarpet', 'ceilTile', 0.25);
R('A_director', 'A', 'КАБИНЕТ ДИРЕКТОРА', 38, 4, 50, 18, 3.2, 'wallAdmin', 'floorCarpet', 'ceilTile', 0.25);
R('A_corr', 'A', 'ГЛАВНЫЙ КОРИДОР A', 4, 18, 56, 22, 3.0, 'wallAdmin', 'floorLino', 'ceilTile', 0.5, { pipes: true });
R('A_recep', 'A', 'АТРИУМ РЕГИСТРАТУРЫ', 4, 22, 22, 38, 4.6, 'wallAdmin', 'floorTile', 'ceilTile', 0.7);
R('A_archive', 'A', 'АРХИВ ДОКУМЕНТОВ', 22, 22, 36, 40, 3.0, 'wallConc', 'floorConc', 'ceilConc', 0.4);
R('A_server', 'A', 'СЕРВЕРНАЯ', 36, 22, 46, 34, 3.0, 'wallLab', 'floorMetal', 'ceilConc', 0.35, { hum: 0.5 });
R('A_security', 'A', 'ПОСТ ОХРАНЫ A', 46, 22, 56, 34, 3.0, 'wallAdmin', 'floorLino', 'ceilTile', 0.3);
// --- Service
R('AB_hall', 'AB', 'СЛУЖЕБНЫЙ КОРИДОР', 56, 18, 96, 22, 3.0, 'wallConc', 'floorMetal', 'ceilConc', 0.65, { pipes: true, hum: 0.15 });
R('AB_maint', 'AB', 'ТЕХНИЧЕСКАЯ КОМНАТА', 70, 8, 80, 18, 3.0, 'wallEng', 'floorConc', 'ceilConc', 0.35, { hum: 0.2 });
R('AB_south', 'AB', 'СЛУЖЕБНАЯ ШАХТА', 96, 18, 100, 44, 3.0, 'wallMetal', 'floorMetal', 'ceilConc', 0.6, { pipes: true, hum: 0.25 });
// --- Sector B
R('B_entry', 'B', 'ШЛЮЗ ДЕЗАКТИВАЦИИ', 94, 44, 102, 52, 3.0, 'wallLab', 'floorLino', 'ceilTile', 0.3);
R('B_hub', 'B', 'ИССЛЕДОВАТЕЛЬСКИЙ АТРИУМ', 78, 52, 122, 60, 4.0, 'wallLab', 'floorTile', 'ceilTile', 0.75);
R('B_store', 'B', 'СКЛАД ОБОРУДОВАНИЯ', 78, 44, 94, 52, 3.0, 'wallConc', 'floorConc', 'ceilConc', 0.4);
R('B_staff', 'B', 'КОМНАТА ПЕРСОНАЛА', 102, 44, 122, 52, 3.0, 'wallAdmin', 'floorCarpet', 'ceilTile', 0.3);
R('B_lab1', 'B', 'БИОХИМИЧЕСКАЯ ЛАБОРАТОРИЯ', 78, 60, 92, 70, 3.2, 'wallLab', 'floorTile', 'ceilTile', 0.45);
R('B_labobs', 'B', 'ХРАНИЛИЩЕ ОБРАЗЦОВ', 78, 70, 92, 76, 3.2, 'wallLab', 'floorMetal', 'ceilConc', 0.4);
R('B_lab2', 'B', 'ЛАБОРАТОРИЯ ИЗУЧЕНИЯ АНОМАЛИЙ', 92, 60, 106, 76, 3.4, 'wallLab', 'floorTile', 'ceilTile', 0.5);
R('B_med', 'B', 'МЕДБЛОК', 106, 60, 122, 72, 3.0, 'wallMed', 'floorLino', 'ceilTile', 0.4);
R('B_proc', 'B', 'ЦЕХ ПЕРЕРАБОТКИ', 78, 76, 106, 92, 5.0, 'wallConc', 'floorMetal', 'ceilConc', 0.85, { hum: 0.4, pipes: true });
R('B_elev', 'B', 'ХОЛЛ ГРУЗОВОГО ЛИФТА', 106, 72, 122, 84, 3.4, 'wallEvac', 'floorConc', 'ceilConc', 0.5);
R('B_lift', 'B', 'ГРУЗОВОЙ ЛИФТ', 122, 76, 126, 80, 2.6, 'wallMetal', 'floorMetal', 'ceilConc', 0.15);
// --- Sector C
R('C_lift', 'C', 'ГРУЗОВОЙ ЛИФТ', 130, 76, 134, 80, 2.6, 'wallMetal', 'floorMetal', 'ceilConc', 0.15);
R('C_gate', 'C', 'ШЛЮЗ СЕКТОРА СОДЕРЖАНИЯ', 134, 72, 142, 84, 3.2, 'wallCell', 'floorMetal', 'ceilConc', 0.4);
R('C_main', 'C', 'ГЛАВНЫЙ КОРИДОР СЕКТОРА СОДЕРЖАНИЯ', 142, 52, 148, 118, 5.5, 'wallCell', 'floorConc', 'ceilConc', 0.9, { hum: 0.2 });
R('C_tech', 'C', 'ТЕХНИЧЕСКАЯ ЩИТОВАЯ', 130, 52, 142, 64, 3.0, 'wallMetal', 'floorMetal', 'ceilConc', 0.4, { hum: 0.35 });
R('C_control', 'C', 'ЦЕНТРАЛЬНЫЙ ПОСТ НАБЛЮДЕНИЯ', 128, 86, 142, 104, 3.2, 'wallLab', 'floorLino', 'ceilTile', 0.4);
R('C_guard', 'C', 'КОМНАТА ДЕЖУРНОЙ ОХРАНЫ', 130, 106, 142, 118, 3.0, 'wallAdmin', 'floorLino', 'ceilTile', 0.3);
R('C_cell1', 'C', 'КАМЕРА 1', 148, 52, 160, 64, 3.6, 'wallCell', 'floorConc', 'ceilConc', 0.5);
R('C_cell2', 'C', 'КАМЕРА 2', 148, 64, 160, 76, 3.6, 'wallCell', 'floorConc', 'ceilConc', 0.5);
R('C_cell3', 'C', 'КАМЕРА 3', 148, 76, 160, 88, 3.6, 'wallCell', 'floorConc', 'ceilConc', 0.5);
R('C_173', 'C', 'КАМЕРА СОДЕРЖАНИЯ SCP-173', 148, 88, 172, 110, 6.0, 'wallCell', 'floorConc', 'ceilConc', 0.95);
R('C_obs', 'C', 'ГАЛЕРЕЯ НАБЛЮДЕНИЯ', 148, 110, 172, 118, 3.0, 'wallLab', 'floorLino', 'ceilTile', 0.4);
R('C_emg', 'C', 'АВАРИЙНЫЙ КОРИДОР', 160, 52, 164, 88, 3.0, 'wallMetal', 'floorMetal', 'ceilConc', 0.6, { pipes: true });
// --- Sector D
R('D_tun', 'D', 'ТЕХНИЧЕСКИЙ ТОННЕЛЬ', 164, 66, 180, 70, 3.0, 'wallMetal', 'floorMetal', 'ceilConc', 0.6, { pipes: true, hum: 0.3 });
R('D_gen', 'D', 'ГЛАВНЫЙ МАШИННЫЙ ЗАЛ', 180, 44, 216, 92, 9.0, 'wallEng', 'floorConc', 'ceilConc', 1.0, { hum: 1 });
R('D_switch', 'D', 'ЩИТОВАЯ', 216, 44, 232, 60, 3.6, 'wallEng', 'floorConc', 'ceilConc', 0.5, { hum: 0.6 });
R('D_work', 'D', 'ИНЖЕНЕРНАЯ МАСТЕРСКАЯ', 216, 60, 232, 76, 3.6, 'wallEng', 'floorConc', 'ceilConc', 0.55, { hum: 0.3 });
R('D_vent', 'D', 'ВЕНТИЛЯЦИОННАЯ УСТАНОВКА', 216, 76, 232, 92, 4.2, 'wallMetal', 'floorMetal', 'ceilConc', 0.7, { hum: 0.7, pipes: true });
R('D_serv', 'D', 'СЛУЖЕБНЫЙ КАНАЛ', 180, 92, 232, 96, 2.8, 'wallMetal', 'floorMetal', 'ceilConc', 0.6, { pipes: true, hum: 0.3 });
// --- Sector E
R('E_access', 'E', 'КОНТРОЛЬ ДОСТУПА', 196, 96, 216, 108, 3.4, 'wallEvac', 'floorMetal', 'ceilConc', 0.5);
R('E_corr', 'E', 'ЦЕНТРАЛЬНЫЙ ЭВАКУАЦИОННЫЙ КОРИДОР', 200, 108, 212, 148, 4.8, 'wallEvac', 'floorConc', 'ceilConc', 0.9);
R('E_guard', 'E', 'ПОСЛЕДНИЙ ПОСТ ОХРАНЫ', 212, 116, 226, 130, 3.0, 'wallAdmin', 'floorLino', 'ceilTile', 0.35);
R('E_barr', 'E', 'ЭВАКУАЦИОННАЯ КАЗАРМА', 186, 116, 200, 130, 3.0, 'wallEvac', 'floorConc', 'ceilConc', 0.4);
R('E_airlock', 'E', 'АВАРИЙНЫЙ ШЛЮЗ', 198, 148, 214, 162, 5.0, 'wallMetal', 'floorMetal', 'ceilConc', 0.85);
R('E_yard', 'E', 'НАРУЖНЫЙ СЛУЖЕБНЫЙ ДВОР', 180, 162, 232, 190, 14, 'wallOut', 'floorDirt', 'ceilConc', 0.2, { outdoor: true });

/* =============================== DOORS =============================== */
// A
D({ id: 'd_lounge', wall: 'h', c: 18, at: 10, w: 1.1, kind: 'manual' });
D({ id: 'd_lounge_off', wall: 'v', c: 16, at: 12, w: 1.1, kind: 'manual' });
D({ id: 'd_office', wall: 'h', c: 18, at: 22, w: 1.1, kind: 'manual' });
D({ id: 'd_office_meet', wall: 'v', c: 28, at: 13, w: 1.1, kind: 'manual' });
D({ id: 'd_meeting', wall: 'h', c: 18, at: 33, w: 1.1, kind: 'manual' });
D({ id: 'd_meet_dir', wall: 'v', c: 38, at: 14, w: 1.1, kind: 'manual', lock: { type: 'flag', flag: 'accessRestored', msg: 'ЭЛЕКТРОННЫЙ ЗАМОК ВКЛЮЧЁН — КОНТРОЛЬ ДОСТУПА НЕ РАБОТАЕТ' } });
D({ id: 'd_director', wall: 'h', c: 18, at: 44, w: 1.1, kind: 'manual', lock: { type: 'flag', flag: 'accessRestored', msg: 'ЭЛЕКТРОННЫЙ ЗАМОК ВКЛЮЧЁН — КОНТРОЛЬ ДОСТУПА НЕ РАБОТАЕТ' } });
D({ id: 'd_recep', wall: 'h', c: 22, at: 13, w: 4, kind: 'open' });
D({ id: 'd_archive', wall: 'h', c: 22, at: 29, w: 1.2, kind: 'slide', lock: { type: 'card', level: 1 } });
D({ id: 'd_server', wall: 'h', c: 22, at: 41, w: 1.2, kind: 'slide', lock: { type: 'card', level: 1 } });
D({ id: 'd_security', wall: 'h', c: 22, at: 51, w: 1.2, kind: 'slide', lock: { type: 'flag', flag: 'accessRestored', msg: 'КОНТРОЛЬ ДОСТУПА НЕ РАБОТАЕТ — восстановите его через терминал серверной' } });
D({ id: 'w_security', wall: 'h', c: 22, at: 54.6, w: 2.0, kind: 'window' });
D({ id: 'd_exitA', wall: 'v', c: 56, at: 20, w: 2.0, kind: 'blast', lock: { type: 'card', level: 2 }, label: 'ВЫХОД ИЗ СЕКТОРА A' });
// service
D({ id: 'd_maint', wall: 'h', c: 18, at: 75, w: 1.1, kind: 'manual' });
D({ id: 'd_shutter', wall: 'v', c: 96, at: 20, w: 2.4, kind: 'blast', lock: { type: 'flag', flag: 'junctionFixed', msg: 'ЗАСЛОНКА ОБЕСТОЧЕНА — восстановите питание на распределительной панели в технической комнате' }, label: 'ЗАСЛОНКА ШАХТЫ' });
D({ id: 'd_B_out', wall: 'h', c: 44, at: 98, w: 1.6, kind: 'slide', airlock: 'd_B_in', lock: { type: 'card', level: 2 }, label: 'ВНЕШНЯЯ ДВЕРЬ ШЛЮЗА' });
D({ id: 'd_B_in', wall: 'h', c: 52, at: 98, w: 1.6, kind: 'slide', airlock: 'd_B_out', label: 'ВНУТРЕННЯЯ ДВЕРЬ ШЛЮЗА' });
// B
D({ id: 'd_store', wall: 'h', c: 52, at: 86, w: 1.2, kind: 'manual' });
D({ id: 'd_staff', wall: 'h', c: 52, at: 112, w: 1.2, kind: 'manual' });
D({ id: 'd_lab1', wall: 'h', c: 60, at: 85, w: 1.2, kind: 'manual' });
D({ id: 'd_lab2', wall: 'h', c: 60, at: 99, w: 1.2, kind: 'manual' });
D({ id: 'd_med', wall: 'h', c: 60, at: 114, w: 1.2, kind: 'manual' });
D({ id: 'd_lab12', wall: 'v', c: 92, at: 65, w: 1.2, kind: 'manual' });
D({ id: 'w_labobs', wall: 'h', c: 70, at: 83, w: 5, kind: 'window' });
D({ id: 'd_labobs_in', wall: 'h', c: 70, at: 90, w: 1.0, kind: 'manual', lock: { type: 'jam', msg: 'Дверь заварена с другой стороны.' } });
D({ id: 'd_labobs_proc', wall: 'h', c: 76, at: 82, w: 1.2, kind: 'manual', open: true, breached: true });
D({ id: 'd_lab2_proc', wall: 'h', c: 76, at: 99, w: 1.2, kind: 'manual' });
D({ id: 'd_proc_elev', wall: 'v', c: 106, at: 80, w: 1.6, kind: 'slide' });
D({ id: 'd_med_elev', wall: 'h', c: 72, at: 114, w: 1.2, kind: 'manual' });
D({ id: 'd_lift_B', wall: 'v', c: 122, at: 78, w: 1.6, kind: 'elevator', lock: { type: 'card', level: 3 }, label: 'ГРУЗОВОЙ ЛИФТ' });
// C
D({ id: 'd_lift_C', wall: 'v', c: 134, at: 78, w: 1.6, kind: 'elevator', airlock: 'd_gate_C' });
D({ id: 'd_gate_C', wall: 'v', c: 142, at: 78, w: 1.8, kind: 'blast', airlock: 'd_lift_C', lock: { type: 'card', level: 3 }, label: 'ВОРОТА СЕКТОРА СОДЕРЖАНИЯ' });
D({ id: 'd_tech', wall: 'v', c: 142, at: 58, w: 1.2, kind: 'manual' });
D({ id: 'd_control', wall: 'v', c: 142, at: 95, w: 1.2, kind: 'slide', lock: { type: 'code', code: '7291', hint: 'ПОСТ НАБЛЮДЕНИЯ — ВВЕДИТЕ ЧЕТЫРЁХЗНАЧНЫЙ КОД ДЕЖУРНОГО' } });
D({ id: 'd_guard', wall: 'v', c: 142, at: 112, w: 1.2, kind: 'manual' });
D({ id: 'd_cell1', wall: 'v', c: 148, at: 58, w: 1.6, kind: 'blast', open: true, breached: true });
D({ id: 'd_cell2', wall: 'v', c: 148, at: 70, w: 1.6, kind: 'blast', lock: { type: 'card', level: 3 } });
D({ id: 'd_cell3', wall: 'v', c: 148, at: 82, w: 1.6, kind: 'blast', open: true, breached: true });
D({ id: 'd_173', wall: 'v', c: 148, at: 99, w: 3, kind: 'blast', open: true, breached: true });
D({ id: 'd_obs', wall: 'v', c: 148, at: 114, w: 1.2, kind: 'manual' });
D({ id: 'w_173', wall: 'h', c: 110, at: 160, w: 8, kind: 'window' });
D({ id: 'd_cell1e', wall: 'v', c: 160, at: 58, w: 1.2, kind: 'manual', lock: { type: 'jam', msg: 'Дверь заблокирована обломками.' } });
D({ id: 'd_cell3e', wall: 'v', c: 160, at: 82, w: 1.2, kind: 'manual', open: true, breached: true });
D({ id: 'd_emg173', wall: 'h', c: 88, at: 162, w: 1.6, kind: 'blast', open: true, breached: true });
D({ id: 'd_emgE', wall: 'v', c: 164, at: 68, w: 1.6, kind: 'blast', lock: { type: 'card', level: 4 }, label: 'ВХОД В СЕКТОР D' });
// D
D({ id: 'd_tun_gen', wall: 'v', c: 180, at: 68, w: 2.0, kind: 'blast' });
D({ id: 'd_gen_work', wall: 'v', c: 216, at: 68, w: 1.4, kind: 'manual' });
D({ id: 'd_gen_switch', wall: 'v', c: 216, at: 52, w: 1.4, kind: 'manual' });
D({ id: 'd_gen_vent', wall: 'v', c: 216, at: 84, w: 1.4, kind: 'manual' });
D({ id: 'd_work_switch', wall: 'h', c: 60, at: 224, w: 1.1, kind: 'manual' });
D({ id: 'd_vent_work', wall: 'h', c: 76, at: 224, w: 1.1, kind: 'manual' });
D({ id: 'd_serv_gen', wall: 'h', c: 92, at: 190, w: 2.0, kind: 'blast', lock: { type: 'flag', flag: 'lockdownLifted', msg: 'АВАРИЙНАЯ БЛОКИРОВКА — СЕКТОР D ЗАПЕЧАТАН' }, label: 'СЛУЖЕБНЫЙ КАНАЛ' });
D({ id: 'd_hatch', wall: 'h', c: 92, at: 224, w: 1.0, kind: 'hatch', lock: { type: 'jam', msg: 'Технический люк проржавел и заклинил. Нужен лом.', tool: 'crowbar' }, label: 'ТЕХНИЧЕСКИЙ ЛЮК' });
D({ id: 'd_serv_E', wall: 'h', c: 96, at: 206, w: 2.0, kind: 'blast', circuit: 'backup', lock: { type: 'card', level: 4 }, label: 'ВЫХОД К ЭВАКУАЦИИ' });
// E
D({ id: 'd_E_gate', wall: 'h', c: 108, at: 206, w: 2.4, kind: 'blast', circuit: 'backup', lock: { type: 'flag', flag: 'identityVerified', msg: 'ЛИЧНОСТЬ НЕ ПОДТВЕРЖДЕНА — используйте терминал контроля доступа' } });
D({ id: 'd_guard_E', wall: 'v', c: 212, at: 123, w: 1.2, kind: 'manual' });
D({ id: 'd_barr_E', wall: 'v', c: 200, at: 123, w: 1.2, kind: 'manual' });
D({ id: 'd_airlock', wall: 'h', c: 148, at: 206, w: 2.4, kind: 'blast', circuit: 'backup', lock: { type: 'flag', flag: 'airlockUnsealed', msg: 'ШЛЮЗ ЗАПЕЧАТАН — разблокируйте его через терминал последнего поста охраны' } });
D({ id: 'd_gate', wall: 'h', c: 162, at: 206, w: 6, kind: 'blast', circuit: 'backup', lock: { type: 'flag', flag: 'gateOpen', msg: 'ВНЕШНИЕ ВОРОТА ЗАБЛОКИРОВАНЫ — ПОСЛЕДОВАТЕЛЬНОСТЬ ЭВАКУАЦИИ НЕ ЗАВЕРШЕНА' }, label: 'ВНЕШНИЕ ВОРОТА' });

/* =============================== SECTOR A CONTENT =============================== */
// Staff lounge: the player wakes here. A break room frozen mid-shift.
P('A_lounge', 'sofa', 8, 6.75, 0); P('A_lounge', 'table', 8, 9.3, 0); P('A_lounge', 'mug', 7.6, 9.3, 0, undefined, 0.75); P('A_lounge', 'paper', 8.4, 9.35, 0, undefined, 0.75, 0.5);
P('A_lounge', 'counter', 4.52, 9.0, 1); P('A_lounge', 'fridge', 4.57, 11.3, 1); P('A_lounge', 'cooler', 4.4, 13.0, 1); P('A_lounge', 'vending', 4.64, 15.2, 1);
P('A_lounge', 'table', 11.2, 10.2, 0); P('A_lounge', 'chair', 11.2, 11.0, 2); P('A_lounge', 'chair', 10.3, 9.3, 0); P('A_lounge', 'chair', 12.7, 10.3, 3, undefined, undefined, 0.5);
P('A_lounge', 'lockerrow', 13.6, 6.55, 0); P('A_lounge', 'bin', 15.4, 15.8); P('A_lounge', 'body', 12.4, 15.6, 0, { suit: 'uniform' });
P('A_lounge', 'extinguisher', 6.0, 17.4, 0, undefined, 0.001); props.pop();
W('A_lounge', 'noticeboard', 'N', 12.0, 1.1); W('A_lounge', 'clock', 'W', 7.0, 2.2); W('A_lounge', 'extinguisher', 'S', 6.5, 1.0); W('A_lounge', 'vent', 'E', 16 - 0 - 6.0, 2.2);
DC('A_lounge', 'blood', 'floor', 12.2, 15.7, 2.4, 2.4); DC('A_lounge', 'handprint', 'S', 12.9, 1.0, 0.5, 0.5); DC('A_lounge', 'stain', 'N', 6.0, 1.8, 2.5, 2.0); DC('A_lounge', 'sign', 'S', 10, 2.45, 1.0, 0.35, 'ТОЛЬКО ДЛЯ ПЕРСОНАЛА');
I({ id: 'i_lounge_note', type: 'doc', room: 'A_lounge', x: 8.4, y: 0.78, z: 9.35, doc: 'lounge_note' });
I({ id: 'c_lounge_locker', type: 'container', room: 'A_lounge', x: 15.5, y: 0, z: 8.2, r: 3, visual: 'locker', contents: ['bat_lounge'] });
I({ id: 'bat_lounge', type: 'pickup', room: 'A_lounge', x: 15.5, y: 1.0, z: 8.2, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('A_lounge', 'fluo', 10, 9, 'main', 'dying'); LT('A_lounge', 'fluo', 10, 14, 'main', 'none', { dead: true }); LT('A_lounge', 'emerg', 6, 17.2, 'emerg'); LT('A_lounge', 'emerg', 14.5, 7.2, 'emerg', 'slight');

// Open office
for (const x of [19.2, 22.4, 25.6]) deskset('A_office', x, 10.0, 0, { scr: x === 22.4 ? 'B' : 'G', off: x === 19.2, mug: x === 25.6 });
deskset('A_office', 19.2, 14.2, 2, { chairA: 1.3, paper: true }); deskset('A_office', 22.4, 14.2, 2, { scr: 'A', lamp: true }); deskset('A_office', 25.6, 14.2, 2, { off: true, paper: true });
P('A_office', 'filecab', 27.5, 8.55, 2); P('A_office', 'shelf', 17.5, 8.45, 0); P('A_office', 'shelf', 19.0, 8.45, 0, { empty: true }); P('A_office', 'bin', 21.0, 8.5); P('A_office', 'body', 25.4, 16.6, 0, { suit: 'uniform' }); P('A_office', 'cooler', 27.55, 16.0, 3);
W('A_office', 'whiteboard', 'N', 23.5, 1.0); W('A_office', 'clock', 'S', 18.6, 2.2); W('A_office', 'panel', 'E', 10.2, 1.1, { screen: 'A', off: true }); W('A_office', 'vent', 'W', 15.5, 2.1);
DC('A_office', 'blood', 'floor', 25.4, 16.6, 2.4, 2.4); DC('A_office', 'stain', 'floor', 20.5, 12.2, 2.5, 2.5); DC('A_office', 'sign', 'S', 25.5, 2.3, 1.0, 0.35, '1-Й ЭТАЖ — АДМИНИСТРАЦИЯ');
I({ id: 'i_card1', type: 'pickup', room: 'A_office', x: 25.6, y: 0.78, z: 14.2, item: 'card1', visual: 'card1', label: 'Карта доступа 1-го уровня' });
I({ id: 'i_office_memo', type: 'doc', room: 'A_office', x: 19.2, y: 0.78, z: 10.0, doc: 'office_memo' });
LT('A_office', 'fluo', 19, 12, 'main', 'unstable'); LT('A_office', 'fluo', 25, 12, 'main', 'none', { dead: true }); LT('A_office', 'fluo', 22, 16, 'main', 'none', { dead: true }); LT('A_office', 'emerg', 22, 8.6, 'emerg'); LT('A_office', 'lamp', 23.0, 13.95, 'main', 'slight', { y: 1.0 });

// Conference room
P('A_meeting', 'mtable', 33, 13, 0); for (const x of [32.2, 33.8]) { P('A_meeting', 'chair', x, 11.75, 0); P('A_meeting', 'chair', x, 14.25, 2); } P('A_meeting', 'chair', 30.75, 13, 1); P('A_meeting', 'chair', 35.3, 13, 3, undefined, undefined, 0.6);
P('A_meeting', 'paper', 32.2, 12.8, 0, undefined, 0.75, 0.3); P('A_meeting', 'paper', 34.0, 13.3, 0, undefined, 0.75, 2.1); P('A_meeting', 'mug', 33.2, 13.0, 0, undefined, 0.75);
P('A_meeting', 'cabinet', 37.5, 9.5, 3); P('A_meeting', 'bin', 29.0, 17.2);
W('A_meeting', 'wallscreen', 'N', 33, 1.1, { off: true }); W('A_meeting', 'mapboard', 'E', 11.0, 1.0); W('A_meeting', 'clock', 'S', 36.5, 2.2);
DC('A_meeting', 'stain', 'N', 30, 2.0, 2.2, 1.6); DC('A_meeting', 'sign', 'W', 17.0, 2.1, 0.8, 0.3, 'КОНФЕРЕНЦ-ЗАЛ B');
I({ id: 'i_meeting_min', type: 'doc', room: 'A_meeting', x: 34.0, y: 0.78, z: 13.3, doc: 'meeting_minutes' });
LT('A_meeting', 'fluo', 33, 13, 'main', 'unstable'); LT('A_meeting', 'emerg', 33, 17.4, 'emerg');

// Director's office
P('A_director', 'desk', 44, 9.0, 2); P('A_director', 'monitor', 44.3, 9.12, 2, { screen: 'A' }, 0.75); P('A_director', 'keyboard', 44.3, 8.84, 2, undefined, 0.75); P('A_director', 'chair', 44, 8.2, 0); P('A_director', 'lamp', 43.4, 9.25, 2, undefined, 0.75); P('A_director', 'paper', 44.8, 8.95, 2, undefined, 0.75, 0.2);
P('A_director', 'sofa', 40.45, 12.5, 1); P('A_director', 'table', 42.4, 12.5, 1); P('A_director', 'shelf', 49.55, 10.5, 3); P('A_director', 'shelf', 49.55, 12.0, 3, { empty: true }); P('A_director', 'cabinet', 49.55, 6.0, 3); P('A_director', 'bin', 40.6, 5.2); P('A_director', 'filecab', 40.6, 15.8, 0);
W('A_director', 'mapboard', 'W', 8.0, 1.0); W('A_director', 'clock', 'N', 40.5, 2.3); W('A_director', 'vent', 'E', 15.2, 2.2);
DC('A_director', 'sign', 'N', 44, 2.1, 1.2, 0.4, 'ДИРЕКТОР\nЛ. ХАРГРОУВ'); DC('A_director', 'stain', 'S', 46, 1.5, 2.5, 2.0);
I({ id: 'c_safe', type: 'container', room: 'A_director', x: 49.55, y: 0.9, z: 6.0, r: 3, visual: 'safe', code: '5831', hint: 'СЕЙФ ДИРЕКТОРА — ЧЕТЫРЁХЗНАЧНАЯ КОМБИНАЦИЯ', contents: ['i_card2', 'i_evac_protocol', 'bat_safe'], flag: 'safeOpen' });
I({ id: 'i_card2', type: 'pickup', room: 'A_director', x: 49.55, y: 1.0, z: 6.0, item: 'card2', visual: 'card2', label: 'Карта доступа 2-го уровня' });
I({ id: 'i_evac_protocol', type: 'doc', room: 'A_director', x: 49.55, y: 1.0, z: 5.8, doc: 'evac_protocol' });
I({ id: 'bat_safe', type: 'pickup', room: 'A_director', x: 49.55, y: 1.0, z: 6.2, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'i_diary', type: 'doc', room: 'A_director', x: 43.6, y: 0.78, z: 8.9, doc: 'director_diary' });
LT('A_director', 'lamp', 43.4, 9.25, 'main', 'slight', { y: 1.15 }); LT('A_director', 'emerg', 44, 14.5, 'emerg'); LT('A_director', 'fluo', 44, 12, 'main', 'none', { dead: true });

// Main corridor A
P('A_corr', 'cart', 18.5, 21.35, 0); P('A_corr', 'debris', 36.5, 20.9, 0, undefined, undefined, 0.2); P('A_corr', 'body', 48.2, 19.5, 0, { suit: 'uniform' }); P('A_corr', 'bin', 6.0, 21.5); P('A_corr', 'crates', 24.5, 21.45);
W('A_corr', 'extinguisher', 'S', 26.8, 1.0); W('A_corr', 'cabletray', 'N', 15, 2.55, { len: 8 }); W('A_corr', 'pipe', 'S', 46, 2.4, { len: 6 }); W('A_corr', 'panel', 'N', 39.0, 1.1, { screen: 'A' }); W('A_corr', 'cctv', 'N', 52, 2.6); W('A_corr', 'cctv', 'S', 8, 2.6); W('A_corr', 'vent', 'N', 28, 2.1); W('A_corr', 'clock', 'S', 33, 2.2);
DC('A_corr', 'blood', 'floor', 48.0, 19.5, 2.6, 2.6); DC('A_corr', 'handprint', 'N', 47.0, 1.1, 0.5, 0.5); DC('A_corr', 'sign', 'N', 17, 2.3, 1.0, 0.35, 'РЕГИСТРАТУРА ←'); DC('A_corr', 'sign', 'N', 29, 2.3, 1.0, 0.35, 'АРХИВ ↓'); DC('A_corr', 'sign', 'S', 53, 2.3, 1.2, 0.35, 'ВЫХОД ИЗ СЕКТОРА →'); DC('A_corr', 'scorch', 'S', 37, 1.5, 2.4, 2.4); DC('A_corr', 'water', 'floor', 26, 20.2, 2.6, 2.6);
for (const [x, f, dead] of [[8, 'none', true], [16, 'unstable', false], [24, 'none', true], [32, 'dying', false], [40, 'none', false], [48, 'strobe', false]] as const) LT('A_corr', 'fluo', x, 20, 'main', f as Flicker, { dead });
for (const x of [10, 22, 34, 46]) LT('A_corr', 'emerg', x, 18.6, 'emerg', x === 34 ? 'slight' : 'none'); LT('A_corr', 'red', 55, 20, 'emerg');
I({ id: 'bat_corr', type: 'pickup', room: 'A_corr', x: 24.5, y: 0.52, z: 21.45, item: 'battery', visual: 'battery', label: 'Батарея' });

// Reception atrium
P('A_recep', 'recdesk', 12, 28.5, 0); P('A_recep', 'chair', 10.5, 29.8, 2, undefined, undefined, 0.4); P('A_recep', 'monitor', 10.5, 28.7, 0, { screen: 'A' }, 1.12); P('A_recep', 'monitor', 13.5, 28.7, 0, { off: true }, 1.12); P('A_recep', 'keyboard', 10.5, 28.95, 0, undefined, 1.12);
P('A_recep', 'sofa', 6.3, 24.0, 0); P('A_recep', 'sofa', 18.5, 24.0, 0); P('A_recep', 'table', 12.4, 24.0, 0); P('A_recep', 'sofa', 5.2, 33.0, 1); P('A_recep', 'table', 7.0, 33.0, 1);
P('A_recep', 'pillar', 8.0, 36.0, 0, { h: 4.6 }); P('A_recep', 'pillar', 18.0, 36.0, 0, { h: 4.6 }); P('A_recep', 'vending', 21.38, 33.0, 3); P('A_recep', 'bin', 21.5, 26.2); P('A_recep', 'barrier', 15.5, 32.0, 0); P('A_recep', 'body', 12.5, 34.5, 0, { suit: 'uniform' }); P('A_recep', 'console', 20.7, 29.0, 3, { screen: 'B' });
W('A_recep', 'wallscreen', 'S', 13, 2.0, { screen: 'N' }); W('A_recep', 'clock', 'W', 29.0, 2.8); W('A_recep', 'panel', 'W', 26.0, 1.2, { screen: 'B' }); W('A_recep', 'extinguisher', 'S', 20, 1.0); W('A_recep', 'noticeboard', 'W', 33.5, 1.2);
DC('A_recep', 'sign', 'S', 8, 3.2, 3.2, 0.9, 'ОБЪЕКТ 19\nАДМИНИСТРАЦИЯ'); DC('A_recep', 'blood', 'floor', 12.5, 34.5, 3, 3); DC('A_recep', 'crack', 'floor', 15, 30, 3.0, 3.0); DC('A_recep', 'warning', 'floor', 15.5, 30.8, 1.6, 0.5, 'ОСТОРОЖНО'); DC('A_recep', 'scorch', 'N', 19, 1.8, 3, 3);
I({ id: 't_recep', type: 'terminal', room: 'A_recep', x: 20.7, y: 1.0, z: 29.0, term: 't_recep' });
I({ id: 'i_recep_note', type: 'doc', room: 'A_recep', x: 12.8, y: 1.15, z: 28.5, doc: 'recep_log' });
for (const [x, z, f, d] of [[9, 26, 'dying', false], [16, 26, 'none', true], [9, 32, 'none', true], [16, 33, 'unstable', false]] as const) LT('A_recep', 'fluo', x, z, 'main', f as Flicker, { dead: d, intensity: 26, range: 12 });
LT('A_recep', 'emerg', 6, 36.2, 'emerg'); LT('A_recep', 'emerg', 20, 23.2, 'emerg', 'slight'); LT('A_recep', 'red', 12, 36.4, 'emerg');

// Archive
for (let i = 0; i < 4; i++) { P('A_archive', 'shelf', 24.2, 25.0 + i * 3.6, 3, i === 2 ? { empty: true } : undefined); P('A_archive', 'shelf', 27.4, 25.0 + i * 3.6, 1); P('A_archive', 'shelf', 30.0, 25.0 + i * 3.6, 3); }
P('A_archive', 'filecab', 35.4, 24.6, 3); P('A_archive', 'filecab', 35.4, 26.0, 3); P('A_archive', 'table', 34.0, 33.6, 0); P('A_archive', 'chair', 34.0, 34.5, 2); P('A_archive', 'lamp', 33.6, 33.6, 0, undefined, 0.75); P('A_archive', 'crates', 33.5, 38.6, 0); P('A_archive', 'crates', 34.2, 38.6, 0);
P('A_archive', 'shelf', 32.3, 25.0, 1); props.pop();
W('A_archive', 'noticeboard', 'S', 28, 1.2); W('A_archive', 'extinguisher', 'N', 33, 1.0); W('A_archive', 'vent', 'E', 36.0, 2.0);
DC('A_archive', 'stain', 'floor', 30, 31, 3, 3); DC('A_archive', 'water', 'W', 36.0, 1.2, 3, 2); DC('A_archive', 'sign', 'N', 25.5, 2.4, 1.0, 0.35, 'АРХИВ');
I({ id: 'i_srv_pw', type: 'doc', room: 'A_archive', x: 34.0, y: 0.78, z: 33.6, doc: 'srv_credentials' });
I({ id: 'i_safe_a', type: 'doc', room: 'A_archive', x: 35.4, y: 1.31, z: 24.6, doc: 'safe_note_a' });
I({ id: 'i_archive_inc', type: 'doc', room: 'A_archive', x: 33.5, y: 0.52, z: 38.6, doc: 'archive_incident' });
I({ id: 'c_archive_cab', type: 'container', room: 'A_archive', x: 34.9, y: 0, z: 29.5, r: 3, visual: 'locker', contents: ['bat_archive'] });
I({ id: 'bat_archive', type: 'pickup', room: 'A_archive', x: 34.9, y: 1.0, z: 29.5, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('A_archive', 'fluo', 29, 26, 'main', 'none', { dead: true }); LT('A_archive', 'fluo', 29, 33, 'main', 'dying'); LT('A_archive', 'emerg', 33, 30, 'emerg'); LT('A_archive', 'lamp', 33.6, 33.6, 'main', 'none', { y: 1.15, dead: false });

// Server room
for (let i = 0; i < 5; i++) { P('A_server', 'rack', 38.0 + i * 0.9, 24.0, 2); P('A_server', 'rack', 38.0 + i * 0.9, 32.0, 0); }
P('A_server', 'console', 44.6, 27.0, 3, { screen: 'G' }); P('A_server', 'chair', 43.5, 27.0, 1); P('A_server', 'cart', 41.5, 28.0, 0); P('A_server', 'bin', 45.4, 23.0); P('A_server', 'pc', 45.5, 32.5, 0);
W('A_server', 'panel', 'W', 28.0, 1.1, { screen: 'B' }); W('A_server', 'cabletray', 'N', 41, 2.7, { len: 8 }); W('A_server', 'extinguisher', 'E', 31, 1.0); W('A_server', 'vent', 'W', 31.5, 2.0); W('A_server', 'cctv', 'W', 23.5, 2.6);
DC('A_server', 'sign', 'W', 25.0, 2.2, 1.2, 0.35, 'СЕРВЕРНАЯ\nОГРАНИЧЕННЫЙ ДОСТУП'); DC('A_server', 'warning', 'floor', 41.4, 28.0, 3.4, 0.5, 'НЕ ПРОЛИВАТЬ ЖИДКОСТИ');
I({ id: 't_server', type: 'terminal', room: 'A_server', x: 44.6, y: 1.0, z: 27.0, term: 't_server' });
LT('A_server', 'fluo', 41, 25.5, 'main', 'unstable'); LT('A_server', 'fluo', 41, 30.5, 'main', 'none', { dead: true }); LT('A_server', 'red', 45, 23.2, 'emerg'); LT('A_server', 'emerg', 38.5, 28, 'emerg', 'slight');

// Security post A
P('A_security', 'desk', 49.0, 24.0, 2); P('A_security', 'chair', 49.0, 23.2, 0, undefined, undefined, 0.3); P('A_security', 'console', 52.0, 24.0, 2, { screen: 'N' }); P('A_security', 'chair', 52.0, 23.1, 0);
P('A_security', 'lockerrow', 54.6, 32.6, 2); P('A_security', 'table', 48.2, 30.0, 0); P('A_security', 'chair', 48.2, 30.9, 2); P('A_security', 'bin', 55.4, 28.0); P('A_security', 'bench2', 51.0, 33.4, 2); P('A_security', 'body', 52.0, 28.5, 0, { suit: 'uniform' });
P('A_security', 'monitor', 49.3, 24.12, 2, { screen: 'N' }, 0.75);
W('A_security', 'wallscreen', 'E', 28, 1.4, { screen: 'N' }); W('A_security', 'noticeboard', 'W', 31.0, 1.1); W('A_security', 'extinguisher', 'W', 28.0, 1.0); W('A_security', 'clock', 'N', 48.0, 2.3);
DC('A_security', 'blood', 'floor', 52, 28.5, 2.4, 2.4); DC('A_security', 'sign', 'W', 28, 2.3, 1.2, 0.35, 'ОХРАНА'); DC('A_security', 'scorch', 'S', 51, 1.4, 2.8, 2.6);
I({ id: 't_security', type: 'terminal', room: 'A_security', x: 52.0, y: 1.0, z: 24.0, term: 't_security' });
I({ id: 'i_radio', type: 'pickup', room: 'A_security', x: 48.2, y: 0.78, z: 30.0, item: 'radio', visual: 'radio', label: 'Портативная рация' });
I({ id: 'i_sec_log', type: 'doc', room: 'A_security', x: 49.0, y: 0.78, z: 24.0, doc: 'security_log' });
I({ id: 'c_sec_locker', type: 'container', room: 'A_security', x: 54.7, y: 0, z: 25.5, r: 3, visual: 'locker', contents: ['bat_sec1', 'bat_sec2'] });
I({ id: 'bat_sec1', type: 'pickup', room: 'A_security', x: 54.7, y: 1.0, z: 25.4, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'bat_sec2', type: 'pickup', room: 'A_security', x: 54.7, y: 1.0, z: 25.6, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('A_security', 'fluo', 51, 28, 'main', 'none'); LT('A_security', 'emerg', 48, 32, 'emerg'); LT('A_security', 'lamp', 49.2, 23.8, 'main', 'slight', { y: 1.15 });

/* =============================== SERVICE =============================== */
P('AB_hall', 'crates', 60.5, 21.45); P('AB_hall', 'crate', 63.5, 21.3); P('AB_hall', 'barrel', 66.5, 21.4, 0, { color: 'redM' }); P('AB_hall', 'pipestack', 84.0, 21.5); P('AB_hall', 'cablereel', 82.0, 19.1, 0); P('AB_hall', 'generator', 90.0, 20.0, 0); props.pop();
P('AB_hall', 'crate', 69.0, 18.7); P('AB_hall', 'crates', 68.4, 18.55); props.pop(); props.pop();
P('AB_hall', 'barrel', 86.5, 18.55, 0, { color: 'rustM' }); P('AB_hall', 'crate', 91.5, 21.3); P('AB_hall', 'pallet', 79.5, 21.2, 0); props.pop(); P('AB_hall', 'body', 70.5, 20.2, 0, { suit: 'uniform' });
W('AB_hall', 'pipe', 'N', 62, 0.4, { len: 8 }); W('AB_hall', 'cabletray', 'S', 74, 2.5, { len: 12 }); W('AB_hall', 'fusebox', 'S', 85, 1.2); W('AB_hall', 'extinguisher', 'N', 66, 1.0); W('AB_hall', 'cctv', 'N', 94, 2.6); W('AB_hall', 'panel', 'S', 62.5, 1.2, { screen: 'A', off: true });
DC('AB_hall', 'sign', 'N', 60, 2.3, 1.2, 0.35, 'СЛУЖЕБНЫЙ КОРИДОР\nТОЛЬКО ДЛЯ ДОПУЩЕННЫХ'); DC('AB_hall', 'warning', 'floor', 94.6, 20, 0.5, 3.4, 'ЗАСЛОНКА'); DC('AB_hall', 'blood', 'floor', 70.5, 20.2, 2.4, 2.4); DC('AB_hall', 'scorch', 'S', 80, 1.4, 3, 2.6); DC('AB_hall', 'water', 'floor', 77, 20.5, 3, 2); DC('AB_hall', 'sign', 'S', 76.5, 2.3, 1.0, 0.35, 'ТЕХ. КОМНАТА ↑');
for (const [x, f, dead] of [[60, 'dying', false], [68, 'none', true], [76, 'unstable', false], [84, 'none', true], [92, 'none', true]] as const) LT('AB_hall', 'fluo', x, 20, 'main', f as Flicker, { dead });
for (const x of [58.2, 70, 82, 94]) LT('AB_hall', 'emerg', x, x === 58.2 ? 20 : 20.9, 'emerg', x === 82 ? 'unstable' : 'none'); LT('AB_hall', 'red', 95.4, 20, 'emerg');
I({ id: 'bat_hall', type: 'pickup', room: 'AB_hall', x: 91.5, y: 0.82, z: 21.3, item: 'battery', visual: 'battery', label: 'Батарея' });

P('AB_maint', 'toolbench', 74.0, 8.55, 0); P('AB_maint', 'toolbench', 78.0, 8.55, 0); P('AB_maint', 'shelf', 70.65, 12.0, 1); P('AB_maint', 'barrel', 79.4, 9.2, 0, { color: 'redM' }); P('AB_maint', 'crate', 79.3, 16.8); P('AB_maint', 'bin', 71.0, 17.2); P('AB_maint', 'cart', 76.0, 13.0, 0);
W('AB_maint', 'fusebox', 'E', 12.0, 1.0); W('AB_maint', 'panel', 'E', 14.5, 1.1, { screen: 'A' }); W('AB_maint', 'noticeboard', 'W', 14.5, 1.1); W('AB_maint', 'pipe', 'S', 72.3, 0.3, { len: 3 }); W('AB_maint', 'extinguisher', 'S', 77.5, 1.0);
DC('AB_maint', 'sign', 'W', 11.0, 2.1, 1.2, 0.35, 'ПАНЕЛЬ ПЕРЕКЛЮЧЕНИЯ J-7'); DC('AB_maint', 'stain', 'floor', 75, 12, 3, 3); DC('AB_maint', 'water', 'N', 72.0, 1.2, 2.5, 2.2);
I({ id: 'pz_junction', type: 'puzzle', room: 'AB_maint', x: 79.62, y: 1.4, z: 12.0, puzzle: 'junction', label: 'Панель переключения J-7', r: 3 });
I({ id: 'i_maint_sheet', type: 'doc', room: 'AB_maint', x: 74.0, y: 0.97, z: 8.8, doc: 'maint_sheet' });
I({ id: 'i_junction_note', type: 'doc', room: 'AB_maint', x: 79.6, y: 1.4, z: 14.5, doc: 'junction_note' });
I({ id: 'bat_maint', type: 'pickup', room: 'AB_maint', x: 70.7, y: 1.04, z: 12.0, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('AB_maint', 'fluo', 75, 13, 'main', 'unstable'); LT('AB_maint', 'emerg', 78.5, 16.5, 'emerg'); LT('AB_maint', 'lamp', 75.5, 9.0, 'main', 'none', { y: 1.2, dead: false });

P('AB_south', 'pipestack', 99.55, 24.0); P('AB_south', 'crates', 96.55, 30.0); P('AB_south', 'barrel', 99.5, 34.5, 0, { color: 'rustM' }); P('AB_south', 'barrier', 98.0, 38.0, 0); P('AB_south', 'body', 98.0, 41.3, 1, { suit: 'uniform' });
W('AB_south', 'cabletray', 'W', 28, 2.5, { len: 6 }); W('AB_south', 'pipe', 'E', 38, 0.5, { len: 6 }); W('AB_south', 'vent', 'W', 34.5, 2.0); W('AB_south', 'extinguisher', 'E', 29, 1.0);
DC('AB_south', 'warning', 'floor', 98, 27, 3.4, 0.5, 'НЕ ОСТАНАВЛИВАТЬСЯ'); DC('AB_south', 'bloodwall', 'W', 40.5, 1.0, 2, 2); DC('AB_south', 'sign', 'E', 21, 2.3, 1.2, 0.35, 'ШАХТА A →\nИССЛЕДОВАТЕЛЬСКИЙ СЕКТОР');
for (const [z, f, dead] of [[24, 'none', true], [30, 'dying', false], [36, 'none', true], [41.5, 'strobe', false]] as const) LT('AB_south', 'fluo', 98, z, 'main', f as Flicker, { dead });
LT('AB_south', 'emerg', 98, 21.4, 'emerg'); LT('AB_south', 'emerg', 98, 33, 'emerg', 'unstable'); LT('AB_south', 'red', 98, 43.2, 'emerg');

/* =============================== SECTOR B =============================== */
P('B_entry', 'bench2', 100.5, 50.2, 0); P('B_entry', 'bin', 95.0, 45.0); P('B_entry', 'cart', 95.0, 50.9, 0, undefined, undefined, 0.2); P('B_entry', 'body', 98.0, 47.5, 1, { suit: 'uniform' });
W('B_entry', 'sign', 'E', 48.0, 1.0); wallProps.pop(); W('B_entry', 'panel', 'W', 47.0, 1.1, { screen: 'B' }); W('B_entry', 'vent', 'E', 49.0, 2.2); W('B_entry', 'intercom', 'E', 46, 1.3); W('B_entry', 'extinguisher', 'W', 50.5, 1.0);
DC('B_entry', 'warning', 'floor', 98, 47.6, 3, 0.5, 'ДЕЗАКТИВАЦИЯ'); DC('B_entry', 'sign', 'W', 46, 2.3, 1.0, 0.35, 'ЦИКЛ ДЕЗАКТИВАЦИИ 6 СЕК.'); DC('B_entry', 'bloodwall', 'E', 47.5, 1.0, 2, 2);
LT('B_entry', 'fluo', 98, 48, 'main', 'slight', { intensity: 24 }); LT('B_entry', 'emerg', 95, 51, 'emerg');

P('B_hub', 'sofa', 80.8, 53.0, 0); P('B_hub', 'table', 83.3, 53.0, 0); P('B_hub', 'vending', 89.0, 53.0, 0); P('B_hub', 'cooler', 91.0, 53.0, 0); P('B_hub', 'pillar', 90.0, 56.0, 0, { h: 4.0 }); P('B_hub', 'pillar', 110.0, 56.0, 0, { h: 4.0 });
P('B_hub', 'gurney', 105.0, 56.0, 0, undefined, undefined, 0.2); props[props.length - 1].r = 1; P('B_hub', 'cart', 116.0, 53.0, 0); P('B_hub', 'body', 100.5, 56.5, 1, { suit: 'uniform' }); P('B_hub', 'bench2', 118.0, 59.0, 2); P('B_hub', 'debris', 119.5, 54.5, 0);
W('B_hub', 'mapboard', 'S', 96, 1.3, {}); W('B_hub', 'wallscreen', 'S', 112, 1.6, { screen: 'B' }); W('B_hub', 'extinguisher', 'S', 120.5, 1.0); W('B_hub', 'clock', 'N', 108, 2.6); W('B_hub', 'cctv', 'S', 80.5, 3.2); W('B_hub', 'cctv', 'N', 120, 3.2);
DC('B_hub', 'sign', 'N', 98, 3.2, 3.0, 0.9, 'ИССЛЕДОВАТЕЛЬСКИЙ СЕКТОР B'); DC('B_hub', 'blood', 'floor', 100.5, 56.5, 3, 3); DC('B_hub', 'crack', 'floor', 90, 56, 3, 3); DC('B_hub', 'warning', 'floor', 95, 56, 2, 0.5, 'НЕ ЗАГРОМОЖДАТЬ'); DC('B_hub', 'scorch', 'S', 88, 1.8, 3, 3); DC('B_hub', 'water', 'floor', 112, 56, 3, 3);
for (const [x, f, dead] of [[84, 'none', true], [94, 'unstable', false], [104, 'none', true], [114, 'dying', false]] as const) LT('B_hub', 'fluo', x, 56, 'main', f as Flicker, { dead, intensity: 30, range: 13 });
for (const x of [80, 100, 120]) LT('B_hub', 'emerg', x, 59.0, 'emerg'); LT('B_hub', 'red', 100, 53.2, 'emerg', 'none', { y: 3.5 });
I({ id: 'i_hub_note', type: 'doc', room: 'B_hub', x: 83.3, y: 0.78, z: 53.0, doc: 'staff_email' });

P('B_store', 'shelf', 80.0, 45.0, 0); P('B_store', 'shelf', 82.0, 45.0, 0, { empty: true }); P('B_store', 'shelf', 84.0, 45.0, 0); P('B_store', 'shelf', 86.0, 45.0, 0);
P('B_store', 'crate', 80.5, 49.5); P('B_store', 'crate', 81.5, 49.6); P('B_store', 'pallet', 90.0, 47.5, 0); P('B_store', 'barrel', 92.8, 45.4, 0, { color: 'blueM' }); P('B_store', 'barrel', 92.8, 46.6, 0, { color: 'blueM' }); P('B_store', 'tank', 92.6, 50.8);
W('B_store', 'extinguisher', 'W', 47.0, 1.0); W('B_store', 'noticeboard', 'S', 83.0, 1.2);
DC('B_store', 'sign', 'S', 89.5, 2.3, 1.2, 0.35, 'СКЛАД ОБОРУДОВАНИЯ'); DC('B_store', 'water', 'floor', 86, 48, 3, 3);
I({ id: 'fuse_a', type: 'pickup', room: 'B_store', x: 84.0, y: 1.04, z: 45.0, item: 'fuse', visual: 'fuse', label: 'Силовой предохранитель' });
I({ id: 'bat_store', type: 'pickup', room: 'B_store', x: 80.5, y: 0.82, z: 49.5, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'i_store_inv', type: 'doc', room: 'B_store', x: 90.0, y: 1.2, z: 47.5, doc: 'store_inventory' });
LT('B_store', 'fluo', 84, 47, 'main', 'none', { dead: true }); LT('B_store', 'emerg', 90, 48, 'emerg', 'unstable');

for (const x of [105, 108]) P('B_staff', 'bunk', x, 45.2, 0); P('B_staff', 'bunk', 111.0, 45.2, 0); P('B_staff', 'lockerrow', 116.0, 44.75 + 0.0, 0); P('B_staff', 'sofa', 118.0, 50.8, 2); P('B_staff', 'table', 114.0, 49.8, 0); P('B_staff', 'chair', 114.0, 50.7, 2); P('B_staff', 'fridge', 121.4, 49.0, 3); P('B_staff', 'bin', 103.0, 51.2);
W('B_staff', 'noticeboard', 'S', 106.0, 1.2); W('B_staff', 'clock', 'E', 47.0, 2.3);
DC('B_staff', 'stain', 'floor', 108, 49, 3, 3); DC('B_staff', 'sign', 'S', 110, 2.3, 1.0, 0.35, 'ЖИЛЫЕ ПОМЕЩЕНИЯ');
I({ id: 'c_staff_locker', type: 'container', room: 'B_staff', x: 121.5, y: 0, z: 46.5, r: 3, visual: 'locker', contents: ['i_staff_diary'] });
I({ id: 'i_staff_diary', type: 'doc', room: 'B_staff', x: 121.5, y: 1.0, z: 46.5, doc: 'staff_diary' });
I({ id: 'bat_staff', type: 'pickup', room: 'B_staff', x: 114.0, y: 0.78, z: 49.8, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('B_staff', 'lamp', 114, 49.8, 'main', 'none', { y: 1.4 }); LT('B_staff', 'emerg', 108, 50.8, 'emerg');

P('B_lab1', 'bench', 83.0, 62.0, 0); P('B_lab1', 'bench', 83.0, 66.0, 0, { clean: true }); P('B_lab1', 'hood', 90.9, 63.0, 3); P('B_lab1', 'console', 79.0, 64.4, 1, { screen: 'B' }); P('B_lab1', 'chair', 80.0, 64.4, 3); P('B_lab1', 'cart', 90.5, 67.5, 0); P('B_lab1', 'body', 87.2, 68.6, 0, { suit: 'uniform' }); P('B_lab1', 'bin', 79.0, 68.0);
P('B_lab1', 'microscope', 83.4, 66.0, 0, undefined, 0.94); P('B_lab1', 'beaker', 82.0, 62.0, 0, undefined, 0.94);
W('B_lab1', 'whiteboard', 'N', 88.0, 1.0); W('B_lab1', 'extinguisher', 'N', 79.5, 1.0); W('B_lab1', 'cabletray', 'N', 90, 2.6, { len: 3 });
DC('B_lab1', 'blood', 'floor', 87.2, 68.6, 2.4, 2.4); DC('B_lab1', 'sign', 'W', 69.0, 2.4, 1.0, 0.35, 'ЛАБОРАТОРИЯ 1'); DC('B_lab1', 'scorch', 'N', 80, 1.8, 2, 2);
I({ id: 't_lab', type: 'terminal', room: 'B_lab1', x: 79.0, y: 1.0, z: 64.4, term: 't_lab' });
I({ id: 'i_lab_board', type: 'doc', room: 'B_lab1', x: 88.0, y: 1.6, z: 60.5, doc: 'lab_board' });
I({ id: 'bat_lab1', type: 'pickup', room: 'B_lab1', x: 90.5, y: 0.92, z: 67.5, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('B_lab1', 'fluo', 85, 64, 'main', 'unstable', { intensity: 24 }); LT('B_lab1', 'fluo', 85, 68, 'main', 'none', { dead: true }); LT('B_lab1', 'emerg', 80, 61, 'emerg');

P('B_labobs', 'rack', 78.9, 72.0, 1); P('B_labobs', 'rack', 78.9, 73.2, 1); P('B_labobs', 'shelf', 91.0, 73.0, 3); P('B_labobs', 'crate', 85, 74.6); P('B_labobs', 'cart', 89.3, 74.9, 0); P('B_labobs', 'barrel', 80.0, 75.0, 0, { color: 'redM' });
W('B_labobs', 'panel', 'S', 87.0, 1.2, { screen: 'A', off: true }); W('B_labobs', 'cctv', 'S', 79.5, 2.5);
DC('B_labobs', 'sign', 'S', 84, 2.5, 1.2, 0.35, 'ХРАНИЛИЩЕ ОБРАЗЦОВ'); DC('B_labobs', 'warning', 'floor', 85, 73.0, 3, 0.5, 'БИООПАСНОСТЬ');
LT('B_labobs', 'red', 85, 73, 'emerg', 'none', { y: 3.0 }); LT('B_labobs', 'emerg', 90.5, 75.2, 'emerg', 'slight');

P('B_lab2', 'machine', 98.2, 66.6, 0); P('B_lab2', 'bench', 94.0, 69.5, 1); P('B_lab2', 'console', 104.6, 63.0, 3, { screen: 'A' }); P('B_lab2', 'chair', 103.5, 63.0, 1); P('B_lab2', 'hood', 104.9, 69.5, 3); P('B_lab2', 'tank', 94.0, 61.5); P('B_lab2', 'crates', 104.8, 74.3); P('B_lab2', 'debris', 99.0, 73.4, 0, undefined, undefined, 0.3);
P('B_lab2', 'bin', 93.0, 74.8);
W('B_lab2', 'extinguisher', 'N', 96.0, 1.0); W('B_lab2', 'panel', 'N', 100.5, 1.2, { screen: 'B' }); W('B_lab2', 'cabletray', 'S', 99, 2.9, { len: 8 }); W('B_lab2', 'cctv', 'N', 105, 2.9);
DC('B_lab2', 'warning', 'floor', 98.2, 66.6, 5.2, 4.0, 'ИСПЫТАТЕЛЬНАЯ ЗОНА'); DC('B_lab2', 'scorch', 'S', 100, 1.6, 3, 3); DC('B_lab2', 'crack', 'floor', 99, 73.4, 3, 3);
I({ id: 'c_lab_locker', type: 'container', room: 'B_lab2', x: 93.7, y: 0, z: 74.0, r: 0, visual: 'locker', code: '2604', hint: 'ШКАФЧИК L-04 — КОМБИНАЦИЯ', contents: ['i_card3'] });
I({ id: 'i_card3', type: 'pickup', room: 'B_lab2', x: 93.7, y: 1.0, z: 74.0, item: 'card3', visual: 'card3', label: 'Карта доступа 3-го уровня' });
I({ id: 'i_lab2_notes', type: 'doc', room: 'B_lab2', x: 94.0, y: 0.94, z: 69.5, doc: 'lab_notes' });
LT('B_lab2', 'fluo', 99, 63, 'main', 'none', { dead: true }); LT('B_lab2', 'fluo', 99, 71, 'main', 'dying', { intensity: 26 }); LT('B_lab2', 'emerg', 99, 60.9, 'emerg'); LT('B_lab2', 'emerg', 99, 75.1, 'emerg', 'unstable');

for (const z of [62.5, 65.5, 68.5]) { P('B_med', 'bed', 109.0, z, 1); } props.splice(props.length - 3, 3);
P('B_med', 'bed', 108.5, 62.4, 0); P('B_med', 'bed', 110.5, 62.4, 0); P('B_med', 'bed', 112.5, 62.4, 0); P('B_med', 'cart', 120.6, 62.2, 0); P('B_med', 'gurney', 117.0, 66.5, 0); P('B_med', 'desk', 119.5, 70.9, 2, undefined, undefined); props.pop();
P('B_med', 'desk', 120.0, 70.6, 2); P('B_med', 'chair', 120.0, 69.8, 0); P('B_med', 'monitor', 120.3, 70.7, 2, { screen: 'G' }, 0.75); P('B_med', 'body', 109.0, 69.0, 0, { suit: 'uniform' }); P('B_med', 'fridge', 107.0, 71.0, 1); props[props.length - 1].x = 106.55;
W('B_med', 'extinguisher', 'N', 119.0, 1.0); W('B_med', 'noticeboard', 'W', 66.5, 1.2); W('B_med', 'vent', 'E', 66.0, 2.1);
DC('B_med', 'blood', 'floor', 109.0, 69.0, 2.6, 2.6); DC('B_med', 'sign', 'N', 116, 2.4, 1.0, 0.35, 'МЕДБЛОК'); DC('B_med', 'handprint', 'S', 112, 1.0, 0.5, 0.5); DC('B_med', 'stain', 'floor', 115, 65, 2.5, 2.5);
I({ id: 'c_med_cab', type: 'container', room: 'B_med', x: 121.5, y: 0, z: 67.0, r: 3, visual: 'medcab', contents: ['bat_med'] });
I({ id: 'bat_med', type: 'pickup', room: 'B_med', x: 121.5, y: 1.0, z: 67.0, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'i_med_report', type: 'doc', room: 'B_med', x: 120.0, y: 0.78, z: 70.6, doc: 'med_report' });
LT('B_med', 'fluo', 114, 66, 'main', 'unstable'); LT('B_med', 'emerg', 119, 62, 'emerg'); LT('B_med', 'red', 108, 70, 'emerg');

P('B_proc', 'conveyor', 86.0, 80.0, 0); P('B_proc', 'conveyor', 94.0, 80.0, 0); P('B_proc', 'machine', 100.0, 86.5, 0); P('B_proc', 'tank', 80.0, 90.5); P('B_proc', 'tank', 82.0, 90.5); P('B_proc', 'pallet', 90.0, 89.5, 0); P('B_proc', 'pillar', 90.0, 84.0, 0, { h: 5 }); P('B_proc', 'pillar', 98.0, 84.0, 0, { h: 5 }); P('B_proc', 'barrel', 104.8, 78.5, 0, { color: 'redM' }); P('B_proc', 'crates', 79.2, 77.5); P('B_proc', 'debris', 94.5, 87.5, 0);
W('B_proc', 'panel', 'E', 83.0, 1.2, { screen: 'A' }); W('B_proc', 'pipe', 'S', 90, 3.6, { len: 10 }); W('B_proc', 'fusebox', 'W', 88.0, 1.2); W('B_proc', 'extinguisher', 'W', 82.0, 1.0);
DC('B_proc', 'warning', 'floor', 90, 82.4, 14, 0.6, 'ТЯЖЁЛОЕ ОБОРУДОВАНИЕ'); DC('B_proc', 'scorch', 'N', 102, 1.8, 3, 3); DC('B_proc', 'water', 'floor', 84, 86, 4, 4); DC('B_proc', 'sign', 'E', 90, 2.8, 1.6, 0.4, 'ЦЕХ ПЕРЕРАБОТКИ');
I({ id: 'i_proc_log', type: 'doc', room: 'B_proc', x: 90.0, y: 1.22, z: 89.5, doc: 'proc_log' });
I({ id: 'bat_proc', type: 'pickup', room: 'B_proc', x: 79.2, y: 0.52, z: 77.5, item: 'battery', visual: 'battery', label: 'Батарея' });
for (const [x, z, f, dead] of [[84, 82, 'none', true], [92, 86, 'unstable', false], [100, 80, 'none', true], [88, 78, 'dying', false]] as const) LT('B_proc', 'fluo', x, z, 'main', f as Flicker, { dead, intensity: 36, range: 14 });
LT('B_proc', 'emerg', 80, 86, 'emerg'); LT('B_proc', 'emerg', 104, 90, 'emerg'); LT('B_proc', 'red', 91, 77.5, 'emerg', 'none', { y: 4.4 });

P('B_elev', 'bench2', 110.0, 83.6, 2, undefined); props.pop(); P('B_elev', 'barrier', 112.0, 75.2, 0); P('B_elev', 'crate', 107.0, 74.5); P('B_elev', 'crates', 108.0, 74.6); P('B_elev', 'bin', 107.0, 83.0); P('B_elev', 'cart', 118.0, 82.6, 0); P('B_elev', 'body', 114.5, 80.0, 1, { suit: 'uniform' });
W('B_elev', 'panel', 'E', 74.0, 1.2, { screen: 'B' }); W('B_elev', 'intercom', 'E', 82, 1.3); W('B_elev', 'extinguisher', 'S', 108, 1.0); W('B_elev', 'cctv', 'W', 76.5, 2.8);
DC('B_elev', 'warning', 'floor', 118.4, 78, 3.0, 3.4, 'ЛИФТ'); DC('B_elev', 'sign', 'E', 78, 2.5, 2, 0.5, 'ГРУЗОВОЙ ЛИФТ\nВ СЕКТОР C'); DC('B_elev', 'blood', 'floor', 114.5, 80, 2.4, 2.4);
I({ id: 'i_elev_notice', type: 'doc', room: 'B_elev', x: 107.0, y: 0.82, z: 74.5, doc: 'elevator_notice' });
LT('B_elev', 'fluo', 112, 78, 'main', 'none', { dead: true }); LT('B_elev', 'emerg', 116, 74.4, 'emerg'); LT('B_elev', 'emerg', 109, 83.2, 'emerg', 'slight'); LT('B_elev', 'red', 120.8, 78, 'emerg');
LT('B_lift', 'emerg', 124, 78, 'emerg'); P('B_lift', 'barrier', 124.9, 78, 1); props.pop(); W('B_lift', 'panel', 'N', 124, 1.0, { screen: 'G' }); W('B_lift', 'intercom', 'S', 124, 1.4);
I({ id: 'b_lift_B', type: 'button', room: 'B_lift', x: 124, y: 1.35, z: 76.3, action: 'lift_down', label: 'Управление лифтом — ВНИЗ, в СЕКТОР C', msg: 'liftB' });

/* =============================== СЕКТОР C =============================== */
LT('C_lift', 'emerg', 132, 78, 'emerg'); W('C_lift', 'panel', 'N', 132, 1.0, { screen: 'G' }); DC('C_lift', 'sign', 'S', 132, 1.7, 0.8, 0.3, 'СЕКТОР C');
I({ id: 'b_lift_C', type: 'button', room: 'C_lift', x: 132, y: 1.35, z: 76.3, action: 'lift_up', label: 'Управление лифтом — ВВЕРХ, в СЕКТОР B', msg: 'liftC' });

P('C_gate', 'barrier', 137.0, 75.0, 1); P('C_gate', 'bin', 135.0, 73.0); P('C_gate', 'body', 139.0, 81.5, 0, { suit: 'uniform' }); P('C_gate', 'crates', 140.9, 73.3); props[props.length - 1].x = 141.55; props[props.length - 1].z = 73.1;
W('C_gate', 'panel', 'N', 138.0, 1.1, { screen: 'A' }); W('C_gate', 'intercom', 'S', 137, 1.3); W('C_gate', 'cctv', 'N', 135.5, 2.7); W('C_gate', 'vent', 'S', 140.0, 2.1);
DC('C_gate', 'warning', 'floor', 138, 78, 6, 0.6, 'ВОРОТА СЕКТОРА СОДЕРЖАНИЯ'); DC('C_gate', 'bloodwall', 'S', 139.5, 1.0, 2, 2); DC('C_gate', 'blood', 'floor', 139, 81.5, 2.4, 2.4); DC('C_gate', 'sign', 'N', 140.5, 2.4, 1.2, 0.35, 'СЕКТОР C');
I({ id: 'i_gate_log', type: 'doc', room: 'C_gate', x: 135.0, y: 0.52, z: 73.0, doc: 'gate_log' }); interacts.pop();
LT('C_gate', 'red', 138, 78, 'emerg', 'none', { intensity: 7 }); LT('C_gate', 'emerg', 136, 73.6, 'emerg'); LT('C_gate', 'fluo', 138, 80.5, 'main', 'none', { dead: true });

for (let i = 0; i < 6; i++) P('C_main', 'pillar', 144.4 + 0 * i, 56 + i * 11, 0, { h: 5.5 }); props.splice(props.length - 6, 6);
P('C_main', 'barrier', 145.0, 58.0, 0); P('C_main', 'sandbags', 145.0, 64.5, 0); P('C_main', 'debris', 143.6, 74.0, 0); P('C_main', 'body', 146.2, 90.0, 0, { suit: 'uniform' }); P('C_main', 'body', 144.0, 106.0, 1, { suit: 'uniform' }); P('C_main', 'barrier', 145.0, 103.0, 0); P('C_main', 'cart', 146.9, 85.0, 0); P('C_main', 'crates', 143.0, 114.8); P('C_main', 'barrel', 146.9, 66.5, 0, { color: 'rustM' });
W('C_main', 'cctv', 'E', 60, 4.2); W('C_main', 'cctv', 'W', 100, 4.2); W('C_main', 'panel', 'W', 66.0, 1.2, { screen: 'A', off: true }); W('C_main', 'pipe', 'W', 55, 3.8, { len: 3 }); W('C_main', 'pipe', 'W', 62, 3.8, { len: 6 }); W('C_main', 'extinguisher', 'W', 88.0, 1.0); W('C_main', 'extinguisher', 'W', 115, 1.0); W('C_main', 'cabletray', 'W', 80, 4.4, { len: 8 });
DC('C_main', 'sign', 'W', 54, 3.4, 1.6, 0.5, 'ГЛАВНЫЙ КОРИДОР СЕКТОРА СОДЕРЖАНИЯ'); DC('C_main', 'warning', 'floor', 145, 60, 5.2, 0.7, 'ОПАСНО'); DC('C_main', 'warning', 'floor', 145, 100, 5.2, 0.7, 'ОПАСНО'); DC('C_main', 'blood', 'floor', 146.2, 90, 3, 3); DC('C_main', 'blood', 'floor', 144, 106, 3, 3); DC('C_main', 'scorch', 'W', 94, 2.0, 3, 3); DC('C_main', 'crack', 'floor', 144.5, 80, 3.5, 3.5); DC('C_main', 'bloodwall', 'E', 96, 1.2, 2.5, 2.5); DC('C_main', 'sign', 'W', 112, 2.2, 1.2, 0.4, 'КОМНАТА ОХРАНЫ');
for (const [z, f, dead] of [[58, 'none', true], [68, 'unstable', false], [78, 'none', true], [88, 'none', true], [98, 'dying', false], [108, 'none', true]] as const) LT('C_main', 'fluo', 145, z, 'main', f as Flicker, { dead, intensity: 30, range: 12 });
for (const z of [54, 70, 86, 102, 116]) LT('C_main', 'red', 145, z, 'emerg', z === 86 ? 'unstable' : 'none', { y: 4.8 }); LT('C_main', 'emerg', 145, 76, 'emerg'); LT('C_main', 'emerg', 145, 96, 'emerg', 'slight'); LT('C_main', 'emerg', 145, 110, 'emerg');
I({ id: 'bat_spine', type: 'pickup', room: 'C_main', x: 146.9, y: 0.92, z: 85.0, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'i_spine_body', type: 'doc', room: 'C_main', x: 146.2, y: 0.3, z: 90.2, doc: 'guard_last' });

P('C_tech', 'switchgear', 131.0, 56.0, 1); P('C_tech', 'switchgear', 131.0, 58.5, 1, { fault: true }); P('C_tech', 'transformer', 136.0, 62.4, 0); P('C_tech', 'rack', 140.5, 53.0, 0); P('C_tech', 'cablereel', 134.0, 54.0, 0); P('C_tech', 'barrel', 141.2, 60.5, 0, { color: 'blueM' }); P('C_tech', 'body', 136.2, 58.0, 1, { suit: 'uniform' });
W('C_tech', 'fusebox', 'N', 138, 1.1); W('C_tech', 'panel', 'W', 60.5, 1.1, { screen: 'A' }); W('C_tech', 'cabletray', 'N', 133, 2.7, { len: 4 });
DC('C_tech', 'warning', 'floor', 136, 56.5, 4.8, 0.5, 'ВЫСОКОЕ НАПРЯЖЕНИЕ'); DC('C_tech', 'scorch', 'N', 134, 1.6, 2.6, 2.6); DC('C_tech', 'blood', 'floor', 136.2, 58, 2.4, 2.4);
I({ id: 'bat_tech', type: 'pickup', room: 'C_tech', x: 134.0, y: 0.62, z: 54.0, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'i_tech_note', type: 'doc', room: 'C_tech', x: 131.5, y: 2.0, z: 54.0, doc: 'tech_note' }); interacts.pop();
LT('C_tech', 'emerg', 136, 57, 'emerg', 'unstable'); LT('C_tech', 'red', 131, 63, 'emerg'); LT('C_tech', 'fluo', 136, 54, 'main', 'none', { dead: true });

P('C_control', 'console', 137.0, 88.0, 2, { screen: 'G' }); P('C_control', 'console', 133.0, 88.0, 2, { screen: 'N' }); P('C_control', 'chair', 137.0, 89.2, 0); P('C_control', 'chair', 133.0, 89.2, 0, undefined, undefined, 1.0); P('C_control', 'desk', 139.5, 100.5, 3); P('C_control', 'chair', 138.2, 100.5, 1); P('C_control', 'monitor', 139.8, 100.2, 3, { screen: 'B' }, 0.75); P('C_control', 'filecab', 130.5, 101.5, 1); P('C_control', 'rack', 130.55, 97.5, 1); P('C_control', 'cart', 131.0, 92.5, 1); P('C_control', 'body', 134.0, 96.0, 0, { suit: 'uniform' });
W('C_control', 'wallscreen', 'S', 133.0, 1.5, { screen: 'N' }); W('C_control', 'wallscreen', 'S', 137.0, 1.5, { screen: 'B' }); W('C_control', 'mapboard', 'W', 94.0, 1.0); W('C_control', 'extinguisher', 'E', 99.0, 1.0); W('C_control', 'clock', 'W', 102, 2.3);
DC('C_control', 'blood', 'floor', 134, 96, 3, 3); DC('C_control', 'sign', 'W', 88.2, 2.3, 1.4, 0.4, 'ЦЕНТРАЛЬНЫЙ ПОСТ НАБЛЮДЕНИЯ'); DC('C_control', 'scorch', 'N', 134, 1.6, 2.6, 2.6);
I({ id: 't_control', type: 'terminal', room: 'C_control', x: 137.0, y: 1.0, z: 88.0, term: 't_control' });
I({ id: 'i_card4', type: 'pickup', room: 'C_control', x: 139.5, y: 0.78, z: 100.8, item: 'card4', visual: 'card4', label: 'Карта доступа 4-го уровня' });
I({ id: 'i_breach_order', type: 'doc', room: 'C_control', x: 139.9, y: 0.78, z: 100.0, doc: 'breach_order' });
I({ id: 'i_map', type: 'pickup', room: 'C_control', x: 131.0, y: 0.92, z: 92.5, item: 'map', visual: 'map', label: 'Карта комплекса' });
LT('C_control', 'fluo', 135, 94, 'main', 'none', { dead: true }); LT('C_control', 'lamp', 139.5, 100.5, 'main', 'slight', { y: 1.2 }); LT('C_control', 'emerg', 135, 91, 'emerg');

P('C_guard', 'lockerrow', 131.0, 108.4, 1); props[props.length - 1].x = 130.6; props[props.length - 1].z = 107.5; P('C_guard', 'bunk', 138.0, 108.0, 0); P('C_guard', 'bunk', 140.0, 108.0, 0); P('C_guard', 'table', 135.0, 112.0, 0); P('C_guard', 'chair', 135.0, 112.9, 2); P('C_guard', 'chair', 135.0, 111.1, 0); P('C_guard', 'fridge', 130.6, 116.9, 1); P('C_guard', 'bin', 141.4, 116.8);
W('C_guard', 'noticeboard', 'S', 136, 1.2); W('C_guard', 'clock', 'E', 111.0, 2.2); W('C_guard', 'extinguisher', 'E', 116.5, 1.0);
DC('C_guard', 'stain', 'floor', 135, 114, 3, 3); DC('C_guard', 'handprint', 'E', 117.0, 1.0, 0.5, 0.5);
I({ id: 'c_guard_locker', type: 'container', room: 'C_guard', x: 130.6, y: 0, z: 111.0, r: 1, visual: 'locker', contents: ['fuse_b', 'bat_guard'] });
I({ id: 'fuse_b', type: 'pickup', room: 'C_guard', x: 130.6, y: 1.0, z: 111.0, item: 'fuse', visual: 'fuse', label: 'Силовой предохранитель' });
I({ id: 'bat_guard', type: 'pickup', room: 'C_guard', x: 130.6, y: 1.0, z: 111.1, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'i_guard_note', type: 'doc', room: 'C_guard', x: 135.0, y: 0.78, z: 112.0, doc: 'guard_note' });
LT('C_guard', 'lamp', 135, 112, 'main', 'slight', { y: 1.5 }); LT('C_guard', 'emerg', 139, 116, 'emerg');

// cells
P('C_cell1', 'cellbed', 151.5, 53.2, 0); P('C_cell1', 'toilet', 159.5, 53.3, 0); P('C_cell1', 'debris', 154.0, 58.5, 0, undefined, undefined, 0.5);
DC('C_cell1', 'scorch', 'S', 154, 1.5, 3, 2.6); DC('C_cell1', 'sign', 'N', 154, 2.6, 1.0, 0.35, 'КАМЕРА 1'); DC('C_cell1', 'crack', 'floor', 154, 58.5, 3, 3);
LT('C_cell1', 'emerg', 154, 58, 'emerg', 'unstable'); LT('C_cell1', 'red', 150, 53, 'emerg');
P('C_cell2', 'cellbed', 151.5, 65.3, 0); P('C_cell2', 'toilet', 159.5, 65.3, 0); P('C_cell2', 'body', 154.6, 70.5, 0, { suit: 'uniform' });
DC('C_cell2', 'blood', 'floor', 154.6, 70.5, 2.4, 2.4); DC('C_cell2', 'sign', 'N', 154, 2.6, 1.0, 0.35, 'КАМЕРА 2'); DC('C_cell2', 'bloodwall', 'S', 153, 1.0, 2.2, 2.2);
LT('C_cell2', 'emerg', 154, 70, 'emerg'); LT('C_cell2', 'red', 159, 75, 'emerg', 'none', { y: 3.2 });
I({ id: 'i_cell2_scrawl', type: 'doc', room: 'C_cell2', x: 148.45, y: 1.3, z: 70.0, doc: 'cell_scrawl' });
P('C_cell3', 'cellbed', 151.5, 77.3, 0); P('C_cell3', 'toilet', 159.5, 77.3, 0); P('C_cell3', 'debris', 156.5, 84.5, 0); P('C_cell3', 'barrier', 151.5, 86.5, 0);
DC('C_cell3', 'crack', 'W', 82, 1.4, 2.8, 2.8); DC('C_cell3', 'sign', 'N', 154, 2.6, 1.0, 0.35, 'КАМЕРА 3'); DC('C_cell3', 'blood', 'floor', 153, 82, 3, 3);
LT('C_cell3', 'emerg', 154, 82, 'emerg', 'slight'); I({ id: 'bat_cell3', type: 'pickup', room: 'C_cell3', x: 151.5, y: 0.52, z: 77.3, item: 'battery', visual: 'battery', label: 'Батарея' });

// SCP-173 chamber
P('C_173', 'debris', 156.0, 93.0, 0); P('C_173', 'debris', 166.0, 106.0, 0, undefined, undefined, 1.2); P('C_173', 'body', 160.0, 100.0, 0, { suit: 'uniform' }); P('C_173', 'pillar', 154.0, 100.0, 0, { h: 6 }); P('C_173', 'pillar', 166.0, 100.0, 0, { h: 6 }); P('C_173', 'barrel', 170.8, 90.5, 0, { color: 'redM' });
W('C_173', 'cctv', 'N', 168, 5.0); W('C_173', 'cctv', 'E', 94, 5.0); W('C_173', 'pipe', 'E', 100, 5.2, { len: 6 });
DC('C_173', 'blood', 'floor', 160, 100, 4, 4); DC('C_173', 'blood', 'floor', 163, 104, 3, 3); DC('C_173', 'crack', 'floor', 160, 98, 5, 5); DC('C_173', 'scorch', 'S', 158, 2.4, 3, 3); DC('C_173', 'warning', 'floor', 160, 99, 7, 0.7, 'SCP-173'); DC('C_173', 'bloodwall', 'S', 166, 1.5, 3, 3); DC('C_173', 'sign', 'N', 160, 5.2, 3.2, 0.8, 'SCP-173\nКЕТЕР');
for (const [x, z, f, dead] of [[156, 96, 'none', true], [165, 96, 'unstable', false], [156, 105, 'none', true], [165, 105, 'dying', false]] as const) LT('C_173', 'fluo', x, z, 'main', f as Flicker, { dead, intensity: 40, range: 15 });
LT('C_173', 'red', 152, 90, 'emerg'); LT('C_173', 'red', 168, 90, 'emerg', 'strobe'); LT('C_173', 'emerg', 160, 108.8, 'emerg');
I({ id: 'i_173_report', type: 'doc', room: 'C_173', x: 160.0, y: 0.3, z: 100.2, doc: 'chamber_log' });

P('C_obs', 'console', 152.0, 111.0, 2, { screen: 'G' }); P('C_obs', 'console', 156.0, 111.0, 2, { screen: 'N' }); P('C_obs', 'chair', 152.0, 112.2, 0, undefined, undefined, 0.5); P('C_obs', 'bench2', 166.0, 116.6, 2); P('C_obs', 'cart', 169.5, 115.0, 0); P('C_obs', 'bin', 150.6, 116.8);
W('C_obs', 'extinguisher', 'S', 160.0, 1.0); W('C_obs', 'cabletray', 'S', 165, 2.6, { len: 5 }); W('C_obs', 'clock', 'S', 170, 2.4);
DC('C_obs', 'sign', 'S', 154, 2.3, 1.4, 0.4, 'НАБЛЮДЕНИЕ'); DC('C_obs', 'stain', 'floor', 162, 114, 3, 3);
I({ id: 'i_obs_note', type: 'doc', room: 'C_obs', x: 152.4, y: 1.04, z: 111.0, doc: 'obs_note' });
I({ id: 'bat_obs', type: 'pickup', room: 'C_obs', x: 169.5, y: 0.92, z: 115.0, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('C_obs', 'fluo', 160, 114, 'main', 'unstable'); LT('C_obs', 'emerg', 168, 116.5, 'emerg');

P('C_emg', 'barrel', 163.4, 55.0, 0, { color: 'rustM' }); P('C_emg', 'crates', 160.6, 60.0); P('C_emg', 'body', 162.0, 53.6, 1, { suit: 'uniform' }); P('C_emg', 'debris', 162.0, 76.0, 0); P('C_emg', 'barrier', 162.0, 85.0, 0);
W('C_emg', 'extinguisher', 'E', 62.5, 1.0); W('C_emg', 'cabletray', 'W', 72, 2.5, { len: 6 }); W('C_emg', 'vent', 'E', 79, 2.0); W('C_emg', 'cctv', 'W', 85, 2.6);
DC('C_emg', 'sign', 'E', 54, 2.2, 1.0, 0.35, 'АВАРИЙНЫЙ\nВЫХОД → D'); DC('C_emg', 'blood', 'floor', 162, 53.6, 2.4, 2.4); DC('C_emg', 'scorch', 'E', 66, 1.4, 2.0, 2.0);
for (const [z, f, dead] of [[58, 'none', true], [70, 'dying', false], [82, 'none', true]] as const) LT('C_emg', 'fluo', 162, z, 'main', f as Flicker, { dead });
for (const z of [54, 64, 76, 86]) LT('C_emg', 'red', 162, z, 'emerg', z === 76 ? 'strobe' : 'none');
I({ id: 'i_emg_log', type: 'doc', room: 'C_emg', x: 162.0, y: 0.3, z: 53.4, doc: 'emg_log' });

/* =============================== SECTOR D =============================== */
P('D_tun', 'pipestack', 166.5, 69.3); P('D_tun', 'crates', 178.6, 66.8); P('D_tun', 'barrel', 168.4, 69.4, 0, { color: 'rustM' });
W('D_tun', 'cabletray', 'N', 172, 2.6, { len: 6 }); W('D_tun', 'pipe', 'S', 175, 0.5, { len: 6 }); W('D_tun', 'extinguisher', 'N', 168, 1.0); W('D_tun', 'fusebox', 'S', 168, 1.2);
DC('D_tun', 'warning', 'floor', 172, 68, 0.5, 3.4, 'НЕ ЗАГРОМОЖДАТЬ'); DC('D_tun', 'sign', 'N', 176, 2.2, 1.0, 0.35, 'МАШИННЫЙ ЗАЛ →'); DC('D_tun', 'water', 'floor', 170, 68, 3, 3);
LT('D_tun', 'emerg', 168, 68, 'emerg'); LT('D_tun', 'emerg', 176, 68, 'emerg', 'unstable'); LT('D_tun', 'fluo', 172, 68, 'backup');
// dynamic collapse (spawned by event)
props.push({ t: 'debris', room: 'D_tun', x: 172.2, z: 67.0, r: 0, o: { dyn: 'collapse' } }); props.push({ t: 'debris', room: 'D_tun', x: 172.0, z: 68.9, r: 1, o: { dyn: 'collapse' } });

P('D_gen', 'generator', 197.0, 52.0, 0); P('D_gen', 'generator', 207.0, 52.0, 0); P('D_gen', 'generator', 197.0, 84.0, 2); P('D_gen', 'generator', 207.0, 84.0, 2);
P('D_gen', 'transformer', 183.5, 50.0, 0); P('D_gen', 'transformer', 183.5, 86.0, 2); P('D_gen', 'tank', 214.2, 70.0); P('D_gen', 'tank', 214.2, 72.4); P('D_gen', 'pipestack', 182.0, 56.0); P('D_gen', 'pipestack', 182.0, 80.0);
P('D_gen', 'pillar', 190.0, 62.0, 0, { h: 9 }); P('D_gen', 'pillar', 206.0, 62.0, 0, { h: 9 }); P('D_gen', 'pillar', 190.0, 76.0, 0, { h: 9 }); P('D_gen', 'pillar', 206.0, 76.0, 0, { h: 9 });
P('D_gen', 'crate', 214.8, 60.0); P('D_gen', 'crate', 214.8, 61.0); P('D_gen', 'barrel', 183.0, 66.0, 0, { color: 'redM' }); P('D_gen', 'body', 199.0, 69.0, 0, { suit: 'uniform' }); P('D_gen', 'cart', 211.0, 76.0, 0); P('D_gen', 'toolbench', 202.0, 45.0, 2); props.pop();
P('D_gen', 'fan', 199.0, 62.5, 0); props.pop();
W('D_gen', 'panel', 'N', 202.0, 1.2, { screen: 'A' }); W('D_gen', 'pipe', 'N', 190, 4.5, { len: 8 }); W('D_gen', 'pipe', 'S', 200, 4.5, { len: 10 }); W('D_gen', 'cabletray', 'S', 190, 5.2, { len: 8 }); W('D_gen', 'extinguisher', 'W', 76.0, 1.0); W('D_gen', 'extinguisher', 'E', 80.0, 1.0); W('D_gen', 'cctv', 'W', 56, 6.0); W('D_gen', 'cctv', 'E', 74, 6.0); W('D_gen', 'fusebox', 'W', 60, 1.2);
DC('D_gen', 'sign', 'W', 72, 5.0, 3.2, 0.9, 'ГЛАВНЫЙ МАШИННЫЙ ЗАЛ'); DC('D_gen', 'warning', 'floor', 202, 68, 16, 0.7, 'ОПАСНО — ВРАЩАЮЩИЕСЯ МЕХАНИЗМЫ'); DC('D_gen', 'blood', 'floor', 199, 69, 3, 3); DC('D_gen', 'scorch', 'N', 190, 2.0, 3.5, 3.5); DC('D_gen', 'water', 'floor', 192, 66, 4, 4); DC('D_gen', 'crack', 'floor', 204, 68, 4, 4); DC('D_gen', 'stain', 'floor', 212, 80, 5, 5);
I({ id: 'fuse_slot_1', type: 'button', room: 'D_gen', x: 202.0, y: 1.5, z: 44.62, action: 'fuse_slot', label: 'Разъём предохранителя генератора 1', flag: 'fuse1In' });
I({ id: 'fuse_slot_2', type: 'button', room: 'D_gen', x: 203.0, y: 1.5, z: 44.62, action: 'fuse_slot', label: 'Разъём предохранителя генератора 2', flag: 'fuse2In' });
I({ id: 'fuse_slot_3', type: 'button', room: 'D_gen', x: 204.0, y: 1.5, z: 44.62, action: 'fuse_slot', label: 'Разъём предохранителя генератора 3', flag: 'fuse3In' });
I({ id: 'lever_gen', type: 'lever', room: 'D_gen', x: 201.0, y: 1.3, z: 44.62, action: 'gen_start', label: 'РЫЧАГ ЗАПУСКА ГЕНЕРАТОРА' });
for (const [x, z, f, dead] of [[190, 55, 'unstable', false], [206, 55, 'none', true], [190, 70, 'none', true], [206, 70, 'dying', false], [190, 84, 'none', true], [206, 88, 'none', true], [198, 62, 'none', true]] as const) LT('D_gen', 'fluo', x, z, 'main', f as Flicker, { dead, y: 8.4, intensity: 90, range: 22 });
for (const [x, z] of [[184, 48], [214, 48], [184, 90], [214, 90], [200, 68], [184, 68]]) LT('D_gen', 'emerg', x, z, 'emerg', 'none', { y: 4.6, intensity: 16, range: 11 }); LT('D_gen', 'red', 198, 46, 'emerg', 'strobe', { y: 5.0 });
for (const [x, z] of [[190, 56], [206, 56], [190, 80], [206, 80], [198, 68]]) LT('D_gen', 'fluo', x, z, 'backup', 'none', { y: 8.4, intensity: 110, range: 24 });

for (let i = 0; i < 3; i++) P('D_switch', 'switchgear', 219.5 + i * 1.2, 44.65, 2); P('D_switch', 'switchgear', 229.0, 44.65, 2, { fault: true }); P('D_switch', 'transformer', 225.0, 56.0, 0); P('D_switch', 'cablereel', 218.0, 57.5, 0); P('D_switch', 'cart', 222.0, 51.0, 1); P('D_switch', 'barrel', 231.5, 52.0, 0, { color: 'rustM' }); P('D_switch', 'body', 227.5, 49.5, 0, { suit: 'uniform' });
W('D_switch', 'panel', 'E', 52.0, 1.3, { screen: 'A' }); W('D_switch', 'fusebox', 'W', 48.0, 1.2, { empty: false }); W('D_switch', 'cabletray', 'S', 224, 2.9, { len: 8 }); W('D_switch', 'extinguisher', 'W', 57.0, 1.0);
DC('D_switch', 'warning', 'floor', 222.5, 47.5, 12, 0.6, 'ВЫСОКОЕ НАПРЯЖЕНИЕ — ТОЛЬКО ДЛЯ ДОПУЩЕННЫХ'); DC('D_switch', 'scorch', 'N', 224, 1.8, 3, 3); DC('D_switch', 'blood', 'floor', 227.5, 49.5, 2.4, 2.4); DC('D_switch', 'sign', 'E', 47, 2.4, 1.2, 0.35, 'БЛОК ВЫКЛЮЧАТЕЛЕЙ B');
I({ id: 'pz_breakers', type: 'puzzle', room: 'D_switch', x: 231.62, y: 1.5, z: 52.0, puzzle: 'breakers', label: 'Главный блок выключателей', r: 3 });
I({ id: 'i_startup_seq', type: 'doc', room: 'D_switch', x: 222.0, y: 0.92, z: 51.0, doc: 'startup_seq' });
I({ id: 'bat_switch', type: 'pickup', room: 'D_switch', x: 218.0, y: 0.62, z: 57.5, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('D_switch', 'fluo', 224, 52, 'main', 'unstable'); LT('D_switch', 'emerg', 218, 58, 'emerg'); LT('D_switch', 'emerg', 230, 46, 'emerg', 'slight'); LT('D_switch', 'fluo', 224, 56, 'backup');

P('D_work', 'toolbench', 220.0, 60.55, 0); P('D_work', 'toolbench', 227.5, 60.55, 0); P('D_work', 'shelf', 231.55, 66.0, 3); P('D_work', 'shelf', 231.55, 68.0, 3); P('D_work', 'console', 218.0, 73.0, 2, { screen: 'B' }); P('D_work', 'chair', 218.0, 71.8, 0); P('D_work', 'barrel', 229.5, 74.8, 0, { color: 'redM' }); P('D_work', 'crates', 217.0, 61.0); P('D_work', 'crate', 229.0, 61.2);
P('D_work', 'machine', 226.0, 70.0, 0); props.pop(); P('D_work', 'cablereel', 224.0, 73.3, 0); P('D_work', 'pallet', 228.8, 72.6, 0); props.pop();
W('D_work', 'whiteboard', 'W', 66.0, 1.0); W('D_work', 'mapboard', 'S', 226.7, 1.0); W('D_work', 'extinguisher', 'E', 72, 1.0); W('D_work', 'fusebox', 'S', 230.6, 1.2);
DC('D_work', 'sign', 'N', 222, 2.6, 1.6, 0.4, 'ИНЖЕНЕРНАЯ МАСТЕРСКАЯ'); DC('D_work', 'stain', 'floor', 224, 68, 3, 3); DC('D_work', 'water', 'floor', 228, 66, 3, 3);
I({ id: 't_work', type: 'terminal', room: 'D_work', x: 218.0, y: 1.0, z: 73.0, term: 't_work' });
I({ id: 'i_crowbar', type: 'pickup', room: 'D_work', x: 220.0, y: 1.02, z: 60.6, item: 'crowbar', visual: 'crowbar', label: 'Лом' });
I({ id: 'fuse_c', type: 'pickup', room: 'D_work', x: 227.2, y: 1.02, z: 60.6, item: 'fuse', visual: 'fuse', label: 'Силовой предохранитель' });
I({ id: 'bat_work', type: 'pickup', room: 'D_work', x: 229.0, y: 0.82, z: 61.2, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'i_work_log', type: 'doc', room: 'D_work', x: 219.3, y: 1.02, z: 60.5, doc: 'eng_log' });
LT('D_work', 'fluo', 224, 66, 'main', 'none', { dead: true }); LT('D_work', 'lamp', 220, 61.6, 'main', 'slight', { y: 1.5 }); LT('D_work', 'emerg', 229, 62, 'emerg'); LT('D_work', 'fluo', 224, 70, 'backup');

P('D_vent', 'fan', 222.0, 86.0, 0); P('D_vent', 'fan', 228.0, 86.0, 0); P('D_vent', 'pipestack', 217.2, 78.0); P('D_vent', 'pipestack', 231.3, 78.0); P('D_vent', 'tank', 218.0, 90.0); P('D_vent', 'crates', 230.8, 90.6); P('D_vent', 'barrel', 226.0, 90.5, 0, { color: 'blueM' });
W('D_vent', 'vent', 'E', 80, 1.2); W('D_vent', 'panel', 'W', 80.0, 1.2, { screen: 'A' }); W('D_vent', 'pipe', 'N', 224, 3.4, { len: 8 }); W('D_vent', 'extinguisher', 'E', 90, 1.0);
DC('D_vent', 'warning', 'floor', 224, 80, 10, 0.6, 'ВРАЩЕНИЕ ВЕНТИЛЯТОРА'); DC('D_vent', 'sign', 'N', 224, 3.0, 1.6, 0.4, 'ВЕНТИЛЯЦИОННАЯ УСТАНОВКА'); DC('D_vent', 'water', 'floor', 224, 83, 4, 4); DC('D_vent', 'sign', 'S', 224, 1.9, 1.0, 0.3, 'ЛЮК H-12 ↓');
I({ id: 'bat_vent', type: 'pickup', room: 'D_vent', x: 231.0, y: 0.52, z: 90.6, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('D_vent', 'emerg', 224, 80, 'emerg', 'unstable'); LT('D_vent', 'red', 224, 90.5, 'emerg'); LT('D_vent', 'fluo', 224, 84, 'main', 'none', { dead: true }); LT('D_vent', 'fluo', 224, 82, 'backup');

P('D_serv', 'pipestack', 185.0, 93.5); P('D_serv', 'crates', 198.0, 94.3); P('D_serv', 'barrel', 213.0, 94.3, 0, { color: 'rustM' }); P('D_serv', 'body', 200.0, 94.0, 0, { suit: 'uniform' });
W('D_serv', 'cabletray', 'N', 201, 2.2, { len: 10 }); W('D_serv', 'pipe', 'S', 217, 0.5, { len: 8 }); W('D_serv', 'extinguisher', 'S', 186, 1.0); W('D_serv', 'vent', 'S', 193, 1.7); W('D_serv', 'cctv', 'N', 205, 2.3);
DC('D_serv', 'sign', 'N', 216, 2.0, 1.2, 0.3, 'ВЫХОД К ЭВАКУАЦИИ →'); DC('D_serv', 'blood', 'floor', 200, 94, 2.6, 2.6); DC('D_serv', 'handprint', 'S', 203, 1.0, 0.5, 0.5); DC('D_serv', 'bloodwall', 'N', 198, 1.0, 2, 2);
for (const [x, f, dead] of [[184, 'none', true], [194, 'unstable', false], [204, 'none', true], [214, 'dying', false], [226, 'none', true]] as const) LT('D_serv', 'fluo', x, 94, 'main', f as Flicker, { dead, y: 2.7 });
for (const x of [188, 200, 212, 224]) LT('D_serv', 'emerg', x, 94, 'emerg', x === 212 ? 'unstable' : 'none', { y: 2.7 }); LT('D_serv', 'fluo', 207, 94, 'backup', 'none', { y: 2.7 });
I({ id: 'i_serv_log', type: 'doc', room: 'D_serv', x: 200.0, y: 0.3, z: 94.3, doc: 'serv_log' });

/* =============================== SECTOR E =============================== */
P('E_access', 'console', 200.0, 97.0, 2, { screen: 'B' }); P('E_access', 'barrier', 212.0, 101.0, 0); P('E_access', 'bench2', 212.6, 105.5, 1); props.pop(); P('E_access', 'bin', 197.0, 107.0); P('E_access', 'body', 203.0, 105.0, 0, { suit: 'uniform' }); P('E_access', 'sandbags', 213.0, 99.0, 0); P('E_access', 'cart', 197.0, 102.0, 1);
W('E_access', 'intercom', 'N', 210, 1.3); W('E_access', 'cctv', 'S', 198, 2.8); W('E_access', 'cctv', 'S', 214, 2.8); W('E_access', 'extinguisher', 'W', 105, 1.0); W('E_access', 'keypad', 'S', 208.4, 1.2); W('E_access', 'vent', 'E', 102, 2.1);
DC('E_access', 'sign', 'S', 206, 2.9, 2.4, 0.6, 'ЭВАКУАЦИЯ\nКОНТРОЛЬНЫЙ ПУНКТ'); DC('E_access', 'warning', 'floor', 206, 103, 3, 0.6, 'ПОДТВЕРДИТЕ ЛИЧНОСТЬ'); DC('E_access', 'blood', 'floor', 203, 105, 2.4, 2.4);
I({ id: 't_access', type: 'terminal', room: 'E_access', x: 200.0, y: 1.0, z: 97.0, term: 't_access' });
I({ id: 'bat_access', type: 'pickup', room: 'E_access', x: 197.0, y: 0.92, z: 102.0, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('E_access', 'fluo', 206, 102, 'backup', 'none', { intensity: 30, range: 13 }); LT('E_access', 'emerg', 199, 100, 'emerg'); LT('E_access', 'red', 213, 106, 'emerg'); LT('E_access', 'fluo', 200, 106, 'main', 'none', { dead: true });

for (const z of [116, 128, 140]) { P('E_corr', 'pillar', 201.0, z, 0, { h: 4.8 }); P('E_corr', 'pillar', 211.0, z, 0, { h: 4.8 }); }
P('E_corr', 'barrier', 205.0, 118.0, 0); P('E_corr', 'barrier', 208.0, 124.0, 0); P('E_corr', 'sandbags', 206.0, 134.0, 0); P('E_corr', 'crates', 203.0, 145.0); P('E_corr', 'crate', 209.4, 145.0); P('E_corr', 'body', 207.0, 131.0, 1, { suit: 'uniform' }); P('E_corr', 'cart', 203.5, 121.0, 0); P('E_corr', 'debris', 209.0, 112.0, 0);
W('E_corr', 'cctv', 'W', 110, 4.2); W('E_corr', 'cctv', 'E', 140, 4.2); W('E_corr', 'extinguisher', 'W', 135, 1.0); W('E_corr', 'extinguisher', 'E', 112, 1.0); W('E_corr', 'mapboard', 'W', 128, 1.4); W('E_corr', 'vent', 'E', 120, 2.2); W('E_corr', 'pipe', 'W', 124, 3.8, { len: 8 });
DC('E_corr', 'sign', 'N', 206, 3.8, 4.0, 1.0, 'ЭВАКУАЦИЯ'); DC('E_corr', 'warning', 'floor', 206, 114, 6, 0.7, 'НЕ ЗАГРОМОЖДАТЬ'); DC('E_corr', 'blood', 'floor', 207, 131, 3, 3); DC('E_corr', 'bloodwall', 'E', 118, 1.0, 2.4, 2.4); DC('E_corr', 'crack', 'floor', 206, 126, 4, 4); DC('E_corr', 'scorch', 'W', 143, 1.8, 3, 3); DC('E_corr', 'sign', 'S', 206, 4.0, 3.0, 0.7, 'ШЛЮЗ 4'); DC('E_corr', 'water', 'floor', 206, 140, 4, 4);
for (const z of [114, 124, 134, 144]) { LT('E_corr', 'fluo', 206, z, 'backup', 'none', { y: 4.6, intensity: 70, range: 18 }); LT('E_corr', 'fluo', 206, z + 3.5, 'main', z % 20 === 4 ? 'unstable' : 'none', { y: 4.6, dead: z !== 124 }); }
for (const z of [112, 130, 146]) LT('E_corr', 'red', 201, z, 'emerg', z === 130 ? 'strobe' : 'none', { y: 4.2 });
I({ id: 'bat_corr_e', type: 'pickup', room: 'E_corr', x: 203.0, y: 0.52, z: 145.0, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'i_ecorr_log', type: 'doc', room: 'E_corr', x: 207.0, y: 0.3, z: 131.2, doc: 'evac_log' });

P('E_guard', 'desk', 222.0, 118.0, 2); P('E_guard', 'chair', 222.0, 117.2, 0, undefined, undefined, 0.4); P('E_guard', 'console', 224.0, 124.0, 3, { screen: 'G' }); props.pop(); P('E_guard', 'console', 225.0, 124.0, 3, { screen: 'G' }); P('E_guard', 'chair', 223.9, 124.0, 1); P('E_guard', 'lockerrow', 220.0, 129.0, 0); P('E_guard', 'bunk', 214.0, 118.5, 0); P('E_guard', 'fridge', 225.3, 129.0, 0); props.pop(); P('E_guard', 'bin', 225.4, 128.8); P('E_guard', 'body', 217.0, 125.5, 0, { suit: 'uniform' }); P('E_guard', 'monitor', 222.3, 118.1, 2, { screen: 'N' }, 0.75); P('E_guard', 'table', 219.0, 122.0, 0);
W('E_guard', 'noticeboard', 'N', 217, 1.2); W('E_guard', 'wallscreen', 'E', 122, 1.4, { screen: 'N' }); W('E_guard', 'extinguisher', 'S', 215, 1.0); W('E_guard', 'clock', 'W', 126, 2.3);
DC('E_guard', 'blood', 'floor', 217, 125.5, 2.4, 2.4); DC('E_guard', 'sign', 'N', 222, 2.3, 1.2, 0.35, 'ПОСЛЕДНИЙ ПОСТ ОХРАНЫ'); DC('E_guard', 'handprint', 'W', 126.5, 1.0, 0.5, 0.5);
I({ id: 't_guard', type: 'terminal', room: 'E_guard', x: 225.0, y: 1.0, z: 124.0, term: 't_guard' });
I({ id: 'i_evackey', type: 'pickup', room: 'E_guard', x: 222.0, y: 0.78, z: 118.0, item: 'evackey', visual: 'key', label: 'Ключ от эвакуационных ворот' });
I({ id: 'i_guard_final', type: 'doc', room: 'E_guard', x: 219.0, y: 0.78, z: 122.0, doc: 'guard_final' });
I({ id: 'bat_guard_e', type: 'pickup', room: 'E_guard', x: 219.3, y: 0.78, z: 122.2, item: 'battery', visual: 'battery', label: 'Батарея' });
LT('E_guard', 'lamp', 222, 118.3, 'main', 'slight', { y: 1.6 }); LT('E_guard', 'fluo', 219, 123, 'backup'); LT('E_guard', 'emerg', 215, 128, 'emerg');

P('E_barr', 'bunk', 188.0, 118.5, 0); P('E_barr', 'bunk', 190.5, 118.5, 0); P('E_barr', 'bunk', 193.0, 118.5, 0); P('E_barr', 'lockerrow', 191.0, 129.0, 0); P('E_barr', 'lockerrow', 194.0, 129.0, 0); P('E_barr', 'table', 195.0, 123.0, 0); P('E_barr', 'chair', 195.0, 123.9, 2); P('E_barr', 'sofa', 188.0, 126.0, 1); P('E_barr', 'crates', 198.5, 117.5);
W('E_barr', 'noticeboard', 'S', 190, 1.2); W('E_barr', 'extinguisher', 'W', 120.0, 1.0); W('E_barr', 'vent', 'W', 126, 2.2);
DC('E_barr', 'stain', 'floor', 192, 123, 3, 3); DC('E_barr', 'sign', 'W', 117.5, 2.3, 1.2, 0.35, 'КАЗАРМА');
I({ id: 'c_barr_locker', type: 'container', room: 'E_barr', x: 198.9, y: 0, z: 125.5, r: 3, visual: 'locker', contents: ['bat_barr1', 'bat_barr2'] });
I({ id: 'bat_barr1', type: 'pickup', room: 'E_barr', x: 198.9, y: 1.0, z: 125.4, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'bat_barr2', type: 'pickup', room: 'E_barr', x: 198.9, y: 1.0, z: 125.6, item: 'battery', visual: 'battery', label: 'Батарея' });
I({ id: 'i_barr_note', type: 'doc', room: 'E_barr', x: 195.0, y: 0.78, z: 123.0, doc: 'barracks_note' });
LT('E_barr', 'lamp', 195, 123, 'main', 'unstable', { y: 1.4 }); LT('E_barr', 'emerg', 190, 121, 'emerg');

P('E_airlock', 'generator', 206.0, 160.1, 2); props.pop();
P('E_airlock', 'barrier', 206.0, 152.0, 0); P('E_airlock', 'crates', 199.0, 153.0); P('E_airlock', 'crates', 213.0, 153.0); P('E_airlock', 'tank', 213.2, 160.0); P('E_airlock', 'tank', 198.8, 160.0); P('E_airlock', 'body', 206.0, 156.5, 1, { suit: 'uniform' });
W('E_airlock', 'panel', 'N', 210, 1.4, { screen: 'G' }); W('E_airlock', 'keypad', 'N', 203.5, 1.3); W('E_airlock', 'cctv', 'N', 200, 4.0); W('E_airlock', 'cctv', 'N', 212, 4.0); W('E_airlock', 'extinguisher', 'W', 152, 1.0); W('E_airlock', 'pipe', 'E', 155, 3.5, { len: 8 }); W('E_airlock', 'cabletray', 'W', 156, 4.2, { len: 6 });
DC('E_airlock', 'warning', 'floor', 206, 158, 8, 0.8, 'ВОРОТА ПОД ДАВЛЕНИЕМ'); DC('E_airlock', 'sign', 'S', 206, 3.5, 3.0, 0.8, 'ВНЕШНИЕ ВОРОТА'); DC('E_airlock', 'blood', 'floor', 206, 156.5, 2.6, 2.6);
I({ id: 'key_slot', type: 'button', room: 'E_airlock', x: 210.9, y: 1.3, z: 148.62, action: 'key_slot', label: 'Разъём для ключа от ворот' });
I({ id: 'pz_aircode', type: 'puzzle', room: 'E_airlock', x: 203.5, y: 1.3, z: 148.62, puzzle: 'aircode', label: 'Клавиатура кода разблокировки' });
I({ id: 'lever_air_a', type: 'lever', room: 'E_airlock', x: 198.62, y: 1.2, z: 155.0, action: 'lever_a', label: 'РЫЧАГ СБРОСА ДАВЛЕНИЯ A', r: 3 });
I({ id: 'lever_air_b', type: 'lever', room: 'E_airlock', x: 213.38, y: 1.2, z: 155.0, action: 'lever_b', label: 'РЫЧАГ СБРОСА ДАВЛЕНИЯ B', r: 1 });
for (const [x, z] of [[202, 152], [210, 152], [202, 158], [210, 158]]) LT('E_airlock', 'fluo', x, z, 'backup', 'none', { y: 4.8, intensity: 50, range: 14 });
LT('E_airlock', 'red', 206, 150, 'emerg', 'strobe', { y: 4.5 }); LT('E_airlock', 'emerg', 200, 160, 'emerg');

// exterior
P('E_yard', 'truck', 196.0, 170.0, 0); P('E_yard', 'truck', 216.0, 178.0, 2); P('E_yard', 'container', 188.0, 182.0, 0); P('E_yard', 'container', 224.0, 170.0, 1); props[props.length - 1].r = 0; P('E_yard', 'floodpost', 190.0, 166.0); P('E_yard', 'floodpost', 222.0, 166.0); P('E_yard', 'tree', 183.0, 175.0); P('E_yard', 'tree', 229.0, 183.0); P('E_yard', 'fence', 206.0, 188.8, 0); P('E_yard', 'fence', 202.0, 188.8, 0); P('E_yard', 'fence', 210.0, 188.8, 0);
P('E_yard', 'barrier', 206.0, 168.0, 0); P('E_yard', 'barrel', 200.0, 176.0, 0, { color: 'redM' });
DC('E_yard', 'sign', 'N', 206, 4.0, 3.0, 0.8, 'НАРУЖНАЯ ЗОНА'); DC('E_yard', 'blood', 'floor', 206, 166, 3, 3);
LT('E_yard', 'flood', 190, 166, 'backup', 'none', { y: 4.3 }); LT('E_yard', 'flood', 222, 166, 'backup', 'none', { y: 4.3 }); LT('E_yard', 'emerg', 206, 172, 'emerg', 'none', { y: 4.0, intensity: 30, range: 16 }); LT('E_yard', 'flood', 206, 184, 'emerg', 'slight', { y: 4.4 });

/* =============================== TRIGGERS =============================== */
TR('tr_radio1', 8, 18.4, 12, 21.6, 'ev_radio1');
TR('tr_ab_enter', 57.5, 18.4, 61, 21.6, 'ev_first_encounter');
TR('tr_ab_mid', 73, 18.4, 77, 21.6, 'ev_ab_blackout', { requires: ['seen173'] });
TR('tr_ab_south', 96.4, 30, 99.6, 34, 'ev_narrow1');
TR('tr_cp_hub', 90, 53, 106, 59.6, 'cp_ch2');
TR('tr_lab', 80, 61, 90, 69.5, 'ev_lab_window');
TR('tr_med_enter', 108, 62, 120, 70, 'ev_med_whisper');
TR('tr_cp_c', 143, 76, 147, 80, 'cp_ch3');
TR('tr_spine', 143, 53, 147, 60, 'ev_spine');
TR('tr_obs', 150, 111, 170, 117, 'ev_obs_glass');
TR('tr_gen', 181, 66, 185, 70, 'ev_gen_intro');
TR('tr_serv', 220, 92.4, 228, 95.6, 'ev_narrow2');
TR('tr_cp_e', 197, 97, 215, 107, 'cp_ch5');
TR('tr_ecorr', 203, 109.5, 209, 114, 'ev_ecorr');
TR('tr_yard', 184, 164, 228, 188, 'ev_end');
TR('tr_ev_siren', 100, 70, 118, 75, 'ev_pa_siren', { requires: ['seen173'] });
TR('tr_tech', 131, 53, 141, 63, 'ev_tech_dark');

export const LEVEL: LevelDef = { rooms, doors, props, wallProps, decals, lights, interacts, triggers, start: { x: 8.5, z: 14.0, yaw: 0.0 } };
