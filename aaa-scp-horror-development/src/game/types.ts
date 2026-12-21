/**
 * SCP: BREACH PROTOCOL — shared types.
 *
 * COORDINATE SYSTEM (documented, used everywhere):
 *  - Units are metres. +X = East, +Z = South, +Y = Up. Floor of every room is y = 0.
 *  - Rooms are axis-aligned rectangles defined by WALL CENTRE-LINES (x0,z0,x1,z1).
 *    Wall thickness T = 0.4 m; every room owns the half of the wall facing it, so two
 *    rooms that share a centre-line form one 0.4 m wall with no gaps/z-fighting.
 *  - Prop rotation `r` is in quarter turns about Y: r0 = front faces +Z (S), r1 = +X (E),
 *    r2 = -Z (N), r3 = -X (W).  Local +Z is the "front" of a prop.
 *  - Doors are described by the wall line they pierce: wall:'h' = wall runs along X at z = c,
 *    wall:'v' = wall runs along Z at x = c.  `at` is the centre along the wall.
 */
export type V3 = [number, number, number];
export type Circuit = 'emerg' | 'main' | 'backup';
export type Sector = 'A' | 'AB' | 'B' | 'C' | 'D' | 'E';
export type Flicker = 'none' | 'slight' | 'unstable' | 'dying' | 'strobe';

export interface Collider {
  minX: number; minY: number; minZ: number;
  maxX: number; maxY: number; maxZ: number;
  solid: boolean;      // blocks movement
  occludes: boolean;   // blocks line of sight
  enabled: boolean;
  tag: 'wall' | 'prop' | 'glass' | 'door';
  doorId?: string;
  _stamp?: number;
}

export interface RoomDef {
  id: string; sector: Sector; name: string;
  x0: number; z0: number; x1: number; z1: number; h: number;
  wall: string; floor: string; ceil: string;
  reverb: number;           // 0 small .. 1 huge hall
  hum?: number;             // machinery loudness 0..1
  pipes?: boolean; outdoor?: boolean;
  surface?: 'concrete' | 'metal' | 'tile' | 'carpet';
}

export type DoorKind = 'manual' | 'slide' | 'blast' | 'open' | 'window' | 'hatch' | 'elevator';
export type Lock =
  | { type: 'none' }
  | { type: 'card'; level: number }
  | { type: 'code'; code: string; hint?: string }
  | { type: 'flag'; flag: string; msg: string }
  | { type: 'jam'; msg: string; tool?: string }
  | { type: 'power'; circuit: Circuit };

export interface DoorDef {
  id: string; wall: 'h' | 'v'; c: number; at: number; w: number; h?: number;
  kind: DoorKind; lock?: Lock; open?: boolean; breached?: boolean;
  airlock?: string; label?: string; circuit?: Circuit; hinge?: 1 | -1;
}

export interface PropDef { t: string; room: string; x: number; z: number; r: number; y?: number; a?: number; o?: Record<string, any>; }
export interface WallPropDef { t: string; room: string; side: 'N' | 'S' | 'E' | 'W'; along: number; y: number; o?: Record<string, any>; }
export interface DecalDef { room: string; kind: string; surf: 'floor' | 'N' | 'S' | 'E' | 'W' | 'ceil'; a: number; b: number; w: number; h: number; rot?: number; text?: string; }

export interface LightDef {
  id?: string; room: string; x: number; z: number; y?: number;
  kind: 'fluo' | 'emerg' | 'red' | 'lamp' | 'floor' | 'flood';
  circuit: Circuit; flicker?: Flicker; intensity?: number; range?: number; color?: number;
  dead?: boolean; r?: number;
}

export interface InteractDef {
  id: string;
  type: 'pickup' | 'doc' | 'terminal' | 'container' | 'puzzle' | 'lever' | 'button';
  room: string; x: number; z: number; y: number; r?: number;
  visual?: string; item?: string; doc?: string; term?: string; puzzle?: string;
  label?: string; contents?: string[]; code?: string; card?: number; hint?: string;
  flag?: string; requires?: string[]; msg?: string; action?: string; size?: [number, number, number];
}

export interface TriggerDef { id: string; x0: number; z0: number; x1: number; z1: number; event: string; once?: boolean; requires?: string[]; forbids?: string[]; }

export interface LevelDef {
  rooms: RoomDef[]; doors: DoorDef[]; props: PropDef[]; wallProps: WallPropDef[]; decals: DecalDef[];
  lights: LightDef[]; interacts: InteractDef[]; triggers: TriggerDef[];
  start: { x: number; z: number; yaw: number };
}

export interface DocDef { id: string; title: string; from?: string; date?: string; body: string; style?: 'memo' | 'note' | 'report' | 'handwritten' | 'log'; }
export interface TermPage { id: string; title: string; body: string; requires?: string[]; sets?: string[]; once?: string; }
export interface TermDef { id: string; title: string; login?: { password: string; hint: string }; pages: TermPage[]; cams?: string[]; actions?: { label: string; flag: string; requires?: string[]; msg: string; sound?: string }[]; }
