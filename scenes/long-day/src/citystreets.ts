// The streets and junctions' paving, markings and furniture, and the plaza (city.ts draws them in
// each chunk).
import { PATH_HALF, pathEnds, pathSegDist } from "./housepath.ts";
import { hash2, pick, range } from "./rng.ts";
import { Batch } from "./geom.ts";
import { PLACED } from "./placed.ts";
import { place } from "./contents.ts";
import { PAVE_BRICK, PAVE_CONCRETE } from "./paving.ts";
import { LANE_ROAD, LANE_WALK, laneSetts } from "./lane.ts";
import { carKindAt, carPaintAt, parkedCar } from "./cars.ts";
import type { CarKind } from "./vehiclekinds.ts";
import { STOP_BACK } from "./route.ts";
import { FW_STREET_COLS, freewayStreetBent } from "./freeway.ts";
import { keepClear, DC, EL_COLUMNS, ELEVATED_Y, elevatedBent, parkedObstacle, PAVEMENT, pavementObstacle, streetFurniture } from "./decor.ts";
import { PK } from "./cityprobes.ts";
import type { FurnitureItem } from "./decor.ts";
import { STREET, KERB, CURB_H } from "./grid.ts";
import { ARC_STEP, inPoly, polyDist } from "./citygraph.ts";
import type { CStreet } from "./citygraph.ts";
import { C, CS, CT } from "./palette.ts";
import type { StreetCtx } from "./themebuild.ts";
import type { Rand } from "./rng.ts";
import { shade } from "./colour.ts";
import { CityPlan } from "./cityplan.ts";
import type { District } from "./cityplan.ts";
import { cityTree, cm2, plantTree, roadTag, walkTag } from "./citykit.ts";
import { cliffFace } from "./seacliff.ts";
import { MONO, monorailPylon, monorailStation, STATION } from "./monorail.ts";
import { BV_BED, BV_CROSSING, BV_PAVEMENT } from "./boulevard.ts";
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
  // (A border of darker paving round the fountain, its basin, water, and the spire's tiers; or a
  // themed city's own piece, ThemeBuild.plazaPiece.)
  g.cyl(cx, y + 0.01, cz, R + 2.2, 0.02, shade(CS.pavers, 0.85), 24);
  if (CT?.plazaPiece) CT.plazaPiece(s, cx, y, cz, R, rnd);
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
    if (CT?.plazaBench) CT.plazaBench(s, bx, bz, ux, uz, y);
    else for (const [w, h, d, up] of [[1.8, 0.08, 0.45, 0.45], [1.8, 0.4, 0.08, 0.7]] as const) {
      const ox = up > 0.6 ? ux * 0.22 : 0, oz = up > 0.6 ? uz * 0.22 : 0;
      s.box(bx + ox, y + up, bz + oz, w, h, d, 0x7a5a3a, Math.atan2(-tz, tx));
    }
    pavementObstacle(bx, bz, 1.0, PK.bench);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * Math.PI / 2, x = cx + Math.cos(a) * (rr + 3), z = cz + Math.sin(a) * (rr + 3);
    if (!inPoly(poly, x, z) || polyDist(poly, x, z) < 1.5) continue;
    pavementObstacle(x, z, 0.15, PK.lamp);
    if (CT?.plazaLamp) { CT.plazaLamp(s, x, z, cx, cz, rr + 3, y); continue; }
    s.cyl(x, y + 2.2, z, 0.08, 4.4, C.pole, 6); s.aux.set(0, 0, -2); s.cyl(x, y + 4.5, z, 0.28, 0.4, C.lampHead, 8); s.aux.set(0, 0, -1);
    DC.lampSites.push(x, y + 4.4, z);
  }
}
// A one-way street's markings (driven +along: its traffic in the forward half, to the right): a
// solid edge line down the middle and a dashed line between its two lanes; and in the other half a
// green bike lane beside the traffic, and by the kerb a loading lane of 6.5 m bays, some with a
// van or car parked in them, every third a loading zone (yellow kerb), all clear of the corners.
export type BoxFn = (b: Batch, al: number, y: number, ac: number, lal: number, h: number, lac: number, color: number) => void;
// (A themed city may have its own in their place: ThemeBuild.oneWay.)
export function oneWayMarkings(g: Batch, s: Batch, box: BoxFn, axis: 0 | 1, a0: number, a1: number, salt: number) {
  const cl = STREET / 2, sg = axis === 0 ? 1 : -1, M = 0.012, MH = 0.02, len = a1 - a0, mid = (a0 + a1) / 2;
  if (CT?.oneWay) { CT.oneWay(g, axis, a0, a1, cl + sg * 0.1, M); return; }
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
    if (r < 0.55 && !CT?.noParkedCars) {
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
// A curved street (tile-local, ox and oz the tile's corner), drawn along its arc and over its
// profile: its asphalt, its pavements with their kerbs, and its centre and lane lines. It is a
// stretch of a winding road between two joints (citygraph.ts CNode.joint), so it has no crosswalk,
// stop line, driveway or furniture, and its lamps and trees are its city's listed ones.
const CURVE_STEP = 5;   // m: the longest straight piece of one
export function buildCurve(g: Batch, plan: CityPlan, st: CStreet, ox: number, oz: number) {
  const G = plan.graph, gr = plan.ground, n = Math.max(2, Math.ceil(Math.abs(st.k) * st.len / ARC_STEP), Math.ceil(st.len / CURVE_STEP)), q = { x: 0, z: 0, h: 0 };
  // (A strip from s0 to s1 along, between offsets o0 and o1 to the right at height y over the street,
  // in pieces of its own from i0 to i1 of `m` even ones.)
  const at = (s: number, o: number, y: number): [number, number, number] => { G.streetPt(st.id, s, o, q); return [q.x - ox, gr.street(st.id, s) + y, q.z - oz]; };
  const strip = (s0: number, s1: number, o0: number, o1: number, y: number, color: number, tag: number | null, m: number) => {
    for (let i = 0; i < m; i++) {
      const a = s0 + (s1 - s0) * i / m, b = s0 + (s1 - s0) * (i + 1) / m, A = at(a, o0, y), B = at(b, o0, y), C1 = at(b, o1, y), D = at(a, o1, y);
      if (tag !== null) { const h = st.h0 + st.k * (a + b) / 2; g.aux.set(Math.cos(h), -Math.sin(h), tag); }
      g.tri(...A, ...B, ...C1, color, undefined, tag !== null); g.tri(...A, ...C1, ...D, color, undefined, tag !== null);
    }
  };
  const L = st.len, road = st.half - st.kerb;
  strip(0, L, -road - 0.02, road + 0.02, 0, C.asphalt, roadTag(), n);
  for (const sd of [-1, 1]) {
    strip(0, L, sd * road, sd * st.half, CURB_H, C.sidewalk, walkTag(), n);
    // (The kerb: its pale top edge, and its face down to the road.)
    g.aux.set(0, 0, -1);
    strip(0, L, sd * road, sd * (road + 0.25), CURB_H + 0.008, C.curb, null, n);
    for (let i = 0; i < n; i++) {
      const a = L * i / n, b = L * (i + 1) / n, A = at(a, sd * road, 0), B = at(b, sd * road, 0), up = CURB_H + 0.008, h = st.h0 + st.k * (a + b) / 2, f: [number, number, number] = [-sd * Math.sin(h), 0, -sd * Math.cos(h)];
      g.tri(A[0], A[1], A[2], B[0], B[1], B[2], B[0], B[1] + up, B[2], C.curb, f); g.tri(A[0], A[1], A[2], B[0], B[1] + up, B[2], A[0], A[1] + up, A[2], C.curb, f);
    }
  }
  g.aux.set(0, 0, -1);
  for (const o of [-0.15, 0.15]) strip(0, L, o - 0.06, o + 0.06, 0.02, C.yellow, null, n);
  for (const o of [-3, 3]) for (let p = 3; p + 3 <= L; p += 9) strip(p, p + 3, o - 0.06, o + 0.06, 0.022, C.white, null, 1);
}
// The guard rails of a winding road's street st (tile-local): on a side where the land past the
// pavement falls RAIL_DROP m or more within RAIL_LOOK m, a steel beam on posts along the pavement's
// back, so the road reads as cut into its hill. A span where a house's path meets the pavement is
// left open. Over a sea cliff a wall stands in the rail's place (seacliff.ts).
const RAIL_DROP = 1.2, RAIL_LOOK = 7, RAIL_POST = 4, RAIL_STEEL = 0xb4b9bd;
export function guardRails(s: Batch, plan: CityPlan, st: CStreet, ox: number, oz: number) {
  const G = plan.graph, gr = plan.ground, a0 = G.faceA0(st.id * 2), a1 = G.faceA1(st.id * 2), n = Math.max(1, Math.round((a1 - a0) / RAIL_POST)), q = { x: 0, z: 0, h: 0 }, ends = pathEnds(plan);
  for (const sd of [-1, 1]) {
    if (cliffFace(plan, st.id * 2 + (sd > 0 ? 0 : 1))) continue;
    let last: [number, number, number] | null = null;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n, y = gr.street(st.id, a);
      G.streetPt(st.id, a, sd * (st.half + RAIL_LOOK), q);
      if (y - gr.at(q.x, q.z) < RAIL_DROP) { last = null; continue; }
      G.streetPt(st.id, a, sd * (st.half - 0.15), q);
      const P: [number, number, number] = [q.x - ox, y + CURB_H, q.z - oz];
      s.box(P[0], P[1] + 0.36, P[2], 0.12, 0.72, 0.12, shade(RAIL_STEEL, 0.75), q.h);
      const L = last;
      if (L && !ends.some(([x, z]) => pathSegDist(x - ox, z - oz, L[0], L[2], P[0], P[2]) < PATH_HALF + 0.3)) {
        const last = L, dx = P[0] - last[0], dy = P[1] - last[1], dz = P[2] - last[2], run = Math.hypot(dx, dz);
        s.boxR((P[0] + last[0]) / 2, (P[1] + last[1]) / 2 + 0.6, (P[2] + last[2]) / 2, Math.hypot(run, dy) + 0.05, 0.3, 0.07, RAIL_STEEL, 0, Math.atan2(-dz, dx), Math.atan2(dy, run));
      }
      last = P;
    }
  }
}
export function buildStreet(g: Batch, s: Batch, axis: 0 | 1, district: District, rnd: Rand, loF: Frontage, hiF: Frontage,
  loAl: (a: number) => number, hiAl: (a: number) => number, a0: number, a1: number, feat: { el: boolean; fw: boolean; joints?: [boolean, boolean]; buried?: boolean; icClear: [number, number] | null; oneway?: boolean; ring?: boolean; lane?: boolean; loading?: (number | null)[]; median?: boolean; boulevard?: boolean; walled?: boolean[]; wet?: boolean[]; salt?: number; posts?: { right: boolean; s: number; r: number }[]; furniture?: [FurnitureItem[], FurnitureItem[]] | null; mono?: { ac: number; a0: number; a1: number; st: [number, number] | null } | null }) {
  const box = (b: Batch, al: number, y: number, ac: number, lal: number, h: number, lac: number, color: number) =>
    axis === 0 ? b.box(al, y, ac, lal, h, lac, color) : b.box(ac, y, al, lac, h, lal, color);
  const len = a1 - a0, mid = (a0 + a1) / 2, cl = STREET / 2, [j0, j1] = feat.joints ?? [false, false];
  // A flat quad on the ground batch, from u0 to u1 along and v0 to v1 across, at height y.
  const flat = (u0: number, u1: number, v0: number, v1: number, y: number, color: number) => {
    const P = (u: number, v: number): [number, number] => axis === 0 ? [u, v] : [v, u];
    const [ax, az] = P(u0, v0), [bx, bz] = P(u1, v0), [cx, cz] = P(u1, v1), [dx, dz] = P(u0, v1);
    g.tri(ax, y, az, bx, y, bz, cx, y, cz, color); g.tri(ax, y, az, cx, y, cz, dx, y, dz, color);
  };
  // (What the theme's street hooks are told: ThemeBuild's StreetCtx. Its driveways, clear stretches
  // and signs are filled in below, once worked out.)
  const c: StreetCtx = {
    g, s, box, flat, axis, a0, a1, len, cl, M: 0.012, MH: 0.02, oneway: !!feat.oneway, ring: !!feat.ring, median: !!feat.median,
    fwdLo: axis === 0 ? cl : KERB, fwdHi: axis === 0 ? STREET - KERB : cl, backLo: axis === 0 ? KERB : cl, backHi: axis === 0 ? cl : STREET - KERB,
    loD: null, hiD: null, loC: null, hiC: null, loS: null, hiS: null,
  };
  // The street's asphalt (kerb to kerb, and under the sidewalks). The Victorian city's is granite
  // setts (C.asphalt their middle tone), laid in courses across the road (the stones themselves
  // drawn by the ground's shader: victorian-street.ts applySetts), with a channel of flat granite
  // along each kerb.
  // (aux.xy: the way along the street in the world, through the frames it is drawn in.)
  const fr = PLACED.frames.reduce((t, f) => t + f.rot, 0), sAlong = [axis ? Math.sin(fr) : Math.cos(fr), axis ? Math.cos(fr) : -Math.sin(fr)];
  // The whimsy city's is candy cobbles (whimsy-street.ts applyCandyPaving), and a modern
  // city's asphalt has its wear, patches and cracks drawn the same way (paving.ts applyModernPaving).
  // A brick lane's is clay pavers, and its sidewalks too in another clay (lane.ts LANE_ROAD).
  const lane = !!feat.lane, road = lane ? LANE_ROAD : C.asphalt;
  g.aux.set(sAlong[0], sAlong[1], lane ? PAVE_BRICK : roadTag());
  // (A climbing street between two sloped blocks, `buried`, draws only its top: the ground either
  // side and the junctions at its ends cover the rest.)
  if (feat.buried) {
    const P = (u: number, v: number): [number, number] => axis === 0 ? [u, v] : [v, u];
    const [ax, az] = P(a0, 0), [bx, bz] = P(a1, 0), [cx, cz] = P(a1, STREET), [dx, dz] = P(a0, STREET);
    g.tri(ax, 0, az, bx, 0, bz, cx, 0, cz, road, [0, 1, 0], true); g.tri(ax, 0, az, cx, 0, cz, dx, 0, dz, road, [0, 1, 0], true);
  } else box(g, mid, -0.05, cl, len, 0.1, STREET, road);
  g.aux.set(0, 0, -1);
  CT?.streetKerbs?.(c);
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
  const doorAt = (f: Frontage): [number, number] | null => (f.door ? [Math.min(...f.door.map(alOf(f))), Math.max(...f.door.map(alOf(f)))] : null);
  const loS = loF.sign !== null ? loAl(loF.sign) : null, hiS = hiF.sign !== null ? hiAl(hiF.sign) : null;
  Object.assign(c, { loD, hiD, loC, hiC, loS, hiS });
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
      // (York stone flags: victorian-street.ts applySetts; the whimsy's fish scales: whimsy-street.ts
      // applyCandyPaving; a modern city's concrete slabs: paving.ts applyModernPaving.)
      g.aux.set(sAlong[0], sAlong[1], lane ? PAVE_BRICK : walkTag());
      box(g, (p0 + p1) / 2, CURB_H / 2, (lo + hi) / 2, p1 - p0, CURB_H, hi - lo, lane ? LANE_WALK : feat.boulevard ? BV_PAVEMENT : C.sidewalk);
      g.aux.set(0, 0, -1);
      box(g, (p0 + p1) / 2, CURB_H + 0.004, edge + 0.125, p1 - p0, 0.008, 0.25, C.curb);
      CT?.kerbFace?.(c, p0, p1, lo === 0);
    }
    // (A modern city's driveway is concrete: paving.ts applyModernPaving.)
    if (d && !CT?.paving?.own) g.aux.set(sAlong[0], sAlong[1], PAVE_CONCRETE);
    if (d) box(g, (d[0] + d[1]) / 2, 0.015, (lo + hi) / 2, d[1] - d[0] - 0.02, 0.03, hi - lo - 0.02, 0x8f8b80);   // (a cm short all round: shared planes flicker)
    g.aux.set(0, 0, -1);
  }
  // (A themed city that draws its own kerbs, joints and markings (ThemeBuild.streetLines) paints
  // nothing.)
  CT?.streetLines?.(c);
  // Markings. Forward (+along) traffic keeps right: on an east-west street that is the +z half,
  // on a north-south street (heading +z, right hand is -x) the low-x half.
  const fwdLo = axis === 0 ? cl : KERB, fwdHi = axis === 0 ? STREET - KERB : cl;
  const backLo = axis === 0 ? KERB : cl, backHi = axis === 0 ? cl : STREET - KERB;
  const M = 0.012, MH = 0.02;
  // (A roundabout's ring has lane lines only: no centre line, no stop lines, no crosswalks across
  // it.)
  if (CT?.streetLines) { /* (drawn above) */ }
  else if (lane) laneSetts(g, sAlong, box, cl, a0, a1, j0, j1);
  else if (feat.oneway && !feat.ring) oneWayMarkings(g, s, box, axis, a0, a1, feat.salt ?? 0);
  else if (feat.median && len > 2 * (STOP_BACK + 4) + 12) {
    // An avenue's median, in place of the centre lines: a narrow raised strip of grass and low
    // shrubs (clear of a truck's inner wheels in the inner lane), ending short of the crosswalks,
    // with a double-armed streetlight every 30 m or so reaching over both ways.
    // (A boulevard's median is its kerb and bed alone: its palms and flowers are contents of their
    // own, boulevard.ts.)
    const m0 = a0 + STOP_BACK + 4, m1 = a1 - STOP_BACK - 4, mm = (m0 + m1) / 2;
    box(g, mm, CURB_H / 2, cl, m1 - m0, CURB_H, 0.6, C.curb);
    box(g, mm, CURB_H + 0.01, cl, m1 - m0 - 0.4, 0.02, 0.44, feat.boulevard ? BV_BED : CS.grass);
    if (!feat.boulevard) {
      const nL = Math.max(1, Math.round((m1 - m0) / 30)), poles = Array.from({ length: nL }, (_, k) => m0 + (m1 - m0) * (k + 0.5) / nL);
      // (No shrub round a streetlight's pole: the pole stood in it.)
      for (let p = m0 + 1.5, k = 0; p < m1 - 1; p += 2.2, k++) {
        const shrub = hash2(Math.round(p * 10), Math.round(cl * 10), (DC.plan as CityPlan).seed, 0x5b1) < 0.5 ? 0x3e6b34 : 0x4b7a3a;
        if (!poles.every((q) => Math.abs(q - p) > 0.8)) continue;
        if (CT?.medianShrub) { const [x, z] = axis === 0 ? [p, cl] : [cl, p]; CT.medianShrub(s, x, z, k, p); }
        else box(s, p, CURB_H + 0.22, cl, 1.3, 0.44, 0.4, shrub);
      }
      for (let k = 0; k < nL; k++) {
        const p = m0 + (m1 - m0) * (k + 0.5) / nL, [px, pz] = axis === 0 ? [p, cl] : [cl, p];
        if (CT?.medianLamp) { CT.medianLamp(s, px, pz, axis); continue; }
        s.cyl(px, CURB_H + 3.75, pz, 0.1, 7.5, C.pole, 6);
        for (const d of [-1, 1]) {
          const [hx, hz] = axis === 0 ? [px, cl + d * 1.6] : [cl + d * 1.6, pz];
          s.span(Math.min(px, hx) - 0.06, CURB_H + 7.35, Math.min(pz, hz) - 0.06, Math.max(px, hx) + 0.06, CURB_H + 7.47, Math.max(pz, hz) + 0.06, C.pole);
          s.aux.set(0, 0, -2); s.box(hx, CURB_H + 7.3, hz, axis === 0 ? 0.35 : 0.7, 0.16, axis === 0 ? 0.7 : 0.35, C.lampHead); s.aux.set(0, 0, -1);
          DC.lampSites.push(hx, CURB_H + 7.2, hz);
        }
      }
    }
  } else if (CT?.centreLine) {
    if (!feat.oneway) CT.centreLine(c);
  } else if (!feat.oneway) {
    // (Yellow 4 mm under the white, which can cross it where streets meet: shared planes flicker.)
    // (Up to the end at a joint, where the road runs on into a curve.)
    const l0 = a0 + (j0 ? 0 : 4), l1 = a1 - (j1 ? 0 : 4);
    for (const d of [-0.15, 0.15]) box(g, (l0 + l1) / 2, M - 0.002, cl + d, l1 - l0, MH - 0.004, 0.12, C.yellow);
  }
  // Loading zones (lo side, hi side): 16 m of yellow kerb, inside the street's ends, and no
  // markings on the road.
  // (A themed city paints no kerbs.)
  if (!CT && !lane) feat.loading?.forEach((at, i) => {
    if (at === null || at === undefined) return;
    const c = Math.max(a0 + 14, Math.min(a1 - 14, at)), kerbE = i ? STREET - KERB : KERB;
    if (a1 - a0 < 30) return;
    box(g, c, CURB_H + 0.012, kerbE + (i ? 0.055 : -0.055), 16, 0.02, 0.13, C.yellow);   // (a cm proud of the kerb's face, which the kerb's edge strip shares)
  });
  // (A themed city paints no lane lines.)
  if (!CT && !lane && (!feat.oneway || feat.ring)) for (const ln of feat.oneway ? [cl, cl + 3] : [cl - 3, cl + 3])
    for (let p = a0 + 6; p + 3 <= a1 - 6; p += 9) box(g, p + 1.5, M, ln, 3, MH, 0.12, C.white);
  // Stop lines (forward traffic stops before the next intersection at a1, backward before a0),
  // then continental crosswalks at both ends.
  // (Short of the yellow centre lines: overlapping markings flicker.)
  if (CT?.streetLines || lane) { /* (drawn above) */ }
  else if (feat.ring) { /* (none across a roundabout's ring) */ }
  else if (CT?.crossings) CT.crossings(c);
  else {
    const stop = (at: number, lo: number, hi: number) => box(g, at, M, (lo + hi) / 2, 0.4, MH, hi - lo - 0.5, C.white);
    // (None at a joint: citygraph.ts CNode.joint.)
    if (!j1) stop(a1 - (STOP_BACK - 0.2), fwdLo, fwdHi);
    if (!feat.oneway && !j0) stop(a0 + (STOP_BACK - 0.2), backLo, backHi);
    // (A boulevard's are a field of terracotta pavers between two white lines.)
    for (const c0 of [...(j0 ? [] : [a0 + 0.3]), ...(j1 ? [] : [a1 - 3.3])]) {
      if (feat.boulevard) {
        box(g, c0 + 1.4, M - 0.002, cl, 2.8, MH - 0.004, STREET - 2 * KERB, BV_CROSSING);
        for (const e of [c0 - 0.1, c0 + 2.9]) box(g, e, M, cl, 0.2, MH, STREET - 2 * KERB, C.white);
      } else for (let ac = KERB + 0.6; ac < STREET - KERB - 0.4; ac += 1.0) box(g, c0 + 1.4, M, ac, 2.8, MH, 0.5, C.white);
    }
  }
  // Streetlights on both sidewalks, staggered; street trees where the district has them. (A city
  // whose file lists its contents: its own, drawn with the tile's.)
  const listed = !!(DC.plan as CityPlan).contents;
  for (const [side, at, d, c] of [[KERB - 0.6, a0 + 10, loD, loC], [STREET - KERB + 0.6, a0 + 31, hiD, hiC]] as const) {
    // (Not up against the far end, where a short street's next junction has its signal's pole and
    // mast arm, or a stop sign: they stood in each other.)
    if (listed || inDrive(d, at, 2) || inDrive(c, at, 0) || at > a1 - 7) continue;
    const dir = side < cl ? 1 : -1; // arm reaches over the road
    const [px, pz] = axis === 0 ? [at, side] : [side, at], reach = CT?.lampReach ?? 1.6;
    const [hx, hz] = axis === 0 ? [px, side + dir * reach] : [side + dir * reach, pz];
    place("lamp", { x: cm2(px), z: cm2(pz), hx: cm2(hx), hz: cm2(hz) }, g, s, rnd);
  }
  // What the furniture must keep clear of, per sidewalk.
  const busy: [number[][], number[][]] = [[], []];
  for (const [i, at, d] of [[0, a0 + 10, loD], [1, a0 + 31, hiD]] as const) if (!inDrive(d, at, 2)) busy[i].push([at - 0.6, at + 0.6]);
  // (A themed city's own dressing across the street, clear of driveways, signs and the streetlights.)
  if (!listed) CT?.streetDressing?.(c, district, busy, rnd);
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
  // the first spot near each where neither sidewalk has a driveway, streetlight, sign or door in the way
  // (a dock's side view is kept clear too, unless there is nowhere else). No street trees here.
  const el = feat.el, fw = feat.fw;
  if (el || fw) {
    const icClear = feat.icClear, loE = doorAt(loF), hiE = doorAt(hiF);
    const ok = (p: number, soft: boolean) => !(icClear && p > icClear[0] - 1.5 && p < icClear[1] + 1.5) && !inDrive(loD, p, 1.5) && !inDrive(hiD, p, 1.5) && !inDrive(loE, p, 0.5) && !inDrive(hiE, p, 0.5) && Math.abs(p - (a0 + 10)) > 1.5 && Math.abs(p - (a0 + 31)) > 1.5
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
  // Under a monorail (monorail.ts), its T-pylons on the beam's pavement, every MONO.pitch metres or
  // so along the beam's straight: at the first spot near each that is clear of driveways, signs,
  // streetlights, junction posts and the pavement's furniture. Along a station, three hold up its
  // platform, and its lift tower stands on the far pavement at the first of the platform's ends (or
  // its middle) with room for it.
  const mono = feat.mono;
  if (mono) {
    const i = mono.ac < cl ? 0 : 1, out: 1 | -1 = i ? -1 : 1;
    const clearAt = (j: number, p: number, r: number) => {
      const d = j ? hiD : loD, sg = j ? hiS : loS, items = feat.furniture?.[j] ?? [];
      return !inDrive(d, p, r + 0.3) && (sg === null || Math.abs(p - sg) > r + 0.7)
        && busy[j].every(([b0, b1]) => p < b0 - r || p > b1 + r) && items.every(([, at]) => Math.abs(at - p) > r + 0.4);
    };
    const pylon = (at: number, reach: number) => {
      const [x, z] = axis === 0 ? [at, mono.ac] : [mono.ac, at];
      monorailPylon(s, x, z, CURB_H, axis === 0 ? 0 : out, axis === 0 ? out : 0, reach);
      busy[i].push([at - 0.9, at + 0.9]); pavementObstacle(x, z, 0.6);
    };
    const near = (base: number, lo: number, hi: number, ok: (p: number) => boolean) => [0, 1, -1, 2, -2, 3, -3, 4, -4].map((o) => base + o).find((p) => p >= lo && p <= hi && ok(p));
    const S = mono.st;
    if (S) {
      for (const base of [S[0] + 1.5, (S[0] + S[1]) / 2, S[1] - 1.5]) { const at = near(base, S[0] + 0.5, S[1] - 0.5, (p) => clearAt(i, p, 0.7)); if (at !== undefined) pylon(at, STATION.reach); }
      const j = 1 - i, tAc = j ? STREET - 1.5 : 1.5, tAt = [S[0] + 2.2, S[1] - 2.2, (S[0] + S[1]) / 2].find((p) => clearAt(j, p, 1.0));
      if (tAt !== undefined) {
        const [x, z] = axis === 0 ? [tAt, tAc] : [tAc, tAt];
        busy[j].push([tAt - 1.2, tAt + 1.2]); pavementObstacle(x, z, 1.0);
      }
      DC.lampSites.push(...monorailStation(s, axis, mono.ac, out, S[0], S[1], tAt === undefined ? null : [tAt, tAc]));
    }
    const lo = Math.max(a0 + 2.5, mono.a0 + 1), hi = Math.min(a1 - 2.5, mono.a1 - 1), n = Math.max(1, Math.round((hi - lo) / MONO.pitch));
    let last = -Infinity;
    for (let k = 0; k <= n && hi > lo; k++) {
      const at = near(lo + (hi - lo) * k / n, lo, hi, (p) => p > last + 8 && (!S || p < S[0] - 6 || p > S[1] + 6) && clearAt(i, p, 0.7));
      if (at === undefined) continue;
      last = at;
      pylon(at, 0);
    }
  }
  const wet = feat.wet ?? [false, false], bridge = wet[0] && wet[1];
  if (wet[0] || wet[1]) waterEdges(s, box, axis, a0, a1, wet, busy, feat.walled);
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
export function waterEdges(s: Batch, box: BoxFn, axis: 0 | 1, a0: number, a1: number, wet: boolean[], busy: number[][][], walled: boolean[] = []) {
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
        if (CT?.parapetLamp) { CT.parapetLamp(s, x, z, axis === 0 ? x : x - out, axis === 0 ? z - out : z); continue; }
        s.cyl(x, CURB_H + 1.0 + 1.3, z, 0.07, 2.6, IRON, 6);
        s.aux.set(0, 0, -2); s.box(x, CURB_H + 3.75, z, 0.36, 0.5, 0.36, C.lampHead); s.aux.set(0, 0, -1);
        DC.lampSites.push(x, CURB_H + 3.7, z);
      }
    } else {
      // (Over a sea cliff a wall stands in the railing's place: seacliff.ts.)
      if (!walled[i]) for (let p = a0 + 1; p <= a1 - 1; p += 2.4) { const [x, z] = axis === 0 ? [p, edge] : [edge, p]; s.cyl(x, CURB_H + 0.5, z, 0.035, 1.0, IRON, 4); }
      if (!walled[i]) box(s, mid, CURB_H + 1.0, edge, len - 2, 0.06, 0.06, IRON);
      if (!walled[i]) box(s, mid, CURB_H + 0.55, edge, len - 2, 0.04, 0.04, IRON);
      for (let p = a0 + 10; p < a1 - 6; p += 20) {
        // (A bench a metre in from the railing, its back to the street.)
        const ac = edge - out * 1.1;
        if (CT?.quayBench) CT.quayBench(s, axis, p, ac, out);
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

