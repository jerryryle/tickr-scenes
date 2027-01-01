// Camera director (concept doc, "Camera behaviors"). The journey's state decides the beat:
//   drive    in a flown town, one follow behind the ship, which moves aside for tubes, decks and
//            towers (dodgeStep). On the road in town: follow car, high follow, lead car, side tracking; each setup
//            runs 12-40 s and the camera glides from one to the next (no cut)
//   country  the same coverage out of town, with a rising aerial reveal for the landscape; it
//            carries on through the gates without a cut
//   roadside one of three shots from beside the road:
//            - a sign, at an angle, framed so it can be read with the road running on past it, cut to
//              as the truck is about to drive by it (a roadside attraction's sign with the attraction
//              behind it)
//            - a roadside attraction, from across the road, locked off, the truck driving by in front
//              of it, after its sign's shot if the truck comes the way the sign faces
//            - a set piece (country.ts): the level crossing from across the tracks, so the train
//              passes between camera and waiting truck
//            They come at most once every ROADSIDE_GAP seconds, except that an attraction, its sign
//            and a set piece the truck stops at are always filmed
//   arrive   (half the dock stops) into the cab: back through the windshield, or the passenger seat
//   curb     in a flown town, one camera for the whole stop (townPlan): it opens on the name over the
//            door as the ship comes into the frame, widens as the ship nears its stop, and stays
//            for the work and until the ship has left. Elsewhere, with a name sign: from up the street, opening on the sign and the kerb where the
//            truck stops, cut to as it drives in, then zooming out with it; else across the street,
//            panning with the truck
//   backup   from the yard, panning with the truck as it backs in, settling on the bay with the
//            facility's name readable over it
//   load     the camera that filmed the truck in stays for the whole stop, easing in closer and
//            panning with the driver; if it can't see the work, one cut to the angle that can. A
//            long load cuts once more, half way, if it has no close-up. Most stops have one
//            close-up of the cargo, on one trip of the crew's (closeUp): cut to, moved in to or zoomed in
//            on, always followed by a move back out to the stop's shot.
//   swap     one shot over the driver's shoulder from the old cab to the new one
//   jam      held up in the street a while (a gridlock: journey.ts JAM_HONK), one shot locked off
//            out ahead of the cab, up over the street, looking back at its front: its horn, held
//            till it is on its way again (or the clowns come)
//   climb    in a flown town (flight.ts), one shot of a climb or dive from a fixed spot by its
//            route, zooming to hold the truck at one size as it comes up or goes down past the streets
//   clowns   held for good, the clowns come to carry off what holds it (clowns.ts), one shot locked off
//   depart   the stop's camera watches the truck pull away, then glides off with it into the follow
//
// So a cut means something changed: the truck reaches its stop, goes into the cab, passes a set
// piece, is stuck in a jam. Everything else is one continuous camera.
//
// Every shot is authored: a camera position and what it frames, worked out exactly from the
// truck, its route or a fixed spot each frame, so a shot is either locked off, panning with its
// subject, or making one deliberate move (eased in and out over a set time). Nothing chases a
// target on springs, so the camera never drifts on its own. The only springs are an operator's pan
// (a fixed camera following the driver) and the smoothed heading that truck-relative rigs turn
// with. Shots that ride along the road are placed on the route itself (Path, CountryRoad), so they
// stay over the street and round its corners like a camera car.
//
// Every frame is composed: the subject's screen position (`sx`, `sy`) and the lens (`fov`) are part
// of the shot, so the truck is big in the 3:1 frame, with room ahead of it. The coverage keeps to the
// truck's left (street) side, so its direction of travel reads the same throughout.
//
// Variants for a stop's beats come from a hash of the stop count (never the previous stop's for the
// same beat); the road coverage from a hash of a running shot count. All of it is state the preview
// snapshots (save/load), so a scrubbed journey frames every moment the same way.
import * as THREE from "three@0.187.0";
import { hash2, hash3 } from "./rng.ts";
import type { CargoNow, Crew } from "./crew.ts";
import { flyAt } from "./crewfly.ts";
import { surrealLean, surrealStopView } from "./city-surreal/surreal-camera.ts";
import type { StopView } from "./city-surreal/surreal-camera.ts";
import { oddShot } from "./city-surreal/surreal-stops.ts";
import { OCCLUSION } from "./occlusion.ts";
import type { OccluderBox } from "./occlusion.ts";
import { loadFields, saveFields } from "./snap.ts";
import { Truck } from "./truck.ts";
import { truckExtents, truckLayout } from "./truckspec.ts";
import { craneAt } from "./crewcrane.ts";
import { bargeAt, bargeView, padSwapAt } from "./crewbarge.ts";
import type { TruckModel } from "./truckspec.ts";
import { CARGO_BY_ID } from "./cargo.ts";
import type { Path, Pose } from "./route.ts";
import type { Steps } from "./slices.ts";
import { ANTICS, HOVER, deckAcross, hullOnPath, stillHull, townMiddle } from "./flight.ts";
import { CountryRoad, CUT_RUN, ONRAMP_SHOT, pieceSigns, TWO_WAY_SIGNS } from "./country.ts";
import { FW_BELOW, FW_OFF_D } from "./freewaygeom.ts";
import type { RoadSign } from "./country.ts";
import { NAME_BOARD } from "./city-scifi/name-boards.ts";
import { bladeSignA } from "./citykit.ts";
import { hasSign, siteLayout, worksAnchor } from "./facilities.ts";
import { JAM_SHOT, Journey, SWAP_RAMP } from "./journey.ts";
import { DWELL } from "./sim.ts";
import type { DockPlan } from "./journey.ts";
import { TUBE } from "./chores.ts";
import type { Chore } from "./chores.ts";
import { CURB_H } from "./grid.ts";

type Beat = "drive" | "arrive" | "curb" | "backup" | "load" | "swap" | "depart" | "country" | "roadside" | "jam" | "clowns" | "works" | "climb";

interface Shot {
  pos: THREE.Vector3;
  look: THREE.Vector3;             // what is framed...
  sx?: number; sy?: number;        // ...and where on screen (-1..1, right and up), for lead room
  yaw?: number; pitch?: number;    // an explicit orientation instead (straight down)
  fov?: number;                    // vertical lens, degrees
  cut?: boolean; cutaway?: boolean;
  pan?: number;                    // an operator's pan towards the framing (spring omega); 0: exact
}

interface DirectorInput {
  journey: Journey;
  truck: Truck;              // the truck the journey drives
  other: Truck | null;       // the spare (before a swap's hand-over) or the parked old truck
  cargo?: readonly CargoNow[]; // the loads on the move (Crew.cargo)
  way?: Crew["wayAt"];         // where the driver will be on foot
  fork?: Crew["forkAt"];       // where the forklift's load will be
  driver?: THREE.Vector3 | null;   // the driver's chest while out of the seat
  dt: number;
}

const FOV = 38;
const ARRIVE_DIST = 45, CURB_DIST = 13, DEPART_LEN = 12;
// Lettering is readable on the 128-row panel at about this many rows high: a shot that is there to
// show a sign keeps its frame tight enough for that.
const READ_ROWS = 20;   // (of the sign board: its letters are about half of it)
const READ_SIGN_TOP = 8;   // m over the ground: a dock's sign lower than this is framed at READ_ROWS (the printing works' and the knitting works' are higher)
// A road sign is filmed from beside the road short of it, at an angle, framed so it reads with
// the truck's lane at the sign and the road on past it in shot: a shot of the truck going by the
// sign, never of the sign alone. The cut comes as the truck is at most SIGN_LEAD seconds from the
// sign, and the shot holds until its tail is SIGN_PAST metres beyond it.
const SIGN_LEAD = 1.8, SIGN_PAST = 14;
// (With the road in the frame too, the board may read a little smaller than READ_ROWS.)
const SIGN_READ_ROWS = 14;
// At a kerb stop with a name sign, the stop's shot opens on the sign where it reads with the kerb
// the truck stops at in frame (else the shot across the street), cut to when the truck is
// CURB_SIGN_LEAD seconds at most from driving into that frame (looked for from CURB_SIGN_DIST out),
// and holds there CURB_SIGN_HOLD before zooming out.
const CURB_SIGN_DIST = 45, CURB_SIGN_LEAD = 1.8, CURB_SIGN_HOLD = 2.8, CURB_SIGN_ZOOM = 3.4;
// A roadside attraction is filmed with the truck driving by it, every time (planPass): from across
// the road, locked off, the lens fitted to the attraction and the stretch of lane the truck is
// filmed on. PASS_CAMS lists the spots tried: metres on from the attraction's middle along the
// road, out from the centre line on the far side, and up over the road. The stretch runs from
// PASS_FROM short of the attraction's middle to the furthest of PASS_TO past it that fits. The
// attraction's middle is ATT_S along its piece and ATT_N out (countryworld.ts).
const ATT_S = 50, ATT_N = 40;
const PASS_FROM = -32, PASS_TO = [60, 48, 36, 24, 12];
const PASS_LEAD = 78;        // m short of the attraction's middle the shot may begin, where no sign's shot comes first
const PASS_MAX_FOV = 36, PASS_ATT_ROWS = 30, PASS_TRUCK_ROWS = 14;   // (the lens's widest; rows 10 m of the attraction and the truck far off take up at least)
const PASS_CAMS = [80, 66, 54, 42, 30, -40, -52, -66].flatMap((s) => [10, 15, 21].flatMap((n) => [3, 5, 8].map((y) => [s, n, y] as const)));
const LOAD_VARIANTS = ["side", "rear"] as const;
// A kerb stop in a flown town has one camera, across the street from the facility's door (townStop). It is cut to as the
// ship's nose comes into its first frame, which is the name over the door and the door. It widens as the ship draws up to take in the
// ship's tail, holds that for the whole of the work, and watches the ship leave. TOWN_CAMS has the places tried: metres on from the door, or from the ship's tail if that is further back, along
// the ship's way, metres left of that way, and metres over the deck.
const TOWN_FROM = 45, TOWN_READ = 16;   // (TOWN_FROM: m before the stop it is planned at. TOWN_READ: the least rows for a name board in the first frame.)
const TOWN_CAMS = [-4, -7, -1, -10, 3, 7, -14].flatMap((a) => [11, 13, 9, 15, 6.5].flatMap((l) => [5.4, 6.8, 4.2, 8.5].map((y) => [a, l, y] as const)));
const TOWN_WORK = 8.5;   // m: how tall a frame follows the work at a stop too tall for one frame, by tube or crane
const TOWN_GONE = 15;    // m: how far the ship flies off from a stop before the camera sets off after it
const DOCK_VARIANTS = ["dock", "side"] as const;   // backed into a dock: the bay from the yard, or the truck's street side
const LOAD_ALT_AFTER = 45;   // a load longer than this (s) gets one cut to a second angle, half way
// Other masters on the work, for when the usual ones look through too much (occlusion.ts), with how
// much less they are liked: high over the street side, from ahead of the cab, the truck's other side.
const LOAD_EXTRA: [string, number][] = [["high", 0.08], ["front", 0.1], ["right", 0.12]];
// A load angle's camera keeps this far from anything mapped as tall (occlusion.ts), so no wall,
// tree or pole close to the lens fills the frame.
const LOAD_CLEARANCE = 3.5;
// The kerb shot across the street keeps this far from anything tall, trying these ways along the pavement (m).
const CURB_CLEAR = 1.2, CURB_ALONG = [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6];
// A stop's close-up of the cargo is one of these, never the last stop's: a camera cut to that goes along beside the load, one cut to
// that the load is carried past, the stop's own camera moving in, or its lens closing in, or none. (Humorous cargo always has one.)
// The stop picks one of the crew's trips for it. It holds CLOSE_HOLD s (at least, and at most) for the load to be made out, and
// moves back out to the stop's shot. It starts only where the load will be in plain sight for the whole of that, with CLOSE_LEFT s
// of its way still to go: a carry too short for it, or too hidden, has none. A stop at a dock, whose
// loads are soon inside, has none of them. At DOCK_NEAR of those the camera moves slowly in to the truck's rear instead, from
// beside it, while the driver walks there from the cab (as long as that takes, within DOCK_IN s). It stays for one whole trip
// with a load and moves back out over DOCK_OUT s, for the rest. DOCK_CAMS has the places tried: metres back
// from the truck's rear, up, and across, on the side that the stop's shot is on.
const ABOVE = new THREE.Vector3(0, 1, 0);
const CLOSE_UPS = ["beside", "none", "move", "past", "zoom"] as const;
type CloseUp = (typeof CLOSE_UPS)[number] | "dock";
const DOCK_NEAR = 0.5, DOCK_IN = [6, 14] as const, DOCK_OUT = 8, DOCK_TALL = 3.9;
const DOCK_CAMS = [6, 7.5].flatMap((z) => [0.4, -1, -2.5, -4].map((x) => [x, 2.5, z] as const));
const CLOSE_HOLD = [3.2, 4.4] as const, CLOSE_LEFT = 1.5, CLOSE_IN = 2.4, CLOSE_OUT = 3;
// Its places: degrees round the load from the way it goes, and metres over the load's middle, in the order tried from one the stop picks.
const CLOSE_AZ = [40, -40, 70, -70, 95, -95, 15, -15], CLOSE_UP = [0.45, 1.1, 0.8];
const CLOSE_STEP = 0.6, CLOSE_CLEAR = 0.9, CLOSE_HID = 0.12;   // (m it keeps from anything tall; and the most of the view to the load that may be blocked: occlusion.ts)
const CLOSE_BACK = -0.3;   // the least cosine between the way from the carrier to the load and the way from the load to the camera: further round, their back hides it
const ARRIVE_VARIANTS = ["dive", "passenger"] as const;
const ARRIVE_SHARE = 1 / 2;
// The knitting works' arrival shot is taken from this far out (m along the way), and its spots lie across the
// street in the works' frame ([a, n, y], whimsy-landmark-knitting-works.ts: a along its frontage, n in from the pavement); it uses
// the first clear of buildings with a clear look at the works.
const WORKS_DIST = 75, WORKS_FOV = 48;
const WORKS_SPOTS: [number, number, number][] = [[34, -20, 9], [30, -26, 14], [24, -16, 6], [40, -30, 20]];
const BREWERY_SPOTS: [number, number, number][] = [[36, -18, 8], [39, -15, 7], [32, -20, 10], [41, -13, 6]];   // (the brewery's, looking up at its height)
const ROADSIDE_GAP = 20;        // seconds between set-piece shots by the road, at least
const ROADSIDE_MIN = 6;         // ...and only one that will be on screen this long
const SWING_LAT = 10.5;         // m: how far to the truck's side a glide may swing where the houses stand close to the street
const TURN_CLEAR = 36;          // m: how far past a corner the truck is before a glide may begin, where one is held for it, so that the camera behind it is round it too
const GLIDE = 5;                // seconds a camera move from one road setup to the next takes
const ROAD_MOVING = 2;          // m/s: below this (standing, crawling) the road coverage doesn't change setup on the clock
// The high camera rides HIGH_BACK m behind the truck and HIGH_UP m up, HIGH_LAT m across from it, and
// side tracking in town TRACK_LAT m across (a negative distance is to the truck's left). Neither is started where something hanging
// over the street would spoil it (hungAhead) within HUNG_S s of driving, taken at HUNG_V m/s at
// least, since the truck may be pulling away.
const MARVEL_NEAR = 110;   // m: how far ahead of a marvel the camera is behind the truck and over it (time enough for a glide there)
const HIGH_BACK = 11, HIGH_LAT = -3.5, HIGH_UP = 13, TRACK_LAT = -11.5, HUNG_S = 12, HUNG_V = 8;
// The surreal town's streets have one follow ("stroll"), behind the truck and over it, with the truck low in the frame and the fronts and roofs of the street over it. It leans to the impossible buildings
// (city-surreal/surreal-camera.ts), which moves the truck STROLL_LEAN of the way to the frame's edge. [m back, m to the truck's right, m up, lens, and where up the frame the truck is]
const STROLL_RIG = [11.5, -1.8, 4.2, 46, -0.46] as const, STROLL_LEAN = 0.42;
const DEPART_HOLD = 3;          // seconds the stop's camera watches the truck pull away before moving off with it
// A jam (journey.ts jamT): the shot of it is cut to once the truck has stood held JAM_SHOT s
// (before it honks, at JAM_HONK), set up JAM_AHEAD m on along its way from its nose, JAM_SIDE m to
// its left (the street side, as the coverage keeps to), JAM_UP m up, and held till it has gone
// JAM_OFF m on again, before it comes up to the camera; then the road coverage glides on from it.
const JAM_AHEAD = 18, JAM_SIDE = 5, JAM_UP = 6, JAM_OFF = 6;
// The clowns' rescue (clowns.ts focus): from CLOWN_AHEAD m on from what they came for, the way they
// take it off, CLOWN_CAM_SIDE m to the other side of it from their way (the street), CLOWN_UP m up,
// looking back at it and the truck's front behind it; they run into the frame past the camera, lift
// it, and carry it off out of the frame past the camera again. Held till they are well off with it.
const CLOWN_AHEAD = 12, CLOWN_CAM_SIDE = 5, CLOWN_UP = 7, CLOWN_FOV = 46;   // (up over the signals' arms, 6.2 m, and their heads)
// (Where else, should that be in or behind a building: [on along their way, aside, up], in order.)
const CLOWN_SPOTS: [number, number, number][] = [[CLOWN_AHEAD, CLOWN_CAM_SIDE, CLOWN_UP], [9, 4, 7.5], [CLOWN_AHEAD, 2, 9], [16, CLOWN_CAM_SIDE, 9], [6, 9, 8]];
const CLOWN_NEAR = 7;   // m: the truck's nose this near the camera along their way (going on, freed), what they came for up over their heads, the shot ends
// In a flown town the road coverage stands further off (airRig), so the truck is whole with the drop
// under it. [m back from the truck's middle, m to its right, m up from the route there, lens, and how
// far off the frame's middle it goes to let the town in beside it, seen from its edge or outside it]. The
// follow draws in by AIR_TURN of its way behind it through a corner, whose towers it would look through.
const AIR = { chase: [-17.5, -3, 4.2, 36, 0.4], high: [-21, -4, 7, 40, 0.25], lead: [18, -3.4, 3, 36, 0.25], track: [1.5, -9.2, 1.2, 52, 0.12] } as const;
const AIR_SY: Partial<Record<RoadShot, number>> = { chase: -0.12, high: -0.32 };   // (where up the frame the truck goes from behind: low, with the horizon in the upper third)
// Over the town the follow is one shot for the whole flight. Where a tube, a deck or a tower would come between it and the ship, or against
// it, within AIR_LOOK s, it moves to the first of these that stays clear: [share of its way back, m up].
const AIR_DODGE: [number, number][] = [[1, 4.2], [1, 6.4], [1, 2.2], [0.8, 4.2], [0.8, 2], [0.62, 3.6], [0.62, 1.8], [0.62, 6], [0.45, 2.8]];
const AIR_LOOK = 2.2, AIR_EASE = 2.2;   // s; and how fast it moves there (spring omega)
const WALL_NEAR = 8, WALL_COLS = [-0.83, -0.5, -0.17, 0.17, 0.5, 0.83];   // m, and across the frame: no wall is so near in more than one of these
const AIR_TURN = 0.3, AIR_CLEAR = 1.2, AIR_HIDDEN = 0.45;   // (m a camera keeps from decks, towers and tubes there, and how much may stand before the truck: a lamp post, and no more)
const AIR_SOON = 2.5;                      // s: a climb's shot is held till the stop's, where that comes this soon after
const TOWN_OUT = 130, TOWN_FAR = 230;   // m: from its last block to the gate, and how far out the town comes into view
// A climb's shot: CLIMB_HALF m of the route each way from the climb's middle, CLIMB_TALL m of frame at the truck.
// (After a stop its shot follows the stop's own, once the ship is TOWN_GONE m off, where it is due within CLIMB_SOON m.)
const CLIMB_HALF = 48, CLIMB_TALL = 10.5, CLIMB_MIN = 45, CLIMB_SOON = 45, CLIMB_AHEAD = 60, CLIMB_PIECES = 3;
// The truck is never farther than CLIMB_FAR m from that shot: the town is built round the truck, so a camera left farther behind sees the haze close in.
const CLIMB_FAR = 65;
interface ClimbShot { pos: THREE.Vector3; from: number; to: number }
// The road coverage, and how long each setup runs (seconds, min and max).
type RoadShot = "chase" | "high" | "lead" | "track" | "aerial" | "stroll";
const ROAD_LEN: Record<RoadShot, [number, number]> = {
  chase: [25, 40], high: [20, 30], lead: [14, 20], track: [12, 18], aerial: [16, 16], stroll: [60, 60],
};

const smoother = (x: number) => { const t = THREE.MathUtils.clamp(x, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };

// Exact critically damped spring step (stable for any dt).
function springStep(x: number, v: number, target: number, omega: number, dt: number): [number, number] {
  const c1 = x - target, c2 = v + omega * c1, e = Math.exp(-omega * dt);
  return [target + (c1 + c2 * dt) * e, (c2 - omega * (c1 + c2 * dt)) * e];
}
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// Where the driver is during a swap's exit, walk and enter phases: stepping down at the old
// cab door, walking forward along the street side to the new truck's door, climbing in. Shared
// with the driver animation (phase 6).
export function swapWalkPoint(journey: Journey, oldTruck: Truck, newTruck: Truck, out: THREE.Vector3): THREE.Vector3 {
  if (journey.plan.flown) return padSwapAt(journey.dwellPhase(), oldTruck, newTruck, out);   // (on the pad, crewbarge.ts)
  const a = oldTruck.anchors.cabDoorGround.getWorldPosition(new THREE.Vector3());
  const b = newTruck.anchors.cabDoorGround.getWorldPosition(new THREE.Vector3());
  const ph = journey.dwellPhase();
  if (ph.phase === "park" || ph.phase === "exit") return out.copy(a);
  if (ph.phase !== "walk") return out.copy(b);
  const u = swapWalkU(ph.t, ph.len);
  return swapClear(out.copy(a).lerp(b, u), oldTruck, newTruck, u);
}
// How far along a truck change's walk the driver is (0..1), `t` seconds into a walk of `len`:
// speeding up to a steady walk over SWAP_RAMP seconds and slowing to a stop over the last
// SWAP_RAMP, arriving at the new door as the walk ends (the climb in starts from there).
export function swapWalkU(t: number, len: number): number {
  const R = Math.min(SWAP_RAMP, len / 2), v = 1 / Math.max(1e-3, len - R);
  t = THREE.MathUtils.clamp(t, 0, len);
  if (t < R) return v * t * t / (2 * R);
  if (t > len - R) { const r = len - t; return 1 - v * r * r / (2 * R); }
  return v * (t - R / 2);
}
// The walk's speed then, as a fraction of its steady pace (for the stride).
export function swapWalkPace(t: number, len: number): number {
  const R = Math.min(SWAP_RAMP, len / 2);
  return THREE.MathUtils.clamp(Math.min(t, len - t) / Math.max(1e-3, R), 0, 1);
}
// A walk `u` of the way from one truck's cab door to the other's (world space, `out`), pushed out
// along the street side clear of the wider truck's body (a tractor's trailer the widest),
// stepping out from the one door and back in to the other. (Also the country truck stop's, crew.ts.)
export function swapClear(out: THREE.Vector3, oldTruck: Truck, newTruck: Truck, u: number): THREE.Vector3 {
  const h = oldTruck.heading, rx = Math.sin(h), rz = Math.cos(h), p = oldTruck.root.position;
  const hw = Math.max(truckLayout(oldTruck.model).hw, truckLayout(newTruck.model).hw);
  const lat = (out.x - p.x) * rx + (out.z - p.z) * rz, clear = -(hw + 0.45), k = THREE.MathUtils.smoothstep(Math.min(u, 1 - u), 0, 0.15);
  if (lat > clear) { const d = (clear - lat) * k; out.x += rx * d; out.z += rz * d; }
  return out;
}

type DirectorSave = { f: Record<string, unknown>; p: THREE.Vector3; q: THREE.Quaternion; fov: number };
export class Director {
  readonly cam: THREE.PerspectiveCamera;
  beat: Beat = "drive";
  beatTime = 0;
  private beatStart = 0;
  variant = "chase";
  interior = false;
  cutaway = true;
  private pos = new THREE.Vector3();
  private yaw = 0; private yawV = 0; private pitch = -0.4; private pitchV = 0;
  private started = false;
  avoidBuildings: ((pos: THREE.Vector3, truck: THREE.Vector3, rise: boolean) => boolean) | null = null;   // main: keeps a camera out of buildings
  // main: keeps the camera out of the ground, inside a tunnel's bore, under a deck. `from` is where
  // the camera stood last frame, `dt` the frame's length, `cut` true where the shot cuts.
  confine: ((pos: THREE.Vector3, from: THREE.Vector3, dt: number, cut: boolean) => void) | null = null;
  // main: the highest a camera at (x, z) may stand under a freeway's deck there, with the truck below
  // the deck too; null with no deck there, or the truck up on it.
  underDeck: ((x: number, z: number) => number | null) | null = null;
  // The truck's heading, smoothed, for rigs that turn with the truck (a corner is a turn, not a jolt).
  private refYaw = 0; private refYawV = 0;
  private anchorPos = new THREE.Vector3(); private anchorLook = new THREE.Vector3(); private anchorH = 0;
  // The stop's close-up of the cargo (closeUp): its kind and trip, when it began and when it began to move out (-1 before),
  // how close the camera is (0 the stop's shot, 1 the close-up), and its aim, how fast that moves, and its camera from the aim, or in the world.
  private close: CloseUp = "none"; private closeTrip = 0; private closeOn = -1; private closeOff = -1; private closeW = 0; private closeW0 = 1; private closeHold = 3; private closeTall = 2; private closeTry = 0;
  private closeNow = new THREE.Vector3(); private closeFrom = new THREE.Vector3(); private closeAt = new THREE.Vector3(); private closeV = new THREE.Vector3(); private closeCam = new THREE.Vector3();
  private skipSign = -1; private skipPiece = -1; private roadsideEnd = -1e9;   // (skipSign, skipPiece: the sign and the set piece last passed over, each kept passed over while it is ahead)
  // A road sign being filmed (its piece and sign), and the lens; a kerb stop's name sign.
  private signPiece = -1; private signIdx = 0; private eventFov = FOV;
  private signPos = new THREE.Vector3(); private signLook = new THREE.Vector3(); private signFov = FOV;   // (planSign's)
  private passPiece = -1; private passEnd = 0; private skipPass = -1;   // (the attraction being filmed, where along the road the truck's middle leaves its shot, and the one passed over)
  private departHold = true;   // (false when a start or a seek lands in a depart: there is no stop's camera to hold)
  private curbSign = false; private curbSignPos = new THREE.Vector3(); private curbTele = FOV;
  // (curbPlan's, for the stop `curbKey`: the camera, the settled aim, and where along the path the
  // truck's front is when it comes into the sign's frame.)
  private curbKey = -1; private curbOk = false; private curbCam = new THREE.Vector3(); private curbAim = new THREE.Vector3(); private curbEnter = 0;
  private curbOpen = new THREE.Vector3();   // (the opening frame's aim)
  private backLook = new THREE.Vector3(); private backFov = FOV; private backDocked = new THREE.Vector3();
  private time = 0;
  private feature: ReturnType<CountryRoad["featureShot"]> = null; private featureKey = -1; private pendingKey = -1;
  private atDock = false; private lastBeat: Beat = "drive";
  // The road coverage: the running setup, when it started, how long it runs and how many there
  // have been; and the glide into it from where the camera was (offsets from the truck's centre
  // in the smoothed heading's frame, so the move travels with the truck).
  private road: RoadShot | "" = "";
  private roadStart = 0; private roadLen = 0; private roadCount = 0;
  private blendLen = 0; private blendStart = 0; private blendPos = new THREE.Vector3(); private blendLook = new THREE.Vector3();
  private camRel = new THREE.Vector3(); private lookRel = new THREE.Vector3();   // (the camera's own offsets on the last tick, and those of a point 14 m ahead of it: keepRel)
  private lastRig = new THREE.Vector3(); private haveRig = false; private blendA1 = 0;   // the rig's last target, relative to the truck
  // The load coverage's current setup and its spot (a cut when it changes).
  private byLock = false;   // (at an airlock)
  private loadShot = ""; private loadPos = new THREE.Vector3(); private loadLook = new THREE.Vector3();
  // A flown town's stop (townStop): its camera, its first frame and its frame for the work, and how far along the way the ship is when it is cut to.
  private townKey = -1; private townOk = false; private townPos = new THREE.Vector3(); private townOpen = new THREE.Vector3(); private townLook = new THREE.Vector3();
  private townTele = FOV; private townFov = FOV; private townCut = 0; private townEnd = 0; private townTight = FOV; private townDoor = new THREE.Vector3();
  private dodge = 1; private dodgeV = 0; private dodgeUp = AIR.chase[2] as number; private dodgeUpV = 0;   // (where the follow is in AIR_DODGE's terms)
  private loadAlt = ""; private loadMaster = "side"; private loadAltDone = false; private loadSegChore = -1;
  private holdPos = new THREE.Vector3(); private pushPos = new THREE.Vector3(); private holdFov = FOV;
  private backSpot = new THREE.Vector3();
  private jamPos = new THREE.Vector3(); private jamLook = new THREE.Vector3();   // (the jam's shot)
  private worksPos = new THREE.Vector3(); private worksLook = new THREE.Vector3();   // (these hold the knitting works' or the steam brewery's shot)
  private climbKey = -1; private climbOk = false; private climbPos = new THREE.Vector3(); private climbFrom = 0; private climbTo = 0;   // (climbSteps')
  private clownPos = new THREE.Vector3(); private clownLook = new THREE.Vector3(); private clownId = -1; private clownH = 0; private clownDone = -1;   // (the clowns' shot, and the lot it was set up on)
  // The world moved by (dx, dz) under the camera (longday.ts: the next city takes over out on the
  // road): move with it, so nothing on screen changes.
  rebase(dx: number, dz: number) {
    for (const v of [this.closeAt, this.townPos, this.townOpen, this.townLook, this.townDoor, this.pos, this.anchorPos, this.anchorLook, this.signPos, this.signLook, this.loadPos, this.loadLook, this.backSpot, this.holdPos, this.pushPos, this.curbSignPos, this.curbCam, this.curbAim, this.curbOpen, this.backLook, this.backDocked, this.jamPos, this.jamLook, this.clownPos, this.clownLook, this.climbPos]) { v.x += dx; v.z += dz; }
  }
  // The director's whole state and the camera's (longday.ts: preview snapshots and part-ticks).
  // (`into`: an earlier save, filled again in place.)
  save(into?: DirectorSave): DirectorSave {
    const c = this.cam, s = into ?? { f: {}, p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 };
    s.f = saveFields(this, null, ["cam", "avoidBuildings", "confine", "underDeck", "seed", "climbPlanned", "viewPlanned"], s.f);
    s.p.copy(c.position); s.q.copy(c.quaternion); s.fov = c.fov;
    return s;
  }
  load(s: DirectorSave) {
    loadFields(this, s.f);
    this.cam.position.copy(s.p); this.cam.quaternion.copy(s.q);
    if (this.cam.fov !== s.fov) { this.cam.fov = s.fov; this.cam.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld();
  }
  // After a seek: cut straight to a fresh shot.
  reset() {
    this.started = false;
    this.beat = "drive"; this.beatTime = 0; this.featureKey = -1; this.closeOn = -1; this.closeW = 0;
    this.road = ""; this.loadShot = "";
  }
  // scratch
  private T = new THREE.Vector3(); private F = new THREE.Vector3(); private R = new THREE.Vector3();
  private v1 = new THREE.Vector3(); private v2 = new THREE.Vector3(); private v3 = new THREE.Vector3(); private v4 = new THREE.Vector3();
  private eye = new THREE.Vector3(); private peye = new THREE.Vector3(); private tab = new THREE.Vector3();
  private pose: Pose = { x: 0, z: 0, h: 0, k: 0 };

  constructor(cam: THREE.PerspectiveCamera, private seed: number) { this.cam = cam; }
  // The shots in town are chosen by the visit's job seed and index (visits.ts), so a visit is filmed
  // the same wherever in the journey it comes; the road's by the journey seed.
  private visitSeed = 0;

  // A variant for stop `stop`, never the same as the one the previous stop would get. A pure
  // function of the stop (no memory), so a scrubbed journey frames every moment the same way.
  private pick<T extends string>(beat: Beat, list: readonly T[], stop: number, salt = 0): T {
    const at = (k: number) => Math.floor(hash3(k, salt, beat.length * 31 + beat.charCodeAt(0), this.visitSeed, 0xca7) * list.length);
    let i = at(stop);
    if (list.length > 1 && list[i] === list[at(stop - 1)]) i = (i + 1) % list.length;
    return list[i];
  }
  // Seconds since the truck pulled away from its last stop (the depart beat), from the journey.
  private departed(j: Journey) {
    const st = j.st;
    return st.mode === "drive" && st.stopsDone > st.city * 1000 && st.modeTime < DEPART_LEN ? st.modeTime : 1e9;
  }
  // How far into `beat` the journey is, worked out from its state (after a seek lands mid-beat).
  private elapsedIn(beat: Beat, j: Journey) {
    const st = j.st;
    switch (beat) {
      case "load": case "swap": return Math.max(0, st.modeTime - DWELL.park);
      case "backup": return st.modeTime;
      case "jam": return Math.max(0, (st.jamT ?? 0) - JAM_SHOT);
      case "depart": return this.departed(j) < 1e8 ? this.departed(j) : 0;
      case "arrive": return j.path ? Math.max(0, (ARRIVE_DIST - (st.stopS - st.s)) / Math.max(st.v, 2)) : 0;
      case "curb": {
        if (j.plan.flown) return 0;
        if (this.curbPlan(j)) return st.mode === "dwell" ? CURB_SIGN_LEAD + 2 + st.modeTime : Math.max(0, CURB_SIGN_LEAD - this.curbLead(j));
        return st.mode === "dwell" ? CURB_DIST / 3 + st.modeTime : j.path ? Math.max(0, (CURB_DIST - (st.stopS - st.s)) / Math.max(st.v, 1.5)) : 0;
      }
      default: return 0;
    }
  }

  // ---- beat selection -------------------------------------------------------------------------
  private chooseBeat(inp: DirectorInput): Beat {
    const j = inp.journey, st = j.st, stop = st.stops[0];
    if (st.mode === "country" || st.mode === "inbound") {
      // A roadside attraction, once its sign's shot is over: the truck driving by it.
      const att = j.country && j.countryU >= 0 ? this.passAhead(j) : -1;
      if (att >= 0) { this.feature = null; this.signPiece = -1; this.passPiece = att; this.pendingKey = 900000 + att; return "roadside"; }
      this.passPiece = -1;
      // A sign the truck is about to pass: filmed going by it, so it can be read (see planSign).
      for (const sg of j.country && j.countryU >= 0 ? this.signsAhead(j) : []) {
        const id = 500000 + sg.piece * 10 + sg.idx + 1000 * Math.round(sg.sign.s);
        // (An attraction's is always filmed: it is the one of its road.)
        if (j.country!.pieces[sg.piece].kind !== "attraction" && id !== this.featureKey && id !== this.skipSign && (this.time - this.roadsideEnd < ROADSIDE_GAP || (this.road && this.time - this.roadStart < 6))) this.skipSign = id;
        // (A sign with nowhere to film it going by from is passed over.)
        if (id !== this.featureKey && id !== this.skipSign && !this.planSign(j, sg.piece, sg.sign)) this.skipSign = id;
        if (id !== this.skipSign) { if (this.beat !== "roadside" || id !== this.featureKey) { this.feature = null; this.signPiece = sg.piece; this.signIdx = sg.idx; this.pendingKey = id; } return "roadside"; }
      }
      // (A piece with a sign is filmed only by its sign's shot, which reads; except a truck stop
      // or an open weigh station, whose set piece is the stop: its sign's shot comes first.)
      const road = j.country, f0 = road && j.countryU >= 0 ? road.featureShot(j.countryS) : null;
      const f = f0 && road && (f0.key === ONRAMP_SHOT || road.pieces[f0.key]?.kind === "truckstop" || road.pieces[f0.key]?.open || road.pieces[f0.key]?.kind === "ferry" || road.pieces[f0.key]?.kind === "cattle" || !pieceSigns(road.pieces[f0.key]).length) ? f0 : null;
      // A set piece is a cut there and a cut back, so it has to be worth it: not within
      // ROADSIDE_GAP of the last one, and not while the road setup has only just started. (A piece
      // passed over stays passed over for its whole stretch.)
      // (Pieces are numbered per road: a piece is known by its number and where its camera stands.)
      const id = f ? f.key + 1000 * Math.round(f.cam[0]) : -1;
      // (A set piece the truck stops at, a level crossing or a truck stop, is the event of the
      // drive: always filmed.)
      const stopsThere = !!f && !!road && (f.key === ONRAMP_SHOT || road.stops.some((x) => Math.abs(x.s - f.look[0]) < 160));   // (or the way onto a freeway)
      if (f && id !== this.featureKey && id !== this.skipPiece && !stopsThere) {
        if (this.time - this.roadsideEnd < ROADSIDE_GAP || (this.road && this.time - this.roadStart < 8) || this.featureSeconds(j, f.key) < ROADSIDE_MIN) this.skipPiece = id;
      }
      if (f && id !== this.skipPiece) { if (this.beat !== "roadside" || id !== this.featureKey) { this.feature = f; this.pendingKey = id; } return "roadside"; }
      return "country";
    }
    // (The clowns come for what holds it: their rescue, from setting out to well off with it. A next
    // lot coming for something near the last: the same shot, else a new one on it.)
    const cf = j.life?.rescue?.() ?? null;
    // (Not once the truck, freed, comes on up to the camera.)
    // (Then on to the road coverage: not back to the jam's shot.)
    if (this.beat === "clowns" && this.clownId >= 0 && cf?.up && Math.abs(st.v) > 0.3) {
      const nose = this.ext(st.truck).front, nx = j.pose.x + Math.cos(j.pose.h) * nose, nz = j.pose.z - Math.sin(j.pose.h) * nose;
      if ((this.clownPos.x - nx) * Math.cos(this.clownH) - (this.clownPos.z - nz) * Math.sin(this.clownH) < CLOWN_NEAR) this.clownDone = this.clownId;
    }
    if (!st.jamT && !cf) this.clownDone = -1;   // (a new jam: its own shots; not while the lot just filmed is still about, off with theirs)
    const rolling = st.mode === "drive" || st.mode === "reverse", ended = this.clownDone >= 0 && this.clownDone === this.clownId;
    // (Between one lot and the next, the truck still held in the same jam: still the clowns' shot,
    // rather than back to the jam's and on to the clowns' again.)
    if (rolling && !cf && this.beat === "clowns" && this.clownId >= 0 && !ended && (st.jamT ?? 0) > 0 && (st.jamMoved ?? 0) < JAM_OFF + 6) return "clowns";
    if (rolling && cf && cf.id !== this.clownDone) {
      if (this.beat !== "clowns" || (cf.id !== this.clownId && Math.hypot(cf.x - this.clownLook.x, cf.z - this.clownLook.z) > 10)) this.clownId = -1;
      else if (cf.id !== this.clownId) this.clownId = cf.id;   // (the same shot kept for the next lot: theirs now, so it ends on them)
      return "clowns";
    }
    // (Till it has gone JAM_OFF m in all: stopping again behind the traffic after that, the road
    // coverage holds on it, rather than cutting back to a shot of it from a step on.
    // From the journey's own state, so a seek frames it the same.)
    if (st.mode === "drive" && !ended && (st.jamT ?? 0) > JAM_SHOT && (st.jamMoved ?? 0) < JAM_OFF) return "jam";
    if (st.mode === "reverse") return "backup";
    if (st.mode === "dwell") {
      // Closing a tractor-trailer's swing doors just out of the bay (journey.ts doorDwell): filmed
      // as a load. (The stop ahead, which the arrival beats here frame, is still a drive away.)
      if (st.doors === "close") return "load";
      // Parking: still the shot that brought the truck in (backing into a dock, or the kerb).
      if (j.dwellPhase().phase === "park" && stop?.site) return j.isDockStop(stop) ? "backup" : "curb";
      return stop?.kind === "swap" ? "swap" : "load";
    }
    if (this.climbing(j) || (this.beat === "climb" && this.started && this.climbPos.distanceTo(inp.truck.root.position) < CLIMB_FAR && this.stopSoon(j, AIR_SOON) && !this.stopSoon(j, 0))) return "climb";
    if (j.plan.flown && this.stopSoon(j, 0)) return "curb";
    if (this.departed(j) < DEPART_LEN) return "depart";
    if (stop && stop.kind !== "depart" && j.path) {
      const d = st.stopS - st.s;
      // At the whimsy city's knitting works or the Victorian city's steam brewery, the truck pulling
      // up to it is its arrival there, filmed wide across the street and held till it backs in
      // (whimsy-landmark-knitting-works.ts, victorian-landmark-steam-brewery.ts).
      if (d < WORKS_DIST && !j.plan.flown && j.isDockStop(stop) && stop.site && j.plan.blockOf(stop.site.bx, stop.site.bz)?.id === j.plan.worksBlock && j.plan.worksBlock >= 0) return "works";
      // (With a name sign to open on: only once the truck is about to drive into its frame.)
      if (!j.plan.flown && !j.isDockStop(stop) && (d < CURB_SIGN_DIST && this.curbPlan(j) ? this.curbLead(j) <= CURB_SIGN_LEAD : d < CURB_DIST)) return "curb";
      // (Only before a dock: at the kerb the curb shot would follow within seconds.)
      // (Nor in a flown town: a spaceship has no cab to go into.)
      if (d < ARRIVE_DIST && !j.plan.flown && j.isDockStop(stop) && hash3(st.stopsDone + (j.visit.index - st.city) * 1000, 3, j.visit.index, this.visitSeed, 0xa77) < ARRIVE_SHARE) return "arrive";
    }
    return "drive";
  }

  // Roughly how long the set piece `key` will hold the screen from here, at the truck's speed (at
  // most ROADSIDE_MIN). A piece the truck stops at (a level crossing, a truck stop) holds it long.
  private featureSeconds(j: Journey, key: number) {
    const r = j.country!, v = Math.max(j.st.v, 2);
    if (r.stops.some((x) => x.s > j.countryS && x.s - j.countryS < 220)) return ROADSIDE_MIN;
    for (let k = 1; k <= ROADSIDE_MIN; k++) { const f = r.featureShot(j.countryS + v * k); if (!f || f.key !== key) return k; }
    return ROADSIDE_MIN;
  }

  private enterBeat(beat: Beat, inp: DirectorInput) {
    this.closeW = 0;
    const j = inp.journey, st = j.st, stop = st.stops[0];
    const n = st.stopsDone + (j.visit.index - st.city) * 1000;   // (by the visit's own index: visits.ts)
    // (Normally a beat starts now; after a seek it may already be under way.)
    this.beat = beat; this.beatTime = this.started ? 0 : this.elapsedIn(beat, j); this.beatStart = this.time - this.beatTime;
    this.anchorPos.copy(this.started ? this.pos : this.cam.position);
    this.anchorH = inp.truck.heading;
    switch (beat) {
      case "arrive": this.variant = this.pick("arrive", ARRIVE_VARIANTS, n); break;
      case "jam": {
        // Out ahead along its way (over the street, round any corner it turns), to its left and up
        // over the traffic in between, looking back at its front.
        this.truckFrame(inp.truck);
        const ex = this.ext(st.truck);
        if (!this.onRoute(j, ex.front + JAM_AHEAD, -JAM_SIDE, JAM_UP, this.jamPos)) this.at(this.jamPos, ex.front + JAM_AHEAD, JAM_UP, -JAM_SIDE);
        this.at(this.jamLook, ex.front - 1, 1.8, 0);
        this.variant = "jam";
        break;
      }
      case "clowns": this.variant = "clowns"; break;
      case "climb": this.variant = "climb"; break;
      case "works": {
        // (Heights over the ground at each point.)
        const P = j.plan, an = worksAnchor(P)!;
        const at = (a: number, n: number, y: number, v: THREE.Vector3) => { const q = P.graph.facePt(an.face, a + an.delta, n); return v.set(q.x, y + P.decks.at(q.x, q.z), q.z); };
        // (The brewery is taller, with its yard further along: the shot looks higher and a little along.)
        if (P.style.theme?.landmark === "steamBrewery") at(35, 17, 13, this.worksLook); else at(31, 16, 7.5, this.worksLook);
        // (Where none is clear, it stands over the middle of the street, which nothing tall ever fills.)
        const spots = P.style.theme?.landmark === "steamBrewery" ? BREWERY_SPOTS : WORKS_SPOTS;
        at(31, -P.graph.streets[an.face >> 1].half, 8, this.worksPos);
        for (const [a, n, y] of spots) {
          const c = at(a, n, y, this.v4);
          if (OCCLUSION.clearance(c, 1.5) >= 1.5 && OCCLUSION.blocked(c, this.worksLook, [], 0.5) <= 0.2) { this.worksPos.copy(c); break; }
        }
        this.variant = "works";
        break;
      }
      case "backup": {
        this.variant = "bay"; this.backSpot.copy(this.backupSpot(inp));
        // The settled frame: the docked truck and the bay, and the name sign readable over them.
        // (Heights over the dock's ground: in a hill town its site's plateau.)
        const dk = j.dock, ex = this.ext(st.truck);
        this.backFov = 34; this.backLook.copy(this.backSpot);
        if (dk) {
          const p = this.dockedPose(dk), fx = Math.cos(p.h), fz = -Math.sin(p.h), rx = Math.sin(p.h), rz = Math.cos(p.h), gy = j.plan.decks.at(p.x, p.z);
          this.backDocked.set(p.x, gy, p.z);
          const pts: THREE.Vector3[] = [];
          for (const x of [ex.rear, ex.front]) for (const z of [-1.3, 1.3]) for (const y of [0, 3.8]) pts.push(new THREE.Vector3(p.x + fx * x + rx * z, gy + y, p.z + fz * x + rz * z));
          let sign: THREE.Vector3[] = [];
          if (dk.sign) { const g = dk.sign, ax = -g.nz, az = g.nx; sign = [-1, 1].flatMap((k) => [-1, 1].map((m) => new THREE.Vector3(g.x + ax * k * g.w / 2, g.y + m * g.h / 2, g.z + az * k * g.w / 2))); }
          // (Kept to a readable width, a frame round a sign this high would have no truck in it: it
          // takes in both, whole, instead.)
          const read = dk.sign && dk.sign.y - gy < READ_SIGN_TOP ? dk.sign : null;
          this.backFov = this.frameFit(this.backSpot, [...pts, ...sign], this.backLook, read ? { at: new THREE.Vector3(read.x, read.y, read.z), h: read.h, pts: sign } : null);
          // (A sign too far along the building from the truck's bay for both to be in the frame is left
          // out, or the truck would be: its middle has to be in the frame.)
          const mid = pts.reduce((m, p) => m.addScaledVector(p, 1 / pts.length), new THREE.Vector3()).sub(this.backSpot), fwd = this.backLook.clone().sub(this.backSpot).normalize();
          const right = new THREE.Vector3().crossVectors(fwd, this.up).normalize(), deep = mid.dot(fwd);
          if (Math.abs(mid.dot(right)) > deep * Math.tan(THREE.MathUtils.degToRad(this.backFov) / 2) * this.cam.aspect) this.backFov = this.frameFit(this.backSpot, pts, this.backLook, null);
        }
        break;
      }
      case "load": {
        this.viewOn = this.stopView(j);
        // Backed into a dock, or just out of one closing its doors, the truck's rear is at the
        // building: side views only.
        this.atDock = st.doors === "close" || (!!stop && j.isDockStop(stop));
        // The camera that filmed the truck in stays for the work if it sees it ("hold"), easing in
        // closer; otherwise one cut to the setup that sees it best. A long load gets one cut to
        // the next best, half way.
        this.holdPos.copy(this.anchorPos); this.holdFov = this.cam.fov;
        this.byLock = j.chores[0]?.fly?.on === "lock";
        const ranked = this.pickLoadAngle(inp, this.pick("load", this.loadAngles(), n), this.started && !j.plan.flown);
        this.loadMaster = ranked[0]; this.loadAlt = ranked.find((v) => v !== "hold" && v !== ranked[0]) ?? "";
        this.loadAltDone = false; this.loadSegChore = -1;
        if (this.byLock) { this.loadMaster = "lockRight"; this.loadAlt = ""; }
        if (this.loadMaster === "hold") this.pushIn(inp);
        this.variant = this.loadMaster;
        this.loadShot = ""; this.planClose(j);
        break;
      }
      case "swap": this.variant = "walk"; this.atDock = false; this.loadShot = ""; break;
      case "depart": this.variant = "hold"; this.road = ""; this.departHold = this.started; break;
      case "curb": {
        this.viewOn = this.stopView(j);
        if (this.viewOn) { this.variant = "view"; this.anchorPos.copy(this.viewOn.pos); this.curbSign = false; break; }
        if (j.plan.flown && this.townStop(j)) { this.variant = "stop"; this.anchorPos.copy(this.townPos); this.anchorLook.copy(this.townLook); this.curbSign = false; break; }
        // With a name sign: from up the street on the far side, opening on the sign and the kerb.
        this.curbSign = this.curbPlan(j);
        if (this.curbSign) { this.anchorPos.copy(this.curbCam); this.anchorLook.copy(this.curbAim); break; }
        // Fixed across the street from where the truck will stop.
        const p = j.path!.eval(st.stopS, this.pose);
        const h = p.h, fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
        const c = this.ext(st.truck).center;
        // On the far side of the street (street trees line the far sidewalk), a little ahead of centre.
        // (Up on a garage's roof, on the roof.)
        const y = j.pathY(st.stopS);
        // Where a tree or a wall is against the lens there, it stands the least way along the pavement that is clear.
        const across = (d: number) => this.anchorPos.set(p.x + fx * (c + 4 + d) - rx * 10.5, y + 2.6, p.z + fz * (c + 4 + d) - rz * 10.5);
        if (!CURB_ALONG.some((d) => OCCLUSION.clearance(across(d), CURB_CLEAR) >= CURB_CLEAR)) across(0);
        this.anchorLook.set(p.x + fx * c, y + 1.5, p.z + fz * c);
        break;
      }
      case "drive":
      case "country":
        // The road coverage carries on out of a depart and in and out of town; out of a jam it
        // glides on from the jam's camera, out ahead of the truck, into the lead car (also ahead,
        // looking back), with the truck as it gets going; after anything else it starts afresh
        // with a cut.
        if (this.lastBeat === "roadside") this.roadsideEnd = this.time;
        // (Not out of the clowns' shot: that ends with the truck coming on up to its camera, and a glide
        // from there would sit beside it as it passes, all trailer. A cut instead.)
        if (this.lastBeat === "jam" && this.started && !this.strolls(j)) { this.startRoad(inp, this.roadOptions(inp).includes("lead") ? "lead" : null, GLIDE); break; }
        if (!(this.lastBeat === "depart" || this.lastBeat === "drive" || this.lastBeat === "country") || !this.started) this.road = "";
        break;
      case "roadside": {
        this.featureKey = this.pendingKey;
        const road = j.country!, f = this.feature;
        if (!f) { this.anchorPos.copy(this.signPos); this.anchorLook.copy(this.signLook); this.eventFov = this.signFov; this.variant = this.passPiece >= 0 ? "attraction" : "sign"; break; }
        // Fixed beside the road, framing the truck with the set piece.
        road.point(f.cam[0], f.cam[1], this.pose); this.anchorPos.set(this.pose.x, f.cam[2] + road.groundAt(f.cam[0], f.cam[1]), this.pose.z);
        road.point(f.look[0], f.look[1], this.pose); this.anchorLook.set(this.pose.x, f.look[2] + road.groundAt(f.look[0], f.look[1]), this.pose.z);
        break;
      }
    }
    this.lastBeat = beat;
  }

  // ---- per frame ------------------------------------------------------------------------------
  // A truck's extents as the shots frame it: a carriage's run to its team's noses (truck.ts
  // truckExtents), so a shot set up on the front of the vehicle takes in the horses.
  private carriage = false;
  private ext(m: TruckModel) { return truckExtents(m, this.carriage); }
  update(inp: DirectorInput) {
    const { journey: j, truck, dt } = inp;
    this.carriage = truck.carriage > 0.5;
    this.air = smoother(j.flight().over / 20);
    this.time = j.st.simTime + j.frac;   // journey time: shots follow the journey, not the frame count
    this.visitSeed = j.visit.jobs;
    if (j.plan.flown) this.dodgeStep(j, dt);
    truck.root.updateMatrixWorld(true);
    inp.other?.root.updateMatrixWorld(true);
    // The rigs' heading: the truck's, smoothed (about half a second behind through a corner).
    if (!this.started) { this.refYaw = truck.heading; this.refYawV = 0; }
    else {
      const target = this.refYaw + wrapAngle(truck.heading - this.refYaw);
      [this.refYaw, this.refYawV] = springStep(this.refYaw, this.refYawV, target, 3.5, dt);
    }
    const beat = this.chooseBeat(inp);
    const beatChanged = beat !== this.beat || !this.started || (beat === "roadside" && this.pendingKey !== this.featureKey) || (beat === "clowns" && this.clownId < 0);
    if (beatChanged) this.enterBeat(beat, inp);
    this.beatTime = Math.max(0, this.time - this.beatStart);   // journey time, so a scrub lands on the same frame

    const shot = this.shot(inp);
    // A new beat is a new shot only where the camera has to be somewhere else: into the cab, to
    // the stop's camera, to a set piece by the road, to the driver's walk. The load holds the
    // stop's camera (or cuts once, itself); depart and the road coverage carry on from it.
    if (beatChanged && (beat === "arrive" || beat === "curb" || beat === "backup" || beat === "roadside" || beat === "swap" || beat === "jam" || beat === "clowns" || beat === "works" || beat === "climb")) shot.cut = true;
    this.keepInView(shot, inp);
    // Never under the hills, nor through a tunnel's walls (longday.ts knows where they are).
    if (this.confine && !this.interior) this.confine(shot.pos, this.pos, dt, !!shot.cut || !this.started);
    // Nor in what hangs over the street: under it (occlusion.ts), as under a freeway's deck with the truck.
    if (!this.interior && !j.plan.flown) shot.pos.y = Math.min(OCCLUSION.under(shot.pos.x, shot.pos.y, shot.pos.z), this.underDeck?.(shot.pos.x, shot.pos.z) ?? Infinity);
    if (this.tunnelAhead(j)) shot.cutaway = false;   // (in a bore, the spotlight would only dapple its walls)
    // (It leans with a flying truck's bank.)
    this.roll = truck.hull && shot.yaw === undefined ? -ANTICS.lean * truck.hull.bank * this.facing(shot) || 0 : 0;
    this.apply(shot, dt);
    this.keepRel(truck);
    truck.cutaway = false;
  }

  private truckFrame(t: Truck) {
    this.T.copy(t.root.position);
    const h = t.heading;
    this.F.set(Math.cos(h), 0, -Math.sin(h));
    this.R.set(Math.sin(h), 0, Math.cos(h));
  }
  // T + F*x + up*y + R*z for the current truck frame.
  private at(out: THREE.Vector3, x: number, y: number, z: number) {
    return out.copy(this.T).addScaledVector(this.F, x).addScaledVector(this.R, z).setY(this.T.y + y);
  }
  // The same in the smoothed heading's frame, about the truck's centre.
  private atRef(out: THREE.Vector3, cx: number, x: number, y: number, z: number) {
    const h = this.refYaw, fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
    const c = this.at(this.v4, cx, 0, 0);
    return out.set(c.x + fx * x + rx * z, this.T.y + y, c.z + fz * x + rz * z);
  }

  // A point on the truck's route `ds` metres along from its rear axle (negative: behind), `lat`
  // metres to the right of the truck's line, at height y: on the city path or the country road.
  // Before the route's start (a kerb stop's departure) it carries straight on backwards; false
  // where there is no route there.
  private onRoute(j: Journey, ds: number, lat: number, y: number, out: THREE.Vector3, backOk = true): boolean {
    const st = j.st, p = this.pose;
    let h: number;
    if (st.mode === "drive" && j.path) {
      // (Where the truck is drawn, between the journey's last two steps, not where it stepped to.)
      const s = st.s - (1 - j.alpha) * j.lastStep + ds, L = j.path.length;
      if (s > L) return false;
      if (s < 0) {
        if (!backOk) return false;
        j.path.eval(0, p); h = p.h;
        p.x += Math.cos(h) * s; p.z -= Math.sin(h) * s;
      } else { j.path.eval(s, p); h = p.h; }
      j.path.eval(st.s, this.pose2);   // (leave the path's cursor where the journey keeps it)
    } else return false;   // (Out of town the roads curve gently: rigs turn with the truck, which stays smooth through the hand-over from one city's road to the next.)
    out.set(p.x + Math.sin(h) * lat, y + j.pathY(Math.max(0, st.s - (1 - j.alpha) * j.lastStep + ds)), p.z + Math.cos(h) * lat);   // (over a garage's ramps: above them)
    return true;
  }
  private pose2: Pose = { x: 0, z: 0, h: 0, k: 0 };

  private v5 = new THREE.Vector3(); private v6 = new THREE.Vector3();

  // Turns on the city path between ds0 and ds1 metres from the truck.
  private turnWithin(j: Journey, ds0: number, ds1: number) {
    if (!j.path || j.st.mode !== "drive") return false;
    for (const tn of j.path.turns) { const d = tn.s - j.st.s; if (d > ds0 && d < ds1) return true; }
    return false;
  }

  private shot(inp: DirectorInput): Shot {
    const j = inp.journey, st = j.st, truck = inp.truck;
    const s: Shot = { pos: this.v1, look: this.v2, cutaway: true };
    this.truckFrame(truck);
    const ex = this.ext(truck.model);
    truck.anchors.driverEye.getWorldPosition(this.eye);
    truck.anchors.passengerEye.getWorldPosition(this.peye);
    truck.anchors.tablet.getWorldPosition(this.tab);
    const t = this.beatTime;
    const F = this.F, R = this.R;

    switch (this.beat) {
      case "drive":
      case "country":
        return this.roadCoverage(inp, s);

      case "clowns": {
        // Locked off on the rescue, set up as the lot sets out (or on the next lot, somewhere else).
        const cf = inp.journey.life?.rescue?.() ?? null;
        if (cf && this.clownId < 0) {
          this.clownId = cf.id; this.clownH = cf.h;
          // (Over the ground where what they came for stood.)
          const fx = Math.cos(cf.h), fz = -Math.sin(cf.h), rx = Math.sin(cf.h), rz = Math.cos(cf.h), y = j.plan.lanes.at(cf.x, cf.z);
          this.clownLook.set(cf.x + fx * 2 + rx * cf.side * 1.5, y + 1.6, cf.z + fz * 2 + rz * cf.side * 1.5);
          // (The first of these clear of buildings, with a clear look at it (occlusion.ts); else the best of them.)
          let best = -Infinity;
          for (let i = 0; i < CLOWN_SPOTS.length; i++) {
            const [a, b, u] = CLOWN_SPOTS[i], c = this.v4.set(cf.x + fx * a - rx * cf.side * b, y + u, cf.z + fz * a - rz * cf.side * b);
            const clear = OCCLUSION.clearance(c, 1.5), hidden = OCCLUSION.blocked(c, this.clownLook, [], 0.5), score = clear / 1.5 - hidden;
            if (score > best) { best = score; this.clownPos.copy(c); }
            if (clear >= 1.5 && hidden <= 0.2) { this.clownPos.copy(c); break; }
          }
        }
        s.pos.copy(this.clownPos); s.look.copy(this.clownLook); s.fov = CLOWN_FOV;
        return s;
      }

      case "works":
        // The camera is locked off across the street on the works; the operator leans a little toward the truck.
        s.pos.copy(this.worksPos); s.look.lerpVectors(this.worksLook, this.v3.set(this.T.x, this.T.y + 1.5, this.T.z), 0.25); s.fov = WORKS_FOV; s.cutaway = false; s.pan = 2;
        return s;

      case "climb":
        // Fixed, its lens fitted to the truck wherever it is on the climb.
        s.pos.copy(this.climbPos); this.at(s.look, ex.center, 1.9, 0);
        s.look.y += Math.sin(truck.root.rotation.z) * ex.center;
        s.fov = THREE.MathUtils.clamp(Math.atan(CLIMB_TALL / 2 / s.pos.distanceTo(s.look)) * 360 / Math.PI, 6, 46);
        this.late(inp, s, 0.6);
        return s;

      case "jam":
        // Locked off: the truck's front, and the street ahead of it that holds it up.
        s.pos.copy(this.jamPos); s.look.copy(this.jamLook); s.fov = 40;
        return s;

      case "roadside": {
        if (!this.feature) {
          // A sign or an attraction: locked off, the truck driving by it.
          s.pos.copy(this.anchorPos); s.look.copy(this.anchorLook); s.fov = this.eventFov; s.cutaway = false;
          this.variant = this.passPiece >= 0 ? "attraction" : "sign";
          return s;
        }
        // The level crossing: a long lens on the truck's cab, held as it waits for the train.
        if (j.country && j.country.pieces[this.feature.key]?.kind === "rail") {
          s.pos.copy(this.anchorPos); this.at(s.look, ex.front - 1.5, 2.0, 0);
          s.pan = 2; s.cutaway = false; s.fov = 20; s.sy = -0.1;
          this.variant = "crossing";
          return s;
        }
        // Locked off; the pan leans from the set piece towards the truck as it comes close.
        const d = Math.hypot(this.T.x - this.anchorPos.x, this.T.z - this.anchorPos.z);
        const f = this.feature, ahead = f ? j.countryS - f.cam[0] : 0;
        const k = f?.fixed ? (ahead < 8 ? 1 : THREE.MathUtils.clamp(0.9 - (ahead - 8) / 120, 0.5, 0.9)) : THREE.MathUtils.clamp((d - 15) / 80, 0.15, 0.4);
        s.pos.copy(this.anchorPos);
        s.look.set(this.T.x + (this.anchorLook.x - this.T.x) * k, this.T.y + 1.6 + (this.anchorLook.y - this.T.y - 1.6) * k, this.T.z + (this.anchorLook.z - this.T.z) * k);
        s.pan = 3; s.cutaway = false; s.fov = 34;
        this.variant = "roadside";
        return s;
      }

      case "arrive": {
        // Rigid with the truck: cab and hood angles, cut in, then one move.
        const v = this.variant;
        const pov = () => { s.pos.copy(this.eye).addScaledVector(F, -0.15).setY(this.eye.y + 0.05); s.look.copy(this.tab).addScaledVector(F, 2.5).setY(this.tab.y - 0.15); };
        s.fov = 40; s.cutaway = false;
        if (v === "dive") {
          // Over the hood looking down the street for the destination, then a push back through
          // the windshield into the driver's seat, settling on the dash and the tablet.
          const u = smoother((t - 1.6) / 1.6);
          const hood = this.v3.copy(this.eye).addScaledVector(F, 2.4).setY(this.eye.y + 0.55);
          pov();
          s.pos.lerpVectors(hood, this.v4.copy(s.pos), u);
          const far = this.v4.copy(this.eye).addScaledVector(F, 22);
          far.y = (j.plan.flown ? j.pathY(st.s + 22) : j.plan.ground.at(far.x, far.z)) + 1.4;   // (over the street there, a hill town's)
          s.look.lerpVectors(far, this.v3.copy(s.look), u);
          s.cut = t < 0.05;
        } else if (v === "passenger") {
          // From the passenger seat: the driver in profile against the street ahead, then a slow pan
          // round to the windshield as the destination comes up.
          const u = smoother((t - 2.5) / 2.5);
          s.pos.copy(this.peye).addScaledVector(F, -0.25).setY(this.peye.y + 0.05);
          s.look.copy(this.eye).addScaledVector(F, 0.8 + 3.2 * u).setY(this.eye.y - 0.1 - 0.15 * u);
          s.cut = t < 0.05;
        } else {
          pov();
          s.cut = t < 0.05;
        }
        return s;
      }

      case "curb": {
        if (this.viewOn) return this.viewShot(this.viewOn, s);
        if (this.variant === "stop") {
          // On the name and the door, then out as the ship draws up, in step with it.
          const left = st.mode === "dwell" ? 0 : this.townEnd - st.s, u = smoother(1 - (left - 1) / Math.max(1, this.townEnd - this.townCut - 1));
          s.pos.copy(this.townPos); s.look.lerpVectors(this.townOpen, this.townLook, u); s.cutaway = false;
          s.fov = THREE.MathUtils.lerp(this.townTele, this.townFov, u);
          return s;
        }
        // Locked off across the street; the operator pans with the truck as it pulls in and stops.
        s.pos.copy(this.anchorPos);
        this.at(s.look, ex.center, 1.5, 0);
        if (st.mode === "dwell") s.look.copy(this.anchorLook);
        s.pan = 2.6; s.cutaway = false; s.fov = 32;
        if (this.curbSign) {
          // The destination's name with the street where the truck stops, held long enough to read
          // as the truck drives into it; then one move, zooming out and panning with the truck.
          const u = smoother((t - CURB_SIGN_HOLD) / CURB_SIGN_ZOOM);
          if (u < 1) {
            s.look.lerpVectors(this.curbOpen, this.v3.copy(s.look), u); s.pan = 0;
            const t0 = Math.tan(this.curbTele * Math.PI / 360), t1 = Math.tan(32 * Math.PI / 360);
            s.fov = Math.atan(t0 * Math.pow(t1 / t0, u)) * 360 / Math.PI;   // (an even zoom: geometric in the lens)
          }
        }
        return s;
      }

      case "backup": {
        // From the yard, clear of everything the truck sweeps through: pan with the truck as it
        // swings round, then, as it backs the last stretch, settle on the bay with the
        // facility's name over it, readable.
        s.pos.copy(this.backSpot);
        this.at(s.look, ex.center, 1.6, 0);
        const w = 1 - THREE.MathUtils.smoothstep(Math.hypot(this.T.x - this.backDocked.x, this.T.z - this.backDocked.z), 5, 20);
        s.look.lerp(this.backLook, w);
        s.fov = 34 + (this.backFov - 34) * w;
        s.pan = 2.2; s.cutaway = false;
        return s;
      }

      case "load": {
        return this.closeUp(inp, this.loadCoverage(inp, j.dwellPhase(), s));
      }

      case "swap": {
        // One shot: over the driver's shoulder as they step down and walk to the new truck, then
        // the camera stops where it is and watches them climb in and the truck start up.
        const ph = j.dwellPhase();
        const handed = ph.phase === "startup";
        const oldT = handed ? inp.other : truck, newT = handed ? truck : inp.other;
        if (!oldT || !newT) { this.at(s.pos, ex.front + 8, 4, -9); this.at(s.look, ex.center, 1.5, 0); return s; }
        s.cutaway = false; s.fov = 36; s.pan = 2.4;
        // (Heights over the ground under the driver, which a hill town's lot may raise. The walk ends at
        // the new truck's door, so the place the camera stops at is worked out afresh and not
        // remembered: a scene can start, or be sought to, after the walk.)
        this.truckFrame(oldT);
        // (In a flown town, abeam of the pad and a little under the ships, going along with it.)
        if (j.plan.flown) { // Both ships whole at first and again at the end.
          const D = swapWalkPoint(j, oldT, newT, this.v3), y = oldT.root.position.y, a = this.ext(oldT.model), b = this.ext(newT.model), mid = this.v4.copy(oldT.root.position).addScaledVector(F, a.rear).add(newT.root.position).addScaledVector(F, b.front).multiplyScalar(0.5);
          const wide = ph.phase === "exit" ? 1 - smoother((ph.t - 1.5) / 1) : ph.phase === "walk" ? 0 : ph.phase === "enter" ? smoother((ph.t - ph.len + 1) / 1) : 1;
          s.fov = 42 + 8 * wide; s.pos.copy(D).addScaledVector(R, -6.8).addScaledVector(F, 0.8).setY(y - 1.1); s.look.copy(D).setY(y - 0.8);
          s.look.lerp(mid.setY(y + 1.2), wide); s.pos.lerp(mid.addScaledVector(R, -14.5).addScaledVector(F, 2).setY(y + 3.6), wide); return s;
        }
        const D = swapWalkPoint(j, oldT, newT, this.v3), gy = j.plan.decks.at(D.x, D.z);
        s.pos.copy(D).addScaledVector(R, -3.2).addScaledVector(F, -1.4).setY(gy + 1.8);
        if (ph.phase === "enter" || handed) {
          this.truckFrame(newT);
          const ne = this.ext(newT.model);
          if (handed) this.at(s.look, ne.center, 1.6, 0); else this.at(s.look, ne.doorX, 1.8, ne.doorZ * 0.5);
          return s;
        }
        s.look.copy(D).addScaledVector(F, 3).setY(gy + 1.3);
        return s;
      }

      case "depart": {
        // The stop's camera watches the truck pull away, then moves off with it into the follow
        // (from behind on the route; from above at a dock, whose building is behind the truck).
        if (!this.road) {
          // (Held while the truck pulls just out of a bay to close its swing doors, journey.ts
          // doorsAt: the rigs behind it would stand at the building.)
          // (In a flown town, until the ship is TOWN_GONE m off.)
          const watch = j.plan.flown ? st.mode === "drive" && st.s < TOWN_GONE : t < DEPART_HOLD;
          // (Not come back to after the shot of a climb, which cuts to the road's own.)
          const climbed = this.climbOk && this.climbKey === st.city * 100000 + st.stopsDone && st.s >= this.climbTo;
          if ((watch && !climbed || this.climbSoon(j, 2) || st.doorsAt !== undefined) && this.departHold) {
            s.pos.copy(this.anchorPos); this.at(s.look, ex.center, 1.5, 0);
            s.pan = 2.4; s.cutaway = false; s.fov = this.cam.fov;
            if (this.viewOn) { s.sx = this.viewOn.sx; s.sy = this.viewOn.sy; s.pan = 1.2; }
            return s;
          }
          // (Started or sought into a depart: straight into the follow, not a glide from nowhere.)
          // (Where something hangs ahead, not from above: from in front, or behind.)
          const low = this.atDock && this.hungAhead(j, "high", HUNG_S);
          if (climbed) this.startRoad(inp, null);
          else this.startRoad(inp, this.strolls(j) ? null : !this.atDock ? "chase" : !low ? "high" : this.roadOptions(inp).includes("lead") ? "lead" : "chase", this.departHold ? GLIDE + 1 : 0);
        }
        return this.roadCoverage(inp, s);
      }
    }
  }

  // ---- signs ----------------------------------------------------------------------------------
  // Aim from `cam` so that all of `pts` fit the 3:1 frame (with a margin), setting `look`; returns
  // the vertical lens in degrees. With `read`, never so wide that the lettering of the sign at
  // `read.at` (`read.h` high) drops under READ_ROWS rows: then the frame is centred on the sign's
  // own corners `read.pts` instead, as wide as still reads.
  private frameFit(cam: THREE.Vector3, pts: THREE.Vector3[], look: THREE.Vector3, read: { at: THREE.Vector3; h: number; pts: THREE.Vector3[] } | null, margin = 1.15, widest = 50): number {
    const fit = (ps: THREE.Vector3[]) => {
      const fwd = new THREE.Vector3();
      for (const p of ps) fwd.add(p);
      fwd.divideScalar(ps.length).sub(cam).normalize();
      const right = new THREE.Vector3(), up = new THREE.Vector3(), d = new THREE.Vector3();
      let hx = 0, hy = 0;
      for (let it = 0; it < 3; it++) {
        right.crossVectors(fwd, this.up).normalize(); up.crossVectors(right, fwd);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const p of ps) {
          d.copy(p).sub(cam); const z = Math.max(0.1, d.dot(fwd));
          const x = d.dot(right) / z, y = d.dot(up) / z;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        hx = (x1 - x0) / 2; hy = (y1 - y0) / 2;
        fwd.addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2).normalize();
      }
      return { fwd, tan: Math.max(hy, hx / this.cam.aspect) * margin };
    };
    let f = fit(pts);
    if (read) {
      const maxTan = (read.h * 128 / READ_ROWS) / 2 / cam.distanceTo(read.at);
      if (f.tan > maxTan) {
        // As wide as still reads, aimed from the middle of everything towards the sign only as
        // far as it takes to get all of the sign in.
        const sf = fit(read.pts), fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), d = new THREE.Vector3();
        const tan = Math.max(maxTan, sf.tan * 1.05);
        for (let k = 0; k <= 10; k++) {
          fwd.copy(f.fwd).lerp(sf.fwd, k / 10).normalize();
          right.crossVectors(fwd, this.up).normalize(); up.crossVectors(right, fwd);
          const inside = read.pts.every((p) => { d.copy(p).sub(cam); const z = d.dot(fwd); return z > 0 && Math.abs(d.dot(right) / z) <= tan * this.cam.aspect && Math.abs(d.dot(up) / z) <= tan; });
          if (inside || k === 10) break;
        }
        f = { fwd: fwd.clone(), tan };
      }
    }
    look.copy(cam).addScaledVector(f.fwd, 20);
    return THREE.MathUtils.clamp(Math.atan(f.tan) * 360 / Math.PI, 2.5, widest);
  }
  private up = new THREE.Vector3(0, 1, 0);
  private roll = 0;   // (the camera's own, radians)

  // The attraction to film the truck driving by now, or -1: from when its sign's shot is over (or
  // would have begun, where there is none) until the truck's middle leaves the shot.
  private passAhead(j: Journey): number {
    const r = j.country!, s0 = j.countryS, ex = this.ext(j.st.truck), mid = s0 + ex.center;
    if (this.passPiece >= 0 && this.beat === "roadside") return mid < this.passEnd ? this.passPiece : -1;
    // (A set piece being filmed, such as a herd crossing, keeps the shot until it is over.)
    if (this.beat === "roadside" && this.feature && r.featureShot(s0)?.key === this.feature.key) return -1;
    for (let i = 0; i < r.pieces.length; i++) {
      const p = r.pieces[i];
      if (p.kind !== "attraction") continue;
      const a = p.away ? p.s + p.len - ATT_S : p.s + ATT_S, d = mid - a;
      if (d < -PASS_LEAD || d > 0) { if (this.skipPass === i) this.skipPass = -1; continue; }
      if (i === this.skipPass) continue;
      if (!p.away) {
        const g = pieceSigns(p)[0], filming = this.beat === "roadside" && !this.feature && this.signPiece === i;
        if (filming ? s0 + ex.rear < g.s + SIGN_PAST : s0 + ex.front < g.s - Math.max(j.st.v, 3)) continue;
      }
      if (this.planPass(j, p, a)) return i;
      this.skipPass = i;
    }
    return -1;
  }
  // Plan the shot of the truck driving by the attraction of piece `p`, its middle at `a` along the
  // road (signPos, signLook, signFov, passEnd). Of the spots that see the attraction and the lane
  // clearly, both big enough, the best by how long a stretch it films, how big the attraction and
  // the truck are in it, and whether the truck comes towards it. False when there is none.
  private planPass(j: Journey, p: CountryRoad["pieces"][number], a: number): boolean {
    const r = j.country!, look = new THREE.Vector3(), rows = (m: number, fov: number, d: number) => m * 128 / (2 * Math.tan(fov * Math.PI / 360) * d);
    const pt = (s: number, n: number, y: number) => { r.point(s, n, this.pose); return new THREE.Vector3(this.pose.x, y, this.pose.z); };
    // (Whether the land stays under the line from the camera to a point, both as [along, out, height].)
    const overLand = (c: readonly number[], q: readonly number[]) => {
      for (let k = 0.1; k < 0.95; k += 0.1) { const s = c[0] + (q[0] - c[0]) * k; if (r.groundAt(s, c[1] + (q[1] - c[1]) * k) > c[2] + (q[2] - c[2]) * k) return false; }
      return true;
    };
    const base = r.baseAt(a), n0 = p.side * ATT_N, mid = pt(a, n0, base + 6);
    // (Its top, for the lens to take in, from what the occlusion map has standing there.)
    let top = 8;
    for (let s = -12; s <= 12; s += 2) for (let n = -8; n <= 8; n += 2) { const q = pt(a + s, n0 + n, 0); top = Math.max(top, OCCLUSION.heightAt(q.x, q.z) - base); }
    const att = [-11, 11].flatMap((s) => [0.5, top].map((y) => pt(a + s, n0, base + y)));
    const lanes = PASS_TO.map((to) => {
      const lane = [PASS_FROM, (PASS_FROM + to) / 2, to].map((s) => [a + s, r.laneAt(a + s), r.truckY(a + s)] as const), ends = lane.map(([s, n, y]) => pt(s, n, y + 2));
      return { to, lane, ends, fit: [...att, ...[0, 2].flatMap((k) => [-1.9, 1.9].map((y) => ends[k].clone().setY(ends[k].y + y)))] };
    });
    let best = -Infinity;
    for (const [ds, dn, up] of PASS_CAMS) {
      const cs = a + ds, cn = -p.side * dn;
      if (cs < 1 || Math.abs(cn - r.laneAt(cs)) < 6) continue;
      const cam = [cs, cn, Math.max(r.truckY(cs) + up, r.groundAt(cs, cn) + 2)], c = pt(cs, cn, cam[2]);
      if (OCCLUSION.clearance(c, 2) < 2 || !overLand(cam, [a, n0, base + 6]) || OCCLUSION.blocked(c, mid, [], 24) > 0.15) continue;   // (24: past the attraction itself, whose plot has nothing else tall)
      for (const { to, lane, ends, fit } of lanes) {
        const fov = this.frameFit(c, fit, look, null, 1.08);
        if (fov > PASS_MAX_FOV) continue;
        const big = rows(10, fov, c.distanceTo(mid)), small = Math.min(...ends.map((e) => rows(3.8, fov, c.distanceTo(e))));
        if (big < PASS_ATT_ROWS || small < PASS_TRUCK_ROWS) continue;
        if (lane.some(([s, n, y], k) => !overLand(cam, [s, n, y + 2.5]) || OCCLUSION.blocked(c, ends[k], [], 1) > 0.2)) continue;
        const score = to * 0.6 + Math.min(big, 60) * 0.4 + Math.min(small, 30) + (ds > 0 ? 12 : 0);
        if (score > best) { best = score; this.signPos.copy(c); this.signLook.copy(look); this.signFov = fov; this.passEnd = a + to; }
        break;
      }
    }
    return best > -Infinity;
  }

  // The road sign the truck is about to pass, if it is time for its shot: from when the truck's
  // front is SIGN_LEAD seconds short of it (no less than a second, so the shot has the truck coming
  // up to it) until its tail is SIGN_PAST metres past it. One board of a billboard row (whichever the
  // road's seed picks).
  private signsAhead(j: Journey): { piece: number; idx: number; sign: RoadSign }[] {
    const r = j.country!, s0 = j.countryS, ex = this.ext(j.st.truck), v = Math.max(j.st.v, 3);
    const inWindow = (g: RoadSign) => s0 + ex.rear < g.s + SIGN_PAST && s0 + ex.front < g.s + 2;
    // (The sign being filmed keeps the shot until the truck is past it, whatever comes up next.)
    if (this.beat === "roadside" && !this.feature && this.signPiece >= 0 && this.signPiece < r.pieces.length) {
      const g = pieceSigns(r.pieces[this.signPiece])[this.signIdx];
      if (g && s0 + ex.rear < g.s + SIGN_PAST) return [{ piece: this.signPiece, idx: this.signIdx, sign: g }];
    }
    const out: { piece: number; idx: number; sign: RoadSign }[] = [];
    for (let i = 0; i < r.pieces.length; i++) {
      const p = r.pieces[i];
      if (p.kind === "truckstop") continue;   // (its sign is up a pylon, out of any frame with the truck)
      if (p.away && !TWO_WAY_SIGNS.has(p.kind)) continue;   // (its sign faces the other way)
      const signs = pieceSigns(p);
      if (!signs.length) continue;
      const idx = p.kind === "billboards" ? Math.floor(hash2(i, Math.floor(p.s), r.geo.key, 0xb1b) * signs.length) : 0;
      const g = signs[idx], lead = (g.s - s0 - ex.front) / v;
      if (inWindow(g) && lead <= SIGN_LEAD && lead > 1) out.push({ piece: i, idx, sign: g });
    }
    return out;
  }
  // Plan the shot of sign `g` of piece `piece` (signPos, signLook, signFov): from beside the road
  // short of the sign, beyond it from the road or (a sign well off the road) between them, seen at
  // an angle; the frame fitted to the sign, the truck's lane at the sign and just past it
  // (and, for a roadside attraction, the attraction too if that still reads), the sign big enough
  // to read and in clear view (past its own board and posts), and so is the lane. Of the spots that work, the furthest back (the
  // truck is in the frame longest), at a moderate angle. False when there is none.
  private planSign(j: Journey, piece: number, g: RoadSign): boolean {
    const r = j.country!, p = r.pieces[piece];
    // (Heights: the camera and the lane over the road, which may be up on a flyover; the sign over the land.)
    const pt = (s: number, n: number, y: number, road = false) => { r.point(s, n, this.pose); return new THREE.Vector3(this.pose.x, y + (road ? r.truckY(s) : r.baseAt(s)), this.pose.z); };
    const lane = r.laneAt(g.s), side = g.n === 0 ? Math.sign(lane) || 1 : Math.sign(g.n);
    const sign = [-1, 1].flatMap((k) => [-1, 1].map((m) => pt(g.s, g.n + k * g.w / 2, g.y + m * g.h / 2)));
    const at = pt(g.s, g.n, g.y), h = g.read ?? g.h * (g.billboard ? 0.3 : 1);
    const past = g.s + 6, ln2 = r.laneAt(past);
    const road = [pt(g.s, lane, 0.2, true), pt(g.s, lane, 3.9, true), pt(past, ln2, 0.2, true), pt(past, ln2, 3.9, true)];
    const extra = p.kind === "attraction" ? [pt(p.s + ATT_S, p.side * ATT_N, 0.5), pt(p.s + ATT_S, p.side * ATT_N, 15)] : [];
    const above = g.y + r.baseAt(g.s) - r.truckY(g.s);   // (the sign's height over the road there)
    const look = new THREE.Vector3();
    for (const withExtra of extra.length ? [true, false] : [false]) {
      let best = -Infinity;
      for (const D of [56, 46, 38, 30, 24, 18, 13]) for (const k of [6, 11, 17, 0]) {
        const cs = g.s - D;
        if (cs < 1) continue;
        const lc = r.laneAt(cs);
        if (k === 0 && Math.abs(g.n - lc) < 14) continue;
        const n = k ? g.n + side * k : (g.n + lc) / 2;
        // (Clear of the truck's lane and of the oncoming one, which traffic uses.)
        if (Math.abs(n - lc) < 5.5 || Math.abs(n) < 6) continue;
        const ang = Math.atan2(Math.abs(n - g.n), D) * 180 / Math.PI;
        if (ang > 55) continue;
        const c = pt(cs, n, 0);
        c.y = Math.max(r.baseAt(cs) + 1.8, r.truckY(cs) + THREE.MathUtils.clamp(above - 1.2, 2.2, 6));
        const pts = withExtra ? [...sign, ...road, ...extra] : [...sign, ...road];
        const fov = this.frameFit(c, pts, look, null);
        if (fov > 48) continue;
        const rows = h * 128 / (2 * Math.tan(fov * Math.PI / 360) * c.distanceTo(at));
        if (rows < SIGN_READ_ROWS) continue;
        if (OCCLUSION.clearance(c, 1.5) < 1.5 || OCCLUSION.blocked(c, at, [], 1 + Math.min(g.w / 2, 4)) > 0.1 || OCCLUSION.blocked(c, road[1], [], 0.5) > 0.2) continue;
        const score = D - Math.abs(ang - 25) * 0.3;
        if (score > best) { best = score; this.signPos.copy(c); this.signLook.copy(look); this.signFov = fov; }
      }
      if (best > -Infinity) return true;
    }
    return false;
  }

  // Whether a kerb stop's facility has a name sign (city.ts: a blade sign over each sidewalk).
  private kerbSign(j: Journey, stop: { site: { bx: number; bz: number; fac: string } | null } | undefined) {
    if (!stop?.site) return false;
    const L = siteLayout(j.plan, stop.site.bx, stop.site.bz);
    return (L.kind === "kerb" || L.kind === "stand") && hasSign(stop.site.fac as never);
  }
  // A kerb stop's shot when its facility has a name sign: on the far sidewalk up the street, where
  // the sign's face can be read and nothing stands in front of it; false when there is no such spot
  // (then the usual shot from across the street).
  private curbSignSpot(j: Journey): boolean {
    const st = j.st, stop = st.stops[0];
    if (!stop?.site || !this.kerbSign(j, stop) || !j.path) return false;
    const P = j.path.eval(st.stopS, this.pose), fx = Math.cos(P.h), fz = -Math.sin(P.h), rx = Math.sin(P.h), rz = Math.cos(P.h);
    // The blade over the truck's own sidewalk, nearest where it stops.
    const G = j.plan.graph, blk = j.plan.blockOf(stop.site.bx, stop.site.bz);
    let B: THREE.Vector3 | null = null, best = 45;
    for (const [side, f] of (blk?.sides ?? []).entries()) {
      // (Where it hangs on that side: on an anchored block, a stand's moves along with the stand.)
      const a = bladeSignA(j.plan, stop.site.bx, stop.site.bz, side);
      if (a === null) continue;
      const { x, z } = G.facePt(f, a, -1.45);
      const along = (x - P.x) * fx + (z - P.z) * fz, lat = (x - P.x) * rx + (z - P.z) * rz;
      if (lat < 1 || lat > 6) continue;
      if (Math.abs(along) < best) { best = Math.abs(along); B = new THREE.Vector3(x, 4.55 + j.plan.decks.at(x, z), z); }
    }
    if (!B) return false;
    // Up the street from it (the truck coming towards the camera), across on the far sidewalk or
    // over the far side of the street, above the street trees if it has to be (over the ground
    // there, a hill town's).
    for (const y of [3.2, 5, 6.8]) for (const along of [22, 18, 26, 30, 15, 35]) for (const lat of [-14.5, -12, -9.5]) {
      const c = new THREE.Vector3(B.x + fx * along + rx * lat, 0, B.z + fz * along + rz * lat);
      c.y = y + (j.plan.flown ? j.pathY(st.stopS) : j.plan.ground.at(c.x, c.z));
      // (The last metre and a half, the sign's own post and the building behind it, don't count.)
      if (OCCLUSION.clearance(c, 1.2) < 1.2 || OCCLUSION.blocked(c, B, [], 1.5) > 0.1) continue;
      // The sign (2.1 m by 0.4 m, seen at an angle; the blade hangs out from the building line, so
      // its lettering runs across the street) and the street where the truck stops, in one frame
      // that still reads: never the sign alone.
      const blade = [-1, 1].map((k) => B.clone().add(new THREE.Vector3(rx * k * 1.05, 0.2 * k, rz * k * 1.05)));
      const ex = this.ext(st.truck), y0 = j.pathY(st.stopS);
      const at = (x: number, y: number) => new THREE.Vector3(P.x + fx * x, y0 + y, P.z + fz * x);
      const stopPts = [at(ex.center, 0.3), at(ex.center, 3.6), at(ex.front, 0.3), at(ex.front, 3.6)];
      const fov = this.frameFit(c, [...blade, ...stopPts], this.v4, null);
      if (fov > 40 || 0.4 * 128 / (2 * Math.tan(fov * Math.PI / 360) * c.distanceTo(B)) < SIGN_READ_ROWS) continue;
      if (OCCLUSION.blocked(c, at(ex.front - 1, 2.2), [], 0.5) > 0.2) continue;
      // Where the truck comes into that frame in clear view (its front, along the path).
      const fwd = this.v4.clone().sub(c).normalize(), right = new THREE.Vector3().crossVectors(fwd, this.up).normalize(), up = new THREE.Vector3().crossVectors(right, fwd);
      const tan = Math.tan(fov * Math.PI / 360), d = new THREE.Vector3(), q3 = new THREE.Vector3();
      const inFrame = (ps: number) => {
        const q = j.path!.eval(ps, this.pose);
        q3.set(q.x, j.pathY(ps) + 2, q.z); d.copy(q3).sub(c);
        const z = d.dot(fwd);
        return z > 1 && Math.abs(d.dot(right) / z) < tan * this.cam.aspect * 0.9 && Math.abs(d.dot(up) / z) < tan && OCCLUSION.blocked(c, q3, [], 0.5) <= 0.2;
      };
      let enter = -1;
      for (let fs = Math.max(0, st.stopS - CURB_SIGN_DIST) + ex.front; fs <= st.stopS + ex.front && enter < 0; fs += 0.5)
        if (inFrame(fs)) enter = fs;
      j.path.eval(st.s, this.pose2);   // (leave the path's cursor where the journey keeps it)
      if (enter < 0) continue;
      this.curbCam.copy(c); this.curbSignPos.copy(B); this.curbOpen.copy(this.v4); this.curbTele = fov; this.curbEnter = enter;
      this.curbAim.set(P.x + fx * ex.center, j.pathY(st.stopS) + 1.5, P.z + fz * ex.center);
      return true;
    }
    j.path.eval(st.s, this.pose2);
    return false;
  }
  // The kerb stop's name-sign shot (curbSignSpot), worked out once per stop; false if it has none.
  private curbPlan(j: Journey): boolean {
    const st = j.st, key = st.city * 100000 + st.stopsDone;
    if (key !== this.curbKey) { this.curbKey = key; this.curbOk = this.curbSignSpot(j); }
    return this.curbOk;
  }
  // The one camera of a flown town's kerb stop, planned once for each (TOWN_CAMS): of the places clear of walls that see the name, the door, the
  // ship's tail and what is between them, the one that sees the most of them, squarest to the name. False where there is none.
  private townStop(j: Journey): boolean {
    const st = j.st, key = st.city * 100000 + st.stopsDone;
    if (key !== this.townKey) { if (!j.path || !st.stops[0]?.site) return false; this.townKey = key; this.townOk = this.townPlan(j, j.path); j.path.eval(st.s, this.pose2); }
    return this.townOk;
  }
  private townPlan(j: Journey, path: Path): boolean {
    const st = j.st, stop = st.stops[0], blk = j.plan.blockOf(stop.site!.bx, stop.site!.bz), ex = this.ext(st.truck), lay = truckLayout(st.truck), decks = j.plan.decks;
    const P = path.eval(st.stopS, { x: 0, z: 0, h: 0, k: 0 }), fx = Math.cos(P.h), fz = -Math.sin(P.h), rx = Math.sin(P.h), rz = Math.cos(P.h), y1 = j.pathY(st.stopS);
    const ship = (x: number, y: number, z = 0) => new THREE.Vector3(P.x + fx * x + rx * z, y1 + y, P.z + fz * x + rz * z);
    const d = blk && (j.plan.fileDoors(blk.id) ?? []).find((q) => blk.sides[q.side] === path.endEdge);
    if (!blk || !d) return false;
    // (The door's own frame: along the ship's way, up, and out over the street.)
    const D = j.plan.graph.facePt(blk.sides[d.side], d.a, d.n), y0 = decks.blockBase(blk.id) + CURB_H, by = (a: number, y: number, out: number) => new THREE.Vector3(D.x + fx * a - rx * out, y0 + y, D.z + fz * a - rz * out);
    const N = NAME_BOARD, named = hasSign(stop.site!.fac as never), name = by(0, N.y + N.h / 2, N.out), box = (w: number, a: number, b: number, out: number) => [-w, w].flatMap((q) => [a, b].map((y) => by(q, y, out)));
    const door = box(1.6, 0, 3, 0), board = named ? box(N.w / 2, N.y, N.y + N.h, N.out) : [], tail = [0.2, 3.4].flatMap((y) => [lay.bedRear - 1, lay.bedRear + 5].map((x) => ship(x, y)));
    const first = [...(named ? board : box(3.6, 0, 5, 0)), ...door], all = [...board, ...door, ...tail], sees = [by(0, 1.6, 0.3), ship(lay.bedRear - 0.3, 1.8), ship(lay.bedRear - 2, 0.9, 3), ...(named ? [name] : [])];
    const hull = [{ x: P.x, z: P.z, h: P.h, ax0: ex.rear, ax1: ex.front, hw: 1.3, top: y1 + 3.8 }], hovers = y1 - y0 > 3;   // (one that hovers hides nothing on the deck)
    const c = new THREE.Vector3(), look = new THREE.Vector3(); let best = -Infinity;
    for (const [a, l, y] of TOWN_CAMS) {
      const along = Math.min((D.x - P.x) * fx + (D.z - P.z) * fz, lay.bedRear) + a;
      c.set(P.x + fx * along - rx * l, y0 + y, P.z + fz * along - rz * l);
      if (OCCLUSION.clearance(c, 1.6) < 1.6 || deckAcross(decks, c, c, 1.6)) continue;
      let sc = 0;
      for (const p of sees) sc -= 3 * (deckAcross(decks, c, p) ? 1 : OCCLUSION.blocked(c, p, hovers ? [] : hull, p === name ? 1.9 : 0.6));
      const face = l / Math.hypot((c.x - D.x) * fx + (c.z - D.z) * fz, l), fov = this.frameFit(c, all, look, null, 1.12, 62);
      sc += 1.5 * face - Math.max(0, fov - 40) / 8 - Math.abs(a + 4) * 0.03 - Math.abs(y - 5.4) * 0.08;
      if (sc <= best) continue;
      best = sc; this.townPos.copy(c);
    }
    if (best < -4) return false;
    c.copy(this.townPos); this.townDoor.copy(by(0, 1.6, 0.3));
    this.townFov = this.frameFit(c, all, this.townLook, null, 1.12, 62);
    this.townTele = Math.min(this.townFov, this.frameFit(c, first, this.townOpen, null, 1.3));
    if (named) this.townTele = Math.min(this.townTele, Math.atan(N.h * 128 / TOWN_READ / 2 / c.distanceTo(name)) * 360 / Math.PI);
    this.townTight = Math.min(this.townFov, Math.atan(TOWN_WORK / 2 / c.distanceTo(this.townDoor)) * 360 / Math.PI);
    // Where the ship's nose comes into the first frame.
    const fwd = this.townOpen.clone().sub(c).normalize(), right = new THREE.Vector3().crossVectors(fwd, this.up).normalize(), up = new THREE.Vector3().crossVectors(right, fwd), tan = Math.tan(this.townTele * Math.PI / 360), q = new THREE.Vector3();
    this.townEnd = st.stopS; this.townCut = st.stopS - 8;
    for (let s = Math.max(0, st.stopS - TOWN_FROM); s < st.stopS - 8; s += 0.5) {
      const p = path.eval(Math.min(path.length, s + ex.front - 0.6), this.pose); q.set(p.x, j.pathY(s) + 1.8, p.z);
      const hid = deckAcross(decks, c, q) || OCCLUSION.blocked(c, q, [], 1) > AIR_HIDDEN; q.sub(c);
      const z = q.dot(fwd);
      if (!hid && z > 1 && Math.abs(q.dot(right) / z) < tan * this.cam.aspect * 0.97 && Math.abs(q.dot(up) / z) < tan * 0.85) { this.townCut = s; break; }
    }
    return true;
  }
  // Seconds until the truck drives into the name sign's frame: at its speed, or braking evenly to
  // a stop at the kerb if that takes longer.
  private curbLead(j: Journey): number {
    const st = j.st, x = this.curbEnter - (st.s + this.ext(st.truck).front);
    if (x <= 0) return 0;
    const v = Math.max(st.v, 0.5), rem = Math.max(st.stopS - st.s, x + 0.01), a = v * v / (2 * rem);
    return Math.max(x / v, (v - Math.sqrt(Math.max(0, v * v - 2 * a * x))) / a);
  }

  // ---- road coverage --------------------------------------------------------------------------
  // The truck coming up to a freeway's on-ramp, on it or on the freeway into town, or going down
  // its off-ramp (the way into a city that has the truck take the freeway).
  private freewayPhase(j: Journey): "up" | "under" | null {
    const r = j.country, st = j.st;
    if (r && r.inp.toFreewayMerge && j.countryU >= 0) {
      const d = r.gateS - j.countryS;
      if (d > 520 && d < 760) return "under";   // (the on-ramp's way across under the freeway)
      return d < 850 && d > -FW_OFF_D - 10 ? "up" : null;
    }
    if (st.mode === "drive" && j.path?.route.garageOut?.kind) {   // (down an off-ramp, either kind)
      if (j.path.yAt(st.s) > FW_BELOW) return "up";
      return st.s < (j.path.ramps[0]?.s1 ?? 0) + 40 ? "under" : null;   // (out at the foot of the off-ramp, under the freeway)
    }
    return null;
  }
  // A tunnel close ahead (or the truck in one): from its cutting until the truck is out the far end.
  private tunnelAhead(j: Journey) {
    const r = j.country;
    if (!r || j.countryU < 0) return false;
    const s = j.countryS;
    return !!r.tunnelAt(s + Math.max(j.st.v, 8) * 8, CUT_RUN + 20) || !!r.tunnelAt(s, 25);
  }
  // Whether the truck is in the streets of a town whose follow is the stroll.
  private strolls(j: Journey) { return j.st.mode === "drive" && !!j.path && !!j.plan.graph.quarters(); }
  private marvelAhead(j: Journey) { return j.marvelWithin(MARVEL_NEAR); }
  // The setups that can be used from here, with the truck where it is and the road ahead as it is.
  private roadOptions(inp: DirectorInput): RoadShot[] {
    const j = inp.journey, st = j.st, ex = this.ext(inp.truck.model);
    if (this.air > 0) {
      return [this.airShot(j)];
    }
    const out: RoadShot[] = this.hungAhead(j, "high", HUNG_S) ? ["chase"] : ["chase", "high"];
    if (st.mode === "drive" && j.path) {
      const v = Math.max(st.v, 4);
      if (st.s + ex.front + 10 + v * 10 < j.path.length) out.push("lead");
      // Side tracking wants a straight run.
      if (!this.turnWithin(j, -8, v * 10 + 20) && st.v > 3 && !this.hungAhead(j, "track", HUNG_S)) out.push("track");
    } else if (j.country) out.push("lead", "track", "aerial");
    // Up to a marvel and through it: the follow from above, which its own camera takes over from and gives back to (marvel-show.ts).
    if (this.marvelAhead(j)) return ["high"];
    if (this.strolls(j)) return ["stroll"];
    // Into a tunnel: only the rigs that ride low on the road go in with the truck.
    if (this.tunnelAhead(j)) return out.filter((o) => o === "chase" || o === "lead");
    // On and off a freeway: from above, so the ramps and the merge read; but from behind, low,
    // while the truck crosses under it.
    const fw = this.freewayPhase(j);
    if (fw === "under") return ["chase"];
    // (The aerial swings out over the deck, so not while the truck is still climbing to it.)
    if (fw === "up") return j.country && j.country.truckY(j.countryS) > FW_BELOW ? ["high", "aerial"] : ["high"];
    // In a hill town, none whose spot stands over raised ground (raisedAt).
    // Nor one that suits the grade badly (slopeBars).
    if (!j.plan.ground.flat) { const bars = this.slopeBars(j); return out.filter((o) => { if (bars.includes(o)) return false; this.rigShot(inp, o, 0, this.optShot); return !this.raisedAt(j, this.optShot.pos, ex); }); }
    return out;
  }
  // The setups barred on a grade over 8%, now or in the next 60 m: "high" where a stretch of it is
  // straight, as the climb looks level from there, and "lead" where it winds, as that camera meets
  // the oncoming lane. Both are barred where a bend runs out into a straight climb, so that neither
  // is picked for the few seconds before the other rule ends it. (A straight of a winding road
  // between two bends, under 40 m long, is no straight stretch.)
  private slopeBars(j: Journey): RoadShot[] {
    const st = j.st, p = j.path, out: RoadShot[] = [];
    if (st.mode !== "drive" || !p) return out;
    const steep = [0, 20, 40, 60].filter((d) => st.s + d < p.length && Math.abs(p.gradeAt(st.s + d)) > 0.08);
    if (!steep.length) return out;
    const bend = (d: number) => Math.abs(p.eval(THREE.MathUtils.clamp(st.s + d, 0, p.length), this.pose2).k) > 0.015;
    if ([-10, 0, 10, 20, 30].some(bend) && !this.turnWithin(j, -12, 40)) out.push("lead");
    if (steep.some((d) => ![-20, -10, 0, 10, 20].some((e) => bend(d + e)))) out.push("high");
    return out;
  }
  private optShot: Shot = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  // ---- a flown town ---------------------------------------------------------------------------
  // How far the truck is up into the air, 0 (on the ground, and in every other town) to 1, and the
  // rigs with it from the road's to the air's (AIR).
  private air = 0;
  // The one that suits where a flying truck is: the follow, towards the town as it comes to it and all through it, and back at the town
  // from ahead of it as it leaves, so there is a city in the frame.
  private airShot(j: Journey): RoadShot {
    const st = j.st, r = j.country, P = j.path;
    if (r) return !r.inp.toLanes || r.inp.fromLanes && j.countryS < r.gateS / 2 || r.gateS - j.countryS > TOWN_FAR ? "lead" : "chase";
    return P && st.stops[0]?.kind === "depart" && P.length - st.s < TOWN_OUT ? "lead" : "chase";
  }
  // Where setup `kind` stands when the truck is `d` m further along its route: false off the route.
  private airHull = stillHull();
  private airRig(j: Journey, kind: RoadShot, d: number, out: THREE.Vector3, near = this.dodge, high = this.dodgeUp): boolean {
    const [back, lat, up0] = AIR[kind === "aerial" || kind === "stroll" ? "chase" : kind], ex = this.ext(j.st.truck), P = j.path;
    const up = kind === "chase" ? high : up0;
    let k = 1, wide = 0;
    if (P && j.st.mode === "drive" && kind !== "track") {
      // (Left behind by a pull-away, a climb or a dive, or caught up from ahead, and swung wide of a turn: flight.ts ANTICS.)
      const H = hullOnPath(this.airHull, P, j.st.s - (1 - j.alpha) * j.lastStep + d, Math.max(j.st.v, d ? HUNG_V : 0), !P.route.dock);
      k = 1 + (kind === "lead" ? -0.6 : 1) * ANTICS.lag * H.spring;
      wide = ANTICS.bank ? -ANTICS.swing * H.bank / ANTICS.bank : 0;
    }
    if (kind === "chase" && P && j.st.mode === "drive") {
      const s = j.st.s - (1 - j.alpha) * j.lastStep + ex.center + d, t = Math.sin(wrapAngle(P.peek(s, this.pose).h - P.peek(s + back, this.pose).h) / 2);
      k *= 1 - AIR_TURN * Math.min(1, 2 * t * t);
    }
    // (Drawn in, it stays clear of a long ship's tail.)
    if (kind === "chase") k = Math.max(k * near, Math.min(1, ((ex.front - ex.rear) / 2 + 4.5) / -back));
    const ds = ex.center + back * k;
    if (this.onRoute(j, ds + d, lat + wide, up, out, !this.atDock)) return true;
    // (Out on the road, at the height of its climb there.)
    const r = j.country, dy = r ? r.truckY(j.countryS + ds) - r.truckY(j.countryS) : 0;
    this.atRef(out, ex.center, ds - ex.center, up + dy, lat + wide);
    return !!r;
  }
  // Moves the follow where it stays clear for the next AIR_LOOK s (AIR_DODGE), or else for the longest.
  private dodgeStep(j: Journey, dt: number) {
    if (j.st.mode !== "drive" || !j.path || !this.started) { this.dodge = 1; this.dodgeUp = AIR.chase[2]; this.dodgeV = this.dodgeUpV = 0; return; }
    let to = AIR_DODGE[0], most = -1;
    for (const q of AIR_DODGE) { const c = this.airClear(j, "chase", AIR_LOOK, q); if (c > most) { most = c; to = q; } if (c >= AIR_LOOK) break; }
    [this.dodge, this.dodgeV] = springStep(this.dodge, this.dodgeV, to[0], AIR_EASE, dt);
    [this.dodgeUp, this.dodgeUpV] = springStep(this.dodgeUp, this.dodgeUpV, to[1], AIR_EASE, dt);
  }
  // How far the camera's aim is behind a flying truck that turns: off the frame's middle by `k` of ANTICS.whip.
  private late(inp: DirectorInput, s: Shot, k: number) {
    const H = inp.truck.hull;
    if (!H || !ANTICS.bank) return;
    s.sx = (s.sx ?? 0) + 0.6 * k * ANTICS.whip * H.bank / ANTICS.bank * this.facing(s);
  }
  // How far a shot looks the way the truck points (1) or back at it (-1).
  private facing(s: Shot) { const x = s.look.x - s.pos.x, z = s.look.z - s.pos.z; return (x * this.F.x + z * this.F.z) / Math.max(1e-3, Math.hypot(x, z)); }
  // Where across the frame the truck goes for the town's middle to be more in it: 0 well inside the town.
  private lean(j: Journey, s: Shot, kind: RoadShot): number {
    const C = townMiddle(j.plan.graph);
    const vx = s.look.x - s.pos.x, vz = s.look.z - s.pos.z, cx = C.x - s.pos.x, cz = C.z - s.pos.z, d = Math.hypot(cx, cz);
    const right = (cz * vx - cx * vz) / (Math.max(d, 1) * Math.max(Math.hypot(vx, vz), 1));
    return -right * AIR[kind === "aerial" || kind === "stroll" ? "chase" : kind][4] * smoother((d - 50) / 90);
  }
  // Whether a flying truck's camera at p has a deck, a tower or a tube against it, or between it and the truck's middle c.
  private airSpoiled(j: Journey, p: THREE.Vector3, c: THREE.Vector3) {
    return deckAcross(j.plan.decks, p, c, AIR_CLEAR) || OCCLUSION.clearance(p, AIR_CLEAR) < AIR_CLEAR || OCCLUSION.blocked(p, c, [], 3) > AIR_HIDDEN;
  }
  // Whether a wall or a deck's side stands close before a camera at p looking at c, over a third of the frame or more.
  private walled(j: Journey, p: THREE.Vector3, c: THREE.Vector3, fov: number) {
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1, half = Math.tan(fov * Math.PI / 360) * this.cam.aspect, q = this.v6;
    let n = 0;
    for (const k of WALL_COLS) {
      const a = Math.atan(k * half), f = WALL_NEAR * Math.cos(a) / d, r = WALL_NEAR * Math.sin(a) / d;
      q.set(p.x + dx * f - dz * r, p.y, p.z + dz * f + dx * r);
      if (deckAcross(j.plan.decks, p, q) || OCCLUSION.blocked(p, q, [], 0, 0) > AIR_HIDDEN) n++;
    }
    return n > 1;
  }
  // How many of the next `secs` seconds' driving setup `kind` stays clear for.
  private airClear(j: Journey, kind: RoadShot, secs: number, at: [number, number] = [1, AIR.chase[2]]): number {
    if (j.st.mode !== "drive" || !j.path) return secs;
    const ex = this.ext(j.st.truck), v = Math.max(j.st.v, HUNG_V);
    for (let t = 0; t <= secs; t += 0.25) {
      if (ex.center + t * v + j.st.s > j.path.length) return secs;
      if (!this.airRig(j, kind, t * v, this.hungP, at[0], at[1]) || !this.onRoute(j, ex.center + t * v, 0, 1.8, this.sightC) || this.airSpoiled(j, this.hungP, this.sightC) || (t % 1 === 0 && this.walled(j, this.hungP, this.sightC, AIR[kind === "aerial" || kind === "stroll" ? "chase" : kind][3]))) return t;
    }
    return secs;
  }
  // Whether the truck is on the stretch of its climb or dive that has its own shot: a town's route
  // with room for one, and a spot that sees all of it.
  private climbing(j: Journey): boolean {
    const st = j.st, c = st.mode === "drive" && j.path ? j.path.route.climb : undefined;
    if (!j.plan.flown || !c || c.s1 - c.s0 < CLIMB_MIN) return false;
    const key = st.city * 100000 + st.stopsDone;
    if (key !== this.climbKey) {
      if (st.s < c.s0 || st.s < TOWN_GONE) { if (st.s > c.s0 - CLIMB_AHEAD) this.climbAhead(j); return false; }
      this.climbKey = key; const C = this.climbAhead(j, true); this.climbOk = !!C;
      if (C) { this.climbPos.copy(C.pos); this.climbFrom = C.from; this.climbTo = C.to; }
    }
    return this.climbOk && st.s >= this.climbFrom && st.s < this.climbTo;
  }
  // Whether that shot begins within `secs`.
  private climbSoon(j: Journey, secs: number): boolean {
    const st = j.st, c = st.mode === "drive" && j.path && j.plan.flown ? j.path.route.climb : undefined, to = st.s + Math.max(st.v, 4) * secs;
    if (!c || c.s1 - c.s0 < CLIMB_MIN || to < c.s0 || st.s > c.s1) return false;
    const C = this.climbAhead(j, true);
    return !!C && st.s < C.from && to >= C.from;
  }
  // Whether the shot of the stop ahead in a flown town is due within `secs`.
  private stopSoon(j: Journey, secs: number): boolean {
    const st = j.st, stop = st.stops[0];
    return !!j.plan.flown && st.mode === "drive" && !!j.path && !!stop?.site && stop.kind !== "depart" && stop.kind !== "swap" && !j.isDockStop(stop)
      && st.stopS - st.s < TOWN_FROM + st.v * secs && this.townStop(j) && st.s >= this.townCut - Math.max(st.v, 1) * secs;
  }
  // The shot of the climb on the way to the next stop, planned CLIMB_PIECES spots a frame from CLIMB_AHEAD m before the climb, so that no
  // frame has all of it to do and the town is built round it by then. What is left when it is asked for is done then. (It hangs on the way alone, not on where
  // the truck is by then, and it is kept through a frame's part-tick.)
  private climbPlanned: { path: Path; steps: Steps<ClimbShot | null>; shot?: ClimbShot | null } | null = null;
  private climbAhead(j: Journey, whole = false): ClimbShot | null {
    const P = j.path!, c = P.route.climb!;
    if (this.climbPlanned?.path !== P) this.climbPlanned = { path: P, steps: this.climbSteps(j, P, c.s0, c.s1) };
    const C = this.climbPlanned;
    for (let i = 0; C.shot === undefined && (whole || i < CLIMB_PIECES); i++) { const r = C.steps.next(); if (r.done) C.shot = r.value; }
    return C.shot ?? null;
  }
  // Of spots over the street from the climb's start to past its end, at heights from its lowest to over its highest, the one that
  // sees the most of it, nearest, most from above, where the drop is in the frame, and looking in at the town.
  private *climbSteps(j: Journey, P: Path, s0: number, s1: number): Steps<ClimbShot | null> {
    const ex = this.ext(j.st.truck), decks = j.plan.decks, mid = (s0 + s1) / 2, pose = { x: 0, z: 0, h: 0, k: 0 }, pos = new THREE.Vector3();
    const a = mid - CLIMB_HALF < s0 + CLIMB_SOON ? s0 : mid - CLIMB_HALF, b = P.length - s1 < 60 ? P.length : Math.min(s1, mid + CLIMB_HALF);
    if (b - a < CLIMB_MIN) return null;
    const spot = (s: number, lat: number, y: number, out: THREE.Vector3) => { P.peek(Math.max(0, s), pose); return out.set(pose.x + Math.sin(pose.h) * lat, y + P.yAt(Math.max(0, s)), pose.z + Math.cos(pose.h) * lat); };
    const pts: THREE.Vector3[] = [], step = (Math.min(b, P.length - ex.center) - a) / 8, hides = (p: THREE.Vector3, c: THREE.Vector3) => (deckAcross(decks, p, c) ? 1 : OCCLUSION.blocked(p, c, [], 3));
    for (let i = 0; i <= 8; i++) pts.push(spot(Math.min(P.length, a + step * i + ex.center), 0, 1.9, new THREE.Vector3()));
    const lo = Math.min(P.yAt(a), P.yAt(b)), hi = Math.max(P.yAt(a), P.yAt(b)), c = new THREE.Vector3(), M = townMiddle(j.plan.graph);
    let best = -Infinity;
    for (let s = a - 5; s < Math.min(b + 25, P.length); s += 9) for (const lat of [-9.2, -7]) for (const y of [lo + 2, (lo + hi) / 2 + 2, hi + 3, hi + 8]) {
      yield;
      spot(s, lat, 0, c); c.y = y;
      if (OCCLUSION.clearance(c, 1.5) < 1.5 || deckAcross(decks, c, c, 1.5)) continue;
      let sc = 0, near = Infinity;
      for (const p of pts) near = Math.min(near, c.distanceTo(p));
      if (near < 7.5) continue;
      for (const [i, p] of pts.entries()) {
        if (sc + (pts.length - i) <= best) break;   // (it can't come out the best)
        const d = c.distanceTo(p);
        sc += -4 * hides(c, p) - Math.max(0, d - 30) / 30 + THREE.MathUtils.clamp((c.y - p.y) / 20, -0.6, 0.6)
          + 0.4 * ((p.x - c.x) * (M.x - c.x) + (p.z - c.z) * (M.z - c.z)) / Math.max(1, Math.hypot(p.x - c.x, p.z - c.z) * Math.hypot(M.x - c.x, M.z - c.z));
      }
      if (sc > best) { best = sc; pos.copy(c); }
    }
    if (best === -Infinity) return null;
    // (It opens once the truck is in sight and near enough, and ends before it goes behind a corner or too far off. There is no shot rather than one that loses it on the way, or a short one.)
    const hid = pts.map((p) => hides(pos, p) > AIR_HIDDEN);
    let from = hid[0] ? a + step : a, to = hid[pts.length - 1] ? a + step * (pts.length - 2) : b;
    const far = (s: number) => spot(Math.min(P.length, s + ex.center), 0, 1.9, c).distanceTo(pos) > CLIMB_FAR;
    while (from < to && far(from)) from += 2;
    while (to > from && far(to)) to -= 2;
    return hid.filter((h) => h).length > 1 || to - from < CLIMB_MIN ? null : { pos, from, to };
  }

  // Start a road setup (`kind`, or the next in the rotation), gliding there over `blend` seconds
  // from where the camera is now (0: a cut). The next comes from `from`.
  private startRoad(inp: DirectorInput, kind: RoadShot | null, blend = 0, from?: RoadShot[]) {
    const j = inp.journey, st = j.st;
    const prev = this.road;
    this.roadCount++;
    if (!kind) {
      // Weighted rotation, the follow most often; never the same setup twice running.
      const W: Record<RoadShot, number> = { chase: 3, high: 2, lead: 1.5, track: 1.5, aerial: 1.5, stroll: 1 };
      let pool = (from ?? this.roadOptions(inp)).filter((o) => o !== prev);
      if (!pool.length) pool = this.air > 0 ? [this.airShot(j)] : [this.hungAhead(j, "high", HUNG_S) ? "chase" : "high"];
      let sum = 0; for (const o of pool) sum += W[o];
      let r = hash3(this.roadCount, 5, st.city, this.seed, 0x7d1) * sum;
      kind = pool[pool.length - 1];
      for (const o of pool) { r -= W[o]; if (r < 0) { kind = o; break; } }
    }
    this.road = kind;
    this.roadStart = this.time;
    const [a, b] = ROAD_LEN[kind];
    this.roadLen = a + (b - a) * hash2(this.roadCount, 11, this.seed);
    // (The glide's length is settled on its first frame, once it is known how far round the truck
    // it has to swing: see roadCoverage.)
    this.blendLen = blend > 0 ? -blend : 0;
    this.blendStart = this.time; this.haveRig = false;
    if (blend > 0) this.glideFrom();
  }
  // Start a glide from where the camera stood against the truck on the last tick (blendPos).
  private glideFrom() {
    this.blendPos.copy(this.camRel); this.blendLook.copy(this.lookRel); this.blendFov = this.cam.fov;
  }
  // Where the camera stands against the truck (offsets as blendPos's), taken once both are placed for
  // the tick: the truck has moved on by the time a glide starts, and an offset from its new place to
  // the camera's old one would leave the camera a tick's drive behind.
  private keepRel(truck: Truck) {
    this.truckFrame(truck);
    const C = this.at(this.v3, this.ext(truck.model).center, 0, 0), h = this.refYaw;
    const fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
    const rel = (p: THREE.Vector3, out: THREE.Vector3) => { const dx = p.x - C.x, dz = p.z - C.z; return out.set(dx * fx + dz * fz, p.y - this.T.y, dx * rx + dz * rz); };
    rel(this.pos, this.camRel);
    rel(this.cam.getWorldDirection(this.v4).multiplyScalar(14).add(this.pos), this.lookRel);
  }

  private roadCoverage(inp: DirectorInput, s: Shot): Shot {
    const j = inp.journey, st = j.st, truck = inp.truck, ex = this.ext(truck.model);
    // Time for a new setup? Its length is up, or the road no longer suits it (side tracking at a
    // turn, the lead car near the stop): glide on to the next one. (Not on the clock while the truck
    // stands or crawls, at a light or in traffic: the camera has no reason to go anywhere then, so
    // it holds the shot it has till the truck is under way again.)
    let cut = false;
    if (!this.road) { this.startRoad(inp, null); cut = true; }
    // (Flying, there is one that suits, and it glides over to it.)
    else if (this.air > 0) { if (this.airShot(j) !== this.road && !(this.blendLen !== 0 && this.time - this.blendStart < Math.abs(this.blendLen))) this.startRoad(inp, this.airShot(j), GLIDE); }
    else {
      const e = this.time - this.roadStart;
      let done = e >= this.roadLen && Math.abs(st.v) > ROAD_MOVING;
      // (In a town with marvels the camera is often high over the roofs as a shot's time runs out, and a glide down round a corner would go through the
      // houses there: the shot is held till the camera is round it too.)
      if (done && j.plan.graph.quarters() && this.turnWithin(j, -TURN_CLEAR, Math.max(st.v, 3) * GLIDE + TURN_CLEAR)) done = false;
      if (this.road === "track" && this.turnWithin(j, -4, Math.max(st.v, 3) * 3 + 10)) done = true;
      if (this.strolls(j)) done = this.road !== (this.marvelAhead(j) ? "high" : "stroll");
      else if (this.marvelAhead(j)) done = this.road !== "high";
      if (this.road !== "chase" && this.road !== "lead" && this.tunnelAhead(j)) done = true;
      const fw = this.freewayPhase(j);
      if ((fw === "up" && this.road !== "high" && this.road !== "aerial") || (fw === "under" && this.road !== "chase")) done = true;
      if (this.road === "lead" && st.mode === "drive" && j.path && st.s + ex.front + 10 > j.path.length - 2) done = true;
      if (!j.plan.ground.flat && this.road && this.slopeBars(j).includes(this.road) && this.roadOptions(inp).length) done = true;
      // (Something hanging over the street ahead: down behind the truck before it goes under, as under a freeway.)
      const hung = (this.road === "high" || this.road === "track") && this.hungAhead(j, this.road, GLIDE + 1);
      if ((done || hung) && !(this.blendLen !== 0 && this.time - this.blendStart < Math.abs(this.blendLen))) {
        this.startRoad(inp, hung ? "chase" : null, GLIDE);
      }
    }
    this.variant = this.road;
    let e = this.time - this.roadStart, u = this.roadLen > 0 ? e / this.roadLen : 0;
    let onRoute = this.rigShot(inp, this.road as RoadShot, u, s);
    // In a hill town a rig whose spot stands over raised ground would film the lot's edge, its
    // grass and its trees from beside or above the truck (raisedAt): a cut to a setup clear of it,
    // where there is one. So too a rig in what hangs over the street, or looking at its top.
    const clear = !cut && !this.air && this.spoiled(j, s.pos, ex) ? this.roadOptions(inp).filter((o) => { if (o === this.road) return false; this.rigShot(inp, o, 0, this.optShot); return !this.spoiled(j, this.optShot.pos, ex); }) : [];
    if (clear.length) {
      this.startRoad(inp, null, 0, clear); cut = true;
      this.variant = this.road; e = 0; u = 0;
      onRoute = this.rigShot(inp, this.road as RoadShot, u, s);
    }
    // In town a truck-relative rig can swing over a block at a corner: keep it out of buildings.
    if (!onRoute && st.mode === "drive" && !this.air && this.avoidBuildings) this.avoidBuildings(s.pos, truck.root.position, true);
    // The glide in from the last setup (or the stop's camera): travelling with the truck, it
    // swings round it (angle, distance and height eased together), never through or over it, and
    // takes longer the further round it goes, so the view turns at an easy pace.
    const rel = (p: THREE.Vector3, out: THREE.Vector3) => {
      const c = this.at(this.v4, ex.center, 0, 0), h = this.refYaw, dx = p.x - c.x, dz = p.z - c.z;
      return out.set(dx * Math.cos(h) - dz * Math.sin(h), p.y - this.T.y, dx * Math.sin(h) + dz * Math.cos(h));
    };
    // (If the rig's spot jumps, as when the truck's route is replaced at a stop, glide there.)
    {
      const to = rel(s.pos, this.v1b);
      const jumped = this.haveRig && to.distanceTo(this.lastRig) > 2;
      this.lastRig.copy(to); this.haveRig = true;
      if (jumped && !cut) { this.glideFrom(); this.blendLen = -1.5; this.blendStart = this.time; }
    }
    const eb = this.time - this.blendStart;
    if (this.blendLen < 0) {
      // Which way round, settled now and kept (a half turn could go either way): by the truck's
      // left, the street side the coverage keeps to.
      const to = rel(s.pos, this.v1b), b = this.blendPos, a0 = Math.atan2(b.z, b.x);
      let d = wrapAngle(Math.atan2(to.z, to.x) - a0);
      if (Math.abs(d) > 0.6 * Math.PI && Math.sin(a0 + d / 2) > 0) d -= Math.sign(d) * 2 * Math.PI;
      this.blendA1 = a0 + d;
      this.blendLen = -this.blendLen + 6 * Math.abs(d) / Math.PI;   // (+6 s for a half turn)
      // In a hill town a swing that would pass over raised ground, or behind it from the truck
      // (raisedAt), is a cut instead, decided here so the move is never cut off part way. (The
      // swing is sampled as planned now, toward the rig's spot as it is now.) So too a swing through or
      // over what hangs over the street.
      if (!j.plan.ground.flat || OCCLUSION.hanging || j.plan.freeway) {
        const r0 = Math.hypot(b.x, b.z), r1 = Math.hypot(to.x, to.z);
        this.v6.copy(this.pos);
        for (const k of [0.1, 0.25, 0.5, 0.75, 1]) {
          const a = a0 + d * k, r = r0 + (r1 - r0) * k;
          this.atRef(this.v5, ex.center, Math.cos(a) * r, b.y + (to.y - b.y) * k, Math.sin(a) * r);
          if (this.spoiled(j, this.v5, ex, this.v6)) { this.blendLen = 0; cut = true; break; }
          this.v6.copy(this.v5);
        }
      }
    }
    if (this.blendLen > 0 && eb < this.blendLen) {
      const k = smoother(eb / this.blendLen), b = this.blendPos, l = this.blendLook;
      const to = rel(s.pos, this.v1b);
      // (The target's angle, kept continuous with last frame's: never a jump to the other way round.)
      const a0 = Math.atan2(b.z, b.x), a1 = this.blendA1 = this.blendA1 + wrapAngle(Math.atan2(to.z, to.x) - this.blendA1);
      const r0 = Math.hypot(b.x, b.z), r1 = Math.hypot(to.x, to.z);
      const a = a0 + (a1 - a0) * k, r = r0 + (r1 - r0) * k, y = b.y + (to.y - b.y) * k;
      // (In a hill town a swing over raised ground cuts to the rig instead, as one into what hangs does: spoiled.)
      // (In a town with marvels the swing keeps between the house fronts: SWING_LAT.)
      let lat = Math.sin(a) * r;
      const free = Math.max(0.6 * SWING_LAT, Math.abs(b.z), Math.abs(to.z)), over = Math.abs(lat) - free;
      if (over > 0 && free < SWING_LAT && st.mode === "drive" && !this.air && j.plan.graph.quarters()) lat = Math.sign(lat) * (free + (SWING_LAT - free) * Math.tanh(over / (SWING_LAT - free)));
      this.atRef(this.v5, ex.center, Math.cos(a) * r, y, lat);
      if (this.spoiled(j, this.v5, ex, this.pos)) { this.blendLen = 0; s.cut = true; return s; }
      s.pos.copy(this.v5);
      const lt = rel(s.look, this.v1b);
      this.atRef(s.look, ex.center, l.x + (lt.x - l.x) * k, l.y + (lt.y - l.y) * k, l.z + (lt.z - l.z) * k);
      s.sx = (s.sx ?? 0) * k; s.sy = (s.sy ?? 0) * k;
      s.fov = this.blendFov + ((s.fov ?? FOV) - this.blendFov) * k;
    } else if (cut) s.cut = true;

    return s;
  }
  private blendFov = FOV;

  // A follow rig `back` metres behind the truck's centre, `lat` to its right, at height y: on the
  // route where it can be (it stays over the street round corners; true), else in the smoothed
  // heading's frame. (Leaving a dock, the route behind the truck is inside the building.)
  private rig(j: Journey, back: number, lat: number, y: number, out: THREE.Vector3, ex: ReturnType<typeof truckExtents>) {
    if (this.onRoute(j, ex.center - back, lat, y, out, !this.atDock)) return true;
    this.atRef(out, ex.center, -back, y, lat);
    return false;
  }

  // A road setup's rig, `u` of the way through it: its spot and framing into s; false where its
  // spot is off the route (in the smoothed heading's frame).
  private rigShot(inp: DirectorInput, kind: RoadShot, u: number, s: Shot): boolean {
    const j = inp.journey, st = j.st, ex = this.ext(inp.truck.model), L = ex.front - ex.rear;
    const C = this.at(this.v3, ex.center, 1.5, 0);
    let onRoute = true;
    switch (kind) {
      case "chase": {
        // Follow car: low behind and a little left, the truck in the lower middle, the road ahead
        // above it; a slow push in over the shot.
        const back = 8 + L * 0.5 - 2 * smoother(u);
        onRoute = this.rig(j, back, -1.4, 4.0, s.pos, ex);
        this.at(s.look, ex.center + 3, 1.6, 0); s.sy = -0.12; s.fov = 34;
        break;
      }
      case "stroll": {
        const [back, lat, up, fov, sy] = STROLL_RIG;
        onRoute = this.rig(j, back + L * 0.5, lat, up, s.pos, ex);
        this.at(s.look, ex.center, 1.5, 0); s.sy = sy; s.fov = fov;
        if (j.path) s.sx = -STROLL_LEAN * surrealLean(j.path, j.plan, st.s - (1 - j.alpha) * j.lastStep + ex.center - back - L * 0.5);
        break;
      }
      case "high": {
        const back = HIGH_BACK + L * 0.5;
        onRoute = this.rig(j, back, HIGH_LAT, HIGH_UP, s.pos, ex);
        this.at(s.look, ex.center + 5, 0.8, 0); s.sy = -0.2; s.fov = 36;
        break;
      }
      case "lead": {
        // Lead car: ahead and a little left, looking back at the cab coming on.
        const ahead = ex.front + 10;
        const ll = st.mode === "drive" ? -1.6 : -3.2, lh = st.mode === "drive" ? 2.6 : 3.2;
        if (!this.onRoute(j, ahead, ll, lh, s.pos, false)) { this.atRef(s.pos, ex.center, ahead - ex.center, lh, ll); onRoute = false; }
        this.at(s.look, ex.center + L * 0.15, 1.7, 0); s.sy = -0.05; s.fov = 32;
        break;
      }
      case "track": {
        // Side tracking from the left, level with the truck, which travels right to left with
        // room ahead of it.
        const lat = st.mode === "drive" ? TRACK_LAT : -(j.country ? j.country.laneAt(j.countryS) : 1.85) - 11;
        if (!this.onRoute(j, ex.center + 1.5, lat, 2.0, s.pos)) { this.atRef(s.pos, ex.center, 1.5, 2.0, -12); onRoute = false; }
        s.look.copy(C).setY(this.T.y + 1.7); s.sx = 0.22; s.fov = 38;
        break;
      }
      case "aerial": {
        // A rising reveal of the land: one eased move up and out to the left over the shot, then
        // it holds there.
        const k = smoother(u * 1.25);
        const back = 14 + 18 * k, lat = -6 - 16 * k, h = 4.5 + 22 * k;
        onRoute = this.rig(j, back, lat, h, s.pos, ex);
        this.at(s.look, ex.center + 4 + 10 * k, 1.2, 0); s.sy = -0.1 - 0.15 * k; s.fov = 40;
        break;
      }
    }
    if (this.air > 0 && kind !== "aerial" && kind !== "stroll") {
      const A = AIR[kind], on = this.airRig(j, kind, 0, this.v5), k = this.air;
      s.pos.lerp(this.v5, k);
      this.at(this.v5, ex.center, 1.9, 0); this.v5.y += Math.sin(inp.truck.root.rotation.z) * ex.center;
      s.look.lerp(this.v5, k); s.sx = (s.sx ?? 0) * (1 - k * 0.5) + k * this.lean(j, s, kind); s.sy = (s.sy ?? 0) * (1 - k) + (AIR_SY[kind] ?? 0) * k; s.fov = THREE.MathUtils.lerp(s.fov ?? A[3], A[3], k);
      this.late(inp, s, k);
      return on;
    }
    return onRoute;
  }
  // In a hill town, whether ground near a camera at p would lift it (longday.ts confine) or stand
  // in its view of the truck. It would lift it where, somewhere in the 8 m the camera moves next,
  // the ground stands within 1.2 m of p's height less the distance there. The camera moves from
  // `from` (its last place), or with the truck where that is no move. The ground stands in the
  // view where it rises above the line from p to the truck's middle, 1.5 m up, at a fifth, two
  // fifths, three fifths or four fifths of the way.
  private raisedAt(j: Journey, p: THREE.Vector3, ex: ReturnType<typeof truckExtents>, from: THREE.Vector3 | null = null) {
    const gr = j.plan.ground, d = from ? Math.hypot(p.x - from.x, p.z - from.z) : 0;
    const fx = d > 1e-3 ? (p.x - from!.x) / d : this.F.x, fz = d > 1e-3 ? (p.z - from!.z) / d : this.F.z;
    for (let k = 0; k <= 8; k += 2) if (gr.at(p.x + fx * k, p.z + fz * k) - k > p.y - 1.2) return true;
    const c = this.at(this.sightC, ex.center, 1.5, 0);
    for (let k = 0.2; k < 0.9; k += 0.2) if (gr.at(p.x + (c.x - p.x) * k, p.z + (c.z - p.z) * k) > p.y + (c.y - p.y) * k) return true;
    return false;
  }
  private sightC = new THREE.Vector3();
  // Whether a road camera at p is badly placed: over or behind raised ground (raisedAt), or with
  // something hanging over the street against it or between it and the truck (occlusion.ts).
  private spoiled(j: Journey, p: THREE.Vector3, ex: ReturnType<typeof truckExtents>, from: THREE.Vector3 | null = null) {
    if (this.air > 0) return this.airSpoiled(j, p, this.at(this.sightC, ex.center, 1.8, 0));
    if (!j.plan.ground.flat && this.raisedAt(j, p, ex, from)) return true;
    return this.hung(p, this.at(this.sightC, ex.center, 1.5, 0));
  }
  private hung(p: THREE.Vector3, c: THREE.Vector3, posts = false) {
    if (p.y > (this.underDeck?.(p.x, p.z) ?? Infinity)) return true;
    return OCCLUSION.hanging > 0 && (OCCLUSION.under(p.x, p.y, p.z) < p.y || OCCLUSION.hangsAcross(p, c, posts));
  }
  // Whether something hanging over the street would spoil a setup anywhere the truck goes in the next
  // `secs` seconds: the high camera's, which alone rides above it, or side tracking's, which looks
  // between its posts. (Only what has streamed in is known, which reaches further than that.)
  private hungAhead(j: Journey, kind: "high" | "track", secs: number) {
    if ((!OCCLUSION.hanging && !j.plan.freeway) || j.st.mode !== "drive") return false;
    if (this.air > 0) return this.airClear(j, kind, secs) < secs;
    const ex = this.ext(j.st.truck), high = kind === "high", at = high ? ex.center - HIGH_BACK - (ex.front - ex.rear) * 0.5 : ex.center + 1.5;
    for (let d = 0, n = Math.max(j.st.v, HUNG_V) * secs; d <= n; d += 2) {
      if (!this.onRoute(j, at + d, high ? HIGH_LAT : TRACK_LAT, high ? HIGH_UP : 2, this.hungP) || !this.onRoute(j, ex.center + d, 0, 1.5, this.sightC)) return false;
      if (this.hung(this.hungP, this.sightC, !high)) return true;
    }
    return false;
  }
  private hungP = new THREE.Vector3();

  // ---- load coverage --------------------------------------------------------------------------
  // The whole stop in one setup, locked off, the operator panning with the driver: the camera that
  // filmed the truck in ("hold", easing in closer as the work starts) or the one that sees the work
  // best. A long load cuts once to a second angle, as the driver sets off on a trip half way through.
  private loadCoverage(inp: DirectorInput, ph: ReturnType<Journey["dwellPhase"]>, s: Shot): Shot {
    const truck = inp.truck, ex = this.ext(truck.model);
    let key = this.loadAltDone ? this.loadAlt : this.loadMaster;
    if (inp.journey.plan.flown && !this.atDock && this.townStop(inp.journey)) return this.townWork(inp, ph, s);
    // (One of Otherwise's impossible stops has a camera of its own from when the truck is opened until the driver is back in the cab.)
    const odd = ph.phase === "startup" || ph.phase === "enter" ? null : oddShot(inp.journey.chores, inp.journey.choreStart, inp.journey.st.modeTime - DWELL.park);
    if (odd) {
      this.at(s.pos, odd.pos.x, odd.pos.y, odd.pos.z); this.at(s.look, odd.look.x, odd.look.y, odd.look.z);
      s.fov = odd.fov; s.pan = 8; s.cutaway = false; s.cut = this.loadShot !== "odd"; this.loadShot = this.variant = "odd"; this.anchorPos.copy(s.pos);
      return s;
    }
    if (this.viewOn) { s.cut = this.loadShot === "odd"; this.loadShot = this.variant = "view"; this.anchorPos.copy(this.viewOn.pos); return this.viewShot(this.viewOn, s); }
    if (ph.phase === "load" && !this.loadAltDone && this.loadAlt && this.close === "none" && ph.len > LOAD_ALT_AFTER) {
      const ci = ph.chore ? inp.journey.chores.indexOf(ph.chore) : -1;
      if (this.loadSegChore >= 0 && ci !== this.loadSegChore && (ph.chore?.kind === "walk" || ph.chore?.kind === "fetch") && ph.t > ph.len * 0.45 && ph.len - ph.t > 12) { this.loadAltDone = true; key = this.loadAlt; }
      this.loadSegChore = ci;
    }
    // (By barge at the Sorting Hall's dock.)
    if (inp.journey.chores[0]?.fly?.barge) key = "bargeTail";
    if (key !== this.loadShot) {
      this.loadCam(key, truck, this.loadPos, this.loadLook);
      s.cut = this.loadShot !== "" || key !== "hold";
      this.loadShot = key;
    }
    s.pos.copy(this.loadPos);
    if (key === "hold") s.pos.lerp(this.pushPos, smoother((this.beatTime - 1.5) / 7));
    // Frame between the setup's centre of interest and the driver; the truck once it starts up.
    if (ph.phase === "startup") this.at(s.look, ex.center + 1, 1.5, 0);
    else { s.look.copy(this.loadLook); if (inp.driver && !this.byLock && key !== "bargeTail") s.look.lerp(inp.driver, 0.5); }
    s.pan = 2.2; s.cutaway = false;
    // (Held, the lens eases from however the arrival left it to a working width as the camera moves in.)
    s.fov = key === "hold" ? this.holdFov + (34 - this.holdFov) * smoother((this.beatTime - 1.5) / 7) : key === "rear" ? 34 : this.byLock ? 48 : key === "bargeTail" ? 44 : 36;
    this.anchorPos.copy(s.pos);   // (where depart starts from)
    this.variant = key;
    return s;
  }

  // The one camera of a kerb stop in the surreal town (surrealStopView), planned once for each stop from where the truck stands at it. It is null anywhere else, and where no place for it is clear.
  // (What is handed out is a copy, since loading a save writes into viewOn's own vectors.)
  private viewOn: StopView | null = null;
  private viewPlanned: { key: number; view: StopView | null } | null = null;
  private stopView(j: Journey): StopView | null {
    const st = j.st, stop = st.stops[0], key = st.city * 100000 + st.stopsDone;
    if (!j.plan.graph.quarters() || !j.path || !stop?.site || stop.kind === "depart" || stop.kind === "swap" || st.doors === "close" || j.isDockStop(stop)) return null;
    if (this.viewPlanned?.key !== key) this.viewPlanned = { key, view: surrealStopView(j.plan, j.path.peek(st.stopS, this.pose2), this.ext(st.truck), this.cam.aspect) };
    const v = this.viewPlanned.view;
    return v && { ...v, pos: v.pos.clone(), look: v.look.clone() };
  }
  private viewShot(v: StopView, s: Shot): Shot {
    s.pos.copy(v.pos); s.look.copy(v.look); s.sx = v.sx; s.sy = v.sy; s.fov = v.fov; s.cutaway = false;
    return s;
  }

  // The work at a flown town's kerb stop, from the stop's one camera (townStop). All of it is in one frame where that is small enough.
  // Else the operator closes in as the crew start, and pans with what they are at: down the tube and back, or with the crane's load.
  private townWork(inp: DirectorInput, ph: ReturnType<Journey["dwellPhase"]>, s: Shot): Shot {
    const j = inp.journey, lay = truckLayout(inp.truck.model), first = j.chores[0]?.fly, B = first?.barge, now = (p: { long: number }, c: { t0: number } | undefined) => (c ? c.t0 + ph.ct : ph.phase === "park" ? 0 : p.long);
    s.cutaway = false; this.variant = "stop"; this.loadShot = "stop";
    // (By barge the driver and the clerk meet at the ship's nose to sign for it, a ship's length from the door: a cut there and one back.)
    if (B && bargeView(B.plan, now(B.plan, ph.chore?.fly?.barge)) === "bargeNose") {
      this.loadCam("bargeNose", inp.truck, s.pos, s.look); s.fov = 44; s.cut = !this.townAway; this.townAway = true; this.variant = "bargeNose";
      return s;
    }
    s.cut = this.townAway; this.townAway = false;
    s.pos.copy(this.townPos); s.look.copy(this.townLook); s.fov = this.townFov;
    this.anchorPos.copy(s.pos);   // (where depart starts from)
    if (this.townTight < this.townFov - 1) {
      const k = ph.phase === "startup" ? 1 - smoother(ph.t / 2) : smoother(this.beatTime / 2.5), C = first?.crane, at = this.v3.copy(this.townDoor);
      const N = C ? craneAt(C.plan, now(C.plan, ph.chore?.fly?.crane)) : null;
      if (N) { const q = N.loads[0] ?? N.worker; if (q) this.at(at, q.x, "y" in q ? q.y + 0.5 : CURB_H - HOVER + 1, q.z); else this.at(at, N.driver.x, lay.floor + 1, N.driver.z); }
      else if (j.tail?.hover) { const T = j.tail; if (inp.driver) at.copy(inp.driver); else this.at(at, TUBE.x, lay.floor + (CURB_H - T.hover - lay.floor) * T.disc + 1, 0); }
      // (Kept on the way from the ship's tail to the door.)
      s.look.lerp(at, 0.75 * k); s.fov = THREE.MathUtils.lerp(this.townFov, this.townTight, k);
      s.pan = 1.8;
    }
    return s;
  }
  private townAway = false;

  // ---- the cargo's close-up -------------------------------------------------------------------
  // The stop's close-up and the trip it is of, from the visit's seed and the stop.
  private planClose(j: Journey) {
    const st = j.st, stop = st.stops[0], n = this.stopNo(j), c = stop && CARGO_BY_ID.get(stop.cargo);
    this.closeOn = this.closeOff = -1; this.closeW = 0; this.closeTry = 0;
    if (j.chores.some((q) => q.fly?.odd || q.trade)) { this.closeTrip = -1; this.close = "none"; return; }
    if (!c || this.atDock) { this.closeTrip = -1; this.close = c && st.doors !== "close" && !j.plan.flown && hash3(n, 14, st.city, this.visitSeed, 0xc10) < DOCK_NEAR ? "dock" : "none"; return; }
    this.close = this.pick("load", c.tier === "humorous" ? CLOSE_UPS.filter((k) => k !== "none") : CLOSE_UPS, n, 5);
    const count = (is: (c: Chore) => boolean | undefined) => j.chores.filter(is).length, f = j.chores.find((q) => q.fly)?.fly;
    const trips = (f?.crane?.plan ?? f?.barge?.plan ?? f?.lock)?.trips.length ?? (count((q) => q.forklift) || count((q) => q.kind === "stow") || 1);
    this.closeTrip = Math.floor(hash3(n, 11, st.city, this.visitSeed, 0xc10) * trips);
    this.closeHold = CLOSE_HOLD[0] + (CLOSE_HOLD[1] - CLOSE_HOLD[0]) * hash3(n, 12, st.city, this.visitSeed, 0xc10);
  }
  // Where the load `now` of trip `trip` will be every CLOSE_STEP s from `from` to `to` seconds on, and how far that is from who carries it, by
  // the way they are to go, or null where it is not on its way till CLOSE_LEFT s after that (or set down in sight by a forklift).
  private carryAhead(inp: DirectorInput, now: THREE.Vector3, trip: number, from: number, to: number): { p: THREE.Vector3; off: THREE.Vector3 }[] | null {
    const j = inp.journey, ph = j.dwellPhase(), i0 = ph.chore ? j.chores.indexOf(ph.chore) : -1, C = ph.chore?.fly?.crane, B = ph.chore?.fly?.barge, out: { p: THREE.Vector3; off: THREE.Vector3 }[] = [];
    if (i0 < 0) return null;
    const load = (t: number) => (C ? craneAt(C.plan, C.t0 + ph.ct + t).loads.find((q) => q.trip === trip) : bargeAt(B!.plan, B!.t0 + ph.ct + t).bots.find((q) => q.load === trip));
    let i = i0, t0 = -ph.ct, off0: THREE.Vector3 | null = null, h0 = 0, y = 0;
    for (let t = 0; t <= to + CLOSE_LEFT; t += CLOSE_STEP) {
      const p = new THREE.Vector3(), held = t >= from && t <= to; let h = 0;   // (h: the way the carrier faces)
      if (C || B) {
        // (Not across the cut to a barge's signing.)
        const q = load(t); if (!q || (B && bargeView(B.plan, B.t0 + ph.ct + t + CLOSE_OUT) === "bargeNose")) return null;
        this.at(p, q.x, q.y, q.z);
      } else {
        while (i < j.chores.length && t0 + j.chores[i].len <= t) t0 += j.chores[i++].len;
        const c = j.chores[i];
        // (By forklift for the whole of it, or not at all: not across a hand-over.)
        if (j.chores[i0].forklift) {
          const q = i === i0 ? inp.fork?.(t - t0) : null;
          if (q === "down" && t > to) return out;
          if (!q || q === "down") return null;
          p.set(q.x, q.y, q.z); if (!off0) { off0 = now.clone().sub(p); h0 = q.h; }
          if (held) { const f = this.forkFace(q.h); out.push({ p: p.add(off0.clone().applyAxisAngle(ABOVE, q.h - h0)), off: f }); }
          continue;
        }
        if (!c?.item || c.forklift) return null;
        const u = (t - t0) / c.len;
        // (On a glass tube's ride, only while its glass is raised over the deck: chores.ts tailAt.)
        if (c.tube && held && (c.dir === "down" ? u < 0.74 : u > 0.2)) return null;
        if (c.fly) { const q = flyAt(c.fly, u, c.len); this.at(p, q.x, q.y, q.z); h = q.h; }
        else {
          const w = inp.way?.(i, t - t0); if (!w) return null;
          if (c.a && c.b) y = c.a[1] + (c.b[1] - c.a[1]) * u;
          this.at(p, w.x, y, w.z); h = w.yaw;
        }
      }
      // (What they hold turns with them.)
      if (!off0) { off0 = now.clone().sub(p); h0 = h; }
      const off = off0.clone().applyAxisAngle(ABOVE, h - h0);
      if (held) out.push({ p: p.add(off), off });
    }
    return out;
  }
  // The way a forklift faces: what it carries is ahead of it.
  private forkFace(h: number) { return new THREE.Vector3(Math.cos(h), 0, -Math.sin(h)); }
  // Finds the close-up's camera for the load at `now`, or says that there is none yet.
  private placeClose(inp: DirectorInput, s: Shot, now: THREE.Vector3, trip: number, size: number): boolean {
    const j = inp.journey, into = this.close === "beside" || this.close === "past" ? 0 : CLOSE_IN, at = this.carryAhead(inp, now, trip, into, into + this.closeHold), boxes = this.closeBoxes(inp);
    if (!at) return false;
    // (Nor behind the back of who carries it.)
    const back = (cam: THREE.Vector3, { p, off: o }: { p: THREE.Vector3; off: THREE.Vector3 }) => { const x = cam.x - p.x, z = cam.z - p.z, d = Math.hypot(o.x, o.z); return d > 0.2 && (x * o.x + z * o.z) / d / Math.hypot(x, z) < CLOSE_BACK; };
    // (Nor through the truck's side: a load still in it is seen only by its open back. Nor from far below, past the floor under it.)
    const hid = (cam: THREE.Vector3, p: THREE.Vector3) => OCCLUSION.blocked(cam, p, boxes) > CLOSE_HID || p.y - cam.y > 0.3 * Math.hypot(cam.x - p.x, cam.z - p.z)
      || this.throughSide(cam, p, boxes[0]);
    this.closeTall = THREE.MathUtils.clamp(size * 1.9, 2, 3.6);
    if (this.close === "zoom") { const from = s.pos.clone(); from.y += this.lift; return !at.some((q) => hid(from, q.p) || back(from, q)); }
    const end = at[at.length - 1].p, start = at[0].p, way = end.distanceTo(start) > 0.5 ? Math.atan2(-(end.z - start.z), end.x - start.x) : inp.truck.heading, far = 2.6 + this.closeTall * 0.75 + Math.max(0, size - 2), mid = at[Math.round((this.closeHold / 2) / CLOSE_STEP)].p;
    // (With a forklift: in front of the door it comes out of, and out of the lane behind the truck, where the traffic waits for it.)
    const lift = !!j.dwellPhase().chore?.forklift, door = j.kerbDoor, own = boxes[0];
    const inWay = (cam: THREE.Vector3) => lift && ((!!door && (cam.x - door.x) * door.nx + (cam.z - door.z) * door.nz < 1)
      || (j.stackMode === "road" && this.along(cam, own) < own.ax0 - 5 && this.across(cam, own) > -1.8));
    const pickAt = Math.floor(hash3(this.closeTrip, 13, j.st.city, this.visitSeed, this.stopNo(j)) * CLOSE_AZ.length), cam = new THREE.Vector3(), off = new THREE.Vector3();
    for (let k = 0; k < CLOSE_AZ.length; k++) {
      const a = way + THREE.MathUtils.degToRad(CLOSE_AZ[(pickAt + k) % CLOSE_AZ.length]);
      off.set(Math.cos(a) * far, CLOSE_UP[(pickAt + k) % CLOSE_UP.length], -Math.sin(a) * far);
      const past = this.close === "past";
      // (On the side that the stop's shot is on, so the way back out does not cross over the truck.)
      if (off.x * (s.pos.x - start.x) + off.z * (s.pos.z - start.z) < 0) continue;
      const ok = at.every((q) => {
        const p = q.p;
        cam.copy(past ? mid : p).add(off);
        return !hid(cam, p) && !back(cam, q) && !inWay(cam) && Math.hypot(cam.x - p.x, cam.z - p.z) > Math.max(2.8, size / 2 + 1.5) && OCCLUSION.clearance(cam, CLOSE_CLEAR) >= CLOSE_CLEAR && !this.inTruck(cam, boxes);
      });
      // (And half way there, moving in or out.)
      if (!ok || hid(cam.copy(start).add(off).lerp(s.pos, 0.5), start)) continue;
      this.closeCam.copy(past ? cam.copy(mid).add(off) : off);
      return true;
    }
    return false;
  }
  // The trucks in a close-up's way: as truckBoxes, but a flatbed's deck is open above.
  private closeBoxes(inp: DirectorInput): OccluderBox[] {
    const out = this.truckBoxes(inp), lay = truckLayout(inp.truck.model), o = out[0];
    if (lay.flatbed) { out.push({ ...o, ax0: lay.bedFront }); o.ax1 = lay.bedFront; o.top += lay.floor - 3.8; }
    return out;
  }
  private along(p: THREE.Vector3, o: OccluderBox) { return (p.x - o.x) * Math.cos(o.h) - (p.z - o.z) * Math.sin(o.h); }
  private across(p: THREE.Vector3, o: OccluderBox) { return -(p.x - o.x) * Math.sin(o.h) - (p.z - o.z) * Math.cos(o.h); }
  // Whether the line from `cam` to a load at `p` in truck `o` comes in by its side.
  private throughSide(cam: THREE.Vector3, p: THREE.Vector3, o: OccluderBox) {
    const a = this.along(p, o), c = this.across(p, o), c1 = this.across(cam, o);
    if (p.y > o.top || a < o.ax0 || a > o.ax1 || Math.abs(c) > o.hw || Math.abs(c1) <= o.hw) return false;
    return a + (this.along(cam, o) - a) * (Math.sign(c1) * o.hw - c) / (c1 - c) > o.ax0;
  }
  private inTruck(p: THREE.Vector3, boxes: OccluderBox[]) {
    const m = 0.6;
    return boxes.some((o) => { const al = this.along(p, o); return p.y < o.top + m && al > o.ax0 - m && al < o.ax1 + m && Math.abs(this.across(p, o)) < o.hw + m; });
  }
  // The stop's shot `s`, or on its one trip the close-up: in, held on the load as it is carried, and back out.
  private closeUp(inp: DirectorInput, s: Shot): Shot {
    if (this.close === "none") return s;
    if (this.close === "dock") return this.dockUp(inp, s);
    const j = inp.journey, T = this.time, on = this.closeOn >= 0;
    if (on && this.closeOff >= 0 && T - this.closeOff >= CLOSE_OUT) { this.closeW = 0; return s; }   // (done, till the next stop)
    // (The stop's shot cuts away, to a barge's signing: that ends it.)
    if (on && s.cut) { this.closeOff = T - CLOSE_OUT; this.closeW = 0; return s; }
    const load = inp.cargo?.find((q) => (on ? q.trip === this.closeTrip : q.trip >= this.closeTrip)), now = this.closeNow.copy(this.closeAt);
    if (load) { now.set(load.x, load.y, load.z); if (inp.driver && inp.driver.distanceTo(now) < 2.6) now.lerp(inp.driver, 0.35); }
    let cut = false;
    if (!on) {
      if (!load || s.cut || this.townAway || this.beatTime < 3 || T < this.closeTry) return s;
      this.closeTry = T + 0.25;
      if (!this.placeClose(inp, s, now, load.trip, load.size)) return s;
      this.closeOn = T; this.closeOff = -1; this.closeTrip = load.trip; this.closeAt.copy(now); this.closeV.set(0, 0, 0);
      cut = this.close === "beside" || this.close === "past";
    } else {
      for (const k of ["x", "y", "z"] as const) [this.closeAt[k], this.closeV[k]] = springStep(this.closeAt[k], this.closeV[k], now[k], 6, inp.dt);
    }
    const cuts = this.close === "beside" || this.close === "past", into = cuts ? 0 : CLOSE_IN, cam = this.closeFrom.copy(this.closeCam);
    if (this.close === "zoom") cam.copy(s.pos); else if (this.close !== "past") cam.add(this.closeAt);
    // Out again once it has been held, or the load is gone from sight.
    if (this.closeOff < 0) {
      this.closeW = cuts ? 1 : smoother((T - this.closeOn) / into);
      const boxes = this.closeBoxes(inp), held = T - this.closeOn - into;
      if (!load || held >= this.closeHold || (held > 2 && (OCCLUSION.blocked(cam, this.closeAt, boxes) > 0.3 || this.inTruck(cam, boxes)))) { this.closeOff = T; this.closeW0 = this.closeW; }
    }
    if (this.closeOff >= 0) this.closeW = this.closeW0 * (1 - smoother((T - this.closeOff) / CLOSE_OUT));
    s.cut = cut;
    return this.closer(s, cam, this.closeTall);
  }
  // At a dock: the slow move in to the truck's rear, held for one trip with a load, and back.
  private dockUp(inp: DirectorInput, s: Shot): Shot {
    const j = inp.journey, ph = j.dwellPhase(), T = this.time;
    if (this.closeOn < 0) {
      if (ph.phase !== "load" || ph.t > 1) return s;
      const lay = truckLayout(inp.truck.model), i0 = j.chores.indexOf(ph.chore!), to = j.chores.findIndex((c, i) => i >= i0 && c.kind !== "walk"), boxes = this.truckBoxes(inp);
      this.at(this.closeAt, lay.rear + 0.5, 2.1, 0);
      const side = (s.pos.x - this.T.x) * this.R.x + (s.pos.z - this.T.z) * this.R.z < 0 ? -1 : 1, back = this.at(new THREE.Vector3(), lay.rear - 0.8, 2.1, side * 0.6);   // (back: in the gap to the building)
      const cam = DOCK_CAMS.map(([x, y, z]) => this.at(new THREE.Vector3(), lay.rear - x, y, side * z)).find((p) => OCCLUSION.clearance(p, 1) >= 1 && OCCLUSION.blocked(p, back, boxes, 1.8) === 0);
      if (!cam) { this.close = "none"; return s; }
      this.closeCam.copy(cam); this.closeOn = T; this.closeOff = -1;
      this.closeHold = THREE.MathUtils.clamp(j.chores.slice(i0, to).reduce((a, c) => a + c.len, 0), DOCK_IN[0], DOCK_IN[1]);
    }
    if (this.closeOff < 0) {
      // (closeTrip: the first trip whose load comes into sight once the camera is there.)
      if (this.closeTrip < 0) { if (T - this.closeOn >= this.closeHold) this.closeTrip = inp.cargo?.[0]?.trip ?? -1; }
      else if (!inp.cargo?.some((q) => q.trip === this.closeTrip)) { this.closeOff = T; this.closeW0 = this.closeW; }
      if (ph.phase !== "load") { this.closeOff = T; this.closeW0 = this.closeW; }
    }
    this.closeW = this.closeOff < 0 ? smoother((T - this.closeOn) / this.closeHold) : this.closeW0 * (1 - smoother((T - this.closeOff) / DOCK_OUT));
    return this.closer(s, this.closeCam, DOCK_TALL);
  }
  // The stop's shot `s` moved closeW of the way to one from `cam` of closeAt, its frame `tall` metres high there. The frame's height at what it
  // looks at goes evenly from the one to the other, whatever the lens and the distance.
  private closer(s: Shot, cam: THREE.Vector3, tall: number): Shot {
    const w = this.closeW, h = 2 * s.pos.distanceTo(s.look) * Math.tan((s.fov ?? FOV) * Math.PI / 360);
    s.pos.lerp(cam, w); s.look.lerp(this.closeAt, w);
    s.fov = Math.atan(h * Math.pow(tall / h, w) / 2 / Math.max(0.5, s.pos.distanceTo(s.look))) * 360 / Math.PI;
    s.pan = (s.pan ?? 2) + (9 - (s.pan ?? 2)) * w;
    return s;
  }
  // Which stop of the journey this is (as enterBeat numbers them).
  private stopNo(j: Journey) { return j.st.stopsDone + (j.visit.index - j.st.city) * 1000; }

  private loadAngles(): readonly string[] { return this.atDock ? DOCK_VARIANTS : LOAD_VARIANTS; }

  // The held camera's slow move in towards the work: two-thirds of the way, no nearer than 9 m,
  // and only to a spot clear of walls (else it stays put).
  private pushIn(inp: DirectorInput) {
    this.truckFrame(inp.truck);
    const lay = truckLayout(inp.truck.model);
    const work = this.at(this.v3, lay.bedRear + 0.5, 1.5, 0);
    const d = Math.hypot(work.x - this.holdPos.x, work.z - this.holdPos.z);
    const k = d > 9 ? Math.max(1 - (d - Math.max(9, d * 0.67)) / d, 0) : 1;
    this.pushPos.copy(this.holdPos);
    this.pushPos.x = work.x + (this.holdPos.x - work.x) * k; this.pushPos.z = work.z + (this.holdPos.z - work.z) * k;
    if (OCCLUSION.clearance(this.pushPos, LOAD_CLEARANCE) < LOAD_CLEARANCE) this.pushPos.copy(this.holdPos);
  }

  // A load setup's camera and look (truck frame set). In a tight spot (a dock yard between
  // buildings, a canopy overhead) the camera moves, level, to the nearest place clear of anything
  // tall (LOAD_CLEARANCE) and not too close to what it films.
  private loadCam(v: string, truck: Truck, pos: THREE.Vector3, look: THREE.Vector3) {
    this.truckFrame(truck);
    this.loadCamRaw(v, truck, pos, look);
    if (v === "hold" || this.byLock || OCCLUSION.clearance(pos, LOAD_CLEARANCE) >= LOAD_CLEARANCE) return;
    const x0 = pos.x, z0 = pos.z;
    let bx = x0, bz = z0, bestC = OCCLUSION.clearance(pos, LOAD_CLEARANCE);
    for (let d = 0.5; d <= 8; d += 0.5) {
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * Math.PI * 2;
        pos.x = x0 + Math.cos(a) * d; pos.z = z0 + Math.sin(a) * d;
        if (Math.hypot(pos.x - look.x, pos.z - look.z) < 4) continue;   // still a view, not a close-up
        const c = OCCLUSION.clearance(pos, LOAD_CLEARANCE);
        if (c >= LOAD_CLEARANCE) return;
        if (c > bestC) { bestC = c; bx = pos.x; bz = pos.z; }
      }
    }
    pos.x = bx; pos.z = bz;   // nowhere clear: the clearest
  }
  private loadCamRaw(v: string, truck: Truck, pos: THREE.Vector3, look: THREE.Vector3) {
    // The work happens at the back: frame the bed's end with room behind it for the walk to the
    // facility (a trailer is long, so its frame sits further forward on the trailer). At a dock
    // the frame leans towards the cab, so the building doesn't fill half of it.
    const lay = truckLayout(truck.model), ex = this.ext(truck.model), back = lay.trailer ? lay.bedRear + 3 : lay.bedRear - 3.5;
    const dock = this.atDock ? 5 : 0;
    switch (v) {
      case "hold": pos.copy(this.holdPos); this.at(look, lay.bedRear + 0.5, 1.4, 0); return;
      case "door": this.at(pos, ex.doorX + 5, 1.9, ex.doorZ - 4.5); this.at(look, ex.doorX - 1, 1.3, ex.doorZ * 0.6); return;
      case "start": this.at(pos, ex.front + 7, 5, -9); this.at(look, ex.center + 1, 1.5, 0); return;
      case "rear": this.at(pos, lay.bedRear - 5.5, 1.8, -4.6); this.at(look, lay.bedRear + 0.6, 1.3, -0.2); return;
      case "high": this.at(pos, back + 3 + dock, 8, -10); this.at(look, back - 0.5 + dock, 0.8, 0); return;
      case "front": this.at(pos, ex.front + 6, 2.8, -6.5); this.at(look, back + 1, 1.2, -0.5); return;
      case "right": this.at(pos, back + 1.5 + dock, 3.2, 11); this.at(look, back + dock, 1.4, 0); return;
      case "lockRight": this.at(pos, lay.bedRear - 0.6, 2.3, 6.4); this.at(look, lay.bedRear - 1.5, 2.1, 0); return;
      case "bargeTail": this.at(pos, lay.bedRear - 9.5, 4.6, -3.6); this.at(look, lay.bedRear + 1.6, 1.7, 2.0); return;
      case "bargeNose": this.at(pos, 10.6, 1.9, -6.0); this.at(look, 7.6, 0.6, 0.2); return;
      // The bay from the yard: a three-quarter view of the dock face, the stairs and the truck's end.
      case "dock": this.at(pos, lay.bedRear + 9, 3.2, -8.5); this.at(look, lay.bedRear - 0.5, 1.8, -1.5); return;
    }
    // The master, "side": abeam of the bed's end from the street side.
    this.at(pos, back + 1.5 + dock, this.atDock ? 3.6 : 2.6, -10.5);
    this.at(look, back + dock - 0.5, 1.3, 0);
  }

  // The truck (and the other one) as boxes that hide whatever is behind them. In a hill town each
  // stands on the truck's own ground; a flat city's stay on the street's, as they always have, so
  // its shots are unchanged (on a garage's roof they reach no higher than 3.8 m).
  private truckBoxes(inp: DirectorInput): OccluderBox[] {
    const out: OccluderBox[] = [], hill = !inp.journey.plan.ground.flat || !!inp.journey.plan.flown;
    for (const t of [inp.truck, inp.other]) if (t) { const e = this.ext(t.model); out.push({ x: t.root.position.x, z: t.root.position.z, h: t.heading, ax0: e.rear, ax1: e.front, hw: 1.3, top: (hill ? t.root.position.y : 0) + 3.8 }); }
    return out;
  }

  // The load master that sees the work best: where the driver walks down the side, works at the
  // back and goes to the door, scored by how much stands in the way. The usual angle is kept
  // unless something blocks it; then a clearer one is used.
  private pickLoadAngle(inp: DirectorInput, usual: string, canHold: boolean): string[] {
    const j = inp.journey, truck = inp.truck;
    this.truckFrame(truck);
    const lay = truckLayout(truck.model);
    const pts: THREE.Vector3[] = [], wts: number[] = [];
    for (const c of j.chores) if (c.group === "load") for (const q of [c.a, c.b]) if (q) { pts.push(this.at(new THREE.Vector3(), q[0], q[1] + 1.2, q[2])); wts.push(Math.max(0.5, c.len) / (c.a && c.b ? 2 : 1)); }
    if (!pts.length) { pts.push(this.at(new THREE.Vector3(), lay.bedRear + 0.8, 1.2, -0.3)); wts.push(1); }
    const boxes = this.truckBoxes(inp), cam = new THREE.Vector3(), look = new THREE.Vector3();
    const score = (v: string) => {
      let sum = 0, wsum = 0;
      this.loadCam(v, truck, cam, look);
      pts.forEach((p, i) => { sum += OCCLUSION.blocked(cam, p, boxes) * wts[i]; wsum += wts[i]; });
      // Too close to something tall: it would fill the frame.
      return sum / wsum + (OCCLUSION.clearance(cam, LOAD_CLEARANCE) < LOAD_CLEARANCE ? 1 : 0);
    };
    const usuals = [...this.loadAngles()];
    // Holding the camera that filmed the truck in saves a cut, so it wins unless it sees clearly
    // less (or stands too far off: the driver would be a speck).
    const holdFar = Math.hypot(this.holdPos.x - this.T.x, this.holdPos.z - this.T.z) > 32 ? 0.5 : 0;
    const order: [string, number][] = [...(canHold ? [["hold", -0.12 + holdFar] as [string, number]] : []), [usual, 0], ...usuals.filter((v) => v !== usual).map((v) => [v, 0.02] as [string, number]), ...(inp.journey.plan.flown ? [] : LOAD_EXTRA)];
    const scored = order.map(([v, pen]) => [v, score(v) + pen] as const);
    this.loadScores = scored.map(([v, sc]) => `${v[0]}${sc.toFixed(2)}`).join(" ");
    return [...scored].sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  }

  // Where to film a reverse into a dock bay from: beside the bay mouth, clear of the whole sweep
  // of the truck along the bay path and of anything tall, seeing the truck's street side.
  private backupSpot(inp: DirectorInput): THREE.Vector3 {
    const j = inp.journey, dk = j.dock, ex = this.ext(inp.truck.model);
    const p = dk ? this.dockedPose(dk) : j.path!.eval(j.st.stopS, this.pose);
    const fx = Math.cos(p.h), fz = -Math.sin(p.h), rx = Math.sin(p.h), rz = Math.cos(p.h);
    // (Heights over the dock's ground, and each spot's over the ground under it: a hill town's.)
    const px = p.x, pz = p.z, gr = j.plan.decks, gy = gr.at(px, pz);
    // The sweep: the truck's centre line at points along the bay path.
    const sweep: [number, number, number, number][] = [];
    if (j.path) for (let s = 0; s <= j.path.length; s += 1) {
      const q = j.path.eval(s, this.pose2);
      const qx = Math.cos(q.h), qz = -Math.sin(q.h);
      sweep.push([q.x + qx * ex.rear, q.z + qz * ex.rear, q.x + qx * ex.front, q.z + qz * ex.front]);
    }
    j.path?.eval(j.st.s, this.pose2);
    const segDist = (x: number, z: number, a: [number, number, number, number]) => {
      const dx = a[2] - a[0], dz = a[3] - a[1], l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1) : 0;
      return Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
    };
    let best = -1e9;
    const out = new THREE.Vector3();
    // A grid of spots in front of the bay: well clear of the sweep (the truck never fills the frame
    // or brushes the lens), 12-20 m from the docked truck, on the street side if possible.
    const cxd = ex.center;
    for (let x = ex.front + 2; x <= ex.front + 26; x += 2) for (let z = -20; z <= 20; z += 2) {
      const cx = px + fx * x + rx * z, cz = pz + fz * x + rz * z;
      let near = 1e9; for (const a of sweep) near = Math.min(near, segDist(cx, cz, a));
      if (near < 12) continue;
      const sy = 3 + (j.plan.flown ? gy : gr.at(cx, cz));   // (in a flown town, level with the deck, out over the street too)
      this.v4.set(cx, sy, cz);
      const clear = OCCLUSION.clearance(this.v4, LOAD_CLEARANCE);
      const d = Math.hypot(x - cxd, z);
      // It has to see the truck once it is in the bay (not from round a corner of the building),
      // and if it can, the facility's name sign, face on enough to read.
      this.v3.set(px + fx * cxd, gy + 1.8, pz + fz * cxd);
      const hidden = OCCLUSION.blocked(this.v4, this.v3, []);
      let signSc = 0;
      if (dk?.sign) {
        const g = dk.sign, vx = cx - g.x, vz = cz - g.z, vl = Math.hypot(vx, vz), facing = (vx * g.nx + vz * g.nz) / vl;
        this.v3.set(g.x, g.y, g.z);
        signSc = (facing > 0.55 ? 1.5 : facing > 0.3 ? 0.5 : -1) - 3 * OCCLUSION.blocked(this.v4, this.v3, [], 0.5) - Math.max(0, vl - 30) * 0.1;
      }
      const sc = signSc - hidden * 6 + Math.min(near, 14) * 0.3 - Math.max(0, Math.abs(d - 22) - 4) * 0.4 + (z < 0 ? 0.8 : 0) - (clear < LOAD_CLEARANCE ? 5 : 0);
      if (sc > best) { best = sc; out.set(cx, sy, cz); }
    }
    if (best === -1e9) out.set(px + fx * (ex.front + 12) - rx * 8, gy + 3.5, pz + fz * (ex.front + 12) - rz * 8);
    return out;
  }

  // Keep what is filmed in view: when the line from a load or swap camera to the driver has been
  // blocked for a moment, the camera rises until it sees over, and settles back once lower is clear.
  private lift = 0; private liftTarget = 0; private occT = 0; private clearT = 0; private probeT = 0; private probeCur = 0; private probeLow = 0; private probeHigh = 0;
  private keepInView(s: Shot, inp: DirectorInput) {
    const dt = inp.dt, b = this.beat;
    let target: THREE.Vector3 | null = null;
    const maxLift = 4;
    if ((b === "load" || b === "swap") && inp.driver && !(b === "load" && (inp.journey.plan.flown || this.viewOn))) target = inp.driver;
    if (this.closeW > 0) { /* (as it was, till the close-up is over) */ }
    else if (!target || s.cut || !this.started) { this.liftTarget = 0; this.occT = this.clearT = 0; if (s.cut || !target) this.lift = 0; }
    else {
      this.probeT -= dt;
      if (this.probeT <= 0) {
        this.probeT = 0.3;
        const boxes = this.truckBoxes(inp);
        const c = this.v1b.copy(s.pos); c.y += this.lift;
        this.probeCur = OCCLUSION.blocked(c, target, boxes);
        c.y -= Math.min(2, this.lift);
        this.probeLow = this.lift > 0.5 ? OCCLUSION.blocked(c, target, boxes) : this.probeCur;
        c.y = s.pos.y + maxLift;
        this.probeHigh = OCCLUSION.blocked(c, target, boxes);
      }
      if (this.probeCur > 0.2) { this.occT += dt; this.clearT = 0; } else { this.clearT += dt; this.occT = 0; }
      // (Only when rising would see the driver: not when the driver is inside a building.)
      if (this.occT > 0.8 && this.probeHigh <= 0.2) this.liftTarget = maxLift;
      else if (this.clearT > 3 && this.probeLow <= 0.2) this.liftTarget = 0;
    }
    // One eased move up (or down), not a creep.
    this.lift += (this.liftTarget - this.lift) * (1 - Math.exp(-dt / 0.6));
    s.pos.y += this.lift * (this.close === "zoom" ? 1 : 1 - this.closeW);
  }
  private v1b = new THREE.Vector3();
  loadScores = "";

  // Where the truck's rear axle will be once docked, facing out of the bay.
  private dockedPose(dk: DockPlan): Pose {
    const g = dk.geom;
    this.pose.x = g.x + Math.cos(g.H) * dk.trail; this.pose.z = g.z - Math.sin(g.H) * dk.trail;
    this.pose.h = g.H; this.pose.k = 0;
    return this.pose;
  }

  // Debug: the camera in the truck's frame (x forward, y up, z right) and yaw relative to it.
  debugLine(truck: Truck): string {
    this.truckFrame(truck);
    const d = this.v3.copy(this.cam.position).sub(this.T);
    return `cam x${d.dot(this.F).toFixed(1)} y${d.y.toFixed(1)} z${d.dot(this.R).toFixed(1)} yaw${(wrapAngle(this.yaw - truck.heading + Math.PI / 2) * 57.3).toFixed(0)} pitch${(this.pitch * 57.3).toFixed(0)} fov${this.cam.fov.toFixed(0)} ${this.interior ? "in" : ""} L${this.lift.toFixed(1)} ${this.road ? (this.time - this.roadStart).toFixed(1) + "/" + this.roadLen.toFixed(1) : ""} ${this.loadScores}`;
  }

  // Set the camera to the shot: exactly, or panning towards it.
  private apply(s: Shot, dt: number) {
    const fov = s.fov ?? FOV;
    let tyaw: number, tpitch: number;
    if (s.yaw !== undefined) { tyaw = s.yaw; tpitch = s.pitch ?? this.pitch; }
    else {
      const dx = s.look.x - s.pos.x, dy = s.look.y - s.pos.y, dz = s.look.z - s.pos.z;
      tyaw = Math.atan2(-dx, -dz); tpitch = Math.atan2(dy, Math.hypot(dx, dz));
      // Put the subject where the composition wants it on screen.
      const tv = Math.tan(fov * Math.PI / 360), th = tv * this.cam.aspect;
      tyaw += Math.atan((s.sx ?? 0) * th);
      tpitch -= Math.atan((s.sy ?? 0) * tv);
    }
    this.pos.copy(s.pos);
    if (!this.started || s.cut || !s.pan) {
      this.yaw = this.started && !s.cut ? this.yaw + wrapAngle(tyaw - this.yaw) : tyaw;
      this.pitch = tpitch; this.yawV = this.pitchV = 0;
      this.started = true;
    } else {
      const ty = this.yaw + wrapAngle(tyaw - this.yaw);
      [this.yaw, this.yawV] = springStep(this.yaw, this.yawV, ty, s.pan, dt);
      [this.pitch, this.pitchV] = springStep(this.pitch, this.pitchV, tpitch, s.pan, dt);
    }
    if (this.cam.fov !== fov) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    this.cam.position.copy(this.pos);
    this.cam.rotation.set(this.pitch, this.yaw, this.roll, "YXZ");
    this.cam.updateMatrixWorld();
    this.cutaway = s.cutaway ?? true;
    // Inside the cab: the near plane comes in so the dash isn't clipped, the glass thins out so
    // the view reads, and nothing is cut away.
    this.interior = this.cam.position.distanceTo(this.eye) < 2.0;
    if (this.interior) this.cutaway = false;
    const near = this.interior ? 0.12 : 0.5;
    if (this.cam.near !== near) { this.cam.near = near; this.cam.updateProjectionMatrix(); }
  }
}
