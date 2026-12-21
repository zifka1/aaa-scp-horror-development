import * as THREE from 'three';
import type { QualityProfile } from './config';

/**
 * Procedural PBR texture factory. Every material gets a tileable albedo, a tangent-space normal map
 * derived from a real height field, and an ORM map (R = ambient occlusion, G = roughness, B = metalness).
 */
export interface MatSpec {
  base: [number, number, number]; var?: number; grain?: number; pores?: number; bump?: number;
  rough?: [number, number]; metal?: number; stains?: number; streaks?: number; cracks?: number; scratches?: number; rust?: number;
  tiles?: { n: number; grout: [number, number, number]; gw: number; vr: number };
  panels?: { nx: number; ny: number; rivets?: boolean };
  dado?: { h: number; color: [number, number, number] };
  hazard?: boolean; weave?: number; wood?: boolean; seed: number; hero?: boolean; scale: number; soft?: boolean;
}

function hash(ix: number, iy: number, s: number) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function vn(x: number, y: number, px: number, py: number, s: number) {
  const fx = x * px, fy = y * py; const ix = Math.floor(fx), iy = Math.floor(fy);
  const tx = fx - ix, ty = fy - iy; const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const x0 = ix % px, y0 = iy % py, x1 = (ix + 1) % px, y1 = (iy + 1) % py;
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(x: number, y: number, p: number, oct: number, s: number) {
  let v = 0, a = 0.5, t = 0, pp = p;
  for (let i = 0; i < oct; i++) { v += a * vn(x, y, pp, pp, s + i * 17); t += a; a *= 0.5; pp *= 2; }
  return v / t;
}
function mulberry(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function canvas(w: number, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export interface TexSet { map: THREE.CanvasTexture; normal: THREE.CanvasTexture; orm: THREE.CanvasTexture; }

function finish(c: HTMLCanvasElement, srgb: boolean, aniso: number, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}

function wrapDraw(N: number, fn: (ox: number, oy: number) => void) { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) fn(ox, oy); }

export function makeSet(spec: MatSpec, N: number, aniso: number): TexSet {
  const rnd = mulberry(spec.seed); const S = N / 512;
  const cc = canvas(N), ch = canvas(N); const c = cc.getContext('2d', { willReadFrequently: true })!, h = ch.getContext('2d', { willReadFrequently: true })!;
  h.fillStyle = 'rgb(128,128,128)'; h.fillRect(0, 0, N, N);
  const metal = spec.metal ?? 0;
  // --- overlays: cracks, scratches, stains, streaks, rivets, seams ---
  const crack = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
    const pts: [number, number][] = [[x, y]];
    for (let i = 0; i < len; i++) { ang += (rnd() - 0.5) * 0.9; x += Math.cos(ang) * 4 * S; y += Math.sin(ang) * 4 * S; pts.push([x, y]); if (rnd() < 0.04 && len > 12) crack(x, y, ang + (rnd() - 0.5) * 2, len * 0.4 | 0, w * 0.7, depth); }
    wrapDraw(N, (ox, oy) => {
      c.strokeStyle = 'rgba(15,12,10,0.55)'; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0] + ox, p[1] + oy) : c.moveTo(p[0] + ox, p[1] + oy)); c.stroke();
      h.strokeStyle = `rgba(0,0,0,${depth})`; h.lineWidth = w * 1.4; h.beginPath(); pts.forEach((p, i) => i ? h.lineTo(p[0] + ox, p[1] + oy) : h.moveTo(p[0] + ox, p[1] + oy)); h.stroke();
    });
  };
  for (let i = 0; i < (spec.cracks ?? 0) * 10; i++) crack(rnd() * N, rnd() * N, rnd() * 6.28, 8 + (rnd() * 40) | 0, Math.max(1, 1.2 * S), 0.7);
  for (let i = 0; i < (spec.scratches ?? 0) * 220; i++) {
    const x = rnd() * N, y = rnd() * N, a = (rnd() < 0.6 ? 0 : rnd() * 3.14) + (rnd() - 0.5) * 0.3, l = (6 + rnd() * 40) * S;
    wrapDraw(N, (ox, oy) => {
      c.strokeStyle = metal > 0.3 ? `rgba(210,205,195,${0.1 + rnd() * 0.25})` : `rgba(30,25,20,${0.15 + rnd() * 0.2})`; c.lineWidth = Math.max(0.6, 0.8 * S);
      c.beginPath(); c.moveTo(x + ox, y + oy); c.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke();
      h.strokeStyle = 'rgba(0,0,0,0.25)'; h.lineWidth = Math.max(0.6, 0.8 * S); h.beginPath(); h.moveTo(x + ox, y + oy); h.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); h.stroke();
    });
  }
  for (let i = 0; i < (spec.stains ?? 0) * 14; i++) {
    const x = rnd() * N, y = rnd() * N, r = (20 + rnd() * 90) * S;
    wrapDraw(N, (ox, oy) => { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); const k = rnd() < 0.5 ? '45,38,28' : '30,36,34'; g.addColorStop(0, `rgba(${k},${0.1 + rnd() * 0.22})`); g.addColorStop(0.7, `rgba(${k},${0.05})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); });
  }
  for (let i = 0; i < (spec.streaks ?? 0) * 22; i++) {
    const x = rnd() * N, y = rnd() * N, l = (50 + rnd() * 220) * S, w = (2 + rnd() * 9) * S;
    wrapDraw(N, (ox, oy) => { const g = c.createLinearGradient(0, y + oy, 0, y + oy + l); const k = metal > 0.3 ? '90,45,20' : '38,34,28'; g.addColorStop(0, `rgba(${k},0)`); g.addColorStop(0.15, `rgba(${k},${0.12 + rnd() * 0.12})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x + ox, y + oy, w, l); });
  }
  if (spec.panels) {
    const { nx, ny, rivets } = spec.panels; const pw = N / nx, ph = N / ny;
    c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = Math.max(1, 1.6 * S); h.strokeStyle = 'rgba(0,0,0,0.9)'; h.lineWidth = Math.max(1.5, 2.4 * S);
    for (let i = 0; i < nx; i++) { c.beginPath(); c.moveTo(i * pw, 0); c.lineTo(i * pw, N); c.stroke(); h.beginPath(); h.moveTo(i * pw, 0); h.lineTo(i * pw, N); h.stroke(); }
    for (let j = 0; j < ny; j++) { c.beginPath(); c.moveTo(0, j * ph); c.lineTo(N, j * ph); c.stroke(); h.beginPath(); h.moveTo(0, j * ph); h.lineTo(N, j * ph); h.stroke(); }
    if (rivets) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (const [dx, dy] of [[8, 8], [pw / S - 8, 8], [8, ph / S - 8], [pw / S - 8, ph / S - 8]]) {
      const x = i * pw + dx * S, y = j * ph + dy * S; c.fillStyle = 'rgba(25,25,25,0.7)'; c.beginPath(); c.arc(x, y, 2.4 * S, 0, 6.3); c.fill(); h.fillStyle = 'rgba(255,255,255,0.9)'; h.beginPath(); h.arc(x, y, 2.4 * S, 0, 6.3); h.fill();
    }
  }
  const D = c.getImageData(0, 0, N, N).data, HD = h.getImageData(0, 0, N, N).data;
  // --- per pixel synthesis ---
  const alb = new Uint8ClampedArray(N * N * 4), ht = new Float32Array(N * N), orm = new Uint8ClampedArray(N * N * 4);
  const [br, bg, bb] = spec.base; const vr = spec.var ?? 0.15, gr = spec.grain ?? 0.06, pores = spec.pores ?? 0, rs = spec.rust ?? 0;
  const [rl, rh] = spec.rough ?? [0.7, 0.95]; const sd = spec.seed;
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N, i = y * N + x, i4 = i * 4;
      const n1 = fbm(u, v, 3, 4, sd), n2 = spec.soft ? 0.5 : fbm(u, v, 24, 3, sd + 40), g = hash(x, y, sd + 7);
      let R = br, G = bg, B = bb; let hh = 0.5 + (n1 - 0.5) * 0.25 + (n2 - 0.5) * 0.3 + (g - 0.5) * gr * 1.2;
      let rough = rl + (rh - rl) * (0.5 + (n2 - 0.5) * 1.4); let ao = 1; let met = metal; let m = 1 + (n1 - 0.5) * vr * 2.2 + (g - 0.5) * gr;
      if (spec.dado && (1 - v) < spec.dado.h) { const d = spec.dado.color; const t = 1 - v; R = d[0]; G = d[1]; B = d[2]; if (t > spec.dado.h - 0.012) { m *= 1.25; hh += 0.08; } }
      if (spec.tiles) {
        const t = spec.tiles; const fx = (u * t.n) % 1, fy = (v * t.n) % 1; const e = Math.min(fx, 1 - fx, fy, 1 - fy);
        const tid = hash(Math.floor(u * t.n), Math.floor(v * t.n), sd + 3);
        m *= 1 + (tid - 0.5) * t.vr;
        if (e < t.gw) { R = t.grout[0]; G = t.grout[1]; B = t.grout[2]; hh -= 0.28; ao *= 0.55; m *= 0.9; } else hh += Math.min(0.06, e * 0.5) - 0.03 + (tid - 0.5) * 0.02;
      }
      if (spec.hazard) { const k = ((x + y) / (N / 8)) % 1; if (k < 0.5) { R = 28; G = 26; B = 22; } else { R = 214; G = 170; B = 20; } }
      if (spec.weave) { const w = Math.sin(x * 0.5 * (N / 256)) * Math.sin(y * 0.5 * (N / 256)); hh += w * spec.weave; m *= 1 + w * 0.06; }
      if (spec.wood) { const gl = Math.sin((v * 22 + n1 * 7 + fbm(u, v, 40, 2, sd + 9) * 1.5) * 6.28); m *= 0.82 + 0.18 * gl; hh += gl * 0.03; }
      if (pores > 0) { const p = vn(u, v, 192, 192, sd + 5); if (p > 1 - pores * 0.18) { const d = (p - (1 - pores * 0.18)) / (pores * 0.18); m *= 1 - 0.35 * d; hh -= 0.25 * d; ao *= 1 - 0.35 * d; } }
      R *= m; G *= m; B *= m;
      if (rs > 0) { const r = sstep(0.5, 0.72, fbm(u, v, 5, 4, sd + 55)) * rs * (0.6 + 0.4 * fbm(u, v, 48, 2, sd + 60)); if (r > 0.01) { R += (118 - R) * r; G += (58 - G) * r; B += (26 - B) * r; rough = rough + (0.9 - rough) * r; met *= 1 - r * 0.85; hh += r * 0.12 * (g - 0.3); } }
      const a = D[i4 + 3] / 255; if (a > 0) { R += (D[i4] - R) * a; G += (D[i4 + 1] - G) * a; B += (D[i4 + 2] - B) * a; ao *= 1 - a * 0.25; }
      hh += (HD[i4] - 128) / 255 * 1.1;
      ao *= 0.75 + 0.25 * sstep(0.2, 0.7, hh + 0.1);
      alb[i4] = R; alb[i4 + 1] = G; alb[i4 + 2] = B; alb[i4 + 3] = 255; ht[i] = hh;
      orm[i4] = ao * 255; orm[i4 + 1] = Math.min(1, Math.max(0.04, rough)) * 255; orm[i4 + 2] = Math.min(1, Math.max(0, met)) * 255; orm[i4 + 3] = 255;
    }
  }
  const nrm = new Uint8ClampedArray(N * N * 4); const str = (spec.bump ?? 1) * 3.2 * Math.max(1, N / 512) * 0.6;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const xm = (x + N - 1) % N, xp = (x + 1) % N, ym = (y + N - 1) % N, yp = (y + 1) % N;
    const dx = (ht[y * N + xp] - ht[y * N + xm]) * str, dy = (ht[yp * N + x] - ht[ym * N + x]) * str;
    const l = 1 / Math.hypot(dx, dy, 1); const i4 = (y * N + x) * 4;
    nrm[i4] = (-dx * l * 0.5 + 0.5) * 255; nrm[i4 + 1] = (dy * l * 0.5 + 0.5) * 255; nrm[i4 + 2] = (l * 0.5 + 0.5) * 255; nrm[i4 + 3] = 255;
  }
  const out = (d: Uint8ClampedArray) => { const cv = canvas(N); cv.getContext('2d')!.putImageData(new ImageData(d as any, N, N), 0, 0); return cv; };
  return { map: finish(out(alb), true, aniso), normal: finish(out(nrm), false, aniso), orm: finish(out(orm), false, aniso) };
}

/** SCP-173 skin: cylindrical map (u around the body, front at u=.5; v = height/2m). Painted after the reference photo. */
export function make173Skin(N: number, aniso: number): TexSet {
  const W = N, H = N * 2; const kx = 4.7 * N / 1024, ky = H / 460;
  const X = (px: number) => W * 0.5 + (px - 233) * kx, Y = (py: number) => (py - 8) * ky;
  const paint = canvas(W, H), hp = canvas(W, H); const p = paint.getContext('2d')!, q = hp.getContext('2d', { willReadFrequently: true })!;
  q.fillStyle = 'rgb(128,128,128)'; q.fillRect(0, 0, W, H);
  const blob = (ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((pt, i) => i ? ctx.lineTo(X(pt[0]), Y(pt[1])) : ctx.moveTo(X(pt[0]), Y(pt[1]))); ctx.closePath(); ctx.fill(); };
  const ell = (ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, fill: string, rot = 0) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(X(cx), Y(cy), rx * kx, ry * ky, rot, 0, 6.3); ctx.fill(); };
  p.filter = `blur(${Math.max(1, N / 700)}px)`;
  // red war-paint: flame rising from the brow to a point, wide base around the slit, lobes toward the mouth
  blob(p, [[238, 24], [243, 38], [247, 52], [252, 66], [256, 80], [258, 92], [250, 98], [244, 104], [238, 112], [232, 104], [226, 98], [218, 92], [220, 80], [224, 66], [229, 52], [233, 38]], 'rgb(168,34,20)');
  blob(p, [[238, 24], [241, 40], [244, 52], [238, 60], [232, 52], [235, 40]], 'rgb(196,54,26)');
  ell(p, 216, 70, 8.5, 8, 'rgb(128,132,48)'); ell(p, 259, 69, 8.5, 8, 'rgb(122,130,46)');
  ell(p, 217, 70, 3, 3, 'rgb(70,78,28)'); ell(p, 259, 69, 3, 3, 'rgb(70,78,28)');
  ell(p, 219, 92, 7.5, 10, 'rgb(18,14,12)', 0.12); ell(p, 255, 92, 7.5, 10, 'rgb(18,14,12)', -0.12);
  ell(p, 238, 72, 4.6, 21, 'rgb(14,10,9)');
  ell(p, 238, 99, 3.2, 3.2, 'rgb(20,12,10)'); ell(p, 238, 108, 5.5, 3, 'rgb(24,10,8)');
  ell(p, 183, 78, 4, 5, 'rgb(172,48,28)');
  ell(p, 236, 200, 40, 55, 'rgba(120,90,60,0.10)');
  p.filter = 'none';
  // carved recesses (height)
  q.filter = 'blur(2px)';
  const dent = (cx: number, cy: number, rx: number, ry: number, v: number) => { q.fillStyle = `rgb(${v},${v},${v})`; q.beginPath(); q.ellipse(X(cx), Y(cy), rx * kx, ry * ky, 0, 0, 6.3); q.fill(); };
  dent(238, 72, 6, 23, 30); dent(219, 92, 8, 11, 55); dent(255, 92, 8, 11, 55); dent(216, 70, 9, 9, 175); dent(259, 69, 9, 9, 175); dent(238, 108, 6, 4, 50);
  q.filter = 'none';
  const PD = p.getImageData(0, 0, W, H).data, QD = q.getImageData(0, 0, W, H).data;
  const alb = new Uint8ClampedArray(W * H * 4), nrmH = new Float32Array(W * H), orm = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) {
    const v = 1 - y / H; // 0 floor … 1 top
    for (let x = 0; x < W; x++) {
      const u = x / W, i = y * W + x, i4 = i * 4;
      const n1 = fbm(u, v, 4, 4, 91), n2 = fbm(u, v, 32, 3, 92), gr = hash(x, y, 93);
      // craquelure: iso-contour of 2 noise fields forms a crazed network like aged glaze
      const cr1 = Math.abs(vn(u, v, 56, 112, 94) - 0.5), cr2 = Math.abs(vn(u, v, 110, 220, 95) - 0.5), cr3 = Math.abs(vn(u, v, 28, 56, 96) - 0.5);
      const crack = Math.max(1 - sstep(0, 0.022, cr1), 1 - sstep(0, 0.016, cr2) * 1.0, (1 - sstep(0, 0.03, cr3)) * 0.8);
      // base: warm tan lighter at head, darker/browner toward feet
      const head = sstep(0.66, 0.78, v), low = 1 - sstep(0.0, 0.42, v);
      let R = 206 + head * 8 - low * 30, G = 182 + head * 6 - low * 34, B = 144 + head * 4 - low * 36;
      const m = 1 + (n1 - 0.5) * 0.22 + (n2 - 0.5) * 0.1 + (gr - 0.5) * 0.05; R *= m; G *= m; B *= m;
      const dirt = sstep(0.5, 0.8, fbm(u, v, 6, 4, 97)) * (0.25 + low * 0.5); R -= dirt * 55; G -= dirt * 62; B -= dirt * 60;
      const pa = PD[i4 + 3] / 255; if (pa > 0) { R += (PD[i4] - R) * pa; G += (PD[i4 + 1] - G) * pa; B += (PD[i4 + 2] - B) * pa; }
      const ck = crack * 0.62; R *= 1 - ck * 0.75; G *= 1 - ck * 0.8; B *= 1 - ck * 0.85;
      alb[i4] = R; alb[i4 + 1] = G; alb[i4 + 2] = B; alb[i4 + 3] = 255;
      const hh = 0.5 + (n2 - 0.5) * 0.18 + (gr - 0.5) * 0.04 - crack * 0.3 + (QD[i4] - 128) / 255 * 1.4 + (PD[i4 + 3] > 40 ? 0.02 : 0);
      nrmH[i] = hh;
      orm[i4] = (1 - crack * 0.5) * (0.85 + 0.15 * n2) * 255; orm[i4 + 1] = Math.min(1, 0.82 + (n2 - 0.5) * 0.2 + (pa > 0.4 ? -0.1 : 0)) * 255; orm[i4 + 2] = 0; orm[i4 + 3] = 255;
    }
  }
  const nrm = new Uint8ClampedArray(W * H * 4); const str = 3.4;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const xm = (x + W - 1) % W, xp = (x + 1) % W, ym = Math.max(0, y - 1), yp = Math.min(H - 1, y + 1);
    const dx = (nrmH[y * W + xp] - nrmH[y * W + xm]) * str, dy = (nrmH[yp * W + x] - nrmH[ym * W + x]) * str; const l = 1 / Math.hypot(dx, dy, 1); const i4 = (y * W + x) * 4;
    nrm[i4] = (-dx * l * 0.5 + 0.5) * 255; nrm[i4 + 1] = (dy * l * 0.5 + 0.5) * 255; nrm[i4 + 2] = (l * 0.5 + 0.5) * 255; nrm[i4 + 3] = 255;
  }
  const out = (d: Uint8ClampedArray) => { const cv = canvas(W, H); cv.getContext('2d')!.putImageData(new ImageData(d as any, W, H), 0, 0); return cv; };
  const set: TexSet = { map: finish(out(alb), true, aniso, false), normal: finish(out(nrm), false, aniso, false), orm: finish(out(orm), false, aniso, false) };
  for (const t of [set.map, set.normal, set.orm]) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; }
  return set;
}

/* ---------- small utility textures ---------- */
export function screenTexture(kind: 'green' | 'blue' | 'amber' | 'noise' | 'cam', lines: string[] = []): THREE.CanvasTexture {
  const c = canvas(256, 160); const g = c.getContext('2d')!; const col = kind === 'green' ? '#5dff9a' : kind === 'blue' ? '#7fb6ff' : kind === 'amber' ? '#ffb347' : '#cfd';
  g.fillStyle = kind === 'blue' ? '#06142a' : kind === 'amber' ? '#1a0e02' : '#02130a'; g.fillRect(0, 0, 256, 160);
  if (kind === 'noise') { const d = g.createImageData(256, 160); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 120; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }
  else if (kind === 'cam') { g.fillStyle = '#10201a'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#3a6'; g.strokeRect(6, 6, 244, 148); g.fillStyle = '#5f8'; g.font = '10px monospace'; g.fillText('CAM 03  NO SIGNAL', 12, 20); }
  else { g.fillStyle = col; g.font = '10px monospace'; const L = lines.length ? lines : ['> SYSTEM STATUS', '  POWER ......... EMERG', '  NET ........... DOWN', '  USER ......... NONE', '', '> _']; L.forEach((l, i) => g.fillText(l, 8, 16 + i * 12)); }
  g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 160; y += 2) g.fillRect(0, y, 256, 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function glassTexture(): THREE.CanvasTexture {
  const c = canvas(512); const g = c.getContext('2d')!; g.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(255,255,255,${Math.random() * 0.22})`; g.lineWidth = 0.7; const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.28, l = 10 + Math.random() * 90; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (let i = 0; i < 24; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 15 + Math.random() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(210,215,205,0.14)'); gr.addColorStop(1, 'rgba(210,215,205,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.fillStyle = 'rgba(140,150,140,0.06)'; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function beamTexture(): THREE.CanvasTexture {
  const c = canvas(256); const g = c.getContext('2d')!; const gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#f2f2ee'); gr.addColorStop(0.62, '#8a8a86'); gr.addColorStop(0.82, '#2a2a28'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 6; i++) { g.strokeStyle = `rgba(0,0,0,${0.04 + i * 0.01})`; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 30 + i * 16, 0, 6.3); g.stroke(); }
  g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(124, 0, 8, 256); // the filament shadow
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function softDot(): THREE.CanvasTexture {
  const c = canvas(64); const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function lensDirtTexture(): THREE.CanvasTexture {
  const c = canvas(512, 288); const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 288);
  for (let i = 0; i < 40; i++) { const x = Math.random() * 512, y = Math.random() * 288, r = 6 + Math.random() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${0.1 + Math.random() * 0.25})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 3; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 288, 20 + Math.random() * 60, 0, 1 + Math.random() * 2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); return t;
}

/** Text decals: signs, stencils, warnings, blood, scorch marks. */
const decalCache = new Map<string, THREE.CanvasTexture>();
export function decalTexture(kind: string, text = ''): THREE.CanvasTexture {
  const key = kind + '|' + text; const hit = decalCache.get(key); if (hit) return hit;
  const W = 512, H = kind === 'sign' || kind === 'warning' || kind === 'stencil' ? 192 : 512; const c = canvas(W, H); const g = c.getContext('2d')!; g.clearRect(0, 0, W, H);
  const rnd = mulberry(text.length * 7 + kind.length * 31 + 5);
  if (kind === 'blood' || kind === 'bloodwall') {
    for (let i = 0; i < 9; i++) { const x = 256 + (rnd() - 0.5) * 150, y = 256 + (rnd() - 0.5) * 150, r = 22 + rnd() * 80; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(70,6,6,0.85)'); gr.addColorStop(0.7, 'rgba(50,5,5,0.6)'); gr.addColorStop(1, 'rgba(40,4,4,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    if (kind === 'bloodwall') for (let i = 0; i < 14; i++) { const x = 130 + rnd() * 250, l = 60 + rnd() * 260; const gr = g.createLinearGradient(0, 200, 0, 200 + l); gr.addColorStop(0, 'rgba(60,5,5,0.7)'); gr.addColorStop(1, 'rgba(60,5,5,0)'); g.fillStyle = gr; g.fillRect(x, 200, 3 + rnd() * 5, l); }
  } else if (kind === 'stain' || kind === 'water') {
    for (let i = 0; i < 7; i++) { const x = 256 + (rnd() - 0.5) * 220, y = 256 + (rnd() - 0.5) * 220, r = 40 + rnd() * 110; const gr = g.createRadialGradient(x, y, 0, x, y, r); const k = kind === 'water' ? '20,26,28' : '40,34,24'; gr.addColorStop(0, `rgba(${k},0.5)`); gr.addColorStop(0.8, `rgba(${k},0.2)`); gr.addColorStop(1, `rgba(${k},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  } else if (kind === 'scorch') {
    for (let i = 0; i < 8; i++) { const x = 256 + (rnd() - 0.5) * 120, y = 330 - i * 30, r = 40 + rnd() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(8,8,8,0.8)'); gr.addColorStop(1, 'rgba(8,8,8,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  } else if (kind === 'crack') {
    g.strokeStyle = 'rgba(8,8,8,0.8)'; for (let k = 0; k < 4; k++) { let x = 256, y = 256, a = rnd() * 6.28; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 24; i++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); } g.stroke(); }
  } else if (kind === 'handprint') {
    g.fillStyle = 'rgba(60,6,6,0.8)'; g.beginPath(); g.ellipse(256, 300, 50, 60, 0, 0, 6.3); g.fill(); for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(210 + i * 30, 200 - Math.abs(i - 1.5) * 12, 11, 42, (i - 1.5) * 0.12, 0, 6.3); g.fill(); }
  } else {
    const warn = kind === 'warning'; g.fillStyle = warn ? 'rgba(214,170,20,0.92)' : kind === 'stencil' ? 'rgba(0,0,0,0)' : 'rgba(30,34,36,0.95)'; g.fillRect(0, 0, W, H);
    if (warn) { g.fillStyle = '#16140e'; for (let i = -4; i < 14; i++) { g.beginPath(); g.moveTo(i * 50, 0); g.lineTo(i * 50 + 25, 0); g.lineTo(i * 50 + 25 - 60, 30); g.lineTo(i * 50 - 60, 30); g.fill(); g.beginPath(); g.moveTo(i * 50, H); g.lineTo(i * 50 + 25, H); g.lineTo(i * 50 + 25 - 60, H - 30); g.lineTo(i * 50 - 60, H - 30); g.fill(); } }
    g.fillStyle = warn ? '#15130c' : kind === 'stencil' ? 'rgba(210,205,190,0.8)' : '#e8e8e0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = text.split('\n'); const fs = Math.min(86, (H - (warn ? 70 : 20)) / lines.length * 0.9); g.font = `bold ${fs}px "Arial Narrow", Arial, sans-serif`;
    lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * fs * 1.05, W - 30));
    if (!warn && kind === 'sign') { g.strokeStyle = 'rgba(230,230,220,0.6)'; g.lineWidth = 4; g.strokeRect(6, 6, W - 12, H - 12); }
    // wear
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.5})`; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 6, 1 + rnd() * 3); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; decalCache.set(key, t); return t;
}

export function clearDecalCache() { decalCache.forEach((t) => t.dispose()); decalCache.clear(); }
export type { QualityProfile };
