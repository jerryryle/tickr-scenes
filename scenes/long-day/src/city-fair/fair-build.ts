// The fair town's builders (themebuild.ts ThemeBuild): what it draws in place of the shared
// builders' pieces. Its buildings, lamps, trees and plaza piece are drawn in fair-buildings-town.ts,
// and its signals and pavement furniture in fair-street.ts.
import type { ThemeBuild } from "../themebuild.ts";
import type { District } from "../cityplan.ts";
import { cm2, doorSpot, tree } from "../citykit.ts";
import { pick, range } from "../rng.ts";
import { DRAW, place } from "../contents.ts";
import { DC, pavementObstacle } from "../decor.ts";
import { PK } from "../cityprobes.ts";
import { CS } from "../palette.ts";
import { CURB_H } from "../grid.ts";
import { BARE } from "../climate.ts";
import { BAY } from "../facade.ts";
import { FAIR_FURNITURE, frSignal } from "./fair-street.ts";
import { frLamp, frLot, frPlazaPiece, frTower, frTree, frWorks } from "./fair-buildings-town.ts";

// These are the street's colours, laid over palette.ts C while the fair town is built: pale grey
// asphalt, cream paving and kerbs, white poles and warm lamps.
const FR_STREET = { asphalt: 0x66686e, sidewalk: 0xeae6dc, curb: 0xd8d4c8, white: 0xf4f4f0, yellow: 0xe0b450, pole: 0xf8f6f0, lampHead: 0xfff0c0,
  pavers: 0xe4dfd2, plaza: 0xf0ece2, path: 0xe8dcc0, concrete: 0xc8ccd0 };

export const FAIR_BUILD: ThemeBuild = {
  street: FR_STREET,
  lot: { recipe: "frLot", all: true },
  backBuilding(district, _b, rect, hs, g, s, rnd) {
    if (district === "downtown") place("frTower", { rect, hs: cm2(hs) }, g, s, rnd);
    else place("frWorks", { rect, wall: pick(rnd, district === "industrial" ? CS.walls.industrial : CS.walls.commercial), floorH: cm2(range(rnd, 6, 8)) }, g, s, rnd);
    return true;
  },
  // (A boomerang arm and a saucer shade: fair-buildings-town.ts.)
  lamp(s, px, pz, hx, hz) { const l = frLamp(s, px, pz, hx, hz, 0); DC.lampSites.push(l[0], l[1], l[2]); },
  medianLamp(s, px, pz, axis) { const l = frLamp(s, px, pz, axis === 0 ? px : px + 1.2, axis === 0 ? pz + 1.2 : pz, CURB_H); DC.lampSites.push(l[0], l[1], l[2]); },
  plazaLamp(s, x, z, cx, cz, _r, y) { const l = frLamp(s, x, z, x + (cx - x) * 0.15, z + (cz - z) * 0.15, y); DC.lampSites.push(l[0], l[1], l[2]); },
  parapetLamp(s, x, z, hx, hz) { const l = frLamp(s, x, z, hx, hz, CURB_H + 1.07); DC.lampSites.push(l[0], l[1], l[2]); },
  // (Lollipop trees, bare in winter as every town's broadleaves are.)
  tree(s, x, y, z, h, r, _kind, color) {
    pavementObstacle(x, z, 0.45, PK.tree);
    if (BARE.includes(color)) tree(s, x, y, z, h, r, color);
    else frTree(s, x, y, z, h, r, color);
  },
  plazaPiece(s, cx, y, cz, R) { frPlazaPiece(s, cx, y, cz, R); },
  // (Its own pavement furniture and signals, white fibreglass and chrome: fair-street.ts.)
  furniture: FAIR_FURNITURE,
  signal(c) { frSignal(c); },
};

// ---- its recipes (contents.ts DRAW), which the shared builders place by name ----
// A fair lot's building (frLot), on `rect` in its face's frame, by its district (a park's pavilion
// where the district is "park"): fair-buildings-town.ts.
DRAW.frLot = (R, _g, s, rnd) => {
  const [x0, z0, x1, z1] = R.rect as number[], d = R.district as District;
  const walls = d === "park" ? CS.walls.commercial : CS.walls[d as "downtown" | "commercial" | "residential" | "industrial"];
  frLot(s, { x0, z0, x1, z1 }, CURB_H, d, R.hs as number, walls, CS.towerScale, rnd, frDoor(R.side as number));
};
// A fair block middle's buildings (buildInfill): a round tower downtown (frTower), a vaulted works
// elsewhere (frWorks).
DRAW.frTower = (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; frTower(s, { x0, z0, x1, z1 }, CURB_H, R.hs as number, CS.walls.downtown, CS.towerScale, rnd); };
DRAW.frWorks = (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; frWorks(s, { x0, z0, x1, z1 }, CURB_H, R.floorH as number, R.wall as number, rnd); };
// (A fair lot's front door, from x0 to x1 at depth n in its face's frame, recorded for kerbDoors: in
// its middle bay.)
const frDoor = (side: number) => (dx0: number, dx1: number, n: number) => {
  const bays = Math.max(1, Math.round((dx1 - dx0) / BAY));
  if (side >= 0) doorSpot(side, bays > 1 ? dx0 + (dx1 - dx0) * Math.round(bays / 2) / bays : (dx0 + dx1) / 2, n);
};
