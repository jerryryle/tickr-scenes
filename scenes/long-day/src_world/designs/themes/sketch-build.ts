// The sketch city's builders (themebuild.ts ThemeBuild): what it draws in place of the shared
// builders' pieces, drawn for line.
import { skOutskirtCell } from "../../../src/city-sketch/sketch-build.ts";
import { skPen, skTree } from "../../../src/city-sketch/sketch-buildings-town.ts";
import { SK_PAPER } from "../../../src/city-sketch/sketch-style.ts";
import { cm2, doorSpot, frameRot } from "../../../src/citykit.ts";
import type { District } from "../../../src/cityplan.ts";
import { PK } from "../../../src/cityprobes.ts";
import { place } from "../../../src/contents.ts";
import type { FurniturePiece } from "../../../src/decor.ts";
import { DC, pavementObstacle } from "../../../src/decor.ts";
import { Batch } from "../../../src/geom.ts";
import { CURB_H, KERB, STREET } from "../../../src/grid.ts";
import { range } from "../../../src/rng.ts";
import { STOP_BACK } from "../../../src/route.ts";
import { frontPt } from "../../../src/shapes.ts";
import { InkBatch, skFillMaterial, skGroundMaterial } from "../../../src/sketch.ts";
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { skCourt, skGarden, skLot, skPark, skPlanter, skShed, skTower, skWorks, skYard } from "./sketch-buildings-town.ts";
import { SK_STREET, skBin, skHydrant, skLamp, skMailbox, skManhole, skMedian, skMeter, skNews, skRack, skShelter, skSignal, skStopSign, skStreetBench, skStreetLines } from "./sketch-street.ts";
import { skEmblem, skKerbDoor } from "./sketch-trades.ts";

// Its street furniture, a piece in each modern one's place, drawn in the city's ink (sketch-street.ts).
const skPiece = (f: (s: Batch, k: InkBatch, x: number, z: number, ix: number, iz: number, y0: number) => void): FurniturePiece => (s, x, z, ix, iz, y0) => f(s, DC.ink!, x, z, ix, iz, y0);
const SK_FURNITURE: Record<number, FurniturePiece> = {
  [PK.hydrant]: skPiece(skHydrant), [PK.trash]: skPiece(skBin), [PK.bench]: skPiece(skStreetBench), [PK.mailbox]: skPiece(skMailbox),
  [PK.news]: skPiece(skNews), [PK.meter]: skPiece(skMeter), [PK.shelter]: skPiece(skShelter), [PK.rack]: skPiece(skRack),
};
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
  outskirtCell(ground, x, z, wx, wz, seed) { ground.boxTop(x + 6, -0.16, z + 6, 12, 0.1, 12, SK_PAPER); skOutskirtCell(DC.ink!, x, z, wx, wz, seed); },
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
    // ---- its own kinds of recipe, which the shared builders place by name ----
    // The sketch city's recipes (sketch-buildings-town.ts), each drawn with a pen turned into its
    // frame: a lot's building on `rect` in its face's frame, by its district (a park's pavilion where
    // the district is "park") and its block's trade, its door where it puts it; a block middle's tower
    // or works; a court; a works' yard; a park's path (and the Duck Pond's pond).
    skLot: (R, _g, s, rnd) => {
      const [x0, z0, x1, z1] = R.rect as number[], side = R.side as number;
      skLot(skPen(s, DC.ink, frameRot(), CURB_H), { x0, z0, x1, z1 }, R.district as District, DC.fac, R.hs as number, rnd, (a, n) => { if (side >= 0) doorSpot(side, a, n); });
    },
    skTower: (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; skTower(skPen(s, DC.ink, frameRot(), CURB_H), { x0, z0, x1, z1 }, R.hs as number, rnd); },
    skWorks: (R, _g, s) => { const [x0, z0, x1, z1] = R.rect as number[]; skWorks(skPen(s, DC.ink, frameRot(), CURB_H), { x0, z0, x1, z1 }, R.floorH as number); },
    skCourt: (R, _g, s) => { skCourt(skPen(s, DC.ink, frameRot(), CURB_H), R.w as number, R.d as number); },
    skYard: (R, _g, s, rnd) => { skYard(skPen(s, DC.ink, frameRot(), CURB_H), R.w as number, R.d as number, rnd); },
    skPark: (R, _g, s) => { skPark(skPen(s, DC.ink, frameRot(), CURB_H), R.pts as [number, number][], DC.fac === "skDuckPond"); },
    // ---- the shared kinds it draws its own way ----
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
