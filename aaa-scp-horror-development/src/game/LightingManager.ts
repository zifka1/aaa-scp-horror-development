import * as THREE from 'three';
import type { Circuit, Flicker, LightDef } from './types';
import type { LevelManager } from './LevelManager';
import type { MaterialLibrary } from './materials';
import type { QualityProfile } from './config';
import { softDot } from './textures';
import { rand } from './state';

export class PowerSystem {
  circuits: Record<Circuit, boolean> = { emerg: true, main: true, backup: false };
  on(c: Circuit) { return this.circuits[c]; }
  set(c: Circuit, v: boolean) { this.circuits[c] = v; }
  reset() { this.circuits = { emerg: true, main: true, backup: false }; }
}

const KIND = {
  fluo: { color: 0xdfe9ff, intensity: 22, range: 10 }, emerg: { color: 0xffa23a, intensity: 9, range: 7.5 }, red: { color: 0xff2a14, intensity: 7, range: 7 },
  lamp: { color: 0xffd7a0, intensity: 5, range: 5 }, floor: { color: 0xffffff, intensity: 5, range: 5 }, flood: { color: 0xeaf1ff, intensity: 140, range: 34 },
};

class Fixture {
  pos = new THREE.Vector3(); level = 1; target = 1; t = Math.random() * 20; burst = 0; nextEv = rand(1, 6); startup = 0; forcedOff = 0; killed = false; spark = 0;
  color = new THREE.Color(); base: number; range: number; roomId: string; mat?: THREE.MeshBasicMaterial; glow?: THREE.Sprite; pool?: THREE.Mesh; poolMat?: THREE.MeshBasicMaterial; assigned = false; baseColor = new THREE.Color(); phase = Math.random() * 6;
  constructor(public def: LightDef, public id: number) { const k = KIND[def.kind]; this.base = def.intensity ?? k.intensity; this.range = def.range ?? k.range; this.roomId = def.room; this.color.set(def.color ?? k.color); this.baseColor.copy(this.color); }
  get dead() { return !!this.def.dead || this.killed; }
}

/** Fixture meshes, flicker state machines, pooled dynamic lights with fade, illuminance queries. */
export class LightingManager {
  fixtures: Fixture[] = []; private pool: THREE.PointLight[] = []; private poolFor: (Fixture | null)[] = []; private poolFade: number[] = [];
  group = new THREE.Group(); private scoreT = 0; private visRooms = new Set<string>(); blackout = 0; global = 1;
  onSpark?: (pos: THREE.Vector3) => void; onBuzz?: (pos: THREE.Vector3) => void; private dot = softDot(); private geoms: THREE.BufferGeometry[] = [];

  constructor(level: LevelManager, _mats: MaterialLibrary, private power: PowerSystem, private q: QualityProfile, scene: THREE.Scene) {
    scene.add(this.group);
    const house = new THREE.MeshStandardMaterial({ color: 0x2c3033, roughness: 0.5, metalness: 0.8 });
    level.def.lights.forEach((def, i) => {
      const f = new Fixture(def, i); const r = level.roomMap.get(def.room)!; const y = def.y ?? (r.outdoor ? 4.2 : r.h - 0.12); f.pos.set(def.x, y, def.z); this.fixtures.push(f);
      const g = new THREE.Group(); g.position.copy(f.pos);
      if (def.kind === 'fluo') {
        const hg = new THREE.BoxGeometry(1.25, 0.07, 0.24); const h = new THREE.Mesh(hg, house); h.position.y = 0.01; g.add(h); this.geoms.push(hg);
        const tg = new THREE.BoxGeometry(1.12, 0.035, 0.14); f.mat = new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }); const t = new THREE.Mesh(tg, f.mat); t.position.y = -0.03; g.add(t); this.geoms.push(tg);
        if (r.h > 6) g.position.y = f.pos.y; if (!def.y || def.y > r.h - 0.5) g.rotation.y = def.r ?? 0;
        if (r.h > 6) { const cg = new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4); const c = new THREE.Mesh(cg, house); c.position.y = 0.34; g.add(c); this.geoms.push(cg); }
      } else if (def.kind === 'emerg' || def.kind === 'red') {
        const bg = new THREE.CylinderGeometry(0.1, 0.12, 0.06, 12); const b = new THREE.Mesh(bg, house); g.add(b); this.geoms.push(bg);
        const sg = new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); sg.scale(1, 1.1, 1); f.mat = new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }); const s = new THREE.Mesh(sg, f.mat); s.rotation.x = Math.PI; s.position.y = -0.03; g.add(s); this.geoms.push(sg);
        const rg = new THREE.TorusGeometry(0.1, 0.006, 4, 12); const cage = new THREE.Mesh(rg, house); cage.rotation.x = Math.PI / 2; cage.position.y = -0.1; g.add(cage); this.geoms.push(rg);
        const cg = new THREE.CylinderGeometry(0.004, 0.004, 0.1, 3); for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(cg, house); const a = k * Math.PI / 2; c.position.set(Math.cos(a) * 0.1, -0.06, Math.sin(a) * 0.1); g.add(c); } this.geoms.push(cg);
      }
      if (def.kind !== 'lamp' && def.kind !== 'flood') this.group.add(g);
      // glow sprite
      const sm = new THREE.SpriteMaterial({ map: this.dot, color: f.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
      f.glow = new THREE.Sprite(sm); f.glow.position.copy(f.pos).add(new THREE.Vector3(0, -0.15, 0)); f.glow.scale.setScalar(def.kind === 'fluo' ? 1.9 : 1.1); this.group.add(f.glow);
      // light pool on the floor (cheap "light spill" for fixtures that have no real light assigned)
      if (def.kind !== 'lamp') {
        const i0 = { x0: r.x0 + 0.2, x1: r.x1 - 0.2, z0: r.z0 + 0.2, z1: r.z1 - 0.2 }; const hx = Math.min(f.range * 0.7, def.x - i0.x0, i0.x1 - def.x), hz = Math.min(f.range * 0.7, def.z - i0.z0, i0.z1 - def.z);
        const pg = new THREE.PlaneGeometry(Math.max(0.8, hx * 2), Math.max(0.8, hz * 2)); f.poolMat = new THREE.MeshBasicMaterial({ map: this.dot, color: f.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: true, fog: true });
        f.pool = new THREE.Mesh(pg, f.poolMat); f.pool.rotation.x = -Math.PI / 2; f.pool.position.set((def.x + (hx - Math.min(f.range * 0.7, def.x - i0.x0)) * 0 ), 0.02, def.z); f.pool.renderOrder = 3; this.group.add(f.pool); this.geoms.push(pg);
      }
    });
    for (let i = 0; i < q.maxLights; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); l.castShadow = i < q.pointShadows; if (l.castShadow) { l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.002; l.shadow.radius = 3; l.shadow.camera.near = 0.15; } scene.add(l); this.pool.push(l); this.poolFor.push(null); this.poolFade.push(0); }
  }

  /** rooms whose light may reach the player: the current room + neighbours across open doors / windows */
  setVisibleRooms(s: Set<string>) { this.visRooms = s; }

  private patternLevel(f: Fixture, dt: number): number {
    const m: Flicker = f.def.flicker ?? 'none'; f.t += dt;
    if (f.spark > 0) { f.spark -= dt; return 1.8; }
    if (m === 'none') return 1;
    if (m === 'strobe') return f.def.kind === 'red' ? 0.12 + 0.88 * Math.max(0, Math.sin(f.t * 5 + f.phase)) ** 2 : (Math.sin(f.t * 9) > 0 ? 1 : 0.1);
    f.nextEv -= dt;
    if (m === 'slight') { if (f.nextEv <= 0) { f.burst = rand(0.05, 0.18); f.nextEv = rand(3, 9); } if (f.burst > 0) { f.burst -= dt; return 0.35 + Math.random() * 0.3; } return 1; }
    if (m === 'unstable') { if (f.nextEv <= 0) { f.burst = rand(0.3, 1.1); f.nextEv = rand(1.5, 5); if (Math.random() < 0.35) { f.spark = 0.06; this.onSpark?.(f.pos); } } if (f.burst > 0) { f.burst -= dt; return Math.random() < 0.5 ? 0 : 0.4 + Math.random() * 0.8; } return 1; }
    // dying
    if (f.nextEv <= 0) { f.burst = rand(0.15, 1.8); f.nextEv = rand(0.8, 4); } if (f.burst > 0) { f.burst -= dt; return Math.random() < 0.7 ? 0 : 0.5; }
    return 0.55 + 0.35 * Math.sin(f.t * 41) * Math.random();
  }

  update(dt: number, t: number, player: THREE.Vector3, playerRoom: string | undefined, camPos: THREE.Vector3) {
    void playerRoom;
    const bo = this.blackout > 0 ? (this.blackout -= dt, 0) : 1;
    for (const f of this.fixtures) {
      const on = this.power.on(f.def.circuit) && !f.dead && f.forcedOff <= 0;
      if (f.forcedOff > 0) f.forcedOff -= dt;
      let lv = 0; if (on) { lv = this.patternLevel(f, dt); if (f.startup > 0) { f.startup -= dt; lv *= Math.random() < 0.5 + (1 - f.startup / 2.5) * 0.5 ? 1 : 0.1; } }
      f.target = lv * bo * this.global; f.level += (f.target - f.level) * Math.min(1, dt * (f.target > f.level ? 40 : 60));
      if (f.def.kind === 'red' && on && f.def.flicker !== 'strobe') f.target *= 0.45 + 0.55 * Math.max(0, Math.sin(t * 3 + f.phase)) ** 2;
      const d2 = f.pos.distanceToSquared(camPos); const vis = d2 < (this.q.drawDistance * 0.8) ** 2;
      if (f.mat) { f.mat.visible = vis; f.mat.color.copy(f.baseColor).multiplyScalar(f.level > 0.02 ? 0.4 + f.level * 2.2 : 0.012); if (f.dead && !this.power.on(f.def.circuit)) f.mat.color.setScalar(0.01); }
      if (f.glow) { f.glow.visible = vis && f.level > 0.03; const near = Math.min(1, Math.max(0, (Math.sqrt(d2) - 1.2) / 2.5)); (f.glow.material as THREE.SpriteMaterial).opacity = Math.min(0.55, f.level * 0.28 * near * (f.def.kind === 'fluo' ? 1 : 0.9)); }
      if (f.pool) { f.pool.visible = vis && f.level > 0.03 && !f.assigned && d2 < 60 * 60; if (f.pool.visible) f.poolMat!.opacity = Math.min(0.5, f.level * 0.16 * Math.min(1, f.base / 18)); }
      f.assigned = false; if (f.def.flicker === 'dying' && on && f.level > 0.1 && Math.random() < dt * 0.4) this.onBuzz?.(f.pos);
    }
    // choose pooled lights
    this.scoreT -= dt;
    if (this.scoreT <= 0) {
      this.scoreT = 0.15; const cand: Array<{ f: Fixture; s: number }> = [];
      for (const f of this.fixtures) { if (f.level < 0.05 && f.target < 0.05) continue; if (!this.visRooms.has(f.roomId)) continue; const d2 = f.pos.distanceToSquared(player); if (d2 > (f.range + 8) ** 2) continue; cand.push({ f, s: f.base / (d2 + 4) }); }
      cand.sort((a, b) => b.s - a.s); const chosen = cand.slice(0, this.pool.length).map((c) => c.f);
      const taken = new Set<Fixture>(); const free: number[] = [];
      this.pool.forEach((_, i) => { const cur = this.poolFor[i]; if (cur && chosen.includes(cur)) taken.add(cur); else free.push(i); });
      for (const f of chosen) { if (taken.has(f)) continue; const i = free.shift(); if (i === undefined) break; this.poolFor[i] = f; this.poolFade[i] = 0; taken.add(f); }
      for (const i of free) this.poolFor[i] = null;
    }
    this.pool.forEach((l, i) => {
      const f = this.poolFor[i]; if (!f) { l.intensity += (0 - l.intensity) * Math.min(1, dt * 10); if (l.intensity < 0.01) l.visible = false; return; }
      f.assigned = true; this.poolFade[i] = Math.min(1, this.poolFade[i] + dt * 3); l.visible = true; l.position.copy(f.pos); l.position.y -= 0.2; l.color.copy(f.color); l.distance = f.range * 1.5; const k = f.def.kind;
      const targ = f.base * f.level * (k === 'fluo' ? 1.0 : 1.0) * this.poolFade[i]; l.intensity = targ;
    });
  }

  /** approximate light level at point (for visibility + auto exposure) */
  illuminance(p: THREE.Vector3): number {
    let e = 0.01; for (const f of this.fixtures) { if (f.level < 0.05) continue; const d2 = f.pos.distanceToSquared(p); if (d2 > f.range * f.range * 1.4) continue; if (!this.visRooms.has(f.roomId) && d2 > 25) continue; e += f.base * f.level / (d2 + 1); } return e;
  }
  /** events */
  flickerRoom(roomId: string, secs: number) { for (const f of this.fixtures) if (f.roomId === roomId) { f.forcedOff = secs; } }
  killNear(p: THREE.Vector3, radius: number, permanent = true) { for (const f of this.fixtures) if (f.pos.distanceTo(p) < radius && !f.dead) { if (permanent) f.killed = true; f.forcedOff = 3; f.spark = 0.1; this.onSpark?.(f.pos); } }
  nearestFixture(p: THREE.Vector3, radius: number) { let best: Fixture | null = null, bd = radius; for (const f of this.fixtures) { if (f.dead) continue; const d = f.pos.distanceTo(p); if (d < bd) { bd = d; best = f; } } return best; }
  powerUpCircuit(c: Circuit) { for (const f of this.fixtures) if (f.def.circuit === c) f.startup = 2.5; }
  flickerNear(p: THREE.Vector3, radius: number, secs: number) { for (const f of this.fixtures) if (f.pos.distanceTo(p) < radius) f.forcedOff = secs * rand(0.5, 1); }
  dispose() { this.group.removeFromParent(); this.pool.forEach((l) => l.removeFromParent()); this.geoms.forEach((g) => g.dispose()); this.fixtures.forEach((f) => { f.mat?.dispose(); (f.glow?.material as THREE.Material | undefined)?.dispose(); f.poolMat?.dispose(); }); this.dot.dispose(); }
}
