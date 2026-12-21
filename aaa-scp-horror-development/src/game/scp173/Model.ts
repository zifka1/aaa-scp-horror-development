import * as THREE from 'three';
import { make173Skin, type TexSet } from '../textures';

/**
 * SCP-173 sculpture modelled after the reference photograph (front view, 460 px ≈ 2.0 m):
 * tall egg-shaped head (≈26 % of height) that flows into a long neck and a slim torso, thin stick legs with small feet,
 * short spindly arms with round fists (viewer-left fist pulled to the chest, viewer-right arm angled outward).
 * Surface = crazed (craquelure) tan paint with olive-green eye discs, black oval eyes, black slit and red brow/nose flame.
 */
const PROFILE: Array<[number, number, number]> = [ // y, half-width, half-depth
  [0.58, 0.002, 0.002], [0.62, 0.095, 0.068], [0.68, 0.125, 0.085], [0.80, 0.116, 0.084], [0.95, 0.122, 0.088], [1.08, 0.148, 0.097], [1.20, 0.166, 0.102], [1.29, 0.158, 0.098],
  [1.36, 0.125, 0.09], [1.42, 0.092, 0.083], [1.48, 0.084, 0.08], [1.55, 0.098, 0.094], [1.63, 0.126, 0.122], [1.72, 0.146, 0.14], [1.80, 0.153, 0.148], [1.88, 0.145, 0.14], [1.94, 0.118, 0.113], [1.985, 0.065, 0.062], [2.0, 0.003, 0.003],
];
const LEG: Array<[number, number, number]> = [[0.0, 0.002, 0.002], [0.012, 0.032, 0.04], [0.08, 0.035, 0.04], [0.2, 0.04, 0.045], [0.35, 0.05, 0.052], [0.5, 0.058, 0.062], [0.62, 0.068, 0.07], [0.68, 0.07, 0.07]];

function cr(p0: number, p1: number, p2: number, p3: number, t: number) { return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t); }
function sample(profile: Array<[number, number, number]>, n: number) {
  const out: Array<[number, number, number]> = []; const L = profile.length;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1) * (L - 1); const k = Math.min(L - 2, Math.floor(f)); const t = f - k; const g = (j: number) => profile[Math.max(0, Math.min(L - 1, j))];
    out.push([cr(g(k - 1)[0], g(k)[0], g(k + 1)[0], g(k + 2)[0], t), Math.max(0.001, cr(g(k - 1)[1], g(k)[1], g(k + 1)[1], g(k + 2)[1], t)), Math.max(0.001, cr(g(k - 1)[2], g(k)[2], g(k + 1)[2], g(k + 2)[2], t))]);
  }
  return out;
}
const lump = (x: number, y: number, z: number) => 0.0045 * Math.sin(x * 41 + z * 23 + y * 7) + 0.0035 * Math.sin(y * 53 + x * 17 + 1.3) + 0.0025 * Math.sin(z * 61 + y * 29 + 2.1) + 0.002 * Math.sin((x + z) * 97 + y * 13);

function ringBody(profile: Array<[number, number, number]>, rings: number, seg: number, cx: number, cz: number, uvOffset: number, vMul: number, yaw = 0): THREE.BufferGeometry {
  const rs = sample(profile, rings); const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j < rings; j++) {
    const [y, rx, rz] = rs[j];
    for (let i = 0; i <= seg; i++) {
      const phi = (i / seg) * Math.PI * 2 - Math.PI; let x = rx * Math.sin(phi), z = rz * Math.cos(phi);
      if (yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); const xx = x * c + z * s, zz = -x * s + z * c; x = xx; z = zz; }
      pos.push(cx + x, y, cz + z); uv.push(i / seg + uvOffset, y * vMul);
    }
  }
  for (let j = 0; j < rings - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

function tube(points: THREE.Vector3[], radii: number[], seg: number, v0: number, v1: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points); const N = 16; const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= N; j++) {
    const t = j / N; const p = curve.getPoint(t), tg = curve.getTangent(t).normalize(); const up = Math.abs(tg.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const n1 = new THREE.Vector3().crossVectors(tg, up).normalize(), n2 = new THREE.Vector3().crossVectors(tg, n1).normalize(); const ri = t * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(ri)); const r = radii[k] + (radii[k + 1] - radii[k]) * (ri - k);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; const q = n1.clone().multiplyScalar(Math.cos(a) * r).add(n2.clone().multiplyScalar(Math.sin(a) * r * 0.92)); pos.push(p.x + q.x, p.y + q.y, p.z + q.z); uv.push(i / seg, v0 + (v1 - v0) * t); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function ellipsoid(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, v: number, rot = 0): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 20, 14); g.scale(rx, ry, rz); g.rotateY(rot); g.translate(cx, cy, cz); const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), v + uv.getY(i) * 0.03); return g;
}

export interface SCP173Model { group: THREE.Group; body: THREE.Group; samples: THREE.Vector3[]; dispose: () => void; headLocal: THREE.Vector3; }

export function createSCP173(tex: number, aniso: number): SCP173Model {
  const skin: TexSet = make173Skin(Math.min(1024, tex), aniso);
  const geos: THREE.BufferGeometry[] = [];
  const torso = ringBody(PROFILE, 110, 56, 0, 0, 0, 0.5);
  const legL = ringBody(LEG, 24, 20, -0.092, 0.0, 0, 0.5, 0.06), legR = ringBody(LEG, 24, 20, 0.092, 0.0, 0, 0.5, -0.06);
  const armL = tube([new THREE.Vector3(-0.15, 1.27, 0), new THREE.Vector3(-0.205, 1.2, 0.025), new THREE.Vector3(-0.215, 1.15, 0.07), new THREE.Vector3(-0.17, 1.125, 0.15)], [0.036, 0.034, 0.031, 0.03], 12, 0.42, 0.5);
  const armR = tube([new THREE.Vector3(0.15, 1.27, 0), new THREE.Vector3(0.23, 1.22, 0.01), new THREE.Vector3(0.28, 1.15, 0.04), new THREE.Vector3(0.305, 1.125, 0.11)], [0.036, 0.034, 0.031, 0.03], 12, 0.42, 0.5);
  const fistL = ellipsoid(-0.165, 1.12, 0.17, 0.052, 0.05, 0.056, 0.45), fistR = ellipsoid(0.31, 1.115, 0.13, 0.05, 0.048, 0.055, 0.45);
  const footL = ellipsoid(-0.095, 0.03, 0.035, 0.042, 0.032, 0.088, 0.02, 0.06), footR = ellipsoid(0.095, 0.03, 0.035, 0.042, 0.032, 0.088, 0.02, -0.06);
  const parts = [torso, legL, legR, armL, armR, fistL, fistR, footL, footR];
  // make everything share the same attributes then displace for a hand-made, lumpy sculpt
  const merged = mergeParts(parts); parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  const p = merged.attributes.position as THREE.BufferAttribute, n = merged.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const d = lump(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); }
  merged.computeVertexNormals(); weldSeams(merged);
  geos.push(merged);
  const mat = new THREE.MeshStandardMaterial({ map: skin.map, normalMap: skin.normal, normalScale: new THREE.Vector2(1.3, 1.3), aoMap: skin.orm, roughnessMap: skin.orm, roughness: 1, metalness: 0, envMapIntensity: 0.35 });
  const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  const body = new THREE.Group(); body.add(mesh); const group = new THREE.Group(); group.add(body);
  const S = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const samples = [S(0, 1.78, 0), S(0, 1.93, 0), S(0, 1.82, 0.13), S(-0.1, 1.7, 0.08), S(0.1, 1.7, 0.08), S(0, 1.2, 0.05), S(-0.15, 1.27, 0), S(0.15, 1.27, 0), S(0, 0.85, 0), S(-0.09, 0.4, 0), S(0.09, 0.4, 0), S(-0.09, 0.08, 0.05), S(0.09, 0.08, 0.05)];
  return { group, body, samples, headLocal: S(0, 1.75, 0), dispose: () => { geos.forEach((g) => g.dispose()); mat.dispose(); skin.map.dispose(); skin.normal.dispose(); skin.orm.dispose(); } };
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let total = 0, ti = 0; parts.forEach((g) => { total += g.attributes.position.count; ti += g.index!.count; });
  const pos = new Float32Array(total * 3), uv = new Float32Array(total * 2), idx = new Uint32Array(ti); let vo = 0, io = 0;
  for (const g of parts) { pos.set(g.attributes.position.array as Float32Array, vo * 3); uv.set(g.attributes.uv.array as Float32Array, vo * 2); const gi = g.index!.array; for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo; vo += g.attributes.position.count; io += gi.length; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(new THREE.BufferAttribute(idx, 1)); return m;
}
/** average normals of the duplicated seam vertices on the torso/legs so there is no visible crease at the back */
function weldSeams(g: THREE.BufferGeometry) {
  const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute; const map = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; const a = map.get(k); if (a) a.push(i); else map.set(k, [i]); }
  map.forEach((a) => { if (a.length < 2) return; let x = 0, y = 0, z = 0; a.forEach((i) => { x += n.getX(i); y += n.getY(i); z += n.getZ(i); }); const l = Math.hypot(x, y, z) || 1; a.forEach((i) => n.setXYZ(i, x / l, y / l, z / l)); });
}
