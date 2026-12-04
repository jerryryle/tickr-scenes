// The districts' blocks: downtown towers, shops, houses and row houses, industry and parks, the
// parks' stands and the warehouses (city.ts lays out the lots and calls these).
import { irange, pick, range } from "./rng.ts";
import { Batch } from "./geom.ts";
import { PLACED, toTile } from "./placed.ts";
import { DRAW, place } from "./contents.ts";
import type { Recipe } from "./contents.ts";
import { BAY, facadeBox } from "./facade.ts";
import { FACADE, PAINTED_DOORS } from "./facadetiles.ts";
import { FACADE_TILE } from "./facadeart.ts";
import type { FacadeBand } from "./facade.ts";
import { carKindAt, carPaintAt, parkedCar } from "./cars.ts";
import { boatAt, boatExtent } from "./boats.ts";
import { chessStatues, DC, fireEscape, ghostSign, marqueeCanopy, pavementObstacle, portCrane, railSpur, shopNeon } from "./decor.ts";
import { DOCK_PLATFORM, facilityName, siteLayout, wideDoor } from "./facilities.ts";
import type { DockLayout, StandLayout } from "./facilities.ts";
import { CURB_H, LOT_TOP } from "./grid.ts";
import { C, CS } from "./palette.ts";
import type { Rand } from "./rng.ts";
import { FRONT_NODE, FWD, RIGHT, frontPt, inset, streetSide } from "./shapes.ts";
import { shade } from "./colour.ts";
import type { Rect } from "./shapes.ts";
import type { District } from "./cityplan.ts";
import { DOOR_H, DOOR_HALF, FACE_OF, WIDE_DOOR_H, WIDE_DOOR_HALF, awning, cityTree, cm2, conifer, doorSpot, flatRoof, frontRect, fspan, plantTree, sbPave, standBox } from "./citykit.ts";

// ---- districts ------------------------------------------------------------------------------
export function buildDowntown(g: Batch, s: Batch, B: Rect, hs: number, rnd: Rand) {
  place("paving", { rect: rectOf(B), c: "pavers" }, g, s, rnd);
  const lots = splitLots(B, rnd() < 0.35 ? 1 : rnd() < 0.6 ? 2 : 4, rnd);
  let marqueeDone = false, plazaDone = false;
  const towers: Recipe[] = [];
  for (const lot of lots) {
    // A plaza takes one corner lot at most: a whole block side without a building has no front
    // door for a delivery (kerbDoors).
    if (lots.length > 1 && rnd() < 0.12 && lots.length === 4 && !plazaDone) { place("cornerPlaza", { rect: rectOf(lot) }, g, s, rnd); plazaDone = true; continue; }
    const r = inset(lot, 0.4);
    const wall = pick(rnd, CS.walls.downtown);
    const pod = irange(rnd, 2, 4);
    const ground = rnd() < 0.5 ? FACADE.LOBBY : FACADE.STOREFRONT, podTile = pick(rnd, [FACADE.PUNCHED, FACADE.BRICK, FACADE.DECO]);
    const front = streetSide(r, B, 3);
    let sign: string | undefined;
    if (front >= 0 && !marqueeDone && wantsMarquee()) { sign = "marquee"; marqueeDone = true; }
    else if (front >= 0 && rnd() < CS.neon * 0.5) sign = "neon";
    const twIn = range(rnd, 2.2, 4.5), tw = inset(r, twIn);
    const floors = Math.round((5 + hs * range(rnd, 5, 14)) * CS.towerScale);
    const fields: Record<string, unknown> = { rect: rectOf(r), wall, pod, ground, podTile, front, ...(sign ? { sign } : {}) };
    if (!(tw.x1 - tw.x0 < 6 || tw.z1 - tw.z0 < 6 || floors < 6)) {
      const towerWall = rnd() < 0.5 ? wall : pick(rnd, CS.walls.downtown), tile = pick(rnd, CS.towerTiles);
      Object.assign(fields, { inset: cm2(twIn), floors, towerWall, tile });
      if (rnd() < 0.35 && tw.x1 - tw.x0 > 12) fields.crown = irange(rnd, 2, 4);   // a setback crown
    }
    towers.push(place("podiumTower", fields, g, s, rnd));
  }
  // An antenna with a red tip on the block's tallest tower, over 45 m (its recipe's `antenna`).
  let tallest = 45, top: Recipe | null = null;
  for (const t of towers) { const h = podiumTop(t); if (h > tallest) { tallest = h; top = t; } }
  if (top) place("antenna", { x: cm2(podiumRoof(top)[0]), z: cm2(podiumRoof(top)[1]), y: cm2(tallest) }, g, s, rnd);
}
// A podium tower's top, from its recipe: its podium's floors, its tower's and its crown's.
export function podiumTop(R: Recipe) {
  const pod = CURB_H + 5 + ((R.pod as number) - 1) * 3.6;
  return R.floors === undefined ? pod : pod + (R.floors as number) * 3.6 + ((R.crown as number | undefined) ?? 0) * 3.6;
}
// The middle of its roof.
export function podiumRoof(R: Recipe): [number, number] { const [x0, z0, x1, z1] = R.rect as number[]; return [(x0 + x1) / 2, (z0 + z1) / 2]; }
export const rectOf = (r: Rect) => [cm2(r.x0), cm2(r.z0), cm2(r.x1), cm2(r.z1)];
export const rectFrom = (a: unknown): Rect => { const [x0, z0, x1, z1] = a as number[]; return { x0, z0, x1, z1 }; };
// A downtown block's tower on its podium (buildDowntown), `rect` the podium's footprint: its wall,
// the podium's floors (`pod`, the first its `ground` tile, the rest `podTile`), a marquee or
// neon (`sign`) on its street side (`front`); the tower set in by `inset`, its floors, wall and
// tile, perhaps a setback `crown` of more floors; or no tower (no `floors`).
DRAW.podiumTower = (R, _g, s, rnd) => {
  const r = rectFrom(R.rect), wall = R.wall as number, front = R.front as number;
  const podTop = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H,
    [{ tile: R.ground as number, floors: 1, floorH: 5 }, { tile: R.podTile as number, floors: (R.pod as number) - 1, floorH: 3.6 }], wall);
  if (R.sign === "marquee") marqueeCanopy(s, r, front);
  else if (R.sign === "neon") shopNeon(s, r, front, rnd);
  if (R.floors === undefined) { flatRoof(s, r, podTop, wall, rnd, 3); return; }
  const tw = inset(r, R.inset as number), towerWall = R.towerWall as number, tile = R.tile as number;
  { const ci = inset(r, 0.04); s.span(ci.x0, podTop - 0.05, ci.z0, ci.x1, podTop + 0.05, ci.z1, C.roofLight); }   // inside the walls (see flatRoof)
  let top = facadeBox(s, tw.x0, tw.z0, tw.x1, tw.z1, podTop, [{ tile, floors: R.floors as number, floorH: 3.6 }], towerWall);
  let roofRect = tw;
  if (R.crown !== undefined) {
    const cr = inset(tw, 2.5);
    { const ci = inset(tw, 0.04); s.span(ci.x0, top - 0.05, ci.z0, ci.x1, top + 0.05, ci.z1, C.roofLight); }
    top = facadeBox(s, cr.x0, cr.z0, cr.x1, cr.z1, top, [{ tile, floors: R.crown as number, floorH: 3.6 }], towerWall);
    roofRect = cr;
  }
  flatRoof(s, roofRect, top, towerWall, rnd, 2);
};
// An antenna with a red tip, standing at (x, z) on a roof `y` up.
DRAW.antenna = (R, _g, s) => {
  const x = R.x as number, z = R.z as number, y = R.y as number;
  s.cyl(x, y + 4, z, 0.12, 8, C.metal, 5);
  s.box(x, y + 8.1, z, 0.35, 0.35, 0.35, 0xff2a1a);
};
// A block's paving over `rect`: paving, or grass (as the season colours it).
DRAW.paving = (R, g) => { const r = rectFrom(R.rect); g.span(r.x0, 0, r.z0, r.x1, LOT_TOP, r.z1, R.c === "grass" ? CS.grass : CS.pavers); };
// A downtown corner lot's plaza (plaza).
DRAW.cornerPlaza = (R, g, s, rnd) => plaza(g, s, rectFrom(R.rect), rnd);

// Theatres, the concert hall and Baton Tower get a scrolling marquee.
export function wantsMarquee() {
  const f = DC.fac;
  return f === "theater" || f === "concertHall" || (f === "officeTower" && facilityName(DC.plan, f, DC.cx, DC.cz) === "Baton Tower");
}

export function plaza(g: Batch, s: Batch, r: Rect, rnd: Rand) {
  sbPave(g);
  g.span(r.x0 + 0.5, CURB_H, r.z0 + 0.5, r.x1 - 0.5, CURB_H + 0.02, r.z1 - 0.5, C.plaza);
  g.aux.set(0, 0, -1);
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  if (rnd() < 0.5) chessStatues(s, cx, cz, rnd() * Math.PI * 2);   // the giant red panda and capybara, mid-game
  else {
    s.cyl(cx, CURB_H + 0.3, cz, 2.6, 0.6, 0xc8c2b4, 12);
    g.box(cx, CURB_H + 0.62, cz, 3.6, 0.02, 3.6, C.water);
    s.cyl(cx, CURB_H + 1.2, cz, 0.3, 1.4, 0xc8c2b4, 8);
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    cityTree(s, cx + dx * (r.x1 - r.x0) * 0.32, CURB_H, cz + dz * (r.z1 - r.z0) * 0.32, range(rnd, 6, 8), range(rnd, 1.6, 2.2), pick(rnd, CS.trees.greens), rnd);
}

// Split a block into 1, 2 or 4 lots.
export function splitLots(B: Rect, n: number, rnd: Rand): Rect[] {
  if (n === 1) return [B];
  const fx = range(rnd, 0.4, 0.6), fz = range(rnd, 0.4, 0.6);
  const mx = B.x0 + (B.x1 - B.x0) * fx, mz = B.z0 + (B.z1 - B.z0) * fz;
  if (n === 2) return rnd() < 0.5
    ? [{ ...B, x1: mx }, { ...B, x0: mx }]
    : [{ ...B, z1: mz }, { ...B, z0: mz }];
  return [{ x0: B.x0, z0: B.z0, x1: mx, z1: mz }, { x0: mx, z0: B.z0, x1: B.x1, z1: mz },
          { x0: B.x0, z0: mz, x1: mx, z1: B.z1 }, { x0: mx, z0: mz, x1: B.x1, z1: B.z1 }];
}

// Grid lots along the block's edges; the interior cells (not touching a street) come back flagged.
export function gridLots(B: Rect, nx: number, nz: number): { r: Rect; edge: boolean }[] {
  const out: { r: Rect; edge: boolean }[] = [];
  const w = (B.x1 - B.x0) / nx, d = (B.z1 - B.z0) / nz;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      out.push({ r: { x0: B.x0 + i * w, z0: B.z0 + j * d, x1: B.x0 + (i + 1) * w, z1: B.z0 + (j + 1) * d },
                 edge: i === 0 || j === 0 || i === nx - 1 || j === nz - 1 });
  for (const { r } of out) for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.lots.push(...toTile(x, z));   // (for the city maps)
  return out;
}

export function buildCommercial(g: Batch, s: Batch, B: Rect, rnd: Rand) {
  place("paving", { rect: rectOf(B), c: "pavers" }, g, s, rnd);
  const nx = irange(rnd, 2, 3), nz = irange(rnd, 2, 3);
  for (const { r, edge } of gridLots(B, nx, nz)) {
    if (!edge) {
      // (A few parked cars, nose in or backed in: each its side of the aisle and its look, one draw.)
      const cars: (number[] | 0)[] = [];
      for (let i = 0; i < 4; i++) if (rnd() < 0.6) { const side = rnd() < 0.5 ? -2 : 2; cars.push([side, Math.round(rnd() * 1e6) / 1e6]); } else cars.push(0);
      place("parkingLot", { rect: rectOf(r), cars }, g, s, rnd);
      continue;
    }
    const floors = Math.min(CS.maxShopFloors, Math.max(CS.id === "mainstreet" ? 2 : 1, 1 + Math.floor(rnd() * rnd() * 5)));
    const wall = pick(rnd, CS.walls.commercial), b = inset(r, 0.15);
    const tile = floors > 1 ? pick(rnd, CS.upperTiles) : undefined;
    // Awning over the storefront on the street side; neon; a fire escape up a tall one.
    const side = streetSide(b, B, 1), awn = side >= 0 && rnd() < 0.7 ? pick(rnd, CS.awnings) : undefined;
    const neon = side >= 0 && rnd() < CS.neon, esc = side >= 0 && CS.fireEscapes && floors >= 3 && rnd() < 0.5;
    place("shop", { rect: rectOf(b), floors, wall, side, ...(tile !== undefined ? { tile } : {}), ...(awn !== undefined ? { awning: awn } : {}), ...(neon ? { neon: true } : {}), ...(esc ? { fireEscape: true } : {}) }, g, s, rnd);
  }
}
// A grid block's shop (buildCommercial) on `rect`: its floors (above its storefront, the upper
// floors' `tile`), its wall, its street side (`side`, -1 none) and there an awning's colour,
// neon and a fire escape.
DRAW.shop = (R, _g, s, rnd) => {
  const b = rectFrom(R.rect), floors = R.floors as number, wall = R.wall as number, side = R.side as number;
  const bands: FacadeBand[] = [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }];
  if (floors > 1) bands.push({ tile: R.tile as number, floors: floors - 1, floorH: 3.4 });
  const top = facadeBox(s, b.x0, b.z0, b.x1, b.z1, CURB_H, bands, wall);
  flatRoof(s, b, top, wall, rnd, floors > 2 ? 2 : 1);
  if (R.awning !== undefined) awning(s, b, side, R.awning as number);
  if (R.neon) shopNeon(s, b, side, rnd);
  if (R.fireEscape) fireEscape(s, b, side, floors, 4.2, 3.4, rnd);
};
// A car park in a grid block's middle: its bays, and in the first four a car each (its side of
// the aisle and its look) or none.
DRAW.parkingLot = (R, g, s) => {
  const r = rectFrom(R.rect), cars = R.cars as (number[] | 0)[];
  g.span(r.x0, CURB_H, r.z0, r.x1, CURB_H + 0.01, r.z1, C.asphalt);
  for (let x = r.x0 + 1; x < r.x1 - 1; x += 2.6) g.box(x, CURB_H + 0.02, (r.z0 + r.z1) / 2, 0.1, 0.01, (r.z1 - r.z0) * 0.7, C.white);
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (!c) continue;
    const x = r.x0 + 2.3 + i * 2.6 * 1.5, z = (r.z0 + r.z1) / 2 + c[0], h = c[1];
    if (x > r.x1 - 1.5) break;
    parkedCar(s, carKindAt(h * 7 % 1, false), x, CURB_H + 0.01, z, (h * 13 % 1 < 0.5 ? 1 : -1) * Math.PI / 2, carPaintAt(h));
  }
};

export function buildResidential(g: Batch, s: Batch, B: Rect, rnd: Rand) {
  place("paving", { rect: rectOf(B), c: "grass" }, g, s, rnd);
  if (rnd() < 0.25) { // apartment courts
    for (const { r } of gridLots(B, 2, 2)) {
      const b = inset(r, 2.2);
      const wall = pick(rnd, CS.walls.residential.concat(CS.walls.commercial.slice(0, 3)));
      const floors = irange(rnd, 3, 5), side = streetSide(b, B, 4);
      place("court", { rect: rectOf(b), wall, floors, side, tile: pick(rnd, [FACADE.APARTMENT, FACADE.BRICK, FACADE.RESIDENTIAL]) }, g, s, rnd);
      plantTree(s, (r.x0 + r.x1) / 2 + range(rnd, -6, 6), CURB_H, side % 2 ? (r.z0 + r.z1) / 2 : (side === 0 ? r.z1 - 1.2 : r.z0 + 1.2), range(rnd, 5, 7), 1.6, pick(rnd, CS.trees.greens), rnd);
    }
    return;
  }
  if (CS.houses === "row") { buildRowHouses(g, s, rnd); return; }
  // Houses on a 4x4 lot grid; the middle four cells are back gardens.
  const lots = gridLots(B, 4, 4);
  for (const { r, edge } of lots) {
    if (!edge) {
      if (rnd() < 0.6) plantTree(s, range(rnd, r.x0 + 2, r.x1 - 2), CURB_H, range(rnd, r.z0 + 2, r.z1 - 2), range(rnd, 5, 8), range(rnd, 1.5, 2.3), pick(rnd, CS.trees.greens), rnd);
      else if (rnd() < 0.3) place("pool", { rect: rectOf({ x0: r.x0 + 3, z0: r.z0 + 3, x1: r.x1 - 3, z1: r.z1 - 4 }) }, g, s, rnd);
      else place("shed", { x: cm2((r.x0 + r.x1) / 2), z: cm2((r.z0 + r.z1) / 2), wall: pick(rnd, CS.walls.residential) }, g, s, rnd);
      continue;
    }
    const front = streetSide(r, B, 1);
    const lw = r.x1 - r.x0, ld = r.z1 - r.z0;
    // House footprint: wide along the frontage, set back from it.
    const along = Math.min(range(rnd, 6.5, 8.5), (front % 2 ? ld : lw) - 1.6);
    const deep = range(rnd, 6.5, 8);
    const setback = range(rnd, 2.2, 3.2);
    const ca = front % 2 ? (r.z0 + r.z1) / 2 + range(rnd, -0.6, 0.6) : (r.x0 + r.x1) / 2 + range(rnd, -0.6, 0.6);
    let h: Rect;
    if (front === 0) h = { x0: ca - along / 2, x1: ca + along / 2, z1: r.z1 - setback, z0: r.z1 - setback - deep };
    else if (front === 2) h = { x0: ca - along / 2, x1: ca + along / 2, z0: r.z0 + setback, z1: r.z0 + setback + deep };
    else if (front === 1) h = { z0: ca - along / 2, z1: ca + along / 2, x1: r.x1 - setback, x0: r.x1 - setback - deep };
    else h = { z0: ca - along / 2, z1: ca + along / 2, x0: r.x0 + setback, x1: r.x0 + setback + deep };
    const wall = pick(rnd, CS.walls.residential);
    const bungalow = CS.houses === "bungalow";
    const floors = bungalow ? 1 : rnd() < 0.55 ? 2 : 1;
    const fields: Record<string, unknown> = { rect: rectOf(h), lot: rectOf(r), front, wall, floors };
    if (bungalow) { fields.bungalow = true; if (rnd() < 0.6) fields.gravel = true; }
    else { fields.gable = pick(rnd, CS.gables); if (rnd() < 0.5) fields.chimney = true; }
    place("house", fields, g, s, rnd);
    // A yard tree.
    if (rnd() < 0.45) {
      const fx = (h.x0 + h.x1) / 2, fz = (h.z0 + h.z1) / 2;
      const tz = front % 2 ? (rnd() < 0.5 ? r.z0 + 1.3 : r.z1 - 1.3) : fz, tx = front % 2 ? fx : (rnd() < 0.5 ? r.x0 + 1.3 : r.x1 - 1.3);
      if (rnd() < 0.3) place("conifer", { x: cm2(tx), z: cm2(tz), h: cm2(range(rnd, 5, 7)) }, g, s, rnd);
      else plantTree(s, tx, CURB_H, tz, range(rnd, 4.5, 6), range(rnd, 1.2, 1.7), pick(rnd, CS.trees.greens), rnd);
    }
  }
}
// An apartment court (buildResidential) on `rect`: its wall, floors (the first PUNCHED, the rest
// `tile`), its door on its street side (`side`).
DRAW.court = (R, _g, s, rnd) => {
  const b = rectFrom(R.rect), wall = R.wall as number;
  const top = facadeBox(s, b.x0, b.z0, b.x1, b.z1, CURB_H,
    [{ tile: FACADE.PUNCHED, floors: 1, floorH: 3.4 }, { tile: R.tile as number, floors: (R.floors as number) - 1, floorH: 3.2 }], wall, R.side as number, FACADE.DOOR);
  flatRoof(s, b, top, wall, rnd, 2);
};
// A detached house (buildResidential) on `rect` in its `lot`, facing `front`: its wall and floors;
// a flat-roofed bungalow (perhaps a gravel yard) or a gable roof (its colour, perhaps a chimney)
// with its ridge along the street; a path from its door to the street.
DRAW.house = (R, g, s, rnd) => {
  const h = rectFrom(R.rect), r = rectFrom(R.lot), front = R.front as number, wall = R.wall as number, floors = R.floors as number;
  const top = facadeBox(s, h.x0, h.z0, h.x1, h.z1, CURB_H, [{ tile: R.bungalow ? FACADE.PUNCHED : FACADE.SIDING, floors, floorH: 3.0 }], wall, front, FACADE.DOOR);
  if (R.bungalow) {
    flatRoof(s, h, top, wall, rnd, 1);
    if (R.gravel) g.span(h.x0 - 1, CURB_H, h.z0 - 1, h.x1 + 1, CURB_H + 0.015, h.z1 + 1, 0xc8b08a);
  } else {
    const ridgeX = front % 2 === 0;
    const rw = (ridgeX ? h.x1 - h.x0 : h.z1 - h.z0) + 0.5, rd = (ridgeX ? h.z1 - h.z0 : h.x1 - h.x0) + 0.8, rh = rd * 0.36;
    s.prism((h.x0 + h.x1) / 2, top + rh / 2, (h.z0 + h.z1) / 2, rw, rh, rd, R.gable as number, ridgeX ? 0 : Math.PI / 2);
    if (R.chimney) {
      const chx = ridgeX ? h.x0 + 1.2 : (h.x0 + h.x1) / 2, chz = ridgeX ? (h.z0 + h.z1) / 2 : h.z0 + 1.2;
      s.box(chx, top + rh * 0.9, chz, 0.7, rh * 1.2, 0.7, 0x8a4a3a);
    }
  }
  const fx = (h.x0 + h.x1) / 2, fz = (h.z0 + h.z1) / 2;
  sbPave(g);
  if (front === 0) g.span(fx - 0.6, CURB_H, h.z1, fx + 0.6, CURB_H + 0.02, r.z1, C.path);
  else if (front === 2) g.span(fx - 0.6, CURB_H, r.z0, fx + 0.6, CURB_H + 0.02, h.z0, C.path);
  else if (front === 1) g.span(h.x1, CURB_H, fz - 0.6, r.x1, CURB_H + 0.02, fz + 0.6, C.path);
  else g.span(r.x0, CURB_H, fz - 0.6, h.x0, CURB_H + 0.02, fz + 0.6, C.path);
  g.aux.set(0, 0, -1);
};
// A back garden's pool on `rect`.
DRAW.pool = (R, g) => { const r = rectFrom(R.rect); g.span(r.x0, CURB_H, r.z0, r.x1, CURB_H + 0.03, r.z1, 0x3aa0d0); };
// A dark conifer (a yard's), `h` tall.
DRAW.conifer = (R, _g, s) => { conifer(s, R.x as number, CURB_H, R.z as number, R.h as number, (R.c as number | undefined) ?? 0x1f5a34); };

// Row houses along every street side, touching, with gardens behind: painted Victorians with
// bay windows and street-facing gables in a coastal city, brick and brownstone with flat roofs
// and cornices elsewhere.
export function buildRowHouses(g: Batch, s: Batch, rnd: Rand) {
  const victorian = CS.id === "coastal";
  const depth = 10, setback = victorian ? 1.2 : 0.6;
  for (let side = 0; side < 4; side++) {
    // The north and south rows run the full block; east and west rows fill between them.
    const [lo, hi] = side < 2 ? [9.4, 50.6] : [9 + setback + depth + 0.6, 51 - setback - depth - 0.6];
    const n0 = setback, n1 = setback + depth;
    let a = lo, alt = 0;
    const stoops: number[] = [];   // (door a, bay width) of each
    let doorAt = -1, doorD = Infinity;
    while (hi - a > 4.2) {
      const w = Math.min(hi - a, hi - a < 9 ? hi - a : range(rnd, 4.8, 6.4));
      const wall = pick(rnd, CS.walls.residential);
      const floors = victorian ? irange(rnd, 2, 3) : irange(rnd, 3, 4);
      const tile = victorian ? FACADE.SIDING : pick(rnd, [FACADE.BRICK, FACADE.RESIDENTIAL, FACADE.APARTMENT]);
      // The painted door's bay (facadeBox: the middle bay of the street wall, in its corner order).
      { const da = doorBayA(side, a, w); if (Math.abs(da - 25) < doorD) { doorD = Math.abs(da - 25); doorAt = da; } }
      // (Its two ends, each to the centimetre, so its wall and its neighbour's meet exactly.)
      const e0 = cm2(a), e1 = cm2(a + w);
      place("rowHouse", { side, a0: e0, a1: e1, n0: cm2(n0), wall, floors, tile, ...(victorian ? { gable: pick(rnd, CS.gables), alt: alt++ & 1 } : {}) }, g, s, rnd);
      if (!victorian) stoops.push(doorBayA(side, e0, e1 - e0), (e1 - e0) / Math.max(1, Math.round((e1 - e0) / BAY)));
      a += w;
    }
    // A step at each painted door, as entranceDoor gives the real one (its half width from the
    // painted frame's: PAINTED_DOORS), but not at the house whose door the driver uses, on a block
    // that has one (kerbDoors: a facility's, at a kerb or a stand), which has its own step.
    const pd = PAINTED_DOORS[FACADE.DOOR]!, kind = siteLayout(DC.plan, DC.cx, DC.cz).kind;
    const real = doorAt >= 0 && !!DC.fac && (kind === "kerb" || kind === "stand"), steps: number[] = [];
    for (let i = 0; i < stoops.length; i += 2) {
      const sa = stoops[i], hw = stoops[i + 1] * (pd[1] - pd[0]) / 2 / FACADE_TILE + 0.15;
      if (!real || Math.abs(sa - doorAt) > 0.5) steps.push(cm2(sa - hw), cm2(sa + hw));
    }
    if (steps.length) place("stoops", { side, n0: cm2(n0), steps }, g, s, rnd);
    if (doorAt >= 0) place("doorSpot", { side, a: cm2(doorAt), n: cm2(n0) }, g, s, rnd);
  }
  // Back gardens.
  for (let i = 0; i < 4; i++) {
    const [x, z] = frontPt(0, range(rnd, 22, 38), range(rnd, 13, 29));
    if (rnd() < 0.7) plantTree(s, x, CURB_H, z, range(rnd, 5, 7), range(rnd, 1.4, 2), pick(rnd, CS.trees.greens), rnd);
  }
}

// A row house (buildRowHouses) on block side `side`, from `a0` to `a1` along it, its front `n0` in:
// its wall, floors and tile; a Victorian's gable (its colour; `alt` keeps neighbours' end faces
// apart) and bay window, or else a flat roof and a cornice.
DRAW.rowHouse = (R, _g, s, rnd) => {
  const side = R.side as number, a = R.a0 as number, a1 = R.a1 as number, w = a1 - a, n0 = R.n0 as number, depth = 10, wall = R.wall as number, floors = R.floors as number;
  const r = frontRect(side, a, a1, n0, n0 + depth);
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.tile as number, floors, floorH: 3.1 }], wall, FACE_OF[side], FACADE.DOOR);
  if (R.gable !== undefined) {
    const d = FRONT_NODE[side][2], ridgeAlongX = RIGHT[d][0] !== 0;
    s.prism((r.x0 + r.x1) / 2, top + w * 0.27, (r.z0 + r.z1) / 2, depth + 0.4 + (R.alt as number) * 0.04, w * 0.54, w + 0.25, R.gable as number, ridgeAlongX ? 0 : Math.PI / 2);
    fspan(s, side, a + w * 0.25, a + w * 0.75, CURB_H + 3.3, CURB_H + 3.1 * floors - 0.3, n0 - 0.7, n0, shade(wall, 1.06));
    fspan(s, side, a + w * 0.2, a + w * 0.8, CURB_H + 3.1 * floors - 0.3, CURB_H + 3.1 * floors - 0.1, n0 - 0.8, n0, 0xf2f2ea);
  } else {
    flatRoof(s, r, top, wall, rnd, 0);
    fspan(s, side, a, a1, top - 0.35, top + 0.1, n0 - 0.35, n0, shade(wall, 0.7));   // cornice
  }
};
// Where a facility's driver uses a block's side's door (kerbDoors), when its builder knows: a row's.
DRAW.doorSpot = (R) => { doorSpot(R.side as number, R.a as number, R.n as number); };
// The steps up to a row's painted doors (`steps`: each its two ends along side `side`).
DRAW.stoops = (R, _g, s) => {
  const side = R.side as number, n0 = R.n0 as number, st = R.steps as number[];
  for (let i = 0; i < st.length; i += 2) fspan(s, side, st[i], st[i + 1], 0, CURB_H + 0.03, n0 - 0.5, n0, 0x9d9a91);
};

// `stand`: a service bay's container at the kerb (buildStand); no yard faces it.
export function buildIndustrial(g: Batch, s: Batch, B: Rect, rnd: Rand, stand: StandLayout | null = null) {
  place("paving", { rect: rectOf(B), c: "concrete" }, g, s, rnd);
  const two = rnd() < 0.45;
  const lots = two ? splitLots(B, 2, rnd) : [B];
  for (const lot of lots) {
    // Warehouse set back from the streets with a yard on one side for the docks.
    let yardSide = irange(rnd, 0, 3);
    if (stand && yardSide === FACE_OF[stand.side]) yardSide = (yardSide + 1) % 4;
    const yard = range(rnd, 11, 15);
    const r = inset(lot, 2.5);
    // (Further back behind an end-on container, on its side of the block.)
    if (stand?.forklift) {
      const f = FACE_OF[stand.side], gap = END_ON_DEPTH + 0.6;
      if (f === 0 && lot.z1 === B.z1) r.z1 = B.z1 - gap; else if (f === 1 && lot.x1 === B.x1) r.x1 = B.x1 - gap;
      else if (f === 2 && lot.z0 === B.z0) r.z0 = B.z0 + gap; else if (f === 3 && lot.x0 === B.x0) r.x0 = B.x0 + gap;
    }
    if (yardSide === 0) r.z1 -= yard; else if (yardSide === 1) r.x1 -= yard; else if (yardSide === 2) r.z0 += yard; else r.x0 += yard;
    // (Clear of a side-on container by 20 cm, its corner posts and rails included: where the
    // building's end met them, the two shared planes and flickered.)
    if (stand && !stand.forklift) {
      const b = standBox(stand), c = frontRect(stand.side, b.a0 - 0.25, b.a1 + 0.25, b.n0 - 0.25, b.n1 + 0.25);
      if (r.x0 < c.x1 && r.x1 > c.x0 && r.z0 < c.z1 && r.z1 > c.z0) {
        const cut = [c.x1 - r.x0, r.x1 - c.x0, c.z1 - r.z0, r.z1 - c.z0], k = cut.indexOf(Math.min(...cut));
        if (k === 0) r.x0 = c.x1; else if (k === 1) r.x1 = c.x0; else if (k === 2) r.z0 = c.z1; else r.z1 = c.z0;
      }
    }
    if (r.x1 - r.x0 < 8 || r.z1 - r.z0 < 8) continue;
    const wall = pick(rnd, CS.walls.industrial), height = range(rnd, 9, 12);
    const street = streetSide(r, lot, 6), ghost = street >= 0 && street !== yardSide && rnd() < CS.ghostSigns;
    const along = yardSide % 2 === 0; // dock wall runs along x
    // A port yard holds containers under a gantry crane; an old brick one has a rail spur.
    // (More often on the waterfront: outline.ts.)
    const quay = !!DC.plan?.shoreLine.nearShore(DC.cx, DC.cz);
    let special = CS.cranes && rnd() < (quay ? 0.85 : 0.45) ? "crane" : CS.rail && rnd() < 0.45 ? "rail" : "";
    if (stand) special = "";   // a yard can reach the kerb at the block's corners
    // (Its parked trailers: a colour for each dock, 0 for none.)
    const n = special ? 0 : Math.floor(((along ? r.x1 - r.x0 : r.z1 - r.z0) - 2) / 4.5), trailers: number[] = [];
    for (let i = 0; i < n; i++) trailers.push(rnd() > 0.45 ? 0 : pick(rnd, [0xeeeeea, 0xeeeeea, 0xb03a2e, 0x2d5f9a, 0x8a8f94]));
    const extra = rnd() < 0.35 ? "tanks" : rnd() < 0.3 ? "stack" : "";
    // A small office annex with a ribbon window at one end of the street side.
    let annex: Record<string, unknown> | null = null;
    if (rnd() < 0.6) {
      const side = streetSide(r, lot, 4);
      const o: Rect = side === 2 ? { x0: r.x0 + 1, x1: r.x0 + 9, z0: r.z0 - 4.5, z1: r.z0 }
        : side === 0 ? { x0: r.x0 + 1, x1: r.x0 + 9, z0: r.z1, z1: r.z1 + 4.5 }
        : side === 3 ? { z0: r.z0 + 1, z1: r.z0 + 9, x0: r.x0 - 4.5, x1: r.x0 }
        : side === 1 ? { z0: r.z0 + 1, z1: r.z0 + 9, x0: r.x1, x1: r.x1 + 4.5 } : null as unknown as Rect;
      if (o && o.x0 >= lot.x0 && o.z0 >= lot.z0 && o.x1 <= lot.x1 && o.z1 <= lot.z1 && side !== yardSide) annex = { rect: rectOf(o), wall: pick(rnd, CS.walls.downtown), side };
    }
    place("warehouse", { lot: rectOf(lot), rect: rectOf(r), yardSide, wall, height: cm2(height), ...(ghost ? { ghost: street } : {}), ...(special ? { special } : {}), trailers, ...(extra ? { extra } : {}), ...(annex ? { annex } : {}) }, g, s, rnd);
  }
}
// An industrial grid block's warehouse (buildIndustrial) on `rect` in its `lot`, its docks' yard on
// side `yardSide`: its wall and height, a ghost sign on its street side (`ghost`), a gantry crane
// or a rail spur in its yard (`special`) or else trailers at its docks (a colour each, 0 none),
// storage tanks or a brick stack (`extra`), an office `annex`.
DRAW.warehouse = (R, g, s, rnd) => {
  const lot = rectFrom(R.lot), r = rectFrom(R.rect), yardSide = R.yardSide as number, wall = R.wall as number, height = R.height as number;
  const tiles = [0, 1, 2, 3].map((k) => (k === yardSide ? FACADE.DOCK : FACADE.INDUSTRIAL));
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: tiles, floors: 1, floorH: 5 }, { tile: FACADE.INDUSTRIAL, floors: 1, floorH: height - 5 }], wall);
  flatRoof(s, r, top, wall, rnd, 0);
  if (R.ghost !== undefined) ghostSign(r, R.ghost as number, CURB_H + 5 + (height - 5) / 2, rnd);
  // Roof vents in a row.
  const vx = (r.x0 + r.x1) / 2;
  for (let z = r.z0 + 3; z < r.z1 - 2; z += 6) s.cyl(vx, top + 0.6, z, 0.5, 1.2, C.metal, 6);
  // Yard: dock apron, and what stands in it.
  const yd = (l: Rect): Rect => yardSide === 0 ? { ...l, z0: r.z1 } : yardSide === 1 ? { ...l, x0: r.x1 } : yardSide === 2 ? { ...l, z1: r.z0 } : { ...l, x1: r.x0 };
  const Y = yd(inset(lot, 0.5)), apron = inset(Y, 0.01);   // (the apron a cm short of the yard's edges: a stand's container's sleepers stood on one)
  g.span(apron.x0, CURB_H, apron.z0, apron.x1, CURB_H + 0.01, apron.z1, 0x5c5c58);
  const along = yardSide % 2 === 0;
  if (R.special === "crane") portCrane(s, Y, along, rnd);
  else if (R.special === "rail") railSpur(g, s, Y, along, rnd);
  (R.trailers as number[]).forEach((col, i) => {
    if (!col) return;
    const p = (along ? r.x0 : r.z0) + 2.5 + i * 4.5, L = 12;
    if (yardSide === 0) s.span(p - 1.25, CURB_H + 1.1, r.z1 + 0.3, p + 1.25, CURB_H + 4.0, r.z1 + 0.3 + Math.min(L, Y.z1 - r.z1 - 0.5), col);
    else if (yardSide === 2) s.span(p - 1.25, CURB_H + 1.1, r.z0 - 0.3 - Math.min(L, r.z0 - Y.z0 - 0.5), p + 1.25, CURB_H + 4.0, r.z0 - 0.3, col);
    else if (yardSide === 1) s.span(r.x1 + 0.3, CURB_H + 1.1, p - 1.25, r.x1 + 0.3 + Math.min(L, Y.x1 - r.x1 - 0.5), CURB_H + 4.0, p + 1.25, col);
    else s.span(r.x0 - 0.3 - Math.min(L, r.x0 - Y.x0 - 0.5), CURB_H + 1.1, p - 1.25, r.x0 - 0.3, CURB_H + 4.0, p + 1.25, col);
  });
  if (R.extra === "tanks") { const tx = r.x0 + 3, tz = r.z0 + 3; for (let k = 0; k < 2; k++) s.cyl(tx + k * 5, top + 2.5, tz, 2, 5, 0xd8d8d0, 10); }
  else if (R.extra === "stack") { s.cyl(r.x1 - 2.5, top + 6, r.z1 - 2.5, 0.9, 12, 0x8a4a3a, 8); s.cyl(r.x1 - 2.5, top + 11.5, r.z1 - 2.5, 0.95, 0.6, 0xf2f2ea, 8); }
  const A = R.annex as { rect: number[]; wall: number; side: number } | undefined;
  if (A) { const o = rectFrom(A.rect), ot = facadeBox(s, o.x0, o.z0, o.x1, o.z1, CURB_H, [{ tile: FACADE.RIBBON, floors: 2, floorH: 3.3 }], A.wall, A.side, FACADE.LOBBY); flatRoof(s, o, ot, A.wall, rnd, 0); }
};

export function buildPark(g: Batch, s: Batch, B: Rect, rnd: Rand, keep: Rect | null = null) {
  const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, w = B.x1 - B.x0;
  // (No pond where it would reach a deep stand's back.)
  const pond = rnd() < 0.4 && !(keep && Math.max(keep.x0 - (cx + w * 0.22), 0, (cx + w * 0.22) - keep.x1) ** 2 + Math.max(keep.z0 - (cz + w * 0.22), 0, (cz + w * 0.22) - keep.z1) ** 2 < 6.3 ** 2);
  place("park", { rect: rectOf(B), ...(pond ? { pond: true } : {}) }, g, s, rnd);
  const n = irange(rnd, 16, 26);
  for (let i = 0; i < n; i++) {
    const x = range(rnd, B.x0 + 2, B.x1 - 2), z = range(rnd, B.z0 + 2, B.z1 - 2);
    if (Math.abs(x - cx) < 2.6 || Math.abs(z - cz) < 2.6) continue;
    if (pond && Math.hypot(x - (cx + w * 0.22), z - (cz + w * 0.22)) < 7.5) continue;
    if (keep && x > keep.x0 && x < keep.x1 && z > keep.z0 && z < keep.z1) continue;   // the stand's corner of the park
    if (rnd() < 0.25) { const h = range(rnd, 6, 9); place("conifer", { x: cm2(x), z: cm2(z), h: cm2(h), c: pick(rnd, [0x1f5a34, 0x24663a]) }, g, s, rnd); }
    else plantTree(s, x, CURB_H, z, range(rnd, 5.5, 9), range(rnd, 1.6, 2.6), pick(rnd, CS.trees.greens), rnd);
  }
}
// A park on a grid block's `rect` (buildPark): its grass, cross paths, a pond or a fountain in the
// middle, two benches (its trees are trees of their own).
DRAW.park = (R, g, s) => {
  const B = rectFrom(R.rect), cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, w = B.x1 - B.x0;
  g.span(B.x0, 0, B.z0, B.x1, LOT_TOP, B.z1, CS.grass);
  sbPave(g);
  g.span(B.x0, CURB_H, cz - 1.2, B.x1, CURB_H + 0.02, cz + 1.2, C.path);
  g.span(cx - 1.2, CURB_H, B.z0, cx + 1.2, CURB_H + 0.02, B.z1, C.path);
  g.aux.set(0, 0, -1);
  if (R.pond) {
    const px = cx + w * 0.22, pz = cz + w * 0.22;
    s.cyl(px, CURB_H + 0.02, pz, 6.2, 0.06, 0xcabf9e, 14);
    s.cyl(px, CURB_H + 0.05, pz, 5.6, 0.06, C.water, 14);
  } else {
    s.cyl(cx, CURB_H + 0.25, cz, 3.2, 0.5, 0xc8c2b4, 14);
    g.box(cx, CURB_H + 0.52, cz, 4.4, 0.02, 4.4, C.water);
    s.cyl(cx, CURB_H + 1.2, cz, 0.35, 1.6, 0xc8c2b4, 8);
  }
  for (const [bx, bz, rot] of [[cx - 6, cz + 1.9, 0], [cx + 6, cz - 1.9, 0]] as const) s.box(bx, CURB_H + 0.45, bz, 1.8, 0.1, 0.5, 0x7a5232, rot);   // benches
};

// The frontage `a` of the painted door on a row house spanning [a, a + w] (facadeBox puts it in
// bay floor(bays / 2) of the street wall, counted along the wall's corner order).
export function doorBayA(side: number, a: number, w: number): number {
  const bays = Math.max(1, Math.round(w / BAY)), f = (Math.floor(bays / 2) + 0.5) / bays;
  // Corner order runs +z x0->x1, +x z1->z0, -z x1->x0, -x z0->z1: with the frontage or against it.
  const face = FACE_OF[side], dirs: [number, number][] = [[1, 0], [0, -1], [-1, 0], [0, 1]];
  const [fx, fz] = FWD[FRONT_NODE[side][2]], along = dirs[face][0] * fx + dirs[face][1] * fz > 0;
  return along ? a + w * f : a + w * (1 - f);
}

// ---- park stands ---------------------------------------------------------------------------
// A park facility's own small building (facilities.ts StandLayout): on one side, just behind the
// pavement and left of the park's entrance path (a = 30), with its door at L.a facing the street
// for the driver (kerbDoors finds it through doorSpot; the chunk draws the door, entranceDoor).
// Each kind dresses it for the business: a farm stand, a potting shed, a pumpkin or tree-lot
// hut, a fair's ticket booth, a marina's bait shack, a wedding venue's caterer's cottage.
export const END_ON_DEPTH = 6.06;   // room behind an end-on container's doors (crew.ts parks the forklift in it)
export const standKeepOut = (L: StandLayout): Rect => { const b = standBox(L); return frontRect(L.side, b.a0 - 3.5, b.a1 + 2.5, -1, b.n1 + 3); };
export interface StandLook { wall: number; trim: number; roof: number; win: number; pitch: number }
export const STAND_LOOKS: Record<StandLayout["stand"], StandLook[]> = {
  farmStand: [{ wall: 0x9b2f26, trim: 0xf2efe8, roof: 0x3d4440, win: 0x2a3644, pitch: 1.5 }, { wall: 0x8a3a2a, trim: 0xe8e2d0, roof: 0x5b4636, win: 0x2a3644, pitch: 1.5 }],
  pottingShed: [{ wall: 0x6f8f6a, trim: 0xf2efe8, roof: 0x8d9296, win: 0xbfe0d8, pitch: 1.1 }, { wall: 0x4f6f5a, trim: 0xe8e2d0, roof: 0x6b6f72, win: 0xbfe0d8, pitch: 1.1 }],
  salesHut: [{ wall: 0xa87a4a, trim: 0x6a4a2a, roof: 0x5b3a22, win: 0x2a3644, pitch: 0.9 }, { wall: 0xb88a5a, trim: 0x5b4636, roof: 0x3d4440, win: 0x2a3644, pitch: 0.9 }],
  ticketBooth: [{ wall: 0xf2efe8, trim: 0xc0392b, roof: 0xc0392b, win: 0x2a3644, pitch: 1.6 }, { wall: 0xf2efe8, trim: 0x2d5f9a, roof: 0x2d5f9a, win: 0x2a3644, pitch: 1.6 }],
  baitShack: [{ wall: 0x5b7a8c, trim: 0xf2efe8, roof: 0x6b6f72, win: 0x2a3644, pitch: 1.2 }, { wall: 0x8a9a8a, trim: 0xf2efe8, roof: 0x4f5d6e, win: 0x2a3644, pitch: 1.2 }],
  container: [{ wall: 0xb03a2e, trim: 0x7a2820, roof: 0, win: 0x2a3644, pitch: 0 }, { wall: 0x2d5f9a, trim: 0x1f4270, roof: 0, win: 0x2a3644, pitch: 0 },
    { wall: 0xc4c8cc, trim: 0x8a8f94, roof: 0, win: 0x2a3644, pitch: 0 }, { wall: 0x3d6b3a, trim: 0x2a4a28, roof: 0, win: 0x2a3644, pitch: 0 }],
  pavilion: [{ wall: 0xf2efe8, trim: 0xd8c89a, roof: 0x8aa0b0, win: 0x2a3644, pitch: 1.4 }, { wall: 0xeae4d8, trim: 0xb5a58a, roof: 0x6a7a8a, win: 0x2a3644, pitch: 1.4 }],
};
export function buildStand(g: Batch, s: Batch, L: StandLayout, rnd: Rand) {
  const side = L.side, k = L.stand, look = STAND_LOOKS[k][Math.floor(L.look * STAND_LOOKS[k].length)];
  if (k === "container") { buildContainer(s, L, look); return; }
  const { a0, a1, n0, n1 } = standBox(L), y0 = CURB_H;
  const [dHalf, dH] = wideDoor(DC.fac) ? [WIDE_DOOR_HALF, WIDE_DOOR_H] : [DOOR_HALF, DOOR_H];
  const top = y0 + dH + 0.75;   // room over the door for its frame and light
  const d = FRONT_NODE[side][2], ridgeX = FWD[d][0] !== 0;
  const at = (a: number, n: number) => frontPt(side, a, n);
  // Body, corner boards and a fascia under the eaves (proud of the wall: shared planes flicker).
  fspan(s, side, a0, a1, y0, top, n0, n1, look.wall);
  for (const [p, q] of [[a0 - 0.06, a0 + 0.12], [a1 - 0.12, a1 + 0.06]]) fspan(s, side, p, q, y0, top - 0.18, n0 - 0.06, n0 + 0.12, look.trim);   // (up to the fascia)
  fspan(s, side, a0 - 0.06, a1 + 0.06, top - 0.18, top + 0.02, n0 - 0.07, n1 + 0.07, look.trim);   // (its top just above the walls': shared planes flicker)
  // A path in from the pavement to the door.
  fspan(g, side, L.a - 0.7, L.a + 0.7, CURB_H, CURB_H + 0.02, 0, n0, C.path);
  // The window right of the door, with a sill.
  const w0 = L.a + dHalf + 0.45, w1 = a1 - 0.4;
  fspan(s, side, w0, w1, y0 + 1.0, y0 + 2.0, n0 - 0.05, n0 + 0.02, look.win);
  fspan(s, side, w0 - 0.08, w1 + 0.08, y0 + 0.92, y0 + 1.0, n0 - 0.14, n0 + 0.02, look.trim);
  // The roof: a gable with its ridge along the street, overhanging the walls.
  { const [cx, cz] = at((a0 + a1) / 2, (n0 + n1) / 2);
    s.prism(cx, top + look.pitch / 2, cz, a1 - a0 + 0.5, look.pitch, n1 - n0 + 0.7, look.roof, ridgeX ? 0 : Math.PI / 2); }
  doorSpot(side, L.a, n0);
  const awning = (c0: number, c1: number) => {   // striped, over the window
    for (let i = 0, n = 5; i < n; i++) {
      const p = w0 - 0.2 + ((w1 - w0 + 0.4) * i) / n, q = w0 - 0.2 + ((w1 - w0 + 0.4) * (i + 1)) / n;
      fspan(s, side, p, q, y0 + 2.12, y0 + 2.22, n0 - 0.85, n0 + 0.02, i % 2 ? c1 : c0);
    }
  };
  const obstacle = (a: number, n: number, r: number) => { const [x, z] = at(a, n); pavementObstacle(x, z, r); };
  switch (k) {
    case "farmStand": {
      // Crates of produce on a bench at the side.
      fspan(s, side, a0 - 1.6, a0 - 0.1, y0, y0 + 0.75, n0 + 0.3, n0 + 1.3, 0x7a5232);
      for (let i = 0; i < 3; i++) {
        const c = [0xc0392b, 0x6aa84f, 0xe0a020, 0x8a4a8a][Math.floor(rnd() * 4)];
        fspan(s, side, a0 - 1.5 + i * 0.47, a0 - 1.1 + i * 0.47, y0 + 0.75, y0 + 1.05, n0 + 0.4, n0 + 1.2, 0xa87a4a);
        fspan(s, side, a0 - 1.45 + i * 0.47, a0 - 1.15 + i * 0.47, y0 + 1.05, y0 + 1.15, n0 + 0.45, n0 + 1.15, c);
      }
      break;
    }
    case "pottingShed": {
      // Glazing along the side, and terracotta pots out front of it.
      fspan(s, side, a0 + 0.4, a1 - 0.4, y0 + 1.0, top - 0.3, n1 - 0.02, n1 + 0.05, look.win);
      for (let i = 0; i < 4; i++) { const [x, z] = at(a0 - 0.5 - (i % 2) * 0.55, n0 + 0.5 + Math.floor(i / 2) * 0.7); s.cyl(x, y0 + 0.2, z, 0.2 + rnd() * 0.06, 0.4, 0xb5562e, 8); s.ico(x, y0 + 0.55, z, 0.26, pick(rnd, CS.trees.greens)); }
      break;
    }
    case "salesHut": {
      // A striped awning over the window, and the stock by the side: pumpkins or cut trees.
      awning(0xc0392b, 0xf2efe8);
      if (DC.fac === "treeLot") for (let i = 0; i < 4; i++) { const [x, z] = at(a0 - 0.6 - (i % 2) * 0.9, n0 + 0.6 + Math.floor(i / 2) * 1.1); conifer(s, x, y0, z, range(rnd, 1.6, 2.2), 0x1f5a34, false, true); }
      else for (let i = 0; i < 6; i++) { const [x, z] = at(a0 - 0.4 - range(rnd, 0, 1.6), n0 + range(rnd, 0.2, 2.6)); s.ico(x, y0 + 0.2, z, range(rnd, 0.2, 0.3), 0xe07a1f, 0.75); }
      break;
    }
    case "ticketBooth": {
      // A striped awning in the booth's colour, and a pennant on the ridge.
      awning(look.trim, 0xf2efe8);
      const [px, pz] = at((a0 + a1) / 2, (n0 + n1) / 2);
      s.cyl(px, top + look.pitch + 0.6, pz, 0.04, 1.2, C.pole, 5);
      const [fx, fz] = at((a0 + a1) / 2 + 0.35, (n0 + n1) / 2);
      s.box(fx, top + look.pitch + 1.0, fz, ridgeX ? 0.6 : 0.03, 0.35, ridgeX ? 0.03 : 0.6, 0xf2c200);
      break;
    }
    case "baitShack": {
      // A life ring on the wall beside the door (where it fits), an upturned rowboat at the side, a mooring post.
      if (L.a - dHalf - 0.1 - (a0 + 0.12) > 0.75) { const [x, z] = at((a0 + 0.12 + L.a - dHalf - 0.1) / 2, n0 - 0.04), rx = RIGHT[d][0] !== 0;
        s.cyl(x, y0 + 1.7, z, 0.34, 0.07, 0xe0601e, 10, rx ? 0 : Math.PI / 2, rx ? Math.PI / 2 : 0);
        s.cyl(x, y0 + 1.7, z, 0.17, 0.09, look.wall, 10, rx ? 0 : Math.PI / 2, rx ? Math.PI / 2 : 0); }
      { const [x, z] = at(a0 - 1.3, n0 + 0.85), [fx, fz] = at(a0 - 0.2, n0 + 0.85), o = { scale: 0.62, upturned: true };   // (along the wall, its bow towards the door)
        boatAt(s, "rowboat", x, y0 - boatExtent("rowboat", o).lo, z, Math.atan2(-(fz - z), fx - x), 0x2d5f9a, o); }
      { const [x, z] = at(a0 - 2.9, n0 + 0.6); s.cyl(x, y0 + 0.9, z, 0.08, 1.8, 0x7a5232, 5); }   // a mooring post
      break;
    }
    case "pavilion": {
      // Potted topiaries either side of the door, and a lantern on a post by the path.
      for (const da of [-1.15, 1.15]) {
        const [x, z] = at(L.a + da, n0 - 0.35);
        s.cyl(x, y0 + 0.25, z, 0.24, 0.5, 0xd8d2c4, 8); s.ico(x, y0 + 0.85, z, 0.36, 0x2e5a3a, 1.2);
        obstacle(L.a + da, n0 - 0.35, 0.36);
      }
      break;
    }
  }
}

// A shipping container fitted out as a site office or yard store: a door (man or service) cut into its long side facing the
// street, a window beside it with a little canopy over both, corrugated walls (ribs proud of the
// sides, except where the door and window are cut), corner posts and a pair of cargo doors at
// one end, on timber sleepers.
export function buildContainer(s: Batch, L: StandLayout, look: StandLook) {
  if (L.forklift) { buildContainerEndOn(s, L, look); return; }
  const side = L.side, { a0, a1, n0, n1 } = standBox(L), y0 = CURB_H, top = y0 + 2.9, y1 = y0 + 0.1;   // high cube, on sleepers
  for (const a of [a0 + 0.5, (a0 + a1) / 2, a1 - 0.5]) fspan(s, side, a - 0.12, a + 0.12, y0, y1, n0 + 0.1, n1 - 0.1, 0x5a4030);
  fspan(s, side, a0, a1, y1, top, n0, n1, look.wall);
  // Corner posts, top and bottom rails (proud of the walls).
  for (const a of [a0, a1 - 0.16]) for (const n of [n0 - 0.03, n1 - 0.13]) fspan(s, side, a - 0.02, a + 0.18, y1, top + 0.02, n, n + 0.16, look.trim);
  for (const [p, q] of [[y1, y1 + 0.16], [top - 0.14, top + 0.01]]) {
    fspan(s, side, a0 + 0.1, a1 - 0.1, p, q, n0 - 0.04, n0 + 0.1, look.trim);
    fspan(s, side, a0 + 0.1, a1 - 0.1, p, q, n1 - 0.1, n1 + 0.04, look.trim);
  }
  // Ribs on both long sides; the street side's stop short of the door and the window.
  // (A wide service door, for the forklift or the pallet jack, is lower than usual: the light over it
  // stays under the roof.)
  const wide = wideDoor(DC.fac), dHalf = wide ? WIDE_DOOR_HALF : DOOR_HALF;
  const door0 = L.a - dHalf - 0.2, door1 = L.a + dHalf + 0.2, w0 = door1 + 0.35, w1 = Math.min(w0 + 1.3, a1 - 0.5);
  for (let a = a0 + 0.35; a < a1 - 0.3; a += 0.3) {
    if (!(a > door0 - 0.08 && a < w1 + 0.08)) fspan(s, side, a - 0.05, a + 0.05, y1 + 0.16, top - 0.14, n0 - 0.035, n0 + 0.02, shade(look.wall, 0.86));
    fspan(s, side, a - 0.05, a + 0.05, y1 + 0.16, top - 0.14, n1 - 0.02, n1 + 0.035, shade(look.wall, 0.86));
  }
  // The window, framed, and a canopy over door and window.
  // (Their backs short of the ribs', 2 cm into the wall: shared planes flicker.)
  fspan(s, side, w0 - 0.06, w1 + 0.06, y0 + 1.04, y0 + 2.06, n0 - 0.03, n0 + 0.015, 0xd8d4c8);
  fspan(s, side, w0, w1, y0 + 1.1, y0 + 2.0, n0 - 0.05, n0 + 0.01, look.win);
  fspan(s, side, door0 - 0.2, w1 + 0.25, top - 0.02, top + 0.05, n0 - 0.8, n0 + 0.015, 0xd8d4c8);   // above the door's light
  // Cargo doors at the far end: two leaves and their locking bars.
  const a = a1 + 0.03;
  fspan(s, side, a - 0.03, a + 0.01, y1 + 0.16, top - 0.14, n0 + 0.13, n1 - 0.13, shade(look.wall, 0.94));
  for (const n of [n0 + 0.45, n0 + 0.85, n1 - 0.85, n1 - 0.45]) fspan(s, side, a, a + 0.04, y1 + 0.2, top - 0.18, n - 0.025, n + 0.025, C.metal);
  doorSpot(side, L.a, n0, { h: wide ? 2.4 : 0 });
}
// End-on to the street, for a flatbed yard: its own cargo doors face the kerb and are the door,
// with room inside for the forklift and what it carries. Ribs along both long sides, corner
// posts and rails, plain cargo doors at the back too.
export function buildContainerEndOn(s: Batch, L: StandLayout, look: StandLook) {
  const side = L.side, { a0, a1, n0, n1 } = standBox(L), y0 = CURB_H, top = y0 + 2.9, y1 = y0 + 0.1, rib = shade(look.wall, 0.86);
  for (const n of [n0 + 0.5, (n0 + n1) / 2, n1 - 0.5]) fspan(s, side, a0 + 0.1, a1 - 0.1, y0, y1, n - 0.12, n + 0.12, 0x5a4030);   // sleepers
  fspan(s, side, a0, a1, y1, top, n0, n1, look.wall);
  for (const a of [a0 - 0.03, a1 - 0.13]) for (const n of [n0 - 0.02, n1 - 0.16]) fspan(s, side, a, a + 0.16, y1, top + 0.02, n, n + 0.18, look.trim);
  for (const [p, q] of [[y1, y1 + 0.16], [top - 0.14, top + 0.01]]) {
    fspan(s, side, a0 - 0.04, a0 + 0.1, p, q, n0 + 0.1, n1 - 0.1, look.trim);
    fspan(s, side, a1 - 0.1, a1 + 0.04, p, q, n0 + 0.1, n1 - 0.1, look.trim);
    fspan(s, side, a0 + 0.1, a1 - 0.1, p, q, n0 - 0.04, n0 + 0.05, look.trim);   // over and under the doors
  }
  for (let n = n0 + 0.35; n < n1 - 0.3; n += 0.3)
    for (const [p, q] of [[a0 - 0.035, a0 + 0.02], [a1 - 0.02, a1 + 0.035]]) fspan(s, side, p, q, y1 + 0.16, top - 0.14, n - 0.05, n + 0.05, rib);
  // The back doors (never opened) and their bars.
  fspan(s, side, a0 + 0.13, a1 - 0.13, y1 + 0.16, top - 0.14, n1 - 0.01, n1 + 0.03, shade(look.wall, 0.94));
  for (const a of [a0 + 0.45, a0 + 0.85, a1 - 0.85, a1 - 0.45]) fspan(s, side, a - 0.025, a + 0.025, y1 + 0.2, top - 0.18, n1, n1 + 0.04, C.metal);
  doorSpot(side, L.a, n0, { h: top - 0.16 - y0 - 0.02, half: (a1 - a0) / 2 - 0.16, panel: shade(look.wall, 0.94), frame: look.trim, plain: true });
}

// ---- warehouses ----------------------------------------------------------------------------
// Each dock building has a look of its own, drawn from the chunk's random stream and the business
// it houses: cladding and colour, height, roof (flat, sawtooth or barrel), an accent colour on
// the parapet band and the canopy, and extras such as rooftop tanks, a smokestack, a rooftop
// office or refrigeration units. Returns the main roof's height.
export const WAREHOUSE_WALLS = [0xd6d0c4, 0xc9c5b8, 0x9aa7b0, 0x7d8a96, 0x5f6f62, 0xc8b89a, 0xa0a4a8, 0x8a5a48, 0xe2ddd2, 0x6a7a8a, 0xb5a58a, 0x8e9aa3, 0x9a6b4f, 0x4f5d6e];
export const WAREHOUSE_ACCENTS = [0x2d5f9a, 0xb03a2e, 0x2e7d4f, 0xe0a020, 0x3a3d40, 0xd8d4c8, 0x7a2e5a, 0x1f8a8a, 0xd0631e];
export const TANKS = new Set(["bottling", "brewery", "creamery", "chemPlant", "mill", "foodServiceWh", "vendingDepot"]);
export const STACKS = new Set(["factory", "paperMill", "chemPlant", "brewery", "mill"]);
export function buildWarehouse(s: Batch, side: number, face: number, L: DockLayout, r: Rect, district: District, rnd: Rand): number {
  const P = DOCK_PLATFORM, fac = DC.fac ?? "";
  const wall = district === "industrial" ? (rnd() < 0.7 ? pick(rnd, WAREHOUSE_WALLS) : pick(rnd, CS.walls.industrial))
    : pick(rnd, district === "downtown" ? CS.walls.downtown : CS.walls.commercial);
  const accent = pick(rnd, WAREHOUSE_ACCENTS);
  const cladding = pick(rnd, [FACADE.INDUSTRIAL, FACADE.INDUSTRIAL, FACADE.SIDING, FACADE.BRICK, FACADE.RIBBON, FACADE.BLANK]);
  const height = L.deep ? range(rnd, 8.5, 14) : range(rnd, 8.5, 10.5);
  const tiles = [0, 1, 2, 3].map((k) => (k === face ? FACADE.BLANK : cladding));   // the dock doors are modelled (buildDockSite)
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, 0,
    [{ tile: FACADE.BLANK, floors: 1, floorH: P }, { tile: tiles, floors: 1, floorH: 4.6 }, { tile: cladding, floors: 1, floorH: height - P - 4.6 }], wall);
  // A painted band round the top on about half of them.
  if (rnd() < 0.5) s.span(r.x0 - 0.06, top - 0.9, r.z0 - 0.06, r.x1 + 0.06, top - 0.3, r.z1 + 0.06, accent);
  // Roof.
  const roofK = rnd(), saw = (fac === "factory" || fac === "mill" || fac === "paperMill" || fac === "tireDist") ? roofK < 0.7 : roofK < 0.2;
  if (saw) {
    // Sawtooth: rows of north lights across the building.
    DC.roofs.push({ r, top: top + 1.6 });
    { const ci = inset(r, 0.04); s.span(ci.x0, top - 0.05, ci.z0, ci.x1, top + 0.05, ci.z1, pick(rnd, CS.roofs)); }   // inside the walls (see flatRoof)
    const roofC = shade(wall, 0.75);
    for (let a = L.a0 + 0.5; a < L.a1 - 3; a += 4.5) {
      fspan(s, side, a, a + 3.6, top, top + 0.8, L.wall + 0.3, 39.2, roofC);
      fspan(s, side, a + 3.6, a + 4.1, top, top + 1.7, L.wall + 0.3, 39.2, 0x34465a);   // the glazing
      fspan(s, side, a + 2.2, a + 3.6, top + 0.8, top + 1.4, L.wall + 0.3, 39.2, roofC);
    }
  } else if (roofK > 0.82 && !L.deep) {
    // Barrel vault: stepped arcs along the depth.
    DC.roofs.push({ r, top: top + 2.2 });
    const roofC = pick(rnd, [0x8a9096, 0x6f7b85, 0xa8a49a, shade(wall, 0.8)]);
    const span = L.a1 - L.a0;
    for (let k = 0; k < 4; k++) {
      const inset = span * [0, 0.12, 0.25, 0.38][k], y = top + [0, 0.9, 1.6, 2.05][k];
      fspan(s, side, L.a0 + inset, L.a1 - inset, k ? y - 0.05 : y, y + 0.9, L.wall, 39.5, roofC);   // the first from the walls' top, not overlapping them
    }
  } else {
    flatRoof(s, r, top, wall, rnd, L.deep ? 1 : 2);
  }
  // Extras by business.
  const mid = (L.a0 + L.a1) / 2;
  if (TANKS.has(fac) && !saw) {
    const n = 2 + Math.floor(rnd() * 3), tc = pick(rnd, [0xd8d8d4, 0xb8bcc0, 0x9aa4ac, accent]);
    for (let i = 0; i < n; i++) {
      const [tx, tz] = frontPt(side, L.a0 + 3 + i * 3.4, 34);
      const th = range(rnd, 4, 7);
      s.cyl(tx, top + th / 2 + 0.01, tz, 1.4, th, tc, 12); s.cone(tx, top + th + 0.35, tz, 1.45, 0.7, shade(tc, 0.8), 12);
    }
  }
  if (STACKS.has(fac) && rnd() < 0.8) {
    const [sx, sz] = frontPt(side, L.a1 - 3, 36), sh = range(rnd, 12, 20);
    s.cyl(sx, top + sh / 2 - 0.02, sz, 0.75, sh, 0x8a5a48, 10);   // (its foot down in the roof, off the plane other rooftop things stand on)
    for (const f of [0.78, 0.9]) s.cyl(sx, top + sh * f, sz, 0.8, 0.9, f > 0.85 ? 0xb03a2e : 0xe8e4dc, 10);   // painted bands
  }
  if (fac === "coldStorage" || fac === "creamery") {
    for (let i = 0; i < 3; i++) {   // refrigeration units with their fans
      const [ux, uz] = frontPt(side, L.a0 + 3 + i * 4, L.wall + 6);
      s.box(ux, top + 0.81, uz, 2.6, 1.6, 2.6, 0xd8dadc); s.cyl(ux, top + 1.62, uz, 0.9, 0.06, 0x2a2b2e, 10);
    }
  }
  // A rooftop office with a strip of windows at one end, on some of the bigger ones.
  if (L.deep ? rnd() < 0.45 : rnd() < 0.2) {
    const end = rnd() < 0.5, oa0 = end ? L.a1 - 9 : L.a0 + 0.05, oa1 = end ? L.a1 - 0.05 : L.a0 + 9;   // (off the roof's end and parapet planes: shared planes flicker)
    const o = frontRect(side, oa0, oa1, L.wall + 0.5, L.wall + 9);
    const otop = facadeBox(s, o.x0, o.z0, o.x1, o.z1, top, [{ tile: FACADE.RIBBON, floors: 1, floorH: 3.6 }], pick(rnd, [wall, 0xe2ddd2, 0x4f5d6e, accent]));
    s.span(o.x0 - 0.05, otop - 0.05, o.z0 - 0.05, o.x1 + 0.05, otop + 0.25, o.z1 + 0.05, shade(wall, 0.7));
  }
  // A canopy over the bays on about half (it clears a trailer's roof).
  if (rnd() < 0.5) {
    fspan(s, side, L.a0 + 0.3, L.a1 - 0.3, P + 4.5, P + 4.68, L.edge - 0.5, L.wall, accent);
    for (let a = L.a0 + 2; a < L.a1 - 1; a += 6) fspan(s, side, a - 0.06, a + 0.06, P + 4.0, P + 4.5, L.wall - 1.2, L.wall, C.dark);   // brackets (12 cm: at 10 their ends could share a lamp's planes)
  }
  // Vertical ribs up the cladding on plain walls: a little relief either side of the yard face.
  if (cladding === FACADE.BLANK || cladding === FACADE.SIDING) {
    for (let a = L.a0 + 1.5; a < L.a1 - 1; a += 3) fspan(s, side, a - 0.08, a + 0.08, P + 4.6, top - 0.95, L.wall - 0.06, L.wall - 0.005, shade(wall, 0.85));   // (off the wall's plane, which the canopy's back shares)
  }
  void mid;
  return top;
}

