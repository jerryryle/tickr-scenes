// The plain warehouse over a loading dock (docksite.ts).
import { flatRoof, frontRect, fspan } from "../../../src/citykit.ts";
import type { District } from "../../../src/cityplan.ts";
import { shade } from "../../../src/colour.ts";
import { DC } from "../../../src/decor.ts";
import { facadeBox } from "../../../src/facade.ts";
import { FACADE } from "../../../src/facadetiles.ts";
import type { DockLayout } from "../../../src/facilities.ts";
import { DOCK_PLATFORM } from "../../../src/facilities.ts";
import { Batch } from "../../../src/geom.ts";
import { C, CS } from "../../../src/palette.ts";
import type { Rand } from "../../../src/rng.ts";
import { pick, range } from "../../../src/rng.ts";
import type { Rect } from "../../../src/shapes.ts";
import { frontPt, inset } from "../../../src/shapes.ts";
import type { WarehouseDesign } from "../../../src/warehouse.ts";

// ---- warehouses ----------------------------------------------------------------------------
// Each dock building has a look of its own, drawn from the chunk's random stream and the business
// it houses: cladding and colour, height, roof (flat, sawtooth or barrel), an accent colour on
// the parapet band and the canopy, and extras such as rooftop tanks, a smokestack, a rooftop
// office or refrigeration units. Returns the main roof's height.
export const WAREHOUSE_WALLS = [0xd6d0c4, 0xc9c5b8, 0x9aa7b0, 0x7d8a96, 0x5f6f62, 0xc8b89a, 0xa0a4a8, 0x8a5a48, 0xe2ddd2, 0x6a7a8a, 0xb5a58a, 0x8e9aa3, 0x9a6b4f, 0x4f5d6e];
export const WAREHOUSE_ACCENTS = [0x2d5f9a, 0xb03a2e, 0x2e7d4f, 0xe0a020, 0x3a3d40, 0xd8d4c8, 0x7a2e5a, 0x1f8a8a, 0xd0631e];
export const TANKS = ["bottling", "brewery", "creamery", "chemPlant", "mill", "foodServiceWh", "vendingDepot"];
export const STACKS = ["factory", "paperMill", "chemPlant", "brewery", "mill"];
function buildWarehouse(s: Batch, side: number, face: number, L: DockLayout, r: Rect, district: District, rnd: Rand): number {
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
  if (TANKS.includes(fac) && !saw) {
    const n = 2 + Math.floor(rnd() * 3), tc = pick(rnd, [0xd8d8d4, 0xb8bcc0, 0x9aa4ac, accent]);
    for (let i = 0; i < n; i++) {
      const [tx, tz] = frontPt(side, L.a0 + 3 + i * 3.4, 34);
      const th = range(rnd, 4, 7);
      s.cyl(tx, top + th / 2 + 0.01, tz, 1.4, th, tc, 12); s.cone(tx, top + th + 0.35, tz, 1.45, 0.7, shade(tc, 0.8), 12);
    }
  }
  if (STACKS.includes(fac) && rnd() < 0.8) {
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
export const WAREHOUSE_SET: WarehouseDesign = { build: buildWarehouse };
