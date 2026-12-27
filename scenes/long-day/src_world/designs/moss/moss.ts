// What Puget Point's buildings share (houses.ts, shops.ts and towers.ts): moss roofs, walls and their
// windows, trunks and limbs, turned shapes such as caps and domes, decks, stairs, bridges, ferns and lanterns.
//
// A point is [p along the front, n in from the front wall, y up], in metres. `p` runs from the end of the front that is farther from the door, so
// the door is always in the farther half and a design mirrors itself. pgkPut draws a piece turned about a place of its own.
// Every point is held inside the lot as it is drawn (pgkAt): in front of the front wall it keeps 5 cm from a neighbour's side, below SB_LOW it stays behind the
// back of the pavement, and above it passes that by SB_OVER at most. Pieces cut short there are cut at planes a little apart (`id`), so two never share one.
//
// A **top** (PgkTop) is a roof as heights over a grid of p and n. pgkLid draws it as a thick lid with a soft edge of moss, and pgkMass draws walls up to
// it, so any roof fits its walls. A **loft** (pgkLoft) is a skin over rings of points. It makes trunks, caps, domes, drums and cones.
// What stays past Batch.fineFrom's distance is the walls, the panes, the roofs' upper sides and the big trunks.
import type { PgkKit, PgkLine, PgkP, PgkWallSpec } from "../../../src/kit/moss.ts";
import type { BuildingType } from "../../../src/streetbuild.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { kitFine } from "../../../src/kit/kit.ts";
import { pgkBox, pgkFace, pgkFq, pgkHold, pgkLimb, pgkLoft, pgkQuad, pgkRect, pgkRing, pgkRound, pgkTurned, pgkWall } from "../../../src/kit/moss.ts";
import { hash2 } from "../../../src/rng.ts";
import { sbRound } from "../../../src/streetblocks.ts";
import { ENTRY } from "../../../src/streetdoors.ts";

const PGK_AMBER = 0xffc46a;
// Draws `f`'s pieces round a place: their own [0, 0, 0] stands at (p, n, y), turned by `rot` from p towards n.
export function pgkPut(K: PgkKit, p: number, n: number, rot: number, f: () => void, y = 0) {
  const was = K.T, [P, N, Y] = was ? pgkTurned(was, [p, n, y]) : [p, n, y], a = rot + (was ? Math.atan2(was.s, was.c) : 0); K.T = { p: P, n: N, y: Y, c: Math.cos(a), s: Math.sin(a) }; f(); K.T = was;
}

// ---- lofts ---------------------------------------------------------------------------------------------
// Where a house may be parted so that its door stays in its farther part: near the share `u` of its width, or at its near end when that leaves less than `least` m for the nearer part.
export function pgkPart(K: PgkKit, u: number, least = 2.2): number { const m = Math.min(K.a + K.W * u, K.q0 - 0.32); return m - K.a >= least ? m : K.a; }

// ---- roofs ------------------------------------------------------------------------------------------------
export const pgkGable = (a: number, z: number, y: number, rise: number, at = 0.5): PgkLine => [[a, y], [a + (z - a) * at, y + rise], [z, y]];
export const pgkBow = (a: number, z: number, y: number, rise: number, n = 4, sharp = 0.8): PgkLine => Array.from({ length: n + 1 }, (_, i) => [a + (z - a) * i / n, y + Math.sin(Math.PI * i / n) ** sharp * rise] as const);
// A round house or tower: a wall of `seg` sides round (p, n) from y0 to y1, `fr` a row of letters for each storey, one letter to a side from the one that looks at the street, going round both ways ("a" the front's, "b" its two neighbours' and so on, by place in the string). `skip` leaves sides open.
export function pgkDrum(K: PgkKit, p: number, n: number, rp: number, rn: number, seg: number, y0: number, y1: number, c: number, fr: string, o: PgkWallSpec & { skip?: (from: number) => boolean } = {}) {
  const V = pgkRing(p, n, rp, rn, 0, seg, -Math.PI / 2 - Math.PI / seg); K.id++; if (!o.skip) pgkRound(K, [y0, y1].map((y) => V.map((P): PgkP => [P[0], P[1], y])));
  for (let j = 0; j < seg; j++) { const A = V[j], B = V[(j + 1) % seg], from = Math.min(j, seg - j), back = from > seg * 0.3; if (o.skip?.(from)) continue; pgkWall(K, pgkFace(A[0], A[1], B[0], B[1]), y0, y1, shade(c, 1 - 0.035 * from), { ...o, plain: back, fr: back ? "" : fr.split("/").map((r) => r[from] ?? ".").join("/") }); }
  return V;
}
// A cap over a round room: its underside, a soft rim and `prof`, points [share of the radius, metres over the rim] up to the middle. A mushroom, a dome and a cone are all caps. `lean` moves its middle.
export function pgkCap(K: PgkKit, p: number, n: number, rp: number, rn: number, y: number, prof: readonly (readonly [number, number])[], o: { seg?: number; c?: number; edge?: number; rot?: number; lean?: readonly [number, number]; wob?: number; under?: number } = {}) {
  const seg = o.seg ?? 8, c = o.c ?? K.moss, hi = prof[prof.length - 1][1] || 1, at = (k: number, h: number) => { const u = h / hi, [lp, ln] = o.lean ?? [0, 0]; return pgkRing(p + lp * u, n + ln * u, rp * k, rn * k, y + h, seg, o.rot ?? -Math.PI / 2 - Math.PI / seg, k > 0.3 ? o.wob ?? 0.03 : 0, K.b.model); };
  kitFine(K, () => pgkLoft(K, [at(o.under ?? 0.5, 0), at(1, 0)], shade(o.edge ?? K.dark, 0.85))); const rings = [at(1, 0), at(1.02, 0.18), ...prof.map(([k, h]) => at(k, h))]; pgkLoft(K, rings, (i, j) => (i === 0 ? lerpColor(o.edge ?? K.dark, c, 0.3) : shade(c, K.snow ? 0.96 + 0.06 * hash2(i, j, 3, 320) : 0.88 + 0.24 * hash2(i, j, 3, 320))), prof[prof.length - 1][0] > 0.01 ? { cap: shade(c, 1.05) } : {});
}
// A hipped lid over a rectangle: eaves at y, `rise` up to a ridge or a flat of `cut` under 1. `soft` moss as pgkLid's.
export function pgkHip(K: PgkKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, o: { cut?: number; c?: number; edge?: number; th?: number } = {}): readonly [number, number, number, number] {
  const A = pgkHold(K, [p0, n0, y]), B = pgkHold(K, [p1, n1, y]); if (!K.T) { p0 = A[0]; n0 = A[1]; p1 = B[0]; n1 = B[1]; } const th = o.th ?? 0.4, c = o.c ?? K.moss, r = Math.min(p1 - p0, n1 - n0) / 2 * (o.cut ?? 1), s = 0.25, R = (e: number, h: number) => pgkRect(p0 + e, p1 - e, n0 + e, n1 - e, y + h);
  kitFine(K, () => pgkQuad(K, ...(R(0, 0) as [PgkP, PgkP, PgkP, PgkP]), [0, 0, -1], shade(o.edge ?? K.dark, 0.8))); pgkLoft(K, [R(0, 0), R(0, th * 0.45), R(s, th + rise * s / r), R(r * 0.55, th + rise * 0.62), R(r, th + rise)], (i, j) => (i === 0 ? lerpColor(o.edge ?? K.dark, c, 0.3) : shade(c, 0.9 + 0.2 * hash2(i, j, K.b.model, 321))), { cap: (o.cut ?? 1) < 1 ? shade(c, 1.04) : undefined }); return [p0 + r, p1 - r, n0 + r, n1 - r];
}

// ---- what stands about ---------------------------------------------------------------------------------------
// A floor of planks on air: its top, edge and underside, and a rail of rough limbs on the sides `rail` names ("f", "l", "r", "b").
export function pgkDeck(K: PgkKit, p0: number, p1: number, n0: number, n1: number, y: number, o: { rail?: string; c?: number; th?: number; glow?: boolean; rope?: boolean } = {}) {
  if (!K.T) { [p0, n0] = pgkHold(K, [p0, n0, y]); [p1, n1] = pgkHold(K, [p1, n1, y]); } const c = o.c ?? K.pale, th = o.th ?? 0.2; if (p1 - p0 < 0.3 || n1 - n0 < 0.2) return; const n2 = o.rail?.includes("b") ? n1 : n1 + 0.12;   // (It goes on 12 cm under the room behind it, so no slit shows along the foot of the wall.)
  pgkBox(K, p0, p1, n0, n2, y - th, y, shade(c, 0.72), "flrbt", c); pgkBox(K, p0, p1, n0, n2, y - th, y, shade(c, 0.72), "u"); if (o.glow) kitFine(K, () => pgkQuad(K, [p0 + 0.3, n0 + 0.2, y - th - 0.03], [p1 - 0.3, n0 + 0.2, y - th - 0.03], [p1 - 0.3, n1, y - th - 0.03], [p0 + 0.3, n1, y - th - 0.03], [0, 0, -1], 0xc89048, -6));
  const r = o.rail ?? "f", e = 0.09, C: Record<string, readonly [number, number, number, number]> = { f: [p0 + e, n0 + e, p1 - e, n0 + e], b: [p0 + e, n1 - e, p1 - e, n1 - e], l: [p0 + e, n0 + e, p0 + e, n1], r: [p1 - e, n0 + e, p1 - e, n1] }; for (const k of r) if (C[k]) pgkRail(K, [C[k][0], C[k][1], y], [C[k][2], C[k][3], y], o.rope);
}
// A rail between two places on a floor: a limb on posts, over a second one or a rope that sags.
export function pgkRail(K: PgkKit, P: PgkP, Q: PgkP, rope = false, c = K.bark) {
  const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), n = sbRound(L / (K.big ? 2.6 : 1.8), 1, 8), at = (u: number, h: number): PgkP => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u + h]; if (L < 0.4) return;
  kitFine(K, () => { for (let i = 0; i <= n; i++) pgkLimb(K, at(i / n, 0), at(i / n, 1.02), 0.055, 0.05, c, 3); if (rope) for (let i = 0; i < n; i++) { pgkLimb(K, at(i / n, 0.95), at((i + 0.5) / n, 0.72), 0.035, 0.035, K.log, 3); pgkLimb(K, at((i + 0.5) / n, 0.72), at((i + 1) / n, 0.95), 0.035, 0.035, K.log, 3); } else { pgkLimb(K, at(0, 0.98), at(1, 0.98), 0.065, 0.065, c, 4); pgkLimb(K, at(0, 0.5), at(1, 0.5), 0.045, 0.045, c, 3); } });
}
// A flight of open steps from P up to Q, `w` wide along `dir` (a unit way across it), and a spiral of them round a trunk.
export function pgkSteps(K: PgkKit, P: PgkP, Q: PgkP, across: readonly [number, number], w: number, c = K.pale) {
  const n = sbRound((Q[2] - P[2]) / 0.36, 2, 12), [u, v] = [across[0] * w / 2, across[1] * w / 2], dp = (Q[0] - P[0]) / n, dn = (Q[1] - P[1]) / n, dy = (Q[2] - P[2]) / n, h: PgkP = [-dp, -dn, 0];
  for (const k of [-1, 1]) pgkLimb(K, [P[0] + u * k, P[1] + v * k, P[2]], [Q[0] + u * k, Q[1] + v * k, Q[2] - 0.12], 0.1, 0.1, shade(c, 0.7), 4);
  kitFine(K, () => { for (let i = 0; i < n; i++) { const p = P[0] + dp * (i + 0.5), q = P[1] + dn * (i + 0.5), y = P[2] + dy * (i + 1) - 0.03, A: PgkP = [p - u, q - v, y], B: PgkP = [p + u, q + v, y]; pgkQuad(K, A, B, [B[0] + dp, B[1] + dn, y], [A[0] + dp, A[1] + dn, y], [0, 0, 1], c); pgkQuad(K, A, B, [B[0], B[1], y - 0.1], [A[0], A[1], y - 0.1], h, shade(c, 0.8)); } });
}
export function pgkSpiral(K: PgkKit, p: number, n: number, r0: number, r1: number, y0: number, y1: number, from: number, turn: number, c = K.pale) {
  const m = sbRound((y1 - y0) / 0.42, 3, 14), at = (a: number, r: number, y: number): PgkP => [p + Math.cos(a) * r, n + Math.sin(a) * r, y];
  kitFine(K, () => { for (let i = 0; i < m; i++) { const a = from + turn * i / m, z = from + turn * (i + 1.15) / m, y = y0 + (y1 - y0) * (i + 1) / m; pgkQuad(K, at(a, r0, y), at(a, r1, y), at(z, r1, y), at(z, r0, y), [0, 0, 1], c); pgkQuad(K, at(a, r1, y), at(z, r1, y), at(z, r1, y - 0.14), at(a, r1, y - 0.14), [Math.cos((a + z) / 2), Math.sin((a + z) / 2), 0], shade(c, 0.75)); const h: PgkP = [Math.sin(a) * Math.sign(turn), -Math.cos(a) * Math.sign(turn), 0]; pgkQuad(K, at(a, r0, y), at(a, r1, y), at(a, r1, y - 0.14), at(a, r0, y - 0.14), h, shade(c, 0.6)); pgkQuad(K, at(z, r0, y), at(z, r1, y), at(z, r1, y - 0.14), at(z, r0, y - 0.14), [-Math.sin(z) * Math.sign(turn), Math.cos(z) * Math.sign(turn), 0], shade(c, 0.6)); pgkQuad(K, at(a, r0, y - 0.14), at(a, r1, y - 0.14), at(z, r1, y - 0.14), at(z, r0, y - 0.14), [0, 0, -1], shade(c, 0.55)); } });
  kitFine(K, () => { for (let i = 0; i < m; i += 2) pgkLimb(K, at(from + turn * (i + 0.5) / m, r1 - 0.06, y0 + (y1 - y0) * (i + 1) / m), at(from + turn * (i + 2.5) / m, r1 - 0.06, y0 + (y1 - y0) * (i + 3) / m + 0.0), 0.03, 0.03, K.log, 3); });
}
// A bridge of planks from P to Q, `w` wide, that sags or (`sag` under 0) arches, with ropes from posts at its ends.
export function pgkBridge(K: PgkKit, P: PgkP, Q: PgkP, w: number, sag: number, c = K.pale, ropes = true) {
  const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), m = 4, up = -(Q[1] - P[1]) / L * w / 2, un = (Q[0] - P[0]) / L * w / 2, at = (u: number, k: number, h = 0): PgkP => [P[0] + (Q[0] - P[0]) * u + up * k, P[1] + (Q[1] - P[1]) * u + un * k, P[2] + (Q[2] - P[2]) * u - sag * 4 * u * (1 - u) + h]; K.id++;
  for (let i = 0; i < m; i++) { const a = i / m, z = (i + 1) / m, g = (k: number, h: number): PgkP => at(k ? z : a, h); pgkQuad(K, at(a, -1), at(z, -1), at(z, 1), at(a, 1), [0, 0, 1], shade(c, i % 2 ? 0.9 : 1.04)); pgkQuad(K, at(a, -1, -0.16), at(z, -1, -0.16), at(z, 1, -0.16), at(a, 1, -0.16), [0, 0, -1], shade(c, 0.55)); for (const k of [-1, 1]) pgkQuad(K, g(0, k), g(1, k), at(z, k, -0.16), at(a, k, -0.16), [up * k, un * k, 0], shade(c, 0.7)); }
  for (const u of [0, 1]) pgkQuad(K, at(u, -1), at(u, 1), at(u, 1, -0.16), at(u, -1, -0.16), [(Q[0] - P[0]) * (u - 0.5), (Q[1] - P[1]) * (u - 0.5), 0], shade(c, 0.6));
  if (ropes) kitFine(K, () => { for (const k of [-1, 1]) for (let i = 0; i < m; i++) { pgkLimb(K, at(i / m, k * 0.96, 0.95), at((i + 1) / m, k * 0.96, 0.95), 0.04, 0.04, K.log, 3); pgkLimb(K, at((i + 0.5) / m, k * 0.96), at((i + 0.5) / m, k * 0.96, 0.95), 0.025, 0.025, K.log, 3); } });
}
export function pgkSapling(K: PgkKit, p: number, n: number, y: number, h: number, c = K.snow ? 0xdfe8ee : 0x3f7c4a) { kitFine(K, () => pgkLimb(K, [p, n, y - 0.2], [p, n, y + h * 0.35], h * 0.04, h * 0.04, K.bark, 3)); const R = (k: number, u: number) => pgkRing(p, n, h * k, h * k, y + h * u, 5, h); pgkLoft(K, [R(0.26, 0.2), R(0, 0.72)], shade(c, 0.9), { base: shade(c, 0.6) }); pgkLoft(K, [R(0.19, 0.5), R(0, 1)], shade(c, 1.08), { base: shade(c, 0.6) }); }
export function pgkLantern(K: PgkKit, p: number, n: number, y: number, k = 1) { kitFine(K, () => { const r = (q: number, h: number) => pgkRing(p, n, q * k, q * k, y + h * k, 4, 0.785); pgkLoft(K, [r(0.11, -0.52), r(0.17, -0.18)], PGK_AMBER, { tag: -6 }); pgkLoft(K, [r(0.24, -0.18), r(0, 0.02)], K.dark); pgkLimb(K, [p, n, y], [p, n, y + 0.3 * k], 0.02, 0.02, K.dark, 3); }); }
export function pgkStack(K: PgkKit, p: number, n: number, w: number, y0: number, y1: number, o: { taper?: number; c?: number; d?: number } = {}) { const c = o.c ?? K.stone, t = o.taper ?? 0.7, d = o.d ?? w * 0.8, R = (k: number, y: number) => pgkRect(p - w / 2 * k, p + w / 2 * k, n - d / 2 * k, n + d / 2 * k, y); pgkLoft(K, [R(1, y0), R(t, y1)], (i, j) => shade(c, 0.86 + 0.2 * hash2(i, j, 5, 327))); pgkLoft(K, [R(t + 0.12, y1), R(t + 0.12, y1 + 0.22)], shade(c, 0.7), { cap: 0x2e2a28, base: shade(c, 0.55) }); kitFine(K, () => { for (let i = 0; i < 5; i++) { const u = (i + 0.5) / 5, k = 1 + (t - 1) * u, x = p - w / 2 * k * (0.75 - 0.9 * hash2(i, 3, K.b.model, 328)), y = y0 + (y1 - y0) * u, r = Math.min(0.3, w * 0.17); pgkFq(K, pgkFace(x - r, n - d / 2 * k, x + r, n - d / 2 * k), 0, 2 * r, 0.035 + (1 - t) * d * 0.02, y - 0.12, y + 0.14, shade(c, i % 2 ? 1.2 : 0.72)); } }); }
// Entrances for the types: a cabin's or cottage's, a newer house's, a shop's and a big house's. A door on the wall and one up a step are the most common.
export const PGK_CABIN: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 4 }, { e: [ENTRY.stoop, 0, 1, 0.45], w: 4 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 2 }, { e: [ENTRY.porch, 0, 1, 1], w: 1 }, { e: [ENTRY.recess, 0, 0, 0.9], w: 1 }];
export const PGK_NEW: BuildingType["entries"] = [{ e: [ENTRY.flush, 1], w: 4 }, { e: [ENTRY.stoop, 1, 1, 0.45], w: 3 }, { e: [ENTRY.recess, 1, 0, 0.9], w: 2 }, { e: [ENTRY.recess, 3, 0, 1.2], w: 1.5 }, { e: [ENTRY.flush, 3], w: 1.5 }];
export const PGK_SHOP: BuildingType["entries"] = [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 4, 0, 0.9], w: 2 }, { e: [ENTRY.recess, 1, 0, 1.2], w: 2 }, { e: [ENTRY.stoop, 1, 1, 0.35], w: 1 }];
export const PGK_HALL: BuildingType["entries"] = [{ e: [ENTRY.flush, 4], w: 4 }, { e: [ENTRY.stoop, 5, 1, 0.4], w: 2 }, { e: [ENTRY.recess, 4, 0, 1.2], w: 3 }, { e: [ENTRY.recess, 5, 1, 1.2], w: 1 }, { e: [ENTRY.flush, 5], w: 1.5 }];
