// The trucks' dimensions, apart from their models (truck.ts) so that the journey, its chores and the
// street life can measure a truck without building one: the five models' specs, the trailer, the
// extents and loading geometry worked out from them, and the Victorian carriage's team, which
// lengthens a truck's nose (carriage.ts draws the team to this layout).
import type { LiveryName } from "./livery.ts";

// The tractor-trailer's hitch, shared by SPECS.tractor, TRAILER and the journey's reversing (journey.ts
// reversePose).
export const FIFTH_WHEEL = 0.25;        // the tractor's fifth wheel ahead of its rear axle
export const KINGPIN_TO_AXLES = 10.0;   // the trailer's kingpin to its axles

export type TruckModel = "box16" | "box26" | "reefer" | "tractor" | "flatbed";
export const TRUCK_MODELS: TruckModel[] = ["box16", "box26", "reefer", "tractor", "flatbed"];
// The model another firm's box truck parked at a shallow dock is baked from (docksite.ts, fleet.ts).
export const DOCK_TRUCK: TruckModel = "box16";
export interface CargoSpec { kind: "box" | "flatbed"; x0: number; x1: number; floor: number; top: number; hw: number; livery: LiveryName }
export interface TruckSpec {
  cab: "conventional" | "cabover" | "daycab";
  wheelR: number;
  frontAxle: number;           // x of the front axle
  rearAxles: number[];         // x of each rear axle (duals)
  frontZ: number; rearZ: number; // wheel-centre half track: front singles, rear dual pair centre
  cabBack: number; cabFront: number; noseFront: number;
  cabFloor: number; cabTop: number; hoodTop: number; frameTop: number; cabHW: number;
  doorLen: number;
  cargo: CargoSpec | null;
  reefer?: boolean;
  fifthWheel?: number;
  loader: "ramp" | "liftgate" | "none";
  exhaust: "stack" | "pipe";
}
export const SPECS: Record<TruckModel, TruckSpec> = {
  box16: {
    cab: "cabover", wheelR: 0.42, frontAxle: 4.0, rearAxles: [0], frontZ: 0.92, rearZ: 0.85,
    cabBack: 3.3, cabFront: 5.1, noseFront: 5.1, cabFloor: 0.95, cabTop: 2.75, hoodTop: 1.65, frameTop: 0.8, cabHW: 1.05,
    doorLen: 1.0, cargo: { kind: "box", x0: -1.7, x1: 3.2, floor: 0.85, top: 3.25, hw: 1.15, livery: "liverySide16" },
    loader: "ramp", exhaust: "pipe",
  },
  box26: {
    cab: "conventional", wheelR: 0.5, frontAxle: 6.6, rearAxles: [0], frontZ: 1.03, rearZ: 0.92,
    cabBack: 5.45, cabFront: 7.25, noseFront: 8.6, cabFloor: 1.05, cabTop: 2.9, hoodTop: 1.8, frameTop: 0.95, cabHW: 1.2,
    doorLen: 1.15, cargo: { kind: "box", x0: -2.6, x1: 5.3, floor: 1.15, top: 3.85, hw: 1.27, livery: "liverySide26" },
    loader: "ramp", exhaust: "pipe",
  },
  reefer: {
    cab: "conventional", wheelR: 0.5, frontAxle: 6.6, rearAxles: [0], frontZ: 1.03, rearZ: 0.92,
    cabBack: 5.45, cabFront: 7.25, noseFront: 8.6, cabFloor: 1.05, cabTop: 2.9, hoodTop: 1.8, frameTop: 0.95, cabHW: 1.2,
    doorLen: 1.15, cargo: { kind: "box", x0: -2.6, x1: 5.3, floor: 1.15, top: 3.85, hw: 1.27, livery: "liverySide26" },
    reefer: true, loader: "liftgate", exhaust: "pipe",
  },
  flatbed: {
    cab: "conventional", wheelR: 0.5, frontAxle: 6.6, rearAxles: [0], frontZ: 1.03, rearZ: 0.92,
    cabBack: 5.45, cabFront: 7.25, noseFront: 8.6, cabFloor: 1.05, cabTop: 2.9, hoodTop: 1.8, frameTop: 0.95, cabHW: 1.2,
    doorLen: 1.15, cargo: { kind: "flatbed", x0: -2.6, x1: 5.25, floor: 1.3, top: 1.3, hw: 1.27, livery: "liverySide26" },
    loader: "none", exhaust: "pipe",
  },
  tractor: {
    cab: "daycab", wheelR: 0.5, frontAxle: 4.9, rearAxles: [-0.65, 0.65], frontZ: 1.05, rearZ: 0.92,
    cabBack: 2.6, cabFront: 4.6, noseFront: 6.4, cabFloor: 1.15, cabTop: 3.05, hoodTop: 1.9, frameTop: 1.05, cabHW: 1.22,
    doorLen: 1.15, cargo: null, fifthWheel: FIFTH_WHEEL, loader: "none", exhaust: "stack",
  },
};

// A dry van, its box 13.2 m long, in its own frame: origin at the kingpin, extending to -x. It is a
// city trailer, shorter than a 53 ft one. Its axles are 10 m behind the kingpin, so it clears a square
// corner on a wide right (docs/long-day-cities.md, "Tractor-trailers' turns").
export const TRAILER = { front: 1.2, rear: -12.0, floor: 1.25, top: 4.1, hw: 1.3, axles: [-9.4, -10.65], rearZ: 0.95, wheelR: 0.5, kingpinToAxles: KINGPIN_TO_AXLES };
// How far a trailer's swing door turns from shut to lying back along the side (rad).
export const LEAF_OPEN = 4.55;
// The height of its lock rods' handles over the road (m).
export const LEAF_HANDLE_Y = 1.42;
// The top of a trailer's underride guard, under its back (the crew steps on it climbing in).
export const UNDERRIDE_Y = 0.6;
// Length extents of a model along x from the rear axle (no instance needed): the nose, and the
// middle of the whole vehicle including a straight trailer (used to centre it on a kerb stop).
// `carriage`: in the Victorian city, where the truck is a carriage, the nose is its team's
// (TeamLayout reach).
export function truckExtents(m: TruckModel, carriage = false) {
  const s = SPECS[m];
  const front = s.noseFront + 0.05 + (carriage ? teamLayout(s).reach : 0);
  const rear = s.fifthWheel !== undefined ? s.fifthWheel + TRAILER.rear : s.cargo ? s.cargo.x0 - 0.1 : -1.4;
  // Where the driver stands to open the cab door and steps back to after shutting it: behind the
  // door's rear edge, clear of its swing (crew.ts climb); the cabDoorGround anchor.
  return { front, rear, center: (front + rear) / 2, doorX: s.cabFront - 0.07 - s.doorLen - 0.3, doorZ: -(s.cabHW + 0.45) };
}

// Loading geometry of a model in its rear-axle frame (x forward, z to the right), for the
// driver's chores (chores.ts): where the bed ends, its floor height and half-width, the loader,
// the walk-ramp's run on the ground, the cab door and the driver's seat.
export function truckLayout(m: TruckModel) {
  const s = SPECS[m], e = truckExtents(m), c = s.cargo;
  const trailer = s.fifthWheel !== undefined;
  const floor = trailer ? TRAILER.floor : c ? c.floor : 1.0;
  const rampLen = floor > 1 ? 3.6 : 3.0, pivotY = floor - 0.16;
  return {
    ...e, loader: s.loader, trailer, flatbed: c?.kind === "flatbed",
    bedRear: trailer ? s.fifthWheel! + TRAILER.rear : c ? c.x0 : e.rear,
    bedFront: trailer ? s.fifthWheel! + TRAILER.front : c ? c.x1 : e.rear,
    floor, hw: trailer ? TRAILER.hw : c ? c.hw : s.cabHW,
    doorTop: c && !trailer && c.kind === "box" ? c.top - 0.28 : floor,   // the roll-up door's bottom edge, fully open
    rampRun: Math.sqrt(rampLen * rampLen - pivotY * pivotY),
    cabFloor: s.cabFloor, cabHW: s.cabHW,
    seat: { x: s.cabFront - 1.445, y: s.cabFloor + 0.5, z: -0.55 },   // hips, seated (5 mm off the seat's faces: shared planes flicker)
  };
}
export type TruckLayout = ReturnType<typeof truckLayout>;
// How long a ship's tail is, from its hinge at the hold's floor: it shuts the hold up to its top (m; 0 on an open deck).
export const tailLong = (bed: { floor: number; top: number }) => bed.top - bed.floor;
// How far a ship's tail has turned about its hinge (rad), from upright, `petal` 0, to level, 0.5 and over.
export const petalTurn = (petal: number) => { const u = Math.min(1, Math.max(0, petal * 2)); return Math.PI / 2 * u * u * (3 - 2 * u); };
// How far out from its hinge the middle of its opening is (m), `iris` of the way from a plain leaf `long` metres long to
// the ring round a tube whose axis is `axis` out.
export const irisOut = (long: number, axis: number, iris: number) => { const mid = Math.min(axis, 0.63 * long); return mid + (axis - mid) * iris; };
// A model's layout as a ship. One with a lift gate as a truck has its tail's ramp instead, and the ramp of each that
// has a hold is its tail, which does not stretch: its run is what a tail of that length covers from the hold's floor to the deck.
export function shipLayout(m: TruckModel): TruckLayout {
  const L = truckLayout(m), bed = L.trailer ? TRAILER : SPECS[m].cargo, long = bed ? tailLong(bed) : 0;
  return { ...L, loader: L.loader === "liftgate" ? "ramp" : L.loader, rampRun: long > L.floor ? Math.sqrt(long * long - L.floor * L.floor) : L.rampRun };
}
// The lift gate's platform, from the bed's back to its outer end when out (m): deep enough for the
// driver and a loaded hand truck ahead of them (a penguin's crate on it too) to ride it together.
// Its last GATE_FLAP is a flip-over end, hinged to the deck and folded under it when stowed, so the
// deck that slides in under the floor stays clear of the mudflaps behind the rear wheels; out, the
// deck stops GATE_GAP short of the body, clear of the tail lamps and the sill.
export const GATE_LEN = 2.4, GATE_FLAP = 0.5, GATE_GAP = 0.075;
// Its controls, a box on the outside of each rear post: how far up its middle is, and how far it
// stands out (m).
export const GATE_CTL_Y = 1.4, GATE_CTL_OUT = 0.05;
// A horse's size, in its frame: its length from rump to nose (behind and ahead of the origin), its
// withers' height and its width over the barrel; HITCH is where traces attach on its shoulder.
// RUMP is how far behind the origin its buttocks are (its tail hangs on to `back`).
export const HORSE = { back: 1.45, front: 0.95, withers: 1.62, width: 0.62, hitch: [0.1, 1.15] as const, rump: 1.38 };
// How far past the truck's nose its team may reach with no change to the nose (m): about what the
// stop-short checks leave clear ahead of it anyway.
export const TEAM_SLACK = 0.3;
// A model's carriage: where its dashboard stands (the floor ends there, and the horses stand ahead),
// the front axle the team turns about, each horse's withers (x, z) in the truck's frame and its
// scale, whether it is a pair on a pole, the tips of its shafts or pole in the team's frame (x from
// the front axle), how far the team reaches past the nose (0 within TEAM_SLACK), and the spoked
// wheels' radii as shares of the truck's (a trailer's are sized in truck.ts poseSpokes).
export interface TeamLayout {
  dash: number; pivot: number; horses: [number, number][]; scale: number; pole: boolean;
  rear: [number, number]; tip: [number, number]; reach: number; front: number; back: number;
}
const TEAM_LAYOUTS = new Map<TruckSpec, TeamLayout>();
export function teamLayout(s: TruckSpec): TeamLayout {
  let L = TEAM_LAYOUTS.get(s);
  if (L) return L;
  // (One horse draws the small van; a body over 6 m long, as a 26 ft box or deck is, or a
  // pantechnicon, takes a pair, as a carrier worked a load of more than about two tons.)
  const pole = !s.cargo || s.cargo.x1 - s.cargo.x0 > 6, scale = 0.9, front = 0.82;
  // (A van's or dray's hind wheels stand as high as its floor allows: 3 ft 7 in under a 26 ft van,
  // 4 ft under the dray.)
  const back = s.cargo ? Math.max(1, (s.cargo.floor - 0.05) / (2 * s.wheelR)) : 1;
  // (The dashboard stands far enough ahead of the seat for the coachman's feet and the climb's
  // footholds (crewmotion.ts cabSpots), behind the door's front, so the climb's grab handles stay.)
  const dash = s.cabFront - 0.5;
  // (The team stands between the front wheels' tracks, a pair as well as a single horse, since it
  // turns with them. A pair's rumps are just ahead of the front axle, with the splinter bar on the
  // forecarriage behind them: standing any further on, its noses reach past a tractor's by over a
  // metre, and the truck stood minutes beside traffic at junctions.)
  const rump = pole ? Math.max(dash + 0.08, s.frontAxle + 0.1) : dash + 0.08;
  const wx = rump + HORSE.rump * scale, nose = wx + HORSE.front * scale;
  const over = nose - (s.noseFront + 0.05), reach = over > TEAM_SLACK ? Math.ceil(over * 20) / 20 : 0;
  const pivot = s.frontAxle;
  const horses: [number, number][] = pole ? [[wx, -0.4], [wx, 0.4]] : [[wx, 0]];
  const rear: [number, number] = [pole ? 0.02 : dash - 0.02 - pivot, pole ? 0.72 : 0.9];
  const tip: [number, number] = pole ? [wx + 0.62 * scale - pivot, 1.02 * scale] : [wx + 0.42 * scale - pivot, 1.15 * scale + 0.04];
  L = { dash, pivot, horses, scale, pole, rear, tip, reach, front, back };
  TEAM_LAYOUTS.set(s, L);
  return L;
}
// Where the driver stands on the road to shut the cab's door, out of its swing.
export const cabShut = (L: TruckLayout): [number, number, number] => [L.doorX + 0.2, 0, L.doorZ - 0.23];
