import * as THREE from 'three';
import type { CollisionWorld } from '../Collision';
import type { LightingManager } from '../LightingManager';

export interface FlashState { on: boolean; pos: THREE.Vector3; dir: THREE.Vector3; cosHalf: number; range: number; }
export interface VisResult { observed: boolean; visibleSamples: number; inFrustum: boolean; distance: number; lit: boolean; }

/**
 * SCP-173Visibility — decides whether the sculpture is *really* being watched:
 * view frustum, distance, blink state, line-of-sight raycasts against opaque geometry (glass is transparent, closed doors are not),
 * every sample point on the body is tested separately (partial visibility counts), and the body must be illuminated
 * (flashlight cone / nearby fixtures / bodycam IR assist at close range).
 */
export class SCP173Visibility {
  private frustum = new THREE.Frustum(); private m = new THREE.Matrix4(); private w = new THREE.Vector3(); private cam = new THREE.Vector3();
  maxDistance = 75; irAssist = 7;
  constructor(private world: CollisionWorld, private lighting: LightingManager, private flash: () => FlashState) {}

  evaluate(camera: THREE.Camera, object: THREE.Object3D, samples: THREE.Vector3[], eyesOpen: boolean, ir = this.irAssist): VisResult {
    const res: VisResult = { observed: false, visibleSamples: 0, inFrustum: false, distance: 0, lit: false };
    object.updateWorldMatrix(true, false); camera.getWorldPosition(this.cam); res.distance = this.cam.distanceTo(object.position);
    if (!eyesOpen || res.distance > this.maxDistance) return res;
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.m);
    const f = this.flash(); let lit = res.distance < ir;
    for (const s of samples) {
      this.w.copy(s).applyMatrix4(object.matrixWorld);
      if (!this.frustum.containsPoint(this.w)) continue; res.inFrustum = true;
      if (this.world.blocked(this.cam.x, this.cam.y, this.cam.z, this.w.x, this.w.y, this.w.z)) continue;
      // illumination of this sample
      let ok = lit;
      if (!ok && f.on) { const dx = this.w.x - f.pos.x, dy = this.w.y - f.pos.y, dz = this.w.z - f.pos.z; const d = Math.hypot(dx, dy, dz); if (d < f.range && (dx * f.dir.x + dy * f.dir.y + dz * f.dir.z) / d > f.cosHalf * 0.96) ok = true; }
      if (!ok && this.lighting.illuminance(this.w) > 0.16) ok = true;
      if (!ok) continue; res.visibleSamples++; res.lit = true;
    }
    res.observed = res.visibleSamples > 0; return res;
  }
}
