// This file builds the sketch city's printing works (facilities.ts printingWorks), a dock site on one
// block of the town (CityPlan.worksBlock), drawn for line as the rest of the town is. The truck
// backs into a dock under the press hall, and the rest of the works stands beside it so it reads
// from the street, left to right as the truck pulls up:
//   the press hall rises over the dock in brick, its gable to the street with a round window, its
//   name on a black board under it, tall arched windows over the dock doors;
//   the press room beside it is glazed across its front, and through the glass the rotary press
//   runs: its feed roll unwinding, the paper web over and under five turning cylinders, printed
//   panels running along it, sheets sliding out onto the delivery pile;
//   in front of it, printed sheets hang drying on two lines and swing in the air, and paper rolls
//   stand stacked along the pavement;
//   the chimney behind smokes in scribbles.
// Positions are in the site's frame (facilities.ts: `a` along the frontage, `n` in from the
// pavement's back, y up), so the chunk draws the still parts (buildPrintingWorksStatic, printDock)
// and PrintingWorksFx the moving ones (in the world) from one layout. Every point goes through the
// frame's own map (F.P), which may be mirrored; a box's fill needs only the frame's turn.
// Everything beside the hall stays at a >= 32.8, clear of the truck yard and the truck's swing in.
import type { SkPen } from "../../../src/city-sketch/sketch-buildings-town.ts";
import type { PrintingWorksDesign, PwFrame, PwP3 } from "../../../src/city-sketch/sketch-landmark-printing-works.ts";
import { PW, pwAt, pwCircle, pwRoll, pwSeg } from "../../../src/city-sketch/sketch-landmark-printing-works.ts";
import { SK_INK, SK_PAPER } from "../../../src/city-sketch/sketch-style.ts";
import type { DockLayout } from "../../../src/facilities.ts";
import { Batch } from "../../../src/geom.ts";
import { InkBatch, skHash } from "../../../src/sketch.ts";
import { skWaterTower } from "./sketch-buildings-town.ts";

const pwRot = (F: PwFrame) => Math.atan2(-F.al[1], F.al[0]);
// The world vector of a step (da, dy, dn) in the frame.
const pwVec = (F: PwFrame, da: number, dy: number, dn: number): PwP3 => [F.al[0] * da + F.inn[0] * dn, dy, F.al[1] * da + F.inn[1] * dn];
// A paper box from (a0, n0) to (a1, n1), y0 to y1, square to the frame: its edges inked, its
// upright faces turned from the light (L, in the drawing's frame) hatched.
function pwBox(s: Batch, k: InkBatch, F: PwFrame, L: number[] | null, a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, over = 0.2) {
  const [x, z] = F.P((a0 + a1) / 2, (n0 + n1) / 2);
  s.box(x, (y0 + y1) / 2, z, a1 - a0, y1 - y0, n1 - n0, SK_PAPER, pwRot(F));
  for (const y of [y0, y1]) for (const n of [n0, n1]) pwSeg(k, F, a0, y, n, a1, y, n, over);
  for (const a of [a0, a1]) for (const n of [n0, n1]) pwSeg(k, F, a, y0, n, a, y1, n, over);
  for (const a of [a0, a1]) for (const y of [y0, y1]) pwSeg(k, F, a, y, n0, a, y, n1, over);
  if (!L) return;
  const faces: [number, number, number, number, number, number][] = [[a0, n0, a1, n0, 0, -1], [a1, n0, a1, n1, 1, 0], [a1, n1, a0, n1, 0, 1], [a0, n1, a0, n0, -1, 0]];
  for (const [fa, fn, ga, gn, na, nn] of faces) {
    const nv = pwVec(F, na, 0, nn), d = nv[0] * L[0] + nv[2] * L[2];
    if (d > 0.05) continue;
    const o = pwAt(F, fa + na * 0.02, fn + nn * 0.02, y0), u = pwVec(F, ga - fa, 0, gn - fn);
    k.hatch(o, u, [0, y1 - y0, 0], nn === -1 ? 0.6 : 0.42, 1, nn === -1 ? 0.35 : 0.08);
  }
}
// The still parts, in frame F, for the site laid out as L, with pen p (its light): the hall with
// its gable, the press room's shell and glass and the press's frame, the drying lines' posts, the
// stacked rolls and the chimney. Returns the hall's walls' top.
export function buildPrintingWorksStatic(p: SkPen, F: PwFrame, L: DockLayout): number {
  const s = p.s, k = p.k, Lt = p.L, Y0 = PW.y0, top = PW.hallTop, a0 = L.a0, a1 = L.a1, n0 = L.wall, n1 = PW.back, am = (a0 + a1) / 2;
  // The hall, and its roof: the ridge along n, its gable to the street.
  pwBox(s, k, F, Lt, a0, a1, Y0, top, n0, n1, 0.3);
  const ridge = top + PW.gable, ov = 0.4;
  for (const n of [n0 - ov, n1 + ov]) { const A = pwAt(F, a0 - ov, n, top - 0.2), B = pwAt(F, a1 + ov, n, top - 0.2), C = pwAt(F, am, n, ridge); s.tri(...A, ...B, ...C, SK_PAPER); s.tri(...A, ...C, ...B, SK_PAPER); k.poly([A, C, B], false, 0.15); }
  for (const [ea, sgn] of [[a0 - ov, -1], [a1 + ov, 1]] as const) {
    const A = pwAt(F, ea, n0 - ov, top - 0.2), B = pwAt(F, ea, n1 + ov, top - 0.2), C = pwAt(F, am, n1 + ov, ridge), D = pwAt(F, am, n0 - ov, ridge);
    s.tri(...A, ...B, ...C, SK_PAPER); s.tri(...A, ...C, ...D, SK_PAPER); s.tri(...A, ...C, ...B, SK_PAPER); s.tri(...A, ...D, ...C, SK_PAPER);
    k.seg(A[0], A[1], A[2], B[0], B[1], B[2], 0.2);
    // (The slope turned from the light hatched down its fall; the other ticked with slates.)
    const nv = pwVec(F, sgn * PW.gable, ridge - top + 1.5, 0), lit = (nv[0] * Lt[0] + nv[1] * Lt[1] + nv[2] * Lt[2]) / Math.hypot(nv[0], nv[1], nv[2]);
    if (lit < 0.3) k.hatch(A, pwVec(F, 0, 0, n1 - n0 + 2 * ov), [D[0] - A[0], D[1] - A[1], D[2] - A[2]], 0.45, 1, 0.1);
    else for (let t = 0.2; t < 0.9; t += 0.2) for (let n = n0 + 0.5 + skHash(t, ea) * 1.2; n < n1 - 0.5; n += 1.4) pwSeg(k, F, ea + (am - ea) * t, top - 0.2 + (ridge - top + 0.2) * t, n, ea + (am - ea) * t, top - 0.2 + (ridge - top + 0.2) * t, n + 0.5);
  }
  pwSeg(k, F, am, ridge, n0 - ov, am, ridge, n1 + ov, 0.3);
  // The gable's round window, its bars crossed; arched windows over the dock doors; the board's
  // place is left for the chunk (its name, from the sign atlas); pilasters at the corners.
  const fz = n0 - 0.03, gz = n0 - ov - 0.03, gy = top + PW.gable * 0.42;
  pwCircle(k, F, am, gy, gz, 0.9, 18); pwCircle(k, F, am, gy, gz, 0.7, 18);
  pwSeg(k, F, am - 0.7, gy, gz, am + 0.7, gy, gz); pwSeg(k, F, am, gy - 0.7, gz, am, gy + 0.7, gz);
  const nw = 4, ww = 1.6;
  for (let i = 0; i < nw; i++) {
    const c = a0 + (i + 0.5) * (a1 - a0) / nw, y = 5.4, h = 3.2, r = ww / 2, pts: number[][] = [];
    pwSeg(k, F, c - r, y, fz, c - r, y + h - r, fz); pwSeg(k, F, c + r, y, fz, c + r, y + h - r, fz); pwSeg(k, F, c - r - 0.15, y - 0.1, fz - 0.03, c + r + 0.15, y - 0.1, fz - 0.03, 0.03);
    for (let j = 0; j <= 8; j++) { const t = Math.PI * j / 8; pts.push(pwAt(F, c + Math.cos(t) * r, fz, y + h - r + Math.sin(t) * r)); }
    k.poly(pts); pwSeg(k, F, c, y, fz, c, y + h, fz);
    pwSeg(k, F, c + 0.1, y + h - 0.6, fz, c + 0.45, y + h - 1.0, fz);
  }
  for (const a of [a0 + 0.35, a1 - 0.35]) for (const d of [-0.2, 0.2]) pwSeg(k, F, a + d, Y0, fz - 0.02, a + d, top - 0.3, fz - 0.02);
  for (let b = 0; b < 4; b++) { const ba = a0 + 1 + skHash(b, a0) * (a1 - a0 - 3), by = 5 + skHash(a1, b) * 4; for (let r = 0; r < 3; r++) pwSeg(k, F, ba + (r % 2) * 0.2, by + r * 0.16, fz, ba + (r % 2) * 0.2 + 0.32, by + r * 0.16, fz); }

  // The press room: back, ends and roof (its front is glass), the glass's bars, a parapet with the
  // room's name squiggled on it, a water tower on its roof.
  const R = PW.room;
  pwBox(s, k, F, Lt, R.a0, R.a1, Y0, R.top, R.n1 - 0.3, R.n1, 0.15);
  pwBox(s, k, F, Lt, R.a0, R.a0 + 0.3, Y0, R.top, R.n0, R.n1, 0.15);
  pwBox(s, k, F, Lt, R.a1 - 0.3, R.a1, Y0, R.top, R.n0, R.n1, 0.15);
  pwBox(s, k, F, null, R.a0, R.a1, R.top, R.top + 0.3, R.n0, R.n1, 0.15);
  pwBox(s, k, F, null, R.a0, R.a1, R.top - 0.9, R.top, R.n0, R.n0 + 0.25, 0.15);
  for (let a = R.a0 + 2.4; a < R.a1 - 0.3; a += 2.4) pwSeg(k, F, a, Y0, R.n0 - 0.02, a, R.top - 0.9, R.n0 - 0.02);
  for (const y of [5.6]) pwSeg(k, F, R.a0, y, R.n0 - 0.02, R.a1, y, R.n0 - 0.02, 0.05);
  for (const ga of [34.4, 40.4, 45.2]) { pwSeg(k, F, ga, 6.2, R.n0 - 0.03, ga + 0.5, 5.6, R.n0 - 0.03); pwSeg(k, F, ga + 0.3, 6.35, R.n0 - 0.03, ga + 0.9, 5.7, R.n0 - 0.03); }
  { const q = pwAt(F, R.a0 + 1.5, R.n0 - 0.03, R.top - 0.7), e = pwVec(F, 1, 0, 0); let a = 0, j = 0, px = q[0], py = q[1] + 0.03, pz = q[2]; const len = R.a1 - R.a0 - 3;
    while (a < len) { const r = skHash(j, R.a0), w = 0.14 + skHash(R.a1, j) * 0.08, tall = r < 0.3 ? 0.5 : 0.28; const mx = q[0] + e[0] * (a + w * 0.4), mz = q[2] + e[2] * (a + w * 0.4), ex = q[0] + e[0] * (a + w), ez = q[2] + e[2] * (a + w); k.seg(px, py, pz, mx, q[1] + tall, mz); k.seg(mx, q[1] + tall, mz, ex, q[1] + 0.05, ez); px = ex; py = q[1] + 0.05; pz = ez; a += w; j++; if (r > 0.85) { a += 0.3; px = q[0] + e[0] * a; pz = q[2] + e[2] * a; } } }
  { const [x, z] = F.P(R.a1 - 3.5, (R.n0 + R.n1) / 2 + 2); skWaterTower(p, x, R.top + 0.3, z); }
  // The press's frame: its back plate with its bolts, its front legs and top rail, the feed roll's
  // stand, the delivery table and its pile.
  const [pn0, pn1] = PW.pressN;
  pwBox(s, k, F, null, 35.0, 48.6, Y0, 6.0, pn1 + 0.4, pn1 + 0.7, 0.1);
  for (const [ra, ry] of PW.rollers) pwCircle(k, F, ra, ry, pn1 + 0.38, 0.25, 8);
  for (const a of [35.2, 41.9, 48.4]) pwBox(s, k, F, null, a - 0.15, a + 0.15, Y0, 5.7, pn0 - 0.5, pn0 - 0.2, 0.05);
  pwBox(s, k, F, null, 35.0, 48.6, 5.7, 6.0, pn0 - 0.55, pn0 - 0.15, 0.1);
  const Fd = PW.feed;
  for (const n of [pn0 - 0.3, pn1 + 0.2]) { pwSeg(k, F, Fd.a - 0.9, Y0, n, Fd.a, Fd.y, n); pwSeg(k, F, Fd.a + 0.9, Y0, n, Fd.a, Fd.y, n); }
  pwBox(s, k, F, null, PW.pile.a0, PW.pile.a1, Y0, PW.pile.y, pn0, pn1, 0.05);
  pwBox(s, k, F, null, PW.pile.a0 + 0.1, PW.pile.a1 - 0.1, PW.pile.y, PW.pile.y + 0.35, pn0 + 0.3, pn1 - 0.3, 0.03);
  // The drying lines' posts and wires (their sheets are PrintingWorksFx's).
  const D = PW.lines;
  for (const a of [D.a0, D.a1]) { const [x, z] = F.P(a, D.n); s.cyl(x, (Y0 + D.y + 0.3) / 2, z, 0.07, D.y + 0.3 - Y0, SK_PAPER, 5); pwSeg(k, F, a - 0.07, Y0, D.n, a - 0.07, D.y + 0.3, D.n); pwSeg(k, F, a + 0.07, Y0, D.n, a + 0.07, D.y + 0.3, D.n); pwSeg(k, F, a - 0.4, D.y + 0.3, D.n, a + 0.4, D.y + 0.3, D.n); }
  for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6, sag = (t: number) => -0.25 * Math.sin(Math.PI * t); pwSeg(k, F, D.a0 + (D.a1 - D.a0) * t0, D.y + sag(t0), D.n, D.a0 + (D.a1 - D.a0) * t1, D.y + sag(t1), D.n); }
  // The paper rolls, stacked on their sides in rows along the pavement, their ends spiralled.
  const Rl = PW.rolls;
  Rl.rows.forEach((cnt, row) => { for (let i = 0; i < cnt; i++) pwRoll(s, k, F, Rl.a0 + row * Rl.r + i * 2 * Rl.r * 1.05, Y0 + Rl.r + row * Rl.r * 1.72, Rl.n, Rl.n + Rl.len, Rl.r, true); });
  // The chimney: square, banded at its head, its cap solid ink, brick ticked up its shaft.
  const Ch = PW.chimney;
  pwBox(s, k, F, Lt, Ch.a - Ch.half, Ch.a + Ch.half, Y0, Ch.h, Ch.n - Ch.half, Ch.n + Ch.half, 0.3);
  pwBox(s, k, F, null, Ch.a - Ch.half - 0.2, Ch.a + Ch.half + 0.2, Ch.h - 1.4, Ch.h - 0.9, Ch.n - Ch.half - 0.2, Ch.n + Ch.half + 0.2, 0.05);
  { const [x, z] = F.P(Ch.a, Ch.n); s.box(x, Ch.h + 0.15, z, Ch.half * 2, 0.3, Ch.half * 2, SK_INK, pwRot(F)); }
  for (let y = 9; y < Ch.h - 2; y += 2.6) pwSeg(k, F, Ch.a - 0.5 + skHash(y, 1) * 0.6, y, Ch.n - Ch.half - 0.02, Ch.a - 0.1 + skHash(y, 1) * 0.6, y, Ch.n - Ch.half - 0.02);
  return top;
}
// The works' dock (in place of a modern dock's: docksite.ts buildDockSite), drawn for line: the stone
// platform with its joints, each bay's doors under a lintel (planked when shut, dark when open),
// bumpers, a gooseneck lamp over each bay (lit at night: where each lamp's light comes from goes
// into `lamps`), and steps up for each used bay at `flights`.
export function printDock(s: Batch, k: InkBatch, F: PwFrame, L: DockLayout, P: number, doorH: number, open: boolean[], flights: number[], lamps: number[]) {
  const bw = L.bays.length > 1 ? L.bays[1] - L.bays[0] : L.a1 - L.a0, dw = bw * 0.41, W = L.wall, E = L.edge;
  pwBox(s, k, F, null, L.a0, L.a1, 0, P, E, W - 0.02, 0.15);
  for (let a = L.a0 + 1.2; a < L.a1 - 0.5; a += 1.2) pwSeg(k, F, a, 0.05, E - 0.02, a, P - 0.05, E - 0.02);
  L.bays.forEach((b, i) => {
    const fz = W - 0.06;
    pwSeg(k, F, b - dw - 0.3, P + doorH + 0.15, fz, b + dw + 0.3, P + doorH + 0.15, fz, 0.1);
    for (const d of [-dw, dw]) pwSeg(k, F, b + d, P, fz, b + d, P + doorH, fz);
    const [x, z] = F.P(b, W - 0.05);
    if (open[i]) s.box(x, P + doorH / 2, z, 2 * dw, doorH, 0.04, SK_INK, pwRot(F));
    else {
      for (let a = b - dw + 0.35; a < b + dw - 0.1; a += 0.35) pwSeg(k, F, a, P + 0.05, fz - 0.01, a, P + doorH - 0.05, fz - 0.01);
      pwSeg(k, F, b, P, fz - 0.02, b, P + doorH, fz - 0.02);
    }
    for (const d of [-1.0, 1.0]) pwBox(s, k, F, null, b + d - 0.14, b + d + 0.14, 0.6, 1.1, E - 0.14, E, 0.02);
    // The lamp: a gooseneck out from the wall over the bay, its shade a cone.
    const ly = P + doorH + 0.8, pts: number[][] = [];
    for (let j = 0; j <= 6; j++) { const t = j / 6; pts.push(pwAt(F, b + dw * 0.6, W - 0.9 * Math.sin(t * Math.PI / 2), ly + 0.5 * Math.sin(t * Math.PI))); }
    k.poly(pts);
    const lp = pwAt(F, b + dw * 0.6, W - 0.9, ly - 0.05);
    s.cone(lp[0], lp[1], lp[2], 0.25, 0.25, SK_PAPER, 6); k.seg(lp[0] - 0.25, lp[1] - 0.12, lp[2], lp[0] + 0.25, lp[1] - 0.12, lp[2]);
    lamps.push(lp[0], lp[1] - 0.2, lp[2]);
  });
  for (const aS of flights) {
    for (let j = 0; j < 5; j++) {
      const y = (j + 1) * P / 5, n0 = E - 2.6 + j * 0.52;
      pwBox(s, k, F, null, aS - 0.55, aS + 0.55, 0, y, n0, E, 0.02);
    }
    const ra = aS + (aS < (L.a0 + L.a1) / 2 ? -1 : 1) * 0.6;
    pwSeg(k, F, ra, 1.0, E - 2.5, ra, P + 1.0, E - 0.1); pwSeg(k, F, ra, 0, E - 2.5, ra, 1.0, E - 2.5); pwSeg(k, F, ra, 0, E - 0.1, ra, P + 1.0, E - 0.1);
  }
}

// ---- the moving parts --------------------------------------------------------------------------
export const PRINTING_WORKS_SET: PrintingWorksDesign = { still: buildPrintingWorksStatic, dock: printDock };
