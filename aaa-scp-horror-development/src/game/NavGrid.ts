import type { Collider, DoorDef, RoomDef } from './types';
import { WORLD } from './config';

/**
 * Navigation grid (0.4 m cells) rasterised from room interiors, door bands and prop colliders,
 * inflated by the agent radius. Closed/locked doors are dynamic blockers. A* + string-pulling.
 */
export class NavGrid {
  cell = 0.4; ox = 0; oz = 0; W = 0; H = 0;
  walk!: Uint8Array; doorAt!: Int16Array;
  private g!: Float32Array; private par!: Int32Array; private seen!: Uint32Array; private gen = 1;
  private heap: number[] = []; private f!: Float32Array;

  build(rooms: RoomDef[], doors: DoorDef[], colliders: Collider[], radius: number) {
    let minX = 1e9, minZ = 1e9, maxX = -1e9, maxZ = -1e9;
    for (const r of rooms) { minX = Math.min(minX, r.x0); minZ = Math.min(minZ, r.z0); maxX = Math.max(maxX, r.x1); maxZ = Math.max(maxZ, r.z1); }
    this.ox = minX - 1; this.oz = minZ - 1; this.W = Math.ceil((maxX - minX + 2) / this.cell); this.H = Math.ceil((maxZ - minZ + 2) / this.cell);
    const n = this.W * this.H; this.walk = new Uint8Array(n); this.doorAt = new Int16Array(n);
    this.g = new Float32Array(n); this.f = new Float32Array(n); this.par = new Int32Array(n); this.seen = new Uint32Array(n);
    const T = WORLD.T;
    const fill = (x0: number, z0: number, x1: number, z1: number, v: number, door = 0) => {
      const a = Math.max(0, Math.ceil((x0 - this.ox) / this.cell - 0.5)), b = Math.min(this.W - 1, Math.floor((x1 - this.ox) / this.cell - 0.5));
      const c = Math.max(0, Math.ceil((z0 - this.oz) / this.cell - 0.5)), d = Math.min(this.H - 1, Math.floor((z1 - this.oz) / this.cell - 0.5));
      for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) { const i = z * this.W + x; this.walk[i] = v; if (door) this.doorAt[i] = door; }
    };
    for (const r of rooms) if (!r.outdoor || true) fill(r.x0 + T / 2 + radius, r.z0 + T / 2 + radius, r.x1 - T / 2 - radius, r.z1 - T / 2 - radius, 1);
    doors.forEach((d, idx) => {
      if (d.kind === 'window') return;
      const half = d.w / 2 - radius;
      if (half <= 0) return;
      const id = idx + 1;
      if (d.wall === 'h') { fill(d.at - half, d.c - T / 2 - radius - 0.01, d.at + half, d.c + T / 2 + radius + 0.01, 1); fill(d.at - half, d.c - T / 2 + 0.02, d.at + half, d.c + T / 2 - 0.02, 1, d.kind === 'open' ? 0 : id); }
      else { fill(d.c - T / 2 - radius - 0.01, d.at - half, d.c + T / 2 + radius + 0.01, d.at + half, 1); fill(d.c - T / 2 + 0.02, d.at - half, d.c + T / 2 - 0.02, d.at + half, 1, d.kind === 'open' ? 0 : id); }
    });
    for (const c of colliders) {
      if (c.tag !== 'prop' || !c.solid || c.maxY < 0.3 || !c.enabled) continue;
      fill(c.minX - radius, c.minZ - radius, c.maxX + radius, c.maxZ + radius, 0);
    }
    // doors that were stamped as walkable but then blocked by props keep their id — reset id on blocked cells
    for (let i = 0; i < n; i++) if (!this.walk[i]) this.doorAt[i] = 0;
  }

  blockRect(x0: number, z0: number, x1: number, z1: number, r: number) {
    const a = Math.max(0, Math.floor((x0 - r - this.ox) / this.cell)), b = Math.min(this.W - 1, Math.floor((x1 + r - this.ox) / this.cell));
    const c = Math.max(0, Math.floor((z0 - r - this.oz) / this.cell)), d = Math.min(this.H - 1, Math.floor((z1 + r - this.oz) / this.cell));
    for (let z = c; z <= d; z++) for (let x = a; x <= b; x++) { const i = z * this.W + x; this.walk[i] = 0; this.doorAt[i] = 0; }
  }

  toCell(x: number, z: number) { return { cx: Math.floor((x - this.ox) / this.cell), cz: Math.floor((z - this.oz) / this.cell) }; }
  idx(cx: number, cz: number) { return cz * this.W + cx; }
  center(i: number) { const cx = i % this.W, cz = (i / this.W) | 0; return { x: this.ox + (cx + 0.5) * this.cell, z: this.oz + (cz + 0.5) * this.cell }; }
  private ok(i: number, open: (d: number) => boolean) { if (!this.walk[i]) return false; const d = this.doorAt[i]; return !d || open(d - 1); }

  nearest(x: number, z: number, open: (d: number) => boolean, maxR = 12): number {
    const { cx, cz } = this.toCell(x, z);
    for (let r = 0; r <= maxR / this.cell; r++) {
      let best = -1, bd = 1e9;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const x2 = cx + dx, z2 = cz + dz; if (x2 < 0 || z2 < 0 || x2 >= this.W || z2 >= this.H) continue;
        const i = this.idx(x2, z2); if (!this.ok(i, open)) continue; const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  los(ax: number, az: number, bx: number, bz: number, open: (d: number) => boolean) {
    const dx = bx - ax, dz = bz - az; const n = Math.ceil(Math.hypot(dx, dz) / (this.cell * 0.5));
    for (let k = 0; k <= n; k++) {
      const t = k / n; const { cx, cz } = this.toCell(ax + dx * t, az + dz * t);
      if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H || !this.ok(this.idx(cx, cz), open)) return false;
    }
    return true;
  }

  /** returns waypoints (world x,z) and whether the goal itself was reached; if not, path leads to the closest reachable cell. */
  findPath(sx: number, sz: number, gx: number, gz: number, open: (d: number) => boolean, maxNodes = 90000): { pts: { x: number; z: number }[]; reached: boolean } {
    const s = this.nearest(sx, sz, open, 3), g = this.nearest(gx, gz, open, 12);
    if (s < 0 || g < 0) return { pts: [], reached: false };
    this.gen++; const gen = this.gen; const W = this.W; const heap = this.heap; heap.length = 0;
    const gxc = g % W, gzc = (g / W) | 0;
    const h = (i: number) => { const dx = Math.abs((i % W) - gxc), dz = Math.abs(((i / W) | 0) - gzc); return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz); };
    this.g[s] = 0; this.par[s] = -1; this.seen[s] = gen; this.f[s] = h(s); this.push(s);
    let best = s, bestH = h(s), nodes = 0, found = false; const closed = new Set<number>();
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    while (heap.length && nodes < maxNodes) {
      const cur = this.pop(); if (closed.has(cur)) continue; closed.add(cur); nodes++;
      if (cur === g) { found = true; best = g; break; }
      const hc = h(cur); if (hc < bestH) { bestH = hc; best = cur; }
      const cx = cur % W, cz = (cur / W) | 0;
      for (const [dx, dz, cost] of dirs) {
        const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= this.H) continue;
        const ni = nz * W + nx; if (!this.ok(ni, open)) continue;
        if (dx && dz && (!this.ok(cz * W + nx, open) || !this.ok(nz * W + cx, open))) continue;
        const ng = this.g[cur] + cost;
        if (this.seen[ni] !== gen || ng < this.g[ni]) { this.seen[ni] = gen; this.g[ni] = ng; this.par[ni] = cur; this.f[ni] = ng + h(ni); this.push(ni); }
      }
    }
    const raw: number[] = []; for (let i = best; i !== -1; i = this.par[i]) raw.push(i); raw.reverse();
    const pts = raw.map((i) => this.center(i));
    // string pulling
    const out: { x: number; z: number }[] = []; let a = 0;
    while (a < pts.length) {
      out.push(pts[a]); let b = pts.length - 1;
      while (b > a + 1 && !this.los(pts[a].x, pts[a].z, pts[b].x, pts[b].z, open)) b--;
      if (b === a) break; a = b;
    }
    return { pts: out, reached: found };
  }

  private push(i: number) { const h = this.heap; h.push(i); let k = h.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (this.f[h[p]] <= this.f[h[k]]) break; [h[p], h[k]] = [h[k], h[p]]; k = p; } }
  private pop() {
    const h = this.heap; const top = h[0]; const last = h.pop()!; if (h.length) { h[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < h.length && this.f[h[l]] < this.f[h[m]]) m = l; if (r < h.length && this.f[h[r]] < this.f[h[m]]) m = r; if (m === k) break; [h[m], h[k]] = [h[k], h[m]]; k = m; } }
    return top;
  }
}
