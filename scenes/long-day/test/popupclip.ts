// Test: no two pieces of a pop-up block pass through each other at any point of its opening. It
// builds one block (popup-buildings-town.ts ppBlock) for each layout in LAYOUTS and a few seeds, poses
// every vertex as the card material does (posePP below mirrors PP_GLSL in popup-cards.ts), and
// sweeps the flipping half from open to folded for each of the four flip codes, with the pieces'
// angle b at θ / 2, then poses the open block with the pieces' overshoot either way. At every pose
// it tests every triangle of one piece against every triangle of another (Möller's
// triangle-triangle test behind a sweep-and-prune broadphase).
//
// A crossing's depth is its smaller side: for each of the two triangles, how far its vertices reach
// past the other's plane on the side with less of it, and the smaller of the two, and no more than
// the length of the segment the two triangles share. Pieces stand on
// the panel and touch it and each other along their feet and the fold, which gives a depth of 0.
// A panel quarter is not tested against a piece standing on it at all, nor a quarter's middle house
// against a row house. The test lists, per block
// and flip code, the piece pairs that cross and the worst few, and fails if any pair crosses by
// more than DEPTH.
import * as THREE from "three@0.187.0";
import { mulberry32 } from "../src/rng.ts";
import { PpCards, ppPart } from "../src/city-popup/popup-cards.ts";
import type { PpPiece } from "../src/city-popup/popup-cards.ts";
import { PB, PpBlocks } from "../src/city-popup/popup-blocks.ts";
import { ppBlock } from "../src_world/designs/themes/popup-buildings-town.ts";
import type { PpLayout } from "../src_world/designs/themes/popup-buildings-town.ts";

const proc = (globalThis as any).process;
// A crossing deeper than DEPTH (m) fails. Distances under EPS (m) from a plane count as on it.
const DEPTH = 0.05, EPS = 1e-4;
// The layouts tried: every centre piece, with rows of each kind and corner shops, then blocks of named lots.
// (PPCLIP in the environment picks some, by centre piece or by the first two letters of their lots.)
const LAYOUTS: PpLayout[] = ([
  { centre: null, rows: "plain" }, { centre: "tower", rows: "plain" }, { centre: "hall" }, { centre: "vee" }, { centre: "tree" },
  { centre: "clock", rows: "gable", corners: true }, { centre: "market", rows: "terrace", corners: true }, { centre: null, rows: "mixed", corners: true },
  { centre: "flats", rows: "mixed", corners: true }, { centre: "church", rows: "gable", corners: "fire" }, { centre: "theatre", rows: "mixed", corners: true },
  { centre: "school", rows: "terrace", corners: "fire" }, { centre: "park" },
  // (The named buildings of popup-town.ts PT_LOTS: each on a half row's inner lot, its outer lot and alone
  // on it, at a corner and in a quarter's middle, beside the others.)
  { centre: null, corners: true, lots: "pq,qp,cp,pc,qc,cq,pp,qq|pqpq|pcq" }, { centre: null, corners: true, lots: "ft,wf,tw,ff,tt,ww,fw,wt|ftwk|srft" },
  { centre: null, corners: true, lots: "sn,rn,en,e,uu,ll,ru,ur|nhun|rnlu" }, { centre: "fan", corners: true, lots: "f,t,w,p,q,c,r,s|kftw|s" },
  { centre: "castle", corners: true, lots: "n,u,l,e,r,f,s,n|hnuk|s" }, { centre: "honeycomb", corners: true, lots: "n,t,l,w,u,n,e,q|unhk|rs" },
  { centre: "slots", corners: true, lots: "e,l,u,n,e,l,u,n|uhnk|r" }, { centre: "brook-ns", corners: true, lots: "cs,sc,c,s,sp,cr,cc,ss|kphf|cs" },
  { centre: "brook-ne", corners: true, lots: "cs,sc,sn,s,sp,cr,cc,ss|kphf|cs" },
] as PpLayout[]).filter((l) => !proc?.env?.PPCLIP || [String(l.centre), l.lots ? l.lots.slice(0, 2) : ""].some((k) => proc.env.PPCLIP.split(",").includes(k)));
const SEEDS = [11, 12, 13], STEPS = 24, HALF_BLOCK = 21;

type ClipV2 = [number, number];
type ClipV3 = [number, number, number];

// ---- The fold -------------------------------------------------------------------------------------
// posePP mirrors PP_GLSL's ppPose (src/city-popup/popup-cards.ts) line for line, with uPpTime 0, and
// must change whenever PP_GLSL does. GLSL's constants are kept as written there.
const PP_PI = 3.14159265, PP_HALF = 1.5707963;
const dot3 = (a: ClipV3, b: ClipV3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: ClipV3, b: ClipV3): ClipV3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add3 = (a: ClipV3, b: ClipV3): ClipV3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a: ClipV3, b: ClipV3): ClipV3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul3 = (a: ClipV3, k: number): ClipV3 => [a[0] * k, a[1] * k, a[2] * k];
const norm3 = (a: ClipV3): ClipV3 => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const pcClamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
function ppRot(v: ClipV3, a: ClipV3, t: number): ClipV3 {
  const c = Math.cos(t), s = Math.sin(t), x = cross3(a, v), k = dot3(a, v) * (1 - c);
  return [v[0] * c + x[0] * s + a[0] * k, v[1] * c + x[1] * s + a[1] * k, v[2] * c + x[2] * s + a[2] * k];
}
const ppRot2 = (v: ClipV2, a: number): ClipV2 => { const c = Math.cos(a), s = Math.sin(a); return [c * v[0] - s * v[1], s * v[0] + c * v[1]]; };
const ppAng2 = (a: ClipV2, b: ClipV2) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
const ppSinc = (x: number) => Math.abs(x) < 1e-4 ? 1 - x * x / 6 : Math.sin(x) / x;
function ppLean(k: number, b: number): number {
  const bs = Math.acos(1 / Math.max(k, 1.001));
  if (b <= bs) return b * Math.max(1, (PP_HALF - bs) / bs);
  return Math.min(PP_HALF, Math.max(b, PP_PI - b - Math.asin(Math.min(k * Math.cos(b), 1))));
}
function ppRidge(s0: number, L: number, b: number): ClipV2 {
  const m = s0 * Math.sin(b) + Math.sqrt(Math.max(L * L - s0 * s0 * Math.cos(b) * Math.cos(b), 0));
  return [-Math.sin(b) * m, Math.cos(b) * m];
}
function ppArch(s0: number, H0: number, sg: number, o: number, side: number, th: number): [ClipV2, ClipV2] {
  const b = 0.5 * th, r0 = (s0 * s0 + H0 * H0) / (2 * H0), ps = H0 > s0 ? PP_PI - Math.asin(s0 / r0) : Math.asin(s0 / r0), l = r0 * ps;
  const k = (1 - Math.sin(b)) / r0, c = l * ppSinc(0.5 * k * l);
  const R = ppRidge(s0, c, b), B: ClipV2 = side < 0 ? [-s0, 0] : [s0 * Math.cos(th), s0 * Math.sin(th)];
  const eh: ClipV2 = [(R[0] - B[0]) / c, (R[1] - B[1]) / c], nh: ClipV2 = side < 0 ? [-eh[1], eh[0]] : [eh[1], -eh[0]];
  const psi = 0.5 * k * l, a = psi - 0.5 * k * sg, w = sg * ppSinc(0.5 * k * sg), ta = psi - k * sg;
  const T: ClipV2 = [Math.cos(ta) * eh[0] + Math.sin(ta) * nh[0], Math.cos(ta) * eh[1] + Math.sin(ta) * nh[1]];
  const N: ClipV2 = [-Math.sin(ta) * eh[0] + Math.cos(ta) * nh[0], -Math.sin(ta) * eh[1] + Math.cos(ta) * nh[1]];
  const ca = w * Math.cos(a), sa = w * Math.sin(a);
  const P: ClipV2 = [B[0] + ca * eh[0] + sa * nh[0] + o * N[0], B[1] + ca * eh[1] + sa * nh[1] + o * N[1]];
  return [P, side < 0 ? T : [-T[0], -T[1]]];
}
// A block's state as the texture holds it: θ, b and the flip code (0 +x, 1 -x, 2 +z, 3 -z).
interface PpState { th: number; b: number; code: number }
// The vertex attributes PpCards.build writes, each 4 floats per vertex (the half floats read back
// as floats).
interface PpAttrs { aBld: Float32Array; aPk: Float32Array; aPar: Float32Array; aFlap: Float32Array }
// Vertex i's folded position and normal at state st.
function posePP(p: ClipV3, n: ClipV3, A: PpAttrs, i: number, st: PpState): [ClipV3, ClipV3] {
  const o = i * 4, aBld = A.aBld.subarray(o, o + 4), aPk = A.aPk.subarray(o, o + 4), aPar = A.aPar.subarray(o, o + 4), aFlap = A.aFlap.subarray(o, o + 4);
  const pc = Math.trunc(aBld[3] + 0.5), code = Math.trunc(st.code + 0.5), lineX = code < 2;
  const mech = lineX ? (pc >> 5) & 7 : (pc >> 2) & 7;
  const k = lineX ? aPk[0] : aPk[1], th = mech === 7 ? 0 : st.th, b = 0.5 * th;
  const C: ClipV3 = [aBld[0], aBld[2], aBld[1]];
  // The flap.
  const kind = pc & 3, uPpTime = 0;
  const fa = aPk[2] * (kind === 1 ? st.b : Math.min(1, Math.max(-0.3, b / (0.8 * PP_HALF)))) + (kind === 2 ? aPk[3] * uPpTime : 0);
  const fx: ClipV3 = [Math.cos(aFlap[3]), 0, -Math.sin(aFlap[3])], F = add3(C, [aFlap[0], aFlap[1], aFlap[2]]);
  if (kind === 3) p = sub3(p, mul3(fx, dot3(sub3(p, F), fx) * Math.max(fa, 0)));
  else { p = add3(F, ppRot(sub3(p, F), fx, fa)); n = ppRot(n, fx, fa); }
  if (mech === 7) return [p, norm3(n)];
  // The section.
  const d: ClipV3 = code === 0 ? [1, 0, 0] : code === 1 ? [-1, 0, 0] : code === 2 ? [0, 0, 1] : [0, 0, -1];
  const up: ClipV3 = [0, 1, 0], ax = cross3(d, up);
  const r = sub3(p, C);
  const s = dot3(r, d), h = r[1];
  let t = dot3(r, ax), q: ClipV2, nq: ClipV2 = [dot3(n, d), n[1]], nt = dot3(n, ax);
  const e: ClipV2 = [Math.cos(th), Math.sin(th)];
  if (mech <= 2) {
    const m1: ClipV2 = s < 0 ? [1, 0] : e;
    let m2: ClipV2;
    if (mech === 0) m2 = s < 0 ? [0, 1] : [-Math.sin(th), Math.cos(th)];
    else if (mech === 1) m2 = [-Math.sin(b), Math.cos(b)];
    else { const lam = ppLean(k, b); m2 = s < 0 ? [Math.sin(lam), Math.cos(lam)] : ppRot2([-Math.sin(lam), Math.cos(lam)], th); }
    q = [s * m1[0] + h * m2[0], s * m1[1] + h * m2[1]];
    nq = [m2[1] * nq[0] - m1[1] * nq[1], -m2[0] * nq[0] + m1[0] * nq[1]]; nt *= m1[0] * m2[1] - m2[0] * m1[1];
  } else if (mech === 3) {
    const s0 = aPar[0], L = aPar[1];
    const R = ppRidge(s0, L, b), R0: ClipV2 = [0, Math.sqrt(Math.max(L * L - s0 * s0, 0))];
    const B0: ClipV2 = s < 0 ? [-s0, 0] : [s0, 0], B: ClipV2 = s < 0 ? B0 : [s0 * e[0], s0 * e[1]];
    const ph = ppAng2([R0[0] - B0[0], R0[1] - B0[1]], [R[0] - B[0], R[1] - B[1]]);
    const w = ppRot2([s - B0[0], h - B0[1]], ph);
    q = [B[0] + w[0], B[1] + w[1]]; nq = ppRot2(nq, ph);
  } else if (mech === 4) {
    const side = s < 0 ? -1 : 1;
    const [P, T] = ppArch(aPar[0], aPar[1], aPar[2], aPar[3], side, th);
    const [, T0] = ppArch(aPar[0], aPar[1], aPar[2], aPar[3], side, 0);
    q = [P[0] - k * Math.sin(b), P[1] + k * Math.cos(b)]; nq = ppRot2(nq, ppAng2(T0, T));
  } else {
    // A V-fold (or one of the cross's two).
    const fw: ClipV3 = lineX ? [0, 0, 1] : [1, 0, 0];
    const al = mech === 6 ? 0.7853982 : Math.abs(aPar[2]), be = mech === 6 ? PP_HALF : aPar[3];
    const sa = mech === 6 ? (dot3(r, fw) >= 0 ? 1 : -1) : (aPar[2] >= 0 ? 1 : -1);
    const O: ClipV3 = mech === 6 ? C : add3(C, [aPar[0], 0, aPar[1]]), axp = mul3(fw, sa);
    const g1 = sub3(mul3(axp, Math.cos(al)), mul3(d, Math.sin(al))), g20 = add3(mul3(axp, Math.cos(al)), mul3(d, Math.sin(al))), g2 = ppRot(g20, ax, th);
    const Rr = Math.sqrt(Math.cos(al) * Math.cos(al) + Math.sin(al) * Math.sin(al) * Math.sin(b) * Math.sin(b));
    const kk = Math.atan2(Math.sin(al) * Math.sin(b), Math.cos(al)) + Math.acos(pcClamp(Math.cos(be) / Rr, -1, 1)), k0 = Math.acos(pcClamp(Math.cos(be) / Math.cos(al), -1, 1));
    const rr = add3(mul3(axp, Math.cos(kk)), mul3(sub3(mul3(up, Math.cos(b)), mul3(d, Math.sin(b))), Math.sin(kk))), r0 = add3(mul3(axp, Math.cos(k0)), mul3(up, Math.sin(k0)));
    let P: ClipV3, N: ClipV3;
    if (s < 0) {
      const m0 = norm3(sub3(r0, mul3(g1, dot3(r0, g1)))), m = norm3(sub3(rr, mul3(g1, dot3(rr, g1))));
      const ps = Math.atan2(dot3(cross3(m0, m), g1), dot3(m0, m));
      P = add3(O, ppRot(sub3(p, O), g1, ps)); N = ppRot(n, g1, ps);
    } else {
      const p2 = add3(O, ppRot(sub3(p, O), ax, th)), n2 = ppRot(n, ax, th);
      const m0 = norm3(ppRot(sub3(r0, mul3(g20, dot3(r0, g20))), ax, th)), m = norm3(sub3(rr, mul3(g2, dot3(rr, g2))));
      const ps = Math.atan2(dot3(cross3(m0, m), g2), dot3(m0, m));
      P = add3(O, ppRot(sub3(p2, O), g2, ps)); N = ppRot(n2, g2, ps);
    }
    const rp = sub3(P, C); q = [dot3(rp, d), rp[1]]; t = dot3(rp, ax); nq = [dot3(N, d), N[1]]; nt = dot3(N, ax);
  }
  // The overshoot once landed.
  { // (PP_GLSL's sink into the half's panel when nearly folded.)
    const u = Math.min(1, Math.max(0, (b - 0.93 * PP_HALF) / (0.055 * PP_HALF))), k = u * u * (3 - 2 * u), hn: ClipV2 = s < 0 ? [0, 1] : [-e[1], e[0]];
    if (mech !== 0) { const el = (q[0] * hn[0] + q[1] * hn[1] + 0.12) * k; q = [q[0] - hn[0] * el, q[1] - hn[1] * el]; }
  }
  q[0] += (st.b - b) * q[1];
  const P = add3(add3(add3(C, mul3(d, q[0])), mul3(up, q[1])), mul3(ax, t));
  return [P, norm3(add3(add3(mul3(d, nq[0]), mul3(up, nq[1])), mul3(ax, nt)))];
}

// ---- Triangle against triangle ----------------------------------------------------------------------
// Möller's test (1997) on triangles a and b (9 floats each, in one array at offsets ia and ib):
// the crossing's depth (its smaller side, as the header says), or -1 when they do not cross or lie
// in one plane.
function triTri(X: Float64Array, ia: number, ib: number): number {
  const dists = (pa: number, pb: number, out: number[]) => {
    const ux = X[pa + 3] - X[pa], uy = X[pa + 4] - X[pa + 1], uz = X[pa + 5] - X[pa + 2], vx = X[pa + 6] - X[pa], vy = X[pa + 7] - X[pa + 1], vz = X[pa + 8] - X[pa + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz);
    if (L < 1e-12) return null;
    nx /= L; ny /= L; nz /= L;
    const d0 = -(nx * X[pa] + ny * X[pa + 1] + nz * X[pa + 2]);
    for (let j = 0; j < 3; j++) { const v = nx * X[pb + j * 3] + ny * X[pb + j * 3 + 1] + nz * X[pb + j * 3 + 2] + d0; out[j] = Math.abs(v) < EPS ? 0 : v; }
    return [nx, ny, nz] as ClipV3;
  };
  const db = [0, 0, 0], da = [0, 0, 0];
  const N1 = dists(ia, ib, db); if (!N1) return -1;
  if ((db[0] > 0 && db[1] > 0 && db[2] > 0) || (db[0] < 0 && db[1] < 0 && db[2] < 0)) return -1;
  const N2 = dists(ib, ia, da); if (!N2) return -1;
  if ((da[0] > 0 && da[1] > 0 && da[2] > 0) || (da[0] < 0 && da[1] < 0 && da[2] < 0)) return -1;
  if (da[0] === 0 && da[1] === 0 && da[2] === 0) return -1;   // (in one plane: a contact)
  const D = cross3(N1, N2), ax = Math.abs(D[0]) >= Math.abs(D[1]) && Math.abs(D[0]) >= Math.abs(D[2]) ? 0 : Math.abs(D[1]) >= Math.abs(D[2]) ? 1 : 2;
  // (Each triangle's stretch of the line where the two planes meet, projected on axis ax.)
  const span = (p: number, dd: number[]): ClipV2 | null => {
    const v = [X[p + ax], X[p + 3 + ax], X[p + 6 + ax]];
    let iso = -1;
    if (dd[0] * dd[1] > 0) iso = 2; else if (dd[0] * dd[2] > 0) iso = 1; else if (dd[1] * dd[2] > 0 || dd[0] !== 0) iso = 0; else if (dd[1] !== 0) iso = 1; else if (dd[2] !== 0) iso = 2;
    if (iso < 0) return null;
    const o1 = (iso + 1) % 3, o2 = (iso + 2) % 3;
    const at = (j: number) => dd[iso] === dd[j] ? v[j] : v[iso] + (v[j] - v[iso]) * dd[iso] / (dd[iso] - dd[j]);
    const x0 = at(o1), x1 = at(o2);
    return x0 < x1 ? [x0, x1] : [x1, x0];
  };
  const A = span(ia, da), B = span(ib, db);
  if (!A || !B || A[1] < B[0] - EPS || B[1] < A[0] - EPS) return -1;
  const side = (dd: number[]) => Math.min(Math.max(0, ...dd), Math.max(0, ...dd.map((x) => -x)));
  // (The length of the segment the two share, so that two triangles meeting only at a point of
  // their edges count as touching.)
  const shared = (Math.min(A[1], B[1]) - Math.max(A[0], B[0])) * Math.hypot(D[0], D[1], D[2]) / Math.abs(D[ax]);
  return Math.max(0, Math.min(side(da), side(db), shared));
}

// ---- The blocks ------------------------------------------------------------------------------------
// (`src` is the packed vertex each of the n drawn ones comes from.)
interface Block {
  name: string; n: number; src: ArrayLike<number>; pos: Float32Array; nrm: Float32Array; A: PpAttrs;
  pieceOf: Int32Array; labels: string[]; mechs: PpPiece["mech"][]; skip: Set<string>;
}
// What called PpCards.piece: the function in the stack that drew it.
const KINDS: [RegExp, string][] = [[/ptRow/, "house"], [/ptCorner/, "corner"], [/ptCentre/, "centre"], [/ptBrook/, "brook"], [/kgHouse/, "house"], [/kgCorner/, "corner"], [/kgCentre/, "centre"], [/kgParkLot/, "park lot"], [/kgPond/, "pond"], [/ppFlats|Flats/, "flats"], [/ppChurch|Church/, "church"], [/ppTheatre|Theatre/, "theatre"], [/ppSchool|School/, "school"], [/ppFireStation|Fire/, "fire station"], [/ppWindmill|Windmill/, "windmill"], [/ppBandstand|Bandstand/, "bandstand"], [/ppArchBridge|Bridge/, "arch bridge"], [/ppPark/, "park"], [/ppGableHouse|Gable/, "gable house"], [/ppTerraceHouse|Terrace/, "terrace house"], [/ppTurretShop|Turret/, "corner shop"], [/ppClockTower|Clock/, "clock tower"], [/ppMarketHall|Market/, "market hall"], [/ppBuilding/, "row"], [/ppTree/, "tree"], [/ppTower/, "tower"], [/ppHall/, "hall"], [/ppVee/, "vee"], [/ppGreatTree/, "great tree"], [/ppBlock/, "panel"]];
function makeBlock(layout: PpLayout, seed: number): Block {
  const blocks = new PpBlocks(), cards = new PpCards(blocks), callers: string[] = [];
  const piece = cards.piece.bind(cards);
  (cards as any).piece = (p: PpPiece) => {
    const lines = (new Error().stack ?? "").split("\n").slice(2);
    let k = "";
    for (const l of lines) { const hit = KINDS.find(([re]) => re.test(l)); if (hit) { k = hit[1]; break; } }
    callers.push(k); piece(p);
  };
  ppBlock(cards, -HALF_BLOCK, HALF_BLOCK, -HALF_BLOCK, HALF_BLOCK, mulberry32(seed), layout);
  // (PpCards.build forgets its runs and pieces: read them first.)
  const priv = cards as unknown as { runs: { from: number; piece: number }[]; pieces: PpPiece[] };
  const runs = priv.runs.slice(), pieces = priv.pieces.slice();
  const g = cards.build(new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial())!;
  const geo = (g.children[1] as THREE.Mesh).geometry, idx = geo.index!.array, n = idx.length;
  // (Half floats and byte normals read back as floats, a value for each vertex the index draws. The
  // index lists the vertices by part, each part in the order drawn: popup-cards.ts ppByPart.)
  const arr = (k: string) => {
    const a = geo.getAttribute(k) as THREE.BufferAttribute, src = a.array, w = a.itemSize;
    const f = a instanceof THREE.Float16BufferAttribute ? Float32Array.from(src as Uint16Array, (h) => THREE.DataUtils.fromHalfFloat(h))
      : src instanceof Int8Array ? Float32Array.from(src, (x) => Math.max(x / 127, -1)) : src as Float32Array;
    const out = new Float32Array(n * w);
    for (let v = 0; v < n; v++) for (let j = 0; j < w; j++) out[v * w + j] = f[idx[v] * w + j];
    return out;
  };
  const drawn = new Int32Array(n);
  runs.forEach((r, i) => drawn.fill(r.piece, r.from, i + 1 < runs.length ? runs[i + 1].from : n));
  const pieceOf = Int32Array.from([0, 1, 2].flatMap((k) => [...drawn].filter((p) => ppPart(pieces[p]) === k)));
  const labels = pieces.map((p, i) => `${callers[i] || "?"} #${i} (${p.mech[0]}/${p.mech[1]})`);
  // A panel quarter is not tested against a piece with a foot on it.
  const pos = arr("position"), y0 = pieces[0].block.y0, skip = new Set<string>(), quarters: [number, number, number][] = [];
  pieces.forEach((p, i) => {
    if (p.mech[0] !== "flat") return;
    let sx = 0, sz = 0, c = 0;
    for (let v = 0; v < n; v++) if (pieceOf[v] === i) { sx += pos[v * 3] - p.block.x; sz += pos[v * 3 + 2] - p.block.z; c++; }
    quarters.push([i, Math.sign(sx / c), Math.sign(sz / c)]);
  });
  for (let v = 0; v < n; v++) {
    const i = pieceOf[v], p = pieces[i];
    if (p.mech[0] === "flat" || pos[v * 3 + 1] - y0 > 0.05) continue;
    const x = pos[v * 3] - p.block.x, z = pos[v * 3 + 2] - p.block.z;
    for (const [q, qx, qz] of quarters) if (x * qx >= -0.01 && z * qz >= -0.01) skip.add(`${Math.min(q, i)} ${Math.max(q, i)}`);
  }
  // A house in a quarter's middle (a spine house) is not tested against a row building (an edge
  // piece): the two move differently and brush through each other early in a fold, as accepted for
  // the denser blocks (popup-buildings-town.ts).
  pieces.forEach((p, i) => pieces.forEach((o, j) => {
    if (i < j && callers[i] === "house" && callers[j] === "house" && (p.mech[0] === "spine") !== (o.mech[0] === "spine")) skip.add(`${i} ${j}`);
  }));
  return {
    name: `${layout.centre ?? "no centre"}, ${layout.lots ?? `${layout.rows ?? "plain"} rows`}${layout.corners ? ", corners" : ""}, seed ${seed}`, n, src: idx, pos, nrm: arr("normal"),
    A: { aBld: arr("aBld"), aPk: arr("aPk"), aPar: arr("aPar"), aFlap: arr("aFlap") },
    pieceOf, labels, mechs: pieces.map((p) => p.mech), skip,
  };
}

// The crossings at one pose: for each pair of pieces that cross, its deepest crossing.
interface Hit { dep: number; t: number; u: number }
function crossings(B: Block, st: PpState): Map<string, Hit> {
  const nt = B.n / 3, X = new Float64Array(B.n * 3), posed = new Map<number, number>();
  for (let v = 0; v < B.n; v++) {
    // (A vertex several triangles share is posed once.)
    const q = posed.get(B.src[v]);
    if (q !== undefined) { X[v * 3] = X[q * 3]; X[v * 3 + 1] = X[q * 3 + 1]; X[v * 3 + 2] = X[q * 3 + 2]; continue; }
    posed.set(B.src[v], v);
    const [P] = posePP([B.pos[v * 3], B.pos[v * 3 + 1], B.pos[v * 3 + 2]], [B.nrm[v * 3], B.nrm[v * 3 + 1], B.nrm[v * 3 + 2]], B.A, v, st);
    X[v * 3] = P[0]; X[v * 3 + 1] = P[1]; X[v * 3 + 2] = P[2];
  }
  // (Each triangle's bounds, and each piece's triangles and bounds.)
  const lo = new Float64Array(nt * 3), hi = new Float64Array(nt * 3), np = B.labels.length;
  const tris: number[][] = Array.from({ length: np }, () => []), plo = Array.from({ length: np }, () => [Infinity, Infinity, Infinity]), phi = Array.from({ length: np }, () => [-Infinity, -Infinity, -Infinity]);
  for (let t = 0; t < nt; t++) {
    const pc = B.pieceOf[t * 3];
    tris[pc].push(t);
    for (let a = 0; a < 3; a++) {
      const x0 = X[t * 9 + a], x1 = X[t * 9 + 3 + a], x2 = X[t * 9 + 6 + a];
      lo[t * 3 + a] = Math.min(x0, x1, x2) - EPS; hi[t * 3 + a] = Math.max(x0, x1, x2) + EPS;
      plo[pc][a] = Math.min(plo[pc][a], lo[t * 3 + a]); phi[pc][a] = Math.max(phi[pc][a], hi[t * 3 + a]);
    }
  }
  const inBox = (t: number, l: number[], h: number[]) => lo[t * 3] <= h[0] && hi[t * 3] >= l[0] && lo[t * 3 + 1] <= h[1] && hi[t * 3 + 1] >= l[1] && lo[t * 3 + 2] <= h[2] && hi[t * 3 + 2] >= l[2];
  const out = new Map<string, Hit>();
  for (let i = 0; i < np; i++) for (let j = i + 1; j < np; j++) {
    if (B.skip.has(`${i} ${j}`)) continue;
    const l = [Math.max(plo[i][0], plo[j][0]), Math.max(plo[i][1], plo[j][1]), Math.max(plo[i][2], plo[j][2])], h = [Math.min(phi[i][0], phi[j][0]), Math.min(phi[i][1], phi[j][1]), Math.min(phi[i][2], phi[j][2])];
    if (l[0] > h[0] || l[1] > h[1] || l[2] > h[2]) continue;
    // (Sweep and prune along x over the triangles of each inside the two pieces' common box.)
    const ev: number[] = [];
    for (const t of tris[i]) if (inBox(t, l, h)) ev.push(t);
    const na = ev.length;
    for (const t of tris[j]) if (inBox(t, l, h)) ev.push(t);
    if (!na || ev.length === na) continue;
    ev.sort((a, b) => lo[a * 3] - lo[b * 3]);
    const live: number[] = [];
    let worst: Hit = { dep: -1, t: -1, u: -1 };
    for (const t of ev) {
      const x = lo[t * 3];
      for (let k = live.length - 1; k >= 0; k--) if (hi[live[k] * 3] < x) { live[k] = live[live.length - 1]; live.pop(); }
      const mine = B.pieceOf[t * 3] === i;
      for (const u of live) {
        if ((B.pieceOf[u * 3] === i) === mine) continue;
        if (lo[t * 3 + 1] > hi[u * 3 + 1] || hi[t * 3 + 1] < lo[u * 3 + 1] || lo[t * 3 + 2] > hi[u * 3 + 2] || hi[t * 3 + 2] < lo[u * 3 + 2]) continue;
        const dep = triTri(X, t * 9, u * 9);
        if (dep > worst.dep) worst = { dep, t, u };
      }
      live.push(t);
    }
    if (worst.dep > 0) out.set(`${i} ${j}`, worst);
  }
  return out;
}

// Where triangle t is drawn, open: its middle (x, y over the panel, z).
function where(B: Block, t: number): string {
  const c = [0, 1, 2].map((a) => (B.pos[t * 9 + a] + B.pos[t * 9 + 3 + a] + B.pos[t * 9 + 6 + a]) / 3 - (a === 1 ? B.A.aBld[t * 12 + 2] : 0));
  return `(${c.map((v) => v.toFixed(2)).join(", ")})`;
}

// ---- The sweep -------------------------------------------------------------------------------------
const t0 = Date.now(), fails: string[] = [];
let poses = 0;
const states: [string, number, number][] = [];
for (let k = 0; k <= STEPS; k++) { const th = PB.folded * k / STEPS; states.push([`θ ${th.toFixed(2)}`, th, th / 2]); }
states.push(["overshoot b -0.07", 0, -PB.over], ["overshoot b +0.07", 0, PB.over]);
for (const layout of LAYOUTS) for (const seed of SEEDS) {
  const B = makeBlock(layout, seed);
  console.log(`${B.name}: ${B.labels.length} pieces, ${B.n / 3} triangles`);
  for (let code = 0; code < 4; code++) {
    // (Each crossing pair's deepest crossing over the sweep, and where.)
    const worst = new Map<string, { dep: number; at: string; t: number; u: number }>();
    for (const [at, th, b] of states) {
      poses++;
      for (const [key, x] of crossings(B, { th, b, code })) {
        const w = worst.get(key);
        if (!w || x.dep > w.dep) worst.set(key, { ...x, at });
      }
    }
    const list = [...worst].sort((a, b) => b[1].dep - a[1].dep), bad = list.filter(([, w]) => w.dep > DEPTH);
    const line = code < 2 ? "fold along z" : "fold along x";
    console.log(`  flip code ${code} (${line}): ${list.length} crossing piece pairs, ${bad.length} deeper than ${DEPTH} m`);
    for (const [key, w] of list.slice(0, 5)) {
      const [i, j] = key.split(" ").map(Number);
      console.log(`    ${w.dep.toFixed(3)} m at ${w.at}: ${B.labels[i]} x ${B.labels[j]}; drawn at ${where(B, w.t)} and ${where(B, w.u)}`);
    }
    if (bad.length) fails.push(`${B.name}, flip code ${code}: ${bad.length} piece pairs cross by more than ${DEPTH} m (worst ${bad[0][1].dep.toFixed(3)} m at ${bad[0][1].at})`);
  }
}
console.log(`posed ${poses} block states in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
for (const f of fails) console.log("FAIL " + f);
if (fails.length) proc.exitCode = 1;
