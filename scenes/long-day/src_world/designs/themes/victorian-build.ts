// The Victorian city's builders (themebuild.ts ThemeBuild): what it draws in place of the shared
// builders' pieces.
import { VIC_FLAGS, VIC_SETT } from "../../../src/city-victorian/victorian-street.ts";
import { cm2, doorSpot, plantTree } from "../../../src/citykit.ts";
import type { District } from "../../../src/cityplan.ts";
import { PK } from "../../../src/cityprobes.ts";
import { shade } from "../../../src/colour.ts";
import { DRAW, place, seedOf } from "../../../src/contents.ts";
import type { FurniturePiece } from "../../../src/decor.ts";
import { DC, climbProud, pavementObstacle } from "../../../src/decor.ts";
import { BAY } from "../../../src/facade.ts";
import { CURB_H, KERB, STREET } from "../../../src/grid.ts";
import { C, CS } from "../../../src/palette.ts";
import { pick, range } from "../../../src/rng.ts";
import { constableSpot } from "../../../src/signals.ts";
import { AD_VIC_WALL } from "../../../src/signs.ts";
import type { ThemeBuild } from "../../../src/themebuild.ts";
import { VIC_STREET, vicBackYard, vicCorner, vicGate, vicKeep, vicLot, vicMonument, vicPark, vicPlanter, vicShed, vicSquare, vicTower, vicWorks, vicYard } from "./victorian-buildings-town.ts";
import { vicBench, vicCabShelter, vicConstable, vicDustBin, vicHitchPost, vicLamp, vicNewsStand, vicPillarBox, vicPump, vicSignal, vicTrough } from "./victorian-street.ts";

// Its street furniture, a piece in each modern one's place (victorian-street.ts).
const VIC_FURNITURE: Record<number, FurniturePiece> = {
  [PK.hydrant]: vicPump, [PK.trash]: vicDustBin, [PK.bench]: vicBench, [PK.mailbox]: vicPillarBox,
  [PK.news]: vicNewsStand, [PK.meter]: vicHitchPost, [PK.shelter]: vicCabShelter, [PK.rack]: vicTrough,
};
export const VICTORIAN_BUILD: ThemeBuild = {
  street: VIC_STREET,
  groundPaving: "setts",
  // (Freshly painted signs high on blank walls.)
  wallAds: AD_VIC_WALL,
  furniture: VIC_FURNITURE,
  // (A toll gate on every road out of town.)
  gate: { all: true, draw(solid, _plan, x, z, fx, fz, half) { vicGate(solid, x, z, fx, fz, half, 0); } },
  lotsEverywhere: true,
  noCloses: true,
  // (Laid out, railed and walked: victorian-buildings-town.ts.)
  park: "vicPark",
  cornerLots: "vicCorner",
  lot: { recipe: "vicLot", all: true },
  yard: "vicYard",
  // (A gas flame lights less of the street than an electric lamp.)
  lampPool: 0.45,
  narrowboats: true,
  // (A garden square where others park, trees of its own over the lawns.)
  carPark(w, d, g, s, rnd) {
    const big = w >= 20 && d >= 16;
    place("vicSquare", { w, d, ...(big ? { big: true } : {}) }, g, s, rnd);
    for (let k = 0; k < Math.floor(w * d / 70); k++) {
      const tx = range(rnd, -w / 2 + 3, w / 2 - 3), tz = range(rnd, -d / 2 + 3, d / 2 - 3);
      if (big && Math.hypot(tx, tz) < Math.min(w, d) / 2 - 1) continue;
      plantTree(s, tx, CURB_H + 0.04, tz, range(rnd, 7, 11), range(rnd, 2, 3), pick(rnd, CS.trees.greens), rnd);
    }
  },
  backBuilding(district, _b, rect, hs, g, s, rnd) {
    if (district === "downtown") place("vicTower", { rect, hs: cm2(hs) }, g, s, rnd);
    else place("vicWorks", { rect, wall: pick(rnd, district === "industrial" ? CS.walls.industrial : CS.walls.commercial), floorH: cm2(range(rnd, 6, 9)) }, g, s, rnd);
    return true;
  },
  draws: {
    // ---- its own kinds of recipe, which the shared builders place by name ----
    // A Victorian lot's building (vicLot), on `rect` in its face's frame, by its district (a park's
    // pavilion where the district is "park"): victorian-buildings-town.ts.
    vicLot: (R, _g, s, rnd) => {
      const [x0, z0, x1, z1] = R.rect as number[], d = R.district as District;
      const walls = d === "park" ? CS.walls.commercial : CS.walls[d as "downtown" | "commercial" | "residential" | "industrial"];
      vicLot(s, { x0, z0, x1, z1 }, CURB_H, d, R.hs as number, walls, rnd, vicDoor(R.side as number), R.at ? seedOf({ k: "row", at: R.at }) : undefined);   // (a row's lots share their frame, their side of the block)
    },
    // A Victorian corner lot's building (vicCorner), its outline `pts` in its face's frame. (It shares
    // its frame, and so its row's design, with the lots along its face.)
    vicCorner: (R, _g, s, rnd) => {
      const d = R.district as "downtown" | "commercial" | "residential";
      vicCorner(s, R.pts as [number, number][], CURB_H, d, R.hs as number, CS.walls[d], rnd, vicDoor(R.side as number), R.at ? seedOf({ k: "row", at: R.at }) : undefined);
    },
    // A Victorian block middle's buildings and yards (tools/ruleblocks.ts buildInfill): a grand building downtown
    // (vicTower), a warehouse or mill elsewhere (vicWorks), an industrial yard's stacks (vicYard) and
    // a garden square in place of a car park (vicSquare).
    vicTower: (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; vicTower(s, { x0, z0, x1, z1 }, CURB_H, R.hs as number, CS.walls.downtown, rnd); },
    vicWorks: (R, _g, s, rnd) => { const [x0, z0, x1, z1] = R.rect as number[]; vicWorks(s, { x0, z0, x1, z1 }, CURB_H, R.floorH as number, R.wall as number, rnd); },
    vicYard: (R, _g, s, rnd) => { vicYard(s, R.w as number, R.d as number, CURB_H, rnd); },
    vicSquare: (R, g, s, rnd) => { vicSquare(s, g, R.w as number, R.d as number, CURB_H, !!R.big, CS.grass, rnd); },
    // A Victorian park's railings, walks and flower bed round its outline (tile-local): vicPark.
    vicPark: (R, g, s, rnd) => { vicPark(s, g, R.pts as [number, number][], CURB_H, rnd); },
    // A hill town's castle on its rock (vicKeep), at its point on the level pad that holds it.
    vicKeep: (R, _g, s) => { vicKeep(s, R.x as number, CURB_H, R.z as number, R.r as number, R.gate as number); },
    // ---- the shared kinds it draws its own way ----
    // (A back yard walled in brick, and a back garden's shed: victorian-buildings-town.ts.)
    garden(R, g, s, rnd) { const [A0, n0, A1, n1] = R.rect as number[]; vicBackYard(s, g, A0, n0, A1, n1, CURB_H, CS.grass, rnd); },
    shed(R, g, s, rnd) { if (R.x === undefined) vicShed(s, CURB_H, R.wall as number, rnd); else DRAW.shed(R, g, s, rnd); },
    planter(_R, _g, s) { vicPlanter(s, CURB_H); },
  },
  // (Its all-way stops are unmarked junctions, where traffic gives way in turn.)
  stopSign() {},
  // (A Westminster signal of 1868: victorian-street.ts.)
  signal(c) { vicSignal(c.solid, c.lamps, c.px, c.pz, c.fx, c.fz, c.ax, c.az, c.tag); },
  // (A constable on point duty, with a pose for each phase facing out along the arm not in it nearest
  // his corner. He stands in his gas light, and the walkers keep round him.)
  constable(lamps, G, n, ox, oz, poseTag) {
    const spot = constableSpot(G, n), bearing = Math.atan2(-(spot.z - n.z), spot.x - n.x), poses = [];
    const off = (h: number) => Math.abs(Math.atan2(Math.sin(h - bearing), Math.cos(h - bearing)));
    for (let p = 0; p < Math.max(2, n.phases); p++) {
      const held = n.arms.filter((_, j) => n.phaseOf[j] !== p).sort((a, b) => off(a.h) - off(b.h))[0];
      if (held) poses.push({ yaw: held.h, tag: (glow = false) => poseTag(p, glow) });
    }
    vicConstable(lamps, spot.x - ox, spot.z - oz, spot.y, poses);
    DC.lampSites.push(spot.x - ox, CURB_H + 4.4, spot.z - oz);
    pavementObstacle(spot.x - ox, spot.z - oz, 0.4);
  },
  paving: { road: VIC_SETT, walk: VIC_FLAGS, own: true },
  // (A gas lamp: victorian-street.ts.)
  lamp(s, px, pz, hx, hz) { const l = vicLamp(s, px, pz, hx, hz, 0); DC.lampSites.push(l[0], l[1], l[2]); },

  // (A statue or a drinking fountain in iron railings.)
  plazaPiece(s, cx, y, cz, R, rnd) { vicMonument(s, cx, y, cz, R, rnd); },
  plazaLamp(s, x, z, cx, cz, _r, y) { const l = vicLamp(s, x, z, cx, cz, y); DC.lampSites.push(l[0], l[1], l[2]); },

  // (Its vehicles are horse-drawn: victorian-vehicles.ts.)
  noParkedCars: true,
  // The road is granite setts (C.asphalt their middle tone), laid in courses across it (the stones
  // drawn by the ground's shader: victorian-street.ts applySetts), with a channel of flat granite
  // along each kerb; the pavement's York stone flags are drawn the same way, and the granite kerb's
  // face is under its edge strip.
  streetKerbs(c) { for (const v of [KERB, STREET - KERB - 0.4]) c.flat(c.a0, c.a1, v, v + 0.4, 0.004, shade(C.curb, 0.82)); },
  kerbFace(c, p0, p1, lo) { c.box(c.g, (p0 + p1) / 2, CURB_H / 2, lo ? KERB + 0.003 : STREET - KERB - 0.003, p1 - p0, CURB_H, 0.006, C.curb); },
  // (The setts carry no painted lines.)
  centreLine() {},
  medianLamp(s, px, pz, axis) { const l = vicLamp(s, px, pz, axis === 0 ? px : px + 1, axis === 0 ? pz + 1 : pz, CURB_H); DC.lampSites.push(l[0], l[1], l[2]); },
  // Its crossings are strips of flat stone laid across the setts, two flags wide, and it has no stop lines.
  crossings(c) {
    for (const c0 of [c.a0 + 0.8, c.a1 - 2.8]) for (const [u0, u1] of [[c0, c0 + 0.99], [c0 + 1.01, c0 + 2]]) c.flat(u0, u1, KERB + 0.4, STREET - KERB - 0.4, 0.006 + climbProud(), shade(C.sidewalk, 0.9));
  },
  // (A gas lamp standing on the parapet; a bench of cast iron, its seat a little nearer the water.)
  parapetLamp(s, x, z, hx, hz) { const l = vicLamp(s, x, z, hx, hz, CURB_H + 1.07); DC.lampSites.push(l[0], l[1], l[2]); },
  quayBench(s, axis, p, ac, out) { if (axis === 0) vicBench(s, p, ac + out * 0.82, 0, -out, CURB_H); else vicBench(s, ac + out * 0.82, p, -out, 0, CURB_H); },
};
// (A Victorian lot's front door, from x0 to x1 at depth n in its face's frame, recorded for kerbDoors.)
const vicDoor = (side: number) => (dx0: number, dx1: number, n: number, painted = false) => {
  const bays = Math.max(1, Math.round((dx1 - dx0) / BAY));
  doorSpot(side, painted ? dx1 - (dx1 - dx0) * (Math.floor(bays / 2) + 0.5) / bays : bays > 1 ? dx0 + (dx1 - dx0) * Math.round(bays / 2) / bays : (dx0 + dx1) / 2, n);
};
