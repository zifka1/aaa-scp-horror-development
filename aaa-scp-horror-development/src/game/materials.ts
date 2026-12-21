import * as THREE from 'three';
import type { QualityProfile } from './config';
import { glassTexture, makeSet, screenTexture, type MatSpec, type TexSet } from './textures';

type S = MatSpec;
const c = (r: number, g: number, b: number): [number, number, number] => [r, g, b];

/** Material specs. `scale` = metres per texture tile in world-space UV mapping. */
const SPECS: Record<string, S> = {
  // walls
  wallAdmin: { base: c(200, 192, 170), dado: { h: 0.36, color: c(78, 98, 90) }, var: 0.12, grain: 0.05, pores: 0.25, bump: 0.6, rough: [0.8, 0.95], stains: 1.2, streaks: 1.2, scratches: 0.4, cracks: 0.15, seed: 11, scale: 3, hero: true },
  wallLab: { base: c(206, 209, 205), dado: { h: 0.3, color: c(62, 96, 94) }, panels: { nx: 3, ny: 1 }, var: 0.08, grain: 0.04, pores: 0.1, bump: 0.5, rough: [0.55, 0.8], stains: 0.8, streaks: 0.6, scratches: 0.3, seed: 12, scale: 3, hero: true },
  wallConc: { base: c(126, 126, 120), var: 0.24, grain: 0.09, pores: 0.9, bump: 1.3, rough: [0.85, 1], stains: 1.6, streaks: 1.4, cracks: 1.2, scratches: 0.25, seed: 13, scale: 3, hero: true },
  wallEng: { base: c(158, 146, 104), dado: { h: 0.34, color: c(58, 62, 58) }, var: 0.2, grain: 0.07, pores: 0.5, bump: 0.9, rough: [0.8, 1], stains: 1.8, streaks: 2, rust: 0.25, scratches: 0.5, cracks: 0.4, seed: 14, scale: 3, hero: true },
  wallMed: { base: c(196, 206, 200), dado: { h: 0.45, color: c(110, 146, 146) }, var: 0.08, grain: 0.04, pores: 0.1, bump: 0.4, rough: [0.5, 0.75], stains: 0.7, streaks: 0.6, scratches: 0.3, seed: 15, scale: 3 },
  wallCell: { base: c(88, 92, 92), panels: { nx: 3, ny: 2, rivets: true }, metal: 0.45, var: 0.18, grain: 0.07, pores: 0.4, bump: 1.4, rough: [0.55, 0.9], stains: 1.4, streaks: 1.6, scratches: 1.2, rust: 0.2, seed: 16, scale: 3, hero: true },
  wallEvac: { base: c(168, 162, 148), dado: { h: 0.16, color: c(52, 56, 62) }, var: 0.16, grain: 0.06, pores: 0.5, bump: 0.8, rough: [0.8, 0.98], stains: 1.2, streaks: 1, cracks: 0.5, scratches: 0.4, seed: 17, scale: 3 },
  wallMetal: { base: c(92, 98, 100), panels: { nx: 3, ny: 3, rivets: true }, metal: 0.8, var: 0.14, grain: 0.06, bump: 1.6, rough: [0.4, 0.75], stains: 1.2, streaks: 2, scratches: 1.6, rust: 0.4, seed: 18, scale: 3 },
  wallOut: { base: c(96, 92, 84), var: 0.3, grain: 0.1, pores: 0.9, bump: 1.4, rough: [0.9, 1], stains: 2, streaks: 1.5, cracks: 1, seed: 19, scale: 3 },
  // floors
  floorCarpet: { base: c(58, 64, 74), weave: 0.35, var: 0.14, grain: 0.1, bump: 0.8, rough: [0.92, 1], stains: 2.2, scratches: 0, seed: 21, scale: 2 },
  floorTile: { base: c(122, 126, 120), tiles: { n: 8, grout: c(54, 54, 50), gw: 0.018, vr: 0.12 }, var: 0.14, grain: 0.06, bump: 0.9, rough: [0.35, 0.75], stains: 2.2, streaks: 0.4, scratches: 1, cracks: 0.35, seed: 22, scale: 2, hero: true },
  floorConc: { base: c(100, 98, 94), var: 0.22, grain: 0.09, pores: 0.9, bump: 1.1, rough: [0.6, 0.95], stains: 2.4, streaks: 0.5, cracks: 1, scratches: 0.8, seed: 23, scale: 2, hero: true },
  floorMetal: { base: c(78, 84, 88), panels: { nx: 4, ny: 4, rivets: true }, metal: 0.75, var: 0.14, grain: 0.08, bump: 1.6, rough: [0.35, 0.75], stains: 1.6, scratches: 2.2, rust: 0.2, seed: 24, scale: 2, hero: true },
  floorLino: { base: c(118, 128, 112), tiles: { n: 4, grout: c(88, 94, 84), gw: 0.006, vr: 0.06 }, var: 0.1, grain: 0.05, bump: 0.4, rough: [0.28, 0.55], stains: 2, scratches: 1.4, seed: 25, scale: 2 },
  floorDirt: { base: c(54, 50, 42), var: 0.4, grain: 0.18, pores: 1, bump: 1.6, rough: [0.95, 1], stains: 3, seed: 26, scale: 3 },
  ceilTile: { base: c(176, 174, 164), tiles: { n: 4, grout: c(84, 84, 80), gw: 0.014, vr: 0.1 }, var: 0.1, grain: 0.06, bump: 0.7, rough: [0.85, 1], stains: 2.2, streaks: 0.8, seed: 31, scale: 2 },
  ceilConc: { base: c(104, 102, 98), var: 0.22, grain: 0.08, pores: 0.8, bump: 1, rough: [0.88, 1], stains: 2, streaks: 1.6, cracks: 0.8, seed: 32, scale: 3 },
  // props
  metalPaint: { base: c(86, 100, 94), metal: 0.55, var: 0.12, grain: 0.07, bump: 0.8, rough: [0.45, 0.8], scratches: 1.8, rust: 0.12, streaks: 0.8, stains: 0.6, seed: 41, scale: 1 },
  metalDark: { base: c(40, 44, 46), metal: 0.8, var: 0.1, grain: 0.07, bump: 0.8, rough: [0.4, 0.7], scratches: 1.6, rust: 0.1, seed: 42, scale: 1 },
  steel: { base: c(150, 152, 155), metal: 1, var: 0.1, grain: 0.05, bump: 0.5, rough: [0.22, 0.5], scratches: 2.5, seed: 43, scale: 1 },
  plastic: { base: c(188, 182, 162), var: 0.1, grain: 0.04, bump: 0.3, rough: [0.4, 0.65], scratches: 0.8, stains: 1, seed: 44, scale: 1 },
  plasticDark: { base: c(30, 32, 34), var: 0.08, grain: 0.05, bump: 0.3, rough: [0.3, 0.55], scratches: 0.8, seed: 45, scale: 1 },
  woodM: { base: c(104, 72, 44), wood: true, var: 0.2, grain: 0.08, bump: 0.7, rough: [0.5, 0.8], scratches: 1.2, stains: 1, seed: 46, scale: 1 },
  fabric: { base: c(66, 72, 86), weave: 0.4, var: 0.16, grain: 0.1, bump: 0.8, rough: [0.92, 1], stains: 1.6, seed: 47, scale: 1 },
  rustM: { base: c(100, 78, 60), metal: 0.5, rust: 1.4, var: 0.3, grain: 0.1, bump: 1.4, rough: [0.7, 1], stains: 1, scratches: 1, seed: 48, scale: 1 },
  hazard: { base: c(210, 170, 20), hazard: true, var: 0.12, grain: 0.1, bump: 0.5, rough: [0.5, 0.8], scratches: 1.4, stains: 1, seed: 49, scale: 1 },
  paperM: { base: c(214, 208, 188), var: 0.06, grain: 0.05, bump: 0.2, rough: [0.85, 0.95], stains: 1.6, seed: 50, scale: 1 },
  rubber: { base: c(24, 24, 26), var: 0.1, grain: 0.1, bump: 0.5, rough: [0.85, 1], seed: 51, scale: 1 },
  porcelain: { base: c(218, 220, 216), var: 0.05, grain: 0.02, bump: 0.1, rough: [0.08, 0.25], stains: 0.8, scratches: 0.3, seed: 52, scale: 1, soft: true },
  greenM: { base: c(48, 80, 58), metal: 0.5, var: 0.14, grain: 0.07, bump: 0.8, rough: [0.45, 0.8], scratches: 1.6, rust: 0.2, streaks: 1.4, stains: 1, seed: 53, scale: 1 },
  yellowM: { base: c(186, 148, 30), metal: 0.4, var: 0.14, grain: 0.07, bump: 0.8, rough: [0.45, 0.8], scratches: 1.6, rust: 0.15, streaks: 1, seed: 54, scale: 1 },
  redM: { base: c(138, 28, 24), metal: 0.4, var: 0.14, grain: 0.07, bump: 0.7, rough: [0.4, 0.75], scratches: 1.2, rust: 0.1, seed: 55, scale: 1 },
  blueM: { base: c(40, 68, 110), metal: 0.5, var: 0.14, grain: 0.07, bump: 0.7, rough: [0.4, 0.75], scratches: 1.2, rust: 0.1, seed: 56, scale: 1 },
  uniform: { base: c(52, 58, 66), weave: 0.3, var: 0.14, grain: 0.1, bump: 0.6, rough: [0.9, 1], stains: 2, seed: 57, scale: 1 },
};

export class MaterialLibrary {
  private mats = new Map<string, THREE.Material>();
  private sets: TexSet[] = [];
  readonly uvScale = new Map<string, number>();
  screens: Record<string, THREE.MeshBasicMaterial> = {};
  glassTex?: THREE.CanvasTexture;

  async load(q: QualityProfile, progress: (p: number, label: string) => void) {
    const names = Object.keys(SPECS); let i = 0;
    for (const name of names) {
      const sp = SPECS[name]; const size = sp.hero ? q.heroTex : Math.max(256, Math.min(q.texSize, 1024) >> (q.texSize > 512 ? 1 : 0));
      progress(i / names.length, `Synthesising PBR surface: ${name}`);
      await new Promise((r) => setTimeout(r, 0));
      const set = makeSet(sp, size, q.anisotropy); this.sets.push(set);
      const m = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normal, aoMap: set.orm, roughnessMap: set.orm, metalnessMap: set.orm, roughness: 1, metalness: 1, envMapIntensity: 0.6 });
      m.normalScale.set(1, 1); m.name = name; this.mats.set(name, m); this.uvScale.set(name, sp.scale); i++;
    }
    this.glassTex = glassTexture();
    const glass = new THREE.MeshStandardMaterial({ map: this.glassTex, color: 0xaac4c0, transparent: true, opacity: 0.24, roughness: 0.48, metalness: 0.02, depthWrite: false, envMapIntensity: 0.24, side: THREE.DoubleSide });
    this.mats.set('glass', glass); this.uvScale.set('glass', 1.5);
    const kinds: Array<['screenG' | 'screenB' | 'screenA' | 'screenN', 'green' | 'blue' | 'amber' | 'noise']> = [['screenG', 'green'], ['screenB', 'blue'], ['screenA', 'amber'], ['screenN', 'noise']];
    for (const [n, k] of kinds) { const mm = new THREE.MeshBasicMaterial({ map: screenTexture(k), toneMapped: false, color: 0xbbbbbb }); this.screens[n] = mm; this.mats.set(n, mm); this.uvScale.set(n, 0); }
    this.mats.set('screenOff', new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.15, metalness: 0.4 })); this.uvScale.set('screenOff', 0);
    this.mats.set('emissiveRed', new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false })); this.uvScale.set('emissiveRed', 0);
    this.mats.set('emissiveGreen', new THREE.MeshBasicMaterial({ color: 0x33ff77, toneMapped: false })); this.uvScale.set('emissiveGreen', 0);
    progress(1, 'Done');
  }
  get(name: string): THREE.Material { const m = this.mats.get(name); if (!m) { console.warn('missing material', name); return this.mats.get('metalPaint')!; } return m; }
  has(name: string) { return this.mats.has(name); }
  dispose() {
    this.mats.forEach((m) => m.dispose());
    this.sets.forEach((s) => { s.map.dispose(); s.normal.dispose(); s.orm.dispose(); });
    this.glassTex?.dispose(); this.mats.clear(); this.sets = [];
  }
}
