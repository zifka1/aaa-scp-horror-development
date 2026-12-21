import type { Flags } from './state';
import { OBJECTIVES, type ObjDef } from './story';

export class ObjectiveManager {
  current: ObjDef | null = null; chapter = 1; onChange?: (o: ObjDef | null, newChapter: boolean) => void;
  constructor(private flags: Flags) {}
  update(silent = false) {
    const next = OBJECTIVES.find((o) => !o.done(this.flags)) ?? null;
    if (next?.id !== this.current?.id) { const newCh = !!next && next.ch !== this.chapter; this.current = next; if (next) this.chapter = next.ch; if (!silent) this.onChange?.(next, newCh); }
  }
  get progress() { return OBJECTIVES.filter((o) => o.done(this.flags)).length / OBJECTIVES.length; }
}
