// The fair town's builders (themebuild.ts ThemeBuild): what it draws in place of the shared
// builders' pieces. Its buildings, lamps, trees and plaza piece are drawn in fair-buildings-town.ts,
// and its signals and pavement furniture in fair-street.ts.
import { FR, frTree } from "../../../src/city-fair/fair-buildings-town.ts";
import { fairParkCar } from "../../../src/city-fair/fair-vehicles.ts";
import { fairAccent } from "../../../src/city-fair/fair-wheel.ts";
import { cm2, doorSpot, tree } from "../../../src/citykit.ts";
import type { District } from "../../../src/cityplan.ts";
import { PK } from "../../../src/cityprobes.ts";
import { BARE } from "../../../src/climate.ts";
import type { Recipe } from "../../../src/contents.ts";
import { DRAW, place } from "../../../src/contents.ts";
import { DC, pavementObstacle } from "../../../src/decor.ts";
import { BAY } from "../../../src/facade.ts";
import { CURB_H } from "../../../src/grid.ts";
import { CONTAINER_COLORS, CS } from "../../../src/palette.ts";
import { pick, range } from "../../../src/rng.ts";
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { frLamp, frLot, frPaint, frPlazaPiece, frTower, frWorks } from "./fair-buildings-town.ts";
import { FAIR_FURNITURE, frSignal } from "./fair-street.ts";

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
    // (In a white tub, as the concept's street trees stand.)
    pavementObstacle(x, z, 0.65, PK.tree);
    s.tubeSeg(x, y + 0.3, z, 0.6, 0.6, FR.white, 10); s.lathe("frTubTop", [[1, 0], [0, 0]], x, y + 0.6, z, 0.6, 1, FR.white, 10);   // (with no underside)
    if (BARE.includes(color)) tree(s, x, y, z, h, r, color);
    else frTree(s, x, y, z, h, r, color);
  },
  plazaPiece(s, cx, y, cz, R) { frPlazaPiece(s, cx, y, cz, R); },
  // (Its own pavement furniture and signals, white fibreglass and chrome: fair-street.ts.)
  furniture: FAIR_FURNITURE,
  signal(c) { frSignal(c); },
  draws: {
    // ---- its own kinds of recipe, which the shared builders place by name ----
    // A fair lot's building (frLot), on `rect` in its face's frame, by its district (a park's pavilion
    // where the district is "park"): fair-buildings-town.ts.
    frLot: (R, _g, s, rnd) => {
      const [x0, z0, x1, z1] = R.rect as number[], d = R.district as District;
      const walls = d === "park" ? CS.walls.commercial : CS.walls[d as "downtown" | "commercial" | "residential" | "industrial"];
      frWheel(R); frLot(s, { x0, z0, x1, z1 }, CURB_H, d, R.hs as number, walls, CS.towerScale, rnd, frDoor(R.side as number));
    },
    // A fair block middle's buildings (buildInfill): a round tower downtown (frTower), a vaulted works
    // elsewhere (frWorks).
    frTower: (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; frWheel(R); frTower(s, { x0, z0, x1, z1 }, CURB_H, R.hs as number, CS.walls.downtown, CS.towerScale, rnd); },
    frWorks: (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; frWheel(R); frWorks(s, { x0, z0, x1, z1 }, CURB_H, R.floorH as number, R.wall as number, rnd); },
    // ---- the shared kinds it draws its own way ----
    // (A yard's shipping containers, each repainted in the fair's colours: its baked colour, one of
    // palette.ts CONTAINER_COLORS, picks the fair colour in the same place in FR_CONTAINERS.)
    containers(R, g, s, rnd) {
      const stacks = (R.stacks as number[][]).map((st) => st.map((c) => FR_CONTAINERS[CONTAINER_COLORS.indexOf(c)] ?? FR.white));
      DRAW.containers({ ...R, stacks }, g, s, rnd);
    },
    // (Its car parks hold its own concept cars, as its traffic does: fair-vehicles.ts.)
    carPark(R, g, s, rnd) { DRAW.carPark({ ...R, park: fairParkCar }, g, s, rnd); },
  },
};
// The fair repaints the containers coral, aqua, gold, white, teal and pink, each colour in the place
// of the palette.ts CONTAINER_COLORS colour it replaces.
const FR_CONTAINERS = [FR.coral, FR.aqua, FR.gold, FR.white, 0x4fb8c0, 0xf2b0bc];
const frWheel = (R: Recipe) => frPaint(fairAccent(R.at?.[0] ?? 0, R.at?.[1] ?? 0));   // (the accents of the place it stands in)
// (A fair lot's front door, from x0 to x1 at depth n in its face's frame, recorded for kerbDoors: in
// its middle bay.)
const frDoor = (side: number) => (dx0: number, dx1: number, n: number) => {
  const bays = Math.max(1, Math.round((dx1 - dx0) / BAY));
  if (side >= 0) doorSpot(side, bays > 1 ? dx0 + (dx1 - dx0) * Math.round(bays / 2) / bays : (dx0 + dx1) / 2, n);
};
