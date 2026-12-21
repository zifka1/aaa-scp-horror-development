/** Footprints (w = local X, d = local Z, h = height) for every prop. Pure data: used by builder AND validator. */
export interface PropDim { w: number; d: number; h: number; kind: 'floor' | 'surface' | 'wall'; solid?: boolean; }

const F = (w: number, d: number, h: number, solid = true): PropDim => ({ w, d, h, kind: 'floor', solid });
const S = (w: number, d: number, h: number): PropDim => ({ w, d, h, kind: 'surface', solid: false });
const W = (w: number, d: number, h: number): PropDim => ({ w, d, h, kind: 'wall', solid: false });

export const PROP_DIMS: Record<string, PropDim> = {
  desk: F(1.6, 0.8, 0.75), chair: F(0.5, 0.5, 0.92), sofa: F(1.9, 0.85, 0.8), table: F(1.2, 0.7, 0.75),
  mtable: F(3.2, 1.3, 0.75), console: F(1.4, 0.8, 1.0), recdesk: F(4.0, 1.0, 1.1), counter: F(2.4, 0.6, 0.9),
  monitor: S(0.5, 0.2, 0.42), keyboard: S(0.45, 0.15, 0.03), lamp: S(0.2, 0.2, 0.42), paper: S(0.3, 0.21, 0.01),
  mug: S(0.09, 0.09, 0.1), radio: S(0.12, 0.06, 0.2), books: S(0.3, 0.22, 0.2), beaker: S(0.3, 0.2, 0.3),
  microscope: S(0.25, 0.3, 0.4), tray: S(0.4, 0.3, 0.06),
  pc: F(0.22, 0.45, 0.45, false),
  filecab: F(0.5, 0.6, 1.3), shelf: F(1.2, 0.45, 2.0), crate: F(0.8, 0.8, 0.8), crates: F(0.5, 0.5, 0.5),
  barrel: F(0.6, 0.6, 0.95), rack: F(0.7, 1.0, 2.1), bed: F(0.95, 2.0, 0.6), bench: F(2.4, 0.8, 0.92),
  hood: F(1.5, 0.8, 2.3), generator: F(5.0, 2.2, 2.8), transformer: F(1.4, 1.2, 2.2), switchgear: F(0.9, 0.5, 2.1),
  vending: F(0.9, 0.8, 1.9), cooler: F(0.35, 0.35, 1.1), bin: F(0.35, 0.35, 0.5), body: F(1.8, 0.6, 0.25, false),
  debris: F(1.6, 1.2, 0.7), tank: F(1.0, 1.0, 2.6), machine: F(3.0, 2.0, 2.5), conveyor: F(4.0, 0.8, 0.9),
  pallet: F(1.2, 1.2, 1.2), bench2: F(2.0, 0.45, 0.45), fridge: F(0.7, 0.7, 1.8), cart: F(0.6, 0.9, 0.9),
  cellbed: F(2.0, 0.8, 0.5), toilet: F(0.5, 0.65, 0.8), pillar: F(0.6, 0.6, 3.0), cabinet: F(1.0, 0.5, 0.9),
  gurney: F(0.7, 1.9, 0.9), toolbench: F(2.0, 0.7, 1.0), cablereel: F(0.8, 0.8, 0.6), lockerrow: F(1.5, 0.5, 1.9),
  fan: F(1.6, 1.6, 2.0), pipestack: F(0.5, 0.5, 3.0), sandbags: F(1.4, 0.6, 0.7), barrier: F(1.5, 0.3, 1.0), bunk: F(0.95, 2.0, 1.7),
  truck: F(2.4, 5.5, 2.6), fence: F(4.0, 0.1, 2.4), floodpost: F(0.3, 0.3, 4.5), container: F(2.4, 6.0, 2.6), tree: F(1.2, 1.2, 6.0),
  // wall mounted
  panel: W(0.5, 0.15, 0.7), switchbox: W(0.25, 0.1, 0.3), extinguisher: W(0.2, 0.2, 0.5), noticeboard: W(1.2, 0.05, 0.9),
  whiteboard: W(2.0, 0.05, 1.2), vent: W(0.7, 0.1, 0.5), cctv: W(0.2, 0.3, 0.2), clock: W(0.3, 0.05, 0.3), sign: W(0.6, 0.03, 0.3),
  wallscreen: W(1.4, 0.08, 0.8), pipe: W(0.2, 0.2, 0.2), cabletray: W(0.4, 0.1, 0.1), fusebox: W(0.5, 0.15, 0.7), mapboard: W(1.4, 0.05, 1.0),
  intercom: W(0.2, 0.08, 0.3), keypad: W(0.14, 0.06, 0.2), shelfw: W(1.2, 0.3, 0.05), hose: W(0.4, 0.2, 0.4), firehose: W(0.5, 0.2, 0.6),
};

export function rotDims(t: string, r: number): { w: number; d: number; h: number } {
  const p = PROP_DIMS[t]; if (!p) return { w: 0.5, d: 0.5, h: 0.5 };
  return r % 2 === 1 ? { w: p.d, d: p.w, h: p.h } : { w: p.w, d: p.d, h: p.h };
}

/** Sizes for interactable containers. */
export const CONTAINER_DIMS: Record<string, [number, number, number]> = {
  locker: [0.5, 0.5, 1.9], safe: [0.6, 0.5, 0.6], cabinet: [1.0, 0.45, 1.0], drawer: [0.5, 0.6, 1.0], medcab: [0.9, 0.4, 1.8],
};
