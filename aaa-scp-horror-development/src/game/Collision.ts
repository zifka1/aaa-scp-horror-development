import type { Collider } from './types';

/** Spatial-hash AABB world used for player collision, line-of-sight and audio occlusion. */
export class CollisionWorld {
  colliders: Collider[] = [];
  private grid = new Map<number, Collider[]>();
  private cs = 4;
  private stamp = 1;

  private key(ix: number, iz: number) { return (ix + 512) * 2048 + (iz + 512); }

  add(c: Collider) {
    this.colliders.push(c);
    const x0 = Math.floor(c.minX / this.cs), x1 = Math.floor(c.maxX / this.cs), z0 = Math.floor(c.minZ / this.cs), z1 = Math.floor(c.maxZ / this.cs);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = this.key(x, z); let a = this.grid.get(k); if (!a) this.grid.set(k, (a = [])); a.push(c); }
  }
  box(min: [number, number, number], max: [number, number, number], tag: Collider['tag'], solid = true, occludes = true): Collider {
    const c: Collider = { minX: min[0], minY: min[1], minZ: min[2], maxX: max[0], maxY: max[1], maxZ: max[2], solid, occludes, enabled: true, tag };
    this.add(c); return c;
  }
  clear() { this.colliders = []; this.grid.clear(); }

  query(x0: number, z0: number, x1: number, z1: number, out: Collider[]) {
    out.length = 0; this.stamp++;
    const ax = Math.floor(Math.min(x0, x1) / this.cs), bx = Math.floor(Math.max(x0, x1) / this.cs), az = Math.floor(Math.min(z0, z1) / this.cs), bz = Math.floor(Math.max(z0, z1) / this.cs);
    for (let x = ax; x <= bx; x++) for (let z = az; z <= bz; z++) {
      const a = this.grid.get(this.key(x, z)); if (!a) continue;
      for (const c of a) if (c._stamp !== this.stamp) { c._stamp = this.stamp; out.push(c); }
    }
    return out;
  }

  private tmp: Collider[] = [];
  /** Move a vertical capsule (circle in XZ, y-range) by (dx,dz) with sliding. Mutates pos. */
  moveCircle(pos: { x: number; y: number; z: number }, r: number, height: number, dx: number, dz: number) {
    const step = (mx: number, mz: number) => {
      pos.x += mx; pos.z += mz;
      const list = this.query(pos.x - r - 0.1, pos.z - r - 0.1, pos.x + r + 0.1, pos.z + r + 0.1, this.tmp);
      for (let it = 0; it < 2; it++) for (const c of list) {
        if (!c.enabled || !c.solid) continue;
        if (pos.y + height < c.minY || pos.y > c.maxY) continue;
        const cx = Math.max(c.minX, Math.min(pos.x, c.maxX)), cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        let ox = pos.x - cx, oz = pos.z - cz; const d2 = ox * ox + oz * oz;
        if (d2 >= r * r) continue;
        if (d2 < 1e-8) { // centre inside box: push out along shortest axis
          const l = pos.x - c.minX, rr = c.maxX - pos.x, t = pos.z - c.minZ, b = c.maxZ - pos.z; const m = Math.min(l, rr, t, b);
          if (m === l) pos.x = c.minX - r; else if (m === rr) pos.x = c.maxX + r; else if (m === t) pos.z = c.minZ - r; else pos.z = c.maxZ + r; continue;
        }
        const d = Math.sqrt(d2); ox /= d; oz /= d; pos.x = cx + ox * r; pos.z = cz + oz * r;
      }
    };
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15));
    for (let i = 0; i < n; i++) step(dx / n, dz / n);
  }

  /** Segment vs enabled occluding colliders. Returns true when anything opaque lies between a and b. */
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number, ignore?: Collider | null): boolean {
    const list = this.query(ax, az, bx, bz, this.tmp);
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (const c of list) {
      if (!c.enabled || !c.occludes || c === ignore) continue;
      if (segBox(ax, ay, az, dx, dy, dz, c) >= 0) return true;
    }
    return false;
  }
  /** Weighted count of blockers (walls = 1, closed doors = 1.5, props .2) for audio occlusion. */
  occlusion(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const list = this.query(ax, az, bx, bz, this.tmp); let n = 0;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (const c of list) {
      if (!c.enabled || !c.solid) continue;
      if (segBox(ax, ay, az, dx, dy, dz, c) >= 0) n += c.tag === 'wall' ? 1 : c.tag === 'door' ? 1.4 : c.tag === 'glass' ? 0.4 : 0.15;
    }
    return n;
  }
  /** First hit distance fraction (0..1) of a segment, or -1. Used for camera/aim. */
  firstHit(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const list = this.query(ax, az, bx, bz, this.tmp); let best = -1; const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (const c of list) { if (!c.enabled || !c.occludes) continue; const t = segBox(ax, ay, az, dx, dy, dz, c); if (t >= 0 && (best < 0 || t < best)) best = t; }
    return best;
  }
}

function segBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, c: Collider): number {
  let t0 = 0, t1 = 1;
  const test = (o: number, d: number, mn: number, mx: number) => {
    if (Math.abs(d) < 1e-9) return o >= mn && o <= mx;
    let a = (mn - o) / d, b = (mx - o) / d; if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a; if (b < t1) t1 = b; return t0 <= t1;
  };
  if (!test(ox, dx, c.minX, c.maxX)) return -1;
  if (!test(oy, dy, c.minY, c.maxY)) return -1;
  if (!test(oz, dz, c.minZ, c.maxZ)) return -1;
  return t0;
}
