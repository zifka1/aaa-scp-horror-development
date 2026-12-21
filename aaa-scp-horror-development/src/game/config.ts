export type Quality = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

export interface QualityProfile {
  texSize: number;        // regular material resolution
  heroTex: number;        // hero material resolution (walls / floors / SCP-173)
  pixelRatio: number;
  flashShadow: number;    // flashlight shadow map size (0 = off)
  pointShadows: number;   // number of fixture lights that cast shadows
  maxLights: number;      // pooled dynamic fixture lights
  ssao: boolean;
  bloom: boolean;
  dust: number;
  anisotropy: number;
  drawDistance: number;
  lensDirt: boolean;
  msaa: boolean;
}

export const QUALITY: Record<Quality, QualityProfile> = {
  LOW:    { texSize: 256,  heroTex: 256,  pixelRatio: 0.7, flashShadow: 0,    pointShadows: 0, maxLights: 3,  ssao: false, bloom: false, dust: 0,   anisotropy: 2,  drawDistance: 48,  lensDirt: false, msaa: false },
  MEDIUM: { texSize: 512,  heroTex: 512,  pixelRatio: 0.9, flashShadow: 1024, pointShadows: 0, maxLights: 5,  ssao: false, bloom: true,  dust: 200, anisotropy: 4,  drawDistance: 68,  lensDirt: true,  msaa: false },
  HIGH:   { texSize: 1024, heroTex: 1024, pixelRatio: 1,   flashShadow: 2048, pointShadows: 1, maxLights: 7,  ssao: true,  bloom: true,  dust: 450, anisotropy: 8,  drawDistance: 90,  lensDirt: true,  msaa: false },
  ULTRA:  { texSize: 1024, heroTex: 2048, pixelRatio: 1.2, flashShadow: 2048, pointShadows: 2, maxLights: 10, ssao: true,  bloom: true,  dust: 650, anisotropy: 16, drawDistance: 112, lensDirt: true,  msaa: false },
};

export interface Settings {
  quality: Quality; sensitivity: number; volume: number; fov: number; bob: number; bodycamFx: number; invertY: boolean;
}
export const DEFAULT_SETTINGS: Settings = { quality: 'MEDIUM', sensitivity: 1, volume: 0.8, fov: 84, bob: 1, bodycamFx: 1, invertY: false };

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem('scp-bp-settings');
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEFAULT_SETTINGS };
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem('scp-bp-settings', JSON.stringify(s)); } catch { /* ignore */ }
}

export const WORLD = {
  T: 0.4,                 // wall thickness
  eye: 1.38,              // bodycam (chest) height standing
  eyeCrouch: 0.92,
  playerRadius: 0.3,
  playerHeight: 1.8,
  crouchHeight: 1.1,
  walk: 3.1, run: 5.6, crouch: 1.7,
  doorH: 2.2,
};
