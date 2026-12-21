import * as THREE from 'three';
import type { Circuit, Collider, DoorDef, RoomDef } from './types';
import type { LevelManager } from './LevelManager';
import type { MaterialLibrary } from './materials';
import type { Flags } from './state';
import { worldUV } from './propModels';
import { WORLD } from './config';

export interface DoorCtx {
  flags: Flags; maxCard: () => number; hasItem: (id: string) => boolean; power: (c: Circuit) => boolean;
  sound: (name: string, pos: THREE.Vector3, vol?: number) => void; onOpen?: (d: Door) => void;
}
export interface DoorResult { ok: boolean; msg?: string; code?: string; hint?: string; tool?: string; level?: number; }

export class Door {
  open = 0; target = 0; broken = false; autoT = 0; dir = -1; speed = 1.5; head = 2.2;
  root = new THREE.Group(); movers: THREE.Object3D[] = []; collider?: Collider; leds: THREE.Mesh[] = [];
  pos = new THREE.Vector3(); rooms: RoomDef[] = []; wasMoving = false; lastState = -1;
  constructor(public idx: number, public def: DoorDef) {}
  get isOpen() { return this.open > 0.55; }
  get electric() { return this.def.kind === 'slide' || this.def.kind === 'blast' || this.def.kind === 'elevator'; }
  get circuit(): Circuit { return this.def.circuit ?? 'emerg'; }
}

/** Door states, locks, airlocks, animation, sounds and nav-visibility. */
export class DoorSystem {
  doors: Door[] = []; byId = new Map<string, Door>(); scene = new THREE.Group();
  private amber!: THREE.Material; private red!: THREE.Material; private green!: THREE.Material;
  private geometries: THREE.BufferGeometry[] = [];
  private doorMaterials = new Map<string, THREE.Material>();
  constructor(private level: LevelManager, private mats: MaterialLibrary, private ctx: DoorCtx) {}

  private materialForDoor(name: string): THREE.Material {
    const cached = this.doorMaterials.get(name);
    if (cached) return cached;
    const source = this.mats.get(name);
    if (!(source instanceof THREE.MeshStandardMaterial) || name === 'glass') return source;
    const material = source.clone();
    const finish: Record<string, { roughness: number; metalness: number }> = {
      metalPaint: { roughness: 0.86, metalness: 0.22 },
      metalDark: { roughness: 0.92, metalness: 0.18 },
      steel: { roughness: 0.78, metalness: 0.42 },
      hazard: { roughness: 0.9, metalness: 0.08 },
    };
    const settings = finish[name] ?? { roughness: 0.88, metalness: 0.16 };
    // Keep the generated color/normal/AO maps, but avoid the glossy ORM response
    // that caused broad, distracting highlights on moving door panels.
    material.roughnessMap = null;
    material.metalnessMap = null;
    material.roughness = settings.roughness;
    material.metalness = settings.metalness;
    material.envMapIntensity = 0.18;
    material.needsUpdate = true;
    this.doorMaterials.set(name, material);
    return material;
  }

  dispose() {
    this.geometries.forEach((geometry) => geometry.dispose());
    this.geometries.length = 0;
    this.doorMaterials.forEach((material) => material.dispose());
    this.doorMaterials.clear();
    this.amber?.dispose();
  }

  build() {
    const L = this.level.def; this.red = this.mats.get('emissiveRed'); this.green = this.mats.get('emissiveGreen'); this.amber = new THREE.MeshBasicMaterial({ color: 0xffa020, toneMapped: false });
    L.doors.forEach((def, idx) => {
      const d = new Door(idx, def); this.doors.push(d); this.byId.set(def.id, d); d.rooms = this.level.doorRooms.get(def.id) ?? [];
      if (def.kind === 'window') return;
      const horiz = def.wall === 'h'; d.pos.set(horiz ? def.at : def.c, 1.1, horiz ? def.c : def.at); d.root.position.set(d.pos.x, 0, d.pos.z); d.root.rotation.y = horiz ? 0 : -Math.PI / 2;
      d.head = def.kind === 'hatch' ? 1.6 : def.kind === 'open' ? 3 : (def.h ?? (def.kind === 'blast' || def.kind === 'elevator' ? 2.4 : WORLD.doorH));
      d.speed = def.kind === 'manual' ? 1.5 : def.kind === 'blast' ? 0.5 : def.kind === 'elevator' ? 1.1 : def.kind === 'hatch' ? 1.2 : 1.9;
      if (def.kind === 'open') { d.broken = true; d.open = d.target = 1; return; }
      const M = (mat: string, w: number, h: number, t: number, x: number, y: number, z: number, parent: THREE.Object3D, scale = 1) => { const g = new THREE.BoxGeometry(w, h, t); worldUV(g, scale); const m = new THREE.Mesh(g, this.materialForDoor(mat)); m.position.set(x, y, z); m.castShadow = false; m.receiveShadow = false; parent.add(m); this.geometries.push(g); return m; };
      const w = def.w, h = d.head - 0.02;
      const mover = (obj: THREE.Object3D) => { d.root.add(obj); d.movers.push(obj); };
      if (def.kind === 'manual' || def.kind === 'hatch') {
        const hinge = def.hinge ?? 1; const piv = new THREE.Group(); piv.position.set(-hinge * w / 2, 0, 0); mover(piv); const s = hinge;
        const lw = Math.max(0.2, w - 0.16); M('metalPaint', lw, h - 0.02, 0.05, s * lw / 2, h / 2 + 0.01, 0, piv);
        M('metalDark', lw, 0.2, 0.056, s * lw / 2, 0.12, 0, piv); // kick plate
        if (def.kind === 'manual') { M('glass', 0.22, 0.4, 0.058, s * lw / 2, h * 0.72, 0, piv); M('metalDark', 0.26, 0.44, 0.052, s * lw / 2, h * 0.72, 0, piv); }
        for (const z of [0.05, -0.05]) { M('steel', 0.1, 0.03, 0.03, s * (lw - 0.1), 1.0, z, piv); M('steel', 0.03, 0.03, 0.05, s * (lw - 0.06), 1.0, z * 0.7, piv); }
        for (const y of [0.3, h - 0.3]) M('steel', 0.04, 0.12, 0.07, 0, y, 0, piv);
        if (def.kind === 'hatch') { M('hazard', lw * 0.9, 0.08, 0.057, s * lw / 2, h * 0.88, 0, piv); }
      } else if (def.kind === 'blast') {
        const p = new THREE.Group(); mover(p); const panelW = Math.max(0.2, w - 0.16); M('metalDark', panelW, h, 0.2, 0, h / 2, 0, p); M('hazard', panelW, 0.18, 0.21, 0, 0.14, 0, p); M('hazard', panelW, 0.18, 0.21, 0, h - 0.14, 0, p); M('steel', 0.34, 0.34, 0.24, 0, h * 0.55, 0, p); M('metalPaint', Math.min(w * 0.8, panelW - 0.08), h * 0.55, 0.22, 0, h * 0.5, 0, p, 1.5);
        M('emissiveRed', 0.05, 0.05, 0.22, Math.max(0, Math.min(w * 0.38, panelW / 2 - 0.04)), h * 0.9, 0, p);
      } else { // slide / elevator : two panels
        const mat = def.kind === 'elevator' ? 'steel' : 'metalPaint';
        const panelW = Math.max(0.2, w / 2 - 0.08);
        for (const s of [-1, 1]) {
          const p = new THREE.Group();
          p.position.set(s * panelW / 2, 0, 0);
          p.userData.s = s;
          mover(p);
          M(mat, panelW, h, 0.06, 0, h / 2, 0, p);
          // Outer-edge trim avoids the old mirrored strips overlapping on the center plane.
          M('metalDark', 0.035, h, 0.07, s * panelW / 2, h / 2, 0, p);
          M('metalDark', panelW, 0.14, 0.065, 0, 0.1, 0, p);
          if (def.kind === 'slide') M('glass', 0.18, 0.5, 0.065, 0, h * 0.7, 0, p);
        }
      }
      // readers
      const needsReader = !!def.lock && def.lock.type !== 'none' || d.electric;
      if (needsReader) for (const side of [-1, 1]) {
        const x = -w / 2 - 0.22; const rg = new THREE.Group(); rg.position.set(x, 1.15, side * (T() / 2 + 0.02)); rg.rotation.y = side > 0 ? 0 : Math.PI; d.root.add(rg);
        M('metalDark', 0.1, 0.18, 0.04, 0, 0, 0, rg); const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.012), this.red); led.position.set(0, 0.05, 0.026); rg.add(led); d.leds.push(led); this.geometries.push(led.geometry);
        M('steel', 0.07, 0.02, 0.01, 0, -0.03, 0.025, rg);
      }
      const head = d.head; const hw = def.w / 2; const c = this.level.collision.box(horiz ? [def.at - hw, 0, def.c - T() / 2] : [def.c - T() / 2, 0, def.at - hw], horiz ? [def.at + hw, head, def.c + T() / 2] : [def.c + T() / 2, head, def.at + hw], 'door', true, true);
      c.doorId = def.id; d.collider = c; this.level.group.add(d.root);
      if (def.open || def.breached) { d.open = d.target = 1; this.apply(d); }
      if (def.breached) d.broken = true;
      d.root.traverse((o) => { o.matrixAutoUpdate = true; });
    });
    this.scene = this.level.group;
  }

  /** restore open state from flags after loading a checkpoint */
  restore() {
    for (const d of this.doors) { if (d.broken || !d.root.parent) continue; const f = this.ctx.flags; if (f.has('dopen:' + d.def.id)) { d.open = d.target = 1; } else if (f.has('dclosed:' + d.def.id)) { d.open = d.target = 0; } this.apply(d); }
  }

  private apply(d: Door) {
    const def = d.def; const w = def.w; const e = d.open * d.open * (3 - 2 * d.open); // smoothstep
    if (def.kind === 'manual' || def.kind === 'hatch') { d.movers[0].rotation.y = d.dir * e * (def.kind === 'hatch' ? 1.9 : 1.75); }
    else if (def.kind === 'blast') { d.movers[0].position.x = e * (w + 0.15); }
    else if (def.kind === 'slide' || def.kind === 'elevator') { const panelW = Math.max(0.2, w / 2 - 0.08); const clearTravel = w / 2 + 0.05; for (const m of d.movers) { const s = m.userData.s as number; m.position.x = s * (panelW / 2 + e * clearTravel); } }
    if (d.collider) d.collider.enabled = d.open < 0.55;
  }

  playerSide(d: Door, p: THREE.Vector3) { return d.def.wall === 'h' ? Math.sign(p.z - d.def.c) || 1 : -(Math.sign(p.x - d.def.c) || 1); }

  prompt(d: Door, near: THREE.Vector3): string {
    if (d.broken) return d.def.kind === 'open' ? '' : 'ДВЕРЬ ПОВРЕЖДЕНА';
    const r = this.check(d, false); const nm = d.def.label ? d.def.label + ' — ' : '';
    if (d.isOpen || d.target > 0.5) return nm + 'ЗАКРЫТЬ'; void near;
    if (!r.ok) return nm + (r.code ? 'ВВЕСТИ КОД' : r.msg?.split('—')[0].trim() ?? 'ЗАПЕРТО');
    return nm + 'ОТКРЫТЬ';
  }

  /** Evaluate lock state. consume=true: unlocking is permanent & uses tools. */
  check(d: Door, consume: boolean): DoorResult {
    const f = this.ctx.flags, def = d.def, lock = def.lock;
    if (d.electric && !this.ctx.power(d.circuit)) return { ok: false, msg: 'НЕТ ПИТАНИЯ' };
    if (def.airlock) { const p = this.byId.get(def.airlock); if (p && p.open > 0.05) return { ok: false, msg: 'ШЛЮЗ ЦИКЛИРУЕТ — ПОДОЖДИТЕ' }; }
    if (!lock || lock.type === 'none' || f.has('unlocked:' + def.id)) return { ok: true };
    switch (lock.type) {
      case 'card': if (this.ctx.maxCard() >= lock.level) { if (consume) f.set('unlocked:' + def.id); return { ok: true }; } return { ok: false, msg: `ДОСТУП ЗАПРЕЩЁН — ТРЕБУЕТСЯ КАРТА ${lock.level}-ГО УРОВНЯ`, level: lock.level };
      case 'code': return { ok: false, msg: 'КОДОВЫЙ ЗАМОК', code: lock.code, hint: lock.hint };
      case 'flag': return f.has(lock.flag) ? { ok: true } : { ok: false, msg: lock.msg };
      case 'jam': if (lock.tool && this.ctx.hasItem(lock.tool)) { if (consume) f.set('unlocked:' + def.id); return { ok: true, tool: lock.tool }; } return { ok: false, msg: lock.msg };
      case 'power': return this.ctx.power(lock.circuit) ? { ok: true } : { ok: false, msg: 'НЕТ ПИТАНИЯ' };
    }
  }

  interact(d: Door, player: THREE.Vector3): DoorResult {
    if (d.broken) return { ok: false, msg: 'Дверь разрушена.' };
    if (d.target > 0.5) { this.close(d); return { ok: true }; }
    const r = this.check(d, true); if (!r.ok) { this.ctx.sound(r.code ? 'beep' : 'door_locked', d.pos); return r; }
    if (r.tool) { this.ctx.sound('metal_scrape', d.pos); this.ctx.sound('bang', d.pos, 0.6); }
    this.ctx.sound(d.electric ? 'beep_ok' : 'keycard', d.pos, 0.6);
    this.openFrom(d, player); return r;
  }
  openFrom(d: Door, from: THREE.Vector3) {
    if (d.broken) return; d.dir = -this.playerSide(d, from); d.target = 1; d.autoT = 6;
    this.ctx.sound(d.def.kind === 'manual' || d.def.kind === 'hatch' ? 'door_manual_open' : d.def.kind === 'blast' ? 'door_blast' : 'door_slide', d.pos);
    this.ctx.flags.set('dopen:' + d.def.id); this.ctx.flags.clear('dclosed:' + d.def.id); this.ctx.onOpen?.(d);
  }
  close(d: Door) { if (d.broken) return; d.target = 0; this.ctx.sound(d.def.kind === 'manual' || d.def.kind === 'hatch' ? 'door_manual_close' : d.def.kind === 'blast' ? 'door_blast' : 'door_slide', d.pos); this.ctx.flags.clear('dopen:' + d.def.id); this.ctx.flags.set('dclosed:' + d.def.id); }
  forceOpen(id: string, silent = false) { const d = this.byId.get(id); if (!d || d.broken) return; d.target = 1; d.dir = -1; d.autoT = 9999; if (!silent) this.ctx.sound(d.def.kind === 'blast' ? 'door_blast' : 'door_slide', d.pos); this.ctx.flags.set('dopen:' + id); }
  forceClose(id: string, silent = false) { const d = this.byId.get(id); if (!d || d.broken) return; d.target = 0; if (!silent) this.ctx.sound(d.def.kind === 'blast' ? 'door_blast' : 'door_slide', d.pos, 1); this.ctx.flags.clear('dopen:' + id); this.ctx.flags.set('dclosed:' + id); }
  slam(id: string) { const d = this.byId.get(id); if (!d || d.broken) return; d.open = d.target = 0; this.apply(d); this.ctx.sound('door_manual_close', d.pos, 1.4); this.ctx.flags.set('dclosed:' + id); this.ctx.flags.clear('dopen:' + id); }
  breach(id: string) { const d = this.byId.get(id); if (!d) return; d.broken = true; d.target = 1; }

  /** is door `idx` passable for the sculpture (open, never opened by it) */
  openAI = (idx: number) => { const d = this.doors[idx]; return !!d && (d.def.kind === 'open' || d.open > 0.7); };

  update(dt: number, player: THREE.Vector3, scp: THREE.Vector3 | null) {
    for (const d of this.doors) {
      if (!d.root.parent) continue;
      if (d.target !== d.open) { const dir = Math.sign(d.target - d.open); d.open = THREE.MathUtils.clamp(d.open + dir * d.speed * dt, 0, 1); this.apply(d); }
      if (d.target > 0.5 && d.autoT < 900 && (d.def.kind !== 'manual') && d.def.kind !== 'hatch' && !d.broken) {
        const near = player.distanceToSquared(d.pos) < 2.6 * 2.6 || (scp && scp.distanceToSquared(d.pos) < 2.2 * 2.2);
        if (near) d.autoT = 4; else { d.autoT -= dt; if (d.autoT <= 0 && d.open > 0.95) this.close(d); }
      }
      // reader LEDs
      if (d.leds.length) { const r = this.check(d, false); const mat = !r.ok && r.msg === 'НЕТ ПИТАНИЯ' ? this.amber : r.ok ? this.green : this.red; for (const l of d.leds) if (l.material !== mat) l.material = mat; }
    }
  }
}
const T = () => WORLD.T;
