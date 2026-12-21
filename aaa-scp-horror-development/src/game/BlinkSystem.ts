import { clamp, rand } from './state';

/** Eye moisture meter drives involuntary blinks; SPACE is a deliberate, costly blink (cooldown, brief free window for SCP-173). */
export class BlinkSystem {
  moisture = 100; closeT = 0; closeDur = 0; cooldown = 0; lid = 0; forced = false; manualCount = 0; lastBlinkAt = 0; strain = 0;
  onBlink?: (forced: boolean) => void;
  get closed() { return this.closeT > 0; }
  /** eyes count as closed for the AI once the lid covers the pupil */
  get eyesOpen() { return this.lid < 0.62; }

  update(dt: number, running: boolean, lock = false) {
    if (lock) { this.lid = 0; this.closeT = 0; return; }
    if (this.cooldown > 0) this.cooldown -= dt; this.strain = Math.max(0, this.strain - dt * 0.12);
    if (this.closeT > 0) { this.closeT -= dt; } else {
      this.moisture -= dt * (running ? 100 / 5.6 : 100 / 7.4) * (1 + this.strain * 0.5);
      if (this.moisture <= 0) this.start(true);
    }
    const target = this.closeT > 0 ? 1 : 0; const spd = target > this.lid ? 14 : 9; this.lid += clamp(target - this.lid, -spd * dt, spd * dt);
  }
  private start(forced: boolean) {
    this.forced = forced; this.closeDur = forced ? rand(0.22, 0.32) : 0.27; this.closeT = this.closeDur; this.moisture = forced ? 100 : Math.min(100, this.moisture + 60);
    if (!forced) { this.cooldown = 1.15; this.manualCount++; this.strain = Math.min(2, this.strain + 0.35); } this.onBlink?.(forced);
  }
  manual(): boolean { if (this.closeT > 0 || this.cooldown > 0) return false; this.start(false); return true; }
  reset() { this.moisture = 100; this.closeT = 0; this.cooldown = 0; this.lid = 0; this.strain = 0; }
}
