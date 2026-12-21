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
  // Camera-bound first-person body and the right arm holding the flashlight.
  private bodyRig = new THREE.Group();
  private armRig = new THREE.Group();
  private leftLegRig = new THREE.Group();
  private rightLegRig = new THREE.Group();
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
    this.buildViewModel();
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

  /** Procedural first-person security uniform, right arm, and a fully modelled handheld torch. */
  private buildViewModel() {
    this.bodyRig.name = 'first-person-body';
    // Keep the torso below the neutral view; it enters frame naturally when the player looks down.
    this.bodyRig.position.set(0, -0.42, 0);
    this.camera.add(this.bodyRig);

    const uniform = this.makeViewMaterial(0x46504c, 0.94, 0.02, 0x111713);
    const uniformDark = this.makeViewMaterial(0x303a38, 0.9, 0.03, 0x0c1110);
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
    const trousers = this.makeViewMaterial(0x303a38, 0.94, 0.01, 0x080b0a);
    const trouserSeam = this.makeViewMaterial(0x46504a, 0.92, 0.01);
    const boot = this.makeViewMaterial(0x171c1d, 0.82, 0.04);
    const bootSole = this.makeViewMaterial(0x080b0c, 0.96, 0);

    // Torso sits below the camera line, so it frames the bottom of the image without hiding the corridor.
    this.addViewBox(this.bodyRig, uniform, [0, -0.91, -1.04], [0.82, 0.76, 0.30]);
    this.addViewBox(this.bodyRig, uniformDark, [0, -0.56, -0.99], [0.92, 0.24, 0.31]);
    this.addViewBox(this.bodyRig, uniformDark, [0, -1.27, -1.04], [0.76, 0.12, 0.29]);
    this.addViewBox(this.bodyRig, uniform, [0, -0.51, -0.88], [0.36, 0.18, 0.25]);
    for (const side of [-1, 1]) {
      this.addViewBox(this.bodyRig, uniformDark, [side * 0.405, -0.62, -0.92], [0.24, 0.22, 0.32], [0, 0, side * -0.08]);
      this.addViewBox(this.bodyRig, vestEdge, [side * 0.38, -0.76, -0.78], [0.12, 0.48, 0.08]);
      this.addViewBox(this.bodyRig, webbing, [side * 0.235, -0.76, -0.755], [0.065, 0.58, 0.035], [0, 0, side * -0.035]);
      this.addViewBox(this.bodyRig, vest, [side * 0.19, -1.03, -0.78], [0.22, 0.17, 0.12]);
      this.addViewBox(this.bodyRig, vestEdge, [side * 0.19, -1.03, -0.713], [0.18, 0.115, 0.012]);
      this.addViewBox(this.bodyRig, fabricLight, [side * 0.19, -0.96, -0.704], [0.13, 0.012, 0.008]);
      this.addViewBox(this.bodyRig, patch, [side * 0.465, -0.62, -0.75], [0.13, 0.12, 0.025]);
    }

    // Front plate carrier, padded seams, straps, pouches, name tab and a small facility insignia.
    this.addViewBox(this.bodyRig, vest, [0, -0.80, -0.835], [0.61, 0.55, 0.13]);
    this.addViewBox(this.bodyRig, vestEdge, [0, -0.505, -0.83], [0.38, 0.045, 0.13]);
    this.addViewBox(this.bodyRig, vestEdge, [0, -1.085, -0.83], [0.58, 0.035, 0.13]);
    this.addViewBox(this.bodyRig, webbing, [0, -0.71, -0.752], [0.56, 0.045, 0.025]);
    this.addViewBox(this.bodyRig, webbing, [0, -0.92, -0.752], [0.56, 0.035, 0.025]);
    this.addViewBox(this.bodyRig, zipper, [0, -0.79, -0.754], [0.012, 0.43, 0.016]);
    this.addViewBox(this.bodyRig, patchMark, [-0.465, -0.62, -0.733], [0.075, 0.012, 0.008]);
    this.addViewBox(this.bodyRig, patchMark, [-0.465, -0.645, -0.733], [0.075, 0.012, 0.008]);
    this.addViewBox(this.bodyRig, patch, [0.0, -0.57, -0.73], [0.16, 0.075, 0.018]);
    this.addViewBox(this.bodyRig, patchMark, [0.0, -0.57, -0.717], [0.095, 0.009, 0.006]);
    this.addViewBox(this.bodyRig, vestEdge, [-0.31, -0.79, -0.765], [0.12, 0.30, 0.07]);
    this.addViewBox(this.bodyRig, buckle, [-0.31, -0.79, -0.72], [0.035, 0.075, 0.018]);
    this.addViewBox(this.bodyRig, vestEdge, [0.31, -0.79, -0.765], [0.12, 0.30, 0.07]);
    this.addViewBox(this.bodyRig, buckle, [0.31, -0.79, -0.72], [0.035, 0.075, 0.018]);

    // Legs are part of the body rig but sit below the neutral camera frustum.
    // Each thigh pivots independently to create an alternating walk/run cycle when looking down.
    const makeLeg = (rig: THREE.Group, x: number) => {
      rig.position.set(x, -1.22, -0.88);
      this.bodyRig.add(rig);
      this.addViewLimb(rig, trousers, [0, 0, 0], [0, -0.30, -0.025], 0.105, 0.09);
      this.addViewLimb(rig, trousers, [0, -0.30, -0.025], [0, -0.63, -0.01], 0.082, 0.067);
      this.addViewBox(rig, trouserSeam, [x < 0 ? -0.045 : 0.045, -0.22, 0.071], [0.012, 0.31, 0.008]);
      this.addViewBox(rig, boot, [0, -0.69, -0.075], [0.17, 0.13, 0.27], [-0.04, 0, 0]);
      this.addViewBox(rig, bootSole, [0, -0.758, -0.075], [0.175, 0.025, 0.28]);
      this.addViewBox(rig, boot, [0, -0.675, -0.19], [0.15, 0.075, 0.13]);
    };
    makeLeg(this.leftLegRig, -0.19);
    makeLeg(this.rightLegRig, 0.19);

    // Radio clipped to the left chest with an antenna, speaker grill and a cable.
    this.addViewBox(this.bodyRig, torchBlack, [-0.33, -0.67, -0.69], [0.105, 0.17, 0.06]);
    this.addViewBox(this.bodyRig, fabricLight, [-0.33, -0.64, -0.655], [0.065, 0.035, 0.008]);
    this.addViewMesh(this.bodyRig, new THREE.CylinderGeometry(0.004, 0.004, 0.11, 6), torchBlack, [-0.36, -0.53, -0.69], [0, 0, -0.08]);
    for (let i = 0; i < 3; i++) this.addViewBox(this.bodyRig, gloveSeam, [-0.35 + i * 0.018, -0.70, -0.652], [0.008, 0.05, 0.006]);

    // Right sleeve is a connected two-piece rig; it remains attached to the torch during camera turns.
    this.armRig.name = 'first-person-right-arm-and-flashlight';
    this.flashRig.add(this.armRig);
    const shoulder: [number, number, number] = [0.18, -0.34, -0.70];
    const elbow: [number, number, number] = [0.11, -0.20, -0.43];
    const wrist: [number, number, number] = [0.02, -0.025, -0.145];
    this.addViewLimb(this.armRig, uniform, shoulder, elbow, 0.078, 0.071);
    this.addViewLimb(this.armRig, uniformDark, elbow, wrist, 0.062, 0.050);
    this.addViewSphere(this.armRig, uniformDark, elbow, [0.068, 0.065, 0.068]);
    this.addViewLimb(this.armRig, vestEdge, [0.025, -0.018, -0.105], [0.015, -0.01, -0.18], 0.058, 0.058);
    this.addViewBox(this.armRig, glove, [0.015, -0.015, -0.14], [0.105, 0.078, 0.125], [0.16, 0.08, -0.12]);
    this.addViewBox(this.armRig, gloveSeam, [0.015, 0.026, -0.15], [0.075, 0.009, 0.052]);
    this.addViewBox(this.armRig, glove, [-0.032, -0.012, -0.19], [0.027, 0.043, 0.064], [0, 0, -0.25]);
    this.addViewBox(this.armRig, glove, [0.055, -0.012, -0.19], [0.027, 0.043, 0.064], [0, 0, 0.2]);
    this.addViewBox(this.armRig, glove, [0.015, -0.06, -0.185], [0.095, 0.020, 0.03]);
    this.addViewBox(this.armRig, gloveSeam, [0.015, -0.073, -0.17], [0.064, 0.005, 0.007]);

    // A substantial metal flashlight: textured grip, machined head, bezel, lens, switch and retention ring.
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
    this.bodyRig.position.set(
      Math.sin(stride) * 0.009 * motion,
      -0.42 + Math.sin(stride * 2) * 0.012 * motion - this.crouch * 0.018,
      0,
    );
    this.bodyRig.rotation.set(
      this.crouch * -0.025 + Math.sin(stride * 2) * 0.004 * motion,
      Math.sin(stride) * 0.006 * motion,
      Math.sin(stride) * 0.009 * motion,
    );
    const gait = this.moving ? motion : 0;
    const gaitRate = this.running ? 1.25 : this.crouch > 0.5 ? 0.62 : 0.82;
    const legSwing = Math.sin(stride * gaitRate) * (this.running ? 0.42 : this.crouch > 0.5 ? 0.12 : 0.27) * gait;
    this.leftLegRig.rotation.x = legSwing;
    this.rightLegRig.rotation.x = -legSwing;
    this.leftLegRig.rotation.z = Math.sin(stride * gaitRate) * 0.018 * gait;
    this.rightLegRig.rotation.z = -Math.sin(stride * gaitRate) * 0.018 * gait;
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
    this.camera.removeFromParent();
    this.flashRig.removeFromParent();
  }
}
