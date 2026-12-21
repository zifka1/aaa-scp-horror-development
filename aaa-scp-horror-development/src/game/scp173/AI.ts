import * as THREE from 'three';
import type { NavGrid } from '../NavGrid';
import type { CollisionWorld } from '../Collision';
import type { SCP173Model } from './Model';
import type { SCP173Visibility } from './Visibility';
import { angleDiff, lerp, rand } from '../state';

export type S173 = 'HIDDEN' | 'OBSERVED' | 'WAITING' | 'MOVING' | 'STALKING' | 'PURSUING' | 'ATTACKING' | 'SEARCHING';

export interface AICtx { dt: number; player: THREE.Vector3; camera: THREE.Camera; eyesOpen: boolean; terminalOpen: boolean; cctv: THREE.Camera | null; time: number; playerSpeed: number; }
export interface AIHooks { scrape: (p: THREE.Vector3, dist: number, burst: number) => void; step: (p: THREE.Vector3, dist: number) => void; stop: (p: THREE.Vector3) => void; attack: (p: THREE.Vector3) => void; seen: () => void; }

/**
 * SCP-173AI — a rule-bound predator. It never moves while observed (see SCP173Visibility). When unobserved it advances in
 * short violent bursts (9–12 m/s, dash up to 16 m/s during blinks), following a real A* path over the nav grid so it respects
 * walls, props and closed doors (it cannot open doors). Aggression scales with story chapter.
 */
export class SCP173AI {
  state: S173 = 'HIDDEN'; active = false; aggression = 0; hold = 0; speedMul = 1; mercy = true;
  x = 0; z = 0; yaw = 0; private path: { x: number; z: number }[] = []; private pathT = 0; private pathLen = 0; private reached = true;
  private phase: 'burst' | 'pause' = 'pause'; private phaseT = 0; private unobsT = 0; private obsT = 0; private moving = false; private settleT = 99; private settleA = 0; private waitT = 0;
  private attackT = -1; private everSeen = false; private blinkTravel = 0; private wasOpp = false; private scrapeT = 0; private stepT = 0; distance = 99; lastVis = { observed: false, visibleSamples: 0 };
  frozenByTerminal = false; killer = false;

  constructor(public model: SCP173Model, private nav: NavGrid, private world: CollisionWorld, private vis: SCP173Visibility, private doorOpen: (i: number) => boolean, private hooks: AIHooks) {
    this.model.group.visible = false;
  }

  spawn(x: number, z: number, faceX?: number, faceZ?: number) {
    this.x = x; this.z = z; this.active = true; this.state = 'WAITING'; this.path = []; this.attackT = -1; this.stepT = 0; this.phase = 'pause'; this.phaseT = 0.5; this.model.group.visible = true; this.killer = false;
    if (faceX !== undefined) this.yaw = Math.atan2(faceX - x, faceZ! - z); this.sync(); this.model.body.rotation.set(0, 0, 0); this.model.body.position.set(0, 0, 0);
  }
  despawn() { this.active = false; this.state = 'HIDDEN'; this.model.group.visible = false; }
  /** event-driven repositioning; unless forced it only succeeds when the new spot is unobserved */
  place(x: number, z: number, camera: THREE.Camera, eyesOpen: boolean, force = false): boolean {
    const ox = this.x, oz = this.z; this.x = x; this.z = z; this.sync();
    if (!force) { const v = this.vis.evaluate(camera, this.model.group, this.model.samples, eyesOpen); if (v.observed) { this.x = ox; this.z = oz; this.sync(); return false; } }
    this.path = []; this.model.group.visible = true; this.active = true; if (this.state === 'HIDDEN') this.state = 'WAITING'; return true;
  }
  face(px: number, pz: number, jitter = 0) { this.yaw = Math.atan2(px - this.x, pz - this.z) + (Math.random() - 0.5) * jitter; this.sync(); }
  private sync() { this.model.group.position.set(this.x, 0, this.z); this.model.group.rotation.y = this.yaw; }
  get pos() { return this.model.group.position; }

  private doorFn = (i: number) => this.doorOpen(i);

  update(c: AICtx) {
    if (!this.active) return; const dt = c.dt; const dxp = c.player.x - this.x, dzp = c.player.z - this.z; const dist = Math.hypot(dxp, dzp); this.distance = dist;
    if (this.state === 'ATTACKING') { this.updateAttack(dt, c); return; }
    // --- observation (player camera + optional CCTV feed the player is watching)
    let v = this.vis.evaluate(c.camera, this.model.group, this.model.samples, c.eyesOpen);
    if (!v.observed && c.cctv) v = this.vis.evaluate(c.cctv, this.model.group, this.model.samples, true, 45);
    this.lastVis = v;
    if (v.observed) {
      if (!this.everSeen) { this.everSeen = true; this.hooks.seen(); }
      if (this.moving) { this.moving = false; this.stepT = 0; this.settleT = 0; this.settleA = 0.05 + Math.random() * 0.03; this.hooks.stop(this.pos); }
      this.state = 'OBSERVED'; this.unobsT = 0; this.obsT += dt; this.phase = 'pause'; this.phaseT = rand(0.25, 0.6); this.updateSettle(dt); return;
    }
    this.obsT = 0; this.unobsT += dt; this.updateSettle(dt);
    if (this.hold > 0) { this.hold -= dt; this.state = 'WAITING'; return; }
    // --- attack
    if (dist < 1.2 && !this.world.blocked(this.x, 1.0, this.z, c.player.x, 1.0, c.player.z)) { this.beginAttack(c); return; }
    // --- decide behaviour
    const aggr = this.aggression; const opp = !c.eyesOpen || (c.terminalOpen && !c.cctv);
    if (aggr <= 0) { this.state = 'WAITING'; return; }
    const grace = lerp(1.4, 0.35, aggr); const lookingAway = this.unobsT > grace;
    const minApproach = lerp(10, 3.4, aggr); // it will not close inside this by itself — only blinks / terminals let it
    const farPause = this.pathLen > 42 ? 2.2 : 1;
    if (!opp && this.wasOpp) { this.blinkTravel = 0; } this.wasOpp = opp;
    if (opp) { this.state = 'PURSUING'; this.phase = 'burst'; this.phaseT = 0.2; }
    else if (!lookingAway) { this.state = 'WAITING'; return; }
    else if (dist <= minApproach) { this.state = 'WAITING'; if (this.moving) { this.moving = false; this.stepT = 0; this.hooks.stop(this.pos); } return; }
    else {
      this.phaseT -= dt;
      if (this.phase === 'pause' && this.phaseT <= 0) { this.phase = 'burst'; this.phaseT = rand(0.22, 0.5); this.state = dist < 16 && aggr > 0.5 ? 'PURSUING' : 'STALKING'; this.hooks.scrape(this.pos, dist, this.phaseT); this.scrapeT = 0; }
      else if (this.phase === 'burst' && this.phaseT <= 0) { this.phase = 'pause'; this.phaseT = rand(0.35, 1.0) * (1.55 - aggr) * farPause; if (this.moving) { this.moving = false; this.hooks.stop(this.pos); } }
      if (this.phase === 'pause') { if (this.moving) { this.moving = false; this.stepT = 0; this.hooks.stop(this.pos); } if (this.state !== 'SEARCHING') this.state = 'WAITING'; return; }
    }
    // --- path
    this.pathT -= dt; if (this.pathT <= 0 || (this.path.length === 0)) { this.repath(c.player); this.pathT = 0.4; }
    if (this.path.length === 0) { this.state = 'SEARCHING'; this.waitT += dt; return; }
    if (!this.reached && this.path.length <= 1) { this.state = 'SEARCHING'; return; }
    // --- move
    let speed = lerp(9, 12, aggr) * this.speedMul; if (opp && dist < 9 && aggr > 0.5) speed = 16 * this.speedMul;
    if (opp && this.mercy) { const allow = Math.max(0, dist - 1.0 - (aggr > 0.85 ? 0 : 0.35)); const room = allow - this.blinkTravel; if (room <= 0 && aggr < 0.95) { this.state = 'WAITING'; return; } speed = Math.min(speed, room / Math.max(dt, 1e-3)); }
    if (!this.moving) { this.moving = true; this.stepT = 0.12; if (opp) this.hooks.scrape(this.pos, dist, 0.3); }
    this.stepT += dt;
    if (this.stepT >= 0.30) { this.stepT -= 0.30; this.hooks.step(this.pos, dist); }
    this.scrapeT += dt; if (opp && this.scrapeT > 0.34) { this.scrapeT = 0; this.hooks.scrape(this.pos, dist, 0.3); }
    let step = speed * dt; const sx = this.x, sz = this.z;
    while (step > 0 && this.path.length) {
      const w = this.path[0]; const dx = w.x - this.x, dz = w.z - this.z; const d = Math.hypot(dx, dz);
      if (d <= step) { this.x = w.x; this.z = w.z; step -= d; this.path.shift(); } else { this.x += dx / d * step; this.z += dz / d * step; step = 0; }
      if (d > 0.01) { const ty = Math.atan2(dx, dz); this.yaw += angleDiff(this.yaw, ty) * Math.min(1, dt * 30); }
    }
    this.blinkTravel += Math.hypot(this.x - sx, this.z - sz); if (!opp) this.blinkTravel = 0;
    this.sync();
    // tilt while hurtling (only ever visible in the corner of the eye / on CCTV)
    this.model.body.rotation.x = 0.14; this.model.body.position.y = Math.abs(Math.sin(c.time * 40)) * 0.015;
  }

  private repath(p: THREE.Vector3) {
    const r = this.nav.findPath(this.x, this.z, p.x, p.z, this.doorFn); this.path = r.pts; this.reached = r.reached;
    if (this.path.length) { this.path.shift(); let l = 0, px = this.x, pz = this.z; for (const w of this.path) { l += Math.hypot(w.x - px, w.z - pz); px = w.x; pz = w.z; } this.pathLen = l; }
  }

  private updateSettle(dt: number) {
    this.settleT += dt; const b = this.model.body;
    if (this.settleT < 0.5) { const e = Math.exp(-9 * this.settleT) * Math.sin(this.settleT * 46); b.rotation.z = this.settleA * 2.4 * e; b.rotation.x = 0.14 * Math.exp(-14 * this.settleT) + 0.02 * e; b.position.y = Math.max(0, 0.012 * e); b.rotation.y = this.settleA * e; }
    else { b.rotation.set(0, 0, 0); b.position.y = 0; }
  }

  /** immediate stop: face the player (with slight sculpted imperfection) so it is *looking at you* when you turn back */
  facePlayer(p: THREE.Vector3) { this.yaw = Math.atan2(p.x - this.x, p.z - this.z) + (Math.random() - 0.5) * 0.35; this.sync(); }

  private beginAttack(c: AICtx) {
    this.state = 'ATTACKING'; this.attackT = 0; this.killer = true; this.moving = false; this.stepT = 0; this.facePlayer(c.player); this.hooks.attack(this.pos);
  }
  private updateAttack(dt: number, c: AICtx) {
    this.attackT += dt; const t = this.attackT; // lunge toward the camera
    const dx = c.player.x - this.x, dz = c.player.z - this.z; const d = Math.hypot(dx, dz);
    if (d > 0.55 && t < 0.3) { const s = Math.min(d - 0.55, 9 * dt); this.x += dx / d * s; this.z += dz / d * s; }
    this.yaw = Math.atan2(dx, dz); this.model.body.rotation.x = 0.35; this.model.body.rotation.z = Math.sin(t * 38) * 0.05; this.sync();
  }
  reset() { this.despawn(); this.path = []; this.aggression = 0; this.hold = 0; this.speedMul = 1; this.everSeen = false; this.attackT = -1; this.obsT = 0; this.unobsT = 0; this.stepT = 0; }
}
