import type { Flags } from './state';

export const ITEM_NAMES: Record<string, string> = { card1: 'Карта доступа 1-го уровня', card2: 'Карта доступа 2-го уровня', card3: 'Карта доступа 3-го уровня', card4: 'Карта доступа 4-го уровня', battery: 'Батарея', fuse: 'Силовой предохранитель', crowbar: 'Лом', radio: 'Портативная рация', map: 'Карта комплекса', evackey: 'Ключ от эвакуационных ворот' };

/** Inventory is derived from flags (so checkpoints restore it exactly); batteries are the only stored counter. */
export class InventorySystem {
  batteries = 0; fuses = 0;
  constructor(private flags: Flags) {}
  recompute(batteries?: number) {
    if (batteries !== undefined) this.batteries = batteries;
    const picked = this.flags.toArray().filter((f) => f.startsWith('picked:fuse_')).length; const inserted = ['fuse1In', 'fuse2In', 'fuse3In'].filter((f) => this.flags.has(f)).length;
    this.fuses = Math.max(0, picked - inserted);
  }
  add(item: string, id: string) {
    this.flags.set('picked:' + id);
    if (item === 'battery') this.batteries++; else if (item === 'fuse') { this.recompute(); if (this.flags.toArray().filter((f) => f.startsWith('picked:fuse_')).length >= 3) this.flags.set('fusesAll'); } else this.flags.set('item:' + item);
  }
  has(item: string) { return item === 'fuse' ? this.fuses > 0 : item === 'battery' ? this.batteries > 0 : this.flags.has('item:' + item); }
  maxCard() { for (let l = 4; l >= 1; l--) if (this.flags.has('item:card' + l)) return l; return 0; }
  useFuse() { if (this.fuses > 0) { this.fuses--; return true; } return false; }
  list(): string[] {
    const out: string[] = []; for (let l = 1; l <= 4; l++) if (this.flags.has('item:card' + l)) out.push(ITEM_NAMES['card' + l]);
    for (const k of ['crowbar', 'radio', 'map', 'evackey']) if (this.flags.has('item:' + k)) out.push(ITEM_NAMES[k]); if (this.fuses > 0) out.push(`Предохранитель ×${this.fuses}`); return out;
  }
}
