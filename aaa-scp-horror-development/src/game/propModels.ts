import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Collects primitives per material (world-space planar UVs) so each room merges into a handful of draw calls. */
export class PropBuilder {
  parts = new Map<string, THREE.BufferGeometry[]>();
  private B = new THREE.Matrix4();
  private L = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  constructor(private uvScale: Map<string, number>) {}

  base(x: number, y: number, z: number, ry = 0) { this.B.makeRotationY(ry).setPosition(x, y, z); return this; }

  private push(mat: string, g: THREE.BufferGeometry, cx: number, cy: number, cz: number, rx = 0, ry = 0, rz = 0) {
    this.e.set(rx, ry, rz); this.q.setFromEuler(this.e);
    this.L.compose(new THREE.Vector3(cx, cy, cz), this.q, new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(this.L); g.applyMatrix4(this.B);
    const sc = this.uvScale.get(mat) ?? 1;
    if (sc > 0) worldUV(g, sc);
    let a = this.parts.get(mat); if (!a) this.parts.set(mat, (a = [])); a.push(g);
  }
  box(mat: string, cx: number, cy: number, cz: number, w: number, h: number, d: number, ry = 0, rx = 0, rz = 0) { this.push(mat, new THREE.BoxGeometry(w, h, d), cx, cy, cz, rx, ry, rz); }
  /** box from min corner to max corner in local space */
  bb(mat: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) { this.box(mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); }
  cyl(mat: string, cx: number, cy: number, cz: number, rt: number, rb: number, h: number, seg = 14, axis: 'y' | 'x' | 'z' = 'y') {
    this.push(mat, new THREE.CylinderGeometry(rt, rb, h, seg), cx, cy, cz, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0);
  }
  sph(mat: string, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, seg = 12) {
    const g = new THREE.SphereGeometry(1, seg, Math.max(6, seg >> 1)); g.scale(rx, ry, rz); this.push(mat, g, cx, cy, cz);
  }
  merged(): Map<string, THREE.BufferGeometry> {
    const out = new Map<string, THREE.BufferGeometry>();
    this.parts.forEach((arr, k) => { const g = arr.length === 1 ? arr[0] : mergeGeometries(arr, false); if (g) out.set(k, g); arr.forEach((a) => { if (a !== g) a.dispose(); }); });
    this.parts.clear(); return out;
  }
}

export function worldUV(g: THREE.BufferGeometry, scale: number) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); } else if (ay >= az) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / scale, v / scale);
  }
  uv.needsUpdate = true;
}

function rng(seed: number) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

type PF = (b: PropBuilder, o: Record<string, any>, rd: () => number) => void;
const screenMat = (o: Record<string, any>) => ('screen' + (o.screen ?? 'G'));

const PF_: Record<string, PF> = {
  desk: (b) => {
    b.box('woodM', 0, 0.735, 0, 1.6, 0.04, 0.8); b.box('metalDark', 0, 0.71, 0, 1.56, 0.02, 0.76);
    b.box('metalPaint', -0.76, 0.35, 0, 0.04, 0.7, 0.74); b.box('metalPaint', 0.76, 0.35, 0, 0.04, 0.7, 0.74); b.box('metalPaint', 0, 0.5, -0.36, 1.5, 0.4, 0.02);
    b.box('metalPaint', 0.45, 0.32, 0, 0.5, 0.58, 0.7); for (let i = 0; i < 3; i++) { b.box('metalDark', 0.45, 0.12 + i * 0.19, 0.355, 0.44, 0.012, 0.008); b.box('steel', 0.45, 0.17 + i * 0.19, 0.362, 0.14, 0.015, 0.015); }
  },
  chair: (b, o, rd) => {
    const a = (o.turn ?? 0); b.cyl('metalDark', 0, 0.25, 0, 0.025, 0.025, 0.4, 8); b.box('fabric', 0, 0.47, 0, 0.46, 0.07, 0.44, a);
    b.box('fabric', 0, 0.76, -0.21, 0.42, 0.46, 0.05, 0, -0.1); for (let i = 0; i < 5; i++) { const t = i / 5 * 6.283; b.box('metalDark', Math.sin(t) * 0.13, 0.06, Math.cos(t) * 0.13, 0.04, 0.03, 0.27, t); b.cyl('rubber', Math.sin(t) * 0.25, 0.035, Math.cos(t) * 0.25, 0.03, 0.03, 0.04, 8, 'x'); }
    b.box('metalDark', -0.25, 0.62, 0, 0.03, 0.03, 0.3); b.box('metalDark', 0.25, 0.62, 0, 0.03, 0.03, 0.3); void rd;
  },
  sofa: (b) => {
    b.box('fabric', 0, 0.22, 0, 1.9, 0.3, 0.85); b.box('fabric', 0, 0.46, 0, 1.5, 0.14, 0.7); b.box('fabric', 0, 0.62, -0.36, 1.6, 0.46, 0.14); b.box('fabric', -0.85, 0.45, 0, 0.18, 0.4, 0.85); b.box('fabric', 0.85, 0.45, 0, 0.18, 0.4, 0.85);
    for (const x of [-0.85, 0.85]) for (const z of [-0.35, 0.35]) b.box('metalDark', x, 0.03, z, 0.06, 0.06, 0.06);
  },
  table: (b) => { b.box('woodM', 0, 0.73, 0, 1.2, 0.04, 0.7); for (const x of [-0.55, 0.55]) for (const z of [-0.3, 0.3]) b.box('steel', x, 0.355, z, 0.04, 0.71, 0.04); b.box('steel', 0, 0.62, 0, 1.1, 0.03, 0.04); },
  mtable: (b) => { b.box('woodM', 0, 0.73, 0, 3.2, 0.05, 1.3); b.box('metalDark', 0, 0.69, 0, 3.0, 0.04, 1.1); for (const x of [-1.2, 1.2]) { b.box('metalDark', x, 0.34, 0, 0.1, 0.68, 0.9); b.box('metalDark', x, 0.02, 0, 0.1, 0.04, 1.2); } },
  console: (b, o) => {
    b.box('metalDark', 0, 0.35, 0, 1.38, 0.7, 0.76); b.box('plasticDark', 0, 0.74, 0.1, 1.4, 0.06, 0.6);
    b.box('metalDark', 0, 0.9, -0.2, 1.38, 0.4, 0.08, 0, -0.3); b.box(screenMat(o), -0.35, 0.92, -0.16, 0.5, 0.3, 0.02, 0, -0.3); b.box(screenMat({ screen: 'B' }), 0.35, 0.92, -0.16, 0.5, 0.3, 0.02, 0, -0.3);
    for (let i = 0; i < 8; i++) b.box(i % 3 === 0 ? 'emissiveRed' : 'emissiveGreen', -0.5 + i * 0.14, 0.775, 0.22, 0.04, 0.012, 0.04);
    b.box('steel', 0, 0.02, 0.3, 1.3, 0.04, 0.04);
  },
  recdesk: (b) => {
    b.box('woodM', 0, 0.55, 0.1, 4.0, 1.1, 0.7); b.box('plasticDark', 0, 1.105, 0.0, 4.04, 0.05, 1.0); b.box('metalPaint', 0, 0.85, -0.26, 3.9, 0.5, 0.04);
    b.box('steel', 0, 0.06, 0.46, 3.9, 0.08, 0.04); for (let i = 0; i < 6; i++) b.box('plasticDark', -1.7 + i * 0.68, 0.55, 0.46, 0.5, 0.8, 0.02);
  },
  counter: (b) => { b.box('plastic', 0, 0.42, 0, 2.4, 0.84, 0.6); b.box('steel', 0, 0.87, 0, 2.44, 0.05, 0.64); b.box('steel', -0.6, 0.9, 0, 0.5, 0.03, 0.4); b.cyl('steel', -0.6, 1.0, -0.2, 0.015, 0.015, 0.22, 6); for (const x of [-0.4, 0.4, 1.0]) b.box('metalDark', x, 0.4, 0.305, 0.5, 0.7, 0.01); },
  monitor: (b, o) => { b.box('plasticDark', 0, 0.02, 0.02, 0.22, 0.03, 0.16); b.box('plasticDark', 0, 0.12, -0.02, 0.05, 0.2, 0.04); b.box('plasticDark', 0, 0.27, 0, 0.5, 0.32, 0.05); b.box(o.off ? 'screenOff' : screenMat(o), 0, 0.27, 0.027, 0.46, 0.28, 0.004); b.box('emissiveGreen', 0.2, 0.115, 0.027, 0.01, 0.006, 0.004); },
  keyboard: (b) => { b.box('plasticDark', 0, 0.012, 0, 0.45, 0.024, 0.15); b.box('plastic', 0, 0.026, 0, 0.42, 0.006, 0.12); },
  lamp: (b) => { b.cyl('metalDark', 0, 0.015, 0, 0.09, 0.1, 0.03, 10); b.cyl('metalDark', 0, 0.16, 0, 0.012, 0.012, 0.3, 6); b.cyl('yellowM', 0.06, 0.34, 0.03, 0.03, 0.1, 0.12, 10, 'x'); },
  pc: (b) => { b.box('plasticDark', 0, 0.225, 0, 0.22, 0.45, 0.45); b.box('plastic', 0, 0.3, 0.226, 0.16, 0.04, 0.004); b.box('emissiveGreen', 0.07, 0.4, 0.226, 0.01, 0.01, 0.004); },
  paper: (b) => { b.box('paperM', 0, 0.004, 0, 0.3, 0.008, 0.21); b.box('paperM', 0.02, 0.01, 0.01, 0.28, 0.004, 0.2, 0.2); },
  mug: (b) => { b.cyl('porcelain', 0, 0.05, 0, 0.04, 0.035, 0.1, 10); b.box('porcelain', 0.05, 0.05, 0, 0.025, 0.05, 0.01); },
  radio: (b) => { b.box('plasticDark', 0, 0.1, 0, 0.12, 0.2, 0.05); b.cyl('steel', 0.04, 0.26, 0, 0.004, 0.004, 0.14, 4); b.box('emissiveRed', -0.03, 0.17, 0.027, 0.012, 0.012, 0.004); b.box('screenG', 0, 0.14, 0.027, 0.06, 0.03, 0.004); },
  books: (b) => { const m = ['redM', 'blueM', 'greenM', 'woodM']; for (let i = 0; i < 4; i++) b.box(m[i], -0.1 + i * 0.045, 0.1, 0, 0.04, 0.2 - i * 0.015, 0.14, 0, 0, i === 3 ? 0.2 : 0); },
  beaker: (b) => { b.cyl('glass', -0.08, 0.1, 0, 0.04, 0.04, 0.2, 10); b.cyl('glass', 0.05, 0.07, 0.03, 0.05, 0.05, 0.14, 10); b.cyl('glass', 0.12, 0.12, -0.03, 0.025, 0.025, 0.24, 8); b.box('steel', 0, 0.01, 0, 0.3, 0.02, 0.18); },
  microscope: (b) => { b.box('metalDark', 0, 0.015, 0, 0.2, 0.03, 0.26); b.cyl('metalDark', 0, 0.2, -0.08, 0.02, 0.02, 0.35, 8); b.cyl('steel', 0, 0.28, 0.02, 0.025, 0.025, 0.2, 8, 'z'); b.box('plasticDark', 0, 0.13, 0.03, 0.12, 0.01, 0.1); },
  tray: (b) => { b.box('steel', 0, 0.02, 0, 0.4, 0.03, 0.3); b.box('plastic', 0, 0.04, 0, 0.36, 0.01, 0.26); },
  filecab: (b) => { b.box('metalPaint', 0, 0.65, 0, 0.5, 1.3, 0.6); for (let i = 0; i < 4; i++) { b.box('metalDark', 0, 0.1 + i * 0.3, 0.301, 0.46, 0.012, 0.006); b.box('steel', 0, 0.2 + i * 0.3, 0.31, 0.14, 0.02, 0.02); } },
  shelf: (b, o, rd) => {
    for (const x of [-0.58, 0.58]) for (const z of [-0.2, 0.2]) b.box('metalDark', x, 1.0, z, 0.04, 2.0, 0.04);
    for (let i = 0; i < 5; i++) { const y = 0.12 + i * 0.45; b.box('metalPaint', 0, y, 0, 1.2, 0.025, 0.45);
      if (o.empty) continue; let x = -0.5; while (x < 0.45) { const w = 0.15 + rd() * 0.25, h = 0.1 + rd() * 0.28; if (rd() > 0.22) b.box(rd() > 0.5 ? 'paperM' : rd() > 0.5 ? 'woodM' : 'plastic', x + w / 2, y + 0.0125 + h / 2, (rd() - 0.5) * 0.08, w, h, 0.28 + rd() * 0.1); x += w + 0.03; } }
  },
  crate: (b) => { b.box('woodM', 0, 0.4, 0, 0.78, 0.78, 0.78); for (const x of [-0.37, 0.37]) for (const z of [-0.37, 0.37]) b.box('woodM', x, 0.4, z, 0.07, 0.8, 0.07); b.box('metalDark', 0, 0.4, 0.392, 0.78, 0.05, 0.004); b.box('metalDark', 0, 0.75, 0.392, 0.78, 0.05, 0.004); },
  crates: (b) => { b.box('woodM', 0, 0.25, 0, 0.48, 0.48, 0.48); for (const x of [-0.22, 0.22]) b.box('woodM', x, 0.25, 0.23, 0.05, 0.5, 0.05); b.box('hazard', 0, 0.35, 0.245, 0.2, 0.08, 0.004); },
  barrel: (b, o) => { const m = o.color ?? 'blueM'; b.cyl(m, 0, 0.47, 0, 0.29, 0.29, 0.92, 16); for (const y of [0.15, 0.47, 0.8]) b.cyl('metalDark', 0, y, 0, 0.305, 0.305, 0.03, 16); b.cyl('steel', 0.1, 0.93, 0.05, 0.04, 0.04, 0.02, 8); b.box('hazard', 0, 0.62, 0.3, 0.16, 0.12, 0.004); },
  rack: (b, _o, rd) => {
    b.box('metalDark', 0, 1.05, 0, 0.7, 2.1, 1.0); b.box('metalPaint', 0, 1.05, 0.5, 0.62, 1.94, 0.01);
    for (let i = 0; i < 11; i++) { b.box('plasticDark', 0, 0.2 + i * 0.17, 0.506, 0.58, 0.14, 0.01); for (let k = 0; k < 4; k++) b.box(rd() > 0.2 ? 'emissiveGreen' : 'emissiveRed', -0.2 + k * 0.045, 0.22 + i * 0.17, 0.513, 0.012, 0.012, 0.004); for (let k = 0; k < 6; k++) b.box('metalDark', 0.02 + k * 0.04, 0.17 + i * 0.17, 0.513, 0.025, 0.05, 0.003); }
  },
  bed: (b) => { b.box('steel', 0, 0.28, 0, 0.9, 0.04, 1.96); for (const x of [-0.42, 0.42]) for (const z of [-0.9, 0.9]) b.cyl('steel', x, 0.14, z, 0.025, 0.025, 0.28, 6); b.box('plastic', 0, 0.36, 0.0, 0.84, 0.14, 1.88); b.box('plastic', 0, 0.46, -0.78, 0.5, 0.1, 0.3); b.box('steel', -0.46, 0.5, 0.2, 0.02, 0.2, 1.2); b.box('steel', 0.46, 0.5, 0.2, 0.02, 0.2, 1.2); b.box('steel', 0, 0.55, -0.97, 0.9, 0.5, 0.03); },
  bench: (b, o, rd) => {
    b.box('metalPaint', 0, 0.44, 0, 2.36, 0.84, 0.76); b.box('plasticDark', 0, 0.905, 0, 2.4, 0.04, 0.8); for (let i = 0; i < 4; i++) { b.box('metalDark', -0.9 + i * 0.6, 0.42, 0.385, 0.54, 0.7, 0.008); b.box('steel', -0.7 + i * 0.6, 0.62, 0.392, 0.12, 0.014, 0.014); }
    b.box('steel', 0.3, 0.935, -0.1, 0.5, 0.02, 0.4); b.cyl('steel', 0.3, 1.05, -0.3, 0.012, 0.012, 0.24, 6); if (!o.clean) { b.cyl('glass', -0.7, 1.0, 0.0, 0.04, 0.04, 0.2, 10); b.cyl('glass', -0.5, 0.99, 0.1, 0.05, 0.05, 0.14, 10); b.box('paperM', -0.1, 0.928, 0.2, 0.3, 0.008, 0.21, rd() * 3); }
  },
  hood: (b) => { b.box('porcelain', 0, 0.45, 0, 1.5, 0.9, 0.8); b.box('plasticDark', 0, 0.92, 0, 1.5, 0.04, 0.8); b.box('porcelain', 0, 1.7, -0.3, 1.5, 1.4, 0.2); b.box('porcelain', 0, 2.25, 0, 1.5, 0.12, 0.8); b.box('glass', 0, 1.55, 0.36, 1.4, 1.2, 0.02); b.box('steel', 0, 0.95, 0.3, 1.4, 0.02, 0.2); },
  generator: (b) => {
    b.box('metalDark', 0, 0.15, 0, 5.0, 0.3, 2.2); b.box('greenM', 0, 1.2, 0, 4.4, 1.8, 1.8); b.cyl('greenM', -1.0, 2.35, 0, 0.7, 0.7, 4.0, 20, 'x'); b.box('metalDark', 1.9, 1.1, 0, 0.8, 1.6, 1.7);
    for (let i = 0; i < 14; i++) b.box('metalDark', 2.35, 0.6 + (i % 7) * 0.2, -0.8 + Math.floor(i / 7) * 1.6, 0.04, 0.12, 0.7);
    b.cyl('steel', -2.0, 2.2, 0.6, 0.1, 0.1, 1.2, 10); b.cyl('rustM', 0.5, 2.9, 0.5, 0.15, 0.2, 0.2, 10); b.box('metalPaint', 0, 1.3, 0.92, 2.0, 0.9, 0.06); b.box('screenA', -0.4, 1.4, 0.955, 0.6, 0.4, 0.004); for (let i = 0; i < 5; i++) b.box(i % 2 ? 'emissiveGreen' : 'emissiveRed', 0.1 + i * 0.16, 1.6, 0.955, 0.06, 0.06, 0.004);
    b.cyl('steel', 1.4, 1.3, -1.0, 0.07, 0.07, 1.0, 8, 'z'); b.cyl('rustM', -2.2, 1.0, -0.6, 0.12, 0.12, 1.2, 10, 'z'); b.box('hazard', -1.6, 0.35, 1.12, 0.8, 0.3, 0.01);
  },
  transformer: (b) => { b.box('metalPaint', 0, 0.9, 0, 1.4, 1.7, 1.2); for (let i = 0; i < 10; i++) b.box('metalDark', -0.55 + i * 0.12, 0.9, 0.63, 0.06, 1.5, 0.08); for (const x of [-0.4, 0, 0.4]) { b.cyl('porcelain', x, 1.95, 0, 0.07, 0.1, 0.45, 10); b.cyl('metalDark', x, 2.2, 0, 0.03, 0.03, 0.1, 6); } b.box('hazard', 0, 0.4, -0.61, 0.6, 0.3, 0.01); },
  switchgear: (b, o) => { b.box('metalPaint', 0, 1.05, 0, 0.9, 2.1, 0.5); b.box('metalDark', 0, 1.05, 0.255, 0.84, 2.0, 0.01); b.box('metalDark', 0, 1.05, 0.26, 0.01, 2.0, 0.01); b.box('steel', 0.06, 1.05, 0.27, 0.03, 0.2, 0.03); for (let i = 0; i < 6; i++) b.box(o.fault && i === 2 ? 'emissiveRed' : 'emissiveGreen', -0.3 + (i % 3) * 0.12, 1.75 - Math.floor(i / 3) * 0.1, 0.268, 0.04, 0.04, 0.004); b.box('hazard', 0, 0.3, 0.262, 0.5, 0.14, 0.004); },
  vending: (b) => { b.box('redM', 0, 0.95, 0, 0.9, 1.9, 0.8); b.box('glass', -0.12, 1.1, 0.41, 0.6, 1.2, 0.01); b.box('plasticDark', -0.12, 1.1, 0.4, 0.58, 1.18, 0.01); for (let i = 0; i < 5; i++) { b.box('steel', -0.12, 0.65 + i * 0.22, 0.38, 0.56, 0.015, 0.2); b.box(i % 2 ? 'blueM' : 'yellowM', -0.3 + (i * 0.11) % 0.4, 0.73 + i * 0.22, 0.36, 0.08, 0.14, 0.06); } b.box('plasticDark', 0.33, 1.2, 0.41, 0.16, 0.5, 0.01); b.box('plasticDark', 0, 0.12, 0.41, 0.7, 0.14, 0.01); },
  cooler: (b) => { b.box('plastic', 0, 0.45, 0, 0.33, 0.9, 0.33); b.cyl('glass', 0, 1.0, 0, 0.15, 0.15, 0.36, 12); b.box('plasticDark', 0, 0.75, 0.17, 0.1, 0.04, 0.02); },
  bin: (b) => { b.cyl('metalDark', 0, 0.25, 0, 0.17, 0.14, 0.5, 12); b.cyl('steel', 0, 0.5, 0, 0.175, 0.175, 0.02, 12); },
  body: (b, o) => {
    const u = o.suit ?? 'uniform'; b.box(u, 0, 0.12, 0, 0.5, 0.2, 0.42); b.sph('plastic', -0.38, 0.1, 0.02, 0.11, 0.1, 0.1); b.box(u, 0.45, 0.07, -0.11, 0.55, 0.12, 0.16, 0.25); b.box(u, 0.45, 0.07, 0.14, 0.55, 0.12, 0.16, -0.12);
    b.box(u, -0.2, 0.06, -0.3, 0.4, 0.08, 0.1, 0.5); b.box(u, -0.15, 0.06, 0.3, 0.4, 0.08, 0.1, -0.3); b.box('rubber', 0.75, 0.05, -0.1, 0.18, 0.08, 0.1, 0.25); b.box('rubber', 0.75, 0.05, 0.16, 0.18, 0.08, 0.1, -0.12); b.box('plasticDark', 0.0, 0.225, 0, 0.3, 0.05, 0.2);
  },
  debris: (b, _o, rd) => { for (let i = 0; i < 12; i++) b.box('wallConc', (rd() - 0.5) * 1.3, 0.1 + rd() * 0.4, (rd() - 0.5) * 0.9, 0.2 + rd() * 0.5, 0.15 + rd() * 0.3, 0.2 + rd() * 0.4, rd() * 3, rd() * 0.6, rd() * 0.6); for (let i = 0; i < 3; i++) b.cyl('rustM', (rd() - 0.5) * 1.2, 0.5 + rd() * 0.2, (rd() - 0.5) * 0.8, 0.01, 0.01, 0.9, 5, i % 2 ? 'x' : 'z'); b.box('metalPaint', 0.3, 0.55, 0, 0.9, 0.04, 0.5, 0.3, 0.3, 0.1); },
  tank: (b) => { b.cyl('steel', 0, 1.3, 0, 0.5, 0.5, 2.2, 20); b.sph('steel', 0, 2.4, 0, 0.5, 0.25, 0.5, 14); b.sph('steel', 0, 0.2, 0, 0.5, 0.2, 0.5, 14); for (const y of [0.6, 1.3, 2.0]) b.cyl('metalDark', 0, y, 0, 0.52, 0.52, 0.04, 20); for (const x of [-0.4, 0.4]) b.cyl('metalDark', x, 0.1, 0.3 * Math.sign(x), 0.04, 0.04, 0.2, 6); b.cyl('steel', 0.52, 1.0, 0, 0.04, 0.04, 0.5, 8, 'x'); b.box('hazard', 0, 1.0, 0.505, 0.3, 0.2, 0.004); },
  machine: (b) => { b.box('metalDark', 0, 0.2, 0, 3, 0.4, 2); b.box('yellowM', -0.3, 1.2, 0, 2.2, 1.6, 1.8); b.cyl('metalDark', 1.1, 1.6, 0.2, 0.5, 0.5, 1.2, 16); b.box('metalPaint', -1.2, 2.2, 0, 0.5, 0.8, 1.0); b.cyl('steel', 1.1, 2.4, 0.2, 0.08, 0.08, 0.5, 8); b.box('metalDark', 0, 1.2, 0.91, 1.6, 0.7, 0.05); b.box('screenA', -0.5, 1.3, 0.94, 0.5, 0.3, 0.004); for (let i = 0; i < 4; i++) b.cyl(i % 2 ? 'emissiveRed' : 'emissiveGreen', 0.1 + i * 0.15, 1.1, 0.95, 0.03, 0.03, 0.01, 8, 'z'); b.box('hazard', 1.0, 0.25, 1.01, 1.0, 0.2, 0.01); },
  conveyor: (b) => { b.box('rubber', 0, 0.82, 0, 3.9, 0.03, 0.6); b.box('metalDark', 0, 0.78, 0.35, 4.0, 0.14, 0.06); b.box('metalDark', 0, 0.78, -0.35, 4.0, 0.14, 0.06); for (let i = 0; i < 9; i++) b.cyl('steel', -1.8 + i * 0.45, 0.8, 0, 0.04, 0.04, 0.64, 8, 'z'); for (const x of [-1.8, 0, 1.8]) for (const z of [-0.35, 0.35]) b.box('metalDark', x, 0.38, z, 0.06, 0.76, 0.06); },
  pallet: (b, _o, rd) => { b.box('woodM', 0, 0.07, 0, 1.2, 0.14, 1.2); for (let i = 0; i < 3; i++) b.box('woodM', 0, 0.16, -0.5 + i * 0.5, 1.2, 0.03, 0.14); for (let i = 0; i < 4; i++) b.box(rd() > 0.5 ? 'paperM' : 'plastic', (i % 2 - 0.5) * 0.55, 0.45 + Math.floor(i / 2) * 0.4, 0, 0.5, 0.4, 1.0); b.box('plasticDark', 0, 0.9, 0, 1.0, 0.02, 1.1); },
  bench2: (b) => { b.box('woodM', 0, 0.42, 0, 2.0, 0.04, 0.42); for (const x of [-0.9, 0.9]) b.box('metalDark', x, 0.2, 0, 0.05, 0.4, 0.38); },
  fridge: (b) => { b.box('porcelain', 0, 0.9, 0, 0.7, 1.8, 0.7); b.box('metalDark', 0, 1.2, 0.351, 0.7, 0.01, 0.002); b.box('steel', 0.28, 1.5, 0.37, 0.02, 0.4, 0.03); b.box('steel', 0.28, 0.9, 0.37, 0.02, 0.5, 0.03); },
  cart: (b) => { for (const x of [-0.27, 0.27]) for (const z of [-0.4, 0.4]) { b.cyl('steel', x, 0.5, z, 0.012, 0.012, 0.9, 6); b.cyl('rubber', x, 0.04, z, 0.04, 0.04, 0.03, 8, 'x'); } for (const y of [0.18, 0.55, 0.88]) b.box('steel', 0, y, 0, 0.6, 0.02, 0.9); b.box('plastic', 0.0, 0.62, 0.1, 0.35, 0.08, 0.3); b.box('porcelain', -0.1, 0.24, -0.1, 0.3, 0.1, 0.4); },
  cellbed: (b) => { b.box('wallConc', 0, 0.22, 0, 2.0, 0.44, 0.8); b.box('fabric', 0, 0.47, 0, 1.9, 0.06, 0.74); b.box('plastic', -0.8, 0.54, 0, 0.3, 0.08, 0.4); },
  toilet: (b) => { b.box('steel', 0, 0.35, -0.2, 0.4, 0.7, 0.2); b.cyl('steel', 0, 0.4, 0.05, 0.19, 0.15, 0.4, 14); b.box('steel', 0, 0.62, -0.1, 0.46, 0.18, 0.12); b.box('steel', 0, 0.8, -0.3, 0.5, 0.02, 0.04); },
  pillar: (b, o) => { const h = o.h ?? 3; b.box('wallConc', 0, h / 2, 0, 0.6, h, 0.6); b.box('hazard', 0, 0.5, 0.301, 0.6, 0.3, 0.004); b.box('hazard', 0, 0.5, -0.301, 0.6, 0.3, 0.004); b.box('hazard', 0.301, 0.5, 0, 0.004, 0.3, 0.6); b.box('hazard', -0.301, 0.5, 0, 0.004, 0.3, 0.6); },
  cabinet: (b) => { b.box('metalPaint', 0, 0.45, 0, 1.0, 0.9, 0.5); b.box('metalDark', -0.25, 0.45, 0.251, 0.01, 0.8, 0.002); b.box('metalDark', 0.25, 0.45, 0.251, 0.01, 0.8, 0.002); b.box('steel', -0.04, 0.5, 0.26, 0.02, 0.1, 0.02); b.box('steel', 0.04, 0.5, 0.26, 0.02, 0.1, 0.02); },
  gurney: (b) => { b.box('steel', 0, 0.78, 0, 0.66, 0.04, 1.86); b.box('plastic', 0, 0.84, 0, 0.62, 0.08, 1.8); for (const x of [-0.28, 0.28]) for (const z of [-0.8, 0.8]) { b.cyl('steel', x, 0.4, z, 0.02, 0.02, 0.76, 6); b.cyl('rubber', x, 0.05, z, 0.05, 0.05, 0.04, 8, 'x'); } b.box('steel', 0, 0.6, 0, 0.5, 0.03, 1.4); },
  toolbench: (b) => { b.box('woodM', 0, 0.92, 0, 2.0, 0.06, 0.7); b.box('metalPaint', 0, 0.45, 0, 1.9, 0.9, 0.6); b.box('metalDark', 0, 1.5, -0.33, 1.9, 0.9, 0.03); b.box('steel', -0.7, 1.0, 0.1, 0.14, 0.14, 0.2); for (let i = 0; i < 6; i++) b.box(i % 2 ? 'steel' : 'redM', -0.8 + i * 0.3, 1.55, -0.3, 0.03, 0.3, 0.03, 0, 0, i * 0.2); b.cyl('steel', 0.7, 0.99, 0, 0.1, 0.1, 0.06, 10); },
  cablereel: (b) => { b.cyl('woodM', 0, 0.3, 0, 0.4, 0.4, 0.06, 16, 'z'); b.cyl('woodM', 0, 0.3, 0.3, 0.4, 0.4, 0.06, 16, 'z'); b.cyl('plasticDark', 0, 0.3, 0.15, 0.3, 0.3, 0.24, 16, 'z'); },
  lockerrow: (b) => { for (let i = 0; i < 3; i++) { const x = -0.5 + i * 0.5; b.box('metalPaint', x, 0.95, 0, 0.49, 1.9, 0.5); b.box('metalDark', x, 1.5, 0.252, 0.3, 0.2, 0.004); b.box('steel', x + 0.15, 1.1, 0.26, 0.02, 0.1, 0.02); } },
  fan: (b) => { b.cyl('metalDark', 0, 1.0, 0, 0.78, 0.78, 0.5, 20, 'z'); b.cyl('metalPaint', 0, 1.0, 0, 0.7, 0.7, 0.52, 20, 'z'); for (let i = 0; i < 7; i++) b.box('steel', 0, 1.0, 0, 0.1, 1.3, 0.02, 0, 0, i * 0.9); b.cyl('metalDark', 0, 1.0, 0, 0.12, 0.12, 0.3, 10, 'z'); b.box('metalDark', 0, 0.12, 0, 1.6, 0.24, 1.0); },
  pipestack: (b) => { for (const [x, z, r] of [[0, 0, 0.14], [0.2, 0.1, 0.1], [-0.15, 0.16, 0.09]]) { b.cyl('rustM', x, 1.5, z, r, r, 3, 10); b.cyl('metalDark', x, 0.6, z, r + 0.02, r + 0.02, 0.06, 10); b.cyl('metalDark', x, 1.8, z, r + 0.02, r + 0.02, 0.06, 10); } },
  sandbags: (b, _o, rd) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3 - (i > 1 ? 1 : 0); j++) b.box('floorDirt', -0.5 + j * 0.45 + (i % 2) * 0.2, 0.1 + i * 0.16, (rd() - 0.5) * 0.06, 0.42, 0.15, 0.3, (rd() - 0.5) * 0.1); },
  barrier: (b) => { b.box('hazard', 0, 0.5, 0, 1.5, 0.3, 0.06); b.box('hazard', 0, 0.85, 0, 1.5, 0.2, 0.06); for (const x of [-0.65, 0.65]) b.box('metalDark', x, 0.5, 0, 0.06, 1.0, 0.3); },
  bunk: (b) => { for (const x of [-0.45, 0.45]) for (const z of [-0.95, 0.95]) b.box('metalDark', x, 0.85, z, 0.05, 1.7, 0.05); for (const y of [0.35, 1.15]) { b.box('metalPaint', 0, y, 0, 0.9, 0.04, 1.96); b.box('fabric', 0, y + 0.08, 0.05, 0.84, 0.12, 1.8); b.box('plastic', 0, y + 0.16, -0.75, 0.5, 0.08, 0.3); } },
  truck: (b) => { b.box('greenM', 0, 1.3, -1.2, 2.3, 2.0, 3.0); b.box('greenM', 0, 0.9, 1.6, 2.3, 1.4, 1.8); b.box('glass', 0, 1.5, 2.51, 2.0, 0.6, 0.02); for (const x of [-1.1, 1.1]) for (const z of [-2.0, 0, 2.0]) b.cyl('rubber', x, 0.45, z, 0.45, 0.45, 0.3, 14, 'x'); b.box('metalDark', 0, 0.4, 0, 2.2, 0.3, 5.4); b.box('emissiveRed', 0.9, 0.6, -2.72, 0.2, 0.1, 0.02); b.box('emissiveRed', -0.9, 0.6, -2.72, 0.2, 0.1, 0.02); },
  fence: (b) => { for (let i = 0; i < 5; i++) b.cyl('steel', -2 + i, 1.2, 0, 0.04, 0.04, 2.4, 6); for (let i = 0; i < 12; i++) b.box('steel', 0, 0.1 + i * 0.2, 0, 4, 0.01, 0.01); for (let i = 0; i < 20; i++) b.box('steel', -2 + i * 0.2, 1.2, 0, 0.008, 2.3, 0.008, 0, 0, 0.5); },
  floodpost: (b) => { b.cyl('metalDark', 0, 2.2, 0, 0.07, 0.1, 4.4, 8); b.box('metalDark', 0, 4.4, 0.15, 0.7, 0.3, 0.2); b.box('emissiveGreen', 0, 4.4, 0.26, 0.6, 0.18, 0.02); },
  container: (b) => { b.box('blueM', 0, 1.3, 0, 2.4, 2.6, 6.0); for (let i = 0; i < 10; i++) b.box('metalDark', -1.2 - 0.02, 1.3, -2.7 + i * 0.6, 0.04, 2.5, 0.12); b.box('hazard', 1.21, 1.6, 0, 0.01, 0.3, 2.0); },
  tree: (b, _o, rd) => { b.cyl('woodM', 0, 2.2, 0, 0.18, 0.3, 4.4, 8); for (let i = 0; i < 4; i++) b.sph('greenM', (rd() - 0.5) * 0.8, 4.2 + i * 0.5, (rd() - 0.5) * 0.8, 1.2 - i * 0.2, 0.9, 1.2 - i * 0.2, 8); },
  // ---- wall-mounted: local +z points into the room, z=0 is the wall surface ----
  panel: (b, o) => { b.box('metalPaint', 0, 0.35, 0.07, 0.5, 0.7, 0.14); b.box('metalDark', 0, 0.35, 0.141, 0.44, 0.64, 0.004); b.box(o.off ? 'screenOff' : screenMat({ screen: o.screen ?? 'A' }), 0, 0.46, 0.145, 0.3, 0.2, 0.004); for (let i = 0; i < 6; i++) b.cyl(i % 3 === 0 ? 'emissiveRed' : 'emissiveGreen', -0.15 + i * 0.06, 0.2, 0.146, 0.014, 0.014, 0.006, 8, 'z'); b.box('hazard', 0, 0.06, 0.144, 0.3, 0.05, 0.003); },
  switchbox: (b) => { b.box('metalPaint', 0, 0.15, 0.05, 0.25, 0.3, 0.1); b.box('plasticDark', 0, 0.2, 0.101, 0.08, 0.12, 0.02); b.box('emissiveRed', 0, 0.08, 0.102, 0.03, 0.03, 0.004); },
  extinguisher: (b) => { b.cyl('redM', 0, 0.25, 0.1, 0.07, 0.07, 0.38, 10); b.cyl('metalDark', 0, 0.47, 0.1, 0.03, 0.03, 0.06, 8); b.box('metalDark', 0, 0.3, 0.02, 0.16, 0.04, 0.04); b.box('metalDark', 0.07, 0.42, 0.14, 0.05, 0.03, 0.03); },
  noticeboard: (b, _o, rd) => { b.box('woodM', 0, 0.45, 0.025, 1.2, 0.9, 0.05); b.box('rubber', 0, 0.45, 0.052, 1.12, 0.82, 0.004); for (let i = 0; i < 6; i++) b.box('paperM', -0.45 + (i % 3) * 0.4 + rd() * 0.05, 0.28 + Math.floor(i / 3) * 0.38, 0.06, 0.24, 0.3, 0.003, (rd() - 0.5) * 0.2); },
  whiteboard: (b) => { b.box('steel', 0, 0.6, 0.025, 2.0, 1.2, 0.05); b.box('porcelain', 0, 0.6, 0.052, 1.9, 1.1, 0.004); b.box('steel', 0, 0.02, 0.08, 1.8, 0.03, 0.1); },
  vent: (b) => { b.box('metalDark', 0, 0.25, 0.04, 0.7, 0.5, 0.08); for (let i = 0; i < 7; i++) b.box('metalPaint', 0, 0.06 + i * 0.065, 0.085, 0.62, 0.02, 0.02, 0, 0.5); },
  cctv: (b) => { b.box('metalDark', 0, 0.1, 0.05, 0.08, 0.08, 0.1); b.box('plasticDark', 0, 0.06, 0.2, 0.12, 0.12, 0.26, 0, 0.2); b.cyl('glass', 0, 0.05, 0.34, 0.04, 0.04, 0.02, 8, 'z'); b.box('emissiveRed', 0.04, 0.12, 0.3, 0.012, 0.012, 0.004); },
  clock: (b) => { b.cyl('plasticDark', 0, 0.15, 0.03, 0.15, 0.15, 0.05, 20, 'z'); b.cyl('paperM', 0, 0.15, 0.056, 0.13, 0.13, 0.004, 20, 'z'); b.box('plasticDark', 0, 0.19, 0.06, 0.01, 0.08, 0.004); b.box('plasticDark', 0.03, 0.15, 0.06, 0.06, 0.01, 0.004); },
  wallscreen: (b, o) => { b.box('plasticDark', 0, 0.4, 0.04, 1.4, 0.8, 0.08); b.box(o.off ? 'screenOff' : screenMat(o), 0, 0.4, 0.083, 1.32, 0.72, 0.004); },
  pipe: (b, o) => { const l = o.len ?? 3; b.cyl(o.mat ?? 'rustM', 0, 0.1, 0.1, 0.07, 0.07, l, 10, 'x'); for (let i = 0; i <= l; i += 1.2) b.box('metalDark', -l / 2 + i, 0.1, 0.05, 0.05, 0.2, 0.1); b.cyl('metalDark', -l / 2 + l * 0.4, 0.1, 0.1, 0.1, 0.1, 0.12, 10, 'x'); },
  cabletray: (b, o) => { const l = o.len ?? 3; b.box('metalDark', 0, 0.05, 0.06, l, 0.02, 0.2); b.box('metalDark', 0, 0.1, 0.16, l, 0.1, 0.01); for (let i = 0; i < 4; i++) b.cyl('plasticDark', 0, 0.08 + (i % 2) * 0.03, 0.04 + i * 0.04, 0.012, 0.012, l - 0.1, 6, 'x'); },
  fusebox: (b, o) => { b.box('metalPaint', 0, 0.35, 0.075, 0.5, 0.7, 0.15); b.box('metalDark', 0, 0.35, 0.151, 0.44, 0.64, 0.004); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) b.box(o.empty && i === 1 && j === 2 ? 'metalDark' : 'plastic', -0.15 + j * 0.1, 0.25 + i * 0.15, 0.16, 0.06, 0.1, 0.02); b.box('hazard', 0, 0.62, 0.154, 0.4, 0.04, 0.003); },
  mapboard: (b) => { b.box('woodM', 0, 0.5, 0.025, 1.4, 1.0, 0.05); b.box('paperM', 0, 0.5, 0.055, 1.3, 0.9, 0.004); for (let i = 0; i < 6; i++) b.box('rustM', -0.5 + i * 0.2, 0.35 + (i % 3) * 0.15, 0.058, 0.18, 0.003, 0.002, 0, 0, i); b.box('redM', 0.2, 0.5, 0.058, 0.03, 0.03, 0.003); },
  intercom: (b) => { b.box('metalDark', 0, 0.15, 0.04, 0.2, 0.3, 0.08); b.cyl('steel', 0, 0.18, 0.082, 0.05, 0.05, 0.004, 12, 'z'); b.box('emissiveGreen', 0, 0.06, 0.082, 0.02, 0.02, 0.004); },
  keypad: (b) => { b.box('metalDark', 0, 0.1, 0.03, 0.14, 0.2, 0.06); for (let i = 0; i < 12; i++) b.box('plastic', -0.04 + (i % 3) * 0.04, 0.05 + Math.floor(i / 3) * 0.035, 0.062, 0.03, 0.025, 0.006); b.box('emissiveRed', 0, 0.18, 0.062, 0.1, 0.014, 0.004); },
  shelfw: (b) => { b.box('metalDark', 0, 0.03, 0.15, 1.2, 0.03, 0.3); for (const x of [-0.5, 0.5]) b.box('metalDark', x, -0.04, 0.05, 0.03, 0.14, 0.1, 0, 0.7); },
  hose: (b) => { b.cyl('redM', 0, 0.2, 0.1, 0.18, 0.18, 0.1, 16, 'z'); b.cyl('plasticDark', 0, 0.2, 0.1, 0.1, 0.1, 0.12, 12, 'z'); },
  firehose: (b) => { b.box('redM', 0, 0.3, 0.1, 0.5, 0.6, 0.2); b.box('glass', 0, 0.3, 0.202, 0.42, 0.52, 0.004); b.cyl('plastic', 0, 0.3, 0.12, 0.15, 0.15, 0.1, 16, 'z'); },
};

export function buildProp(b: PropBuilder, t: string, o: Record<string, any>, seed: number) {
  const f = PF_[t]; if (!f) { console.warn('unknown prop', t); return; }
  f(b, o, rng(seed));
}
export function hasProp(t: string) { return !!PF_[t]; }
