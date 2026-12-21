import * as THREE from 'three';
import type { InteractDef } from './types';
import type { LevelManager } from './LevelManager';
import type { DoorSystem, Door } from './DoorSystem';
import type { Flags } from './state';
import { ITEM_NAMES } from './InventorySystem';

export type Target = { kind: 'i'; def: InteractDef; pos: THREE.Vector3; label: string } | { kind: 'door'; door: Door; pos: THREE.Vector3; label: string };

/** Finds what the player is aiming at: items, containers, terminals, levers, doors. LOS-checked against collision geometry. */
export class InteractionSystem {
  private items: { def: InteractDef; pos: THREE.Vector3 }[] = []; private parent = new Map<string, string>();
  constructor(private level: LevelManager, private doors: DoorSystem, private flags: Flags) {
    for (const d of level.def.interacts) { this.items.push({ def: d, pos: new THREE.Vector3(d.x, d.y + (d.type === 'terminal' ? 0 : 0.05), d.z) }); d.contents?.forEach((c) => this.parent.set(c, d.id)); }
  }
  enabled(d: InteractDef): boolean {
    const f = this.flags;
    const par = this.parent.get(d.id); if (par && !f.has('opened:' + par)) return false;
    switch (d.type) {
      case 'pickup': return !f.has('picked:' + d.id);
      case 'container': return !f.has('opened:' + d.id);
      case 'puzzle': return !f.has('solved:' + d.id);
      case 'lever': if (d.action === 'gen_start') return !f.has('backupPower'); if (d.action === 'lever_a') return !f.has('gateOpen'); if (d.action === 'lever_b') return !f.has('gateOpen'); return true;
      case 'button': if (d.action === 'fuse_slot') return !f.has(d.flag!); if (d.action === 'key_slot') return !f.has('keyIn'); return true;
      default: return true;
    }
  }
  label(d: InteractDef): string {
    switch (d.type) {
      case 'pickup': return `ВЗЯТЬ — ${d.label ?? ITEM_NAMES[d.item ?? ''] ?? 'Предмет'}`;
      case 'doc': return this.flags.has('read:' + d.doc) ? 'ПРОЧИТАТЬ ЕЩЁ РАЗ' : 'ПРОЧИТАТЬ ДОКУМЕНТ';
      case 'terminal': return 'ИСПОЛЬЗОВАТЬ ТЕРМИНАЛ';
      case 'container': return d.code ? 'ЗАПЕРТО — ВВЕСТИ КОД' : 'ОТКРЫТЬ';
      case 'puzzle': return `УПРАВЛЯТЬ — ${d.label}`;
      default: return d.label ?? 'ИСПОЛЬЗОВАТЬ';
    }
  }
  private tmp = new THREE.Vector3(); private dir = new THREE.Vector3(); private cp = new THREE.Vector3();
  find(camera: THREE.Camera, feet: THREE.Vector3): Target | null {
    camera.getWorldPosition(this.cp); camera.getWorldDirection(this.dir); let best: Target | null = null, bs = 1e9; const world = this.level.collision;
    for (const it of this.items) {
      const d = it.def; if (!this.enabled(d)) continue; const dx = it.pos.x - this.cp.x, dz = it.pos.z - this.cp.z; const dist3 = Math.hypot(dx, it.pos.y - this.cp.y, dz); const reach = d.type === 'terminal' ? 2.4 : d.type === 'lever' || d.type === 'button' || d.type === 'puzzle' ? 2.2 : 2.1;
      if (dist3 > reach) continue; this.tmp.copy(it.pos).sub(this.cp).normalize(); const dot = this.tmp.dot(this.dir); const need = dist3 < 1 ? 0.7 : 0.93; if (dot < need) continue;
      const hole = world.query(it.pos.x - 0.02, it.pos.z - 0.02, it.pos.x + 0.02, it.pos.z + 0.02, []).find((c) => c.tag === 'prop' && it.pos.y >= c.minY - 0.1 && it.pos.y <= c.maxY + 0.1 && it.pos.x > c.minX && it.pos.x < c.maxX && it.pos.z > c.minZ && it.pos.z < c.maxZ);
      if (world.blocked(this.cp.x, this.cp.y, this.cp.z, it.pos.x, it.pos.y, it.pos.z, hole)) continue;
      const s = (1 - dot) * 10 + dist3 * 0.2; if (s < bs) { bs = s; best = { kind: 'i', def: d, pos: it.pos, label: this.label(d) }; }
    }
    for (const dr of this.doors.doors) {
      if (!dr.root.parent || dr.def.kind === 'open' || dr.def.kind === 'window') continue; const dx = dr.pos.x - this.cp.x, dz = dr.pos.z - this.cp.z; const dist = Math.hypot(dx, dz); if (dist > 2.3) continue;
      this.tmp.set(dx, dr.pos.y - this.cp.y, dz).normalize(); const dot = this.tmp.dot(this.dir); if (dot < (dist < 1.2 ? 0.45 : 0.82)) continue;
      const lbl = this.doors.prompt(dr, feet); if (!lbl) continue; const s = (1 - dot) * 10 + dist * 0.2 - 0.3; if (s < bs) { bs = s; best = { kind: 'door', door: dr, pos: dr.pos, label: lbl }; }
    }
    return best;
  }
}
