import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { QualityProfile } from './config';
import { lensDirtTexture, softDot } from './textures';

const BodycamShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1280, 720) }, uDist: { value: 0.16 }, uCA: { value: 0.0016 }, uVig: { value: 0.55 },
    uNoise: { value: 0.03 }, uLid: { value: 0 }, uDirt: { value: null as THREE.Texture | null }, uDirtAmt: { value: 0.0 }, uMotion: { value: new THREE.Vector2() }, uFlash: { value: 0 }, uFade: { value: 0 }, uFx: { value: 1 }, uDead: { value: 0 }, uGlitch: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform sampler2D uDirt; uniform float uTime, uDist, uCA, uVig, uNoise, uLid, uDirtAmt, uFlash, uFade, uFx, uDead, uGlitch; uniform vec2 uRes, uMotion; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c,c); vec2 uv = 0.5 + c * (1.0 + uDist * uFx * r2) * (0.93 + 0.0 * r2);
      if (uGlitch > 0.0) { float band = step(0.97, h(vec2(floor(vUv.y * 40.0), floor(uTime * 12.0)))); uv.x += band * 0.04 * uGlitch; }
      vec3 col;
      vec2 ca = c * uCA * uFx * (1.0 + r2 * 6.0);
      // motion blur (very restrained): 5 taps along the camera motion vector
      vec2 mv = uMotion * uFx; vec3 acc = vec3(0.0);
      for (int i = -2; i <= 2; i++) { vec2 o = mv * float(i) * 0.5; acc += vec3(texture2D(tDiffuse, uv + o + ca).r, texture2D(tDiffuse, uv + o).g, texture2D(tDiffuse, uv + o - ca).b); }
      col = acc / 5.0;
      // mild sharpening to mimic wide-angle sensor processing
      vec2 px = 1.0 / uRes; vec3 bl = (texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb) * 0.25;
      col += (col - bl) * 0.35 * uFx;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      // compression: chroma blocks + banding in the shadows
      vec2 blk = floor(uv * uRes / 8.0) * 8.0 / uRes; vec3 cb = texture2D(tDiffuse, blk + 4.0 / uRes).rgb; float lb = dot(cb, vec3(0.299,0.587,0.114));
      col = mix(col, col - l + lb + (cb - lb), 0.18 * uFx); col = mix(col, floor(col * 38.0 + 0.5) / 38.0, 0.35 * uFx * (1.0 - smoothstep(0.0, 0.5, l)));
      // digital sensor noise, stronger in the dark
      float n = h(vUv * uRes) - 0.5; col += n * uNoise * uFx * (0.45 + 1.4 * (1.0 - smoothstep(0.0, 0.45, l)));
      // lens dirt catches bright highlights
      col += texture2D(uDirt, vUv).rgb * uDirtAmt * smoothstep(0.35, 1.0, l) * 0.6;
      // vignette + lens falloff
      col *= 1.0 - uVig * uFx * smoothstep(0.18, 0.62, r2 * 1.9);
      // saturation: slightly desaturated sensor
      float g = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(g), col, 0.9);
      // eyelid (blink): two lids meeting in the middle, soft edge
      float lid = smoothstep(0.0, 1.0, uLid); float d = abs(vUv.y - 0.5) * 2.0; float cover = smoothstep(1.0 - lid * 1.15 - 0.12, 1.0 - lid * 1.15 + 0.08, d); col *= (1.0 - cover); col += cover * vec3(0.012, 0.0, 0.0) * lid;
      col += uFlash * vec3(1.0, 0.95, 0.85);
      col *= (1.0 - uFade); col = mix(col, vec3(g * 0.25), uDead * 0.8) * (1.0 - uDead * 0.35);
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) col = vec3(0.0);
      gl_FragColor = vec4(col, 1.0);
    }`,
};


const AOShader = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, tDepth: { value: null as THREE.Texture | null }, uNear: { value: 0.06 }, uFar: { value: 90 }, uP00: { value: 1 }, uP11: { value: 1 }, uRes: { value: new THREE.Vector2(640, 360) }, uRadius: { value: 0.55 }, uInt: { value: 1.0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform float uNear, uFar, uP00, uP11, uRadius, uInt; uniform vec2 uRes; varying vec2 vUv;
    float rawDepth(vec2 uv){ return dot(texture2D(tDepth, uv), vec4(1.0, 1.0/255.0, 1.0/65025.0, 1.0/16581375.0)); }
    float vz(float d){ return (uNear * uFar) / ((uFar - uNear) * d - uFar); }
    vec3 vp(vec2 uv, float z){ return vec3((uv.x * 2.0 - 1.0) * (-z) / uP00, (uv.y * 2.0 - 1.0) * (-z) / uP11, z); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec4 col = texture2D(tDiffuse, vUv); float d = rawDepth(vUv);
      if (d > 0.9999) { gl_FragColor = col; return; }
      float z = vz(d); vec3 p = vp(vUv, z); vec3 n = normalize(cross(dFdx(p), dFdy(p))); if (n.z < 0.0) n = -n;
      float occ = 0.0; float rs = uRadius * uP11 / max(0.5, -z) * 0.5; float ang0 = hash(gl_FragCoord.xy) * 6.2831;
      for (int i = 0; i < 12; i++) {
        float f = (float(i) + 0.5) / 12.0; float a = ang0 + float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a) * uRes.x / uRes.y) * f * rs;
        vec2 uv2 = vUv + o; float d2 = rawDepth(uv2); if (d2 > 0.9999) continue; vec3 q = vp(uv2, vz(d2)); vec3 v = q - p; float dist = length(v);
        occ += max(0.0, dot(n, v) / max(dist, 1e-4) - 0.12) * (1.0 - smoothstep(0.0, uRadius * 1.6, dist));
      }
      float ao = clamp(1.0 - occ / 12.0 * 2.2 * uInt, 0.25, 1.0); gl_FragColor = vec4(col.rgb * ao, col.a);
    }`,
};

export class PostProcessing {
  composer: EffectComposer; private bodycam: ShaderPass; private bloom?: UnrealBloomPass; private aoPass?: ShaderPass; private aoRT?: THREE.WebGLRenderTarget; private depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); hide: THREE.Object3D[] = []; private scene: THREE.Scene; private camera: THREE.PerspectiveCamera; private dirt: THREE.Texture; private lastYaw = 0; private lastPitch = 0; ssaoOk = false;
  exposure = 1;
  private bufferSize = new THREE.Vector2();
  constructor(private renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, q: QualityProfile, w: number, h: number) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa ? 4 : 0 });
    this.composer = new EffectComposer(renderer, rt); this.composer.addPass(new RenderPass(scene, camera));
    this.scene = scene; this.camera = camera;
    if (q.ssao) { this.aoRT = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2)); this.aoPass = new ShaderPass(AOShader); this.aoPass.uniforms.tDepth.value = this.aoRT.texture; this.composer.addPass(this.aoPass); this.ssaoOk = true; }
    if (q.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.55, 0.92); this.composer.addPass(this.bloom); }
    this.composer.addPass(new OutputPass());
    this.dirt = lensDirtTexture(); this.bodycam = new ShaderPass(BodycamShader); this.bodycam.uniforms.uDirt.value = this.dirt; this.bodycam.uniforms.uDirtAmt.value = q.lensDirt ? 0.16 : 0; this.composer.addPass(this.bodycam);
    this.setSize(w, h);
  }
  setSize(w: number, h: number) {
    // EffectComposer expects logical CSS pixels and applies renderer pixelRatio itself.
    this.composer.setSize(w, h);
    this.renderer.getDrawingBufferSize(this.bufferSize);
    this.bodycam.uniforms.uRes.value.copy(this.bufferSize);
    this.aoRT?.setSize(Math.ceil(this.bufferSize.x / 2), Math.ceil(this.bufferSize.y / 2));
  }
  set(o: Partial<{ lid: number; flash: number; fade: number; dead: number; fx: number; glitch: number }>) { const u = this.bodycam.uniforms; if (o.lid !== undefined) u.uLid.value = o.lid; if (o.flash !== undefined) u.uFlash.value = o.flash; if (o.fade !== undefined) u.uFade.value = o.fade; if (o.dead !== undefined) u.uDead.value = o.dead; if (o.fx !== undefined) u.uFx.value = o.fx; if (o.glitch !== undefined) u.uGlitch.value = o.glitch; }
  render(dt: number, time: number, yaw: number, pitch: number, exposureTarget: number) {
    const u = this.bodycam.uniforms; u.uTime.value = time % 100;
    const dy = (yaw - this.lastYaw), dp = (pitch - this.lastPitch); this.lastYaw = yaw; this.lastPitch = pitch;
    const mx = THREE.MathUtils.clamp(-Math.atan2(Math.sin(dy), Math.cos(dy)) * 0.55, -0.005, 0.005), my = THREE.MathUtils.clamp(dp * 0.55, -0.004, 0.004); u.uMotion.value.lerp(new THREE.Vector2(mx, my), 0.5);
    this.exposure += (exposureTarget - this.exposure) * Math.min(1, dt * (exposureTarget > this.exposure ? 0.9 : 2.2)); this.renderer.toneMappingExposure = this.exposure;
    if (this.aoRT && this.aoPass) {
      const r = this.renderer; const sa = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const vis = this.hide.map((o) => o.visible); this.hide.forEach((o) => (o.visible = false));
      const bg = this.scene.background; const fog = this.scene.fog; this.scene.background = null; this.scene.fog = null; this.scene.overrideMaterial = this.depthMat; r.setRenderTarget(this.aoRT); r.clear(); r.render(this.scene, this.camera); r.setRenderTarget(null);
      this.scene.overrideMaterial = null; this.scene.background = bg; this.scene.fog = fog; this.hide.forEach((o, i) => (o.visible = vis[i])); r.shadowMap.autoUpdate = sa;
      const u = this.aoPass.uniforms; u.uNear.value = this.camera.near; u.uFar.value = this.camera.far; u.uP00.value = this.camera.projectionMatrix.elements[0]; u.uP11.value = this.camera.projectionMatrix.elements[5]; u.uRes.value.set(this.aoRT.width, this.aoRT.height);
    }
    this.composer.render(dt);
  }
  dispose() { this.composer.dispose(); this.dirt.dispose(); this.bodycam.dispose(); }
}

/** Fog, ambient fill, image-based reflections, drifting dust and a night sky for the exterior. */
export class EnvironmentManager {
  dust?: THREE.Points; stars: THREE.Points; private dustMat?: THREE.ShaderMaterial; private env?: THREE.Texture; private dot = softDot(); private hemi: THREE.HemisphereLight;
  constructor(private scene: THREE.Scene, renderer: THREE.WebGLRenderer, q: QualityProfile) {
    scene.background = new THREE.Color(0x010204); scene.fog = new THREE.FogExp2(0x06080b, 0.028);
    const pm = new THREE.PMREMGenerator(renderer); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = this.env; scene.environmentIntensity = 0.07; pm.dispose();
    this.hemi = new THREE.HemisphereLight(0x46515d, 0x211a14, 0.24); scene.add(this.hemi);
    const sp = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.3 + 0.1, r = 400; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xbfcfff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.7 })); this.stars.visible = false; this.stars.frustumCulled = false; scene.add(this.stars);
    if (q.dust > 0) {
      const n = q.dust; const p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 16; p[i * 3 + 1] = Math.random() * 3.2; p[i * 3 + 2] = (Math.random() - 0.5) * 16; s[i] = 0.5 + Math.random(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
      this.dustMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uFPos: { value: new THREE.Vector3() }, uFDir: { value: new THREE.Vector3(0, 0, -1) }, uOn: { value: 0 }, uTex: { value: this.dot } },
        vertexShader: 'uniform vec3 uCam; uniform float uTime; uniform vec3 uFPos; uniform vec3 uFDir; uniform float uOn; attribute float seed; varying float vA; void main(){ vec3 p = position; p.x += sin(uTime * 0.2 * seed + seed * 9.0) * 0.5; p.y += cos(uTime * 0.17 * seed + seed * 5.0) * 0.4; p.z += sin(uTime * 0.13 + seed * 3.0) * 0.5; vec3 w = uCam + mod(p - uCam + 8.0, 16.0) - 8.0; w.y = mod(w.y, 3.2) + (uCam.y > 6.0 ? 0.0 : 0.0); vec3 d = w - uFPos; float dist = length(d); float cone = smoothstep(0.80, 0.93, dot(normalize(d), uFDir)); float fade = smoothstep(14.0, 2.0, dist); vA = (uOn * cone * 0.9 + 0.05) * fade * (0.5 + 0.5 * sin(uTime * 2.0 * seed + seed * 20.0)); vec4 mv = viewMatrix * vec4(w, 1.0); gl_PointSize = (1.5 + seed * 1.6) * (260.0 / -mv.z); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform sampler2D uTex; varying float vA; void main(){ float a = texture2D(uTex, gl_PointCoord).a * vA * 0.5; gl_FragColor = vec4(vec3(0.95, 0.92, 0.85) * a, a); }',
      });
      this.dust = new THREE.Points(g, this.dustMat); this.dust.frustumCulled = false; scene.add(this.dust);
    }
  }
  update(time: number, cam: THREE.Camera, flashPos: THREE.Vector3, flashDir: THREE.Vector3, flashOn: boolean, outdoor: boolean) {
    this.stars.position.copy(cam.position); this.stars.visible = outdoor;
    (this.scene.fog as THREE.FogExp2).density += ((outdoor ? 0.014 : 0.028) - (this.scene.fog as THREE.FogExp2).density) * 0.02;
    this.hemi.intensity += ((outdoor ? 0.54 : 0.24) - this.hemi.intensity) * 0.03;
    if (this.dustMat) { const u = this.dustMat.uniforms; u.uCam.value.copy(cam.position); u.uTime.value = time; u.uFPos.value.copy(flashPos); u.uFDir.value.copy(flashDir); u.uOn.value = flashOn ? 1 : 0; }
  }
  dispose() { this.env?.dispose(); this.dot.dispose(); this.dust?.geometry.dispose(); this.dustMat?.dispose(); this.dust?.removeFromParent(); this.stars.geometry.dispose(); this.stars.removeFromParent(); this.hemi.removeFromParent(); }
}
