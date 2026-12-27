// Building types: the wharves, the station and the school, of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md). They are drawn with the kit in streetferry.ts and the shared pieces in streetraven.ts,
// in the kit's frame: p along the front with the door in the farther half, n in from the front wall's line and y up. A type's model picks one of its shapes and everything a shape leaves open.
import type { BuildingType } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbFace } from "./streetblocks.ts";
import type { FykKit, FykLine, FykP, FykPane } from "./streetferry.ts";
import { shade } from "./colour.ts";
import { FACADE } from "./facadetiles.ts";
import { SB_ARCHED, SB_G, sbFlat, sbPic, sbQ, sbRound, sbVar } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { FYK_WARM, fykBar, fykBox, fykDoor, fykGaps, fykLamp, fykLo, fykMass, fykMix, fykPipe, fykRoof, fykTaper } from "./streetferry.ts";
import { RVN_TILES, rvnStack, rvnStart } from "./streetraven.ts";
import { houseEnd, houseGable, houseLess, houseOut, houseQuad, houseTop, houseTri, houseY } from "./kit/house.ts";
import { KIT_SHINE, kitFine } from "./kit/kit.ts";

// ---- what the types share ------------------------------------------------------------------------------
// A small iron window under an arched head, a mill's wide one, and a school's tall white sash.
const RVW_IRON: SbCrop = [sbVar(FACADE.VICT_MILL, 2), 33, 10, 95, 99], RVW_WIDE: SbCrop = [FACADE.VICT_MILL, 17, 8, 111, 105], RVW_SASH: SbCrop = [sbVar(FACADE.VICT_SASH, 2), 38, 20, 90, 106];
const RVW_BLACK = 0x24262a, RVW_CREAM = 0xe2d8c0, RVW_WOOD = [0x4a6254, 0x74483a, 0x4c5c68, 0x7a6a50], RVW_LEAD = 0x7f888c;
// Windows of one picture in a row on a face: n of them over t0..t1, w wide, from u to v, without those that would touch a hole.
function rvwWins(K: FykKit, G: SbFace, t0: number, t1: number, n: number, w: number, u: number, v: number, crop: SbCrop, c: number, H: readonly FykPane[] = [], o = 0.03) {
  for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; if (!H.some((h) => h.a < t + w / 2 + 0.15 && h.z > t - w / 2 - 0.15 && h.u < v && h.v > u)) sbPic(G, t - w / 2, t + w / 2, o, u, v, crop, c, K.cell++); }
}
// A gable's wall that stands over its roof, `th` thick, from the height yb up to the outline L, with a coping of `cap`.
function rvwCrest(K: FykKit, L: FykLine, n: number, th: number, yb: number, c: number, cap: number) {
  for (let i = 0; i + 1 < L.length; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0; houseTop(K, y1);
    if (dx > 0.02) { houseQuad(K, [x0, n, yb], [x1, n, yb], [x1, n, y1], [x0, n, y0], [0, -1, 0], c); houseQuad(K, [x0, n + th, yb], [x1, n + th, yb], [x1, n + th, y1], [x0, n + th, y0], [0, 1, 0], shade(c, 0.9)); }
    const h: FykP = dx > 0.02 ? [y0 - y1, 0, dx] : [y1 > y0 ? -1 : 1, 0, 0]; houseQuad(K, [x0, n - 0.07, y0], [x1, n - 0.07, y1], [x1, n + th, y1], [x0, n + th, y0], h, shade(cap, 1.04));
    const e = 0.2, l = Math.hypot(dx, y1 - y0) || 1, q = dx > 0.02 ? Math.min(e * l / dx, 0.7) : 0; if (q) houseQuad(K, [x0, n - 0.07, y0], [x1, n - 0.07, y1], [x1, n - 0.07, y1 - q], [x0, n - 0.07, y0 - q], [0, -1, 0], cap);
  }
}
// The wall that rises 0.45 m over the eaves between this building and its neighbour at a0, as the Brick Order has it. Each building of a row draws the one at its own a0 (streetraven.ts rvnRoof).
function rvwParty(K: FykKit, L: FykLine) {
  if (K.b.flank[0] !== "party") return; const low = K.left, q0 = low ? 0.002 : K.w - 0.3, q1 = low ? 0.3 : K.w - 0.002, c = shade(K.wall, 0.9), P = (p: number, n: number, h: number) => [p, n, h] as const;
  for (let i = 0; i + 1 < L.length; i++) { const [a, u] = L[i], [z, v] = L[i + 1]; houseQuad(K, P(q0, a, u + 0.45), P(q1, a, u + 0.45), P(q1, z, v + 0.45), P(q0, z, v + 0.45), [0, 0, 1], shade(K.wall, 1.1)); for (const [q, h] of [[q0, -1], [q1, 1]] as const) houseQuad(K, P(q, a, u - 0.1), P(q, z, v - 0.1), P(q, z, v + 0.45), P(q, a, u + 0.45), [h, 0, 0], c); }
  fykBox(K, q0, q1, L[0][0], L[0][0] + 0.02, L[0][1] - 0.1, L[0][1] + 0.45, c, "f");
}
// A flat disc of m sides in a plane of constant p ("p") or n ("n"), facing the way k points.
function rvwDisc(K: FykKit, ax: "p" | "n", at: number, x: number, y: number, r: number, k: 1 | -1, c: number, m = 8, tag?: number) {
  const q = (i: number): FykP => { const f = (i + 0.5) / m * Math.PI * 2, u = x + Math.cos(f) * r, v = y + Math.sin(f) * r; return ax === "p" ? [at, u, v] : [u, at, v]; }, h: FykP = ax === "p" ? [k, 0, 0] : [0, k, 0]; for (let i = 1; i + 1 < m; i++) houseTri(K, q(0), q(i), q(i + 1), h, c, tag);
}
// A gas lamp on a bracket beside the door.
const rvwLamp = (K: FykKit) => { const p = K.q0 - 0.35; if (p > 0.4 && K.room > 0.3) { fykLamp(K, p, -0.2, 2.7); kitFine(K, () => fykBox(K, p - 0.03, p + 0.03, -0.2, 0, 3.1, 3.16, RVW_BLACK, "flr")); } };
// A row of blocks in the place of painted letters, too worn to read, over t0..t1.
function rvwLetters(K: FykKit, G: SbFace, t0: number, t1: number, o: number, u: number, v: number, c: number) {
  kitFine(K, () => { let t = t0, i = 0; const h = v - u; while (t < t1 - h * 0.3 && i < 40) { const w = h * (0.45 + 0.35 * K.M(200 + i)); if (K.M(240 + i) > 0.16 || !i) { const e = Math.min(t1, t + w); if (i % 3 === 1) { sbQ(G, t, t + (e - t) * 0.4, o, u, v, c); sbQ(G, t + (e - t) * 0.4, e, o, u, u + h * 0.3, c); } else if (i % 3 === 2) { sbQ(G, t, e, o, v - h * 0.3, v, c); sbQ(G, t + (e - t) * 0.3, t + (e - t) * 0.7, o, u, v - h * 0.3, c); } else sbQ(G, t, e, o, u, v, c); } t += w + h * 0.22; i++; } });
}

// ---- the warehouse ---------------------------------------------------------------------------------------
// It is a dark wall of small windows with one pale-framed column of loading doors, or two, under a hoist. Before 1819 each column stands in a steep tiled gable of plum brick. After it the front is broad and ends in
// a flat parapet with the owner's name painted along it: either piers and arches run up the whole wall, or bands of stone run across it.
const RVW_PLUM = [0x6a4642, 0x5f3f3d, 0x704a44], RVW_DOORW = 1.05;
// A column of loading doors at p from the storey `from` up, with its doors' sills at the heights ys, and the beam and its chain at the height `top`.
function rvwDoors(K: FykKit, p: number, ys: readonly number[], top: number, c: number, frame: number) {
  const F = K.F, w = RVW_DOORW, open = K.Mi(31, ys.length);
  sbQ(F, p - w - 0.3, p + w + 0.3, 0.05, ys[0] - 0.12, top, frame);
  ys.forEach((y, i) => {
    const v = Math.min(y + 2.2, top - 0.3); sbQ(F, p - w, p + w, 0.07, y, v, i === open ? 0x1b1a19 : c);
    if (i === open) kitFine(K, () => { for (const k of [-1, 1]) sbQ(F, Math.min(p + k * w, p + k * (w - 0.5)), Math.max(p + k * w, p + k * (w - 0.5)), 0.09, y, v, c); sbQ(F, p - 0.4, p + 0.35, 0.085, y, y + 0.8, 0x9a8258); });
    else kitFine(K, () => { sbQ(F, p - 0.04, p + 0.04, 0.09, y, v, shade(c, 0.55)); for (const u of [y + 0.35, v - 0.45]) sbQ(F, p - w, p + w, 0.09, u, u + 0.09, shade(c, 0.55)); });
    kitFine(K, () => fykBox(K, p - w - 0.1, p + w + 0.1, -0.3, 0, y - 0.16, y - 0.02, shade(frame, 0.8), "ft"));
  });
}
// The hoist's housing: a boarded box with a small gabled roof of its own that stands out over the doors, its beam and its chain.
function rvwHousing(K: FykKit, p: number, y: number, h: number, n1: number, c: number, roof: number) {
  const out = houseOut(K, y, -0.78), w = 1.25; fykBox(K, p - w, p + w, out, n1, y, y + h, c, "flrbu"); fykRoof(K, "N", houseGable(p - w, p + w, y + h, 1.05), out, n1, { fo: 0.12, bo: 0.1, e0: 0.2, e1: 0.2, th: 0.12, c: roof, edge: shade(c, 0.7), end: c, lines: "none" });
  sbQ(K.F, p - 0.62, p + 0.62, -out + 0.03, y + 0.25, y + h - 0.1, shade(c, 0.45));
  const b0 = houseOut(K, y, -9); fykBox(K, p - 0.11, p + 0.11, b0, 0, y - 0.24, y, RVW_BLACK, "flru");
  const load = K.M(33) < 0.6, y2 = y - 2.6 - 3 * K.M(34); kitFine(K, () => { fykBox(K, p - 0.03, p + 0.03, b0 + 0.12, b0 + 0.18, y2, y - 0.2, RVW_BLACK, "flr"); if (load && y2 > 5) { fykBox(K, p - 0.45, p + 0.45, b0 + 0.02, -0.1, y2 - 0.75, y2 - 0.1, 0xa08a5c, "flru"); } });
}
const rvwHoist: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 3.5, fh: 2.95 }), old = b.year < 1819, y = houseY(K, b.floors), F = K.F, { w, d } = K, cols = w > 18 ? [w * 0.25, w * 0.75] : [w * 0.5], half = RVW_DOORW + 0.3, shape = K.Mi(11, 2), wood = RVW_WOOD[K.Mi(12, 4)];
  if (old) K.wall = RVW_PLUM[K.Mi(10, 3)]; const c = K.wall, soot = shade(c, 0.72), frame = fykMix(K.trim, c, 0.18), name = fykMix(RVW_CREAM, c, 0.28), gaps = fykGaps(K, 0.15);
  fykMass(K, 0, w, 0, d, SB_G, y, c, { rows: b.floors, sd: ".", base: shade(c, 0.8), bh: 0.9 }); fykDoor(K, { head: 1, wood }); rvwLamp(K);
  // The ground floor's cart doors stand under the hoist where the entrance leaves room.
  const cart = cols.filter((p) => p + half + 0.3 < K.q0 || p - half - 0.3 > K.q1), carts: FykPane[] = cart.map((p) => ({ a: p - half, z: p + half, u: 0, v: 3.2, k: "" })); for (const p of cart) { sbQ(F, p - half, p + half, 0.05, SB_G, 3.25, frame); sbQ(F, p - RVW_DOORW, p + RVW_DOORW, 0.07, SB_G, 2.95, wood); kitFine(K, () => sbQ(F, p - 0.04, p + 0.04, 0.09, SB_G, 2.95, shade(wood, 0.55))); }
  // The bays between the columns, each with its windows. An iron shutter is closed over about one in three.
  const ends = [0, ...cols.flatMap((p) => [p - half, p + half]), w], bays = ends.filter((_, i) => i % 2 === 0).map((a, i) => [a, ends[i * 2 + 1]] as const), pitch = 2.5, iron = shade(wood, 0.62); let shut = 0;
  const wins = (G: SbFace, a: number, z: number, n: number, i: number, wall: number, H: readonly FykPane[] = []) => { const u = houseY(K, i) + (i ? 0.75 : 1.35), v = u + (i ? 1.6 : 1.45); for (let j = 0; j < n; j++) { const a0 = a + (z - a) * j / n, z0 = a + (z - a) * (j + 1) / n, t = (a0 + z0) / 2; if (K.M(300 + shut++) > 0.3) rvwWins(K, G, a0, z0, 1, 1.12, u, v, RVW_IRON, wall, H); else if (!H.some((h) => h.a < t + 0.7 && h.z > t - 0.7 && h.v > u)) sbQ(G, t - 0.46, t + 0.46, 0.03, u + 0.08, v - 0.1, iron); } };
  const each = (f: (a: number, z: number, n: number) => void) => bays.forEach(([a, z]) => { const n = Math.round((z - a - 0.3) / pitch); if (n > 0) f(a + 0.15, z - 0.15, n); });
  for (let i = 0; i < b.floors; i++) each((a, z, n) => wins(F, a, z, n, i, c, i ? [] : [...gaps, ...carts]));
  for (const e of [0, 1] as const) if (K.ends[e] === "street") { const G = houseEnd(K, e), n = sbRound(d / 3, 2, 5); for (let i = 0; i < b.floors; i++) wins(G, 0.4, d - 0.4, n, i, shade(c, 0.95)); }
  const sills = Array.from({ length: b.floors - 1 }, (_, i) => houseY(K, i + 1) + 0.12);
  if (old) {
    const g = w / cols.length, rise = Math.min(8, g * 0.5), at = y + rise * 0.42, roof = RVN_TILES[K.Mi(13, 2)];
    cols.forEach((p, i) => {
      const a = p - g / 2, z = p + g / 2; rvwCrest(K, [[a, y], [a, y + 0.55], [a + 0.6, y + 0.55], [p, y + rise + 0.35], [z - 0.6, y + 0.55], [z, y + 0.55], [z, y]].filter((_, j, L) => j > 0 && j < L.length - 1) as unknown as FykLine, 0, 0.35, y, c, frame);
      fykRoof(K, "N", houseGable(a, z, y, rise), 0.3, d, { e0: 0, e1: 0, fo: 0, bo: 0.12, th: 0.1, c: roof, edge: shade(roof, 0.8), end: shade(c, 0.95), lines: "none" });
      rvwDoors(K, p, [...sills, y + 0.12], at + 0.05, wood, frame); rvwHousing(K, p, at, 1.7, 3, fykMix(wood, 0xb8a684, 0.35), roof);
      if (g > 9) for (const k of [-1, 1]) sbPic(F, p + k * g * 0.24 - 0.5, p + k * g * 0.24 + 0.5, 0.03, y + 0.6, y + 2, RVW_IRON, c, K.cell++);
      if (i) return; const u = K.h1 - 0.42; for (const [q0, q1] of houseLess(0.5, w - 0.5, cols.map((v) => ({ a: v - half - 0.1, z: v + half + 0.1, u: 0, v: 99, k: "" })), u, u + 0.9)) { sbQ(F, q0, q1, 0.02, u, u + 0.92, name); rvwLetters(K, F, q0 + 0.5, q1 - 0.4, 0.035, u + 0.2, u + 0.72, fykMix(name, c, 0.6)); }
    });
    rvwParty(K, [[0.35, y], [d, y]]); return;
  }
  // The parapet with the name along it, over a dark cornice.
  const ph = 1.75, o = 0.22; sbFlat(F, 0, w, -d, 0, y + 0.02, K.roof);
  fykBox(K, 0, w, -o, 0.3, y - 0.05, y + ph, c, "fblr"); fykBox(K, 0, w, -o - 0.16, 0.34, y + ph, y + ph + 0.22, frame, "fblrt"); fykBox(K, 0, w, -o - 0.18, 0, y - 0.3, y - 0.02, frame, "flrtu"); sbQ(F, 0.02, w - 0.02, 0.025, y - 0.72, y - 0.3, soot);
  for (const e of [0, 1] as const) { const p = e ? w - 0.3 : 0; if (K.ends[e] !== "party" || (e === 0) === K.left) fykBox(K, p, p + 0.3, 0.32, d, y + 0.001, y + 0.95, c, "lrtb", frame); } kitFine(K, () => fykBox(K, 0.3, w - 0.3, d - 0.3, d, y + 0.001, y + 0.95, c, "fbt", frame));
  const n0 = w * 0.06, n1 = w * 0.94; for (const [q0, q1] of houseLess(n0, n1, cols.map((v) => ({ a: v - 1.5, z: v + 1.5, u: 0, v: 99, k: "" })), y, y + ph)) { sbQ(F, q0, q1, o + 0.03, y + 0.3, y + ph - 0.25, name); rvwLetters(K, F, q0 + 0.5, q1 - 0.4, o + 0.045, y + 0.56, y + ph - 0.5, fykMix(name, c, 0.65)); }
  for (const p of cols) { rvwDoors(K, p, sills, y - 0.02, wood, frame); rvwHousing(K, p, y + 0.45, 2.4, 2.6, fykMix(wood, 0xb8a684, 0.35), K.roof); }
  if (shape) {   // piers and arches: the arch's head is the wall's top storey, darker behind
    each((a, z, n) => { for (let i = 0; i <= n; i++) { const t = a + (z - a) * i / n, q0 = Math.max(0.02, t - 0.28), q1 = Math.min(w - 0.02, t + 0.28); if (!gaps.some((h) => h.a < q1 && h.z > q0)) fykBox(K, q0, q1, -0.16, 0, SB_G, y - 0.3, shade(c, 1.12), "flr"); else fykBox(K, q0, q1, -0.16, 0, K.ky + 0.1, y - 0.3, shade(c, 1.12), "flru"); } });
  } else for (let i = 1; i < b.floors; i++) for (const [a, z] of houseLess(0, w, cols.map((v) => ({ a: v - half, z: v + half, u: 0, v: 99, k: "" })), 0, 9)) sbQ(F, a, z, 0.03, houseY(K, i) - 0.14, houseY(K, i) + 0.12, frame);
};

// ---- the malthouse ---------------------------------------------------------------------------------------
// It is long and low, three low floors where barley lay and sprouted, with a tall square kiln at the end away from the door. The kiln's roof is a steep pyramid with a white cowl, which turned its back to the wind.
const RVW_COWL = 0xf0ebdc;
function rvwCowl(K: FykKit, p: number, n: number, y: number, r: number, turn: number) {
  // (Its mouth faces the way `turn` points, and its vane stands before it on a pole.)
  const ring = (k: number, h: number, lean: number): FykP[] => Array.from({ length: 6 }, (_, i) => { const f = turn + (i + 0.5) / 6 * Math.PI * 2; return [p + Math.cos(f) * r * k + Math.cos(turn) * lean, n + Math.sin(f) * r * k + Math.sin(turn) * lean, y + h] as const; });
  const A = ring(1, 0, 0), B = ring(0.86, r * 1.1, 0), C = ring(0.12, r * 2.9, -r * 0.5); houseTop(K, y + r * 2.9);
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, f = turn + (i + 1) / 6 * Math.PI * 2, h: FykP = [Math.cos(f), Math.sin(f), 0.25]; houseQuad(K, A[i], A[j], B[j], B[i], h, shade(RVW_COWL, 0.86)); houseQuad(K, B[i], B[j], C[j], C[i], h, RVW_COWL); }
  const m = (s: number, h: number, e: number): FykP => [p + Math.cos(turn) * e - Math.sin(turn) * s, n + Math.sin(turn) * e + Math.cos(turn) * s, y + h], H: FykP = [Math.cos(turn), Math.sin(turn), 0.3]; houseQuad(K, m(-r * 0.45, r * 1.15, r * 0.8), m(r * 0.45, r * 1.15, r * 0.8), m(r * 0.22, r * 2.3, r * 0.27), m(-r * 0.22, r * 2.3, r * 0.27), H, RVW_BLACK);
  fykBar(K, [p, n, y + r * 2.4], [p - Math.cos(turn) * r * 1.9, n - Math.sin(turn) * r * 1.9, y + r * 2.5], 0.12, RVW_BLACK);
}
const rvwMalt: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 3.3, fh: 2.15 }), y = houseY(K, b.floors), F = K.F, { w, d } = K, c = K.wall, two = w > 27 && K.Mi(10, 3) > 0, q = Math.max(6, Math.min(8.5, d * 0.62, w * 0.36)), kw = two ? q * 2 : q, gaps = fykGaps(K, 0.15), yk = y + 2.4, rise = q * 0.95, turn = K.M(14) * Math.PI * 2, slat = 0x4b4034;
  const L: FykLine = [[0, y], [d / 2, y + d * 0.36], [K.rear, y]], n1 = Math.min(d, q + 1.5), kiln = shade(c, 1.06);
  fykMass(K, kw, w, 0, d, SB_G, y, c, { rows: 3, sd: ".", base: shade(c, 0.8), bh: 0.7 }); fykDoor(K, { head: 2, wood: K.trim }); rvwLamp(K);
  fykRoof(K, "P", L, kw, w, { e0: 0.28, e1: 0.1, fo: 0, bo: K.ends[1] === "party" ? 0 : 0.2, end: c, c: K.roof, edge: shade(K.roof, 0.75), lines: "none", th: 0.14 }); if (!K.left) rvwParty(K, L);
  sbQ(F, kw, w - 0.02, 0.025, y - 0.45, y - 0.02, shade(c, 0.72));
  // Rows of small louvred windows, with glass in a few of them.
  const n = sbRound((w - kw) / 2.3, 3), louvre = (G: SbFace, t: number, u: number, k: number, wall: number) => {
    if (K.M(40 + k % 60) < 0.3) { sbPic(G, t - 0.5, t + 0.5, 0.03, u - 0.1, u + 1.02, RVW_IRON, wall, K.cell++); return; }
    sbQ(G, t - 0.56, t + 0.56, 0.02, u - 0.08, u + 0.98, K.trim); sbQ(G, t - 0.44, t + 0.44, 0.035, u + 0.03, u + 0.87, slat); kitFine(K, () => { for (let i = 0; i < 3; i++) sbQ(G, t - 0.44, t + 0.44, 0.05, u + 0.12 + i * 0.27, u + 0.24 + i * 0.27, 0x9a8a70); });
  };
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const t = kw + (w - kw) * (i + 0.5) / n, u = r ? houseY(K, r) + 0.6 : 1.5; if (r || !gaps.some((h) => h.a < t + 0.75 && h.z > t - 0.75)) louvre(F, t, u, r * n + i, c); }
  if (K.ends[1] === "street") for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) louvre(houseEnd(K, 1), d * (i + 0.5) / 4, r ? houseY(K, r) + 0.6 : 1.5, 30 + r * 4 + i, shade(c, 0.95));
  // The kilns: blind walls with a band of brick, over a furnace arch at the foot, and the rest of the building behind them under a lower roof.
  fykMass(K, 0, kw, 0, n1, SB_G, yk, kiln, { sd: ".", base: shade(c, 0.8), bh: 0.7 });
  if (d - n1 > 0.6) { fykMass(K, 0, kw, n1, d, SB_G, y - 0.6, c, { sd: ".", parts: "blr" }); houseQuad(K, [0, n1, y + 1], [kw, n1, y + 1], [kw, K.rear, y - 0.6], [0, K.rear, y - 0.6], [0, 0.5, 1], K.roof); for (const [p, h] of [[0.001, -1], [kw - 0.001, 1]]) houseTri(K, [p, n1, y - 0.6], [p, d, y - 0.6], [p, n1, y + 1], [h, 0, 0], shade(c, 0.95)); }
  for (let i = 0; i < (two ? 2 : 1); i++) {
    const a = i * q, z = a + q, m = (a + z) / 2, mn = n1 / 2, r = 0.95;
    fykTaper(K, [fykLo(K, a - (i ? 0 : 0.2), yk, -0.2), z, -0.2, n1 + 0.1], yk, [m - r, m + r, mn - r, mn + r], yk + rise, K.roof, { under: shade(K.roof, 0.6) }); rvwCowl(K, m, mn, yk + rise - 0.05, 1.2, turn);
    fykBox(K, a, z, -0.08, 0, yk - 0.75, yk - 0.3, K.trim, "ftu"); if (two && i) fykBox(K, a - 0.15, a + 0.15, -0.1, 0, SB_G, yk - 0.75, kiln, "flr");
    sbQ(F, m - 1.35, m + 1.35, 0.02, SB_G, 2.7, shade(c, 0.7)); sbPic(F, m - 0.9, m + 0.9, 0.035, 4.4, 6.5, RVW_WIDE, kiln, K.cell++); if (K.ends[0] === "street" && !i) sbPic(houseEnd(K, 0), mn - 0.9, mn + 0.9, 0.03, 4.4, 6.5, RVW_WIDE, shade(kiln, 0.95), K.cell++);
  }
  // A loading door under a small gable of its own breaks the long eave, clear of the entrance.
  const hp = kw + (w - kw) * (n > 5 ? 0.3 : 0.5); if (w - kw > 9) { const wood = RVW_WOOD[K.Mi(12, 4)]; fykBox(K, hp - 1.3, hp + 1.3, -0.06, d * 0.3, y - 2, y + 1.4, c, "flr"); fykRoof(K, "N", houseGable(hp - 1.3, hp + 1.3, y + 1.4, 1.1), -0.06, d * 0.36, { fo: 0.5, bo: 0, e0: 0.2, e1: 0.2, th: 0.12, c: K.roof, edge: K.trim, end: c, lines: "none" }); sbQ(F, hp - 0.85, hp + 0.85, 0.09, y - 1, y + 1.3, wood); kitFine(K, () => sbQ(F, hp - 0.04, hp + 0.04, 0.11, y - 1, y + 1.3, shade(wood, 0.55))); }
};

// ---- the board school --------------------------------------------------------------------------------------
// It is a tall brick building of high rooms. White windows stand in threes on every floor, shaped gables rise from the front, and a white bell turret rides the ridge.
// The outline of a gable over a..z from y up to about h over it: curved shoulders under a small pediment, steps, or a steep triangle with a flat cap.
function rvwShape(k: number, a: number, z: number, y: number, h: number): FykLine {
  const m = (a + z) / 2, w = (z - a) / 2, half: FykLine = [[[1, 0], [1, 0.14], [0.93, 0.14], [0.8, 0.2], [0.68, 0.34], [0.6, 0.55], [0.42, 0.62], [0.42, 0.78], [0, 1]], [[1, 0], [1, 0.16], [0.76, 0.16], [0.76, 0.4], [0.52, 0.4], [0.52, 0.64], [0.3, 0.64], [0.3, 0.84], [0, 1]], [[1, 0], [1, 0.14], [0.86, 0.14], [0.3, 0.84], [0.3, 0.96], [0, 0.96]]][k] as unknown as FykLine;
  return [...half.map(([x, v]) => [m - x * w, y + v * h] as const), ...[...half].reverse().slice(1).map(([x, v]) => [m + x * w, y + v * h] as const)];
}
const rvwSchool: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 4.2, fh: 4.1 }), y = houseY(K, b.floors), F = K.F, { w, d } = K, c = K.wall, red = (c >> 8 & 255) < 90, band = red ? K.trim : 0x9c4030, white = K.trim, gaps = fykGaps(K, 0.2), form = K.Mi(10, 3), rise = d * 0.42;
  fykMass(K, 0, w, 0, d, SB_G, y, c, { rows: b.floors, sd: ".", base: shade(red ? c : 0x9c4030, 0.72), bh: 0.9 }); fykDoor(K, { head: 2, wood: white });
  const L: FykLine = [[0, y], [d / 2, y + rise], [K.rear, y]]; fykRoof(K, "P", L, 0, w, { e0: 0.45, e1: 0.15, fo: 0, bo: 0, end: c, c: K.roof, edge: white, lines: "none", th: 0.2 }); rvwParty(K, L);
  // The bays. A front of three has its gable in the middle, a wider one has one at each end, and some of five bays have a third between them.
  const nb = sbRound(w / 6.4, 3, 6), bw = w / nb, gabled = (i: number) => (nb === 3 ? i === 1 : i === 0 || i === nb - 1 || (nb === 5 && i === 2 && form < 2)), gh = Math.min(7, bw * 0.95 + 0.4);
  const trio = (G: SbFace, m: number, u: number, v: number, H: readonly FykPane[]) => { const ww = Math.min(1.25, bw * 0.2), q = ww + 0.32; rvwWins(K, G, m - q * 1.5, m + q * 1.5, 3, ww, u, v, RVW_SASH, 0xffffff, H); };
  for (let i = 0; i < nb; i++) {
    const a = bw * i, m = a + bw / 2, g = gabled(i);
    for (let r = 0; r < b.floors; r++) { const u = houseY(K, r) + (r ? 0.75 : 1.15); trio(F, m, u, Math.min(u + 2.8, houseY(K, r + 1) - 0.4), r ? [] : gaps); }
    for (const t of g ? [a, a + bw] : []) { const p = Math.max(0.3, Math.min(w - 0.3, t)); fykBox(K, p - 0.28, p + 0.28, -0.14, 0, gaps.some((h) => h.a < p + 0.3 && h.z > p - 0.3) ? K.ky + 0.1 : SB_G, y + 0.2, red ? shade(c, 0.9) : band, "flrtu"); }
    if (g) {
      const top = rvwShape(form, Math.max(0.03, a + 0.03), Math.min(w - 0.03, a + bw - 0.03), y, gh); rvwCrest(K, top, -0.12, 0.4, y - 0.02, c, white); fykRoof(K, "N", houseGable(a + 0.5, a + bw - 0.5, y + 0.1, Math.min(rise - 0.4, gh * 0.72)), 0.2, d / 2, { fo: 0, bo: 0, e0: 0, e1: 0, th: 0.12, c: K.roof, end: c, back: false, lines: "none" });
      sbPic(F, m - 0.62, m + 0.62, 0.15, y + 0.55, y + 3, RVW_SASH, 0xffffff, K.cell++); kitFine(K, () => { sbQ(F, a + 0.3, a + bw - 0.3, 0.15, y + 0.1, y + 0.32, white); rvwDisc(K, "n", -0.16, m, y + gh * 0.72, 0.42, -1, band); });
    }
  }
  for (let r = 1; r < b.floors; r++) fykBox(K, 0, w, -0.08, 0, houseY(K, r) - 0.02, houseY(K, r) + 0.26, band, "ftlr"); sbQ(F, 0.02, w - 0.02, 0.03, y - 0.34, y - 0.02, white);
  for (const e of [0, 1] as const) if (K.ends[e] === "street") { const G = houseEnd(K, e), n = d > 11 ? 2 : 1; for (let r = 0; r < b.floors; r++) for (let i = 0; i < n; i++) { const u = houseY(K, r) + (r ? 0.75 : 1.15); trio(G, d * (i + 0.5) / n, u, u + 2.7, []); } }
  // The bell turret: a white base on the ridge, an open lantern with the bell in it, and a pointed lead cap.
  const tp = w * (nb === 3 ? 0.5 : [0.5, 0.34, 0.5][form]), tn = d / 2, ty = y + rise + (nb === 3 ? 0.3 : 0), h = 0.95; fykBox(K, tp - h, tp + h, tn - h, tn + h, ty - 1, ty + 1.1, white, "fblrt"); for (const i of [-1, 1]) for (const j of [-1, 1]) fykBox(K, tp + i * 0.72 - 0.13, tp + i * 0.72 + 0.13, tn + j * 0.72 - 0.13, tn + j * 0.72 + 0.13, ty + 1.1, ty + 2.9, white, "fblr");
  fykTaper(K, [tp - 0.42, tp + 0.42, tn - 0.42, tn + 0.42], ty + 1.55, [tp - 0.2, tp + 0.2, tn - 0.2, tn + 0.2], ty + 2.5, 0x9a7434, { top: 0x9a7434 }); fykTaper(K, [tp - 1.2, tp + 1.2, tn - 1.2, tn + 1.2], ty + 2.9, [tp - 0.45, tp + 0.45, tn - 0.45, tn + 0.45], ty + 3.9, RVW_LEAD, { under: shade(white, 0.7) }); fykTaper(K, [tp - 0.45, tp + 0.45, tn - 0.45, tn + 0.45], ty + 3.9, [tp - 0.03, tp + 0.03, tn - 0.03, tn + 0.03], ty + 5.8, RVW_LEAD);
  kitFine(K, () => fykPipe(K, tp, tn, ty + 5.7, ty + 6.7, 0.05, RVW_BLACK, 3));
  for (const p of nb === 3 ? [1, w - 1.7] : [w * 0.5 + bw * 0.5 * (nb % 2 ? 1 : 0) - 0.35]) if (Math.abs(p - tp) > 2) rvnStack(K, p, d / 2 + 0.6, y + rise, { pots: 3, c, h: 1.6 });
  // A low wall with railings round the playground, where the school stands back from the street.
  if (b.n0 > 2.4) for (const [a, z] of houseLess(0.1, w - 0.1, [{ a: K.pd - K.lane - 0.5, z: K.pd + K.lane + 0.5, u: 0, v: 9, k: "" }], 0, 1)) { const n = 0.12 - b.n0; fykBox(K, a, z, n, n + 0.3, SB_G, 1.15, c, "fblrt", white); kitFine(K, () => { fykBox(K, a, z, n + 0.12, n + 0.18, 1.8, 1.88, RVW_BLACK, "ft"); for (let t = a + 0.1; t < z; t += 0.8) fykBox(K, t - 0.03, t + 0.03, n + 0.12, n + 0.18, 1.15, 2, RVW_BLACK, "f"); }); }
};

// ---- the station -------------------------------------------------------------------------------------------
// A brick booking hall stands across the front, and an iron and glass vault runs back from it over the tracks. The vault's front end closes in a fan of glass over the hall's roof, and its far end is a second fan that hangs over
// an opening the width of the tracks. A station more than 46 m wide has a lower vault at each side of the main one. The glass shines in its own colour after dark (KIT_SHINE), which is dim and warm.
const RVW_GLASS = 0x8f9a90, RVW_PANE = 0xa09878, RVW_RIB = 0x3f5a50, RVW_BRICK = 0x9c5a40;
interface RvwSpan { a: number; z: number; y: number; r: number; m: number }   // (its two feet, their height, its rise and how many flats its arch has)
const rvwArc = (S: RvwSpan, i: number, k = 0): [number, number] => { const f = Math.PI * i / S.m, h = (S.z - S.a) / 2; return [(S.a + S.z) / 2 - Math.cos(f) * (h + k), S.y + Math.sin(f) * (S.r + k)]; };
// A band along an arch in the plane n, from k0 to k1 past its line, facing the way h.
const rvwHoop = (K: FykKit, S: RvwSpan, n: number, k0: number, k1: number, h: 1 | -1, c: number) => { for (let i = 0; i < S.m; i++) { const A = rvwArc(S, i, k0), B = rvwArc(S, i + 1, k0), C = rvwArc(S, i + 1, k1), D = rvwArc(S, i, k1); houseQuad(K, [A[0], n, A[1]], [B[0], n, B[1]], [C[0], n, C[1]], [D[0], n, D[1]], [0, h, 0], c); } };
function rvwVault(K: FykKit, S: RvwSpan, n0: number, n1: number) {
  const mid = (S.a + S.z) / 2, bays = sbRound((n1 - n0) / 7.5, 3, 8), slab = S.m > 8 ? 2 : 1;
  for (let i = 0; i < S.m; i++) {
    const A = rvwArc(S, i), B = rvwArc(S, i + 1), h: FykP = [A[1] - B[1], 0, B[0] - A[0]], down: FykP = [-h[0], 0, -h[2]], slate = i < slab || i >= S.m - slab, a = rvwArc(S, i, -0.3), z = rvwArc(S, i + 1, -0.3); houseTop(K, B[1]);
    houseQuad(K, [A[0], n0, A[1]], [B[0], n0, B[1]], [B[0], n1, B[1]], [A[0], n1, A[1]], h, slate ? K.roof : shade(RVW_GLASS, i % 2 ? 0.94 : 1.02), slate ? undefined : KIT_SHINE);
    houseQuad(K, [a[0], n0, a[1]], [z[0], n0, z[1]], [z[0], n1, z[1]], [a[0], n1, a[1]], down, slate ? shade(K.roof, 0.7) : i % 2 ? 0x9a9680 : 0xaaa68c, slate ? undefined : KIT_SHINE);
    kitFine(K, () => { if (i) { const P = rvwArc(S, i, 0.05), e = 0.12; houseQuad(K, [P[0] - e, n0, P[1]], [P[0] + e, n0, P[1]], [P[0] + e, n1, P[1]], [P[0] - e, n1, P[1]], [A[0] - mid, 0, S.r], RVW_RIB); } });
  }
  // Its ribs, outside and in.
  for (let j = 0; j <= bays; j++) { const n = n0 + (n1 - n0) * j / bays, u = Math.max(n0, n - 0.2), v = Math.min(n1, n + 0.2); const rib = () => { for (let i = 0; i < S.m; i++) { const A = rvwArc(S, i, 0.1), B = rvwArc(S, i + 1, 0.1), h: FykP = [A[1] - B[1], 0, B[0] - A[0]]; houseQuad(K, [A[0], u, A[1]], [B[0], u, B[1]], [B[0], v, B[1]], [A[0], v, A[1]], h, RVW_RIB); } }; if (S.m > 8 && j % 2) rib(); else kitFine(K, rib);
    if (j && j < bays) kitFine(K, () => { rvwHoop(K, S, v, -0.95, -0.3, 1, shade(RVW_RIB, 0.9)); }); }
  // The long vent that lets the steam out along the crown.
  const e = Math.min(1.8, (S.z - S.a) * 0.06), t = S.y + S.r; fykBox(K, mid - e, mid + e, n0 + 3, n1 - 3, t - 0.25, t + 1.1, shade(RVW_RIB, 1.15), "fblr"); fykRoof(K, "N", houseGable(mid - e, mid + e, t + 1.1, 0.7), n0 + 3, n1 - 3, { fo: 0.2, bo: 0.2, e0: 0.25, e1: 0.25, th: 0.1, c: K.roof, edge: RVW_CREAM, end: RVW_RIB, lines: "none" });
}
// A fan of glass in the vault's end at n, facing h: panes between the vault and a lower arch, or down to the level `foot`, with iron spokes and hoops.
function rvwFan(K: FykKit, S: RvwSpan, n: number, h: 1 | -1, o: { foot?: number; low?: number; open?: number }) {
  const mid = (S.a + S.z) / 2, half = (S.z - S.a) / 2, m = S.m, low = (i: number): [number, number] => { const f = Math.PI * i / m; return o.foot !== undefined ? [mid - Math.cos(f) * half * 0.12, o.foot] : [mid - Math.cos(f) * half * 0.985, o.low! + Math.sin(f) * o.open!]; }, at = (i: number, k: number): FykP => { const P = rvwArc(S, i, -0.35), Q = low(i); return [Q[0] + (P[0] - Q[0]) * k, n, Math.max(o.foot ?? -9, Q[1] + (P[1] - Q[1]) * k)]; }, off = (P: FykP, e: number): FykP => [P[0], P[1] + h * e, P[2]], H: FykP = [0, h, 0];
  const line = (P: FykP, Q: FykP, w: number, e: number, c = RVW_CREAM) => { const dx = Q[0] - P[0], dy = Q[2] - P[2], l = Math.hypot(dx, dy) || 1, a = -dy / l * w / 2, b = dx / l * w / 2; const V = (R: FykP, k: number): FykP => [R[0] + a * k, R[1] + h * e, R[2] + b * k]; houseQuad(K, V(P, -1), V(Q, -1), V(Q, 1), V(P, 1), H, c); };
  for (let i = 0; i < m; i++) { houseQuad(K, at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1), H, shade(RVW_PANE, i % 2 ? 0.92 : 1), KIT_SHINE); if (o.foot !== undefined) kitFine(K, () => houseQuad(K, off(at(i, 0), -0.1), off(at(i + 1, 0), -0.1), off(at(i + 1, 1), -0.1), off(at(i, 1), -0.1), [0, -h, 0], shade(RVW_PANE, i % 2 ? 0.92 : 1), KIT_SHINE)); kitFine(K, () => { for (const k of o.foot !== undefined ? [0.3, 0.66] : [0.52]) line(at(i, k), at(i + 1, k), 0.2, 0.05); }); if (o.foot === undefined) { line(at(i, 0), at(i + 1, 0), 0.5, 0.07); const P = at(i, 0), Q = at(i + 1, 0); kitFine(K, () => houseQuad(K, P, Q, [Q[0], n - h * 0.5, Q[2]], [P[0], n - h * 0.5, P[2]], [0, 0, -1], shade(RVW_CREAM, 0.7))); } }
  const big = m > 8; if (big) for (let i = 2; i < m; i += 2) line(at(i, 0), at(i, 1), 0.24, 0.06); kitFine(K, () => { for (let i = 1; i < m; i += big ? 2 : 1) line(at(i, 0), at(i, 1), 0.24, 0.06); for (let i = 0; i < m; i++) { const mix = (k: number): FykP => { const A = at(i, k), B = at(i + 1, k); return [(A[0] + B[0]) / 2, n, (A[2] + B[2]) / 2]; }; line(mix(o.foot !== undefined ? 0.3 : 0), mix(1), 0.1, 0.04); } });
  rvwHoop(K, S, n + h * 0.12, -0.45, 0.32, h, RVW_CREAM);
  kitFine(K, () => { rvwHoop(K, S, n - h * 0.3, 0, 0.32, -h as 1 | -1, shade(RVW_CREAM, 0.8)); for (let i = 0; i < m; i++) { const A = rvwArc(S, i, 0.32), B = rvwArc(S, i + 1, 0.32); houseQuad(K, [A[0], n + h * 0.12, A[1]], [B[0], n + h * 0.12, B[1]], [B[0], n - h * 0.3, B[1]], [A[0], n - h * 0.3, A[1]], [A[1] - B[1], 0, B[0] - A[0]], shade(RVW_CREAM, 1.03)); } });
}
// The outer wall of the shed at p, k the way it faces: brick with blind arches between piers, plain inside.
function rvwSideWall(K: FykKit, p: number, k: 1 | -1, n0: number, n1: number, y: number) {
  const L = n1 - n0, bays = sbRound(L / 5.6, 3, 11), B = L / bays, c = RVW_BRICK, P = (n: number, v: number, e = 0): FykP => [p + k * e, n, v], H: FykP = [k, 0, 0], dark = shade(c, 0.7), top = y - 2.1;
  houseQuad(K, P(n0, SB_G), P(n1, SB_G), P(n1, y + 0.8), P(n0, y + 0.8), H, shade(c, 0.95)); houseQuad(K, P(n0, SB_G, -0.6), P(n1, SB_G, -0.6), P(n1, y + 0.8, -0.6), P(n0, y + 0.8, -0.6), [-k, 0, 0], shade(c, 0.78));
  fykBox(K, Math.min(p + k * 0.2, p - k * 0.65), Math.max(p + k * 0.2, p - k * 0.65), n0, n1, y + 0.8, y + 1.05, K.trim, "fblrt"); houseQuad(K, P(n0, 5, 0), P(n0, 5, -0.6), P(n0, y + 0.8, -0.6), P(n0, y + 0.8, 0), [0, -1, 0], c);
  for (let i = 0; i < bays; i++) { const a = n0 + B * i + 0.75, z = n0 + B * (i + 1) - 0.75, r = (z - a) / 2, m = (a + z) / 2, q = (j: number): FykP => { const f = Math.PI * j / 4; return P(m - Math.cos(f) * r, top + Math.sin(f) * r * 0.75, 0.025); };
    houseQuad(K, P(a, 1.1, 0.025), P(z, 1.1, 0.025), P(z, top, 0.025), P(a, top, 0.025), H, dark); kitFine(K, () => { houseTri(K, q(0), q(2), q(4), H, dark); houseTri(K, q(0), q(1), q(2), H, dark); houseTri(K, q(2), q(3), q(4), H, dark); }); }
  for (let i = 0; i <= bays; i++) { const n = n0 + B * i; fykBox(K, Math.min(p, p + k * 0.22), Math.max(p, p + k * 0.22), Math.max(n0, n - 0.35), Math.min(n1, n + 0.35), SB_G, y + 0.8, c, k > 0 ? "r" : "l"); kitFine(K, () => fykBox(K, Math.min(p, p + k * 0.22), Math.max(p, p + k * 0.22), Math.max(n0, n - 0.35), Math.min(n1, n + 0.35), SB_G, y + 0.8, c, "fb")); }
}
// A barrel's skin along n from n0 to n1, round the axis (p, y).
function rvwTube(K: FykKit, p: number, y: number, r: number, n0: number, n1: number, c: number, m = 8, f0 = 0, f1 = Math.PI * 2, sy = 1) { for (let i = 0; i < m; i++) { const a = f0 + (f1 - f0) * i / m, z = f0 + (f1 - f0) * (i + 1) / m, at = (f: number, n: number): FykP => [p + Math.cos(f) * r, n, y + Math.sin(f) * r * sy]; houseQuad(K, at(a, n0), at(z, n0), at(z, n1), at(a, n1), [Math.cos((a + z) / 2), 0, Math.sin((a + z) / 2)], shade(c, 0.86 + 0.16 * Math.max(0, Math.sin((a + z) / 2)))); } }
const RVW_GREEN = 0x2f7a48, RVW_BUFF = 0xb03a2c;
// The engine, 12 m long with its tender, whose front stands at n and looks towards the open end. It returns where its tender ends.
function rvwEngine(K: FykKit, p: number, n: number, y: number): number {
  const N = (u: number) => n - u, box = (a: number, z: number, u: number, v: number, y0: number, y1: number, c: number, parts = "fblrt", t?: number) => fykBox(K, p + a, p + z, N(v), N(u), y + y0, y + y1, c, parts, t);
  box(-1.15, 1.15, 0.35, 7.4, 0.95, 1.25, RVW_BLACK, "blrt"); box(-1.25, 1.25, 0, 0.35, 0.75, 1.3, RVW_BUFF); kitFine(K, () => { for (const k of [-0.8, 0.8]) { rvwTube(K, p + k, y + 1.02, 0.17, N(0), N(-0.45), RVW_BLACK, 4); rvwDisc(K, "n", N(-0.45), p + k, y + 1.02, 0.27, 1, 0x4a4d50, 6); } });
  rvwTube(K, p, y + 2.15, 0.78, N(5.6), N(1.9), RVW_GREEN, 10); rvwTube(K, p, y + 2.15, 0.82, N(1.9), N(0.7), RVW_BLACK, 10); rvwDisc(K, "n", N(0.7), p, y + 2.15, 0.82, 1, 0x34373b, 10); kitFine(K, () => { rvwDisc(K, "n", N(0.67), p, y + 2.15, 0.5, 1, 0x55595e, 8); for (const u of [2.1, 3.8, 5.4]) rvwTube(K, p, y + 2.15, 0.81, N(u + 0.12), N(u), 0xd8b45a, 10); });
  fykPipe(K, p, N(1.3), y + 2.85, y + 4.05, 0.24, RVW_BLACK, 8); kitFine(K, () => fykPipe(K, p, N(1.3), y + 4.05, y + 4.3, 0.34, 0xb87a3c, 8)); kitFine(K, () => { fykPipe(K, p, N(3.7), y + 2.85, y + 3.45, 0.34, 0xd0a848, 6); rvwCap(K, p, N(3.7), y + 3.45, 0.34, 0xe0bc5c); });
  box(-1.15, 1.15, 5.6, 7.4, 1.25, 2.5, RVW_GREEN); kitFine(K, () => { for (const k of [-1, 1]) box(k * 1.1 - 0.05, k * 1.1 + 0.05, 5.9, 7.4, 2.5, 3.5, RVW_GREEN, "fblr"); }); box(-1.1, 1.1, 5.6, 5.7, 2.5, 3.5, RVW_GREEN, "b"); kitFine(K, () => { for (const k of [-0.6, 0.6]) rvwDisc(K, "n", N(5.57), p + k, y + 3.02, 0.26, 1, FYK_WARM, 6, KIT_SHINE); });
  rvwTube(K, p, y + 3.4, 1.25, N(7.5), N(5.4), 0x3a4038, 4, 0.12, Math.PI - 0.12, 0.35);
  // The tender, with its coal.
  box(-1.15, 1.15, 7.9, 11.4, 1, 2.35, RVW_GREEN, "fblrt", 0x26241f); kitFine(K, () => { fykTaper(K, [p - 0.95, p + 0.95, N(11.1), N(8.3)], y + 2.35, [p - 0.4, p + 0.4, N(10.2), N(9)], y + 2.85, 0x1f1e1c, { top: 0x2a2826 }); });
  kitFine(K, () => { for (const [u, r] of [[1.4, 0.5], [2.4, 0.5], [4.4, 1.05], [6.5, 0.6], [8.6, 0.55], [10.6, 0.55]]) for (const k of [1, -1] as const) { rvwDisc(K, "p", p + k * 0.98, N(u), y + r, r, k, r > 1 ? 0x266a3e : 0x2f3236, r > 1 ? 10 : 6); rvwDisc(K, "p", p + k * 1.0, N(u), y + r, r * 0.7, k, RVW_BUFF, 6); } });
  return n - 11.8;
}
const rvwCap = (K: FykKit, p: number, n: number, y: number, r: number, c: number) => { for (let i = 0; i < 6; i++) { const at = (j: number): FykP => [p + Math.cos(j * Math.PI / 3) * r, n + Math.sin(j * Math.PI / 3) * r, y]; houseTri(K, at(i), at(i + 1), [p, n, y + r * 0.7], [Math.cos((i + 0.5) * Math.PI / 3), Math.sin((i + 0.5) * Math.PI / 3), 1], c); } };
// A carriage of length l whose near end stands at n: teak below, cream above, with lamplit windows.
function rvwCarriage(K: FykKit, p: number, n: number, l: number, y: number) {
  const w = 1.3, body = 0x7a3428, n1 = n - l; kitFine(K, () => fykBox(K, p - 1, p + 1, n1, n, y + 0.45, y + 0.95, RVW_BLACK, "blr")); fykBox(K, p - w, p + w, n1, n, y + 0.95, y + 1.95, body, "fblr"); fykBox(K, p - w, p + w, n1, n, y + 1.95, y + 2.95, 0xe6dcc0, "fblr"); rvwTube(K, p, y + 2.9, w + 0.08, n1 - 0.08, n + 0.08, 0xb8b4a8, 5, 0.05, Math.PI - 0.05, 0.42);
  rvwTubeEnd(K, p, y + 2.9, w, n, 0.42, 0xe6dcc0); const m = sbRound(l / 1.15, 4, 9); kitFine(K, () => { for (const k of [1, -1]) for (let i = 0; i < m; i++) { const a = n1 + l * (i + 0.2) / m, z = n1 + l * (i + 0.8) / m, q = p + k * (w + 0.02); houseQuad(K, [q, a, y + 2.08], [q, z, y + 2.08], [q, z, y + 2.75], [q, a, y + 2.75], [k, 0, 0], 0xc99a58, KIT_SHINE); } });
  kitFine(K, () => { for (const u of [n - 1.3, n1 + 1.3]) for (const k of [1, -1] as const) rvwDisc(K, "p", p + k * 0.95, u, y + 0.48, 0.48, k, 0x3a3d40, 6); });
}
const rvwTubeEnd = (K: FykKit, p: number, y: number, r: number, n: number, sy: number, c: number) => { const at = (i: number): FykP => { const f = Math.PI * i / 5; return [p + Math.cos(f) * r, n, y + Math.sin(f) * r * sy]; }; for (let i = 1; i < 5; i++) houseTri(K, at(0), at(i), at(i + 1), [0, 1, 0], c); };

const rvwStation: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 5.6 }), F = K.F, { w, d } = K, c = K.wall, stone = K.trim, hd = Math.max(6.5, Math.min(9, d * 0.18)), e = 0.35, gaps = fykGaps(K, 0.25), slate = K.roof;
  // The booking hall: a middle of two storeys about the entrance and a wing of one storey at each side.
  const wc = Math.max(13, Math.min(19, w * 0.36)), cp = Math.max(wc / 2 + 3, Math.min(w - wc / 2 - 3, K.pd)), c0 = cp - wc / 2, c1 = cp + wc / 2, y1 = 5.6, y2 = 9.4, base = shade(c, 0.72);
  for (const [a, z, parts] of [[0, c0, "flb"], [c1, w, "frb"]] as const) { if (z - a < 0.5) continue;
    fykMass(K, a, z, 0.12, hd, SB_G, y1, c, { parts, sd: ".", base, bh: 0.8 }); const n = sbRound((z - a) / 3.6, 1, 8); rvwWins(K, F, a + 0.4, z - 0.4, n, 1.9, 1.3, 4.6, SB_ARCHED, stone, [], -0.09);
    sbFlat(F, a, z, -hd, -0.13, y1 + 0.02, slate); fykBox(K, a, z, -0.06, 0.4, y1, y1 + 0.6, stone, "fblrt"); }
  for (const q of [0, 1] as const) if (K.ends[q] === "street") rvwWins(K, houseEnd(K, q), 0.4, hd - 0.4, 2, 1.9, 1.3, 4.6, SB_ARCHED, stone);
  fykMass(K, c0, c1, 0, hd, SB_G, y2, c, { base, bh: 0.8, sd: "." }); fykBox(K, c0, c1, -0.3, 0.1, y2 - 0.35, y2 + 0.05, stone, "flrtu"); fykBox(K, c0, c1, -0.16, 0, y1 - 0.02, y1 + 0.32, stone, "flrt");
  for (const k of [-1, 1]) { const p = k < 0 ? c0 + 0.45 : c1 - 0.45; fykBox(K, p - 0.4, p + 0.4, -0.2, 0, SB_G, y2 - 0.35, stone, "flr"); }
  const side = (wc / 2 - 1.2 - (K.q1 - K.q0) / 2) / 2; for (const k of [-1, 1]) { const n = side > 1.9 ? 2 : 1, lo = k < 0 ? c0 + 1 : K.q1 + 0.3, hi = k < 0 ? K.q0 - 0.3 : c1 - 1; rvwWins(K, F, lo, hi, Math.min(n, Math.floor((hi - lo) / 2.1)), 1.75, 0.45, 3.55, SB_ARCHED, stone, gaps); }
  rvwWins(K, F, c0 + 1, c1 - 1, sbRound(wc / 3, 4, 6), 1.35, y1 + 0.75, y2 - 0.55, SB_ARCHED, stone); fykDoor(K, { head: 2, wood: K.white, stone });
  // The clock stands in a gable over the entrance.
  const g = 3.5, gy = y2 + 0.05, top: FykLine = [[cp - wc / 2, gy], [cp - wc / 2, gy + 0.7], [cp - g - 0.6, gy + 0.7], [cp - g, gy + 2.2], [cp, gy + 4.6], [cp + g, gy + 2.2], [cp + g + 0.6, gy + 0.7], [cp + wc / 2, gy + 0.7], [cp + wc / 2, gy]]; rvwCrest(K, top.slice(1, -1), -0.1, 0.5, gy - 0.03, c, stone);
  fykRoof(K, "N", houseGable(cp - g, cp + g, gy + 0.1, 2.8), 0.3, hd, { fo: 0, bo: 0, e0: 0, e1: 0, th: 0.12, c: slate, end: c, lines: "none" }); sbFlat(F, c0, c1, -hd, 0, y2 + 0.02, slate);
  const ky = gy + 2; rvwDisc(K, "n", -0.13, cp, ky, 1.45, -1, stone, 12); rvwDisc(K, "n", -0.16, cp, ky, 1.18, -1, 0xf3ecd6, 12, KIT_SHINE); { const ha = [[0.62, 0.17, K.M(50) * 6.28], [0.95, 0.11, K.M(51) * 6.28]]; for (const [l, t, f] of ha) { const u = Math.sin(f), v = Math.cos(f); houseQuad(K, [cp - v * t / 2, -0.19, ky + u * t / 2], [cp + v * t / 2, -0.19, ky - u * t / 2], [cp + v * t / 2 + u * l, -0.19, ky - u * t / 2 + v * l], [cp - v * t / 2 + u * l, -0.19, ky + u * t / 2 + v * l], [0, -1, 0], RVW_BLACK); } }
  // The canopy over the pavement, on iron brackets.
  const yc = Math.max(4, K.ky + 0.3), no = houseOut(K, yc, -9), a0 = c0 + 1, a1 = c1 - 1; houseQuad(K, [a0, no, yc + 0.3], [a1, no, yc + 0.3], [a1, -0.09, yc + 0.85], [a0, -0.09, yc + 0.85], [0, -0.5, 1], RVW_GLASS, KIT_SHINE); houseQuad(K, [a0, no, yc + 0.26], [a1, no, yc + 0.26], [a1, -0.09, yc + 0.81], [a0, -0.09, yc + 0.81], [0, 0.5, -1], RVW_PANE, KIT_SHINE); fykBox(K, a0, a1, no, no + 0.08, yc, yc + 0.38, RVW_CREAM, "fb");
  kitFine(K, () => { const m = sbRound((a1 - a0) / 1.5, 6, 12); for (let i = 0; i <= m; i++) { const p = a0 + (a1 - a0) * i / m; houseQuad(K, [p - 0.05, no, yc + 0.33], [p + 0.05, no, yc + 0.33], [p + 0.05, -0.09, yc + 0.88], [p - 0.05, -0.09, yc + 0.88], [0, -0.5, 1], RVW_RIB); if (i % 3 === 0) for (const k of [-1, 1]) houseTri(K, [p + k * 0.04, -0.09, yc - 0.3], [p + k * 0.04, -0.09, yc + 0.78], [p + k * 0.04, no + 0.1, yc + 0.28], [k, 0, 0], RVW_RIB); } });
  // The shed.
  const y = 6.6, wide = w > 46, x0 = e, x1 = w - e, main = wide ? w * 0.52 : x1 - x0 - 1.2, mid = w / 2, crown = Math.min(17.4, 14.2 + w * 0.05), n1 = d - 0.45;
  const M: RvwSpan = { a: mid - main / 2, z: mid + main / 2, y, r: crown - y, m: 12 }, spans: RvwSpan[] = wide ? [{ a: x0 + 0.6, z: M.a, y, r: 4.4, m: 8 }, M, { a: M.z, z: x1 - 0.6, y, r: 4.4, m: 8 }] : [M];
  for (const S of spans) { rvwVault(K, S, hd, n1); rvwFan(K, S, n1, 1, { low: y - 0.7, open: S.r * 0.42 }); rvwFan(K, S, hd + 0.35, -1, { foot: y + 0.6 }); }
  rvwSideWall(K, x0, -1, hd, d - 0.05, y); rvwSideWall(K, x1, 1, hd, d - 0.05, y);
  for (const p of [x0 + 0.55, x1 - 0.55]) { fykBox(K, p - 0.55, p + 0.75 * 0.73, d - 1.3, d, SB_G, y + 2, c, "fblr"); fykBox(K, p - 0.55, p + 0.55, d - 1.35, d, y + 2, y + 2.4, stone, "fblrt"); fykTaper(K, [p - 0.5, p + 0.5, d - 1.25, d - 0.1], y + 2.4, [p - 0.05, p + 0.05, d - 0.7, d - 0.6], y + 3.3, stone); }
  houseQuad(K, [x0, hd + 0.02, SB_G], [x1, hd + 0.02, SB_G], [x1, hd + 0.02, y + 0.6], [x0, hd + 0.02, y + 0.6], [0, 1, 0], shade(c, 0.85)); houseQuad(K, [x0, hd + 0.01, y1 - 0.1], [x1, hd + 0.01, y1 - 0.1], [x1, hd + 0.01, y + 0.6], [x0, hd + 0.01, y + 0.6], [0, -1, 0], c); kitFine(K, () => { for (let i = 0, n = sbRound(w / 5, 4, 12); i < n; i++) { const m = x0 + (x1 - x0) * (i + 0.5) / n; rvwGlow(K, m, hd + 0.05, 1, 1.5, 4.8); } });
  if (wide) for (const p of [M.a, M.z]) { fykBox(K, p - 0.25, p + 0.25, hd, n1, y - 0.7, y + 0.15, RVW_RIB, "lrub"); const n = sbRound((n1 - hd) / 7, 3, 8); for (let i = 1; i <= n; i++) fykPipe(K, p, hd + (n1 - hd) * i / n - 0.3, SB_G, y - 0.6, 0.2, RVW_RIB, 5); }
  // The tracks, sunk between two platforms, with a train at one of them.
  const inside = wide ? M.a + 0.4 : x0 + 0.62, out = wide ? M.z - 0.4 : x1 - 0.62, T = main > 28 ? [-6, -2, 2, 6] : [-2.1, 2.1], bed = main > 28 ? 8 : 4.1, nb = hd + 2.2, g0 = SB_G + 0.02; sbFlat(F, x0 + 0.6, x1 - 0.6, -d, -hd, g0, 0x5a544c);
  for (const [a, z] of [[wide ? x0 + 0.62 : inside, mid - bed], [mid + bed, wide ? x1 - 0.62 : out]]) { fykBox(K, a, z, hd + 0.05, d - 1.5, g0, 1.05, 0x8a7c68, "blr"); sbFlat(F, a, z, -(d - 1.5), -hd - 0.05, 1.05, 0xb4a88e); const q = z < mid ? z : a, k = z < mid ? -1 : 1; sbFlat(F, Math.min(q, q + k * 0.4), Math.max(q, q + k * 0.4), -(d - 1.5), -nb, 1.07, 0xe8e0cc);
    for (let i = 0; i < 3; i++) { const n = nb + 3 + (d - nb - 6) * i / 2, p = q + k * 1.6; kitFine(K, () => { fykPipe(K, p, n, 1.05, 3.7, 0.07, RVW_BLACK, 4); fykLamp(K, p, n, 3.7, FYK_WARM, 0.2); }); } }
  for (const t of T) { for (const k of [-0.72, 0.72]) fykBox(K, mid + t + k - 0.08, mid + t + k + 0.08, nb, d, g0, g0 + 0.16, 0xa6a49e, "t"); kitFine(K, () => { fykBox(K, mid + t - 1.2, mid + t + 1.2, nb - 0.35, nb, 0.85, 1.35, RVW_BUFF, "fblrt"); for (const k of [-0.8, 0.8]) fykBox(K, mid + t + k - 0.12, mid + t + k + 0.12, nb - 1, nb - 0.35, g0, 1.2, RVW_BLACK, "lrt"); for (let n = d - 0.9; n > Math.max(nb, d - 13); n -= 1.3) sbFlat(F, mid + t - 1.2, mid + t + 1.2, -n - 0.15, -n + 0.15, g0 + 0.03, 0x3f362c); }); }
  const t = mid + (K.Mi(20, 2) ? T[0] : T[T.length - 1]), tail = rvwEngine(K, t, d - 3.2, g0 + 0.16), room = tail - nb - 0.7, cars = room > 24 ? 3 : 2, l = Math.min(9.5, room / cars - 0.5); for (let i = 0; i < cars; i++) rvwCarriage(K, t, tail - i * (l + 0.5), l, g0 + 0.16);
};
// An arched window on the hall's wall towards the platforms.
function rvwGlow(K: FykKit, m: number, n: number, h: number, u: number, v: number) { const at = (i: number): FykP => { const f = Math.PI * i / 4; return [m - Math.cos(f) * h, n + 0.02, v - h + Math.sin(f) * h]; }; houseQuad(K, [m - h, n + 0.02, u], [m + h, n + 0.02, u], [m + h, n + 0.02, v - h], [m - h, n + 0.02, v - h], [0, 1, 0], 0xb08a50, KIT_SHINE); for (let i = 1; i < 4; i++) houseTri(K, at(0), at(i), at(i + 1), [0, 1, 0], 0xb08a50, KIT_SHINE); }

const RVW_YARD: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.flush, 4], w: 1 }], RVW_SCHOOL: BuildingType["entries"] = [{ e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.flush, 5], w: 1 }];
export const RAVENWORKS_TYPES: Record<string, BuildingType> = {
  hoistwarehouse: { draw: rvwHoist, years: [1700, 1901], width: [13, 26], depth: [10, 16], floors: [4, 6], mats: ["brick"], entries: RVW_YARD },
  malthouse: { draw: rvwMalt, years: [1780, 1890], width: [16, 40], depth: [10, 16], floors: [3, 3], mats: ["brick"], entries: RVW_YARD },
  boardschool: { draw: rvwSchool, years: [1871, 1901], width: [18, 40], depth: [9, 15], floors: [2, 3], mats: ["brick"], entries: RVW_SCHOOL },
  trainshed: { draw: rvwStation, years: [1852, 1852], width: [34, 70], depth: [34, 70], floors: [1, 1], mats: ["brick"], mid: true, entries: [{ e: [ENTRY.flush, 4], w: 1 }] },
};
