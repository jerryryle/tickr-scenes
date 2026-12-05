// The fair town's street pieces: its traffic signal (ThemeBuild.signal) and its pavement furniture, a
// piece in each modern piece's place (decor.ts streetFurniture). They are white fibreglass and
// chrome in the town's trim colours, after concept B in tools/atomicmood.ts.
import type { Batch } from "../geom.ts";
import type { FurniturePiece } from "../decor.ts";
import type { SignalCtx } from "../themebuild.ts";
import { PK } from "../cityprobes.ts";
import { FR } from "./fair-buildings-town.ts";

// (Draws into b in a frame at (x, z) turned rot, as a piece's own frame: +z inward from the kerb.)
function frLocal(b: Batch, x: number, z: number, rot: number, fn: () => void) {
  const n0 = b.mark();
  fn();
  b.transformFrom(n0, { ox: x, oz: z, rot });
}
// A piece d in from the kerb, drawn in its own frame.
const frPiece = (d: number, draw: (s: Batch, y0: number) => void): FurniturePiece => (s, x, z, ix, iz, y0) => frLocal(s, x + ix * d, z + iz * d, Math.atan2(ix, iz), () => draw(s, y0));

// The turned shapes the pieces share: a tulip bin, a pod, a dome and a bowl.
const FRS_TULIP: readonly (readonly [number, number])[] = [[0.45, 0], [0.62, 0.3], [0.9, 0.7], [1, 1]];
const FRS_POD: readonly (readonly [number, number])[] = [[0, 0], [0.7, 0.08], [0.98, 0.3], [1, 0.6], [0.8, 0.88], [0, 1]];
const FRS_DOME: readonly (readonly [number, number])[] = [[1, 0], [0.9, 0.4], [0.6, 0.8], [0, 1]];
const FRS_BOWL: readonly (readonly [number, number])[] = [[0.2, 0], [0.7, 0.2], [1, 0.7], [0.96, 1]];

// A hydrant: a squat coral column under a white dome, with its two caps.
const frHydrant = frPiece(0.6, (s, y0) => {
  s.cyl(0, y0 + 0.06, 0, 0.2, 0.12, FR.white, 8);
  s.cyl(0, y0 + 0.38, 0, 0.13, 0.55, FR.coral, 8);
  s.lathe("fsDome", FRS_DOME, 0, y0 + 0.65, 0, 0.15, 0.14, FR.white, 8);
  s.cyl(0, y0 + 0.46, 0, 0.06, 0.38, FR.steel, 6, 0, Math.PI / 2);
});
// A litter bin: a white tulip on a short stem, its lid in aqua.
const frBin = frPiece(0.6, (s, y0) => {
  s.cyl(0, y0 + 0.15, 0, 0.06, 0.3, FR.steel, 6);
  s.lathe("fsTulip", FRS_TULIP, 0, y0 + 0.3, 0, 0.32, 0.6, FR.white, 10);
  s.cyl(0, y0 + 0.92, 0, 0.3, 0.05, FR.aqua, 10);
});
// A bench: a white shell seat with its back curled up, on two chrome pedestals.
const frBench = frPiece(0.7, (s, y0) => {
  for (const k of [-0.6, 0.6]) s.cyl(k, y0 + 0.2, 0.1, 0.05, 0.4, FR.steel, 6);
  s.box(0, y0 + 0.44, 0.1, 1.7, 0.07, 0.46, FR.white);
  s.boxR(0, y0 + 0.72, 0.38, 1.7, 0.5, 0.07, FR.aqua, -0.25, 0, 0);
});
// A mailbox: a navy pillar under a white dome, a gold band round its slot.
const frMailbox = frPiece(0.6, (s, y0) => {
  s.cyl(0, y0 + 0.55, 0, 0.24, 1.1, FR.navy, 10);
  s.lathe("fsDome", FRS_DOME, 0, y0 + 1.1, 0, 0.25, 0.22, FR.white, 10);
  s.cyl(0, y0 + 0.92, 0, 0.245, 0.08, FR.gold, 10);
});
// A newspaper kiosk: a little white pod on a pedestal, its window band in aqua and a coral top.
const frKiosk = frPiece(0.9, (s, y0) => {
  s.cyl(0, y0 + 0.3, 0, 0.18, 0.6, FR.steel, 8);
  s.lathe("fsPod", FRS_POD, 0, y0 + 0.5, 0, 0.6, 1.7, FR.white, 12);
  s.cyl(0, y0 + 1.35, 0, 0.6, 0.35, FR.aqua, 12);
  s.cone(0, y0 + 2.35, 0, 0.12, 0.4, FR.coral, 6);
});
// A parking meter: a chrome post and its domed head.
const frMeter = frPiece(0.5, (s, y0) => {
  s.cyl(0, y0 + 0.55, 0, 0.035, 1.1, FR.steel, 6);
  s.lathe("fsPod", FRS_POD, 0, y0 + 1.1, 0, 0.13, 0.3, FR.white, 8);
});
// A bus shelter: a white roof shell cantilevered from one column at the back, its seat under it.
const frShelter = frPiece(1.2, (s, y0) => {
  s.box(0, y0 + 1.3, 0.75, 0.25, 2.6, 0.25, FR.white);
  s.boxR(0, y0 + 2.7, 0.15, 2.8, 0.12, 1.9, FR.coral, 0.12, 0, 0);
  s.box(0, y0 + 0.45, 0.55, 2.2, 0.07, 0.4, FR.white);
  s.box(0, y0 + 1.4, 0.82, 2.4, 1.4, 0.04, FR.aqua);
});
// A planter: a white bowl on a stem, a round shrub in it.
const frPlanter = frPiece(0.7, (s, y0) => {
  s.cyl(0, y0 + 0.2, 0, 0.08, 0.4, FR.white, 6);
  s.lathe("fsBowl", FRS_BOWL, 0, y0 + 0.35, 0, 0.45, 0.35, FR.white, 10);
  s.ico(0, y0 + 0.85, 0, 0.34, 0x6aae5e);
});
export const FAIR_FURNITURE: Record<number, FurniturePiece> = {
  [PK.hydrant]: frHydrant, [PK.trash]: frBin, [PK.bench]: frBench, [PK.mailbox]: frMailbox,
  [PK.news]: frKiosk, [PK.meter]: frMeter, [PK.shelter]: frShelter, [PK.rack]: frPlanter,
};

// frSignal draws a signal where a pole stands (signallamps.ts buildSignals), with no mast arm: a
// white column with a pod head whose three lamps face the traffic coming in, a gold ball on top, and
// the cross street's name on an aqua board reaching out over the kerb.
const FRS_HEAD: readonly (readonly [number, number])[] = [[0, 0], [0.75, 0.06], [1, 0.25], [1, 0.75], [0.75, 0.94], [0, 1]];
export function frSignal(c: SignalCtx) {
  const { solid, lamps, px, pz, fx, fz, ax, az } = c, h = Math.atan2(-fz, fx), armH = Math.atan2(-az, ax);
  solid.cyl(px, 0.08, pz, 0.28, 0.16, FR.white, 8);
  solid.cyl(px, 1.7, pz, 0.1, 3.2, FR.white, 6);
  solid.lathe("fsHead", FRS_HEAD, px, 3.0, pz, 0.32, 1.5, FR.white, 10);
  solid.cyl(px, 4.6, pz, 0.06, 0.2, FR.steel, 6);
  solid.ico(px, 4.85, pz, 0.16, FR.gold);
  // (The lamps on the head's face towards the traffic, red on top, each a lamp's tag.)
  for (const k of [0, 1, 2] as const) {
    c.tag(k);
    lamps.box(px - fx * 0.3, 4.1 - k * 0.42, pz - fz * 0.3, 0.12, 0.3, 0.3, c.colors[k], h);
  }
  lamps.aux.set(0, 0, -1);
  if (c.cross && c.plates) {
    const sx = px + ax * 1.2, sz = pz + az * 1.2, y = 5.3;
    solid.box(px + ax * 0.6, y, pz + az * 0.6, 1.2, 0.06, 0.06, FR.white, armH);
    solid.box(sx, y, sz, 2.2, 0.4, 0.05, FR.teal, armH);
    c.plates.put(c.cross.toUpperCase(), sx - fx * 0.035, y, sz - fz * 0.035, 2.1, 0.28, Math.atan2(-fx, -fz));
  }
}
