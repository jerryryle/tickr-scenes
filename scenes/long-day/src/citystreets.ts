// The streets and junctions' paving, markings and furniture, and the plaza (city.ts draws them in
// each chunk).
import { hash2, pick, range } from "./rng.ts";
import { Batch, PLACED } from "./geom.ts";
import { skMedian, skStreetLines } from "./city-sketch/sketch-street.ts";
import { place } from "./contents.ts";
import { vicMonument } from "./city-victorian/victorian-buildings-town.ts";
import { vicBench, vicLamp } from "./city-victorian/victorian-street.ts";
import { storyLamp, storyFountain, SB } from "./city-storybook/storybook-buildings-town.ts";
import { PAVE_CONCRETE } from "./paving.ts";
import { storyBench, storyTwinLamp } from "./city-storybook/storybook-street.ts";
import { carKindAt, carPaintAt, parkedCar } from "./cars.ts";
import type { CarKind } from "./cars.ts";
import { STOP_BACK } from "./route.ts";
import { FW_STREET_COLS, freewayStreetBent } from "./freeway.ts";
import { keepClear, DC, EL_COLUMNS, ELEVATED_Y, elevatedBent, parkedObstacle, PAVEMENT, pavementObstacle, PK, streetFurniture } from "./decor.ts";
import type { FurnitureItem } from "./decor.ts";
import { STREET, KERB, CURB_H } from "./grid.ts";
import { inPoly, polyDist } from "./citygraph.ts";
import { C, CS } from "./palette.ts";
import type { Rand } from "./rng.ts";
import { shade } from "./shapes.ts";
import { CityPlan } from "./cityplan.ts";
import type { District } from "./cityplan.ts";
import { cityTree, cm2, plantTree, popupLamp, roadTag, walkTag } from "./citykit.ts";
import type { Frontage } from "./citykit.ts";

// ---- streets --------------------------------------------------------------------------------
// One street segment of the chunk: axis 0 runs east-west (x in [18, 60), z in [0, 18)), axis 1
// north-south (z in [18, 60), x in [0, 18)). `along`/`across` are the segment's own coordinates.
// `loAl`/`hiAl`: each side's frontage a to this segment's along; [a0, a1]: the segment between the
// intersections' mouths; `feat`: an elevated line or the freeway overhead (their bents), and where
// the freeway's off-ramp crosses the sidewalk.
// A town's plaza over a whole block (poly, local): a fountain in the middle (a stone basin, water,
// a tiered spire), a ring of trees round it, benches facing it between them, a streetlight at each
// quarter; all clear of the block's edge.
export function buildPlaza(g: Batch, s: Batch, poly: [number, number][], rnd: Rand) {
  let A = 0, cx = 0, cz = 0;
  for (let k = 0; k < poly.length; k++) { const [x0, z0] = poly[k], [x1, z1] = poly[(k + 1) % poly.length], w = x0 * z1 - x1 * z0; A += w; cx += (x0 + x1) * w; cz += (z0 + z1) * w; }
  cx /= 3 * A; cz /= 3 * A;
  const room = polyDist(poly, cx, cz), R = Math.min(5, room * 0.25), y = CURB_H;
  // (A border of darker paving round the fountain, its basin, water, and the spire's tiers. The
  // Victorian city's square has a statue or a drinking fountain in iron railings instead.)
  g.cyl(cx, y + 0.01, cz, R + 2.2, 0.02, shade(CS.pavers, 0.85), 24);
  if (CS.victorian) vicMonument(s, cx, y, cz, R, rnd);
  else if (CS.storybook) storyFountain(s, cx, y, cz, R);
  else {
    s.cyl(cx, y + 0.3, cz, R, 0.6, 0xbab2a2, 24);
    s.cyl(cx, y + 0.55, cz, R - 0.35, 0.06, 0x4a7fa8, 24);
    s.cyl(cx, y + 1.0, cz, 0.45, 1.6, 0xbab2a2, 10);
    s.cyl(cx, y + 1.85, cz, 1.4, 0.18, 0xbab2a2, 16);
    s.cyl(cx, y + 2.3, cz, 0.25, 0.9, 0xbab2a2, 8);
    s.cyl(cx, y + 2.8, cz, 0.7, 0.12, 0xbab2a2, 12);
  }
  // (The ring of trees, as many as fit clear of the edge; a bench between each two, facing in.)
  const rr = Math.min(room - 3, R + 7.5), n = Math.max(4, Math.min(10, Math.floor(rr * Math.PI * 2 / 7)));
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
    if (inPoly(poly, x, z) && polyDist(poly, x, z) > 2.5) { g.cyl(x, y + 0.01, z, 1.1, 0.02, 0x5a4a3a, 10); cityTree(s, x, y, z, range(rnd, 6, 8), range(rnd, 1.8, 2.4), pick(rnd, CS.trees.greens), rnd); }
    const b = a + Math.PI / n, bx = cx + Math.cos(b) * (rr - 1.5), bz = cz + Math.sin(b) * (rr - 1.5);
    if (!inPoly(poly, bx, bz) || polyDist(poly, bx, bz) < 2) continue;
    const ux = Math.cos(b), uz = Math.sin(b), tx = -uz, tz = ux;   // (out from the fountain, and along the bench)
    // (The storybook city's is its curl-backed bench: storybook-street.ts.)
    if (CS.storybook) { storyBench(s, bx - ux * 0.82, bz - uz * 0.82, ux, uz, y); pavementObstacle(bx, bz, 1.0, PK.bench); continue; }
    for (const [w, h, d, up] of [[1.8, 0.08, 0.45, 0.45], [1.8, 0.4, 0.08, 0.7]] as const) {
      const ox = up > 0.6 ? ux * 0.22 : 0, oz = up > 0.6 ? uz * 0.22 : 0;
      s.box(bx + ox, y + up, bz + oz, w, h, d, 0x7a5a3a, Math.atan2(-tz, tx));
    }
    pavementObstacle(bx, bz, 1.0, PK.bench);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * Math.PI / 2, x = cx + Math.cos(a) * (rr + 3), z = cz + Math.sin(a) * (rr + 3);
    if (!inPoly(poly, x, z) || polyDist(poly, x, z) < 1.5) continue;
    pavementObstacle(x, z, 0.15, PK.lamp);
    // (The Victorian city's is a gas lamp: victorian-street.ts.)
    if (CS.victorian) { const l = vicLamp(s, x, z, cx, cz, y); DC.lampSites.push(l[0], l[1], l[2]); continue; }
    if (CS.storybook) { const l = storyLamp(s, x, z, x + (cx - x) / (rr + 3) * 1.5, z + (cz - z) / (rr + 3) * 1.5, y); DC.lampSites.push(l[0], l[1], l[2]); continue; }
    if (CS.popup) { popupLamp(x, z, y); continue; }
    s.cyl(x, y + 2.2, z, 0.08, 4.4, C.pole, 6); s.aux.set(0, 0, -2); s.cyl(x, y + 4.5, z, 0.28, 0.4, C.lampHead, 8); s.aux.set(0, 0, -1);
    DC.lampSites.push(x, y + 4.4, z);
  }
}
// A one-way street's markings (driven +along: its traffic in the forward half, to the right): a
// solid edge line down the middle and a dashed line between its two lanes; and in the other half a
// green bike lane beside the traffic, and by the kerb a loading lane of 6.5 m bays, some with a
// van or car parked in them, every third a loading zone (yellow kerb), all clear of the corners.
export type BoxFn = (b: Batch, al: number, y: number, ac: number, lal: number, h: number, lac: number, color: number) => void;
// The storybook city's has only a row of polka dots in the edge line's place (polkaDots).
export function oneWayMarkings(g: Batch, s: Batch, box: BoxFn, axis: 0 | 1, a0: number, a1: number, salt: number) {
  const cl = STREET / 2, sg = axis === 0 ? 1 : -1, M = 0.012, MH = 0.02, len = a1 - a0, mid = (a0 + a1) / 2;
  if (CS.storybook) { polkaDots(g, axis, a0, a1, cl + sg * 0.1, M); return; }
  box(g, mid, M, cl + sg * 0.1, len - 8, MH, 0.12, C.white);
  for (let p = a0 + 6; p + 3 <= a1 - 6; p += 9) box(g, p + 1.5, M, cl + sg * 3, 3, MH, 0.12, C.white);
  // (The bike lane: green, edged white on its kerb side.)
  box(g, mid, M * 0.6, cl - sg * 1.0, len - 8, MH * 0.6, 1.6, 0x3d7a52);
  box(g, mid, M, cl - sg * 1.9, len - 8, MH, 0.12, C.white);
  // (The loading lane: its bays between 12 m clear of either end.)
  const lane = cl - sg * 4.6, kerb = cl - sg * 5.9, b0 = a0 + 12, n = Math.floor((a1 - 12 - b0) / 6.5);
  for (let i = 0; i <= n; i++) box(g, b0 + i * 6.5, M, lane, 0.12, MH, 2.2, C.white);
  for (let i = 0; i < n; i++) {
    const p = b0 + (i + 0.5) * 6.5, r = hash2(Math.round(p * 10), salt, (0x10ad + DC.plan.dressing) | 0, Math.round(a0));
    if (i % 3 === 1) box(g, p, CURB_H + 0.01, kerb + sg * 0.05, 6.3, 0.02, 0.1, C.yellow);
    if (r < 0.55 && !CS.storybook && !CS.victorian) {   // (the storybook city has none: it has only its own vehicles, storyvehicles.ts)
      // (Parked facing the traffic's way: +along.)
      const kind: CarKind = i % 3 === 1 ? "van" : carKindAt(r * 7 % 1, false), [x, z] = axis === 0 ? [p, lane] : [lane, p];
      parkedCar(s, kind, x, 0.005, z, axis === 0 ? 0 : -Math.PI / 2, carPaintAt(r));
      // (For a driver's walk across the street to go round, the far kerb's: its footprint, a little over.)
      const hl = kind === "van" ? 2.6 : 2.3, hw = 1.0;
      if (axis === 0) parkedObstacle(x - hl, z - hw, x + hl, z + hw); else parkedObstacle(x - hw, z - hl, x + hw, z + hl);
    }
  }
}
// A flat dot on the ground at (x, y, z), r across: a hexagon of six triangles, which is all a dot
// needs from above, turned by `spin`.
export function dot(g: Batch, x: number, y: number, z: number, r: number, spin: number, c: number) {
  for (let i = 0; i < 6; i++) {
    const b0 = spin * 0.37 + i * Math.PI / 3, b1 = b0 + Math.PI / 3;
    g.tri(x, y, z, x + Math.cos(b1) * r, y, z + Math.sin(b1) * r, x + Math.cos(b0) * r, y, z + Math.sin(b0) * r, c);
  }
}
// The storybook city's centre line, a row of polka dots, pink and gold by turns, along the street's
// frame from a0 to a1 at `ac` across.
export function polkaDots(g: Batch, axis: 0 | 1, a0: number, a1: number, ac: number, M: number) {
  for (let p = a0 + 4.5, k = 0; p < a1 - 4; p += 2.2, k++) dot(g, axis === 0 ? p : ac, M + 0.004, axis === 0 ? ac : p, 0.3, p, k % 2 ? SB.mustard : C.yellow);
}
export function buildStreet(g: Batch, s: Batch, axis: 0 | 1, district: District, rnd: Rand, loF: Frontage, hiF: Frontage,
  loAl: (a: number) => number, hiAl: (a: number) => number, a0: number, a1: number, feat: { el: boolean; fw: boolean; icClear: [number, number] | null; oneway?: boolean; ring?: boolean; loading?: (number | null)[]; median?: boolean; wet?: boolean[]; salt?: number; posts?: { right: boolean; s: number; r: number }[]; furniture?: [FurnitureItem[], FurnitureItem[]] | null }) {
  const box = (b: Batch, al: number, y: number, ac: number, lal: number, h: number, lac: number, color: number) =>
    axis === 0 ? b.box(al, y, ac, lal, h, lac, color) : b.box(ac, y, al, lac, h, lal, color);
  const len = a1 - a0, mid = (a0 + a1) / 2, cl = STREET / 2;
  // A flat quad on the ground batch, from u0 to u1 along and v0 to v1 across, at height y.
  const flat = (u0: number, u1: number, v0: number, v1: number, y: number, color: number) => {
    const P = (u: number, v: number): [number, number] => axis === 0 ? [u, v] : [v, u];
    const [ax, az] = P(u0, v0), [bx, bz] = P(u1, v0), [cx, cz] = P(u1, v1), [dx, dz] = P(u0, v1);
    g.tri(ax, y, az, bx, y, bz, cx, y, cz, color); g.tri(ax, y, az, cx, y, cz, dx, y, dz, color);
  };
  // The street's asphalt (kerb to kerb, and under the sidewalks). The Victorian city's is granite
  // setts (C.asphalt their middle tone), laid in courses across the road (the stones themselves
  // drawn by the ground's shader: victorian-street.ts applySetts), with a channel of flat granite
  // along each kerb.
  // (aux.xy: the way along the street in the world, through the frames it is drawn in.)
  const fr = PLACED.frames.reduce((t, f) => t + f.rot, 0), sAlong = [axis ? Math.sin(fr) : Math.cos(fr), axis ? Math.cos(fr) : -Math.sin(fr)];
  // The storybook city's is candy cobbles (storybook-street.ts applyCandyPaving), and a modern
  // city's asphalt has its wear, patches and cracks drawn the same way (paving.ts applyModernPaving).
  g.aux.set(sAlong[0], sAlong[1], roadTag());
  box(g, mid, -0.05, cl, len, 0.1, STREET, C.asphalt);
  g.aux.set(0, 0, -1);
  if (CS.victorian) for (const v of [KERB, STREET - KERB - 0.4]) flat(a0, a1, v, v + 0.4, 0.004, shade(C.curb, 0.82));
  // The frontages in this segment's `along` coordinate.
  const alOf = (f: Frontage) => (f === loF ? loAl : hiAl);
  const drive = (f: Frontage): [number, number] | null => {
    if (!f.drive) return null;
    const p = alOf(f)(f.drive[0]), q = alOf(f)(f.drive[1]);
    return [Math.max(a0, Math.min(p, q)), Math.min(a1, Math.max(p, q))];
  };
  const loD = drive(loF), hiD = drive(hiF);
  const clear = (f: Frontage): [number, number] | null => {
    if (!f.clear) return null;
    const p = alOf(f)(f.clear[0]), q = alOf(f)(f.clear[1]);
    return [Math.min(p, q), Math.max(p, q)];
  };
  const loC = clear(loF), hiC = clear(hiF);
  const loS = loF.sign !== null ? loAl(loF.sign) : null, hiS = hiF.sign !== null ? hiAl(hiF.sign) : null;
  // (For tools/clearstops.ts: where nothing may be moved to, each side's driveway, the stretch it
  // keeps clear and its sign, where its furniture stands.)
  if (PAVEMENT.keep) for (const [ac, d, c, sg] of [[KERB - 0.7, loD, loC, loS], [STREET - KERB + 0.7, hiD, hiC, hiS]] as const) {
    const mark = (p: number, r: number) => (axis === 0 ? keepClear(p, ac, r) : keepClear(ac, p, r));
    for (const R of [d, c]) if (R) for (let p = R[0]; p <= R[1] + 1e-6; p += 0.5) mark(p, 0.6);
    if (sg !== null) mark(sg, 1.4);
  }
  const inDrive = (d: [number, number] | null, p: number, m: number) => !!d && p > d[0] - m && p < d[1] + m;
  // Sidewalks with a pale kerb edge on the road side; a dock driveway drops to road level.
  for (const [lo, hi, edge, d] of [[0, KERB, KERB - 0.25, loD], [STREET - KERB, STREET, STREET - KERB, hiD]] as const) {
    const parts: [number, number][] = d ? [[a0, d[0]], [d[1], a1]] : [[a0, a1]];
    for (const [p0, p1] of parts) {
      if (p1 - p0 < 0.05) continue;
      // (York stone flags: victorian-street.ts applySetts; the storybook's fish scales: storybook-street.ts
      // applyCandyPaving; a modern city's concrete slabs: paving.ts applyModernPaving.)
      g.aux.set(sAlong[0], sAlong[1], walkTag());
      box(g, (p0 + p1) / 2, CURB_H / 2, (lo + hi) / 2, p1 - p0, CURB_H, hi - lo, C.sidewalk);
      g.aux.set(0, 0, -1);
      box(g, (p0 + p1) / 2, CURB_H + 0.004, edge + 0.125, p1 - p0, 0.008, 0.25, C.curb);
      if (CS.victorian) {
        // (The pavement's York stone flags are drawn by the ground's shader: victorian-street.ts applySetts.)
        // (The granite kerb's face, under its edge strip.)
        box(g, (p0 + p1) / 2, CURB_H / 2, lo === 0 ? KERB + 0.003 : STREET - KERB - 0.003, p1 - p0, CURB_H, 0.006, C.curb);
      }
    }
    // (A modern city's driveway is concrete: paving.ts applyModernPaving.)
    if (d && !CS.victorian && !CS.storybook) g.aux.set(sAlong[0], sAlong[1], PAVE_CONCRETE);
    if (d) box(g, (d[0] + d[1]) / 2, 0.015, (lo + hi) / 2, d[1] - d[0] - 0.02, 0.03, hi - lo - 0.02, 0x8f8b80);   // (a cm short all round: shared planes flicker)
    g.aux.set(0, 0, -1);
  }
  // (The sketch city's kerbs, joints and markings are inked: sketch-street.ts. It paints nothing.)
  if (CS.sketch) {
    const at = (u: number, y: number, v: number): [number, number, number] => (axis === 0 ? [u, y, v] : [v, y, u]);
    skStreetLines(DC.ink, at, { a0, a1, width: STREET, kerb: KERB, curbH: CURB_H, stopBack: STOP_BACK, oneway: !!feat.oneway, ring: !!feat.ring,
      fwdLo: axis === 0 ? cl : KERB, fwdHi: axis === 0 ? STREET - KERB : cl, backLo: axis === 0 ? KERB : cl, backHi: axis === 0 ? cl : STREET - KERB, drives: [loD, hiD] });
    if (feat.median && len > 2 * (STOP_BACK + 4) + 12) skMedian(DC.ink, at, a0 + STOP_BACK + 4, a1 - STOP_BACK - 4, cl, CURB_H);
  }
  // Markings. Forward (+along) traffic keeps right: on an east-west street that is the +z half,
  // on a north-south street (heading +z, right hand is -x) the low-x half.
  const fwdLo = axis === 0 ? cl : KERB, fwdHi = axis === 0 ? STREET - KERB : cl;
  const backLo = axis === 0 ? KERB : cl, backHi = axis === 0 ? cl : STREET - KERB;
  const M = 0.012, MH = 0.02;
  // (A roundabout's ring has lane lines only: no centre line, no stop lines, no crosswalks across
  // it.)
  if (CS.sketch) { /* (inked above) */ }
  else if (feat.oneway && !feat.ring) oneWayMarkings(g, s, box, axis, a0, a1, feat.salt ?? 0);
  else if (feat.median && len > 2 * (STOP_BACK + 4) + 12) {
    // An avenue's median, in place of the centre lines: a narrow raised strip of grass and low
    // shrubs (clear of a truck's inner wheels in the inner lane), ending short of the crosswalks,
    // with a double-armed streetlight every 30 m or so reaching over both ways.
    const m0 = a0 + STOP_BACK + 4, m1 = a1 - STOP_BACK - 4, mm = (m0 + m1) / 2;
    box(g, mm, CURB_H / 2, cl, m1 - m0, CURB_H, 0.6, C.curb);
    box(g, mm, CURB_H + 0.01, cl, m1 - m0 - 0.4, 0.02, 0.44, CS.grass);
    const nL = Math.max(1, Math.round((m1 - m0) / 30)), poles = Array.from({ length: nL }, (_, k) => m0 + (m1 - m0) * (k + 0.5) / nL);
    // (No shrub round a streetlight's pole: the pole stood in it.)
    // (The storybook city's are clipped balls, lime and mint by turns.)
    for (let p = m0 + 1.5, k = 0; p < m1 - 1; p += 2.2, k++) {
      const c = hash2(Math.round(p * 10), Math.round(cl * 10), (DC.plan as CityPlan).seed, 0x5b1) < 0.5 ? 0x3e6b34 : 0x4b7a3a;
      if (!poles.every((q) => Math.abs(q - p) > 0.8)) continue;
      if (CS.storybook) { const [x, z] = axis === 0 ? [p, cl] : [cl, p]; s.ico(x, CURB_H + 0.3, z, 0.3, k % 2 ? SB.mint : SB.lime, 0.9, p); }
      else box(s, p, CURB_H + 0.22, cl, 1.3, 0.44, 0.4, c);
    }
    for (let k = 0; k < nL; k++) {
      const p = m0 + (m1 - m0) * (k + 0.5) / nL, [px, pz] = axis === 0 ? [p, cl] : [cl, p];
      // (The Victorian city's is a gas lamp: victorian-street.ts.)
      if (CS.victorian) { const l = vicLamp(s, px, pz, axis === 0 ? px : px + 1, axis === 0 ? pz + 1 : pz, CURB_H); DC.lampSites.push(l[0], l[1], l[2]); continue; }
      // (The storybook city's is two crooks back to back on one pole: storybook-street.ts.)
      if (CS.storybook) { for (const l of storyTwinLamp(s, px, pz, axis === 0 ? 0 : 1.6, axis === 0 ? 1.6 : 0, CURB_H)) DC.lampSites.push(l[0], l[1], l[2]); continue; }
      if (CS.popup) { popupLamp(px, pz, CURB_H); continue; }
      s.cyl(px, CURB_H + 3.75, pz, 0.1, 7.5, C.pole, 6);
      for (const d of [-1, 1]) {
        const [hx, hz] = axis === 0 ? [px, cl + d * 1.6] : [cl + d * 1.6, pz];
        s.span(Math.min(px, hx) - 0.06, CURB_H + 7.35, Math.min(pz, hz) - 0.06, Math.max(px, hx) + 0.06, CURB_H + 7.47, Math.max(pz, hz) + 0.06, C.pole);
        s.aux.set(0, 0, -2); s.box(hx, CURB_H + 7.3, hz, axis === 0 ? 0.35 : 0.7, 0.16, axis === 0 ? 0.7 : 0.35, C.lampHead); s.aux.set(0, 0, -1);
        DC.lampSites.push(hx, CURB_H + 7.2, hz);
      }
    }
  } else if (CS.victorian) {
    // (The Victorian city's setts carry no painted lines.)
  } else if (!feat.oneway && CS.storybook) {
    polkaDots(g, axis, a0, a1, cl, M);
  } else if (!feat.oneway && CS.popup) {
    // (The pop-up town's centre line: crooked dashes of yellow paper, each cut and laid by hand.)
    for (let p = a0 + 6, k = 0; p + 3 <= a1 - 6; p += 6, k++) {
      const j = Math.sin(p * 12.9898 + cl * 78.233) * 43758.5453, f = j - Math.floor(j), tw = (f - 0.5) * 0.22, x = p + 1.5, z = cl + (f - 0.5) * 0.25;
      g.boxR(axis === 0 ? x : z, M - 0.002, axis === 0 ? z : x, axis === 0 ? 3 : 0.4, MH - 0.004, axis === 0 ? 0.4 : 3, C.yellow, 0, tw, 0);
    }
  } else if (!feat.oneway) {
    // (Yellow 4 mm under the white, which can cross it where streets meet: shared planes flicker.)
    box(g, mid, M - 0.002, cl - 0.15, len - 8, MH - 0.004, 0.12, C.yellow);
    box(g, mid, M - 0.002, cl + 0.15, len - 8, MH - 0.004, 0.12, C.yellow);
  }
  // Loading zones (lo side, hi side): 16 m of yellow kerb, inside the street's ends, and no
  // markings on the road.
  // (The Victorian city and the storybook city paint no kerbs.)
  if (!CS.victorian && !CS.storybook && !CS.sketch && !CS.popup) feat.loading?.forEach((at, i) => {
    if (at === null || at === undefined) return;
    const c = Math.max(a0 + 14, Math.min(a1 - 14, at)), kerbE = i ? STREET - KERB : KERB;
    if (a1 - a0 < 30) return;
    box(g, c, CURB_H + 0.012, kerbE + (i ? 0.055 : -0.055), 16, 0.02, 0.13, C.yellow);   // (a cm proud of the kerb's face, which the kerb's edge strip shares)
  });
  // (The storybook city paints no lane lines.)
  if (!CS.victorian && !CS.storybook && !CS.sketch && !CS.popup && (!feat.oneway || feat.ring)) for (const lane of feat.oneway ? [cl, cl + 3] : [cl - 3, cl + 3])
    for (let p = a0 + 6; p + 3 <= a1 - 6; p += 9) box(g, p + 1.5, M, lane, 3, MH, 0.12, C.white);
  // Stop lines (forward traffic stops before the next intersection at a1, backward before a0),
  // then continental crosswalks at both ends.
  // (Short of the yellow centre lines: overlapping markings flicker.)
  if (CS.sketch) { /* (inked above) */ }
  else if (!feat.ring && !CS.victorian) {
    // (The storybook city has no stop lines, only its zebras: seen down the street, a row across the
    // lanes reads as a line along the kerb.)
    const stop = (at: number, lo: number, hi: number) => { if (!CS.storybook) box(g, at, M, (lo + hi) / 2, 0.4, MH, hi - lo - 0.5, C.white); };
    stop(a1 - (STOP_BACK - 0.2), fwdLo, fwdHi);
    if (!feat.oneway) stop(a0 + (STOP_BACK - 0.2), backLo, backHi);
    for (const c0 of [a0 + 0.3, a1 - 3.3])
      for (let ac = KERB + 0.6, k = 0; ac < STREET - KERB - 0.4; ac += 1.0, k++) box(g, c0 + 1.4, M, ac, 2.8, MH, 0.5, CS.storybook && k % 2 ? SB.pink : C.white);
  } else if (!feat.ring) {
    // The Victorian city's crossings are strips of flat stone laid across the setts, two flags wide.
    for (const c0 of [a0 + 0.8, a1 - 2.8]) for (const [u0, u1] of [[c0, c0 + 0.99], [c0 + 1.01, c0 + 2]]) flat(u0, u1, KERB + 0.4, STREET - KERB - 0.4, 0.006, shade(C.sidewalk, 0.9));
  }
  // Streetlights on both sidewalks, staggered; street trees where the district has them. (A city
  // whose file lists its contents: its own, drawn with the tile's.)
  const listed = !!(DC.plan as CityPlan).contents;
  for (const [side, at, d, c] of [[KERB - 0.6, a0 + 10, loD, loC], [STREET - KERB + 0.6, a0 + 31, hiD, hiC]] as const) {
    // (Not up against the far end, where a short street's next junction has its signal's pole and
    // mast arm, or a stop sign: they stood in each other.)
    if (listed || inDrive(d, at, 2) || inDrive(c, at, 0) || at > a1 - 7) continue;
    const dir = side < cl ? 1 : -1; // arm reaches over the road
    const [px, pz] = axis === 0 ? [at, side] : [side, at], reach = CS.storybook ? 1.5 : 1.6;
    const [hx, hz] = axis === 0 ? [px, side + dir * reach] : [side + dir * reach, pz];
    place("lamp", { x: cm2(px), z: cm2(pz), hx: cm2(hx), hz: cm2(hz) }, g, s, rnd);
  }
  // What the furniture must keep clear of, per sidewalk.
  const busy: [number[][], number[][]] = [[], []];
  for (const [i, at, d] of [[0, a0 + 10, loD], [1, a0 + 31, hiD]] as const) if (!inDrive(d, at, 2)) busy[i].push([at - 0.6, at + 0.6]);
  // The storybook city hangs bunting across some of its streets, between striped poles at the backs of
  // the sidewalks (clear of driveways, signs and the streetlights).
  if (CS.storybook && !listed && len > 30 && district !== "industrial" && rnd() < (district === "residential" ? 0.25 : 0.6)) {
    const p = a0 + 20.5 + (rnd() - 0.5) * 6;
    const ok = [loD, hiD, loC, hiC].every((d) => !inDrive(d, p, 1.5)) && [loS, hiS].every((sg) => sg === null || Math.abs(sg - p) > 2);
    if (ok) {
      const [ax, az] = axis === 0 ? [p, 0.4] : [0.4, p], [bx, bz] = axis === 0 ? [p, STREET - 0.4] : [STREET - 0.4, p];
      place("bunting", { x: cm2(ax), z: cm2(az), bx: cm2(bx), bz: cm2(bz), salt: Math.floor(p * 7) }, g, s, rnd);
      busy[0].push([p - 0.5, p + 0.5]); busy[1].push([p - 0.5, p + 0.5]);
    }
  }
  for (const [i, d, sg, F, cz] of [[0, loD, loS, loF, loC], [1, hiD, hiS, hiF, hiC]] as const) {
    if (d) busy[i].push([d[0] - 1, d[1] + 1]);
    if (sg !== null) busy[i].push([sg - 1.4, sg + 1.4]);
    if (F.free && cz) busy[i].push(cz);
  }
  // The junctions' signal poles and stop sign posts that stand on these sidewalks (junctionPosts):
  // the right of the way from the first node to the next is the +z half on an east-west street,
  // the low-x half on a north-south one; `along` 9 m on from the first node.
  const fwdRight = axis === 0 ? 1 : 0;
  const posts = (feat.posts ?? []).map((p) => ({ i: p.right ? fwdRight : 1 - fwdRight, a: 9 + p.s, r: p.r }));
  for (const p of posts) busy[p.i].push([p.a - p.r - 0.6, p.a + p.r + 0.6]);
  // Under an elevated line (on an east-west street: elevatedLine), its bents: about every 17 m, at
  // the first spot near each where neither sidewalk has a driveway, streetlight or sign in the way
  // (a dock's side view is kept clear too, unless there is nowhere else). No street trees here.
  const el = feat.el, fw = feat.fw;
  if (el || fw) {
    const icClear = feat.icClear;
    const ok = (p: number, soft: boolean) => !(icClear && p > icClear[0] - 1.5 && p < icClear[1] + 1.5) && !inDrive(loD, p, 1.5) && !inDrive(hiD, p, 1.5) && Math.abs(p - (a0 + 10)) > 1.5 && Math.abs(p - (a0 + 31)) > 1.5
      && (loS === null || Math.abs(p - loS) > 2) && (hiS === null || Math.abs(p - hiS) > 2) && (!soft || (!inDrive(loC, p, 0.5) && !inDrive(hiC, p, 0.5)));
    let last = -Infinity;
    // (The elevated line's every 17 m from the first, as far as the street goes: three on the grid's.)
    const elBases: number[] = [];
    for (let b = a0 + 4; b <= a1 - 2.5; b += 17) elBases.push(b);
    // (The freeway's every 24 m: two on the grid's.)
    const fwBases: number[] = [];
    for (let b = a0 + 8; b <= a1 - 2.5; b += 24) fwBases.push(b);
    for (const base of fw ? fwBases : elBases) {
      let at = NaN;
      for (const soft of [true, false]) {
        for (const o of [0, 2, -2, 4, -4, 6]) {
          const p = base + o;
          if (p > last + 10 && p >= a0 + 3 && p <= a1 - 2.5 && ok(p, soft)) { at = p; break; }
        }
        if (!Number.isNaN(at)) break;
      }
      if (Number.isNaN(at)) continue;
      last = at;
      if (fw) {
        freewayStreetBent(s, axis, at);
        FW_STREET_COLS.forEach((c, i) => { busy[i].push([at - 0.9, at + 0.9]); if (axis === 0) pavementObstacle(at, c, 0.6); else pavementObstacle(c, at, 0.6); });
      } else {
        elevatedBent(s, at, ELEVATED_Y + 0.5);
        EL_COLUMNS.forEach((z, i) => { busy[i].push([at - 0.9, at + 0.9]); pavementObstacle(at, z, 0.5); });
      }
    }
  }
  const wet = feat.wet ?? [false, false], bridge = wet[0] && wet[1];
  if (wet[0] || wet[1]) waterEdges(s, box, axis, a0, a1, wet, busy);
  if (district !== "industrial" && !el && !fw && !listed) {
    const step = district === "downtown" ? 12 : 9;
    for (const side of [1.6, STREET - 1.6]) {
      if (wet[side < cl ? 0 : 1]) continue;   // (none on a bridge, nor on a quay's river side)
      const d = side < cl ? loD : hiD, sg = side < cl ? loS : hiS, cz = side < cl ? loC : hiC;
      for (let p = a0 + 6.5 + (side > cl ? 4 : 0); p < a1 - 5; p += step) {
        if (Math.abs(p - (a0 + 10)) < 2.5 || Math.abs(p - (a0 + 31)) < 2.5) continue; // clear of lights
        if (inDrive(d, p, 2) || inDrive(cz, p, 0) || (sg !== null && Math.abs(p - sg) < 3.4)) continue;   // driveways, signs, dock corners
        if (posts.some((q) => q.i === (side < cl ? 0 : 1) && Math.abs(q.a - p) < q.r + 1.3)) continue;   // a junction's pole or post
        const [tx, tz] = axis === 0 ? [p, side] : [side, p];
        busy[side < cl ? 0 : 1].push([p - 1.0, p + 1.0]);
        plantTree(s, tx, CURB_H, tz, range(rnd, 6.5, 8), range(rnd, 1.5, 2.0), pick(rnd, CS.trees.greens), rnd, g);
      }
    }
  }
  if (!bridge) {
    streetFurniture(s, g, district, KERB, -1, axis, busy[0], rnd, a0, a1, feat.furniture?.[0] ?? null);
    streetFurniture(s, g, district, STREET - KERB, 1, axis, busy[1], rnd, a0, a1, feat.furniture?.[1] ?? null);
  }
}
// The river's side of a street (wet: lo side, hi side). A bridge: a stone parapet along each side's
// outer edge with a lantern on it every 15 m or so, and the deck's stone fascia down to the water.
// A quay: an iron railing along the river side, with a bench facing the water every 20 m.
export function waterEdges(s: Batch, box: BoxFn, axis: 0 | 1, a0: number, a1: number, wet: boolean[], busy: number[][][]) {
  const bridge = wet[0] && wet[1], len = a1 - a0, mid = (a0 + a1) / 2, STONE = 0x9c968a, IRON = 0x2b2e33;
  for (const i of [0, 1]) {
    if (!wet[i]) continue;
    const edge = i ? STREET - 0.2 : 0.2, out = i ? 1 : -1;
    if (bridge) {
      box(s, mid, CURB_H + 0.5, edge, len, 1.0, 0.4, STONE);
      box(s, mid, CURB_H + 1.03, edge, len, 0.08, 0.52, shade(STONE, 1.08));
      box(s, mid, -0.7, edge + out * 0.3, len, 1.6, 0.3, shade(STONE, 0.8));
      const n = Math.max(1, Math.round(len / 15));
      for (let k = 0; k <= n; k++) {
        const p = a0 + 1 + (len - 2) * k / n, [x, z] = axis === 0 ? [p, edge] : [edge, p];
        // (The Victorian city's is a gas lamp standing on the parapet: victorian-street.ts.)
        if (CS.victorian) { const l = vicLamp(s, x, z, axis === 0 ? x : x - out, axis === 0 ? z - out : z, CURB_H + 1.07); DC.lampSites.push(l[0], l[1], l[2]); continue; }
        s.cyl(x, CURB_H + 1.0 + 1.3, z, 0.07, 2.6, IRON, 6);
        s.aux.set(0, 0, -2); s.box(x, CURB_H + 3.75, z, 0.36, 0.5, 0.36, C.lampHead); s.aux.set(0, 0, -1);
        DC.lampSites.push(x, CURB_H + 3.7, z);
      }
    } else {
      for (let p = a0 + 1; p <= a1 - 1; p += 2.4) { const [x, z] = axis === 0 ? [p, edge] : [edge, p]; s.cyl(x, CURB_H + 0.5, z, 0.035, 1.0, IRON, 4); }
      box(s, mid, CURB_H + 1.0, edge, len - 2, 0.06, 0.06, IRON);
      box(s, mid, CURB_H + 0.55, edge, len - 2, 0.04, 0.04, IRON);
      for (let p = a0 + 10; p < a1 - 6; p += 20) {
        // (A bench a metre in from the railing, its back to the street.)
        const ac = edge - out * 1.1;
        // (The Victorian city's is of cast iron, its seat a little nearer the water: victorian-street.ts.)
        if (CS.victorian) { if (axis === 0) vicBench(s, p, ac + out * 0.82, 0, -out, CURB_H); else vicBench(s, ac + out * 0.82, p, -out, 0, CURB_H); }
        else {
          box(s, p, CURB_H + 0.45, ac, 1.8, 0.08, 0.45, 0x7a5a3a);
          box(s, p, CURB_H + 0.7, ac - out * 0.22, 1.8, 0.4, 0.08, 0x7a5a3a);
        }
        const [x, z] = axis === 0 ? [p, ac] : [ac, p];
        pavementObstacle(x, z, 1.0, PK.bench);
        busy[i].push([p - 1.3, p + 1.3]);   // (the street furniture keeps off it)
      }
    }
  }
}

// Sidewalk corners at the intersection's four corners.
export function buildCorners(g: Batch) {
  for (const x of [0, STREET - KERB])
    for (const z of [0, STREET - KERB]) g.box(x + KERB / 2, CURB_H / 2, z + KERB / 2, KERB, CURB_H, KERB, C.sidewalk);
}

