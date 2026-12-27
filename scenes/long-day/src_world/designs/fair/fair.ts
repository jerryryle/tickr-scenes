// The drawing kit of Futura, the World's Fair that nobody took down (docs/histories/futura.md): what its houses (houses.ts), its
// halls, shops and works (shops.ts) and its slabs and towers (towers.ts) share.
//
// A drawer works in its **lot's frame**, in metres. x runs along the front from 0 to K.W, z runs in from the back of the pavement (the street is at
// z < 0, and the front wall's line is z = K.n0), and y is measured from the roadway, so the pavement is at K.y0. A drawer calls ftStart, puts down its shapes
// with Batch's own methods and the ones here, and ends with ftEnd, which turns them to the building's side of the block and draws the entrance.
// What goes inside kitFine is left out from Batch.fineFrom's distance.
import type { FrPt } from "../../../src/city-fair/fair-buildings-town.ts";
import type { FtKit, FtP3 } from "../../../src/kit/fair.ts";
import type { SbCrop } from "../../../src/streetblocks.ts";
import type { BuildingType } from "../../../src/streetbuild.ts";
import { FR, frWalls } from "../../../src/city-fair/fair-buildings-town.ts";
import { shade } from "../../../src/colour.ts";
import { SHUTTER } from "../../../src/doors.ts";
import { BAY } from "../../../src/facade.ts";
import { FACADE, FACADE_KINDS, FACADE_PALE_GLASS, FACADE_PANES, FACADE_TILE } from "../../../src/facadetiles.ts";
import { ftFace, ftGlassWall, ftGlow, ftPane, ftRect, ftSlab, ftUnder } from "../../../src/kit/fair.ts";
import { kitFine } from "../../../src/kit/kit.ts";
import { ENTRY } from "../../../src/streetdoors.ts";

export const FT_LAMP = -2;   // a tag for ftGlow: a thing shines in its own colour after dark, or as a warm lamp
export const FT_FLOOR = 3.4, FT_GROUND = 4.2;   // m: a storey, and a ground floor of shop glass
export const FT_TOP = 57;   // m over the pavement: nothing passes it (the Needle Rule, with a metre to spare)
export const FT_PANE: SbCrop = [FACADE.VICT_SASH, 51, 29, 63, 58];
// The entrances of its buildings, by weight: [glass pair, panelled door, a glass door in a recess] and the wide shutter that a business with pallets needs.
export const FT_DOORS = (glass: number, single: number, deep = 0): NonNullable<BuildingType["entries"]> => [
  { e: [ENTRY.flush, 4], w: glass }, { e: [ENTRY.flush, 1], w: single }, { e: [ENTRY.recess, 4, 0, 1.1], w: deep }, { e: [ENTRY.flush, SHUTTER], w: 0 }];

// ---- outlines and walls --------------------------------------------------------------------------------------------
// White bands and blue glass. On a strongly coloured wall each band and each strip of glass is a face of its own, read a little inside its part of the tile:
// the tile's pixels at a window's edge are half white, which only a pale wall hides.
export function ftRibbon(K: FtKit, p: FrPt[], y0: number, y1: number, c: number, floors = 1, v = 0) {
  if (Math.max(c >> 16, (c >> 8) & 255, c & 255) - Math.min(c >> 16, (c >> 8) & 255, c & 255) < 60) { frWalls(K.s, p, y0, y1, c, FACADE.RIBBON, floors, v); return; }
  const [, top, foot] = FACADE_PANES[FACADE.RIBBON]![v], g0 = 1 - foot / FACADE_TILE, g1 = 1 - top / FACADE_TILE, e = 9 / FACADE_TILE, h = (y1 - y0) / floors, id = FACADE.RIBBON + FACADE_KINDS * v + FACADE_PALE_GLASS;
  let u = 0;
  for (let i = 0; i < p.length; i++) {
    const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], L = Math.hypot(bx - ax, bz - az) / BAY;
    const part = (a: number, b: number, low: number, high: number) => K.s.wall(ax, az, bx, bz, y0 + a * h, y0 + b * h, c, id, u, L, a + low, b - a - low - high);
    part(0, g0, 0, e);
    for (let f = 0; f < floors; f++) { part(f + g0, f + g1, e, e); part(f + g1, f + 1 < floors ? f + 1 + g0 : floors, e, f + 1 < floors ? e : 0); }
    u += L;
  }
}
// A window in the front wall at z, or in the back wall (`back`), in a frame of colour c.
function ftWindow(K: FtKit, x0: number, x1: number, y0: number, y1: number, z: number, c: number, i = 0, k: SbCrop = FT_PANE, back = false) {
  const [a, b, q] = back ? [x0, x1, 1] : [x1, x0, -1];
  K.s.wall(a - q * 0.08, z + q * 0.015, b + q * 0.08, z + q * 0.015, y0 - 0.08, y1 + 0.08, c, -1, 0, 0, 0, 0);
  ftPane(K, a, z, b, z, y0, y1, k, 0.03, i);
}
// A round window r across on an upright face at (x, y, z) that looks along (nx, nz), in a ring of colour c.
export function ftPort(K: FtKit, x: number, y: number, z: number, nx: number, nz: number, r: number, c: number, glass = 0x2f4c60, lit = false, n = 8) {
  const l = Math.hypot(nx, nz), ux = nx / l, uz = nz / l, disc = (q: number, o: number, col: number) => { for (let i = 1; i < n - 1; i++) { const P = [0, i, i + 1].map((j): FtP3 => { const a = (j + 0.5) / n * Math.PI * 2, t = Math.cos(a) * q; return [x + ux * o - uz * t, y + Math.sin(a) * q, z + uz * o + ux * t]; }); K.s.tri(...P[0], ...P[1], ...P[2], col, [ux, 0, uz], true); } };
  disc(r * 1.25, 0.02, c); if (lit) ftGlow(K, FT_LAMP, () => disc(r, 0.04, FR.lamp)); else disc(r, 0.04, glass);
}
// The open joints between a wall's panels, on the front at z: the Take-Down Clause has them stay in sight.
export function ftJoints(K: FtKit, x0: number, x1: number, y0: number, y1: number, z: number, c: number, wide = 1.4, tall = 1.4) {
  kitFine(K, () => {
    const n = Math.max(1, Math.round((x1 - x0) / wide)), m = Math.max(1, Math.round((y1 - y0) / tall)), col = shade(c, 0.8);
    for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; K.s.wall(x + 0.02, z - 0.01, x - 0.02, z - 0.01, y0, y1, col, -1, 0, 0, 0, 0); }
    for (let i = 1; i < m; i++) { const y = y0 + (y1 - y0) * i / m; K.s.wall(x1, z - 0.012, x0, z - 0.012, y - 0.02, y + 0.02, col, -1, 0, 0, 0, 0); }
  });
}
// A glass lobby round the door of a building that stands on a stalk or is round: its front is the front wall's line, and it runs back to z1.
export function ftLobby(K: FtKit, z1: number, c: number, o: { half?: number; h?: number; roof?: number } = {}) {
  const w = o.half ?? 1.35, h = K.y0 + (o.h ?? 2.75), p = ftRect(K.dx - w, K.dx + w, K.n0, z1);
  ftGlassWall(K, p, K.y0, h, c); ftSlab(K, ftRect(K.dx - w - 0.2, K.dx + w + 0.2, K.n0 - 0.35, z1), h, h + 0.16, o.roof ?? c); ftUnder(K, ftRect(K.dx - w - 0.2, K.dx + w + 0.2, K.n0 - 0.35, z1), h, shade(o.roof ?? c, 0.8));
}
// A tilted sheet of dark solar glass, its middle at (x, y, z), w along the street and l up its slope, tilted by `tilt` towards the street or (`way` -1) away from it.
function ftSun(K: FtKit, x: number, y: number, z: number, w: number, l: number, tilt: number, way: 1 | -1, frame = FR.white) {
  const r = -way * tilt; K.s.boxR(x, y, z, w, 0.12, l, frame, r, 0, 0);
  const up = 0.075, c = Math.cos(tilt), q = Math.sin(tilt), P = (u: number, v: number, o: number): FtP3 => [x + u, y + v * way * q + o * c, z + v * c - o * way * q];
  const n = Math.max(1, Math.round(w / 1.7)); for (let i = 0; i < n; i++) { const a = -w / 2 + 0.1 + (w - 0.2) * i / n + 0.04, b = -w / 2 + 0.1 + (w - 0.2) * (i + 1) / n - 0.04; ftFace(K, P(a, -l / 2 + 0.1, up), P(b, -l / 2 + 0.1, up), P(b, l / 2 - 0.1, up), P(a, l / 2 - 0.1, up), [0, 1, 0], i % 2 ? 0x1f3350 : 0x25395a); }
}
