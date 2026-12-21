import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Collider, DoorDef, InteractDef, LevelDef, RoomDef } from './types';
import { CollisionWorld } from './Collision';
import { NavGrid } from './NavGrid';
import { MaterialLibrary } from './materials';
import { PropBuilder, buildProp } from './propModels';
import { CONTAINER_DIMS, PROP_DIMS, rotDims } from './propDims';
import { WORLD } from './config';
import { decalTexture, softDot } from './textures';
import { validateLevel } from './validate';

export interface ContainerVis { id: string; pivot: THREE.Object3D; open: number; target: number; dir: number; }
export interface SwitchVis { id: string; group: THREE.Group; handle?: THREE.Object3D; led?: THREE.Mesh; }

const T = WORLD.T, HT = WORLD.T / 2;
const ang = (r: number) => r * Math.PI / 2;

/** Builds all static geometry, colliders and nav data from the LevelDef. */
export class LevelManager {
  group = new THREE.Group();
  collision = new CollisionWorld();
  nav = new NavGrid();
  roomMap = new Map<string, RoomDef>();
  doorRooms = new Map<string, RoomDef[]>();
  containers = new Map<string, ContainerVis>();
  pickups = new Map<string, THREE.Object3D>();
  glints: THREE.Sprite[] = [];
  switches = new Map<string, SwitchVis>();
  dyn = new Map<string, { objs: THREE.Object3D[]; cols: Collider[]; active: boolean }>();
  doorColliders = new Map<string, Collider[]>();
  roomGroups = new Map<string, THREE.Group>();
  private geoms: THREE.BufferGeometry[] = [];
  private decalMats = new Map<string, THREE.Material>();
  warnings: string[] = [];

  constructor(public def: LevelDef, private mats: MaterialLibrary) { def.rooms.forEach((r) => this.roomMap.set(r.id, r)); }

  roomAt(x: number, z: number): RoomDef | undefined {
    for (const r of this.def.rooms) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r;
    return undefined;
  }

  build() {
    const L = this.def;
    this.warnings = validateLevel(L); if (this.warnings.length) console.warn('[LEVEL VALIDATION]', this.warnings);
    for (const d of L.doors) this.doorRooms.set(d.id, L.rooms.filter((r) => d.wall === 'h' ? ((r.z0 === d.c || r.z1 === d.c) && d.at >= r.x0 && d.at <= r.x1) : ((r.x0 === d.c || r.x1 === d.c) && d.at >= r.z0 && d.at <= r.z1)));
    const pbs = new Map<string, PropBuilder>();
    for (const r of L.rooms) { pbs.set(r.id, new PropBuilder(this.mats.uvScale)); const g = new THREE.Group(); g.name = r.id; this.roomGroups.set(r.id, g); this.group.add(g); }
    for (const r of L.rooms) this.buildShell(r, pbs.get(r.id)!);
    for (const d of L.doors) this.buildDoorFrame(d, pbs);
    let seed = 1;
    for (const p of L.props) {
      const room = this.roomMap.get(p.room)!; const dim = PROP_DIMS[p.t]; const o = p.o ?? {};
      const pb = o.dyn ? new PropBuilder(this.mats.uvScale) : pbs.get(p.room)!;
      pb.base(p.x, p.y ?? 0, p.z, ang(p.r) + (p.a ?? 0)); buildProp(pb, p.t, o, seed++);
      if (dim.kind === 'floor' && dim.solid) {
        const d = rotDims(p.t, p.r); const h = p.t === 'pillar' ? (o.h ?? 3) : d.h;
        const c = this.collision.box([p.x - d.w / 2, 0, p.z - d.d / 2], [p.x + d.w / 2, h, p.z + d.d / 2], 'prop', true, true);
        if (o.dyn) { c.enabled = false; const e = this.dyn.get(o.dyn) ?? { objs: [], cols: [], active: false }; e.cols.push(c); this.dyn.set(o.dyn, e); }
      }
      if (o.dyn) { const m = this.flush(pb, new THREE.Group()); m.visible = false; this.group.add(m); const e = this.dyn.get(o.dyn) ?? { objs: [], cols: [], active: false }; e.objs.push(m); this.dyn.set(o.dyn, e); }
      void room;
    }
    for (const w of L.wallProps) {
      const r = this.roomMap.get(w.room)!; const pb = pbs.get(w.room)!; let x = 0, z = 0, ry = 0;
      if (w.side === 'N') { x = w.along; z = r.z0 + HT; ry = 0; } else if (w.side === 'S') { x = w.along; z = r.z1 - HT; ry = Math.PI; } else if (w.side === 'W') { x = r.x0 + HT; z = w.along; ry = Math.PI / 2; } else { x = r.x1 - HT; z = w.along; ry = -Math.PI / 2; }
      pb.base(x, w.y, z, ry); buildProp(pb, w.t, w.o ?? {}, seed++);
    }
    this.buildCeilingDetails(pbs);
    // flush room geometry
    for (const r of L.rooms) { const g = this.roomGroups.get(r.id)!; this.flush(pbs.get(r.id)!, g); }
    this.buildDecals();
    this.buildInteractVisuals();
    this.nav.build(L.rooms, L.doors, this.collision.colliders, 0.3);
  }

  private flush(pb: PropBuilder, into: THREE.Object3D): THREE.Object3D {
    const merged = pb.merged();
    merged.forEach((geo, name) => {
      const mat = this.mats.get(name); const mesh = new THREE.Mesh(geo, mat); this.geoms.push(geo);
      const emissive = name.startsWith('emissive') || name.startsWith('screen');
      mesh.castShadow = name !== 'glass' && !emissive; mesh.receiveShadow = name !== 'glass';
      if (name === 'glass') mesh.renderOrder = 5;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix(); into.add(mesh);
    });
    return into;
  }

  /** floor, ceiling, walls (with door/window openings) for one room */
  private buildShell(r: RoomDef, pb: PropBuilder) {
    pb.base(0, 0, 0, 0);
    const x0 = r.x0 + HT, x1 = r.x1 - HT, z0 = r.z0 + HT, z1 = r.z1 - HT; const H = r.outdoor ? 6.5 : r.h;
    pb.bb(r.floor, x0, -0.3, z0, x1, 0, z1);
    if (!r.outdoor) pb.bb(r.ceil, x0, r.h, z0, x1, r.h + 0.3, z1);
    // baseboard (plasticDark / metalDark trim) is generated per wall piece below
    const sides: Array<{ side: 'N' | 'S' | 'W' | 'E' }> = [{ side: 'N' }, { side: 'S' }, { side: 'W' }, { side: 'E' }];
    for (const { side } of sides) {
      const horiz = side === 'N' || side === 'S';
      const line = side === 'N' ? r.z0 : side === 'S' ? r.z1 : side === 'W' ? r.x0 : r.x1;
      const a0 = horiz ? r.x0 + HT : r.z0, a1 = horiz ? r.x1 - HT : r.z1;
      const ops = this.def.doors.filter((d) => d.wall === (horiz ? 'h' : 'v') && d.c === line && d.at - d.w / 2 >= (horiz ? r.x0 : r.z0) && d.at + d.w / 2 <= (horiz ? r.x1 : r.z1)).sort((a, b) => a.at - b.at);
      let cur = a0;
      const slab = (lo: number, hi: number, y0: number, y1: number, solid = true, mat = r.wall, occ = true, tag: Collider['tag'] = 'wall') => {
        if (hi - lo < 1e-3 || y1 - y0 < 1e-3) return;
        let mn: [number, number, number], mx: [number, number, number];
        if (horiz) { const za = side === 'N' ? r.z0 : r.z1 - HT, zb = za + HT; mn = [lo, y0, za]; mx = [hi, y1, zb]; } else { const xa = side === 'W' ? r.x0 : r.x1 - HT, xb = xa + HT; mn = [xa, y0, lo]; mx = [xb, y1, hi]; }
        pb.bb(mat, mn[0], mn[1], mn[2], mx[0], mx[1], mx[2]); this.collision.box(mn, mx, tag, solid, occ);
      };
      for (const d of ops) {
        const lo = d.at - d.w / 2, hi = d.at + d.w / 2; slab(cur, lo, 0, H);
        const head = d.kind === 'window' ? 2.2 : d.kind === 'open' ? Math.min(3.0, H - 0.2) : d.kind === 'hatch' ? 1.6 : (d.h ?? (d.kind === 'blast' || d.kind === 'elevator' ? 2.4 : WORLD.doorH));
        const sill = d.kind === 'window' ? 0.9 : 0; if (sill > 0) slab(lo, hi, 0, sill);
        if (d.kind === 'hatch') { slab(lo, hi, 0, 0.0); }
        slab(lo, hi, head, H);
        if (d.kind === 'window') { // glass pane (solid but see-through)
          const mid = (horiz ? (side === 'N' ? r.z0 + HT : r.z1 - HT) : (side === 'W' ? r.x0 + HT : r.x1 - HT));
          const glassInset = 0.08, glassVerticalInset = 0.06; const gLo = lo + glassInset, gHi = hi - glassInset, gBottom = sill + glassVerticalInset, gTop = head - glassVerticalInset;
          const mn: [number, number, number] = horiz ? [gLo, gBottom, mid - 0.012] : [mid - 0.012, gBottom, gLo]; const mx: [number, number, number] = horiz ? [gHi, gTop, mid + 0.012] : [mid + 0.012, gTop, gHi];
          this.collision.box(mn, mx, 'glass', true, false);
        }
        cur = hi;
      }
      slab(cur, a1, 0, H);
    }
  }

  private buildDoorFrame(d: DoorDef, pbs: Map<string, PropBuilder>) {
    const rs = this.doorRooms.get(d.id) ?? []; if (!rs.length) return; const pb = pbs.get(rs[0].id)!; pb.base(0, 0, 0, 0);
    const horiz = d.wall === 'h'; const head = d.kind === 'window' ? 2.2 : d.kind === 'open' ? Math.min(3.0, rs[0].h - 0.2) : d.kind === 'hatch' ? 1.6 : (d.h ?? (d.kind === 'blast' || d.kind === 'elevator' ? 2.4 : WORLD.doorH));
    const lo = d.at - d.w / 2, hi = d.at + d.w / 2; const fw = 0.1, th = T + 0.04, hh = T / 2 + 0.02; const sill = d.kind === 'window' ? 0.9 : 0;
    const frameMat = d.kind === 'blast' || d.kind === 'elevator' ? 'metalDark' : d.kind === 'open' ? 'metalPaint' : 'metalPaint';
    const B = (a0: number, a1: number, y0: number, y1: number) => { if (horiz) pb.bb(frameMat, a0, y0, d.c - hh, a1, y1, d.c + hh); else pb.bb(frameMat, d.c - hh, y0, a0, d.c + hh, y1, a1); };
    if (d.kind !== 'open') { B(lo - fw, lo, sill, head + fw); B(hi, hi + fw, sill, head + fw); B(lo - fw, hi + fw, head, head + fw); if (sill > 0) B(lo - fw, hi + fw, sill - fw, sill); }
    else { B(lo - 0.15, lo, 0, head + 0.15); B(hi, hi + 0.15, 0, head + 0.15); B(lo - 0.15, hi + 0.15, head, head + 0.15); }
    void th;
    // threshold plate across the wall gap (keeps floor continuous)
    if (d.kind !== 'window') {
      const fm = rs[0].floor; if (horiz) pb.bb(fm, lo, -0.3, d.c - HT, hi, 0, d.c + HT); else pb.bb(fm, d.c - HT, -0.3, lo, d.c + HT, 0, hi);
      if (d.kind === 'blast' || d.kind === 'slide' || d.kind === 'elevator') { if (horiz) pb.bb('steel', lo, 0, d.c - 0.06, hi, 0.012, d.c + 0.06); else pb.bb('steel', d.c - 0.06, 0, lo, d.c + 0.06, 0.012, hi); }
    }
    if (d.kind === 'window') { // inset glass pane, separated from the metal frame on every side
      const mid = d.c, gLo = lo + 0.08, gHi = hi - 0.08, gBottom = sill + 0.06, gTop = head - 0.06;
      if (horiz) pb.bb('glass', gLo, gBottom, mid - 0.012, gHi, gTop, mid + 0.012);
      else pb.bb('glass', mid - 0.012, gBottom, gLo, mid + 0.012, gTop, gHi);
    }
  }

  private buildCeilingDetails(pbs: Map<string, PropBuilder>) {
    for (const r of this.def.rooms) {
      if (r.outdoor) continue; const pb = pbs.get(r.id)!; pb.base(0, 0, 0, 0);
      const w = r.x1 - r.x0, d = r.z1 - r.z0; const alongX = w >= d; const len = alongX ? w : d; const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; const wid = alongX ? d : w;
      if (r.pipes) {
        const off = Math.min(wid / 2 - 0.5, 1.2);
        for (const s of [-1, 1]) {
          const py = r.h - 0.28 - (s > 0 ? 0.0 : 0.08), rad = s > 0 ? 0.08 : 0.06; const mat = s > 0 ? 'rustM' : 'steel';
          if (alongX) { pb.cyl(mat, cx, py, cz + s * off, rad, rad, len - 0.6, 10, 'x'); } else { pb.cyl(mat, cx + s * off, py, cz, rad, rad, len - 0.6, 10, 'z'); }
          for (let t = -len / 2 + 1; t < len / 2 - 0.6; t += 2.4) { if (alongX) pb.bb('metalDark', cx + t - 0.03, py + rad, cz + s * off - 0.04, cx + t + 0.03, r.h, cz + s * off + 0.04); else pb.bb('metalDark', cx + s * off - 0.04, py + rad, cz + t - 0.03, cx + s * off + 0.04, r.h, cz + t + 0.03); }
        }
        if (alongX) pb.bb('metalDark', cx - len / 2 + 0.4, r.h - 0.16, cz - 0.2, cx + len / 2 - 0.4, r.h - 0.12, cz + 0.2); else pb.bb('metalDark', cx - 0.2, r.h - 0.16, cz - len / 2 + 0.4, cx + 0.2, r.h - 0.12, cz + len / 2 - 0.4);
      }
      if (r.h >= 4.5) { // girders / duct work for big halls
        const step = r.h >= 8 ? 6 : 4;
        for (let t = step / 2; t < len; t += step) {
          const p = (alongX ? r.x0 : r.z0) + t; const yb = r.h - 0.55;
          if (alongX) { pb.bb('metalDark', p - 0.12, yb, r.z0 + HT, p + 0.12, yb + 0.4, r.z1 - HT); pb.bb('metalPaint', p - 0.3, yb + 0.4, r.z0 + HT, p + 0.3, yb + 0.46, r.z1 - HT); } else { pb.bb('metalDark', r.x0 + HT, yb, p - 0.12, r.x1 - HT, yb + 0.4, p + 0.12); pb.bb('metalPaint', r.x0 + HT, yb + 0.4, p - 0.3, r.x1 - HT, yb + 0.46, p + 0.3); }
        }
        if (alongX) pb.bb('metalPaint', r.x0 + 0.5, r.h - 1.5, cz - 0.4, r.x1 - 0.5, r.h - 0.95, cz + 0.4); else pb.bb('metalPaint', cx - 0.4, r.h - 1.5, r.z0 + 0.5, cx + 0.4, r.h - 0.95, r.z1 - 0.5);
      }
    }
  }

  private decalMat(kind: string, text: string) {
    const k = kind + '|' + text; let m = this.decalMats.get(k);
    if (!m) { m = new THREE.MeshStandardMaterial({ map: decalTexture(kind, text), transparent: true, depthWrite: false, roughness: 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); this.decalMats.set(k, m); }
    return m;
  }
  private buildDecals() {
    for (const d of this.def.decals) {
      const r = this.roomMap.get(d.room)!; const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), this.decalMat(d.kind, d.text ?? '')); this.geoms.push(m.geometry);
      const o = 0.012;
      if (d.surf === 'floor') { m.rotation.x = -Math.PI / 2; m.rotation.z = d.rot ?? 0; m.position.set(d.a, o, d.b); }
      else if (d.surf === 'N') { m.position.set(d.a, d.b, r.z0 + HT + o); }
      else if (d.surf === 'S') { m.rotation.y = Math.PI; m.position.set(d.a, d.b, r.z1 - HT - o); }
      else if (d.surf === 'W') { m.rotation.y = Math.PI / 2; m.position.set(r.x0 + HT + o, d.b, d.a); }
      else if (d.surf === 'E') { m.rotation.y = -Math.PI / 2; m.position.set(r.x1 - HT - o, d.b, d.a); }
      m.receiveShadow = true; m.renderOrder = 2; this.roomGroups.get(d.room)!.add(m);
    }
  }

  /* ---------------- interactable visuals ---------------- */
  private cardMats: Record<string, THREE.Material> = {};
  private glintTex = softDot();
  private buildInteractVisuals() {
    const std = (c: number, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
    const colors: Record<string, number> = { card1: 0x3c9a52, card2: 0x2f6fb8, card3: 0xd98a1c, card4: 0xb4262a, key: 0xc9a227 };
    for (const k of Object.keys(colors)) this.cardMats[k] = std(colors[k], 0.4, 0.1);
    for (const it of this.def.interacts) {
      const room = this.roomMap.get(it.room)!;
      if (it.type === 'container') this.makeContainer(it, room);
      else if (it.type === 'pickup' || it.type === 'doc') this.makePickup(it);
      else if (it.type === 'lever' || it.type === 'button') this.makeSwitch(it, room);
    }
  }
  private makePickup(it: InteractDef) {
    const g = new THREE.Group(); const v = it.type === 'doc' ? 'doc' : (it.visual ?? 'battery');
    const S = (c: number, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); this.geoms.push(geo); return m; };
    if (v.startsWith('card')) { add(new THREE.BoxGeometry(0.086, 0.004, 0.054), this.cardMats[v], 0, 0.002, 0); add(new THREE.BoxGeometry(0.086, 0.0045, 0.012), S(0x111111), 0, 0.002, -0.015); add(new THREE.BoxGeometry(0.014, 0.005, 0.011), S(0xd4af37, 0.3, 1), -0.025, 0.002, 0.008); g.rotation.y = 0.5; }
    else if (v === 'battery') { add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.05, 12), S(0x1b1b1b, 0.4, 0.5), 0, 0.0125, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.0128, 0.0128, 0.03, 12), S(0xe0711b, 0.5), 0, 0.0125, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8), S(0xbbbbbb, 0.2, 1), 0.027, 0.0125, 0, 0, 0, Math.PI / 2); g.rotation.y = Math.random() * 3; }
    else if (v === 'fuse') { add(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xcfd8d4, transparent: true, opacity: 0.5, roughness: 0.1 }), 0, 0.02, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 12), S(0xb08d57, 0.3, 1), 0.06, 0.02, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 12), S(0xb08d57, 0.3, 1), -0.06, 0.02, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.002, 0.002, 0.1, 4), S(0xffd27a, 0.3, 1), 0, 0.02, 0, 0, 0, Math.PI / 2); g.rotation.y = 0.4; }
    else if (v === 'radio') { add(new THREE.BoxGeometry(0.06, 0.16, 0.035), S(0x15171a, 0.5), 0, 0.018, 0, Math.PI / 2, 0, 0); add(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 4), S(0x222222), 0.02, 0.01, -0.08, Math.PI / 2, 0, 0); add(new THREE.BoxGeometry(0.03, 0.006, 0.018), S(0x38d070, 0.3), 0, 0.037, -0.03); g.rotation.y = 0.8; }
    else if (v === 'map') { add(new THREE.BoxGeometry(0.2, 0.012, 0.14), S(0xcbbf9a, 0.9), 0, 0.006, 0); add(new THREE.BoxGeometry(0.2, 0.002, 0.004), S(0x666666), 0, 0.013, 0); g.rotation.y = 0.3; }
    else if (v === 'key') { add(new THREE.TorusGeometry(0.014, 0.004, 6, 14), S(0xc9a227, 0.3, 1), 0, 0.006, 0, Math.PI / 2, 0, 0); add(new THREE.BoxGeometry(0.07, 0.006, 0.01), S(0xc9a227, 0.3, 1), 0.04, 0.003, 0); add(new THREE.BoxGeometry(0.012, 0.006, 0.016), S(0xc9a227, 0.3, 1), 0.065, 0.003, 0.008); }
    else if (v === 'crowbar') { add(new THREE.CylinderGeometry(0.009, 0.009, 0.6, 8), S(0x30343a, 0.45, 0.8), 0, 0.01, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 8), S(0x30343a, 0.45, 0.8), 0.29, 0.03, 0, 0, 0, 0.5); add(new THREE.BoxGeometry(0.05, 0.004, 0.03), S(0x30343a, 0.45, 0.8), -0.3, 0.012, 0); g.rotation.y = -0.3; }
    else { // document
      add(new THREE.BoxGeometry(0.21, 0.004, 0.297), S(0xd9d3bf, 0.9), 0, 0.002, 0); add(new THREE.BoxGeometry(0.19, 0.0045, 0.012), S(0x30363f, 0.9), 0, 0.002, -0.1); add(new THREE.BoxGeometry(0.15, 0.0045, 0.006), S(0x40454f, 0.9), 0, 0.002, -0.05); add(new THREE.BoxGeometry(0.15, 0.0045, 0.006), S(0x40454f, 0.9), 0, 0.002, -0.02);
      g.rotation.y = (it.x * 7.3 + it.z * 3.1) % 3; if (it.y > 1.2) { g.rotation.x = -Math.PI / 2; g.rotation.y = 0; }
    }
    g.position.set(it.x, it.y, it.z); this.group.add(g); this.pickups.set(it.id, g);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glintTex, color: v === 'doc' ? 0xfff2d0 : 0xffe0a0, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(0.07); s.position.set(it.x, it.y + 0.04, it.z); s.userData.phase = Math.random() * 6; this.group.add(s); this.glints.push(s); g.userData.glint = s;
  }
  private makeContainer(it: InteractDef, _room: RoomDef) {
    const kind = it.visual ?? 'locker'; const [w, d, h] = CONTAINER_DIMS[kind]; const r = it.r ?? 0;
    const root = new THREE.Group(); root.position.set(it.x, it.y, it.z); root.rotation.y = ang(r);
    const metal = this.mats.get(kind === 'safe' ? 'metalDark' : 'metalPaint'); const dark = this.mats.get('metalDark');
    const B = (mat: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, parent: THREE.Object3D = root) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); this.geoms.push(m.geometry); return m; };
    const t = 0.02; B(metal, w, h, t, 0, h / 2, -d / 2 + t / 2); B(metal, t, h, d, -w / 2 + t / 2, h / 2, 0); B(metal, t, h, d, w / 2 - t / 2, h / 2, 0); B(metal, w, t, d, 0, h - t / 2, 0); B(metal, w, t, d, 0, t / 2, 0);
    if (kind !== 'safe') B(metal, w - 0.04, 0.015, d - 0.04, 0, h * 0.62, 0);
    const pivot = new THREE.Group(); pivot.position.set(-w / 2 + t, 0, d / 2 - t / 2); root.add(pivot);
    const dm = kind === 'medcab' ? this.mats.get('glass') : metal; const dw = w - 2 * t - 0.004;
    B(dm, dw, h - 0.04, t, dw / 2, h / 2, 0, pivot);
    if (kind === 'safe') { B(dark, dw - 0.1, h - 0.14, 0.04, dw / 2, h / 2, 0.02, pivot); B(this.mats.get('steel'), 0.05, 0.05, 0.03, dw - 0.1, h / 2, 0.05, pivot); B(this.mats.get('emissiveRed'), 0.08, 0.025, 0.01, dw * 0.35, h * 0.72, 0.045, pivot); }
    else { for (let i = 0; i < 4; i++) B(dark, dw * 0.6, 0.012, 0.004, dw / 2, h * 0.82 + i * 0.03, t / 2 + 0.001, pivot); B(this.mats.get('steel'), 0.02, 0.1, 0.02, dw - 0.05, h * 0.55, 0.03, pivot); }
    if (it.y === 0 || kind !== 'safe') this.collision.box([it.x - (r % 2 ? d : w) / 2, it.y, it.z - (r % 2 ? w : d) / 2], [it.x + (r % 2 ? d : w) / 2, it.y + h, it.z + (r % 2 ? w : d) / 2], 'prop', true, true);
    this.group.add(root); this.containers.set(it.id, { id: it.id, pivot, open: 0, target: 0, dir: -1 });
  }
  private makeSwitch(it: InteractDef, room: RoomDef) {
    const g = new THREE.Group(); const dark = this.mats.get('metalDark'); const plate = this.mats.get('metalPaint');
    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); this.geoms.push(geo); return m; };
    mk(new THREE.BoxGeometry(it.type === 'lever' ? 0.22 : 0.16, it.type === 'lever' ? 0.34 : 0.16, 0.04), plate, 0, 0, 0.02);
    const vis: SwitchVis = { id: it.id, group: g };
    if (it.type === 'lever') {
      const hp = new THREE.Group(); hp.position.set(0, 0, 0.05); g.add(hp); const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), this.mats.get('steel')); stick.position.y = 0.11; hp.add(stick); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), this.mats.get('redM')); knob.position.y = 0.23; hp.add(knob); hp.rotation.x = 0.7; vis.handle = hp;
      mk(new THREE.BoxGeometry(0.05, 0.28, 0.02), dark, 0, 0, 0.045);
    } else { vis.led = mk(new THREE.BoxGeometry(0.05, 0.05, 0.02), this.mats.get('emissiveRed'), 0, 0, 0.05); mk(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), dark, 0, 0, 0.05).rotation.x = Math.PI / 2; vis.led.position.z = 0.062; }
    // orient to nearest wall
    const dN = it.z - room.z0, dS = room.z1 - it.z, dW = it.x - room.x0, dE = room.x1 - it.x; const m = Math.min(dN, dS, dW, dE);
    let ry = 0; if (m === dN) ry = 0; else if (m === dS) ry = Math.PI; else if (m === dW) ry = Math.PI / 2; else ry = -Math.PI / 2;
    g.position.set(it.x, it.y, it.z); g.rotation.y = ry; this.group.add(g); this.switches.set(it.id, vis);
  }

  activateDyn(key: string) {
    const e = this.dyn.get(key); if (!e || e.active) return; e.active = true;
    e.objs.forEach((o) => (o.visible = true)); e.cols.forEach((c) => { c.enabled = true; this.nav.blockRect(c.minX, c.minZ, c.maxX, c.maxZ, 0.3); });
  }
  deactivateDyn(key: string) { const e = this.dyn.get(key); if (!e) return; e.active = false; e.objs.forEach((o) => (o.visible = false)); e.cols.forEach((c) => (c.enabled = false)); }

  update(t: number) { for (const s of this.glints) { if (!s.parent) continue; s.material.opacity = 0.25 + 0.3 * Math.abs(Math.sin(t * 1.6 + s.userData.phase)); } }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material && !Array.isArray(m.material) && (m.material as THREE.Material).userData?.own) (m.material as THREE.Material).dispose(); });
    this.geoms.forEach((g) => g.dispose()); this.decalMats.forEach((m) => m.dispose()); this.glintTex.dispose(); this.collision.clear(); this.group.removeFromParent();
  }
}
export { mergeGeometries };
