import * as THREE from 'three';
import { QUALITY, loadSettings, saveSettings, type QualityProfile } from './config';
import { LEVEL } from './layout';
import { MaterialLibrary } from './materials';
import { LevelManager } from './LevelManager';
import { DoorSystem, type Door } from './DoorSystem';
import { LightingManager, PowerSystem } from './LightingManager';
import { AudioManager, SoundPropagationSystem } from './AudioManager';
import { PlayerController } from './Player';
import { BlinkSystem } from './BlinkSystem';
import { PostProcessing, EnvironmentManager } from './post';
import { createSCP173, type SCP173Model } from './scp173/Model';
import { SCP173Visibility } from './scp173/Visibility';
import { SCP173AI } from './scp173/AI';
import { InteractionSystem, type Target } from './InteractionSystem';
import { InventorySystem, ITEM_NAMES } from './InventorySystem';
import { ObjectiveManager } from './ObjectiveManager';
import { SaveSystem } from './SaveSystem';
import { EventManager, type GameAPI } from './EventManager';
import { UIManager } from './UIManager';
import { Flags, clamp } from './state';
import { CAMS, DOCS, PUZZLES, TERMS, CHAPTERS } from './story';
import type { InteractDef, RoomDef } from './types';

const SECTOR_NAMES: Record<string, string> = { A: 'СЕКТОР A', AB: 'СЛУЖЕБНЫЙ СЕКТОР', B: 'СЕКТОР B', C: 'СЕКТОР C', D: 'СЕКТОР D', E: 'СЕКТОР E' };
const HINTS: Record<string, string> = {
  o1: 'Дверь к югу от комнаты отдыха. Не торопись. Не выключай фонарь.',
  o2: 'Открытый офис, ряд столов. Тело находится с южной стороны — карта лежит на ближайшем столе.',
  o3: 'Архив находится к югу от коридора. Ищи стол в дальней части.',
  o4: 'Серверная. Пароль записан на листе из архива. Нажми «ВОССТАНОВИТЬ».',
  o5: 'Комбинация состоит из двух частей: первая — на стикере в архиве, вторая — в журнале обслуживания серверной.',
  o6: 'Карта 2-го уровня находится в сейфе. Выход расположен в восточном конце коридора.',
  o7: 'Техническая комната, северная сторона служебного коридора. Прочитай лист и установи переключатели.',
  o8: 'Шахта ведёт на юг, к шлюзу дезактивации. Для прохода нужна карта 2-го уровня.',
  o9: 'Лаборатория изучения аномалий, шкафчик L-04. Код написан на доске в лаборатории 1.',
  o10: 'К востоку от холла грузового лифта. Нужна карта 3-го уровня.',
  o11: 'Галерея наблюдения, южный конец главного коридора.',
  o12: 'Комната управления: введи код дежурного со стикера.',
  o13: 'Пройди через камеру 3 в аварийный коридор, затем открой восточную дверь (карта 4-го уровня).',
  o14: 'Склад оборудования (полка), пост охраны C (шкафчик), мастерская (верстак).',
  o15: 'Щитовая — блок выключателей на восточной стене. Последовательность указана на планшете.',
  o16: 'Три разъёма для предохранителей на северной стене машинного зала, затем потяни рычаг.',
  o17: 'Южная стена вентиляционной установки. Лом находится в мастерской.',
  o18: 'Двигайся на запад по служебному каналу. Не забывай оглядываться.',
  o19: 'Терминал на западной стороне КПП.',
  o20: 'Последний пост охраны — восточная сторона коридора. Ищи на столе.',
  o21: 'Терминал на последнем посту охраны.',
  o22: 'Шлюз: разъём для ключа на востоке, клавиатура на западе. Код указан на карточке дежурного.',
  o23: 'Рычаги на противоположных стенах. Действуй быстро.',
  o24: 'Через ворота.',
};

type WorldRT = {
  scene: THREE.Scene; level: LevelManager; doors: DoorSystem; lighting: LightingManager; power: PowerSystem; player: PlayerController; blink: BlinkSystem; model: SCP173Model; ai: SCP173AI; vis: SCP173Visibility;
  events: EventManager; interaction: InteractionSystem; post: PostProcessing; env: EnvironmentManager; q: QualityProfile; cctvCam: THREE.PerspectiveCamera; cctvRT: THREE.WebGLRenderTarget;
};

export class GameController {
  settings = loadSettings(); renderer: THREE.WebGLRenderer; canvas: HTMLCanvasElement; ui: UIManager; audio = new AudioManager(); save = new SaveSystem(); flags = new Flags(); inv = new InventorySystem(this.flags); objectives = new ObjectiveManager(this.flags);
  mats: MaterialLibrary | null = null; matsQuality = ''; W!: WorldRT; state: 'menu' | 'loading' | 'playing' | 'paused' | 'dying' | 'dead' | 'ended' = 'menu';
  private time = 0; private elapsed = 0; private last = 0; private deathT = 0; private deaths = 0; private target: Target | null = null; private terminalOpen = false; private activeCam: string | null = null; private camT = 0; private hintCd = 0;
  private visRoomT = 0; private roomId = ''; private lastCp = ''; private fade = 0; private fadeTarget = 0; private shakeA = 0; private ending = false; private flashTimers: Array<{ t: number; fn: () => void }> = []; private running = false; private lastRoom?: RoomDef;
  private api: GameAPI;
  private disposed = false;
  private hasEverLockedMouse = false;
  private suppressGameplayCursor = false;
  private frameId = 0;
  private readonly handleResize = () => this.resize();
  private readonly handleKeyDown = (e: KeyboardEvent) => this.onKey(e);
  private readonly handleCanvasClick = () => this.requestMouseLock();
  private readonly handlePointerLockChange = () => {
    if (document.pointerLockElement === this.canvas) {
      this.hasEverLockedMouse = true;
      this.suppressGameplayCursor = true;
    }
    this.showPointerPrompt();
  };
  private readonly handlePointerLockError = () => this.showPointerPrompt();
  private pointerOverlay!: HTMLButtonElement;

  constructor(private container: HTMLElement) {
    this.canvas = document.createElement('canvas'); this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;'; container.appendChild(this.canvas);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.ui = new UIManager(container);
    this.pointerOverlay = document.createElement('button');
    this.pointerOverlay.type = 'button';
    this.pointerOverlay.className = 'pointer-resume';
    this.pointerOverlay.textContent = 'НАЖМИТЕ, ЧТОБЫ ЗАХВАТИТЬ МЫШЬ';
    this.pointerOverlay.style.cssText = 'position:absolute;z-index:9;left:50%;top:50%;transform:translate(-50%,-50%);padding:14px 22px;background:rgba(8,16,11,.94);border:1px solid #8da995;color:#dce9dc;font:12px Consolas,monospace;letter-spacing:2px;cursor:pointer;pointer-events:auto;display:none;';
    this.pointerOverlay.addEventListener('click', this.handleCanvasClick);
    this.ui.root.appendChild(this.pointerOverlay);
    this.audio.volume = this.settings.volume;
    this.api = this.makeApi();
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('keydown', this.handleKeyDown);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
    this.canvas.addEventListener('click', this.handleCanvasClick);

    (window as any).__scp = this; this.showMenu();
  }

  /* ---------------------------------------------------------------- menu & lifecycle ---------------------------------------------------------------- */
  showMenu() {
    this.state = 'menu';
    this.suppressGameplayCursor = false;
    this.ui.root.classList.remove('game-cursor-hidden');
    this.pointerOverlay.style.display = 'none';
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.ui.showHud(false); this.ui.closeModal();
    this.ui.menu(this.save.has(), { onNew: () => this.start('new'), onContinue: () => this.start('continue'), onSettings: () => this.openSettings(false), onCredits: () => this.ui.credits(() => { /* */ }) });
  }
  openSettings(ingame: boolean) {
    this.ui.settings(
      this.settings,
      (s) => {
        this.settings = s;
        saveSettings(s);
        this.audio.setVolume(s.volume);
        if (this.W) {
          this.W.player.sens = s.sensitivity;
          this.W.player.bob = s.bob;
          this.W.player.invertY = s.invertY;
          this.W.player.setFov(s.fov);
          this.W.post.set({ fx: s.bodycamFx });
        }
      },
      () => {
        // Settings opened from the pause menu must return to that menu,
        // not resume (or re-pause) the game as a side effect.
        if (ingame && this.state === 'paused') this.showPauseMenu();
      },
      ingame,
    );
  }

  async start(mode: 'new' | 'continue' | 'retry') {
    if (this.disposed || this.state === 'loading') return;
    this.state = 'loading';
    this.audio.init();
    this.ui.closeModal();
    // Request pointer lock inside the menu button's original click handler,
    // before asset loading awaits and the browser's user activation expires.
    this.requestMouseLock();
    const q = QUALITY[this.settings.quality];
    if (!this.mats || this.matsQuality !== this.settings.quality) { this.mats?.dispose(); this.mats = new MaterialLibrary(); this.matsQuality = this.settings.quality; await this.mats.load(q, (p, l) => this.ui.loading(p * 0.8, l)); }
    this.ui.loading(0.82, 'Сборка геометрии комплекса…'); await new Promise((r) => setTimeout(r, 20));
    const data = mode === 'new' ? null : this.save.last;
    if (mode === 'new') { this.flags.reset(); this.save.clear(); this.deaths = 0; this.elapsed = 0; this.lastCp = ''; } else if (data) { this.flags.load(data.flags); this.elapsed = data.t; this.deaths = data.deaths; this.lastCp = data.cp; }
    this.buildWorld(q); this.ui.loading(0.95, 'Запуск синтезированной аудиосистемы…'); await new Promise((r) => setTimeout(r, 20));
    const W = this.W; const p = W.player;
    if (data) { p.pos.set(data.x, 0, data.z); p.yaw = p.camYaw = data.yaw; p.charge = data.charge; this.inv.recompute(data.batteries); } else { p.pos.set(LEVEL.start.x, 0, LEVEL.start.z); p.yaw = p.camYaw = LEVEL.start.yaw; p.charge = 100; this.inv.recompute(0); }
    p.flashOn = mode === 'new' ? true : p.flashOn; p.pitch = p.camPitch = 0; p.batteries = this.inv.batteries; this.applyFlagsToWorld(); this.objectives.update(true);
    if (data && data.scp) { /* the checkpoint event re-spawns the sculpture */ W.ai.aggression = data.aggr * 0.7; }
    this.ui.clearScreen(); this.ui.showHud(true); this.state = 'playing'; this.fade = 1; this.fadeTarget = 0; p.enabled = true; this.last = performance.now(); this.hintCd = 0;
    this.ui.setObjective(this.objectives.current?.text ?? ''); this.ui.objective(this.objectives.current?.text ?? '', this.objectives.chapter);
    this.showPointerPrompt();
    if (!this.running) { this.running = true; requestAnimationFrame((t) => this.loop(t)); }
    if (mode === 'new') this.ui.toast('Вы приходите в себя на полу. Нагрудная камера ведёт запись.', 5);
  }

  private buildWorld(q: QualityProfile) {
    if (this.W) this.disposeWorld();
    const scene = new THREE.Scene(); const level = new LevelManager(LEVEL, this.mats!); level.build(); scene.add(level.group);
    const power = new PowerSystem();
    const doors = new DoorSystem(level, this.mats!, { flags: this.flags, maxCard: () => this.inv.maxCard(), hasItem: (i) => this.inv.has(i), power: (c) => power.on(c), sound: (n, p, v) => this.audio.play(n, { pos: p, vol: v }), onOpen: (d) => this.onDoorOpen(d) }); doors.build();
    const env = new EnvironmentManager(scene, this.renderer, q);
    const lighting = new LightingManager(level, this.mats!, power, q, scene); lighting.onSpark = (p) => this.audio.play('spark', { pos: p, vol: 0.9 }); lighting.onBuzz = (p) => this.audio.play('zap', { pos: p, vol: 0.25 });
    const player = new PlayerController(level.collision, scene, q, this.settings.fov); player.sens = this.settings.sensitivity; player.bob = this.settings.bob; player.invertY = this.settings.invertY; player.bind(this.canvas);
    player.onStep = (run, crouch) => { const r = level.roomAt(player.pos.x, player.pos.z); const f = r?.floor ?? 'floorConc'; this.audio.footstep(f === 'floorCarpet' ? 'carpet' : f === 'floorTile' || f === 'floorLino' ? 'tile' : f === 'floorMetal' ? 'metal' : 'concrete', run, crouch); };
    player.onFlashClick = () => this.audio.play('switch', { vol: 0.5 }); player.onReload = () => { this.audio.play('keycard', { vol: 0.7 }); this.ui.toast('Замена батареи…', 1.6); };
    const blink = new BlinkSystem(); const model = createSCP173(q.heroTex, q.anisotropy); scene.add(model.group);
    const vis = new SCP173Visibility(level.collision, lighting, () => player.flashState);
    const ai = new SCP173AI(model, level.nav, level.collision, vis, doors.openAI, {
      scrape: (p, dist, burst) => { this.audio.play('scp_move', { pos: new THREE.Vector3(p.x, 1, p.z), vol: clamp(1.25 - dist / 55, 0.35, 1.3) * (burst < 0.2 ? 0.8 : 1), rate: 0.9 + Math.random() * 0.25 }); },
      step: (p, dist) => { this.audio.play('scp_step', { pos: new THREE.Vector3(p.x, 0.2, p.z), vol: clamp(1.05 - dist / 60, 0.32, 0.95), rate: 0.9 + Math.random() * 0.18 }); },
      stop: (p) => { if (Math.random() < 0.7) this.audio.play('scp_stop', { pos: new THREE.Vector3(p.x, 0.6, p.z), vol: 0.9 }); },
      attack: (p) => this.onAttack(p), seen: () => { this.flags.set('seen173'); },
    });
    const events = new EventManager(this.api); const interaction = new InteractionSystem(level, doors, this.flags);
    const post = new PostProcessing(this.renderer, scene, player.camera, q, 1280, 720); post.set({ fx: this.settings.bodycamFx }); post.hide = [player.cone, lighting.group, ...(env.dust ? [env.dust] : []), env.stars];
    const cctvRT = new THREE.WebGLRenderTarget(480, 270, { type: THREE.FloatType }); const cctvCam = new THREE.PerspectiveCamera(88, 16 / 9, 0.1, 80);
    this.audio.prop = new SoundPropagationSystem(level.collision);
    this.W = { scene, level, doors, lighting, power, player, blink, model, ai, vis, events, interaction, post, env, q, cctvCam, cctvRT };
    blink.onBlink = (forced) => { if (!forced) this.audio.play('static', { vol: 0.0 }); };
    // Cap physical render resolution: very high DPR multiplied by ULTRA quality
    // was creating unnecessarily large post-processing buffers on common displays.
    this.renderer.setPixelRatio(Math.min(q.pixelRatio * Math.min(window.devicePixelRatio || 1, 1.25), 1.25)); this.resize();
  }
  private disposeWorld() {
    const W = this.W;
    W.post.dispose();
    W.doors.dispose();
    W.env.dispose();
    W.lighting.dispose();
    W.player.dispose();
    W.model.dispose();
    W.level.dispose();
    W.cctvRT.dispose();
    W.scene.clear();
    this.renderer.renderLists.dispose();
    this.target = null;
    this.terminalOpen = false;
    this.activeCam = null;
  }

  /** Release browser listeners, animation work, WebGL resources and audio on unmount. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.running = false;
    this.state = 'ended';
    if (this.frameId) cancelAnimationFrame(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('keydown', this.handleKeyDown);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
    this.canvas.removeEventListener('click', this.handleCanvasClick);
    this.pointerOverlay.removeEventListener('click', this.handleCanvasClick);
    this.pointerOverlay.remove();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();

    // Do not run modal close callbacks while React is unmounting the game.
    this.ui.modalClose = undefined;
    this.ui.modal?.remove();
    this.ui.modal = null;
    this.ui.root.remove();

    if (this.W) this.disposeWorld();
    this.audio.stopAll();
    this.mats?.dispose();
    this.mats = null;
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();

    if ((window as any).__scp === this) (window as any).__scp = undefined;
  }
  private applyFlagsToWorld() {
    const W = this.W; W.power.set('backup', this.flags.has('backupPower')); if (this.flags.has('collapsed')) W.level.activateDyn('collapse');
    W.doors.restore(); if (this.flags.has('collapsed')) W.doors.forceClose('d_tun_gen', true);
    for (const [id, c] of W.level.containers) if (this.flags.has('opened:' + id)) { c.open = c.target = 1; c.pivot.rotation.y = -1.75; }
    this.refreshPickups(); W.lighting.setVisibleRooms(new Set(['A_lounge']));
  }
  private refreshPickups() {
    const W = this.W; for (const d of LEVEL.interacts) { if (d.type !== 'pickup' && d.type !== 'doc') continue; const o = W.level.pickups.get(d.id); if (!o) continue; const vis = W.interaction.enabled(d); o.visible = vis; const g = o.userData.glint as THREE.Sprite | undefined; if (g) g.visible = vis && !this.flags.has('read:' + d.doc); }
  }

  /* ---------------------------------------------------------------- GameAPI for event scripts ---------------------------------------------------------------- */
  private makeApi(): GameAPI {
    const self = this; const api: any = {
      flags: this.flags, notify: (m: string) => this.ui.toast(m), sub: (s: string, t: string, secs?: number) => this.ui.subtitle(s, t, secs),
      radio: (s: string, t: string) => { const d = this.audio.radio(t, false); this.ui.subtitle(s, t, Math.max(4, d + 2)); }, pa: (t: string) => { const d = this.audio.radio(t, true); this.ui.subtitle('ГРОМКАЯ СВЯЗЬ КОМПЛЕКСА', t, Math.max(4, d + 2)); },
      checkpoint: (n: string) => this.checkpoint(n), after: (s: number, fn: () => void) => this.W.events.after(s, fn), blackout: (s: number) => { this.W.lighting.blackout = s; this.audio.play('zap', { vol: 0.5 }); },
      sfx: (n: string, p?: THREE.Vector3, v?: number) => this.audio.play(n, { pos: p, vol: v }),
      placeScp: (x: number, z: number, force?: boolean) => { const W = this.W; const ok = W.ai.place(x, z, W.player.camera, W.blink.eyesOpen && W.lighting.blackout <= 0, !!force); return ok; },
      spawnScp: (x: number, z: number, aggr: number) => { const W = this.W; W.ai.spawn(x, z, W.player.pos.x, W.player.pos.z); W.ai.aggression = aggr; },
      playerRoom: () => this.W.level.roomAt(this.W.player.pos.x, this.W.player.pos.z), win: () => this.win(), refresh: () => this.objectives.update(), shake: (a: number) => { this.shakeA = Math.max(this.shakeA, a); this.W.player.nudge(a); },
    };
    const defs = ['level', 'doors', 'lighting', 'audio', 'ai', 'player', 'blink', 'power'] as const;
    for (const k of defs) Object.defineProperty(api, k, { get() { return k === 'audio' ? self.audio : (self.W as any)[k]; } });
    return api as GameAPI;
  }

  /* ---------------------------------------------------------------- checkpoints, death, ending ---------------------------------------------------------------- */
  checkpoint(name: string) {
    const W = this.W; this.lastCp = name;
    this.save.save({ v: 1, cp: name, flags: this.flags.toArray(), batteries: this.inv.batteries, charge: W.player.charge, x: W.player.pos.x, z: W.player.pos.z, yaw: W.player.yaw, chapter: this.objectives.chapter, aggr: W.ai.aggression, scp: W.ai.active, t: this.elapsed, stamp: Date.now(), deaths: this.deaths });
    this.ui.toast('КОНТРОЛЬНАЯ ТОЧКА СОХРАНЕНА', 2.5);
  }
  private onAttack(p: THREE.Vector3) {
    if (this.state !== 'playing') return;
    this.state = 'dying';
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.ui.root.classList.remove('game-cursor-hidden');
    this.deathT = 0; this.W.player.killCam(p.x, p.z); this.audio.play('attack', { vol: 1.3 }); this.ui.setPrompt(null); this.ui.closeModal(); this.terminalOpen = false;
  }
  private updateDying(dt: number) {
    const W = this.W; this.deathT += dt; const t = this.deathT;
    W.post.set({ flash: t < 0.12 ? 0.9 : Math.max(0, 0.9 - (t - 0.12) * 4), dead: clamp((t - 0.5) / 1.2, 0, 1), fade: clamp((t - 1.5) / 0.6, 0, 1), glitch: t > 0.4 ? 1 : 0 });
    if (t > 2.3 && this.state === 'dying') { this.state = 'dead'; this.deaths++; this.ui.showHud(false); this.ui.death(this.deaths, { onRetry: () => this.start(this.save.has() ? 'retry' : 'new'), onMenu: () => this.showMenu() }, this.save.has()); }
  }
  win() { if (this.ending) return; this.ending = true; if (document.pointerLockElement === this.canvas) document.exitPointerLock(); this.ui.subtitle('', 'Холодный воздух. Небо. Позади закрываются ворота.', 6); this.W.player.enabled = false; this.fadeTarget = 1; setTimeout(() => { this.state = 'ended'; this.ending = false; this.ui.showHud(false); const m = Math.floor(this.elapsed / 60); this.ui.ending(`Время записи: ${m} мин · Смертей: ${this.deaths} · Сознательных морганий: ${this.W.blink.manualCount}`, () => { this.save.clear(); this.showMenu(); }); }, 3500); }

  /* ---------------------------------------------------------------- input ---------------------------------------------------------------- */
  private onKey(e: KeyboardEvent) {
    if (this.state === 'menu' || this.state === 'loading' || this.state === 'dead' || this.state === 'ended') return; const W = this.W; if (!W) return;
    if (e.target instanceof HTMLInputElement) return;
    if (e.code === 'Escape') { if (this.ui.isModal) { this.ui.closeModal(); e.preventDefault(); } else if (this.state === 'playing') this.pause(); return; }
    if (this.ui.isModal) { if ((e.code === 'KeyE' || e.code === 'Tab') && this.ui.modal?.classList.contains('doc')) { this.ui.closeModal(); e.preventDefault(); } else if (e.code === 'Tab' && this.ui.modal?.classList.contains('map')) { this.ui.closeModal(); e.preventDefault(); } return; }
    if (this.state !== 'playing') return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && W.blink.manual()) { /* deliberate blink */ } }
    if (e.code === 'KeyE') this.interact(); if (e.code === 'KeyR') { if (!W.player.swapBattery()) this.ui.toast(W.player.batteries <= 0 ? 'Нет запасных батарей.' : 'Батарея ещё заряжена.', 1.5); }
    if (e.code === 'Tab') { e.preventDefault(); this.openMap(); } if (e.code === 'KeyT') this.radioHint();
    if (e.code === 'KeyV') this.ui.debug(this.ui.debug.length ? '' : '');
  }
  private showPointerPrompt() {
    if (!this.pointerOverlay) return;
    const gameplay = this.state === 'playing' && !this.ui.isModal;
    this.ui.root.classList.toggle('game-cursor-hidden', gameplay && this.suppressGameplayCursor);
    // Show the capture hint only before the player has ever acquired Pointer Lock.
    // After a later Escape, keep the cursor and prompt hidden; mouse movement still
    // works as a fallback and clicking the canvas reacquires Pointer Lock.
    const needsInitialCapture = gameplay && !this.hasEverLockedMouse &&
      document.pointerLockElement !== this.canvas;
    this.pointerOverlay.style.display = needsInitialCapture ? 'block' : 'none';
  }

  private requestMouseLock() {
    if (this.state !== 'loading' && this.state !== 'playing') return;
    if (this.ui.isModal || document.pointerLockElement === this.canvas) return;
    try {
      const request = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      request?.catch?.(() => this.showPointerPrompt());
    } catch {
      this.showPointerPrompt();
    }
  }

  private enterUI(keepPointerLock = false) {
    if (!this.W) return;
    this.W.player.enabled = false;
    this.W.player.keys.clear();
    this.pointerOverlay.style.display = 'none';
    if (!keepPointerLock) this.ui.root.classList.remove('game-cursor-hidden');
    // Read-only documents/maps can stay in FPS mode. Interactive panels
    // release the cursor so their buttons and sliders can be used.
    if (!keepPointerLock && document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
  }

  private leaveUI() {
    if (this.state !== 'playing' || !this.W) return;
    this.W.player.keys.clear();
    this.W.player.enabled = true;
    this.suppressGameplayCursor = true;
    // If this close came from a click, the browser can immediately recapture.
    // Keyboard closes may be denied; the on-screen button remains as fallback.
    this.requestMouseLock();
    this.showPointerPrompt();
  }
  private showPauseMenu() {
    const m = Math.floor(this.elapsed / 60);
    this.ui.pause(
      {
        onResume: () => {
          if (this.state !== 'paused') return;
          this.state = 'playing';
          this.audio.resume();
          this.last = performance.now();
          this.leaveUI();
        },
        onSettings: () => this.openSettings(true),
        onMenu: () => { this.audio.resume(); this.showMenu(); },
      },
      `Глава ${this.objectives.chapter}: ${CHAPTERS[this.objectives.chapter]} · ${m} мин · последняя контрольная точка: ${this.lastCp || 'начало'}`,
    );
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.suspend();
    this.enterUI();
    this.showPauseMenu();
  }
  private radioHint() {
    if (!this.inv.has('radio')) { this.ui.toast('Нужна рация.', 1.5); return; } if (this.hintCd > 0) { this.ui.toast('Рация: помехи… попробуй ещё раз позже.', 1.5); return; } this.hintCd = 25;
    const o = this.objectives.current; const h = o ? HINTS[o.id] : 'Продолжай двигаться.'; const d = this.audio.radio(h, false); this.ui.subtitle('РАЦИЯ', h, Math.max(4, d + 2));
  }
  private openMap() {
    this.enterUI(true); const v = new Set(this.flags.toArray().filter((f) => f.startsWith('visited:')).map((f) => f.slice(8)));
    this.ui.map(LEVEL.rooms, v, this.W.player.pos.x, this.W.player.pos.z, this.inv.has('map'), () => { this.leaveUI(); });
  }

  /* ---------------------------------------------------------------- interaction ---------------------------------------------------------------- */
  private onDoorOpen(d: Door) {
    const W = this.W; if (!W) return; const id = d.def.id; if (this.flags.has('surprise:' + id)) return;
    if (id === 'd_med' && W.ai.aggression > 0) { this.flags.set('surprise:' + id); W.ai.spawn(114, 63.9, W.player.pos.x, W.player.pos.z); W.ai.hold = 1.3; W.ai.aggression = Math.max(W.ai.aggression, 0.5); this.flags.set('seen173'); }
    if (id === 'd_control') { this.flags.set('surprise:' + id); this.ui.setPrompt(null); W.ai.spawn(133.5, 96.5, W.player.pos.x, W.player.pos.z); W.ai.hold = 1.0; W.ai.aggression = Math.max(W.ai.aggression, 0.6); }
  }
  private interact() {
    const t = this.target; if (!t || this.state !== 'playing') return; const W = this.W; const p = W.player;
    if (t.kind === 'door') {
      const res = W.doors.interact(t.door, p.pos);
      if (!res.ok) { if (res.code) { this.enterUI(); this.ui.keypad(res.hint ?? 'ВВЕСТИ КОД', 'Введите четырёхзначный код и нажмите ⏎', res.code.length, (c) => { if (c === res.code) { this.flags.set('unlocked:' + t.door.def.id); W.doors.openFrom(t.door, p.pos); this.audio.play('beep_ok', { pos: t.door.pos }); return true; } this.audio.play('beep_no', { pos: t.door.pos }); return false; }, () => this.leaveUI()); } else this.ui.toast(res.msg ?? 'Заблокировано', 2.4); }
      return;
    }
    this.useItem(t.def);
  }
  private useItem(d: InteractDef) {
    const W = this.W, p = W.player;
    switch (d.type) {
      case 'pickup': { this.inv.add(d.item!, d.id); this.audio.play('pickup'); this.ui.toast(`Подобрано: ${ITEM_NAMES[d.item!] ?? d.item}`); p.batteries = this.inv.batteries; this.refreshPickups(); this.objectives.update(); if (d.item === 'radio') this.ui.toast('Рация найдена — нажми T, чтобы получить подсказку от диспетчера.', 4); if (d.item === 'map') this.ui.toast('Карта комплекса найдена — нажми TAB, чтобы открыть её.', 3.5); if (d.item === 'battery' && p.charge < 30) this.ui.toast('Батарея найдена — нажми R, чтобы заменить батарею фонаря.', 3); break; }
      case 'doc': { const doc = DOCS[d.doc!]; this.audio.play('paper'); this.enterUI(true); this.flags.set('read:' + d.doc); this.ui.doc(doc, () => { this.leaveUI(); this.objectives.update(); this.refreshPickups(); }); break; }
      case 'terminal': this.openTerminal(d); break;
      case 'container': this.useContainer(d); break;
      case 'puzzle': this.usePuzzle(d); break;
      case 'lever': case 'button': this.doAction(d); break;
    }
  }
  private openContainer(d: InteractDef) { const c = this.W.level.containers.get(d.id); if (!c) return; c.target = 1; this.flags.set('opened:' + d.id); if (d.flag) this.flags.set(d.flag); this.audio.play('locker_open', { pos: new THREE.Vector3(d.x, 1, d.z) }); this.refreshPickups(); this.objectives.update(); }
  private useContainer(d: InteractDef) {
    if (d.code && !this.flags.has('unlocked:' + d.id)) { this.enterUI(); this.ui.keypad(d.hint ?? 'LOCKED', 'Введите четырёхзначную комбинацию', d.code.length, (c) => { if (c === d.code) { this.flags.set('unlocked:' + d.id); this.audio.play('beep_ok'); this.openContainer(d); return true; } this.audio.play('beep_no'); return false; }, () => this.leaveUI()); return; }
    this.openContainer(d);
  }
  private usePuzzle(d: InteractDef) {
    const key = d.puzzle as 'junction' | 'breakers' | 'aircode'; this.enterUI();
    if (key === 'aircode') { const P = PUZZLES.aircode; this.ui.keypad(P.title, 'Введите код разблокировки шлюза', 4, (c) => { if (c === P.code) { this.flags.set(P.flag); this.audio.play('beep_ok'); this.ui.toast(P.ok); this.checkGate(); this.objectives.update(); return true; } this.audio.play('beep_no'); return false; }, () => this.leaveUI()); return; }
    const P = PUZZLES[key]; this.ui.switches(key, (pat) => { this.audio.play('breaker'); if (pat === P.solution) { this.flags.set(P.flag); this.flags.set('solved:' + d.id); this.audio.play('beep_ok'); this.ui.toast(P.ok, 4); this.objectives.update(); return true; } this.audio.play('beep_no'); return false; }, () => this.leaveUI());
  }
  private openTerminal(d: InteractDef) {
    const t = TERMS[d.term!]; this.enterUI(); this.terminalOpen = true; this.audio.play('beep', { vol: 0.5 });
    const cams: Record<string, string> = {}; Object.values(CAMS).forEach((c) => (cams[c.id] = c.label));
    this.ui.terminal(t, {
      flags: this.flags, cams,
      onAction: (a) => { if (a.requires && !this.flags.hasAll(a.requires)) return; this.flags.set(a.flag); this.audio.play(a.sound ?? 'beep_ok'); this.ui.toast(a.msg, 4); this.objectives.update(); if (a.flag === 'accessRestored') this.W.lighting.powerUpCircuit('main'); },
      onCam: (id) => { this.activeCam = id; this.camT = 0; }, onLogin: () => this.audio.play('beep_ok'), onPage: () => this.audio.play('key_tick'),
    }, () => { this.terminalOpen = false; this.activeCam = null; this.leaveUI(); this.objectives.update(); });
  }
  private checkGate() {
    const f = this.flags; if (f.has('gateOpen')) return; if (f.has('keyIn') && f.has('airCodeOk') && f.has('leverA') && f.has('leverB')) {
      f.set('gateOpen'); this.W.doors.forceOpen('d_gate'); this.api.pa('ВНЕШНИЕ ВОРОТА ОТКРЫВАЮТСЯ. ЭВАКУИРУЙТЕСЬ. ЭВАКУИРУЙТЕСЬ.'); this.audio.play('klaxon', { vol: 0.6 }); this.W.lighting.global = 1.15; this.objectives.update();
    }
  }
  private doAction(d: InteractDef) {
    const W = this.W, f = this.flags;
    switch (d.action) {
      case 'lift_down': case 'lift_up': {
        const down = d.action === 'lift_down'; const door = W.doors.byId.get(down ? 'd_lift_B' : 'd_lift_C')!; W.doors.forceClose(down ? 'd_lift_B' : 'd_lift_C'); void door;
        W.player.enabled = false; this.audio.play('lift', { vol: 1 }); this.audio.play('beep_ok', { vol: 0.5 }); W.ai.despawn(); this.fadeTarget = 1; this.ui.toast(down ? 'Спуск в сектор C…' : 'Подъём в сектор B…', 4);
        W.events.after(1.2, () => { W.lighting.blackout = 0; });
        W.events.after(6.3, () => {
          if (down) { W.player.pos.set(132, 0, 78); W.player.yaw = W.player.camYaw = -Math.PI / 2; } else { W.player.pos.set(124, 0, 78); W.player.yaw = W.player.camYaw = Math.PI / 2; }
          this.audio.play('ding'); W.doors.forceOpen(down ? 'd_lift_C' : 'd_lift_B'); this.fadeTarget = 0; W.player.enabled = true; if (!down) W.ai.aggression = 0.5; }); break; }
      case 'fuse_slot': { if (this.inv.fuses <= 0) { this.ui.toast('Разъём пуст. Нужен силовой предохранитель.', 3); this.audio.play('beep_no'); break; } this.inv.useFuse(); f.set(d.flag!); this.audio.play('breaker'); this.ui.toast('Предохранитель установлен.'); this.updateSwitchVisuals(); this.objectives.update(); break; }
      case 'gen_start': {
        const n = ['fuse1In', 'fuse2In', 'fuse3In'].filter((x) => f.has(x)).length; if (n < 3 || !f.has('breakersSet')) { this.ui.toast(`Ничего не происходит. Панель: ПРЕДОХРАНИТЕЛИ ${n}/3 · БЛОК ВЫКЛЮЧАТЕЛЕЙ B ${f.has('breakersSet') ? 'ГОТОВ' : 'НЕ ГОТОВ'}`, 4.5); this.audio.play('beep_no'); break; }
        if (f.has('genStarting')) break; f.set('genStarting'); this.audio.play('lever'); this.audio.play('gen_start', { vol: 1 }); this.ui.toast('Генератор запускается…', 5);
        W.events.after(2.2, () => { W.lighting.blackout = 0.5; }); W.events.after(3.8, () => { W.lighting.blackout = 0.4; });
        W.events.after(4.8, () => { W.power.set('backup', true); W.lighting.powerUpCircuit('backup'); f.set('backupPower'); this.audio.play('power_up'); this.objectives.update(); this.ui.toast('РЕЗЕРВНОЕ ПИТАНИЕ ВКЛЮЧЕНО', 4); });
        W.events.after(7, () => { f.set('lockdown'); this.api.pa('ЗАПУЩЕНА БЛОКИРОВКА. ГЕРМОДВЕРИ СЕКТОРА D ЗАКРЫВАЮТСЯ.'); this.audio.play('klaxon', { vol: 0.8 }); W.doors.forceClose('d_serv_gen'); W.doors.forceClose('d_tun_gen'); });
        W.events.after(10.5, () => { this.audio.play('collapse', { pos: new THREE.Vector3(172, 2, 68), vol: 1.6 }); W.level.activateDyn('collapse'); this.api.shake(1.6); f.set('collapsed'); this.ui.toast('Тоннель позади обрушился.', 5); W.lighting.killNear(new THREE.Vector3(176, 2.7, 68), 8, true); W.ai.aggression = 0.9; this.api.sub('КОМАНДОВАНИЕ КОМПЛЕКСА', 'Резервный генератор запущен. Активирована блокировка. Люк H-12 в вентиляционной установке — тебе понадобится лом. —krrk—', 7); tryRespawn(this); });
        function tryRespawn(g: GameController) { const ai = g.W.ai; if (!ai.active || ai.distance > 70) { g.W.events.after(2, () => { if (!g.api.placeScp(186, 60, false)) g.W.events.after(2, () => g.api.placeScp(184, 80, true)); if (!ai.active) g.api.spawnScp(186, 60, 0.9); }); } }
        break; }
      case 'key_slot': { if (!this.inv.has('evackey')) { this.ui.toast('Разъём для ключа от ворот. У тебя нет такого ключа.', 3); this.audio.play('beep_no'); break; } f.set('keyIn'); this.audio.play('keycard'); this.ui.toast('Ключ эвакуации вставлен. Поворот: выполнен.'); this.checkGate(); this.updateSwitchVisuals(); this.objectives.update(); break; }
      case 'lever_a': case 'lever_b': {
        const flag = d.action === 'lever_a' ? 'leverA' : 'leverB'; if (f.has(flag)) break; f.set(flag); this.audio.play('lever', { pos: new THREE.Vector3(d.x, d.y, d.z) }); this.updateSwitchVisuals();
        if (!f.has('keyIn') || !f.has('airCodeOk')) this.ui.toast('Рычаг активирован, но для открытия ворот всё ещё нужны ключ и код отмены блокировки.', 4); else this.ui.toast('Рычаг активирован — 25 секунд! Потяни второй!', 3);
        this.checkGate(); W.events.after(25, () => { if (!f.has('gateOpen')) { f.clear(flag); this.updateSwitchVisuals(); this.audio.play('lever', { pos: new THREE.Vector3(d.x, d.y, d.z), vol: 0.7 }); this.ui.toast('Рычаг вернулся в исходное положение.', 2); } }); break; }
    }
  }
  private updateSwitchVisuals() {
    const W = this.W, f = this.flags;
    for (const [id, s] of W.level.switches) {
      const def = LEVEL.interacts.find((i) => i.id === id)!; let on = false;
      if (def.action === 'fuse_slot') on = f.has(def.flag!); else if (def.action === 'key_slot') on = f.has('keyIn'); else if (def.action === 'lever_a') on = f.has('leverA'); else if (def.action === 'lever_b') on = f.has('leverB'); else if (def.action === 'gen_start') on = f.has('backupPower');
      if (s.handle) s.handle.rotation.x = on ? -0.7 : 0.7; if (s.led) s.led.material = this.mats!.get(on ? 'emissiveGreen' : 'emissiveRed');
    }
  }

  /* ---------------------------------------------------------------- frame loop ---------------------------------------------------------------- */
  private resize() { const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight; this.renderer.setSize(w, h, false); if (this.W) { this.W.player.resize(w, h); this.W.post.setSize(w, h); } }

  private loop(now: number) {
    if (this.disposed) return;
    this.frameId = requestAnimationFrame((t) => this.loop(t));
    if (!this.W) return; const dt = Math.min(0.05, Math.max(0.0001, (now - this.last) / 1000)); this.last = now;
    if (this.state === 'paused' || this.state === 'menu' || this.state === 'loading') { return; }
    this.time += dt; if (this.state === 'playing') this.elapsed += dt;
    const W = this.W; const p = W.player;
    if (this.state === 'dying') { p.update(dt, this.time); this.updateDying(dt); this.stepWorld(dt, false); this.render(dt); return; }
    if (this.state === 'dead' || this.state === 'ended') { this.render(dt); return; }
    p.enabled = !this.ui.isModal && !this.ending && W.player.enabled !== false && this.fadeTarget < 0.99 && !(W.player.dead); if (this.ui.isModal && p.keys.size) p.keys.clear();
    this.stepWorld(dt, true); this.render(dt);
  }

  private stepWorld(dt: number, live: boolean) {
    const W = this.W; const p = W.player; const camPos = p.camera.position;
    if (live) {
      W.blink.update(dt, p.running, false); if (this.hintCd > 0) this.hintCd -= dt;
      const lockInput = this.ui.isModal || this.fadeTarget > 0.5; if (!lockInput || true) p.update(dt, this.time);
    }
    const room = W.level.roomAt(p.pos.x, p.pos.z); if (room && room !== this.lastRoom) { this.lastRoom = room; this.roomId = room.id; this.flags.set('visited:' + room.id); this.ui.setSector(room.sector === 'AB' ? 'СЛУЖЕБНЫЙ СЕКТОР' : SECTOR_NAMES[room.sector]); }
    W.doors.update(dt, p.pos, W.ai.active ? W.ai.pos : null);
    this.visRoomT -= dt; if (this.visRoomT <= 0) { this.visRoomT = 0.25; W.lighting.setVisibleRooms(this.visibleRooms(room)); }
    W.lighting.update(dt, this.time, p.pos, room?.id, camPos); W.level.update(this.time);
    // sculpture
    const cctv = this.terminalOpen && this.activeCam ? this.prepareCctv(this.activeCam) : null;
    const eyesOpen = W.blink.eyesOpen && W.lighting.blackout <= 0 && !p.dead;
    if (live || this.state === 'dying') W.ai.update({ dt, player: p.pos, camera: p.camera, eyesOpen, terminalOpen: this.terminalOpen, cctv, time: this.time, playerSpeed: p.speed });
    if (live) {
      W.events.update(dt, p.pos); this.objectives.onChange = (o, nc) => { if (o) this.ui.objective(o.text, nc ? o.ch : undefined); };
      this.objectives.update(); this.target = this.ui.isModal ? null : W.interaction.find(p.camera, p.pos); this.ui.setPrompt(this.target ? this.target.label : null);
      for (const c of W.level.containers.values()) { if (Math.abs(c.target - c.open) > 0.001) { c.open += Math.sign(c.target - c.open) * dt * 1.8; c.open = clamp(c.open, 0, 1); c.pivot.rotation.y = -1.75 * (c.open * c.open * (3 - 2 * c.open)); } }
      if (this.activeCam) this.updateCctv(dt);
      this.updateSwitchVisuals();
    }
    // audio
    const sd = W.ai.active ? W.ai.distance : 99; this.audio.update(dt, p.camera, room?.reverb ?? 0.3, room?.hum ?? 0, sd, W.ai.active && W.ai.state !== 'HIDDEN' && !!this.flags.has('seen173'));
    // ui
    this.ui.tick(dt); const t = 21 * 3600 + 47 * 60 + 32 + Math.floor(this.elapsed); this.ui.setTime(`${String(Math.floor(t / 3600) % 24).padStart(2, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
    this.ui.setCharge(p.charge, p.flashOn, p.batteries, this.inv.list()); this.ui.setBlink(W.blink.moisture, W.blink.lid); this.ui.setStamina(p.stamina);
    if (location.search.includes('debug')) this.ui.debug(`173 ${W.ai.state} d=${W.ai.distance.toFixed(1)} aggr=${W.ai.aggression.toFixed(2)} obs=${W.ai.lastVis.observed} room=${this.roomId} fps=${(1 / dt).toFixed(0)}`);
    // fade (lift rides, ending)
    this.fade += (this.fadeTarget - this.fade) * Math.min(1, dt * 3); this.shakeA = Math.max(0, this.shakeA - dt);
    this.flashTimers.length = 0;
  }

  private visibleRooms(room?: RoomDef): Set<string> {
    const W = this.W; const set = new Set<string>(); if (!room) return set; set.add(room.id); let frontier = [room.id];
    for (let depth = 0; depth < 2; depth++) {
      const next: string[] = [];
      for (const d of W.doors.doors) { const rs = d.rooms; if (rs.length < 2) continue; const open = d.def.kind === 'open' || d.def.kind === 'window' || d.open > 0.15; if (!open) continue; for (let i = 0; i < 2; i++) if (frontier.includes(rs[i].id) && !set.has(rs[1 - i].id)) { set.add(rs[1 - i].id); next.push(rs[1 - i].id); } }
      frontier = next;
    }
    return set;
  }

  /* ---------------- CCTV ---------------- */
  private prepareCctv(id: string): THREE.Camera | null {
    const c = CAMS[id]; if (!c) return null; const cam = this.W.cctvCam; cam.position.set(...c.pos); cam.lookAt(...c.look); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); return cam;
  }
  private updateCctv(dt: number) {
    this.camT -= dt; if (this.camT > 0 || !this.ui.camCanvas) return; this.camT = 0.2; const W = this.W; const cam = this.prepareCctv(this.activeCam!); if (!cam) return;
    const r = this.renderer; const w = 480, h = 270; const prevT = r.toneMapping; const prevSun = W.lighting.global; r.toneMapping = THREE.NoToneMapping; W.cctvRT.texture.colorSpace = THREE.LinearSRGBColorSpace;
    try {
      r.setRenderTarget(W.cctvRT); r.render(W.scene, cam); const buf = new Float32Array(w * h * 4); r.readRenderTargetPixels(W.cctvRT, 0, 0, w, h, buf); r.setRenderTarget(null);
      const ctx = this.ui.camCanvas.getContext('2d')!; const img = ctx.createImageData(w, h); const gain = 5.5; const flick = this.flags.has('cctvdown') ? 0 : 1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, d = (y * w + x) * 4; const l = (buf[s] * 0.3 + buf[s + 1] * 0.55 + buf[s + 2] * 0.15) * gain; const v = Math.min(1, Math.pow(Math.min(1, l), 0.5)) * 255 * flick + (Math.random() - 0.5) * 24; img.data[d] = v * 0.55; img.data[d + 1] = v; img.data[d + 2] = v * 0.62; img.data[d + 3] = 255; if (y % 3 === 0) { img.data[d] *= 0.7; img.data[d + 1] *= 0.7; img.data[d + 2] *= 0.7; } }
      ctx.putImageData(img, 0, 0); ctx.fillStyle = '#9f9'; ctx.font = '12px monospace'; ctx.fillText('● ЗАПИСЬ', 12, 20);
    } catch (e) { r.setRenderTarget(null); }
    r.toneMapping = prevT; W.lighting.global = prevSun;
  }

  /* ---------------- render ---------------- */
  private render(dt: number) {
    const W = this.W; const p = W.player; const room = this.lastRoom; const flashOn = W.player.flashState.on;
    const camPos = p.camera.position; const illum = W.lighting.illuminance(camPos) + (flashOn ? 2.2 : 0);
    const expo = clamp(1.7 / (0.5 + illum * 1.5), 0.55, 2.5) * (room?.outdoor ? 0.7 : 1);
    W.env.update(this.time, p.camera, W.player.flashState.pos, W.player.flashState.dir, flashOn, !!room?.outdoor);
    if (this.state !== 'dying') W.post.set({ lid: W.blink.lid, fade: this.fade, flash: 0, dead: 0, glitch: this.shakeA > 0.3 ? 0.5 : 0 });
    else W.post.set({ lid: 0 });
    W.post.render(dt, this.time, p.camYaw, p.camPitch, expo);
  }
}
