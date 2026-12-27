// The sketch city's buildings (README.md, "Source"): what its recipes draw
// (city.ts places them as skLot, skTower, skWorks, skCourt, skYard and skPark). Each draws paper
// fills into the solid batch and its ink lines into the chunk's InkBatch (sketch.ts).
//
// Everything is drawn as a pen draws it. A skMass is a paper block whose edges overshoot its
// corners; the faces turned from the drawing light are hatched, and so is the ground in their
// shadow; the detail is drawn on as lines: skWindow frames with sills and glints, cornices with
// dentils, brick ticks, striped awnings with scalloped valances, squiggled lettering. A few things
// are solid ink, as an illustrator spots blacks: doorways, a few dark windows, skChimney pots.
//
// The drawing light is fixed for the whole town (SK_LIGHT): a drawing's light is a convention, not
// the sun's, so the hatching can be modelled into the town once. A recipe is drawn in its own
// skFrame, and skPen turns the light into that frame.
import type { Batch } from "../geom.ts";
import { skGlow, skHash, type InkBatch } from "../sketch.ts";
import { SK_INK, SK_PAPER } from "./sketch-style.ts";

export interface SkRect { x0: number; z0: number; x1: number; z1: number }
type SkRand = () => number;
type SkDistrict = "downtown" | "commercial" | "residential" | "industrial" | "park";
// Where a lot's front door is, along its front (x) and how far in (z): citykit.ts doorSpot.
export type SkDoor = (x: number, z: number) => void;

// ---- the pen ------------------------------------------------------------------------------------
// Towards the drawing light in the world: high, from one side and a little behind.
const SK_LIGHT = (() => { const v = [-0.5, 0.8, -0.33], l = Math.hypot(v[0], v[1], v[2]); return v.map((c) => c / l); })();
// What a drawer draws with: the fills' batch, the ink, the light in the skFrame it draws in, and the
// ground's height.
export interface SkPen { s: Batch; k: InkBatch; L: number[]; y0: number }
// A pen for a skFrame turned `rot` from the world's (citykit.ts frameRot).
// (The turn is rounded as a contents file stores a recipe's frame (contents.ts frameNow): the
// hatching is hashed from where its strokes start, so a recipe drawn by its rules and drawn again
// from its file must see the very same light.)
export function skPen(s: Batch, k: InkBatch, rot: number, y0: number): SkPen {
  rot = Math.round(rot * 1e6) / 1e6;
  const c = Math.cos(rot), sn = Math.sin(rot), [X, Y, Z] = SK_LIGHT;
  return { s, k, L: [c * X - sn * Z, Y, sn * X + c * Z], y0 };
}
// How much a face with outward normal (nx, ny, nz) faces the light (-1 to 1).
export const skLit = (p: SkPen, nx: number, ny: number, nz: number) => nx * p.L[0] + ny * p.L[1] + nz * p.L[2];

// The four upright faces of a box from x0 to x1 and z0 to z1: each one's outward normal, and its
// base as a corner and a side along the ground.
const SK_FACES = (x0: number, z0: number, x1: number, z1: number) => [
  { n: [0, -1], o: [x0, z0], u: [x1 - x0, 0] },
  { n: [1, 0], o: [x1, z0], u: [0, z1 - z0] },
  { n: [0, 1], o: [x1, z1], u: [x0 - x1, 0] },
  { n: [-1, 0], o: [x0, z1], u: [0, z0 - z1] },
];

// A paper skMass from (x0, y0, z0) to (x1, y1, z1): its edges inked, its faces turned from the light
// hatched (the front, which carries the most detail, more lightly), and the ground in their shadow
// hatched out to `shadow` metres at most. `front` false leaves the front's hatching off.
export function skMass(p: SkPen, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, o: { over?: number; shadow?: number; front?: boolean } = {}) {
  p.s.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, SK_PAPER);
  p.k.box(x0, y0, z0, x1, y1, z1, o.over ?? 0.2);
  const h = y1 - y0, sh = Math.min(o.shadow ?? 7, h * 0.6), sx = -p.L[0] / p.L[1], sz = -p.L[2] / p.L[1], sl = Math.hypot(sx, sz) || 1;
  for (const f of SK_FACES(x0, z0, x1, z1)) {
    const d = skLit(p, f.n[0], 0, f.n[1]);
    if (d > 0.05) continue;
    const fo = [f.o[0] + f.n[0] * 0.02, y0, f.o[1] + f.n[1] * 0.02], fu = [f.u[0], 0, f.u[1]], isFront = f.n[1] === -1;
    if (!isFront || o.front !== false) p.k.hatch(fo, fu, [0, h, 0], isFront ? 0.55 : d < -0.45 ? 0.32 : 0.42, 1, isFront ? 0.3 : 0.08);
    // Its shadow on the ground, cast away from the light.
    if (sh > 0.4 && y0 < p.y0 + 0.5) p.k.hatch([f.o[0], p.y0 + 0.03, f.o[1]], fu, [sx / sl * sh, 0, sz / sl * sh], 0.38, -1, 0.15);
  }
}
// A rectangle drawn on a front (the plane z), its lower left corner at (x, y).
export function skFrame(p: SkPen, x: number, y: number, w: number, h: number, z: number, over = 0.06) {
  const k = p.k;
  k.seg(x, y, z, x + w, y, z, over); k.seg(x + w, y, z, x + w, y + h, z, over);
  k.seg(x + w, y + h, z, x, y + h, z, over); k.seg(x, y + h, z, x, y, z, over);
}
// A flat paper or ink skPanel on a front (the plane z), seen from -z.
export function skPanel(p: SkPen, x0: number, y0: number, x1: number, y1: number, z: number, color: number) {
  p.s.box((x0 + x1) / 2, (y0 + y1) / 2, z - 0.01, x1 - x0, y1 - y0, 0.02, color);
}
// A skWindow on a front: its skFrame and sill; by `r`, dark (one in eight), with a glint, a cross of
// glazing bars, or a drawn blind. `arch` rounds its head. Each that isn't dark lights after dark,
// at a glow of its own (skLitPane).
export function skWindow(p: SkPen, cx: number, y: number, w: number, h: number, z: number, r: number, arch = false) {
  const k = p.k, x = cx - w / 2;
  if (r < 0.12 && arch) r = 0.3;   // (an arched window is never dark: a dark one read as a door)
  if (r < 0.12) skPanel(p, x, y, x + w, y + h, z, SK_INK);
  if (arch) {
    k.seg(x, y, z, x + w, y, z, 0.05); k.seg(x, y, z, x, y + h - w / 2, z, 0.03); k.seg(x + w, y, z, x + w, y + h - w / 2, z, 0.03);
    const pts: number[][] = [];
    for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; pts.push([cx + Math.cos(a) * w / 2, y + h - w / 2 + Math.sin(a) * w / 2, z]); }
    k.poly(pts);
  } else skFrame(p, x, y, w, h, z);
  k.seg(x - 0.15, y - 0.08, z - 0.04, x + w + 0.15, y - 0.08, z - 0.04, 0.03);
  if (r < 0.12) return;
  skLitPane(p, x, y, w, arch ? h - w / 2 : h, z, r);
  if (r < 0.5) { k.seg(cx + 0.05, y + h - 0.2, z, cx + 0.3, y + h - 0.45, z); k.seg(cx + 0.22, y + h - 0.12, z, cx + 0.42, y + h - 0.32, z); }
  else if (r < 0.72) { k.seg(cx, y, z, cx, y + h, z); k.seg(x, y + h * 0.55, z, x + w, y + h * 0.55, z); }
  else if (r < 0.84) for (let i = 1; i <= 3; i++) k.seg(x, y + h - i * 0.14, z, x + w, y + h - i * 0.14, z);
}
// Rows of windows across a front from x0 to x1 (the plane z), a row a floor from y0 up.
// A window's pane lit after dark (sketch.ts skGlow), from x to x + w and y to y + h on the front z:
// inside its frame, a few millimetres proud of the wall, in a lamp's warm colour. The glow it comes
// on at is hashed from `r`, so the town's windows light one by one as the evening comes on; about
// two in three are lit at full glow.
const SK_LIT = [0xffc65a, 0xffb347, 0xffd47a];
export function skLitPane(p: SkPen, x: number, y: number, w: number, h: number, z: number, r: number) {
  const on = 0.1 + 1.3 * skHash(r * 91.7, x + y), i = 0.07;
  skGlow(p.s, on, true);
  p.s.box(x + w / 2, y + h / 2, z - 0.008, w - 2 * i, h - 2 * i, 0.006, SK_LIT[Math.floor(skHash(y, r) * 3)]);
  p.s.aux.set(0, 0, -1);
}
export function skWindowRows(p: SkPen, x0: number, x1: number, y0: number, floors: number, floorH: number, z: number, rnd: SkRand, o: { w?: number; h?: number; pitch?: number; arch?: boolean } = {}) {
  const pitch = o.pitch ?? 2.4, n = Math.max(1, Math.floor((x1 - x0 - 0.4) / pitch)), w = o.w ?? 1.1, h = o.h ?? Math.min(1.75, floorH * 0.55);
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) skWindow(p, x0 + (i + 0.5) * (x1 - x0) / n, y0 + f * floorH + floorH * 0.3, w, h, z, rnd(), o.arch);
}
// A skCornice along a front from x0 to x1 at height y (the plane z): a band with dentils under it.
export function skCornice(p: SkPen, x0: number, x1: number, y: number, z: number, dentils = true) {
  const k = p.k;
  p.s.box((x0 + x1) / 2, y - 0.2, z - 0.15, x1 - x0 + 0.5, 0.4, 0.3, SK_PAPER);
  k.seg(x0 - 0.25, y, z - 0.3, x1 + 0.25, y, z - 0.3, 0.1); k.seg(x0 - 0.25, y - 0.4, z - 0.3, x1 + 0.25, y - 0.4, z - 0.3, 0.1);
  if (dentils) for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.5) k.seg(x, y - 0.4, z - 0.31, x, y - 0.62, z - 0.31);
}
// A few clusters of brick ticks over a front's wall from x0 to x1, y0 to y1 (the plane z).
export function skBricks(p: SkPen, x0: number, x1: number, y0: number, y1: number, z: number, rnd: SkRand, n = 3) {
  for (let b = 0; b < n; b++) {
    const bx = x0 + 0.3 + rnd() * Math.max(0.1, x1 - x0 - 1.4), by = y0 + 0.3 + rnd() * Math.max(0.1, y1 - y0 - 0.9);
    for (let r = 0; r < 3; r++) { const ox = (r % 2) * 0.2; p.k.seg(bx + ox, by + r * 0.16, z, bx + ox + 0.3, by + r * 0.16, z); if (rnd() < 0.7) p.k.seg(bx + ox + 0.42, by + r * 0.16, z, bx + ox + 0.72, by + r * 0.16, z); }
  }
}
// A dark skDoorway in a front (the plane z), its middle at x, with its lintel.
export function skDoorway(p: SkPen, x: number, z: number, w = 1.1, h = 2.3) {
  const y0 = p.y0;
  skPanel(p, x - w / 2, y0, x + w / 2, y0 + h, z, SK_INK);
  p.k.seg(x - w / 2 - 0.15, y0 + h + 0.12, z - 0.05, x + w / 2 + 0.15, y0 + h + 0.12, z - 0.05, 0.05);
}
// A striped skAwning over a front from x0 to x1 (the plane z), its top at y, reaching `out` into the
// street, its valance scalloped; the wall under it hatched in its shade.
export function skAwning(p: SkPen, x0: number, x1: number, y: number, z: number, out = 1.5) {
  const k = p.k, s = p.s, by = y - 0.5, az = z - out, vy = by - 0.28;
  s.tri(x0, y, z, x1, y, z, x1, by, az, SK_PAPER, [0, 0.95, -0.3]); s.tri(x0, y, z, x1, by, az, x0, by, az, SK_PAPER, [0, 0.95, -0.3]);
  s.box((x0 + x1) / 2, by - 0.14, az, x1 - x0, 0.28, 0.03, SK_PAPER);
  k.seg(x0, y, z - 0.01, x1, y, z - 0.01, 0.08); k.seg(x0, by, az, x1, by, az, 0.08);
  for (const ex of [x0, x1]) k.poly([[ex, y, z], [ex, by, az], [ex, vy, az]]);
  for (let sx = x0 + 0.5; sx < x1 - 0.2; sx += 0.5) k.seg(sx, y - 0.01, z - 0.02, sx, by - 0.01, az + 0.01);
  const sc: number[][] = [];
  for (let sx = x0; sx <= x1 + 1e-6; sx += 0.1) sc.push([sx, vy - 0.1 * Math.sin(((sx - x0) / 0.5 % 1) * Math.PI), az - 0.02]);
  k.poly(sc);
  k.hatch([x0 + 0.05, p.y0 + 1.9, z - 0.02], [x1 - x0 - 0.1, 0, 0], [0, 0.6, 0], 0.26, 1, 0.1);
}
// A water tower on legs on a roof at (x, roof, z): a paper tank under a cone cap, hooped and staved.
export function skWaterTower(p: SkPen, x: number, roof: number, z: number) {
  const k = p.k, s = p.s, r = 1.2, leg = 2, th = 2.2, y0 = roof + leg, y1 = y0 + th;
  s.cyl(x, (y0 + y1) / 2, z, r, th, SK_PAPER, 12); s.cone(x, y1 + 0.5, z, r * 1.12, 1.0, SK_PAPER, 12);
  for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) k.seg(x + lx * r * 0.8, roof, z + lz * r * 0.8, x + lx * r * 0.7, y0, z + lz * r * 0.7);
  k.seg(x - r * 0.75, roof + 0.8, z - r * 0.75, x + r * 0.75, roof + 1.4, z - r * 0.75);
  for (const y of [y0 + 0.45, y1 - 0.45]) skRing(p, x, y, z, r + 0.02);
  for (const a of [-0.5, 0.1, 0.6]) k.seg(x + Math.sin(a) * r, y0, z - Math.cos(a) * r, x + Math.sin(a) * r, y1, z - Math.cos(a) * r);
}
// A skChimney skStack on a roof at (x, roof, z): its band near the top, its pots solid ink.
export function skChimney(p: SkPen, x: number, roof: number, z: number, h = 1.4) {
  skMass(p, x - 0.35, roof - 0.3, z - 0.25, x + 0.35, roof + h, z + 0.25, { over: 0.08, shadow: 0 });
  p.k.seg(x - 0.45, roof + h - 0.15, z - 0.31, x + 0.45, roof + h - 0.15, z - 0.31, 0.04);
  for (const dx of [-0.15, 0.15]) p.s.cyl(x + dx, roof + h + 0.18, z, 0.09, 0.36, SK_INK, 6);
}
// A gable roof over x0..x1, z0..z1 from height y: its ridge along x, the gable ends' triangles, its
// eaves overhanging `ov`; a slope turned from the light hatched, rows of tile ticks on the other,
// the gable ends turned from it hatched. Its ridge's height.
export function skGableRoof(p: SkPen, x0: number, x1: number, z0: number, z1: number, y: number, pitch = 0.36, ov = 0.35) {
  const s = p.s, k = p.k, zm = (z0 + z1) / 2, rh = (z1 - z0 + 2 * ov) * pitch, top = y + rh, ex0 = x0 - ov, ex1 = x1 + ov, ez0 = z0 - ov, ez1 = z1 + ov;
  s.prism((x0 + x1) / 2, y + rh / 2, zm, ex1 - ex0, rh, ez1 - ez0, SK_PAPER, 0);
  k.seg(ex0, top, zm, ex1, top, zm, 0.25);
  for (const ez of [ez0, ez1]) k.seg(ex0, y, ez, ex1, y, ez, 0.2);
  for (const ex of [ex0, ex1]) k.poly([[ex, y, ez0], [ex, top, zm], [ex, y, ez1]], false, 0.12);
  const sl = Math.hypot(rh, zm - ez0);
  for (const [zf, nz] of [[ez0, -1], [ez1, 1]] as const) {
    const d = skLit(p, 0, (zm - ez0) / sl, nz * rh / sl);
    if (d < 0.25) k.hatch([ex0, y, zf], [ex1 - ex0, 0, 0], [0, rh, zm - zf], 0.4, 1, 0.1);
    else for (let t = 0.25; t < 0.9; t += 0.22) { const yy = y + rh * t, zz = zf + (zm - zf) * t; for (let x = ex0 + 0.3 + skHash(t, x0) * 0.6; x < ex1 - 0.4; x += 1.3) k.seg(x, yy, zz, x + 0.4, yy, zz); }
  }
  for (const [ex, nx] of [[ex0, -1], [ex1, 1]] as const) if (skLit(p, nx, 0, 0) < 0.05) {
    for (let t = 0.15; t < 0.95; t += 0.18) { const half = (1 - t) * (ez1 - ez0) / 2 * 0.8; k.seg(ex + nx * 0.02, y + rh * t, zm - half, ex + nx * 0.02, y + rh * t + half * 0.6, zm - half * 0.4); }
  }
  return top;
}
// A low picket fence along x from x0 to x1 at z.
export function skPicketFence(p: SkPen, x0: number, x1: number, z: number) {
  const y = p.y0, k = p.k;
  if (x1 - x0 < 0.4) return;
  k.seg(x0, y + 0.55, z, x1, y + 0.55, z, 0.05); k.seg(x0, y + 0.25, z, x1, y + 0.25, z, 0.05);
  for (let x = x0 + 0.1; x < x1; x += 0.22) k.poly([[x - 0.04, y, z], [x - 0.04, y + 0.8, z], [x, y + 0.9, z], [x + 0.04, y + 0.8, z], [x + 0.04, y, z]]);
}
// Steps up to a door from the pavement at (x, z0), `n` treads, `w` wide.
export function skStoop(p: SkPen, x: number, z0: number, n: number, w = 1.6) {
  for (let i = 0; i < n; i++) {
    const y = p.y0 + 0.18 * (n - i), za = z0 + 0.32 * i;
    p.s.box(x, p.y0 + 0.09 * (n - i), za + 0.16 * (n - i), w, 0.18 * (n - i), 0.32 * (n - i), SK_PAPER);
    p.k.seg(x - w / 2, y, za, x + w / 2, y, za, 0.04);
  }
  p.k.seg(x - w / 2, p.y0, z0, x - w / 2, p.y0 + 0.18 * n, z0); p.k.seg(x + w / 2, p.y0, z0, x + w / 2, p.y0 + 0.18 * n, z0);
}
// A skRing round an upright axis at (x, y, z), radius r.
export function skRing(p: SkPen, x: number, y: number, z: number, r: number) {
  const pts: number[][] = [];
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]); }
  p.k.poly(pts);
}

// ---- the lots -----------------------------------------------------------------------------------
// A lot's building on `b` (its face's skFrame: x along the street, z in from it, the street at
// z < 0), by its district and its block's trade `fac`.
export function skLot(p: SkPen, b: SkRect, district: SkDistrict, fac: string, hs: number, rnd: SkRand, door: SkDoor) {
  switch (district) {
    case "residential": return fac === "skFlats" ? skFlats(p, b, rnd, door) : fac === "skSchool" ? skSchool(p, b, rnd, door) : skHouse(p, b, rnd, door);
    case "park": return skKiosk(p, b, door);
    case "industrial": return skWorksLot(p, b, rnd, door);
    case "downtown": return skDowntown(p, b, fac, hs, rnd, door);
    default: return skShop(p, b, fac, rnd, door);
  }
}

// A skHouse: a terrace skHouse up its skStoop under a skCornice (three in five), or a gabled cottage behind
// its picket fence with a porch and a round skWindow in its gable.
function skHouse(p: SkPen, b: SkRect, rnd: SkRand, door: SkDoor) {
  const w = b.x1 - b.x0, mid = (b.x0 + b.x1) / 2, y0 = p.y0;
  if (rnd() < 0.6) {
    const z0 = b.z0 + 1.3, z1 = Math.min(b.z1, z0 + 11), floors = 2 + (rnd() < 0.4 ? 1 : 0), top = y0 + 0.6 + floors * 3.1, fz = z0 - 0.02;
    skMass(p, b.x0, y0, z0, b.x1, top, z1, { front: false });
    skCornice(p, b.x0, b.x1, top, z0);
    const dx = rnd() < 0.5 ? b.x0 + 1.3 : b.x1 - 1.3;
    skWindowRows(p, b.x0 + 0.2, b.x1 - 0.2, y0 + 0.6 + 3.1, floors - 1, 3.1, fz, rnd);
    for (let x = b.x0 + 0.9; x < b.x1 - 0.9; x += 2.3) if (Math.abs(x - dx) > 1.5) skWindow(p, x, y0 + 1.5, 1.1, 1.7, fz, rnd());
    door(dx, z0); skDoorway(p, dx, fz, 1.0, 2.5);
    skStoop(p, dx, b.z0 + 0.05, 3);
    skBricks(p, b.x0, b.x1, y0 + 0.6, top - 0.8, fz, rnd, 2);
    if (rnd() < 0.5) skChimney(p, b.x0 + 0.8, top, z1 - 2);
  } else {
    const x0 = b.x0 + 0.6, x1 = b.x1 - 0.6, z0 = b.z0 + 3, z1 = Math.min(b.z1, z0 + 9), floors = rnd() < 0.5 ? 2 : 1, top = y0 + 3.0 * floors + 0.3, fz = z0 - 0.02;
    skMass(p, x0, y0, z0, x1, top, z1, { front: false });
    const ridge = skGableRoof(p, x0, x1, z0, z1, top);
    if (floors > 1) skWindowRows(p, x0 + 0.2, x1 - 0.2, y0 + 3, floors - 1, 3, fz, rnd);
    const dx = mid + (rnd() < 0.5 ? -1 : 1) * Math.min(1.6, w / 4);
    for (const x of [x0 + 0.9, x1 - 0.9]) if (Math.abs(x - dx) > 1.4) skWindow(p, x, y0 + 0.9, 1.1, 1.5, fz, rnd());
    door(dx, z0); skDoorway(p, dx, fz, 1.0, 2.2);
    // A porch: a little roof on two posts over the door.
    const pz = z0 - 1.4;
    p.s.tri(dx - 1.1, y0 + 2.7, z0, dx + 1.1, y0 + 2.7, z0, dx + 1.1, y0 + 2.4, pz, SK_PAPER, [0, 0.98, -0.2]); p.s.tri(dx - 1.1, y0 + 2.7, z0, dx + 1.1, y0 + 2.4, pz, dx - 1.1, y0 + 2.4, pz, SK_PAPER, [0, 0.98, -0.2]);
    p.k.poly([[dx - 1.1, y0 + 2.7, z0], [dx - 1.1, y0 + 2.4, pz], [dx + 1.1, y0 + 2.4, pz], [dx + 1.1, y0 + 2.7, z0]], false, 0.05);
    for (const px of [dx - 1.0, dx + 1.0]) { p.s.box(px, y0 + 1.2, pz + 0.1, 0.1, 2.4, 0.1, SK_PAPER); p.k.seg(px, y0, pz + 0.05, px, y0 + 2.4, pz + 0.05); }
    p.k.hatch([dx - 1.05, y0 + 0.02, pz + 0.1], [2.1, 0, 0], [0, 0, 1.25], 0.3, -1, 0.1);
    skPicketFence(p, b.x0 + 0.2, dx - 0.7, b.z0 + 0.3); skPicketFence(p, dx + 0.7, b.x1 - 0.2, b.z0 + 0.3);
    p.k.seg(dx - 0.6, y0 + 0.02, b.z0 + 0.3, dx - 0.6, y0 + 0.02, pz); p.k.seg(dx + 0.6, y0 + 0.02, b.z0 + 0.3, dx + 0.6, y0 + 0.02, pz);
    // (A round skWindow high in the gable at its first end.)
    const gx = x0 - 0.37, gy = top + (ridge - top) * 0.4, zm = (z0 + z1) / 2, pts: number[][] = [];
    for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([gx, gy + Math.sin(a) * 0.32, zm + Math.cos(a) * 0.32]); }
    p.k.poly(pts);
    if (rnd() < 0.6) skChimney(p, x1 - 0.9, ridge - 1.0, zm + 1);
  }
}
// Flats: four or five floors of windows over a ground floor, the entrance under a canopy with its
// name squiggled over it, a water tower on the roof now and then.
function skFlats(p: SkPen, b: SkRect, rnd: SkRand, door: SkDoor) {
  const y0 = p.y0, z0 = b.z0 + 0.8, z1 = Math.min(b.z1, z0 + 14), floors = 4 + (rnd() < 0.4 ? 1 : 0), top = y0 + floors * 3.2, fz = z0 - 0.02, mid = (b.x0 + b.x1) / 2;
  skMass(p, b.x0, y0, z0, b.x1, top, z1, { front: false });
  skCornice(p, b.x0, b.x1, top, z0);
  p.k.seg(b.x0 - 0.1, y0 + 3.2, fz - 0.05, b.x1 + 0.1, y0 + 3.2, fz - 0.05, 0.1);
  skWindowRows(p, b.x0, b.x1, y0 + 3.2, floors - 1, 3.2, fz, rnd);
  for (let x = b.x0 + 1; x < b.x1 - 1; x += 2.4) if (Math.abs(x - mid) > 1.6) skWindow(p, x, y0 + 0.9, 1.1, 1.6, fz, rnd());
  door(mid, z0); skDoorway(p, mid, fz, 1.6, 2.5);
  p.s.box(mid, y0 + 2.85, z0 - 0.7, 2.6, 0.15, 1.4, SK_PAPER); p.k.box(mid - 1.3, y0 + 2.78, z0 - 1.4, mid + 1.3, y0 + 2.93, z0, 0.06);
  p.k.squiggle(mid - 0.9, y0 + 3.4, fz, 1.8, 0.35);
  skBricks(p, b.x0, b.x1, y0 + 3.4, top - 1, fz, rnd, 3);
  if (rnd() < 0.5) skWaterTower(p, b.x0 + (b.x1 - b.x0) * (0.3 + rnd() * 0.4), top, (z0 + z1) / 2 + 2);
}
// The skSchool: two floors of tall arched windows under a gable, its bell in a cupola on the ridge.
function skSchool(p: SkPen, b: SkRect, rnd: SkRand, door: SkDoor) {
  const y0 = p.y0, z0 = b.z0 + 2, z1 = Math.min(b.z1, z0 + 12), top = y0 + 7.4, fz = z0 - 0.02, mid = (b.x0 + b.x1) / 2;
  skMass(p, b.x0, y0, z0, b.x1, top, z1, { front: false });
  const ridge = skGableRoof(p, b.x0, b.x1, z0, z1, top, 0.3);
  skWindowRows(p, b.x0, b.x1, y0, 2, 3.6, fz, rnd, { h: 2.2, arch: true, pitch: 2.2 });
  door(mid, z0); skDoorway(p, mid, fz, 1.8, 2.8);
  const cz = (z0 + z1) / 2;
  skMass(p, mid - 0.7, ridge - 0.4, cz - 0.7, mid + 0.7, ridge + 1.4, cz + 0.7, { over: 0.06, shadow: 0 });
  p.s.cone(mid, ridge + 2.0, cz, 1.0, 1.2, SK_PAPER, 4, 0, Math.PI / 4);
  p.k.poly([[mid - 0.95, ridge + 1.4, cz - 0.95], [mid, ridge + 2.6, cz], [mid + 0.95, ridge + 1.4, cz - 0.95]], false, 0.05);
  p.k.poly([[mid - 0.25, ridge + 0.3, cz - 0.72], [mid - 0.15, ridge + 0.9, cz - 0.72], [mid + 0.15, ridge + 0.9, cz - 0.72], [mid + 0.25, ridge + 0.3, cz - 0.72]], true);
}
// A park's skKiosk is a paper hut under a gable roof. Its door is in the middle of its front, with a
// serving hatch under a striped awning either side, and it stands at the front of its lot so that
// the door the truck's crew carries the goods through is in its wall.
function skKiosk(p: SkPen, b: SkRect, door: SkDoor) {
  const y0 = p.y0, cx = (b.x0 + b.x1) / 2, w = Math.min(4.6, b.x1 - b.x0 - 0.6), x0 = cx - w / 2, x1 = cx + w / 2;
  const z0 = b.z0, z1 = Math.min(b.z1, z0 + 3), top = y0 + 2.9, fz = z0 - 0.02;
  skMass(p, x0, y0, z0, x1, top, z1, { front: false, shadow: 3 });
  skGableRoof(p, x0, x1, z0, z1, top, 0.5, 0.3);
  door(cx, z0); skDoorway(p, cx, fz, 1.0, 2.3);
  // (Each hatch fills its side of the front between the door's frame and the corner.)
  const hw = Math.min(1.2, w / 2 - 0.95);
  for (const sx of [-1, 1]) {
    const hx = cx + sx * (0.65 + (w / 2 - 0.65) / 2), ax0 = sx < 0 ? x0 + 0.1 : cx + 0.7, ax1 = sx < 0 ? cx - 0.7 : x1 - 0.1;
    skWindow(p, hx, y0 + 1.15, hw, 0.95, fz, 0.2 + 0.6 * skHash(hx, z0));
    p.s.box(hx, y0 + 1.04, z0 - 0.14, hw + 0.2, 0.06, 0.28, SK_PAPER);
    p.k.seg(hx - hw / 2 - 0.1, y0 + 1.07, z0 - 0.28, hx + hw / 2 + 0.1, y0 + 1.07, z0 - 0.28, 0.03);
    skAwning(p, ax0, ax1, y0 + 2.75, z0, 0.8);
  }
}
// A skWorks: a shed under a north-light skSawtooth roof, big loading doors braced in X, its trade's
// name painted big on its front, a round skChimney skStack now and then.
function skWorksLot(p: SkPen, b: SkRect, rnd: SkRand, door: SkDoor) {
  const y0 = p.y0, top = y0 + 5.5 + rnd() * 2, fz = b.z0 - 0.02, mid = (b.x0 + b.x1) / 2;
  skMass(p, b.x0, y0, b.z0, b.x1, top, b.z1, { front: false, over: 0.3 });
  skSawtooth(p, b.x0, b.x1, b.z0, b.z1, top);
  const dw = Math.min(4, (b.x1 - b.x0) * 0.35), dh = 4;
  skFrame(p, mid - dw / 2, y0, dw, dh, fz, 0.1);
  p.k.seg(mid - dw / 2, y0, fz, mid + dw / 2, y0 + dh, fz); p.k.seg(mid + dw / 2, y0, fz, mid - dw / 2, y0 + dh, fz); p.k.seg(mid, y0, fz, mid, y0 + dh, fz);
  door(mid, b.z0);
  for (let x = b.x0 + 1.2; x < b.x1 - 1; x += 2.6) if (Math.abs(x - mid) > dw / 2 + 0.8) skWindow(p, x, y0 + 2.8, 1.6, 1.4, fz, rnd() * 0.7 + 0.3);
  p.k.squiggle(b.x0 + 0.8, top - 1.4, fz, Math.max(1, b.x1 - b.x0 - 1.6), 0.55);
  if (rnd() < 0.4) skStack(p, b.x1 - 2, top, (b.z0 + b.z1) / 2 + 2, 6 + rnd() * 5);
}
// A skSawtooth roof over x0..x1, z0..z1 from height y: teeth along x, their steep glazed faces
// toward the back, drawn as rows of panes.
export function skSawtooth(p: SkPen, x0: number, x1: number, z0: number, z1: number, y: number) {
  const n = Math.max(1, Math.round((z1 - z0) / 5)), d = (z1 - z0) / n, h = 1.8;
  for (let i = 0; i < n; i++) {
    const za = z0 + i * d, zb = za + d;
    p.s.tri(x0, y, za, x1, y, za, x1, y + h, zb, SK_PAPER, [0, 0.94, -0.34]); p.s.tri(x0, y, za, x1, y + h, zb, x0, y + h, zb, SK_PAPER, [0, 0.94, -0.34]);
    p.s.tri(x0, y + h, zb, x1, y + h, zb, x1, y, zb, SK_PAPER, [0, 0, 1]); p.s.tri(x0, y + h, zb, x1, y, zb, x0, y, zb, SK_PAPER, [0, 0, 1]);
    for (const x of [x0, x1]) { p.s.tri(x, y, za, x, y + h, zb, x, y, zb, SK_PAPER, [x === x0 ? -1 : 1, 0, 0]); p.k.poly([[x, y, za], [x, y + h, zb], [x, y, zb]], false, 0.06); }
    p.k.seg(x0, y + h, zb, x1, y + h, zb, 0.15);
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.0) p.k.seg(x, y + 0.15, zb + 0.02, x, y + h - 0.15, zb + 0.02);
  }
}
// A round skChimney skStack from a roof at (x, roof, z), `h` tall, banded near its top, its cap ink.
export function skStack(p: SkPen, x: number, roof: number, z: number, h: number) {
  p.s.cyl(x, roof + h / 2, z, 0.55, h, SK_PAPER, 10);
  p.k.seg(x - 0.55, roof, z, x - 0.45, roof + h, z, 0.1); p.k.seg(x + 0.55, roof, z, x + 0.45, roof + h, z, 0.1);
  for (const y of [roof + h - 0.3, roof + h - 0.7]) skRing(p, x, y, z, 0.47);
  p.s.cyl(x, roof + h + 0.08, z, 0.42, 0.16, SK_INK, 8);
}
// A skShop: its shopfront (a display skWindow with glints over its stall riser, the dark skDoorway, a
// fascia lettered in squiggles, an skAwning two in three times), one or two floors over it under a
// cornice. The barber's has its pole.
function skShop(p: SkPen, b: SkRect, fac: string, rnd: SkRand, door: SkDoor) {
  const y0 = p.y0, w = b.x1 - b.x0, floors = 1 + (rnd() < 0.7 ? 1 : 0) + (rnd() < 0.25 ? 1 : 0), gf = 4.2, top = y0 + gf + (floors - 1) * 3.3, fz = b.z0 - 0.02;
  skMass(p, b.x0, y0, b.z0, b.x1, top, b.z1, { front: false });
  skCornice(p, b.x0, b.x1, top, b.z0, rnd() < 0.7);
  if (floors > 1) { skWindowRows(p, b.x0, b.x1, y0 + gf, floors - 1, 3.3, fz, rnd); skBricks(p, b.x0, b.x1, y0 + gf, top - 0.8, fz, rnd, 2); }
  const dx = b.x1 - 1.3, wx0 = b.x0 + 0.5, wx1 = dx - 0.9;
  if (wx1 - wx0 > 0.8) {
    skFrame(p, wx0, y0 + 0.6, wx1 - wx0, 2.4, fz, 0.08);
    p.k.seg(wx0 + 0.15, y0 + 0.4, fz, wx1 - 0.15, y0 + 0.4, fz);
    for (let x = wx0 + 1.6; x < wx1 - 0.6; x += 1.6) p.k.seg(x, y0 + 0.6, fz, x, y0 + 3.0, fz);
    p.k.seg(wx0 + 0.3, y0 + 2.6, fz, wx0 + 0.8, y0 + 2.1, fz); p.k.seg(wx0 + 0.5, y0 + 2.75, fz, wx0 + 1.2, y0 + 2.05, fz);
  }
  door(dx, b.z0); skDoorway(p, dx, fz, 1.1, 2.6);
  skFrame(p, b.x0 + 0.3, y0 + 3.25, w - 0.6, 0.7, fz, 0.1);
  p.k.squiggle(b.x0 + 0.7, y0 + 3.37, fz - 0.01, Math.max(1, w - 1.6 - rnd() * 0.8), 0.42);
  if (rnd() < 0.65) skAwning(p, b.x0 + 0.2, b.x1 - 0.2, y0 + 3.15, b.z0);
  if (fac === "skBarber") skBarberPole(p, b.x0 + 0.35, fz - 0.15);
}
// A barber's pole beside the door: a striped cylinder.
export function skBarberPole(p: SkPen, x: number, z: number) {
  const y = p.y0 + 2.0;
  p.s.cyl(x, y + 0.45, z - 0.15, 0.1, 0.9, SK_PAPER, 8);
  for (let i = 0; i < 5; i++) p.k.seg(x - 0.1, y + 0.1 + i * 0.16, z - 0.25, x + 0.1, y + 0.22 + i * 0.16, z - 0.25);
  p.k.seg(x - 0.1, y, z - 0.15, x - 0.1, y + 0.9, z - 0.15); p.k.seg(x + 0.1, y, z - 0.15, x + 0.1, y + 0.9, z - 0.15);
}
// A skDowntown block: a tall ground floor of arched windows, pilasters at its ends, floors of
// windows, a deep skCornice, a water tower or a flagpole on its roof. The Gazette's name runs big
// across its top on a board; the Studios' top floor is a studio's great window.
function skDowntown(p: SkPen, b: SkRect, fac: string, hs: number, rnd: SkRand, door: SkDoor) {
  const y0 = p.y0, floors = Math.max(4, Math.round(4 + hs * (2 + rnd() * 5))), gf = 5, top = y0 + gf + (floors - 1) * 3.5, fz = b.z0 - 0.02, mid = (b.x0 + b.x1) / 2, studio = fac === "skStudios";
  skMass(p, b.x0, y0, b.z0, b.x1, top, b.z1, { front: false });
  skCornice(p, b.x0, b.x1, top, b.z0);
  p.k.seg(b.x0 - 0.1, y0 + gf, fz - 0.05, b.x1 + 0.1, y0 + gf, fz - 0.05, 0.1);
  for (let x = b.x0 + 1.5; x < b.x1 - 1.2; x += 3) if (Math.abs(x - mid) > 1.8) skWindow(p, x, y0 + 0.8, 1.5, 3.0, fz, rnd(), true);
  skWindowRows(p, b.x0, b.x1, y0 + gf, floors - 1 - (studio ? 1 : 0), 3.5, fz, rnd);
  if (studio) { const y = top - 3.3; skFrame(p, b.x0 + 0.6, y, b.x1 - b.x0 - 1.2, 2.8, fz, 0.1); for (let x = b.x0 + 1.4; x < b.x1 - 0.8; x += 0.8) p.k.seg(x, y, fz, x, y + 2.8, fz); p.k.seg(b.x0 + 0.6, y + 1.4, fz, b.x1 - 0.6, y + 1.4, fz); }
  for (const x of [b.x0 + 0.35, b.x1 - 0.35]) { p.k.seg(x - 0.2, y0, fz - 0.03, x - 0.2, top - 0.7, fz - 0.03); p.k.seg(x + 0.2, y0, fz - 0.03, x + 0.2, top - 0.7, fz - 0.03); }
  door(mid, b.z0); skDoorway(p, mid, fz, 1.8, 3.2);
  if (fac === "skGazette") { p.s.box(mid, top + 0.9, b.z0 + 0.2, b.x1 - b.x0 - 1, 1.6, 0.1, SK_PAPER); skFrame(p, b.x0 + 0.5, top + 0.1, b.x1 - b.x0 - 1, 1.6, b.z0 + 0.14, 0.12); p.k.squiggle(b.x0 + 1, top + 0.4, b.z0 + 0.13, b.x1 - b.x0 - 2, 1.0); }
  else if (rnd() < 0.45) skWaterTower(p, b.x0 + (b.x1 - b.x0) * (0.3 + rnd() * 0.4), top, (b.z0 + b.z1) / 2 + 2);
  else if (rnd() < 0.5) { p.k.seg(mid, top, b.z0 + 1, mid, top + 4, b.z0 + 1); p.k.poly([[mid, top + 4, b.z0 + 1], [mid + 1.2, top + 3.6, b.z0 + 1], [mid, top + 3.2, b.z0 + 1]]); }
}

// ---- a block's middle ---------------------------------------------------------------------------
// A tower in a block's middle skDowntown (`hs` its height share): a shaft of windows stepped back
// once near its top, under a water tower; in its own skFrame, centred.
export function skTower(p: SkPen, b: SkRect, hs: number, rnd: SkRand) {
  const y0 = p.y0, floors = Math.max(5, Math.round(5 + hs * (3 + rnd() * 8))), step = Math.max(2, Math.floor(floors * 0.25)), h1 = y0 + (floors - step) * 3.4, top = h1 + step * 3.4;
  skMass(p, b.x0, y0, b.z0, b.x1, h1, b.z1, { front: false });
  skWindowRows(p, b.x0, b.x1, y0, floors - step, 3.4, b.z0 - 0.02, rnd);
  skCornice(p, b.x0, b.x1, h1, b.z0, false);
  const i = Math.min(2.5, (b.x1 - b.x0) / 4);
  skMass(p, b.x0 + i, h1, b.z0 + i, b.x1 - i, top, b.z1 - i, { front: false, shadow: 0 });
  skWindowRows(p, b.x0 + i, b.x1 - i, h1, step, 3.4, b.z0 + i - 0.02, rnd);
  skWaterTower(p, (b.x0 + b.x1) / 2, top, (b.z0 + b.z1) / 2);
}
// A skWorks shed in a block's middle, `floorH` tall, under its skSawtooth roof; in its own skFrame, centred.
export function skWorks(p: SkPen, b: SkRect, floorH: number) {
  skMass(p, b.x0, p.y0, b.z0, b.x1, p.y0 + floorH, b.z1, { over: 0.3 });
  skSawtooth(p, b.x0, b.x1, b.z0, b.z1, p.y0 + floorH);
}
// A paved court where another town parks, `w` by `d`, centred: its kerb, flagstones drawn here and
// there, benches along two sides.
export function skCourt(p: SkPen, w: number, d: number) {
  const y = p.y0 + 0.02, k = p.k;
  k.poly([[-w / 2, y, -d / 2], [w / 2, y, -d / 2], [w / 2, y, d / 2], [-w / 2, y, d / 2]], true, 0.2);
  for (let x = -w / 2 + 1.2; x < w / 2 - 1; x += 1.2) for (let z = -d / 2 + 1.2; z < d / 2 - 1; z += 1.2) if (skHash(x * 1.3, z * 0.7) < 0.18) k.poly([[x, y, z], [x + 1.2, y, z], [x + 1.2, y, z + 1.2]]);
  for (const zz of [-d / 2 + 1, d / 2 - 1]) for (let x = -w / 2 + 3; x < w / 2 - 3; x += 7) skBench(p, x, zz, zz < 0 ? 1 : -1);
}
// A skBench at (x, z), facing +z (`facing` 1) or -z (-1).
function skBench(p: SkPen, x: number, z: number, facing: number) {
  const y = p.y0, s = p.s, k = p.k, bz = z - facing * 0.25;
  s.box(x, y + 0.45, z, 1.6, 0.06, 0.45, SK_PAPER); s.box(x, y + 0.75, bz, 1.6, 0.5, 0.05, SK_PAPER);
  k.box(x - 0.8, y + 0.42, z - 0.22, x + 0.8, y + 0.48, z + 0.22, 0.04);
  k.seg(x - 0.8, y + 0.5, bz, x + 0.8, y + 0.5, bz, 0.04); k.seg(x - 0.8, y + 1.0, bz, x + 0.8, y + 1.0, bz, 0.04);
  for (const lx of [x - 0.65, x + 0.65]) k.seg(lx, y, z, lx, y + 1.0, z - facing * 0.2);
}
// A works' yard, `w` by `d`, centred: crates braced in X, barrels hooped, paper rolls on their
// sides, stacked one or two high.
export function skYard(p: SkPen, w: number, d: number, rnd: SkRand) {
  const y0 = p.y0;
  for (let x = -w / 2 + 0.7; x < w / 2 - 0.6; x += 1.4) for (let z = -d / 2 + 0.7; z < d / 2 - 0.6; z += 1.4) {
    const r = rnd(), n = 1 + Math.floor(rnd() * 2);
    if (r >= 0.75) {
      p.s.cyl(x, y0 + 0.45, z, 0.45, 1.2, SK_PAPER, 12, 0, Math.PI / 2);
      for (const xx of [x - 0.6, x + 0.6]) { const pts: number[][] = []; for (let j = 0; j <= 12; j++) { const a = j / 12 * Math.PI * 2; pts.push([xx, y0 + 0.45 + Math.sin(a) * 0.45, z + Math.cos(a) * 0.45]); } p.k.poly(pts); }
      p.k.seg(x - 0.6, y0 + 0.9, z, x + 0.6, y0 + 0.9, z); p.k.seg(x - 0.6, y0, z, x + 0.6, y0, z);
      continue;
    }
    for (let i = 0; i < n; i++) {
      const y = y0 + i * 1.0;
      if (r < 0.45) { skMass(p, x - 0.55, y, z - 0.55, x + 0.55, y + 1.0, z + 0.55, { over: 0.05, shadow: i ? 0 : 1, front: false }); p.k.seg(x - 0.55, y, z - 0.57, x + 0.55, y + 1, z - 0.57); p.k.seg(x + 0.55, y, z - 0.57, x - 0.55, y + 1, z - 0.57); }
      else { p.s.cyl(x, y + 0.5, z, 0.45, 1.0, SK_PAPER, 10); for (const yy of [y + 0.02, y + 0.3, y + 0.7, y + 0.98]) skRing(p, x, yy, z, 0.46); p.k.seg(x - 0.46, y, z, x - 0.46, y + 1, z); p.k.seg(x + 0.46, y, z, x + 0.46, y + 1, z); }
    }
  }
}
// A park's path and its pond (`pts` its ground's outline, tile-local): a path looping round
// inside its edge, and in the Duck Pond's park its pond, rippled, with two ducks on it.
export function skPark(p: SkPen, pts: [number, number][], pond: boolean) {
  const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cz = pts.reduce((a, q) => a + q[1], 0) / pts.length, y = p.y0 + 0.02;
  for (const f of [0.62, 0.68]) {
    const loop: number[][] = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48 * pts.length, j = Math.floor(t) % pts.length, u = t - Math.floor(t), a = pts[j], b = pts[(j + 1) % pts.length];
      loop.push([cx + (a[0] + (b[0] - a[0]) * u - cx) * f, y, cz + (a[1] + (b[1] - a[1]) * u - cz) * f]);
    }
    p.k.poly(loop);
  }
  if (!pond) return;
  const r = 6, edge: number[][] = [];
  for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, rr = r * (1 + 0.12 * Math.sin(3 * a + 1)); edge.push([cx + Math.cos(a) * rr * 1.3, y, cz + Math.sin(a) * rr]); }
  p.k.poly(edge);
  for (let i = 0; i < 4; i++) { const x = cx - 3 + i * 2, z = cz - 1 + (i % 2) * 2; p.k.seg(x - 0.6, y, z, x + 0.6, y, z); }
  for (const [dx, dz] of [[-2, 1], [2.5, -1.5]]) {
    const x = cx + dx, z = cz + dz;
    p.s.ico(x, y + 0.15, z, 0.22, SK_PAPER, 0.7); p.s.ico(x + 0.22, y + 0.35, z, 0.1, SK_PAPER);
    p.k.poly([[x - 0.3, y + 0.1, z], [x - 0.25, y + 0.3, z], [x + 0.15, y + 0.3, z], [x + 0.25, y + 0.45, z], [x + 0.35, y + 0.35, z], [x + 0.2, y + 0.1, z], [x - 0.3, y + 0.1, z]]);
  }
}
// A back garden's fence (rect a0, n0, a1, n1 in its face's skFrame): pickets round three sides, a
// patio's flags drawn by the house.
export function skGarden(p: SkPen, a0: number, n0: number, a1: number, n1: number, patio: boolean) {
  const k = p.k, y = p.y0;
  const side = (xa: number, za: number, xb: number, zb: number) => {
    k.seg(xa, y + 0.9, za, xb, y + 0.9, zb, 0.05); k.seg(xa, y + 0.4, za, xb, y + 0.4, zb, 0.05);
    const n = Math.max(1, Math.floor(Math.hypot(xb - xa, zb - za) / 0.3));
    for (let i = 0; i <= n; i++) { const t = i / n, x = xa + (xb - xa) * t, z = za + (zb - za) * t; k.seg(x, y, z, x, y + 1.1, z); }
  };
  side(a0, n0, a0, n1); side(a0, n1, a1, n1); side(a1, n1, a1, n0);
  if (patio) { k.poly([[a0 + 0.5, y + 0.03, n0], [a0 + 0.5, y + 0.03, n0 + 3], [a1 - 0.5, y + 0.03, n0 + 3], [a1 - 0.5, y + 0.03, n0]]); for (let x = a0 + 1.5; x < a1 - 0.6; x += 1) k.seg(x, y + 0.03, n0, x, y + 0.03, n0 + 3); }
}
// A garden shed at (x, z): a little gabled box, its door and its window.
export function skShed(p: SkPen, x: number, z: number) {
  skMass(p, x - 1.2, p.y0, z - 0.9, x + 1.2, p.y0 + 2.0, z + 0.9, { over: 0.08, shadow: 2 });
  skGableRoof(p, x - 1.2, x + 1.2, z - 0.9, z + 0.9, p.y0 + 2.0, 0.4, 0.15);
  skFrame(p, x - 0.9, p.y0, 0.8, 1.7, z - 0.92, 0.04); skWindow(p, x + 0.5, p.y0 + 0.9, 0.6, 0.6, z - 0.92, 0.3);
}
// A planter: a low paper box, a band drawn round its top.
export function skPlanter(p: SkPen) {
  skMass(p, -1.1, p.y0, -1.1, 1.1, p.y0 + 0.45, 1.1, { over: 0.05, shadow: 0.6 });
  p.k.box(-1.0, p.y0 + 0.45, -1.0, 1.0, p.y0 + 0.46, 1.0, 0);
}

// ---- trees --------------------------------------------------------------------------------------
// A tree at (x, y, z), `h` tall, its crown `r` across: a paper trunk with a bough, a crown of
// paper lumps (the pass draws their outline, a cloud's from any side, and where they overlap),
// leaf marks on it, and its shadow hatched on the ground.
export function skTree(p: SkPen, x: number, y: number, z: number, h: number, r: number) {
  const top = y + h * 0.55, cy = y + h - r * 0.9, k = p.k;
  p.s.cyl(x, (y + top) / 2, z, 0.14, top - y, SK_PAPER, 6);
  k.seg(x - 0.15, y, z, x - 0.1, top, z); k.seg(x + 0.16, y, z, x + 0.1, top, z);
  k.seg(x, top - 0.6, z, x + 0.5, top + 0.2, z);
  p.s.ico(x, cy, z, r * 0.7, SK_PAPER);
  const ph = skHash(x, z) * 6.3;
  for (let i = 0; i < 5; i++) {
    const a = ph + i * 1.257, d = r * 0.48, ly = cy + (i % 2 ? 0.25 : -0.2) * r + (i === 4 ? 0.35 * r : 0);
    p.s.ico(x + Math.cos(a) * d, ly, z + Math.sin(a) * d, r * (0.5 + 0.12 * skHash(i, x)), SK_PAPER);
  }
  for (let i = 0; i < 7; i++) {
    const a = skHash(x + i, z * 1.3) * 6.3, d = r * 0.65 * Math.sqrt(skHash(z + i, x)), b = skHash(i, x + z) * 6.3, ox = Math.cos(b) * r * 0.95, oz = Math.sin(b) * r * 0.95, py = cy + Math.sin(a) * d;
    k.poly([[x + ox, py, z + oz], [x + ox + 0.12, py + 0.12, z + oz], [x + ox + 0.26, py, z + oz]]);
  }
  const sx = -p.L[0] / p.L[1], sz = -p.L[2] / p.L[1], sl = Math.hypot(sx, sz) || 1, gx = x + sx / sl * r * 0.9, gz = z + sz / sl * r * 0.9;
  k.hatch([gx - r * 0.7, y + 0.03, gz - r * 0.5], [r * 1.4, 0, 0], [0, 0, r], 0.32, -1, 0.25);
}
