// The whimsy city's builders (themebuild.ts ThemeBuild): what it draws in place of the shared
// builders' pieces.
import { WH_STREET, whimsyTree } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import { flummoxStill } from "../../../src/city-whimsy/whimsy-landmark-flummox.ts";
import { WH } from "../../../src/city-whimsy/whimsy-palette.ts";
import { WH_COBBLES, WH_SCALES } from "../../../src/city-whimsy/whimsy-street.ts";
import { cityTree, cm2, doorSpot, plantTree, whPave } from "../../../src/citykit.ts";
import type { District } from "../../../src/cityplan.ts";
import { PK } from "../../../src/cityprobes.ts";
import { dot } from "../../../src/citystreets.ts";
import { place } from "../../../src/contents.ts";
import type { FurniturePiece } from "../../../src/decor.ts";
import { DC, pavementObstacle } from "../../../src/decor.ts";
import { BAY } from "../../../src/facade.ts";
import { FACADE } from "../../../src/facadetiles.ts";
import type { Batch } from "../../../src/geom.ts";
import { CURB_H, KERB, STREET } from "../../../src/grid.ts";
import { C, CS } from "../../../src/palette.ts";
import { hash2, pick, range } from "../../../src/rng.ts";
import type { Rect } from "../../../src/shapes.ts";
import { frontPt, slab } from "../../../src/shapes.ts";
import { STOP_POST, STOP_Y, stopLetters, stopPolygon } from "../../../src/signallamps.ts";
import { STOP_PLATE } from "../../../src/signals.ts";
import { PLATE_WHIMSY, PLATE_WHIMSY_GATE } from "../../../src/signs.ts";
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { bunting, whimsyFountain, whimsyGarden, whimsyGate, whimsyKerbDoor, whimsyLamp, whimsyLotBuilding, whimsyPavilion, whimsyShed, whimsyTower, whimsyWorks, whimsyYard } from "./whimsy-buildings-town.ts";
import { whimsyBarrel, whimsyBench, whimsyCandyPost, whimsyHoops, whimsyKiosk, whimsyPostPot, whimsyScarf, whimsySignal, whimsySquirter, whimsyToadstool, whimsyTwinLamp } from "./whimsy-street.ts";
import { whimsyEmblem } from "./whimsy-trades.ts";

// Its centre line, a row of polka dots, pink and gold by turns, along the street's frame from a0 to
// a1 at `ac` across.
function polkaDots(g: Batch, axis: 0 | 1, a0: number, a1: number, ac: number, M: number) {
  const m0 = g.mark();   // (The dots are not drawn from far off: Batch.fineFrom.)
  for (let p = a0 + 4.5, k = 0; p < a1 - 4; p += 2.2, k++) dot(g, axis === 0 ? p : ac, M + 0.004, axis === 0 ? ac : p, 0.3, p, k % 2 ? WH.mustard : C.yellow);
  g.fineFrom(m0);
}
// A candy pole's stripes, open tubes `band` long, a and c by turns (its top is capped by what stands
// on it).
const candyPole = (b: Batch, x: number, z: number, y0: number, y1: number, r: number, band: number, a: number, c: number) => {
  for (let y = y0, k = 0; y < y1 - 1e-6; y += band, k++) { const h = Math.min(band, y1 - y); b.tubeSeg(x, y + h / 2, z, r, h, k % 2 ? a : c, 6); }
};
// Its street furniture, a piece in each modern one's place (whimsy-street.ts).
const WHIMSY_FURNITURE: Record<number, FurniturePiece> = {
  [PK.hydrant]: whimsySquirter, [PK.trash]: whimsyBarrel, [PK.bench]: whimsyBench, [PK.mailbox]: whimsyPostPot,
  [PK.news]: whimsyKiosk, [PK.meter]: whimsyCandyPost, [PK.shelter]: whimsyToadstool, [PK.rack]: whimsyHoops,
};
export const WHIMSY_BUILD: ThemeBuild = {
  street: WH_STREET,
  groundPaving: "candy",
  furniture: WHIMSY_FURNITURE,
  // (Mint.)
  manhole(g, x, z) { g.cyl(x, 0.014, z, 0.38, 0.01, WH.mint, 10); },
  // (Round-topped, whimsy-buildings-town.ts; drawn on side 0, as the chunk draws every door: frontPt.)
  kerbDoor(s, d) {
    if (d.plain || d.side !== 0) return false;
    const [x, z] = frontPt(0, d.a, d.n), m0 = s.mark();
    whimsyKerbDoor(s, x, z, d.y ?? CURB_H, d.half, d.h, d.panel, d.frame, d.wide);
    s.fineFrom(m0);   // (From far off the building's own painted door does.)
    return true;
  },
  // (Its arch over the street in, its board carrying the town's name, hand-lettered: signs.ts
  // PLATE_WHIMSY_GATE.)
  gate: {
    all: false,
    draw(solid, plan, x, z, fx, fz, half) { whimsyGate(solid, x, z, fx, fz, half, 0, DC.plates ? (px, py, pz, w, h, r) => DC.plates!.put(plan.name, px, py, pz, w, h, r, PLATE_WHIMSY_GATE) : null); },
  },
  lotsEverywhere: true,
  noCloses: true,
  lot: { recipe: "whimsyLot", all: false },
  closedGarages: true,
  // (A garden where others park: a lawn ringed by a path, trees of its kinds dotted over it, a bowl
  // fountain in the middle of a big one.)
  carPark(w, d, g, s, rnd) {
    const big = w >= 20 && d >= 16;
    place("whimsyGarden", { w, d, ...(big ? { fountain: true } : {}) }, g, s, rnd);
    for (let k = 0; k < Math.floor(w * d / 45); k++) {
      const tx = range(rnd, -w / 2 + 3, w / 2 - 3), tz = range(rnd, -d / 2 + 3, d / 2 - 3);
      if (big && Math.hypot(tx, tz) < Math.min(w, d) / 2 - 1) continue;
      plantTree(s, tx, CURB_H + 0.04, tz, range(rnd, 4.5, 7), range(rnd, 1.3, 2), pick(rnd, CS.trees.greens), rnd);
    }
  },
  // (Downtown, a round tower: whimsy-buildings-town.ts.)
  backBuilding(district, b, _rect, hs, g, s, rnd) {
    if (district !== "downtown") return false;
    place("whimsyTower", { r: cm2(Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2 - 0.3), storeys: Math.max(4, Math.min(11, Math.round(4 + hs * range(rnd, 3, 10)))) }, g, s, rnd);
    return true;
  },
  draws: {
    // ---- its own kinds of recipe, which the shared builders place by name ----
    // A whimsy lot's buildings, on `rect` in its face's frame, by its district (whimsy-buildings-town.ts
    // whimsyLotBuilding): the town clock where the recipe says `clock`, the Tippy Tower along the first
    // side of that trade's blocks downtown, a house's tree behind it.
    whimsyLot: (R, _g, s, rnd) => {
      const [x0, z0, x1, z1] = R.rect as number[], side = R.side as number, district = R.district as District;
      const tree = whimsyLotBuilding(s, { x0, z0, x1, z1 }, CURB_H, district, R.hs as number, { walls: CS.walls, roofs: CS.roofs, gables: CS.gables, maxShopFloors: CS.maxShopFloors }, rnd, (dx0, dx1, n, painted = false) => {
        const bays = Math.max(1, Math.round((dx1 - dx0) / BAY));
        doorSpot(side, painted ? dx1 - (dx1 - dx0) * (Math.floor(bays / 2) + 0.5) / bays : bays > 1 ? dx0 + (dx1 - dx0) * Math.round(bays / 2) / bays : (dx0 + dx1) / 2, n);
      }, { clock: !!R.clock, tippy: district === "downtown" && side === 0 && DC.fac === "whTippyTower" });
      if (tree && rnd() < 0.5) cityTree(s, tree[0] + range(rnd, -2, 2), CURB_H, tree[1], range(rnd, 5, 7), 1.6, pick(rnd, CS.trees.greens), rnd);
    },
    // The whimsy city's garden where others park: a lawn ringed by a path, w by d, a bowl
    // fountain in the middle of a big one (its trees are trees of their own).
    whimsyGarden: (R, g, s) => {
      const w = R.w as number, d = R.d as number, b: Rect = { x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2 };
      whPave(g);
      slab(g, [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]], CURB_H, CURB_H + 0.02, C.path, true);
      g.aux.set(0, 0, -1);
      slab(g, [[b.x0 + 1.4, b.z0 + 1.4], [b.x1 - 1.4, b.z0 + 1.4], [b.x1 - 1.4, b.z1 - 1.4], [b.x0 + 1.4, b.z1 - 1.4]], CURB_H + 0.02, CURB_H + 0.04, CS.grass);
      if (R.fountain) whimsyFountain(s, 0, CURB_H + 0.04, 0, Math.min(w, d) / 2 - 3);
    },
    // A whimsy tower standing on its own (an infill's), its radius and storeys. (Its pods keep
    // within its foot's corners, clear of the lots' towers round it.)
    whimsyTower: (R, _g, s, rnd) => {
      const r = R.r as number;
      whimsyTower(s, 0, 0, r, { x: r - 0.3, zf: r - 0.3, zb: r - 0.3 }, CURB_H, { walls: CS.walls.downtown, roofs: CS.roofs, ground: FACADE.WHIMSY, upper: FACADE.WHIMSY, storeys: R.storeys as number }, rnd);
    },
    // The whimsy city's bunting across a street, between striped poles at (x, z) and (bx, bz).
    bunting: (R, _g, s) => {
      const ax = R.x as number, az = R.z as number, bx = R.bx as number, bz = R.bz as number;
      // (One in five is the Very Long Scarf instead: whimsy-street.ts.)
      if (hash2(Math.round(ax * 10), Math.round(az * 10), R.salt as number, 0x5ca4) < 0.2) whimsyScarf(s, ax, az, bx, bz, 0, R.salt as number);
      else bunting(s, ax, az, bx, bz, 0, R.salt as number);
      pavementObstacle(ax, az, 0.15, PK.lamp); pavementObstacle(bx, bz, 0.15, PK.lamp);
    },
    // The Flummox asleep in its meadow: what does not move of it (whimsy-landmark-flummox.ts).
    flummox(_R, _g, s) { const n0 = s.mark(); flummoxStill(s); s.liftFrom(n0, CURB_H); },
    // ---- the shared kinds it draws its own way ----
    // (A picket fence and a pod shed: whimsy-buildings-town.ts.)
    garden(R, g, s, rnd) {
      const [A0, n0, A1, n1] = R.rect as number[];
      if (R.patio) slab(g, [[A0 + 0.5, n0], [A1 - 0.5, n0], [A1 - 0.5, n0 + 3], [A0 + 0.5, n0 + 3]], CURB_H, CURB_H + 0.03, CS.pavers);
      whimsyGarden(s, A0, n0, A1, n1, CURB_H, R.shed as number | undefined, rnd);
    },
    shed(R, _g, s, rnd) { whimsyShed(s, (R.x as number | undefined) ?? 0, CURB_H, (R.z as number | undefined) ?? 0, R.wall as number, rnd); },
    // (Barrels, spools, crates and yarn bales in place of containers.)
    containers(R, _g, s, rnd) { whimsyYard(s, (R.n as number) * 2.6, (R.rows as number) * 6.3, CURB_H, rnd); },
  },
  // (Centred on its door.)
  pavilion(s, b, wall, rnd) { const bays = Math.max(1, Math.round((b.x1 - b.x0) / BAY)); whimsyPavilion(s, b, bays > 1 ? b.x0 + (b.x1 - b.x0) * Math.round(bays / 2) / bays : (b.x0 + b.x1) / 2, CURB_H, wall, rnd); },
  // (Its wall from its own draws.)
  works(s, b, floorH, rnd) { whimsyWorks(s, b, CURB_H, floorH, CS.walls.industrial, rnd); },
  // (A trade's emblem over its door, lit after dark: whimsy-trades.ts.)
  emblem(solid, fac, x, z, y0, y1) { const m0 = solid.mark(), l = whimsyEmblem(solid, fac, x, z, y0, y1, true); solid.fineFrom(m0); if (l) DC.lampSites.push(...l); },
  // (An iced biscuit on a peppermint post.)
  stopSign(solid, px, pz, ux, uz, rx, rz) {
    candyPole(solid, px, pz, 0, STOP_Y + 0.45, STOP_POST + 0.02, 0.6, WH.red, WH.cream);
    solid.ico(px, STOP_Y + 0.5, pz, 0.08, WH.mustard);
    // (A round biscuit with a crinkled white rim of icing, all within STOP_PLATE of the post.)
    stopPolygon(solid, px, pz, ux, uz, rx, rz, 24, STOP_PLATE, STOP_POST + 0.01, WH.cream, -ux, -uz, 0.035);
    const m0 = solid.mark();   // (From far off it is a plain biscuit.)
    stopPolygon(solid, px, pz, ux, uz, rx, rz, 24, STOP_PLATE, STOP_POST + 0.02, WH.white, ux, uz, 0.035);
    stopPolygon(solid, px, pz, ux, uz, rx, rz, 16, 0.29, STOP_POST + 0.025, WH.red, ux, uz);
    stopLetters(solid, px, pz, ux, uz, rx, rz);
    solid.fineFrom(m0);
  },
  // (A lollipop of gumball lamps on a candy pole, its name on a butter board: whimsy-street.ts.)
  signal(c) {
    whimsySignal(c.solid, c.lamps, c.px, c.pz, c.fx, c.fz, c.ax, c.az, c.toCentre - (c.street.half - c.street.kerb), c.tag,
      c.plates && c.cross ? (x, y, z, w, h, r) => c.plates!.put(c.cross, x, y, z, w, h, r, PLATE_WHIMSY) : null);
  },
  // (A plaza's or path's ground is fish-scale tiles, in rows along the frame's x: whimsy-street.ts
  // applyCandyPaving.)
  paving: { road: WH_COBBLES, walk: WH_SCALES, own: true, plaza: WH_SCALES },
  tree(s, x, y, z, h, r, kind, color) {
    if (kind !== "spiral") pavementObstacle(x, z, 0.45, PK.tree); else pavementObstacle(x, z, 0.8, PK.tree);
    whimsyTree(s, kind, x, y, z, h, r, color, !!CS.snowTufts);
  },
  // (A shepherd's crook.)
  lamp(s, px, pz, hx, hz) { const l = whimsyLamp(s, px, pz, hx, hz, 0); DC.lampSites.push(l[0], l[1], l[2]); },

  plazaPiece(s, cx, y, cz, R) { whimsyFountain(s, cx, y, cz, R); },
  // (Its curl-backed bench: whimsy-street.ts.)
  plazaBench(s, bx, bz, ux, uz, y) { whimsyBench(s, bx - ux * 0.82, bz - uz * 0.82, ux, uz, y); },
  plazaLamp(s, x, z, cx, cz, r, y) { const l = whimsyLamp(s, x, z, x + (cx - x) / r * 1.5, z + (cz - z) / r * 1.5, y); DC.lampSites.push(l[0], l[1], l[2]); },

  lampReach: 1.5,
  // (It has only its own vehicles: whimsyvehicles.ts.)
  noParkedCars: true,
  oneWay(g, axis, a0, a1, edge, M) { polkaDots(g, axis, a0, a1, edge, M); },
  centreLine(c) { polkaDots(c.g, c.axis, c.a0, c.a1, c.cl, c.M); },
  // (Clipped balls, lime and mint by turns.)
  medianShrub(s, x, z, k, p) { s.ico(x, CURB_H + 0.3, z, 0.3, k % 2 ? WH.mint : WH.lime, 0.9, p); },
  // (Two crooks back to back on one pole: whimsy-street.ts.)
  medianLamp(s, px, pz, axis) { for (const l of whimsyTwinLamp(s, px, pz, axis === 0 ? 0 : 1.6, axis === 0 ? 1.6 : 0, CURB_H)) DC.lampSites.push(l[0], l[1], l[2]); },
  // (No stop lines, only its zebras, white and pink by turns: seen down the street, a row across the
  // lanes reads as a line along the kerb.)
  crossings(c) {
    for (const c0 of [c.a0 + 0.3, c.a1 - 3.3])
      for (let ac = KERB + 0.6, k = 0; ac < STREET - KERB - 0.4; ac += 1.0, k++) c.box(c.g, c0 + 1.4, c.M, ac, 2.8, c.MH, 0.5, k % 2 ? WH.pink : C.white);
  },
  // Bunting across some of its streets, between striped poles at the backs of the sidewalks.
  streetDressing(c, district, busy, rnd) {
    if (!(c.len > 30 && district !== "industrial" && rnd() < (district === "residential" ? 0.25 : 0.6))) return;
    const p = c.a0 + 20.5 + (rnd() - 0.5) * 6, inDrive = (d: [number, number] | null, m: number) => !!d && p > d[0] - m && p < d[1] + m;
    const ok = [c.loD, c.hiD, c.loC, c.hiC].every((d) => !inDrive(d, 1.5)) && [c.loS, c.hiS].every((sg) => sg === null || Math.abs(sg - p) > 2);
    if (!ok) return;
    const [ax, az] = c.axis === 0 ? [p, 0.4] : [0.4, p], [bx, bz] = c.axis === 0 ? [p, STREET - 0.4] : [STREET - 0.4, p];
    place("bunting", { x: cm2(ax), z: cm2(az), bx: cm2(bx), bz: cm2(bz), salt: Math.floor(p * 7) }, c.g, c.s, rnd);
    busy[0].push([p - 0.5, p + 0.5]); busy[1].push([p - 0.5, p + 0.5]);
  },
};
