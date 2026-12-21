import * as THREE from 'three';
import type { Flags } from './state';
import type { LevelManager } from './LevelManager';
import type { DoorSystem } from './DoorSystem';
import type { LightingManager, PowerSystem } from './LightingManager';
import type { AudioManager } from './AudioManager';
import type { SCP173AI } from './scp173/AI';
import type { PlayerController } from './Player';
import type { BlinkSystem } from './BlinkSystem';
import type { RoomDef } from './types';
import { SUBS } from './story';
import { rand } from './state';

/** The surface the event scripts are allowed to touch. Implemented by GameController (no import cycle). */
export interface GameAPI {
  flags: Flags; level: LevelManager; doors: DoorSystem; lighting: LightingManager; audio: AudioManager; ai: SCP173AI; player: PlayerController; blink: BlinkSystem; power: PowerSystem;
  notify(m: string): void; sub(speaker: string, text: string, secs?: number): void; radio(speaker: string, text: string): void; pa(text: string): void;
  checkpoint(name: string): void; after(sec: number, fn: () => void): void; blackout(sec: number): void; sfx(name: string, pos?: THREE.Vector3, vol?: number): void;
  placeScp(x: number, z: number, force?: boolean): boolean; spawnScp(x: number, z: number, aggr: number): void; playerRoom(): RoomDef | undefined; win(): void; refresh(): void; shake(a: number): void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function tryPlace(g: GameAPI, x: number, z: number, aggr: number, n = 14) { if (g.ai.active ? g.placeScp(x, z, false) : (g.spawnScp(x, z, aggr), true)) { g.ai.aggression = Math.max(g.ai.aggression, aggr); return; } if (n > 0) g.after(1, () => tryPlace(g, x, z, aggr, n - 1)); }

export const HANDLERS: Record<string, (g: GameAPI) => void> = {
  ev_radio1: (g) => { g.flags.set('leftLounge'); g.after(0.8, () => g.radio(SUBS.radio1[0], SUBS.radio1[1])); g.after(9, () => g.radio(SUBS.radio1b[0], SUBS.radio1b[1])); },
  ev_first_encounter: (g) => {
    g.checkpoint('service'); g.flags.set('ch2');
    g.after(1.2, () => g.sfx('metal_scrape', V(94, 1.5, 20), 1)); g.after(3.0, () => { g.lighting.flickerRoom('AB_hall', 1.4); g.blackout(0.9); g.sfx('zap', V(80, 2.5, 20)); });
    g.after(3.4, () => { g.spawnScp(93.4, 20, 0.34); g.ai.face(g.player.pos.x, g.player.pos.z); g.ai.hold = 3.5; }); g.after(5.5, () => g.sub(SUBS.first[0], SUBS.first[1], 5));
  },
  ev_ab_blackout: (g) => { g.after(0.5, () => { g.sfx('bang', V(g.player.pos.x + 6, 1.5, 20), 1.2); g.lighting.flickerRoom('AB_hall', 2.4); }); g.after(1.4, () => { g.blackout(1.5); g.ai.aggression = 0.5; g.ai.hold = 0; }); },
  ev_narrow1: (g) => { g.after(0.8, () => { g.sfx('scp_move', V(97, 1, 22), 1.3); g.lighting.flickerRoom('AB_south', 1.2); g.shake(0.7); }); g.ai.aggression = Math.max(g.ai.aggression, 0.55); },
  cp_ch2: (g) => { g.flags.set('inResearch'); g.checkpoint('research'); g.ai.aggression = 0.42; if (!g.ai.active) g.spawnScp(92, 84, 0.42); },
  ev_lab_window: (g) => { g.lighting.flickerRoom('B_lab1', 0.8); g.blackout(0.4); g.after(0.15, () => { g.placeScp(85, 73.2, true); g.ai.face(g.player.pos.x, g.player.pos.z); g.ai.hold = 3.2; g.ai.aggression = 0.5; }); g.after(1.2, () => g.sub(SUBS.lab[0], SUBS.lab[1], 5)); },
  ev_med_whisper: (g) => { g.sfx('groan', V(g.player.pos.x + 8, 2, g.player.pos.z - 4), 0.9); },
  ev_pa_siren: (g) => { g.pa(SUBS.pa1[1]); g.sfx('siren_far', V(110, 3, 52), 1); },
  cp_ch3: (g) => {
    g.checkpoint('containment'); g.flags.set('inC'); g.ai.aggression = 0.55; g.ai.despawn();
    g.after(2.4, () => { g.sfx('bang', V(145, 2, 62), 1.1); g.lighting.flickerRoom('C_main', 2); }); g.after(3.4, () => { g.blackout(0.8); g.spawnScp(145, 58, 0.55); g.ai.face(145, 78); g.ai.hold = 3; });
  },
  ev_spine: (g) => { g.radio(SUBS.control[0], SUBS.control[1]); g.lighting.flickerRoom('C_main', 1.2); },
  ev_obs_glass: (g) => { g.lighting.flickerRoom('C_obs', 1); g.blackout(0.5); g.after(0.25, () => { g.placeScp(158.5, 99.5, true); g.ai.face(g.player.pos.x, g.player.pos.z); g.ai.hold = 3; }); g.after(1.4, () => g.sub('', 'In the empty cell, in the middle of the chamber, stands the statue. Facing the glass. Facing you.', 6)); },
  ev_tech_dark: (g) => { g.lighting.killNear(V(136, 2.5, 57), 6, false); g.sfx('zap', V(136, 2, 57), 1); },
  ev_gen_intro: (g) => {
    g.checkpoint('engineering'); g.flags.set('inD'); g.ai.aggression = 0.75; g.sfx('klaxon', V(200, 4, 60), 0.7); g.ai.despawn();
    g.after(12, () => tryPlace(g, 197, 83, 0.75));
  },
  cp_ch5: (g) => { g.flags.set('inE'); g.checkpoint('evac'); g.ai.aggression = 0.85; },
  ev_narrow2: (g) => { g.after(0.4, () => { g.sfx('bang', V(224, 1.5, 91), 1.4); g.shake(1); g.lighting.flickerRoom('D_serv', 1.6); }); g.after(1.4, () => { g.blackout(0.7); g.placeScp(224, 88.6, true); g.ai.face(224, 94); g.ai.hold = 2.2; g.ai.aggression = 0.9; }); },
  ev_ecorr: (g) => { g.checkpoint('corridor'); g.radio(SUBS.ecorr[0], SUBS.ecorr[1]); g.after(1.2, () => { g.blackout(1.0); g.sfx('bang', V(206, 2, 140), 1.2); }); g.after(2.0, () => { g.placeScp(206, 146, true); g.ai.face(206, 112); g.ai.hold = 3.2; g.ai.aggression = 0.92; }); },
  ev_end: (g) => { g.flags.set('ended'); g.win(); },
};

/** Scripted trigger volumes + a gentle "living world" director that fires rare dynamic events. */
export class EventManager {
  private timers: { t: number; fn: () => void }[] = []; private dynT = 55; private paCount = 0; elapsed = 0;
  constructor(private g: GameAPI) {}
  after(sec: number, fn: () => void) { this.timers.push({ t: sec, fn }); }
  clear() { this.timers = []; this.dynT = 55; }
  fire(id: string) { HANDLERS[id]?.(this.g); }
  update(dt: number, p: THREE.Vector3) {
    this.elapsed += dt; for (let i = this.timers.length - 1; i >= 0; i--) { this.timers[i].t -= dt; if (this.timers[i].t <= 0) { const f = this.timers[i].fn; this.timers.splice(i, 1); f(); } }
    for (const t of this.g.level.def.triggers) {
      if (this.g.flags.has('trig:' + t.id) && t.once) continue; if (p.x < t.x0 || p.x > t.x1 || p.z < t.z0 || p.z > t.z1) continue;
      if (t.requires && !this.g.flags.hasAll(t.requires)) continue; if (t.forbids && this.g.flags.hasAny(t.forbids)) continue;
      this.fire(t.event); if (t.once) this.g.flags.set('trig:' + t.id);
    }
    // dynamic ambient events (never while the sculpture is close)
    this.dynT -= dt; if (this.dynT <= 0) { this.dynT = rand(38, 85); if (this.g.flags.has('leftLounge') && (!this.g.ai.active || this.g.ai.distance > 14)) this.dynamic(p); }
  }
  private dynamic(p: THREE.Vector3) {
    const g = this.g; const r = Math.random(); const room = g.playerRoom(); void room;
    if (r < 0.28) { g.sfx('bang', V(p.x + rand(-18, 18), 1.5, p.z + rand(-18, 18)), 1); }
    else if (r < 0.5) { g.lighting.flickerNear(p, 9, 1.6); g.sfx('zap', V(p.x + 2, 2.5, p.z), 0.6); }
    else if (r < 0.62 && this.paCount < 3) { this.paCount++; g.pa(['ВНИМАНИЕ. ВСЕМУ ПЕРСОНАЛУ. СОХРАНЯТЬ. СПОКОЙСТВИЕ.', 'НАРУШЕНИЕ. СОДЕРЖАНИЯ. СЕКТОР C. ЭВАКУИРОВАТЬСЯ.', 'НЕ. ОТВОДИТЬ. ВЗГЛЯД.'][this.paCount - 1]); }
    else if (r < 0.74) { g.sfx('siren_far', V(p.x + 30, 3, p.z), 0.9); }
    else if (r < 0.86) { // an automatic door nearby opens on its own
      const cand = g.doors.doors.filter((d) => d.root.parent && !d.broken && d.target < 0.5 && (d.def.kind === 'slide') && !d.def.lock && d.pos.distanceTo(p) < 26 && d.pos.distanceTo(p) > 8);
      if (cand.length) { const d = cand[Math.floor(Math.random() * cand.length)]; g.doors.forceOpen(d.def.id); g.after(5, () => g.doors.forceClose(d.def.id)); }
    } else { g.sfx('collapse', V(p.x - 20, 3, p.z + 20), 0.5); g.shake(0.4); }
  }
}
