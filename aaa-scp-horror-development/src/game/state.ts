/** Central progress flags — the single source of truth for world state (doors, items, events). */
export class Flags {
  private s = new Set<string>();
  private listeners: Array<(f: string) => void> = [];
  has(f: string) { return this.s.has(f); }
  hasAll(fs?: string[]) { return !fs || fs.every((f) => this.s.has(f)); }
  hasAny(fs?: string[]) { return !!fs && fs.some((f) => this.s.has(f)); }
  set(f: string) { if (!this.s.has(f)) { this.s.add(f); this.listeners.forEach((l) => l(f)); } }
  clear(f: string) { this.s.delete(f); }
  onSet(l: (f: string) => void) { this.listeners.push(l); }
  toArray() { return [...this.s]; }
  load(a: string[]) { this.s = new Set(a); }
  reset() { this.s.clear(); }
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function damp(cur: number, target: number, lambda: number, dt: number) { return lerp(cur, target, 1 - Math.exp(-lambda * dt)); }
export function angleDiff(a: number, b: number) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
