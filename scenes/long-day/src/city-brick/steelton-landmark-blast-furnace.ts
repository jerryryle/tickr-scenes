// Steelton's blast furnace, the town's landmark: the recipe `blastFurnace` on an open industrial
// lot. The furnace stands on its columns in the lot's middle, ringed by platforms, with the gas
// uptakes and their bleeders on top. The downcomer falls from them to the dust catcher, the skip
// bridge climbs to them from the stockhouse at the back, and three hot-blast stoves with domed tops
// stand in a row to the east. The cast house stands in front, to the south, its doorway lit by the
// running iron. Everything static is in the block's own mesh; the smoke is stacksmoke.ts's.
import { DRAW } from "../contents.ts";
import { DC } from "../decor.ts";
import { LOT_TOP } from "../grid.ts";
import { faceYaw } from "../shapes.ts";
import { shade } from "../colour.ts";

// Smoke leaves it at these places in the recipe's frame. Each is x, y, z, a puff's size and its colour.
export const FURNACE_SMOKE: [number, number, number, number, number][] = [[24, 57, 22.5, 1.5, 0xd9dde2], [39, 52, 33, 0.9, 0xb9aaa0]];

const BF_IRON = 0x8c4630, BF_DARK = 0x3b3e44, BF_STEEL = 0x5d646c, BF_STOVE = 0xc2b59c, BF_PIPE = 0x9a5a3a, BF_YELLOW = 0xe0a020, BF_HOT = 0xff8a1e, BF_WHITE_HOT = 0xffd070;
const BF_SHELL: [number, number][] = [[0.86, 0], [0.9, 0.2], [1, 0.3], [0.98, 0.38], [0.64, 0.96], [0.6, 1], [0, 1]];
const BF_DOME: [number, number][] = [[1, 0], [0.94, 0.35], [0.75, 0.68], [0.42, 0.92], [0, 1]];
const BF_CATCHER: [number, number][] = [[0.16, 0], [1, 0.36], [1, 0.8], [0.3, 1], [0, 1]];

DRAW.blastFurnace = (_R, g, s) => {
  const y0 = LOT_TOP, FX = 39, FZ = 33;
  const rod = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, c: number, seg = 8) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz);
    // (The upright cylinder is tipped over z by the slope, then turned round y to the run's heading.)
    s.cyl((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, r, l, c, seg, 0, -Math.acos(dy / l), Math.atan2(-dz, dx));
  };
  const glow = (c: number, fn: (c: number) => void) => { s.aux.set(0, 0, -6); fn(c); s.aux.set(0, 0, -1); };
  // `deck` draws a round platform of radius `r` with its railing.
  const deck = (x: number, y: number, z: number, r: number) => {
    s.cyl(x, y, z, r, 0.3, BF_DARK, 14);
    s.tubeSeg(x, y + 1.15, z, r - 0.05, 0.12, BF_YELLOW, 14);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; s.box(x + Math.cos(a) * (r - 0.08), y + 0.6, z + Math.sin(a) * (r - 0.08), 0.1, 1.1, 0.1, BF_YELLOW); }
  };
  g.span(19, y0, 19, 59, y0 + 0.015, 50, 0x54504c);   // (This is the cinder underfoot.)

  // This draws the furnace, its columns, its platforms and the bustle main that feeds the tuyeres.
  s.lathe("bfShell", BF_SHELL, FX, y0, FZ, 6.2, 37, BF_IRON, 16);
  for (const f of [0.32, 0.46, 0.6, 0.74, 0.88]) s.tubeSeg(FX, y0 + 37 * f, FZ, 6.2 * (f < 0.38 ? 1 : 0.98 - (f - 0.38) * 0.59) + 0.09, 0.45, shade(BF_IRON, 0.7), 16);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.3; rod(FX + Math.cos(a) * 8.6, y0, FZ + Math.sin(a) * 8.6, FX + Math.cos(a) * 7.4, 14, FZ + Math.sin(a) * 7.4, 0.42, BF_DARK); }
  deck(FX, 14, FZ, 9); deck(FX, 23, FZ, 7); deck(FX, 31, FZ, 6); deck(FX, 37.3, FZ, 6);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, b = ((k + 1) / 12) * Math.PI * 2, R = 8;
    rod(FX + Math.cos(a) * R, 8.2, FZ + Math.sin(a) * R, FX + Math.cos(b) * R, 8.2, FZ + Math.sin(b) * R, 0.7, BF_PIPE);
    if (k % 2 === 0) { rod(FX + Math.cos(a) * R, 8, FZ + Math.sin(a) * R, FX + Math.cos(a) * 5.2, 4.6, FZ + Math.sin(a) * 5.2, 0.28, BF_STEEL, 6); glow(BF_HOT, (c) => s.box(FX + Math.cos(a) * 5.75, 4.5, FZ + Math.sin(a) * 5.75, 0.7, 0.7, 0.7, c, -a)); }
  }
  // At the top stands the hopper, inside four uptakes that meet under the bleeder.
  s.cyl(FX, 39.4, FZ, 1.9, 4.2, BF_DARK, 10); s.cone(FX, 43, FZ, 2.5, 3, BF_STEEL, 10, Math.PI);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { rod(FX + dx * 2.7, 36.5, FZ + dz * 2.7, FX + dx * 2.2, 47, FZ + dz * 2.2, 0.62, BF_PIPE); rod(FX + dx * 2.2, 47, FZ + dz * 2.2, FX, 50, FZ, 0.62, BF_PIPE); }
  s.cyl(FX, 50.5, FZ, 0.8, 3, BF_PIPE, 8); s.cyl(FX, 51.8, FZ, 1.05, 0.5, BF_DARK, 8);
  deck(FX, 46.6, FZ, 4);

  // The dust catcher stands on legs, and the downcomer falls to it.
  const CX = 24, CZ = 34;
  s.lathe("bfCatcher", BF_CATCHER, CX, 7, CZ, 4, 18, BF_PIPE, 14);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod(CX + dx * 3.2, y0, CZ + dz * 3.2, CX + dx * 2.7, 15, CZ + dz * 2.7, 0.3, BF_DARK, 6);
  rod(FX, 49.6, FZ, CX, 27.5, CZ, 1.15, BF_PIPE, 10); rod(CX, 27.9, CZ, CX, 24, CZ, 1.15, BF_PIPE, 10);

  // Three stoves stand along the east side, joined by the hot-blast main, which runs on to the furnace.
  for (const z of [23.5, 31, 38.5]) {
    s.cyl(54, y0 + 13.5, z, 2.9, 27, BF_STOVE, 14); s.lathe("bfDome", BF_DOME, 54, y0 + 27, z, 3.05, 3.4, shade(BF_STOVE, 0.86), 14);
    for (const y of [6, 13, 20, 26.8]) s.tubeSeg(54, y, z, 2.97, 0.35, shade(BF_STOVE, 0.62), 14);
    rod(51.4, 9, z, 48.6, 9, z, 0.6, BF_PIPE);
    s.span(53.4, 30.2, z - 0.6, 54.6, 31.6, z + 0.6, BF_DARK);
  }
  rod(48.4, 9, 21.5, 48.4, 9, 40.5, 0.95, BF_PIPE, 10); rod(48.4, 9, FZ, FX + 7.8, 8.4, FZ, 0.95, BF_PIPE, 10);
  s.span(51.6, 27.2, 21, 52.4, 27.4, 41, BF_DARK); s.span(51.6, 28.3, 21, 51.7, 28.45, 41, BF_YELLOW);   // (A walk with a rail crosses the stoves.)

  // The skip bridge climbs from the stockhouse at the back to the furnace's top on laced chords, with
  // a skip on its way up.
  {
    const bx = 41.5, z0 = 20, z1 = 30.6, yb = 2, yt = 43;
    for (const e of [-1.1, 1.1]) for (const d of [0, 2]) rod(bx + e, yb + d, z0 - 0.6, bx + e, yt + d, z1, 0.2, BF_DARK, 6);
    for (let k = 0; k < 14; k++) {
      const p = k / 14, q = (k + 1) / 14, at = (u: number): [number, number] => [yb + (yt - yb) * u, z0 - 0.6 + (z1 - z0 + 0.6) * u];
      const [ya, za] = at(p), [yc, zc] = at(q);
      for (const e of [-1.1, 1.1]) rod(bx + e, ya + (k % 2 ? 2 : 0), za, bx + e, yc + (k % 2 ? 0 : 2), zc, 0.12, BF_STEEL, 5);
    }
    s.boxR(bx, 26, 25.4, 1.7, 2.6, 1.5, BF_YELLOW, 0.24, 0, 0);
    s.span(33, y0, 18.4, 47.5, 7, 22.4, 0x7d3f2e); s.prism(40.25, 8, 20.4, 15, 2, 4.6, BF_DARK);
  }

  // The stack is banded at its top. A red light stands on its rim and on the furnace's, lit after
  // dark, each clear of the smoke that rises from the middle (FURNACE_SMOKE).
  s.lathe("bfStack", [[1, 0], [0.66, 1], [0, 1]], 24, y0, 22.5, 2.1, 56, 0x9a5240, 12);
  for (const [f, c] of [[0.97, 0xe8e4dc], [0.93, 0xb03a2e], [0.89, 0xe8e4dc]] as const) s.cyl(24, 56 * f, 22.5, 2.1 * (1 - 0.34 * f) + 0.08, 2.1, c, 12);
  glow(0xff2a1a, (c) => { s.box(24, y0 + 56.25, 23.8, 0.7, 0.7, 0.7, c); s.box(FX, 52.4, FZ + 0.85, 0.6, 0.8, 0.6, c); });

  // The cast house is a steel shed in front of the furnace with a vent along its ridge. Its wide
  // doorway stands open on the running iron, which comes out in a trough.
  {
    const x0 = 27, x1 = 49, z0 = 40.2, z1 = 48.6, h = 9.5, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, wall = 0x6f3527;
    s.span(x0, y0, z0, x1, h, z1 - 0.4, wall);
    s.span(x0, 7, z1 - 0.4, x1, h, z1, wall); s.span(x0, y0, z1 - 0.4, 31.5, 7, z1, wall); s.span(44.5, y0, z1 - 0.4, x1, 7, z1, wall);
    s.prism(mx, h + 1.5, mz, x1 - x0 + 1, 3, z1 - z0 + 1, BF_DARK); s.span(x0 + 3, h + 2.2, mz - 1, x1 - 3, h + 4, mz + 1, BF_STEEL); s.prism(mx, h + 4.5, mz, x1 - x0 - 5, 1, 2.8, BF_DARK);
    for (let x = x0 + 1.5; x < x1; x += 3) if (x < 31 || x > 45) s.span(x - 0.12, y0, z1, x + 0.12, h, z1 + 0.1, shade(wall, 0.7));
    s.span(31.5, y0, z1 - 0.39, 44.5, 7, z1 - 0.33, 0x241410);
    glow(0x9a3208, (c) => s.span(33.2, y0 + 0.2, z1 - 0.33, 42.8, 3.6, z1 - 0.29, c));
    glow(BF_HOT, (c) => s.span(35, y0 + 0.2, z1 - 0.29, 41, 2.4, z1 - 0.25, c));
    glow(BF_WHITE_HOT, (c) => { s.span(36.6, y0 + 0.2, z1 - 0.25, 39.4, 1.3, z1 - 0.2, c); s.span(37.4, y0 + 0.02, z1 - 0.3, 38.6, y0 + 0.14, 50, c); });
    glow(BF_HOT, (c) => { for (let x = x0 + 4; x < x1 - 4; x += 2.4) s.span(x, h + 2.7, mz + 1, x + 1.4, h + 3.5, mz + 1.05, c); });
    const uv = DC.takeSlot ? DC.takeSlot(`${DC.plan.name.toUpperCase()} IRON`, { bg: "#23262b", fg: "#f2e6c8", logo: false }) : null;
    if (uv) { s.span(mx - 8.2, 7.2, z1, mx + 8.2, 9.3, z1 + 0.12, 0x23262b); DC.quads.push({ x: mx, y: 8.25, z: z1 + 0.16, w: 16, h: 2, rotY: faceYaw(0, 1), ...uv }); }
  }

  // Floodlights stand round the platforms and by the stoves, lit after dark.
  s.aux.set(0, 0, -2);
  for (const [y, r] of [[14, 9], [23, 7], [31, 6], [37.3, 6], [46.6, 4]]) for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.8; s.box(FX + Math.cos(a) * r, y + 1.5, FZ + Math.sin(a) * r, 0.45, 0.45, 0.45, 0xfff0c8); }
  for (const z of [23.5, 31, 38.5]) s.box(51.5, 28.8, z, 0.45, 0.45, 0.45, 0xfff0c8);
  s.aux.set(0, 0, -1);
};
