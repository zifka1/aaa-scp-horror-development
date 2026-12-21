export interface SaveData { v: 1; cp: string; flags: string[]; batteries: number; charge: number; x: number; z: number; yaw: number; chapter: number; aggr: number; scp: boolean; t: number; stamp: number; deaths: number; }
const KEY = 'scp-bp-save-v1';

/** Checkpoints persist in localStorage; the latest one is also cached in memory for instant retry after death. */
export class SaveSystem {
  last: SaveData | null = null;
  constructor() { this.last = this.read(); }
  private read(): SaveData | null { try { const r = localStorage.getItem(KEY); if (r) { const d = JSON.parse(r) as SaveData; if (d.v === 1) return d; } } catch { /* corrupted save is ignored */ } return null; }
  has() { return !!this.last; }
  save(d: SaveData) { this.last = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage full / blocked */ } }
  clear() { this.last = null; try { localStorage.removeItem(KEY); } catch { /* */ } }
}
