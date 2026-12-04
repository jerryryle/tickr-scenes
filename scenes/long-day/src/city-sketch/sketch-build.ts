// The sketch city's builders (themebuild.ts ThemeBuild): what it draws in place of the shared
// builders' pieces, drawn for line.
import type { ThemeBuild } from "../themebuild.ts";
import type { FurniturePiece } from "../decor.ts";
import { cm2 } from "../citykit.ts";
import { hash2, range } from "../rng.ts";
import { place } from "../contents.ts";
import { skGarden, skPlanter, skShed } from "./sketch-buildings-town.ts";
import { skEmblem, skKerbDoor } from "./sketch-trades.ts";
import { skBin, skHydrant, skMailbox, skManhole, skMeter, skNews, skRack, skShelter, skSignal, skStopSign, skStreetBench } from "./sketch-street.ts";
import { DC, pavementObstacle } from "../decor.ts";
import { PK } from "../cityprobes.ts";
import { doorSpot, frameRot } from "../citykit.ts";
import { CURB_H, KERB, STREET } from "../grid.ts";
import { STOP_BACK } from "../route.ts";
import { skCourt, skLot, skPark, skPen, skTower, skTree, skWorks, skYard } from "./sketch-buildings-town.ts";
import { SK_STREET, skLamp, skMedian, skStreetLines } from "./sketch-street.ts";
import { DRAW } from "../contents.ts";
import type { District } from "../cityplan.ts";
import { Batch } from "../geom.ts";
import { InkBatch, skFillMaterial, skGroundMaterial, skHash } from "../sketch.ts";
import { SK_PAPER } from "./sketch-style.ts";
import { frontPt } from "../shapes.ts";

// Its street furniture, a piece in each modern one's place, drawn in the city's ink (sketch-street.ts).
const skPiece = (f: (s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) => void): FurniturePiece => (s, x, z, ix, iz, y0) => f(s, DC.ink!, x, z, ix, iz, y0);
const SK_FURNITURE: Record<number, FurniturePiece> = {
  [PK.hydrant]: skPiece(skHydrant), [PK.trash]: skPiece(skBin), [PK.bench]: skPiece(skStreetBench), [PK.mailbox]: skPiece(skMailbox),
  [PK.news]: skPiece(skNews), [PK.meter]: skPiece(skMeter), [PK.shelter]: skPiece(skShelter), [PK.rack]: skPiece(skRack),
};

// A 12 m cell of the sketch city's outskirts at (x, z) in its tile (its middle (wx, wz) in the
// city), drawn as the country road near it draws its land (countryworld.ts skCell): its field's
// furrows one way or the other (a third of the fields), stubble, or a meadow's tufts (a field 48 m by
// 36 m, its kind hashed from its place).
function skOutskirtCell(k: InkBatch, x: number, z: number, wx: number, wz: number, seed: number) {
  const y = -0.09, kind = [0, 1, 2, 2, 3, 3][Math.floor(hash2(Math.floor(wx / 48), Math.floor(wz / 36), seed, 0x5cf) * 6)];
  if (kind === 0) for (let d = 1.5; d < 12; d += 3) k.seg(x + 0.1, y, z + d, x + 11.9, y, z + d);
  else if (kind === 1) for (let d = 1.5; d < 12; d += 3) k.seg(x + d, y, z + 0.1, x + d, y, z + 11.9);
  else for (let i = 0, n = kind === 2 ? 26 : 6; i < n; i++) {
    const px = x + 12 * skHash(wx + i * 0.37, wz), pz = z + 12 * skHash(wz + i * 1.71, wx);
    if (kind === 2) k.seg(px, y, pz, px + 0.05, y + 0.22, pz);
    else { k.seg(px, y, pz, px - 0.12, y + 0.3, pz); k.seg(px, y, pz, px + 0.13, y + 0.27, pz); }
  }
}

export const SKETCH_BUILD: ThemeBuild = {
  street: SK_STREET,
  // (Flat paper with ink drawn on: sketch.ts. Its lamps keep their own material, which lights a
  // signal's lamps by its phase.)
  chunkMaterials(lamp) { return { ground: skGroundMaterial(), solid: skFillMaterial(), lamp }; },
  furniture: SK_FURNITURE,
  manhole(_g, x, z) { skManhole(DC.ink!, x, z); },
  // (Drawn for line, on side 0: sketch-trades.ts.)
  kerbDoor(s, d) {
    if (d.side !== 0) return false;
    const [x, z] = frontPt(0, d.a, d.n);
    skKerbDoor(s, DC.ink!, x, z, d.y ?? CURB_H, d.half, d.h, d.wide || !!d.plain);
    return true;
  },
  yardAsphalt: true,
  // (Paper, its fields drawn on.)
  outskirtCell(ground, x, z, wx, wz, seed) { ground.box(x + 6, -0.16, z + 6, 12, 0.1, 12, SK_PAPER); skOutskirtCell(DC.ink!, x, z, wx, wz, seed); },
  noCloses: true,
  // (A path looping round it: sketch-buildings-town.ts.)
  park: "skPark",
  lot: { recipe: "skLot", all: true },
  yard: "skYard",
  // (Its kerb's top edge inked round: sketch-street.ts.)
  cornerKerb(pts) { DC.ink!.poly(pts.map(([x, z]) => [x, CURB_H + 0.006, z]), true); },
  // (A paved court where others park.)
  carPark(w, d, g, s, rnd) { place("skCourt", { w, d }, g, s, rnd); },
  backBuilding(district, _b, rect, hs, g, s, rnd) {
    if (district === "downtown") place("skTower", { rect, hs: cm2(hs) }, g, s, rnd);
    else place("skWorks", { rect, floorH: cm2(range(rnd, 6, 9)) }, g, s, rnd);
    return true;
  },
  draws: {
    // (A country tree's scribbled crown, and a paper rock: sketch-buildings-town.ts.)
    landTree(R, _g, s, rnd) { skTree(skPen(s, DC.ink!, frameRot(), -0.11), R.x as number, -0.11, R.z as number, 5 + rnd() * 4, 1.5 + rnd() * 1.2); },
    rock(R, _g, s, rnd) { const rr = R.r as number; s.ico(R.x as number, rr * 0.3, R.z as number, rr, SK_PAPER, 0.6, rnd() * 6); },
    // (A picket fence: sketch-buildings-town.ts.)
    garden(R, _g, s) {
      const [A0, n0, A1, n1] = R.rect as number[], p = skPen(s, DC.ink!, frameRot(), CURB_H);
      skGarden(p, A0, n0, A1, n1, !!R.patio);
      if (R.shed !== undefined) skShed(p, A1 - 1.8, n1 - 1.5);
    },
    shed(R, _g, s) { skShed(skPen(s, DC.ink!, frameRot(), CURB_H), (R.x as number | undefined) ?? 0, (R.z as number | undefined) ?? 0); },
    planter(_R, _g, s) { skPlanter(skPen(s, DC.ink!, frameRot(), CURB_H)); },
  },
  // (A trade's sign hung over its door: sketch-trades.ts.)
  emblem(solid, fac, x, z, y0, y1) { skEmblem(solid, DC.ink!, fac, x, z, y0, y1); },
  // (Drawn for line, the signals' lamps in their own colours: sketch-street.ts.)
  stopSign(solid, px, pz, ux, uz, rx, rz) { skStopSign(solid, DC.ink!, px, pz, ux, uz, rx, rz); },
  signal(c) { skSignal(c.solid, c.lamps, DC.ink!, c.px, c.pz, c.fx, c.fz, c.ax, c.az, c.toCentre, c.colors, (j) => c.tag(j as 0 | 1 | 2)); },
  // (A scribbled crown: sketch-buildings-town.ts.)
  tree(s, x, y, z, h, r) { pavementObstacle(x, z, 0.45, PK.tree); skTree(skPen(s, DC.ink, frameRot(), CURB_H), x, y, z, h, r); },
  lamp(s, px, pz, hx, hz) { const l = skLamp(s, DC.ink, px, pz, hx, hz, CURB_H); DC.lampSites.push(l[0], l[1], l[2]); },
  // (Its edge inked.)
  // Its kerbs, joints and markings, inked (sketch-street.ts); it paints nothing.
  streetLines(c) {
    const at = (u: number, y: number, v: number): [number, number, number] => (c.axis === 0 ? [u, y, v] : [v, y, u]);
    skStreetLines(DC.ink, at, { a0: c.a0, a1: c.a1, width: STREET, kerb: KERB, curbH: CURB_H, stopBack: STOP_BACK, oneway: c.oneway, ring: c.ring,
      fwdLo: c.fwdLo, fwdHi: c.fwdHi, backLo: c.backLo, backHi: c.backHi, drives: [c.loD, c.hiD] });
    if (c.median && c.len > 2 * (STOP_BACK + 4) + 12) skMedian(DC.ink, at, c.a0 + STOP_BACK + 4, c.a1 - STOP_BACK - 4, c.cl, CURB_H);
  },
  pit(_g, x, z) { const y = CURB_H + 0.01; DC.ink.poly([[x - 0.7, y, z - 0.7], [x + 0.7, y, z - 0.7], [x + 0.7, y, z + 0.7], [x - 0.7, y, z + 0.7]], true, 0.05); },
};

// ---- its recipes (contents.ts DRAW), which the shared builders place by name ----
// The sketch city's recipes (sketch-buildings-town.ts), each drawn with a pen turned into its
// frame: a lot's building on `rect` in its face's frame, by its district (a park's pavilion where
// the district is "park") and its block's trade, its door where it puts it; a block middle's tower
// or works; a court; a works' yard; a park's path (and the Duck Pond's pond).
DRAW.skLot = (R, _g, s, rnd) => {
  const [x0, z0, x1, z1] = R.rect as number[], side = R.side as number;
  skLot(skPen(s, DC.ink, frameRot(), CURB_H), { x0, z0, x1, z1 }, R.district as District, DC.fac, R.hs as number, rnd, (a, n) => { if (side >= 0) doorSpot(side, a, n); });
};
DRAW.skTower = (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; skTower(skPen(s, DC.ink, frameRot(), CURB_H), { x0, z0, x1, z1 }, R.hs as number, rnd); };
DRAW.skWorks = (R, _g, s) => { const [x0, z0, x1, z1] = R.rect as number[]; skWorks(skPen(s, DC.ink, frameRot(), CURB_H), { x0, z0, x1, z1 }, R.floorH as number); };
DRAW.skCourt = (R, _g, s) => { skCourt(skPen(s, DC.ink, frameRot(), CURB_H), R.w as number, R.d as number); };
DRAW.skYard = (R, _g, s, rnd) => { skYard(skPen(s, DC.ink, frameRot(), CURB_H), R.w as number, R.d as number, rnd); };
DRAW.skPark = (R, _g, s) => { skPark(skPen(s, DC.ink, frameRot(), CURB_H), R.pts as [number, number][], DC.fac === "skDuckPond"); };
