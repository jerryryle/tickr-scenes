// The freeway's off-ramp into town as drawn: the deceleration lane, the ramp's deck and parapets
// and the landscaped block round it, from the layout in interchange.ts.
import { PAVE_ASPHALT } from "./paving.ts";
import { Batch } from "./geom.ts";
import { hash2 } from "./rng.ts";
import type { CityPlan } from "./cityplan.ts";
import type { CBlock } from "./citygraph.ts";
import { inPoly } from "./citygraph.ts";
import { CURB_H } from "./grid.ts";
import { C } from "./palette.ts";
import { slab } from "./shapes.ts";
import type { Pose } from "./route.ts";
import { IC_W, KERB_LINE, PAVE_Y, interchangeFace, interchangeFoot, interchangeTrack, rampSamples } from "./interchange.ts";
import type { Sample } from "./interchange.ts";

const IC_DECK = 0x9a978e, IC_TOP = 0x3a3b3f, IC_RAIL = 0xb5b2a8, IC_COL = 0x8d8a82, IC_GRASS = 0x5f8f4a;
export function buildInterchange(ground: Batch, solid: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number) {
  const G = plan.graph, f0 = interchangeFace(plan), seed = plan.seed, kind = plan.interchange!.kind;
  // Grass over the block, and a few trees out of the ramp's way.
  const poly = blk.poly.map(([x, z]) => [x - ox, z - oz] as [number, number]);
  for (let i = 1; i + 1 < poly.length; i++) ground.tri(poly[0][0], 0.02, poly[0][1], poly[i][0], 0.02, poly[i][1], poly[i + 1][0], 0.02, poly[i + 1][1], IC_GRASS);
  const tw = interchangeTrack(plan), p: Pose = { x: 0, z: 0, h: 0, k: 0 };
  // (The track's samples, moved to the tile's frame.)
  const t = { length: tw.length, yAt: (s: number) => tw.yAt(s), eval: (s: number, q: Pose) => { tw.eval(s, q); q.x -= ox; q.z -= oz; return q; } };
  const across = (x: number, z: number) => G.toFace(f0, x + ox, z + oz)[1];   // frontage n
  const W = IC_W, T = 0.42, pts = rampSamples(plan, ox, oz);
  void t; void p;
  // All of it in the ground batch, like the freeway: the truck's see-through spotlight leaves it be.
  type V = [number, number, number];
  const quad = (a: V, b: V, c: V, e: V, color: number, face: V) => { ground.tri(...a, ...b, ...c, color, face); ground.tri(...a, ...c, ...e, color, face); };
  // (At street level its pavement is flush with the kerb cut's apron; up, its deck's top is the road.)
  const top = (q: { y: number }) => (q.y < 0.04 ? PAVE_Y : q.y - 0.005);
  const at = (i: number, n: number, dy: number): V => { const q = pts[i]; return [q.x + q.rx * n, top(q) + dy, q.z + q.rz * n]; };
  // Its barriers run on down to the sidewalk's back edge and slope away to nothing just short of it.
  const wallH = (i: number, n: number) => { if (pts[i].y > 0.6) return 0.9; const [x, , z] = at(i, n, 0); return 0.9 * Math.min(1, Math.max(0, (across(x, z) - 0.4) / 3)); };
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    if (a.r - a.l < 0.05 && b.r - b.l < 0.05) continue;
    const ground0 = Math.max(a.y, b.y) < 0.04;
    if (ground0 && a.r - a.l < 0.05 && b.r - b.l < 0.05) continue;   // out in the street: the street's own
    const rx = (a.rx + b.rx) / 2, rz = (a.rz + b.rz) / 2, my = (a.y + b.y) / 2;
    // (Its road is asphalt, along the ramp: paving.ts applyModernPaving.)
    const al = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    ground.aux.set((b.x - a.x) / al, (b.z - a.z) / al, PAVE_ASPHALT);
    const q0 = at(i, a.l, 0), q2 = at(i + 1, b.r, 0), top0 = ground0 ? C.asphalt : IC_TOP;
    ground.tri(...q0, ...at(i, a.r, 0), ...q2, top0, [0, 1, 0], true); ground.tri(...q0, ...q2, ...at(i + 1, b.l, 0), top0, [0, 1, 0], true);
    ground.aux.set(0, 0, -1);
    // Edge lines: the right one down to where it reaches the street's kerb line (past it the
    // street's own markings take over); the left one from the gore's nose (the freeway's own line,
    // dashed along the deceleration lane, meets it there) to where the ramp reaches the sidewalk.
    const offStreet = (q: Sample) => q.c + q.r > KERB_LINE + 0.7;
    for (const k of [-1, 1]) if (k > 0 ? !ground0 || (offStreet(a) && offStreet(b)) : a.free && b.free && !a.ext && !b.ext) {
      const ea = k > 0 ? a.r : a.l, eb = k > 0 ? b.r : b.l;
      // (Up 1.6 cm: at the gore, over the freeway's deck and its own lines, nearer flickers.)
      quad(at(i, ea - k * 0.6, 0.016), at(i, ea - k * 0.45, 0.016), at(i + 1, eb - k * 0.45, 0.016), at(i + 1, eb - k * 0.6, 0.016), 0xe8e8e0, [0, 1, 0]);
    }
    if (!ground0) {
      quad(at(i, a.l, -T), at(i, a.r, -T), at(i + 1, b.r, -T), at(i + 1, b.l, -T), IC_DECK, [0, -1, 0]);
      for (const k of [-1, 1]) {
        if (k < 0 && !(a.free && b.free)) continue;
        const sd: V = [rx * k, 0, rz * k], low = my < 2.2, na = k > 0 ? a.r : a.l, nb = k > 0 ? b.r : b.l;
        quad(at(i, na, low ? -top(a) + 0.02 : -T), at(i + 1, nb, low ? -top(b) + 0.02 : -T), at(i + 1, nb, 0), at(i, na, 0), low ? IC_COL : IC_DECK, sd);
      }
    }
    // Barriers: the right one from where the freeway's ends; the left one from the gore's nose.
    for (const k of [-1, 1]) {
      if (k < 0 && !(a.free && b.free)) continue;
      // (Its outer face a cm out from the deck's edge: where it runs along the freeway's deck, that
      // deck's side shares the plane.)
      const sd: V = [rx * k, 0, rz * k], ea = (k > 0 ? a.r : a.l) + k * 0.01, eb = (k > 0 ? b.r : b.l) + k * 0.01;
      const n0a = ea - k * 0.26, n0b = eb - k * 0.26, ha = wallH(i, ea), hb = wallH(i + 1, eb);
      if (ha < 0.02 && hb < 0.02) continue;
      quad(at(i, n0a, 0), at(i + 1, n0b, 0), at(i + 1, n0b, hb), at(i, n0a, ha), IC_RAIL, [-sd[0], 0, -sd[2]]);
      quad(at(i, ea, 0), at(i + 1, eb, 0), at(i + 1, eb, hb), at(i, ea, ha), IC_RAIL, sd);
      quad(at(i, n0a, ha), at(i, ea, ha), at(i + 1, eb, hb), at(i + 1, n0b, hb), IC_RAIL, [0, 1, 0]);
    }
  }
  // The sidewalk either side of the foot, up to the ramp's edges (the kerb is cut between them):
  // before it, from the cut's start along the street-side edge down to the kerb line; after it,
  // from the block-side edge to the cut's end. Each with its kerb along the street.
  {
    const ft = interchangeFoot(plan), fp = (a: number, n: number): [number, number] => { const P = G.facePt(f0, a, n); return [P.x - ox, P.z - oz]; };
    if (ft.apron.length) {
      const [x0, z0] = fp(0, 0), [x1, z1] = fp(1, 0);
      ground.aux.set(x1 - x0, z1 - z0, PAVE_ASPHALT);
      slab(ground, ft.apron.map(([a, n]) => fp(a, n)), PAVE_Y, PAVE_Y, C.asphalt, true);
      ground.aux.set(0, 0, -1);
    }
    if (ft.l3 - ft.l0 > 0.05 && ft.left.length) {
      slab(ground, ft.left[ft.left.length - 1][0] === ft.l0 && ft.left[ft.left.length - 1][1] === KERB_LINE ? ft.left.map(([a, n]) => fp(a, n)) : [...ft.left.map(([a, n]) => fp(a, n)), fp(ft.l0, KERB_LINE)], 0, CURB_H, C.sidewalk);
      slab(ground, [fp(ft.l0, KERB_LINE + 0.25), fp(ft.l3 - 0.25 * (ft.l3 - ft.l0) / 3, KERB_LINE + 0.25), fp(ft.l3, KERB_LINE), fp(ft.l0, KERB_LINE)], CURB_H, CURB_H + 0.008, C.curb);
    }
    if (ft.r3 - ft.r0 > 0.05) slab(ground, [fp(ft.r3, 0), ...ft.right.map(([a, n]) => fp(a, n))], 0, CURB_H, C.sidewalk);
  }
  // Columns where the deck is up and nothing of it runs beneath.
  for (let i = 0; i < pts.length; i += 8) {
    const a = pts[i];
    if (a.y < 2.2 || a.c < 1) continue;
    if (pts.some((q) => q.y < a.y - 1 && Math.hypot(q.x - a.x, q.z - a.z) < 4.2)) continue;
    solid.cyl(a.x, (a.y - T - 0.04) / 2, a.z, 0.5, a.y - T - 0.04, IC_COL, 8);
  }
  // Trees round the block, clear of the ramp.
  const len = kind === "slip" ? 158 : 38;
  for (let k = 0; k < (kind === "slip" ? 34 : 10); k++) {
    const P = G.facePt(f0, 11 + hash2(k, 1, seed, 0x1c) * len, 2 + hash2(k, 2, seed, 0x1c) * 38), tx = P.x - ox, tz = P.z - oz;
    if (!inPoly(poly, tx, tz) || pts.some((q) => Math.hypot(q.x - tx, q.z - tz) < 6)) continue;
    const r = 1.4 + hash2(k, 3, seed, 0x1c);
    solid.cyl(tx, 1.1, tz, 0.18, 2.2, 0x5a4030, 5); solid.ico(tx, 3.0, tz, r, 0x3c7a3a, 1, k);
  }
}
