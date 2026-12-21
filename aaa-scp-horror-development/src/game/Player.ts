import * as THREE from 'three';
import type { CollisionWorld } from './Collision';
import { WORLD, type QualityProfile } from './config';
import { angleDiff, clamp, damp, lerp } from './state';
import { beamTexture } from './textures';

/**
 * PlayerController + BodycamController + Flashlight in one rig.
 * The camera is a chest-mounted body camera (not at head height): it lags behind the aim point, rolls with turns,
 * bobs with the stride, shakes harder when running, and the flashlight is held with its own inertia.
 */
export class PlayerController {
  pos = new THREE.Vector3(8.5, 0, 14); yaw = 0; pitch = 0; camYaw = 0; camPitch = 0; vel = new THREE.Vector3();
  crouch = 0; wantCrouch = false; running = false; moving = false; speed = 0; stamina = 1; yawRate = 0;
  keys = new Set<string>(); enabled = false; locked = false;
  camera: THREE.PerspectiveCamera; sens = 1; invertY = false; bob = 1; shake = 0; impulse = 0;
  private phase = 0; private lastStep = 0; private t = 0; private mx = 0; private my = 0; private tmpQ = new THREE.Quaternion(); private tmpE = new THREE.Euler(0, 0, 0, 'YXZ');
  // The torso and legs live in world space below the camera; only the flashlight arm is camera-bound.
  private bodyRig = new THREE.Group();
  private torsoRig = new THREE.Group();
  private leftLegRig = new THREE.Group();
  private rightLegRig = new THREE.Group();
  private leftShinRig = new THREE.Group();
  private rightShinRig = new THREE.Group();
  private armRig = new THREE.Group();
  private viewGeometries: THREE.BufferGeometry[] = [];
  private viewMaterials: THREE.Material[] = [];
  private flashLensMat: THREE.MeshBasicMaterial | null = null;
  private flashWorldPos = new THREE.Vector3();
  onStep?: (run: boolean, crouch: boolean) => void;
  private inputDom: HTMLElement | null = null;
  private readonly handleKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    this.keys.add(e.code);
    if (e.code === 'KeyC') this.wantCrouch = !this.wantCrouch;
    if (e.code === 'KeyF' && this.enabled) this.toggleFlash();
  };
  private readonly handleKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);
  private readonly handleMouseMove = (e: MouseEvent) => {
    if (!this.enabled) return;
    // Escape may release Pointer Lock without a user gesture to reacquire it.
    // Continue accepting movement while the hidden cursor is over the game canvas.
    if (!this.locked && this.inputDom) {
      const r = this.inputDom.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    }
    this.mx += e.movementX;
    this.my += e.movementY;
  };
  private readonly handlePointerLockChange = () => {
    this.locked = !!this.inputDom && document.pointerLockElement === this.inputDom;
  };
  private readonly handleWindowBlur = () => this.keys.clear();
  // flashlight
  flash: THREE.SpotLight; flashOn = false; charge = 100; private flashRig = new THREE.Object3D(); private flashQ = new THREE.Quaternion(); private led: THREE.PointLight; flashFlicker = 0; reloading = 0; batteries = 0; onReload?: () => void; onFlashClick?: () => void;
  private beam: THREE.CanvasTexture;
  cone = new THREE.Mesh(); private coneMat: THREE.ShaderMaterial;
  dead = false; deathT = 0; deathYaw = 0;

  constructor(private world: CollisionWorld, scene: THREE.Scene, q: QualityProfile, fov: number) {
    this.camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.06, q.drawDistance); scene.add(this.camera);
    this.beam = beamTexture();
    this.flash = new THREE.SpotLight(0xfff0d8, 0, 40, 0.44, 0.62, 1.9);
    // The flashlight is attached to the camera and moves every frame. Rebuilding its shadow map
    // while turning creates visible shadow shimmer on door edges and glass; keep the beam shadow-free.
    this.flash.map = this.beam;
    this.flash.castShadow = false;
    scene.add(this.flashRig); this.flashRig.add(this.flash); this.flashRig.add(this.flash.target); this.flash.target.position.set(0, 0, -5.355);
    this.led = new THREE.PointLight(0xaac8ff, 0.9, 5, 2); this.camera.add(this.led); this.led.position.set(0, 0.04, 0.05);
    // volumetric beam: fake in-scattering cone (apex at the lens, soft silhouette from normal/view dot)
    this.coneMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false,
      uniforms: { uI: { value: 0 }, uCol: { value: new THREE.Color(0xfff2d6) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vT; void main(){ vT = clamp(-position.z / 14.0, 0.0, 1.0); vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uI; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying float vT; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 1.3); float a = uI * 0.075 * e * pow(1.0 - vT, 1.5) * smoothstep(0.0, 0.05, vT); gl_FragColor = vec4(uCol * a, a); }',
    });
    const cg = new THREE.ConeGeometry(14 * Math.tan(0.44), 14, 28, 1, true); cg.translate(0, -7, 0); cg.rotateX(Math.PI / 2);
    this.cone = new THREE.Mesh(cg, this.coneMat); this.cone.frustumCulled = false; this.cone.renderOrder = 6; this.flashRig.add(this.cone);
    this.flash.position.set(0, 0, -0.355);
    this.cone.position.copy(this.flash.position);
    this.buildViewModel(scene);
    this.flashRig.position.copy(this.camera.position);
  }

  private makeViewMaterial(color: number, roughness = 0.82, metalness = 0, emissive = 0): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({
      color, roughness, metalness,
      emissive: emissive || 0x000000,
      emissiveIntensity: emissive ? 0.22 : 0,
    });
    this.viewMaterials.push(material);
    return material;
  }

  private addViewMesh(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: [number, number, number],
    rotation: [number, number, number] = [0, 0, 0],
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 12;
    parent.add(mesh);
    this.viewGeometries.push(geometry);
    return mesh;
  }

  private addViewBox(
    parent: THREE.Object3D, material: THREE.Material,
    position: [number, number, number], size: [number, number, number],
    rotation: [number, number, number] = [0, 0, 0],
  ) {
    return this.addViewMesh(parent, new THREE.BoxGeometry(size[0], size[1], size[2]), material, position, rotation);
  }

  private addViewSphere(
    parent: THREE.Object3D, material: THREE.Material,
    position: [number, number, number], size: [number, number, number],
  ) {
    const mesh = this.addViewMesh(parent, new THREE.SphereGeometry(1, 16, 12), material, position);
    mesh.scale.set(size[0], size[1], size[2]);
    return mesh;
  }

  private addViewLimb(
    parent: THREE.Object3D, material: THREE.Material,
    from: [number, number, number], to: [number, number, number],
    radiusTop: number, radiusBottom: number,
  ) {
    const a = new THREE.Vector3(from[0], from[1], from[2]);
    const b = new THREE.Vector3(to[0], to[1], to[2]);
    const direction = b.clone().sub(a);
    const length = direction.length();
    const mesh = this.addViewMesh(
      parent,
      new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 14, 1, false),
      material,
      [(a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5],
    );
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return mesh;
  }

  private addViewCylinder(
    parent: THREE.Object3D, material: THREE.Material,
    radiusTop: number, radiusBottom: number, length: number,
    position: [number, number, number], segments = 16,
  ) {
    return this.addViewMesh(
      parent, new THREE.CylinderGeometry(radiusTop, radiusBottom, length, segments, 1, false),
      material, position, [Math.PI / 2, 0, 0],
    );
  }

  /** World-space lower-body uniform plus a slimmer camera-bound arm holding the torch. */
  private buildViewModel(scene: THREE.Scene) {
    this.bodyRig.name = 'first-person-world-body';
    scene.add(this.bodyRig);
    this.bodyRig.add(this.torsoRig);
    this.torsoRig.name = 'first-person-torso';

    const uniform = this.makeViewMaterial(0x46504c, 0.94, 0.02, 0x111713);
    const uniformDark = this.makeViewMaterial(0x303a38, 0.9, 0.03, 0x0c1110);
    const pants = this.makeViewMaterial(0x343d3b, 0.96, 0.01, 0x0b100e);
    const pantsLight = this.makeViewMaterial(0x4b5550, 0.94, 0.01);
    const kneePad = this.makeViewMaterial(0x20282a, 0.88, 0.08);
    const boot = this.makeViewMaterial(0x111719, 0.72, 0.12);
    const bootEdge = this.makeViewMaterial(0x303a3d, 0.78, 0.16);
    const vest = this.makeViewMaterial(0x20292d, 0.9, 0.08, 0x080d10);
    const vestEdge = this.makeViewMaterial(0x11191c, 0.78, 0.12);
    const webbing = this.makeViewMaterial(0x59615a, 0.92, 0.02);
    const fabricLight = this.makeViewMaterial(0x68716a, 0.88, 0.01);
    const patch = this.makeViewMaterial(0x343e3d, 0.94, 0.02);
    const patchMark = this.makeViewMaterial(0xb5a36c, 0.75, 0.18);
    const glove = this.makeViewMaterial(0x252c2e, 0.92, 0.01);
    const gloveSeam = this.makeViewMaterial(0x59615d, 0.92, 0);
    const buckle = this.makeViewMaterial(0x7a827e, 0.42, 0.68);
    const torchBody = this.makeViewMaterial(0x151b20, 0.34, 0.78);
    const torchGrip = this.makeViewMaterial(0x30383d, 0.72, 0.26);
    const torchRing = this.makeViewMaterial(0xb48a42, 0.42, 0.66);
    const torchBlack = this.makeViewMaterial(0x080c0f, 0.5, 0.35);
    const zipper = this.makeViewMaterial(0x9a9e96, 0.5, 0.55);

    // Torso: its real position is below the chest-height camera. It naturally leaves the
    // forward view clear and enters the frame only when the player looks down.
    this.addViewBox(this.torsoRig, uniform, [0, 0.91, -0.075], [0.76, 0.62, 0.32]);
    this.addViewBox(this.torsoRig, uniformDark, [0, 0.595, -0.06], [0.72, 0.12, 0.31]);
    this.addViewBox(this.torsoRig, uniform, [0, 1.13, -0.045], [0.73, 0.23, 0.31]);
    for (const side of [-1, 1]) {
      this.addViewBox(this.torsoRig, uniformDark, [side * 0.36, 1.075, -0.055], [0.24, 0.23, 0.29], [0, 0, side * -0.12]);
      this.addViewBox(this.torsoRig, vestEdge, [side * 0.285, 1.08, -0.17], [0.08, 0.22, 0.07]);
      this.addViewBox(this.torsoRig, webbing, [side * 0.22, 1.08, -0.18], [0.055, 0.24, 0.035], [0, 0, side * -0.08]);
    }

    // Plate carrier, shoulder straps, stitching, centre zipper and chest pouches.
    this.addViewBox(this.torsoRig, vest, [0, 0.91, -0.245], [0.58, 0.52, 0.075]);
    this.addViewBox(this.torsoRig, vestEdge, [0, 1.17, -0.245], [0.4, 0.035, 0.08]);
    this.addViewBox(this.torsoRig, vestEdge, [0, 0.65, -0.245], [0.55, 0.03, 0.08]);
    this.addViewBox(this.torsoRig, webbing, [0, 1.035, -0.292], [0.52, 0.04, 0.025]);
    this.addViewBox(this.torsoRig, webbing, [0, 0.81, -0.292], [0.52, 0.035, 0.025]);
    this.addViewBox(this.torsoRig, zipper, [0, 0.92, -0.294], [0.012, 0.4, 0.012]);
    this.addViewBox(this.torsoRig, patchMark, [-0.44, 1.075, -0.225], [0.07, 0.012, 0.008]);
    this.addViewBox(this.torsoRig, patchMark, [-0.44, 1.05, -0.225], [0.07, 0.012, 0.008]);
    this.addViewBox(this.torsoRig, patch, [0, 1.11, -0.294], [0.16, 0.07, 0.018]);
    this.addViewBox(this.torsoRig, patchMark, [0, 1.11, -0.305], [0.09, 0.008, 0.006]);
    for (const side of [-1, 1]) {
      this.addViewBox(this.torsoRig, vestEdge, [side * 0.205, 0.77, -0.295], [0.17, 0.16, 0.075]);
      this.addViewBox(this.torsoRig, vest, [side * 0.205, 0.765, -0.337], [0.145, 0.12, 0.012]);
      this.addViewBox(this.torsoRig, buckle, [side * 0.285, 0.77, -0.347], [0.025, 0.06, 0.015]);
      this.addViewBox(this.torsoRig, fabricLight, [side * 0.205, 0.725, -0.347], [0.09, 0.008, 0.006]);
    }
    this.addViewBox(this.torsoRig, vestEdge, [-0.31, 0.97, -0.26], [0.12, 0.26, 0.065]);
    this.addViewBox(this.torsoRig, buckle, [-0.31, 0.97, -0.302], [0.035, 0.055, 0.018]);

    // Radio clipped to the left chest.
    this.addViewBox(this.torsoRig, torchBlack, [-0.34, 1.06, -0.27], [0.085, 0.145, 0.05]);
    this.addViewBox(this.torsoRig, fabricLight, [-0.34, 1.08, -0.298], [0.055, 0.028, 0.006]);
    this.addViewMesh(this.torsoRig, new THREE.CylinderGeometry(0.0035, 0.0035, 0.09, 6), torchBlack, [-0.365, 1.18, -0.27], [0, 0, -0.08]);
    for (let i = 0; i < 3; i++) {
      this.addViewBox(this.torsoRig, gloveSeam, [-0.36 + i * 0.016, 1.02, -0.301], [0.006, 0.035, 0.005]);
    }

    // Belt and hip line sit below the vest, so the silhouette reads as a complete body when looking down.
    this.addViewBox(this.torsoRig, pants, [0, 0.56, -0.035], [0.68, 0.16, 0.35]);
    this.addViewBox(this.torsoRig, vestEdge, [0, 0.625, -0.22], [0.62, 0.045, 0.045]);
    this.addViewBox(this.torsoRig, buckle, [0, 0.62, -0.255], [0.085, 0.075, 0.025]);
    this.addViewBox(this.torsoRig, vest, [-0.25, 0.52, -0.18], [0.15, 0.16, 0.09]);
    this.addViewBox(this.torsoRig, vest, [0.25, 0.52, -0.18], [0.15, 0.16, 0.09]);

    // Two articulated trouser legs. Each thigh and shin pivots independently for alternating steps.
    const buildLeg = (upper: THREE.Group, lower: THREE.Group, side: number) => {
      upper.position.set(side * 0.17, 0.80, -0.045);
      this.bodyRig.add(upper);
      this.addViewLimb(upper, pants, [0, 0, 0], [0, -0.32, -0.025], 0.105, 0.092);
      this.addViewSphere(upper, pantsLight, [side * 0.025, -0.15, -0.055], [0.085, 0.18, 0.075]);
      this.addViewBox(upper, kneePad, [0, -0.295, -0.105], [0.145, 0.13, 0.055]);
      this.addViewBox(upper, pantsLight, [side * 0.09, -0.20, -0.095], [0.045, 0.12, 0.025]);
      this.addViewBox(upper, vestEdge, [0, -0.335, -0.085], [0.19, 0.035, 0.08]);

      lower.position.set(0, -0.32, -0.025);
      upper.add(lower);
      this.addViewLimb(lower, pants, [0, 0, 0], [0, -0.32, -0.045], 0.071, 0.082);
      this.addViewBox(lower, pantsLight, [side * 0.045, -0.20, -0.065], [0.025, 0.12, 0.02]);
      this.addViewBox(lower, vestEdge, [0, -0.31, -0.07], [0.15, 0.035, 0.05]);

      // Ankle cuff, structured boot, sole and lace detail.
      this.addViewBox(lower, bootEdge, [0, -0.335, -0.06], [0.15, 0.07, 0.15]);
      this.addViewBox(lower, boot, [0, -0.405, -0.13], [0.17, 0.13, 0.30]);
      this.addViewBox(lower, bootEdge, [0, -0.47, -0.135], [0.175, 0.025, 0.30]);
      for (let i = 0; i < 3; i++) {
        this.addViewBox(lower, fabricLight, [0, -0.372 + i * 0.018, -0.275], [0.075 - i * 0.012, 0.008, 0.012]);
      }
      this.addViewBox(lower, bootEdge, [0, -0.405, -0.27], [0.15, 0.065, 0.07]);
    };
    buildLeg(this.leftLegRig, this.leftShinRig, -1);
    buildLeg(this.rightLegRig, this.rightShinRig, 1);

    // Right arm stays attached to the camera, but is slimmer and more naturally tapered.
    this.armRig.name = 'first-person-right-arm-and-flashlight';
    this.flashRig.add(this.armRig);
    this.armRig.scale.set(0.88, 0.88, 0.88);
    const shoulder: [number, number, number] = [0.18, -0.34, -0.70];
    const elbow: [number, number, number] = [0.11, -0.20, -0.43];
    const wrist: [number, number, number] = [0.02, -0.025, -0.145];
    this.addViewLimb(this.armRig, uniform, shoulder, elbow, 0.071, 0.064);
    this.addViewLimb(this.armRig, uniformDark, elbow, wrist, 0.056, 0.045);
    this.addViewSphere(this.armRig, uniformDark, elbow, [0.064, 0.061, 0.065]);
    this.addViewLimb(this.armRig, vestEdge, [0.025, -0.018, -0.105], [0.015, -0.01, -0.18], 0.058, 0.058);
    this.addViewBox(this.armRig, glove, [0.015, -0.015, -0.14], [0.105, 0.078, 0.125], [0.16, 0.08, -0.12]);
    this.addViewBox(this.armRig, gloveSeam, [0.015, 0.023, -0.15], [0.078, 0.009, 0.055]);
    this.addViewBox(this.armRig, glove, [-0.035, -0.012, -0.19], [0.025, 0.045, 0.065], [0, 0, -0.25]);
    this.addViewBox(this.armRig, glove, [0.058, -0.012, -0.19], [0.025, 0.045, 0.065], [0, 0, 0.2]);
    this.addViewBox(this.armRig, glove, [0.015, -0.058, -0.185], [0.095, 0.02, 0.03]);
    this.addViewBox(this.armRig, gloveSeam, [0.015, -0.069, -0.17], [0.064, 0.005, 0.007]);

    // Compact metal flashlight with machined head, bezel and lens.
    this.addViewCylinder(this.armRig, torchBody, 0.029, 0.031, 0.23, [0.0, 0.015, -0.205], 20);
    this.addViewCylinder(this.armRig, torchGrip, 0.031, 0.031, 0.095, [0.0, 0.015, -0.205], 20);
    this.addViewCylinder(this.armRig, torchBody, 0.045, 0.036, 0.075, [0.0, 0.015, -0.305], 24);
    this.addViewCylinder(this.armRig, torchBlack, 0.049, 0.044, 0.018, [0.0, 0.015, -0.345], 24);
    for (const z of [-0.245, -0.215, -0.185, -0.155]) {
      this.addViewMesh(this.armRig, new THREE.TorusGeometry(0.031, 0.0024, 6, 20), torchBody, [0, 0.015, z]);
    }
    this.addViewMesh(this.armRig, new THREE.TorusGeometry(0.047, 0.0035, 8, 24), torchRing, [0, 0.015, -0.341]);
    this.flashLensMat = new THREE.MeshBasicMaterial({ color: 0x525b60, toneMapped: false });
    this.viewMaterials.push(this.flashLensMat);
    this.addViewMesh(this.armRig, new THREE.CircleGeometry(0.037, 28), this.flashLensMat, [0, 0.015, -0.356]);
    this.addViewBox(this.armRig, torchGrip, [0.034, 0.047, -0.22], [0.035, 0.018, 0.035], [0, 0, 0.18]);
    this.addViewBox(this.armRig, torchRing, [0.0, -0.02, -0.12], [0.038, 0.016, 0.025]);
    this.addViewMesh(this.armRig, new THREE.TorusGeometry(0.02, 0.003, 6, 16), torchBody, [0, 0.015, -0.082]);
  }

  private updateViewModel(dt: number) {
    const motion = clamp(this.speed / 3, 0, 1.35);
    const stride = this.phase;
    const walkSwing = Math.sin(stride) * (this.running ? 0.58 : 0.38) * motion;
    const leftKnee = Math.max(0, -Math.sin(stride)) * 0.62 * motion + this.crouch * 0.52;
    const rightKnee = Math.max(0, Math.sin(stride)) * 0.62 * motion + this.crouch * 0.52;

    // Follow the actual player transform. This body does not inherit camera pitch,
    // so it stays below the view until the player looks down at their feet.
    this.bodyRig.position.set(
      this.pos.x + Math.sin(stride) * 0.004 * motion,
      this.pos.y + Math.sin(stride * 2) * 0.009 * motion,
      this.pos.z,
    );
    this.bodyRig.rotation.set(0, this.camYaw, Math.sin(stride) * 0.008 * motion);

    this.torsoRig.position.set(0, -this.crouch * 0.18, 0);
    this.torsoRig.rotation.set(
      this.crouch * 0.12 + Math.sin(stride * 2) * 0.006 * motion,
      0,
      Math.sin(stride) * 0.008 * motion,
    );

    this.leftLegRig.rotation.x = walkSwing + this.crouch * 0.22;
    this.rightLegRig.rotation.x = -walkSwing + this.crouch * 0.22;
    this.leftShinRig.rotation.x = leftKnee;
    this.rightShinRig.rotation.x = rightKnee;

    this.armRig.rotation.set(
      Math.sin(stride * 2 + 0.4) * 0.014 * motion + (this.running ? -0.018 : 0),
      Math.sin(stride + 0.6) * 0.009 * motion,
      Math.sin(stride * 2) * 0.012 * motion,
    );
    if (this.flashLensMat) {
      const illuminated = this.flashOn && this.reloading <= 0 && this.flash.intensity > 4;
      this.flashLensMat.color.setHex(illuminated ? 0xffedc4 : 0x525b60);
    }
    void dt;
  }

  setFov(f: number) { this.camera.fov = f; this.camera.updateProjectionMatrix(); }
  resize(w: number, h: number) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  get height() { return lerp(WORLD.playerHeight, WORLD.crouchHeight, this.crouch); }
  get forward() { return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }

  bind(dom: HTMLElement) {
    this.unbind();
    this.inputDom = dom;
    this.locked = document.pointerLockElement === dom;
    document.addEventListener('keydown', this.handleKeyDown);
    document.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    window.addEventListener('blur', this.handleWindowBlur);
  }

  private unbind() {
    document.removeEventListener('keydown', this.handleKeyDown);
    document.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.inputDom = null;
    this.locked = false;
    this.keys.clear();
    this.mx = this.my = 0;
  }
  toggleFlash() { if (this.reloading > 0) return; if (this.charge <= 0 && !this.flashOn) { this.onFlashClick?.(); return; } this.flashOn = !this.flashOn; this.onFlashClick?.(); }
  swapBattery(): boolean { if (this.batteries <= 0 || this.charge > 85 || this.reloading > 0) return false; this.reloading = 1.4; this.onReload?.(); return true; }

  private canStand(): boolean {
    const l = this.world.query(this.pos.x - 0.32, this.pos.z - 0.32, this.pos.x + 0.32, this.pos.z + 0.32, []);
    for (const c of l) if (c.enabled && c.solid && c.minY > WORLD.crouchHeight - 0.1 && c.minY < WORLD.playerHeight + 0.05 && this.pos.x + 0.3 > c.minX && this.pos.x - 0.3 < c.maxX && this.pos.z + 0.3 > c.minZ && this.pos.z - 0.3 < c.maxZ) return false;
    return true;
  }

  update(dt: number, time: number) {
    this.t = time;
    if (this.dead) { this.updateDeath(dt); return; }
    // look
    if (this.enabled) { const s = 0.0021 * this.sens; this.yaw -= this.mx * s; this.pitch = clamp(this.pitch - this.my * s * (this.invertY ? -1 : 1), -1.45, 1.45); }
    this.mx = this.my = 0;
    // move
    let ix = 0, iz = 0; if (this.enabled) { if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1; if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1; if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1; if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1; }
    const crouchHeld = this.wantCrouch || this.keys.has('ControlLeft'); const wantC = crouchHeld || (this.crouch > 0.5 && !this.canStand());
    this.crouch = damp(this.crouch, wantC ? 1 : 0, 9, dt);
    const len = Math.hypot(ix, iz); if (len > 0) { ix /= len; iz /= len; }
    this.running = this.enabled && this.keys.has('ShiftLeft') && iz < 0.01 && len > 0 && this.stamina > 0.05 && this.crouch < 0.4;
    const target = len === 0 ? 0 : this.crouch > 0.5 ? WORLD.crouch : this.running ? WORLD.run : WORLD.walk;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const wx = ix * c + iz * s, wz = -ix * s + iz * c;
    this.vel.x = damp(this.vel.x, wx * target, len ? 11 : 9, dt); this.vel.z = damp(this.vel.z, wz * target, len ? 11 : 9, dt);
    this.world.moveCircle(this.pos, WORLD.playerRadius, this.height, this.vel.x * dt, this.vel.z * dt);
    this.speed = Math.hypot(this.vel.x, this.vel.z); this.moving = this.speed > 0.4;
    this.stamina = clamp(this.stamina + (this.running ? -dt * 0.17 : dt * 0.12), 0, 1); if (this.stamina <= 0.02) this.running = false;
    // bodycam motion
    this.phase += this.speed * dt * (this.running ? 1.35 : 1.7) * (this.crouch > 0.5 ? 1.1 : 1);
    if (this.moving) { const st = Math.floor(this.phase / Math.PI); if (st !== this.lastStep) { this.lastStep = st; this.onStep?.(this.running, this.crouch > 0.5); } }
    const prevCamYaw = this.camYaw; this.camYaw += angleDiff(this.camYaw, this.yaw) * (1 - Math.exp(-24 * dt)); this.camPitch += (this.pitch - this.camPitch) * (1 - Math.exp(-26 * dt));
    this.yawRate = damp(this.yawRate, angleDiff(prevCamYaw, this.camYaw) / Math.max(dt, 1e-4), 14, dt);
    this.updateCamera(dt);
    this.updateFlash(dt);
    this.updateViewModel(dt);
  }

  private updateCamera(dt: number) {
    const k = this.bob * (this.running ? 2.5 : 1) * clamp(this.speed / 3, 0, 1.4), p = this.phase, t = this.t;
    const eyeY = lerp(WORLD.eye, WORLD.eyeCrouch, this.crouch);
    this.shake = damp(this.shake, this.running ? 1 : 0, 6, dt); this.impulse = damp(this.impulse, 0, 6, dt);
    const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)); const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    const vy = Math.sin(p * 2) * 0.017 * k + Math.sin(t * 1.5) * 0.0028 + this.impulse * 0.05; const vx = Math.sin(p) * 0.012 * k + Math.sin(t * 1.1) * 0.0015;
    const jitter = this.shake * 0.0035; const cam = this.camera;
    cam.position.set(this.pos.x, this.pos.y + eyeY + vy + (Math.random() - 0.5) * jitter, this.pos.z)
      .addScaledVector(fwd, 0.1 - this.vel.dot(fwd) * 0.006).addScaledVector(right, vx - this.vel.dot(right) * 0.008 + (Math.random() - 0.5) * jitter);
    const roll = clamp(-this.yawRate * 0.012, -0.07, 0.07) + Math.sin(p) * 0.007 * k + (Math.random() - 0.5) * this.shake * 0.006;
    this.tmpE.set(this.camPitch + Math.sin(p * 2 + 0.6) * 0.0042 * k + (Math.random() - 0.5) * this.shake * 0.004 + this.impulse * 0.02, this.camYaw + Math.sin(p) * 0.0035 * k, roll); cam.quaternion.setFromEuler(this.tmpE);
    cam.updateMatrixWorld(true);
  }

  private updateFlash(dt: number) {
    if (this.reloading > 0) { this.reloading -= dt; if (this.reloading <= 0) { this.batteries--; this.charge = 100; this.flashOn = true; } }
    if (this.flashOn) { this.charge -= dt * (100 / 230); if (this.charge <= 0) { this.charge = 0; this.flashOn = false; if (this.batteries > 0) this.reloading = 1.4, this.onReload?.(); } }
    this.flashFlicker = this.charge < 12 && this.flashOn ? (Math.random() < 0.12 ? 0.15 : 0.7 + Math.random() * 0.3) : 1;
    const dim = this.charge < 25 ? 0.55 + this.charge / 25 * 0.45 : 1; const I = this.flashOn && this.reloading <= 0 ? 78 * dim * this.flashFlicker : 0;
    this.flash.intensity = damp(this.flash.intensity, I, 40, dt); this.coneMat.uniforms.uI.value = this.flash.intensity / 78;
    this.led.intensity = this.flashOn ? 0.25 : 0.9;
    // rig follows camera with lag; held lower right
    this.flashRig.position.copy(this.camera.position);
    const q = this.camera.quaternion; this.flashQ.slerp(q, 1 - Math.exp(-(this.running ? 14 : 9) * dt)); if (this.flashRig.userData.init !== 1) { this.flashQ.copy(q); this.flashRig.userData.init = 1; }
    this.flashRig.quaternion.copy(this.flashQ);
    this.tmpQ.setFromEuler(new THREE.Euler(0.02 + (this.running ? (Math.random() - 0.5) * 0.012 : 0), -0.015, 0)); this.flashRig.quaternion.multiply(this.tmpQ);
    this.flashRig.translateX(0.14);
    this.flashRig.translateY(-0.12);
    const strideMotion = clamp(this.speed / 3, 0, 1.25);
    this.flashRig.translateX(Math.sin(this.phase) * 0.008 * strideMotion);
    this.flashRig.translateY(Math.sin(this.phase * 2) * 0.009 * strideMotion);
  }
  get flashState() { const d = new THREE.Vector3(0, 0, -1).applyQuaternion(this.flashRig.quaternion); this.flash.getWorldPosition(this.flashWorldPos); return { on: this.flashOn && this.reloading <= 0 && this.flash.intensity > 12, pos: this.flashWorldPos, dir: d, cosHalf: Math.cos(0.44), range: 32 }; }

  /** attack camera reaction */
  killCam(tx: number, tz: number) { this.dead = true; this.deathT = 0; this.enabled = false; this.deathYaw = Math.atan2(-(tx - this.pos.x), -(tz - this.pos.z)); this.flashOn = this.flashOn; }
  private updateDeath(dt: number) {
    this.deathT += dt; const t = this.deathT; this.camYaw += angleDiff(this.camYaw, this.deathYaw) * Math.min(1, dt * 25); this.camPitch = lerp(this.camPitch, 0.55 + Math.sin(t * 30) * 0.02 * Math.exp(-t * 3), Math.min(1, dt * 7));
    const cam = this.camera; const fall = Math.min(1, t / 0.7); const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    cam.position.set(this.pos.x, this.pos.y + lerp(WORLD.eye, 0.18, fall * fall) + Math.sin(t * 55) * 0.03 * Math.exp(-t * 6), this.pos.z).addScaledVector(fwd, -0.25 * fall);
    this.tmpE.set(this.camPitch, this.camYaw, lerp(0, 1.25, fall * fall) + Math.sin(t * 40) * 0.05 * Math.exp(-t * 5)); cam.quaternion.setFromEuler(this.tmpE); cam.updateMatrixWorld(true);
    this.flashRig.position.copy(cam.position);
    this.flashRig.quaternion.copy(cam.quaternion);
    this.flashRig.translateX(0.14);
    this.flashRig.translateY(-0.12);
    this.flash.intensity = this.flashOn ? 78 * (Math.random() > 0.3 ? 1 : 0.2) * Math.max(0, 1 - t * 0.7) : 0;
    this.coneMat.uniforms.uI.value = this.flash.intensity / 78;
    this.updateViewModel(dt);
  }
  revive() { this.dead = false; this.deathT = 0; this.camYaw = this.yaw; this.camPitch = this.pitch; this.vel.set(0, 0, 0); this.crouch = 0; this.wantCrouch = false; }
  nudge(a = 1) { this.impulse = Math.min(1.5, this.impulse + a); }
  dispose() {
    this.unbind();
    this.beam.dispose();
    this.coneMat.dispose();
    for (const geometry of this.viewGeometries) geometry.dispose();
    for (const material of this.viewMaterials) material.dispose();
    this.viewGeometries.length = 0;
    this.viewMaterials.length = 0;
    this.bodyRig.removeFromParent();
    this.flashRig.removeFromParent();
  }
}
