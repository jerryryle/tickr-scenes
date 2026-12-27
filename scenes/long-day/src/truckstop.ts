// A truck stop beside the country drive (countryworld.ts, piece "truckstop"), on its lot
// (country.ts piecePaving), of one of the chains in TS_BRANDS, whose colours it wears and whose
// name its signs carry; Ryder keeps a rental counter at each, its trucks at the back. Along the lot's front the apron's parking lane stays clear (the truck
// changes there); behind it a diesel canopy over three fuel lanes; the travel centre, a store and
// diner under the chain's fascia, with car bays before it and a picnic patch beside it; truck parking
// in angled stalls behind; a truck wash at the far end; light poles over it all. Built once in its
// own frame (+x along the road from the piece's s, +z out from the lot's front edge), once for
// each chain, and stamped into a segment's batch, as parkedCar (cars.ts) stamps a parked car. (The trucks parked in its
// stalls are the fleet's: countryworld.ts truckStopStalls places them.)
//
// How it is built is a design, in src_world/designs/shared/truckstop.ts.
import { Batch } from "./geom.ts";
import { roadsideModel } from "./roadside.ts";

// The chains: their name, their colours (main and accent, as numbers and as the signs' CSS), and
// whether a big board out front tells drivers to eat here and get gas.
export interface TsBrand { name: string; main: number; accent: number; bg: string; fg: string; ad: boolean }
export const TS_BRANDS: TsBrand[] = [
  { name: "HEARTS", main: 0xd4202a, accent: 0xf2c200, bg: "#f2c200", fg: "#c8102e", ad: false },
  { name: "FLYING K", main: 0xc8102e, accent: 0x1f3f8a, bg: "#c8102e", fg: "#ffffff", ad: true },
  { name: "PILOT ERROR", main: 0x1e1e22, accent: 0xf2c200, bg: "#1e1e22", fg: "#f2c200", ad: false },
  { name: "TBA TRAVEL CENTER", main: 0x1f5fa8, accent: 0xd02a2a, bg: "#1f5fa8", fg: "#ffffff", ad: false },
  { name: "PETRO-ISH", main: 0x2e7d32, accent: 0xf2c200, bg: "#2e7d32", fg: "#ffffff", ad: false },
  { name: "BUC-EYE'S", main: 0xf2c200, accent: 0xc8102e, bg: "#c8102e", fg: "#f2c200", ad: false },
  { name: "SAP BROS.", main: 0x7a3f1e, accent: 0xe8a33a, bg: "#7a3f1e", fg: "#f2ede0", ad: true },
  { name: "LITTLE AMERICANA", main: 0x2a4a8a, accent: 0xb22234, bg: "#f2ede0", fg: "#2a4a8a", ad: false },
];
// The truck parking's angled stalls: their first stall's x, their step along, their z from the
// lot's front to their back, their slant (rad off square to the road) and how many.
export const TS_STALLS = { x0: -108, step: 7, z0: 22, z1: 44, slant: 0.5, n: 12 };
// The truck stop of chain TS_BRANDS[brand] at (x, z) (the road at the piece's s, out at the lot's
// front edge) on the ground under b's dy, turned `yaw` (+x along the road, +z away from it).
export function truckStop(b: Batch, x: number, z: number, yaw: number, brand: number) {
  b.stamp(roadsideModel("truckStop", brand), x, 0, z, yaw, 0xffffff, false);
}
