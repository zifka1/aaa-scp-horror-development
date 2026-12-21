import type { LevelDef, RoomDef } from './types';
import { CONTAINER_DIMS, PROP_DIMS, rotDims } from './propDims';
import { WORLD } from './config';

/**
 * Placement validation system: bounds, overlaps, supports (height above floor), wall mounting, door clearance,
 * interactable placement and room connectivity. Runs at load (warnings) and in the CLI test.
 */
export function validateLevel(L: LevelDef): string[] {
  const out: string[] = []; const T = WORLD.T; const rooms = new Map(L.rooms.map((r) => [r.id, r]));
  const ix = (r: RoomDef) => ({ x0: r.x0 + T / 2, z0: r.z0 + T / 2, x1: r.x1 - T / 2, z1: r.z1 - T / 2 });
  // rooms overlap
  for (let i = 0; i < L.rooms.length; i++) for (let j = i + 1; j < L.rooms.length; j++) {
    const a = L.rooms[i], b = L.rooms[j];
    if (a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0) out.push(`ROOM OVERLAP ${a.id} / ${b.id}`);
  }
  // doors
  const doorRooms = new Map<string, RoomDef[]>();
  for (const d of L.doors) {
    const rs = L.rooms.filter((r) => d.wall === 'h' ? ((r.z0 === d.c || r.z1 === d.c) && d.at - d.w / 2 >= r.x0 + T / 2 - 1e-6 && d.at + d.w / 2 <= r.x1 - T / 2 + 1e-6) : ((r.x0 === d.c || r.x1 === d.c) && d.at - d.w / 2 >= r.z0 + T / 2 - 1e-6 && d.at + d.w / 2 <= r.z1 - T / 2 + 1e-6));
    doorRooms.set(d.id, rs);
    if (rs.length < 2) out.push(`DOOR ${d.id}: found ${rs.length} adjoining room(s) (need 2)`);
  }
  // floor props
  const fp = L.props.filter((p) => !p.o?.dyn).map((p) => ({ p, d: rotDims(p.t, p.r), dim: PROP_DIMS[p.t] }));
  for (const { p, dim } of fp) if (!dim) out.push(`UNKNOWN PROP ${p.t}`);
  const boxes = fp.filter((f) => f.dim?.kind === 'floor').map((f) => ({ ...f, x0: f.p.x - f.d.w / 2, x1: f.p.x + f.d.w / 2, z0: f.p.z - f.d.d / 2, z1: f.p.z + f.d.d / 2 }));
  for (const b of boxes) {
    const r = rooms.get(b.p.room); if (!r) { out.push(`PROP ${b.p.t}: bad room ${b.p.room}`); continue; }
    const i = ix(r); const e = 0.005;
    if (b.x0 < i.x0 - e || b.x1 > i.x1 + e || b.z0 < i.z0 - e || b.z1 > i.z1 + e) out.push(`OUT OF BOUNDS ${b.p.t} @${b.p.x},${b.p.z} in ${r.id}`);
  }
  for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
    const A = boxes[a], B = boxes[b]; if (A.p.room !== B.p.room) continue;
    const s = 0.02; if (A.x0 + s < B.x1 && A.x1 - s > B.x0 && A.z0 + s < B.z1 && A.z1 - s > B.z0) out.push(`OVERLAP ${A.p.t}@${A.p.x},${A.p.z} x ${B.p.t}@${B.p.x},${B.p.z} (${A.p.room})`);
  }
  // surface props need support
  for (const f of fp.filter((f) => f.dim?.kind === 'surface')) {
    const p = f.p; const sup = boxes.find((b) => b.p.room === p.room && p.x >= b.x0 - 0.02 && p.x <= b.x1 + 0.02 && p.z >= b.z0 - 0.02 && p.z <= b.z1 + 0.02 && Math.abs((p.y ?? 0) - b.dim.h) < 0.06);
    if (!sup) out.push(`FLOATING surface prop ${p.t}@${p.x},${p.z} y=${p.y}`);
  }
  // wall props
  for (const w of L.wallProps) {
    const r = rooms.get(w.room); const dim = PROP_DIMS[w.t]; if (!r || !dim) { out.push(`BAD WALLPROP ${w.t}/${w.room}`); continue; }
    const i = ix(r); const len = (w.o?.len ?? dim.w); const half = len / 2;
    const [lo, hi] = w.side === 'N' || w.side === 'S' ? [i.x0, i.x1] : [i.z0, i.z1];
    if (w.along - half < lo - 0.01 || w.along + half > hi + 0.01) out.push(`WALLPROP out of wall: ${w.t} ${w.room} ${w.side} ${w.along}`);
    if (w.y + dim.h > r.h + 0.01) out.push(`WALLPROP too high: ${w.t} ${w.room} y=${w.y}`);
    const c = w.side === 'N' ? r.z0 : w.side === 'S' ? r.z1 : w.side === 'W' ? r.x0 : r.x1; const isH = w.side === 'N' || w.side === 'S';
    for (const d of L.doors) if (d.wall === (isH ? 'h' : 'v') && d.c === c && Math.abs(d.at - w.along) < d.w / 2 + half + 0.05 && w.y < (d.h ?? WORLD.doorH) + 0.3 && d.kind !== 'window') out.push(`WALLPROP over door ${d.id}: ${w.t} ${w.room} ${w.side} ${w.along}`);
    // floor props in front of low wall props
    if (w.y < 1.8) for (const b of boxes) if (b.p.room === w.room && b.dim.h > w.y - 0.1 && b.dim.kind === 'floor') {
      const near = isH ? (w.side === 'N' ? b.z0 - i.z0 : i.z1 - b.z1) : (w.side === 'W' ? b.x0 - i.x0 : i.x1 - b.x1);
      const along = isH ? [b.x0, b.x1] : [b.z0, b.z1]; if (near < 0.12 && along[0] < w.along + half && along[1] > w.along - half && b.p.t !== 'pillar') out.push(`WALLPROP blocked by ${b.p.t}: ${w.t} ${w.room} ${w.side} ${w.along}`);
    }
  }
  // door clearance
  for (const d of L.doors) {
    if (d.kind === 'window') continue; const cl = 1.0;
    for (const b of boxes) {
      if (b.dim.h < 0.3 || b.p.t === 'body') continue;
      const hit = d.wall === 'h' ? (b.x0 < d.at + d.w / 2 + 0.1 && b.x1 > d.at - d.w / 2 - 0.1 && b.z0 < d.c + cl && b.z1 > d.c - cl) : (b.z0 < d.at + d.w / 2 + 0.1 && b.z1 > d.at - d.w / 2 - 0.1 && b.x0 < d.c + cl && b.x1 > d.c - cl);
      if (hit && (doorRooms.get(d.id) ?? []).some((r) => r.id === b.p.room)) out.push(`BLOCKS DOOR ${d.id}: ${b.p.t}@${b.p.x},${b.p.z}`);
    }
  }
  // lights, decals, interacts
  for (const l of L.lights) { const r = rooms.get(l.room); if (!r) { out.push(`LIGHT bad room ${l.room}`); continue; } const i = ix(r); if (l.x < i.x0 || l.x > i.x1 || l.z < i.z0 || l.z > i.z1) out.push(`LIGHT outside ${l.room} @${l.x},${l.z}`); }
  for (const d of L.decals) { const r = rooms.get(d.room); if (!r) { out.push(`DECAL bad room ${d.room}`); continue; } const i = ix(r);
    if (d.surf === 'floor') { if (d.a < i.x0 - 1 || d.a > i.x1 + 1 || d.b < i.z0 - 1 || d.b > i.z1 + 1) out.push(`DECAL floor outside ${d.room} ${d.kind} ${d.a},${d.b}`); }
    else { const [lo, hi] = d.surf === 'N' || d.surf === 'S' ? [i.x0, i.x1] : [i.z0, i.z1]; if (d.a < lo || d.a > hi) out.push(`DECAL wall pos outside ${d.room} ${d.surf} ${d.kind} a=${d.a}`); if (d.b + d.h / 2 > r.h + 0.01 && r.h < 14) out.push(`DECAL too high ${d.room} ${d.kind} b=${d.b}`); } }
  const contained = new Set<string>(); L.interacts.forEach((it) => it.contents?.forEach((c) => contained.add(c)));
  for (const it of L.interacts) {
    const r = rooms.get(it.room); if (!r) { out.push(`INTERACT bad room ${it.id}`); continue; }
    const i = ix(r); if (it.x < i.x0 - 0.45 || it.x > i.x1 + 0.45 || it.z < i.z0 - 0.45 || it.z > i.z1 + 0.45) out.push(`INTERACT outside room ${it.id} @${it.x},${it.z} (${r.id})`);
    if (it.type === 'pickup' || it.type === 'doc') {
      if (contained.has(it.id)) continue; if (it.y < 0.12) continue;
      const sup = boxes.find((b) => b.p.room === it.room && it.x >= b.x0 - 0.05 && it.x <= b.x1 + 0.05 && it.z >= b.z0 - 0.05 && it.z <= b.z1 + 0.05 && (b.p.t === 'shelf' ? it.y < b.dim.h : (b.dim.h <= it.y + 0.05 && it.y - b.dim.h < 0.35)));
      const wallDoc = it.y > 1.2 && (it.x < i.x0 + 0.5 || it.x > i.x1 - 0.5 || it.z < i.z0 + 0.5 || it.z > i.z1 - 0.5);
      if (!sup && !wallDoc) out.push(`FLOATING pickup ${it.id} y=${it.y} @${it.x},${it.z}`);
    }
    if (it.type === 'container') {
      const dm = CONTAINER_DIMS[it.visual ?? 'locker']; const rr = (it.r ?? 0); const w = rr % 2 ? dm[1] : dm[0], d = rr % 2 ? dm[0] : dm[1];
      if (it.x - w / 2 < i.x0 - 0.01 || it.x + w / 2 > i.x1 + 0.01 || it.z - d / 2 < i.z0 - 0.01 || it.z + d / 2 > i.z1 + 0.01) out.push(`CONTAINER out of bounds ${it.id}`);
      for (const b of boxes) if (b.p.room === it.room && it.y < b.dim.h - 0.05 && it.x - w / 2 + 0.02 < b.x1 && it.x + w / 2 - 0.02 > b.x0 && it.z - d / 2 + 0.02 < b.z1 && it.z + d / 2 - 0.02 > b.z0) out.push(`CONTAINER ${it.id} overlaps ${b.p.t}`);
    }
  }
  // connectivity
  const adj = new Map<string, Set<string>>(); L.rooms.forEach((r) => adj.set(r.id, new Set()));
  for (const d of L.doors) { if (d.kind === 'window') continue; const rs = doorRooms.get(d.id) ?? []; if (rs.length === 2) { adj.get(rs[0].id)!.add(rs[1].id); adj.get(rs[1].id)!.add(rs[0].id); } }
  // elevator link
  adj.get('B_lift')!.add('C_lift'); adj.get('C_lift')!.add('B_lift');
  const seen = new Set<string>(['A_lounge']); const q = ['A_lounge'];
  while (q.length) { const c = q.pop()!; adj.get(c)!.forEach((n) => { if (!seen.has(n)) { seen.add(n); q.push(n); } }); }
  for (const r of L.rooms) if (!seen.has(r.id)) out.push(`UNREACHABLE ROOM ${r.id}`);
  return out;
}
