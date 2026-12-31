// Routes on the city's street graph (citygraph.ts), and the drivable path built from them.
//
// Headings: forward is (cos h, -sin h) to match Truck; h grows turning left. Traffic keeps right;
// lane centres sit 1.5 m (inner) and 4.5 m (kerb) right of a street's centre line. A street is
// straight, or an arc that meets the next one in line at a joint (citygraph.ts CNode.joint). On an
// arc a vehicle holds its lane, and a tractor-trailer runs toward the outside of the bend (WIDE_BEND),
// whose trailer, cutting inside its tractor's path, then stays off the centre line and the pavement.
//
// A route starts on a directed street (dedge) `d`, `before` metres short of the node it runs to,
// takes one dedge on at each node it reaches (`edges`) and ends `after` metres along the last one.
// The path is a chain of line pieces (with smooth lane changes) and turns, parameterised by
// distance s. The truck's rear axle rides on it. A turn is easement spiral, circular arc, easement
// spiral, through whatever angle the streets meet at. Right turns swing kerb lane to kerb lane on a
// corner radius of 6.5 m (the rear axle passing 4.3 m from a right-angled kerb corner), left turns
// inner lane to inner lane on 9 m. A tractor-trailer (a route's `wide`) swings its right turns out
// of the inner lane instead, round onto the inner lane's far side nearer the centre line, and eases
// back over after: its trailer axles, 10 m back, cut inside the tractor's path, and from the
// kerb lane they would drag the trailer across the corner's sidewalk and into the building on it.
// Its left turns come out wide of the inner lane (WIDE_LEFT), to keep the trailer out of the oncoming one.
// Where even a wide one would (an organic town's odd angles and sharp bends), a tractor's routes
// keep off the move (planRoute's `move`, citygraph.ts noTractor; docs/long-day-cities.md,
// "Tractor-trailers' turns"). A
// bend where a street carries straight on at an angle keeps its lane, on a wide radius. Between
// turns a line keeps to the kerb lane, unless both of its ends are in the inner lane (out of a left
// and into another): then it stays there rather than weave out and back. The journey ignores
// traffic, so a right turn never waits for a clear kerb lane: traffic gets out of the truck's way
// instead (traffic.ts).
import type { CityGraph } from "./citygraph.ts";
import { angleDiff } from "./citygraph.ts";
import type { MarvelId } from "./city-surreal/marvels.ts";
import { MARVEL_WAYS } from "./city-surreal/marvel-ways.ts";

export type Move = "S" | "L" | "R";
export const DIR_X = [1, 0, -1, 0], DIR_Z = [0, -1, 0, 1];

export let LANE_GAP = 3, LANE_KERB = 4.5, LANE_INNER = 1.5;
// How far apart the lanes of the town being played are (m), and how far out the inner one is: 3 and half that, or a flown
// town's (flight.ts FLOWN_LANES), or what the town's style says (styles.ts laneGap). A journey
// sets it as it comes to a town and before each step (Journey.setLanes), for the paths and the traffic there.
export function setLaneGap(gap: number, inner = 0.5 * gap) { LANE_GAP = gap; LANE_KERB = inner + gap; LANE_INNER = inner; LANE_CHANGE = 26 * gap / 3; MIN_CHANGE = 12 * gap / 3; }
const R_RIGHT = 6.5, R_LEFT = 9;
// A wide right (a tractor-trailer's): out of the inner lane, and round into the far side of the
// inner lane, WIDE_SWING nearer the centre line, before easing back over into it (its trailer,
// still swung in from a turn just before, would otherwise scrape the corner).
// Half a metre keeps its cab clear of a car waiting at its line in the oncoming inner lane. A metre
// put the cab over the centre line there, nose to nose with that car, and the two stood jammed.
const WIDE_SWING = 0.5;
// The shortest leg it eases back over from that swing on (WIDE_MIN_CHANGE), the shortest it moves
// over from the kerb lane to the inner on before a wide right (WIDE_MUST_CHANGE: shorter, the lane
// change would jink across), and the shortest it moves from that swing all the way over to the kerb
// lane on (WIDE_KERB_CHANGE). A turn tightens to leave it room for those, but never tighter than
// WIDE_T_FLOOR.
const WIDE_MIN_CHANGE = 6, WIDE_MUST_CHANGE = 10, WIDE_KERB_CHANGE = 16, WIDE_T_FLOOR = 4;
// (easeLen is the road it needs to ease back into the inner lane from offset o: WIDE_MIN_CHANGE for
// up to a metre of shift, and as much again for each metre more. Before a bend it needs twice that
// (BEND_RATE): with less, it holds its line through the bend, where a turn needs it back in its lane
// for its trailer to clear the corner. kerbLen is what it needs to go on
// over to the kerb lane from there: WIDE_MUST_CHANGE from a wide right's swing, in proportion else.)
// (From a wide left (WIDE_LEFT) or a winding road's bend (WIDE_BEND) it comes back from the other side.)
const BEND_RATE = 2;
const easeLen = (o: number, rate = 1) => WIDE_MIN_CHANGE * Math.max(1, rate * Math.abs(LANE_INNER - o));
// Where a tractor-trailer runs through a curved street, metres right of the centre line, by the way
// the street turns. Its trailer cuts 1 to 2 m inside its tractor on a winding road's bends. It moves
// over on the straight before the bend, or where that is shorter than BEND_EASE, over the bend's
// first BEND_EASE metres.
const WIDE_BEND = { left: 3.5, right: 2.4 }, BEND_EASE = 14;
const kerbLen = (o: number) => WIDE_MUST_CHANGE * (LANE_KERB - o) / (LANE_KERB - LANE_INNER + WIDE_SWING);
// Where a wide left comes out, metres right of the centre line: its trailer cuts 3 m inside the
// tractor's path, and from the inner lane it would come out across the oncoming lane.
const WIDE_LEFT = 3.5;
// (A lane, or that swung offset: the lane it is in.)
const laneOf = (o: number) => o === LANE_KERB ? LANE_KERB : LANE_INNER;
// A bend (straight on, where the street bends at a node): as wide as the room allows, so a street
// that bends a little at every node (a bowed avenue, an organic town's) drives as one smooth curve
// rather than a straight run and a quick flick at each node. (At most this radius.)
const R_BEND = 1000, BEND_MIN = 40;
const SIGNAL_BEND = 25 * Math.PI / 180;   // a street going on at less of an angle than this through a junction is not signalled
// A bend in a hill town is no wider than keeps the kerb lane's truck BEND_CLEAR m short of the
// pavement's back on the inside of the bend, where a terrace's raised lots begin (ground.ts). The
// arc's middle stands R (sec(a / 2) - 1) inside its lanes' corner, which stands (half - LANE_KERB)
// sec(a / 2) from the pavement's corner, for a bend through angle a between streets half wide.
const BEND_CLEAR = 2;
const hillBend = (a: number, half: number) => {
  const sec = 1 / Math.cos(a / 2);
  return sec - 1 < 1e-9 ? R_BEND : Math.min(R_BEND, Math.max(0, (half - LANE_KERB) * sec - BEND_CLEAR) / (sec - 1));
};
// The stop line, short of where the street's mouth opens into the intersection: far enough
// back that a vehicle waiting there is clear of the truck's swing through a turn (city.ts paints
// it there).
export const STOP_BACK = 6.5;
// A lane change: at most LANE_CHANGE metres, and at most LANE_CHANGE_SHARE of its line. The rest
// of the line is split between a run out of the turn before it (LANE_HOLD) and a settled run in
// the new lane before the turn or stop after it (LANE_LEAD), in that proportion when short.
const LANE_CHANGE_SHARE = 0.75, LANE_HOLD = 12, LANE_LEAD = 15;
let LANE_CHANGE = 26;
const LANE_LAT_ACCEL = 2.5;  // m/s^2 at the sharpest point of a lane change
let MIN_CHANGE = 12;         // the shortest leg a lane change is made on
const SPEED_RIGHT = 4.2, SPEED_LEFT = 5.2, SPEED_BEND = 10, DOCK_TURN_SPEED = 2.6;

// `dock`: the route starts in a loading bay instead (journey.ts): a straight line out of the bay
// from (x, z) on heading H for Lb metres, then a right turn of radius R onto the kerb lane,
// which arrives exactly at the route's start (d, before). `trail`: how far along it the route
// starts (a tractor's trailer axles behind its own; journey.ts DockPlan).
export interface DockGeom { x: number; z: number; H: number; Lb: number; R: number; door?: DockDoor; trail: number }
// The bay's roll-up door in world space (centre of its foot on the wall, half-width, height) and
// the leveller lip's hinge at the platform edge: what DockFx opens and lowers. `y` is the ground
// the dock stands on (a hill town's plateau, ground.ts; 0 elsewhere), which its platform's height
// is measured from.
export interface DockDoor { x: number; z: number; y: number; w: number; h: number; lx: number; lz: number }
// `lane`: the lane it starts in (the kerb lane unless the last route ended in the inner one).
// `wide`: a tractor-trailer's (its right turns wide ones), kept with the route so that rebuilding
// its path (journey.ts restore) gives the same path whatever truck the journey has by then.
// `through`: a car's, which ends mid-street with no stop there.
// `settle`: how far short of the route's end it is to be straight in its lane by: a swap's truck
// stops that far short, behind the spare standing at the end (journey.ts routeTo).
export interface Route { d: number; before: number; edges: number[]; after: number; lane?: number; dock?: DockGeom; garageIn?: boolean; garageOut?: GarageGeom; wide?: boolean; through?: boolean; nose?: number; tail?: number; settle?: number; climb?: Climb; hover?: number; sideIn?: number; sideOut?: number }
// In a flown town (flight.ts), the route's climb or dive, from height y0 at s0 to y1 at s1 metres along
// it, and level either side; and the height of the traffic's lanes there. `then`: a second one, on from y1.
// A tube stop's: `hover`, how far over its deck the route ends; and how far to the right of its lane the
// route ends (sideIn), or begins (sideOut) after one. The truck slides over and back without turning.
export interface Climb { s0: number; s1: number; y0: number; y1: number; lanes: number; then?: ClimbOn }
export interface ClimbOn { s0: number; s1: number; y1: number; then?: ClimbOn }
const SIDE_RUN = 16, SLIDE_DONE = 4;   // m: how long a slide takes, and how far short of the stop it is over

// A parking garage's rooftop stop (facilities.ts "garage", garage.ts builds it): from the kerb
// lane a right turn into the block, a ramp up along its side, a left turn onto the level lane
// across the back of the roof, where the truck stops (`garageIn`, appended to the route). The way
// out (`garageOut`, from the stop at x, z on heading h) carries on along the roof, turns left
// down the far side's ramp and turns left out across the street, into the kerb lane back the
// way the truck came. Each step goes on from where the last ended.
export const GARAGE_H = 4.8;
// `helix`: a freeway's off-ramp instead (interchange.ts), from its right-hand lane at the deck's
// height: out across a deceleration lane that peels off the deck to the right (where it starts
// down), round three-quarters of a loop down into the block beside, a right turn at its foot onto
// a lane along the block just behind the sidewalk, and a taper from it across the kerb cut into
// the street's kerb lane beneath the freeway (a slip-lane merge).
export const HELIX_TOP = 9.6;   // (freewaygeom.ts FW_TOP)
// `slip`: a long slip ramp instead, where the blocks beside the freeway past the exit are one
// superblock (city.ts): the same deceleration lane, then straight on beside the freeway, coming
// down all the way on its own deck (about 7%), onto a lane behind the sidewalk and the same kind
// of taper into the kerb lane beneath the freeway, before the next intersection.
export type ExitKind = "helix" | "slip";
export interface GarageGeom { x: number; z: number; h: number; kind?: ExitKind }
type TailStep = { turn: number; sgn: 1 | -1; v: number } | { line: number; v: number; shift?: number };
const GARAGE_IN: TailStep[] = [{ turn: 7, sgn: -1, v: 2.8 }, { line: 26.5, v: 3.4 }, { turn: 7, sgn: 1, v: 2.6 }, { line: 3, v: 2.5 }];
const GARAGE_OUT: TailStep[] = [{ line: 9, v: 3 }, { turn: 7, sgn: 1, v: 2.6 }, { line: 33.5, v: 3.4 }, { turn: 9, sgn: 1, v: 3 }];
export const OFFRAMP_SHIFT = 7.6, OFFRAMP_LEN = 80, OFFRAMP_R = 17.5;
const HELIX_Q: TailStep = { turn: OFFRAMP_R, sgn: -1, v: 6 };
const HELIX_OUT: TailStep[] = [{ line: OFFRAMP_LEN, v: 11, shift: OFFRAMP_SHIFT }, HELIX_Q, HELIX_Q, HELIX_Q, { line: 8.5, v: 5 }, { turn: 8, sgn: -1, v: 4 }, { line: 24, v: 5, shift: -9.5 }];
// (Down from 70% of the way out across the deceleration lane, once it is clear of the deck, to
// the foot of the loop's way out.)
const HELIX_RAMP = [0, 5, 0.7];
// (Down from the same point on the deceleration lane to the end of the straight.)
export const SLIP_RUN = 111, SLIP_TAPER = 24, SLIP_SHIFT = -8.5;
const SLIP_OUT: TailStep[] = [{ line: OFFRAMP_LEN, v: 11, shift: OFFRAMP_SHIFT }, { line: SLIP_RUN, v: 11 }, { line: SLIP_TAPER, v: 7, shift: SLIP_SHIFT }];
const SLIP_RAMP = [0, 1, 0.65];
export const isExitKind = (k: string | undefined): k is ExitKind => k === "helix" || k === "slip";
// Where on the way in the ramp rises (from the start of step 1 to the end of step 2), and where on
// the way out it comes down.
const GARAGE_IN_RAMP = [1, 2], GARAGE_OUT_RAMP = [1, 2];
// A ramp's height profile: a steady slope, eased in and out over its ends.
function rampProfile(u: number) {
  const e = 0.15, m = 1 / (1 - e), x = Math.min(Math.max(u, 0), 1);
  return x < e ? m * x * x / (2 * e) : x > 1 - e ? 1 - m * (1 - x) * (1 - x) / (2 * e) : m * (x - e / 2);
}


// A line from (x0, z0) on heading h holds lane offset o0, changes to o1 over [c0, c0 + tc] (tc 0:
// no change), then holds it.
interface LinePiece { kind: "line"; s0: number; len: number; x0: number; z0: number; h: number; o0: number; o1: number; c0: number; tc: number; vmax?: number; rear?: Float64Array }   // rear: a box truck's rear axle's offsets, every REAR_STEP m (rearTrack)
// A turn through `ang` (radians, > 0): easement spiral, circular arc, easement spiral, so the
// curvature (and the front wheels) build up and wind off smoothly instead of snapping at the
// turn's ends. `sc` is metres per unit of its unit turn, `sgn` +1 for left, -1 for right.
interface ArcPiece { kind: "arc"; s0: number; len: number; x0: number; z0: number; h0: number; sc: number; sgn: number; ang: number; vmax: number; lane?: number }   // lane: a bend's (it keeps to its lane through it)
// Along a curved street, `o` to the right of its centre line: from (x0, z0) on the centre line,
// heading h0 there, the heading growing by k a metre of centre line. It starts at `oa` and eases to
// `o` over its first `tc` metres of centre line.
interface CurvePiece { kind: "curve"; s0: number; len: number; x0: number; z0: number; h0: number; k: number; oa: number; o: number; tc: number; vmax: number }
const CURVE_LAT = 2.5, CURVE_EASE = 6;   // m/s^2 sideways at a curve's speed; m over which its steer and roll come on and go off
type Piece = LinePiece | ArcPiece | CurvePiece;
// A signal on the way: the node, the phase its approach runs on, where its stop line is and the
// move made there.
export interface SignalPoint { node: number; phase: number; sLine: number; move: Move }
export const CLEAR_LANES = 4.5;   // m: a truck this far over or under a street's traffic is clear of the tallest vehicle in it
export interface Pose { x: number; z: number; h: number; k: number }

// Lane changes follow a quintic smoothstep: offset, slope and curvature all start and end at
// zero, so there is no kink where a lane change meets a turn or a straight.
export const smooth = (u: number) => u * u * u * (10 + u * (6 * u - 15));
export const smoothD = (u: number) => 30 * u * u * (1 - u) * (1 - u);
// The offset u along a line that changes lane from o0 to o1 over [c0, c0 + tc].
const laneAt = (o0: number, o1: number, c0: number, tc: number, u: number) => o0 + (o1 - o0) * smooth(Math.min(1, Math.max(0, (u - c0) / tc)));
// A box truck's rear axle's offsets along a line it changes lane on, every REAR_STEP m or just under:
// its nose, L ahead, makes the change, and the axle rolls the way the body points, with no sideways
// slip. (Swung by the path's own heading, its nose went up to 2.5 m over the kerb.) What the axle
// still has to come over by the line's end (it closes on the nose's line by 1/e in L metres) is
// spread over the whole line.
const REAR_STEP = 0.25;
function rearTrack(len: number, o0: number, o1: number, c0: number, tc: number, L: number): Float64Array {
  const n = Math.max(1, Math.ceil(len / REAR_STEP)), d = len / n, out = new Float64Array(n + 1);
  out[0] = o0;
  for (let i = 0; i < n; i++) { const t = (laneAt(o0, o1, c0, tc, (i + 0.5) * d) - out[i]) / L; out[i + 1] = out[i] + d * t / Math.sqrt(1 - t * t); }
  const left = o1 - out[n];
  for (let i = 0; i <= n; i++) out[i] += left * smooth(i / n);
  return out;
}
const smoothDD = (u: number) => 60 * u * (1 - u) * (1 - 2 * u);
const SMOOTH_DD_MAX = 10 / Math.sqrt(3);   // peak |smoothDD|

// The unit turn through `ang`: peak curvature 1, each spiral turning the same share of it as
// TURN_SPIRAL is of a right angle. Tabulated once per angle (position in the turn's own frame: x
// forward, y left); a turn of corner distance T (from where it starts to the corner of its two
// straight lines) is this scaled by T / unit.T. (Each step of the table by two-point Gauss-Legendre:
// an organic town has a new angle at nearly every junction, so a route's turns tabulate a good
// many, and the journey works them out within one of its steps.) The last TURN_UNITS_MAX kept.
// (Kept by the angle to a microradian, and worked out from that rounded angle, so a turn's table is
// the same whichever turn asked for it first: worked out from the first asker's own angle, it
// differed in its last bits from one journey to another, and a visit replayed from its spec drifted
// from the journey it was taken from.)
const TURN_SPIRAL = 22 * Math.PI / 180;
interface TurnUnit { len: number; N: number; xs: Float64Array; ys: Float64Array; hAt: (u: number) => number; kAt: (u: number) => number; T: number }
const TURN_UNITS = new Map<number, TurnUnit>(), TURN_UNITS_MAX = 256;
function turnUnit(angle: number): TurnUnit {
  const key = Math.round(angle * 1e6);
  const hit = TURN_UNITS.get(key);
  if (hit) return hit;
  const ang = key / 1e6;
  const sp = TURN_SPIRAL * ang / (Math.PI / 2), ls = 2 * sp, arc = ang - 2 * sp, len = 2 * ls + arc, N = 2048;
  const hAt = (u: number) => u < ls ? u * u / (2 * ls) : u <= ls + arc ? ls / 2 + (u - ls) : ang - (len - u) * (len - u) / (2 * ls);
  const kAt = (u: number) => u < ls ? u / ls : u <= ls + arc ? 1 : (len - u) / ls;
  const xs = new Float64Array(N + 1), ys = new Float64Array(N + 1);
  const d = len / N, g = d / (2 * Math.sqrt(3)), w = d / 2;
  let x = 0, y = 0;
  for (let i = 0; i < N; i++) {
    const m = (i + 0.5) * d, ha = hAt(m - g), hb = hAt(m + g);
    x += (Math.cos(ha) + Math.cos(hb)) * w; y += (Math.sin(ha) + Math.sin(hb)) * w;
    xs[i + 1] = x; ys[i + 1] = y;
  }
  // The corner: where the start's line (y = 0) meets the end's (through (x, y) on heading ang).
  const u: TurnUnit = { len, N, xs, ys, hAt, kAt, T: x - y * Math.cos(ang) / Math.sin(ang) };
  if (TURN_UNITS.size >= TURN_UNITS_MAX) TURN_UNITS.delete(TURN_UNITS.keys().next().value!);
  TURN_UNITS.set(key, u);
  return u;
}
function turnPiece(s0: number, x0: number, z0: number, h0: number, T: number, sgn: number, vmax: number, ang = Math.PI / 2, lane?: number, R = T): ArcPiece {
  const U = turnUnit(ang), sc = T / U.T;
  // Same peak sideways pull as a plain arc of radius R at vmax (the turn's own radius: on a right
  // angle, T; an acute corner's corner distance is shorter than its radius, and taken at the speed
  // its T allowed it pulled twice as hard). The unit turn's peak curvature is 1 / sc whatever its
  // angle.
  // (A turn squeezed tight, down to radius sc, also no faster than 1.1 sc m/s: the truck's heading
  // then turns at most 1.1 rad a second.)
  return { kind: "arc", s0, len: U.len * sc, x0, z0, h0, sc, sgn, ang, vmax: Math.min(vmax * Math.sqrt(sc / R), 1.1 * sc), lane };
}

export class Path {
  readonly pieces: Piece[] = [];
  readonly signals: SignalPoint[] = [];
  // Where the path enters a roundabout (a one-way ring at an unsignalled node): the node and the
  // give-way line on the approach.
  readonly yields: { node: number; sLine: number }[] = [];
  // Where the path comes to an all-way stop (a node whose control is "stop"): the node and its stop
  // line on the approach.
  readonly stops: { node: number; sLine: number }[] = [];
  // Every node the path goes through: its stop line on the approach, where the far mouth is
  // passed (roughly: straight across), and the dedges in and out.
  readonly nodes: { node: number; sLine: number; sOut: number; from: number; to: number; move: Move }[] = [];
  readonly turns: { s: number; dir: -1 | 1; bend?: boolean }[] = [];  // turn starts, for indicators (`bend`: the street's own slight bend, not signalled)
  // The marvels it goes through (marvels.ts): each one's street, and where the marvel begins and ends on the path. It is in the kerb lane between.
  readonly marvels: { id: MarvelId; street: number; s0: number; s1: number }[] = [];
  length = 0;
  dockOut = 0;   // (out of a bay: where its turn out joins the kerb lane; else 0)
  garageOut = 0;   // (down out of a garage: where its way out meets the street; else 0)
  private cursor = 0;
  // Ramps (a garage's): height y0 at s0 to y1 at s1; level elsewhere, at the last one's end.
  // (`fly`: a flown town's climb, eased all the way along: route.climb.)
  readonly ramps: { s0: number; s1: number; y0: number; y1: number; fly?: true }[] = [];
  // The dedge the path ends on, how far along it (from the node it leaves), and in which lane.
  endEdge = -1; endA = 0; endLane = LANE_KERB;

  // Steps from (x, z) on heading h, from the end of the path so far; the ramp over steps r0..r1
  // goes from y0 to y1.
  private tail(steps: TailStep[], x: number, z: number, h: number, ramp: number[], y0: number, y1: number) {
    let rs0 = 0, rs1 = 0;
    steps.forEach((st, i) => {
      if (i === ramp[0]) rs0 = this.length + ("line" in st ? st.line * (ramp[2] ?? 0) : 0);
      if ("turn" in st) {
        this.turns.push({ s: this.length, dir: st.sgn > 0 ? -1 : 1 });
        const tp = turnPiece(this.length, x, z, h, st.turn, st.sgn, st.v);
        this.pieces.push(tp); this.length += tp.len;
        x += Math.cos(h) * st.turn - Math.sin(h) * st.turn * st.sgn;
        z += -Math.sin(h) * st.turn - Math.cos(h) * st.turn * st.sgn;
        h += st.sgn * Math.PI / 2;
      } else {
        const sh = st.shift ?? 0;
        this.pieces.push({ kind: "line", s0: this.length, len: st.line, x0: x, z0: z, h, o0: 0, o1: sh, c0: 0, tc: sh ? st.line : 0, vmax: st.v });
        this.length += st.line;
        x += Math.cos(h) * st.line + Math.sin(h) * sh; z += -Math.sin(h) * st.line + Math.cos(h) * sh;
      }
      if (i === ramp[1]) rs1 = this.length;
    });
    this.ramps.push({ s0: rs0, s1: rs1, y0, y1 });
    return { x, z, h };
  }
  // The height of the path at s, and its grade: a hill town's ground under it (ground.ts), plus
  // the height up a garage's ramps and on its roof. (Its place at s is found without moving the
  // search cursor or the offsets traffic reads, as peek does.)
  private yPose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  yAt(s: number) {
    const gr = this.graph?.ground;
    if (!gr || gr.flat) return this.rampAt(s);
    const cursor = this.cursor, lo = this.lastOffset, lh = this.lastLineH;
    this.eval(s, this.yPose);
    this.cursor = cursor; this.lastOffset = lo; this.lastLineH = lh;
    return gr.at(this.yPose.x, this.yPose.z) + this.rampAt(s);
  }
  // (This is that height alone, over the ground, on a garage ramp or a freeway exit.)
  rampAt(s: number) {
    if (!this.ramps.length) return 0;
    let y = this.ramps[0].y0;
    for (const r of this.ramps) {
      if (s <= r.s0) break;
      if (s >= r.s1) { y = r.y1; continue; }
      const u = (s - r.s0) / (r.s1 - r.s0);
      return r.y0 + (r.y1 - r.y0) * (r.fly ? smooth(u) : rampProfile(u));
    }
    return y;
  }
  // How far the path is over the street's traffic at s (under it, less than 0): up a ramp, or in a
  // flown town over its lanes.
  overTraffic(s: number) { return this.rampAt(s) - (this.route.climb?.lanes ?? 0); }
  // In a flown town, the next stretch on from `from` that is among the lanes' traffic, where the path comes
  // into it from over or under it (life.ts); else null.
  private spans: [number, number][] | null = null;
  laneSpan(from: number): [number, number] | null {
    if (!this.spans) {
      this.spans = [];
      const among = (s: number) => Math.abs(this.overTraffic(s)) <= CLEAR_LANES;
      for (let s = 1; s < this.length; s++) if (among(s) && !among(s - 1)) { let e = s; while (e < this.length && among(e)) e++; this.spans.push([s, e]); s = e; }
    }
    return this.spans.find((x) => from < x[1]) ?? null;
  }
  // How far to the right of its lane the path is at s: over the walkway at a tube stop (Route.sideIn).
  sideAt(s: number): number {
    const { sideIn, sideOut } = this.route;
    let o = 0;
    if (sideOut) o += sideOut * (1 - smooth(Math.min(1, Math.max(0, (s - 1) / Math.min(SIDE_RUN, Math.max(8, (this.turns[0]?.s ?? SIDE_RUN + 1) - 1))))));
    if (sideIn) o += sideIn * smooth(Math.min(1, Math.max(0, (s - this.length + SLIDE_DONE + SIDE_RUN) / SIDE_RUN)));
    return o;
  }
  gradeAt(s: number) { return this.ramps.length || (this.graph?.ground && !this.graph.ground.flat) ? (this.yAt(s + 1) - this.yAt(s - 1)) / 2 : 0; }
  // Just a garage's way in (from the kerb lane at x, z on heading h) or out (from the stop): for
  // drawing its ramps (garage.ts).
  static garageTrack(out: boolean, x: number, z: number, h: number, kind?: ExitKind): Path {
    const p = new Path(null, { d: -1, before: 0, edges: [], after: 0, garageOut: out ? { x, z, h, kind } : undefined }, true);
    if (!out) p.tail(GARAGE_IN, x, z, h, GARAGE_IN_RAMP, 0, GARAGE_H);
    return p;
  }

  constructor(readonly graph: CityGraph | null, readonly route: Route, trackOnly = false) {
    if (route.dock) {
      // Out of the bay: a line on the bay's centreline, then a right turn onto the kerb lane.
      const k = route.dock, sh = Math.sin(k.H), ch = Math.cos(k.H);
      this.pieces.push({ kind: "line", s0: 0, len: k.Lb, x0: k.x, z0: k.z, h: k.H, o0: 0, o1: 0, c0: 0, tc: 0 });
      this.length = k.Lb;
      this.turns.push({ s: this.length, dir: 1 });
      const tp = turnPiece(this.length, k.x + ch * k.Lb, k.z - sh * k.Lb, k.H, k.R, -1, DOCK_TURN_SPEED);
      this.pieces.push(tp);
      this.length += tp.len;
      this.dockOut = this.length;
    }
    if (route.garageOut) {
      // Down out of a garage: the route starts at its rooftop stop.
      const g = route.garageOut;
      if (g.kind === "helix") this.tail(HELIX_OUT, g.x, g.z, g.h, HELIX_RAMP, HELIX_TOP, 0);
      else if (g.kind === "slip") this.tail(SLIP_OUT, g.x, g.z, g.h, SLIP_RAMP, HELIX_TOP, 0);
      else this.tail(GARAGE_OUT, g.x, g.z, g.h, GARAGE_OUT_RAMP, GARAGE_H, 0);
      this.garageOut = this.length;
    }
    if (trackOnly || !this.graph) return;
    const G = this.graph, wide = !!route.wide, drag = wide ? 0 : route.nose ?? 0, settle = route.settle ?? 0;   // (drag: a box truck's nose, which its rear axle follows: rearTrack)
    // The current leg: a straight line through (lx, lz) (on the centre line) on heading lh, from
    // `legS`, in lane `lo`; d is the dedge it is on.
    let d = route.d, legS = this.length, lo = route.lane ?? LANE_KERB;
    const st0 = G.streets[d >> 1], P0 = G.facePt(d, st0.len - route.before, -st0.half);
    let lx = P0.x, lz = P0.z, lh = P0.h, la = st0.len - route.before;   // (la: how far along d the leg starts, for a leg on a curved street)
    const along = (x: number, z: number) => (x - lx) * Math.cos(lh) - (z - lz) * Math.sin(lh);
    const pushLine = (len: number, o1: number, must = false) => {
      len = Math.max(0, len);
      // (A lane change needs room: on a leg too short for one, it stays in its lane. Unless it must
      // change, or is swung out of its lane (a wide right): then in what room there is.)
      const swung = lo !== laneOf(lo);
      if (len < MIN_CHANGE && !must && !swung) o1 = lo;
      // (Swung, with too little room to go on over to the kerb even sharply: back into the inner
      // lane only. Planned turns leave it WIDE_KERB_CHANGE where they can.)
      if (swung && o1 === LANE_KERB && len < kerbLen(lo) && !must) o1 = LANE_INNER;
      // Only two lanes, so a line changes lane at most once: none when both ends share one.
      let c0 = 0, tc = 0;
      if (lo !== o1) {
        tc = Math.min(LANE_CHANGE, len * LANE_CHANGE_SHARE);
        // Out of a turn to the kerb: a run out of the turn first. Into the inner lane for a left
        // (no turn behind needs a run-out): as early as the settled run before the left allows.
        // (Swung out to the inner lane's far side: back over a lane change's length, LANE_HOLD on,
        // once its trailer has swung in behind it: any sooner and the trailer, still dragging in
        // across the corner, would scrape it.)
        if (swung && o1 === LANE_INNER) c0 = Math.min(LANE_HOLD, len - tc);
        else if (o1 === LANE_KERB) c0 = len - tc > LANE_HOLD + LANE_LEAD ? LANE_HOLD : (len - tc) * LANE_HOLD / (LANE_HOLD + LANE_LEAD);
        else c0 = Math.max(0, len - LANE_LEAD - tc);
        // (A box truck's nose goes over in the first half of a short line, and its rear wheels follow
        // it in over the rest.)
        if (drag) { tc = Math.min(LANE_CHANGE, len / 2); c0 = Math.min(c0, Math.max(0, len - tc - 20)); }
      }
      this.pieces.push({ kind: "line", s0: this.length, len, x0: lx, z0: lz, h: lh, o0: lo, o1, c0, tc, rear: tc > 0 && drag ? rearTrack(len, lo, o1, c0, tc, drag) : undefined });
      this.length += len;
      lo = o1;
    };
    const curved = (e: number) => G.streets[e >> 1].k !== 0;
    const kOf = (e: number) => (e & 1 ? -1 : 1) * G.streets[e >> 1].k;
    const bendLane = (e: number) => !wide ? LANE_KERB : kOf(e) > 0 ? WIDE_BEND.left : WIDE_BEND.right;
    // Along curved street d to a1 metres on from its start, in the lane the leg is in (a wide one
    // in its place for the bend).
    const pushCurve = (a1: number) => {
      const st = G.streets[d >> 1], k = kOf(d), run = Math.max(0, a1 - la), P = G.facePt(d, la, -st.half);
      const oa = lo, o = wide ? bendLane(d) : lo, tc = o === oa ? 0 : Math.min(BEND_EASE, run), len = run + k * (o * run - (o - oa) * tc / 2);
      this.pieces.push({ kind: "curve", s0: this.length, len, x0: P.x, z0: P.z, h0: P.h, k, oa, o, tc, vmax: Math.sqrt(CURVE_LAT * (1 + k * o) / Math.abs(k)) });
      this.length += len; lo = o;
    };
    // Onto a marvel's street: over to the kerb lane by where the marvel begins, and along it to where it ends. The leg on to the junction starts there.
    const marvel = () => {
      const st = G.streets[d >> 1], W = st.marvel && MARVEL_WAYS[st.marvel];
      if (!W) return;
      const on = (a: number) => { const P = G.facePt(d, a, -st.half); pushLine(along(P.x, P.z), LANE_KERB); lx = P.x; lz = P.z; lh = P.h; legS = this.length; };
      on(W.from); const s0 = this.length;
      on(W.to); this.marvels.push({ id: W.id, street: st.id, s0, s1: this.length });
    };
    for (let ei = 0; ei < route.edges.length; ei++) {
      // At a joint the street runs on in line, and only the leg ends: a straight one in the lane the
      // curve is to be taken in.
      if (G.nodes[G.dedgeTo(d)].joint) {
        const N = G.nodes[G.dedgeTo(d)], e = route.edges[ei];
        if (curved(d)) pushCurve(G.faceLen(d));
        else { const len = along(N.x, N.z); pushLine(len, !curved(e) || (wide && len < BEND_EASE) ? lo : bendLane(e), wide || lo !== laneOf(lo)); }
        d = e; legS = this.length; la = 0; lx = N.x; lz = N.z; lh = G.dedgeStartH(e);
        continue;
      }
      const e = route.edges[ei], N = G.dedgeTo(d), node = G.nodes[N], hin = G.dedgeEndH(d), hout = G.dedgeStartH(e);
      const turn = angleDiff(hout - hin), ang = Math.abs(turn);
      // (Round a roundabout's ring, one-way street to one-way street, a bend: straight on.)
      const m: Move = ang < Math.PI / 4 || (G.streets[d >> 1].ring && G.streets[e >> 1].ring) ? "S" : turn > 0 ? "L" : "R";
      // Signal at this node, on the approach: STOP_BACK short of the street's mouth.
      const ai = G.armIndexIn(d);
      const toNode = along(node.x, node.z);
      if (node.control === "signal") this.signals.push({ node: N, phase: node.phaseOf[ai], sLine: legS + toNode - node.arms[ai].mouth - STOP_BACK, move: m });
      else if (node.control === "stop") this.stops.push({ node: N, sLine: legS + toNode - node.arms[ai].mouth - STOP_BACK });
      // (Its give-way line is the street's painted stop line, STOP_BACK short of the mouth: behind the
      // crosswalk, not on it.)
      else if (G.streets[e >> 1].ring && !G.streets[d >> 1].ring) this.yields.push({ node: N, sLine: legS + toNode - node.arms[ai].mouth - STOP_BACK });
      this.nodes.push({ node: N, sLine: legS + toNode - node.arms[ai].mouth - STOP_BACK, sOut: legS + toNode + G.armOut(e).mouth, from: d, to: e, move: m });
      // Straight on along the same line (or near enough): the leg carries on.
      if (ang < 1e-4) { d = e; marvel(); continue; }
      // The turn's lane: the kerb lane for a right (the inner for a wide one), the inner for a
      // left, the lane it is in for a bend; but where the leg is too short to change lanes on
      // (between close turns), the lane it is in. The corner for lane o: where the incoming lane's
      // line meets the outgoing one's (u along the incoming lane from abreast of the node to it).
      // The turn starts T before it and ends T after.
      const fi = [Math.cos(hin), -Math.sin(hin)], fo = [Math.cos(hout), -Math.sin(hout)];
      const den = fi[0] * fo[1] - fi[1] * fo[0];
      // (v: along the outgoing lane from abreast of the node to it.)
      const corner = (o: number, oo = o) => {
        const ix = node.x + Math.sin(hin) * o, iz = node.z + Math.cos(hin) * o, ox = node.x + Math.sin(hout) * oo, oz = node.z + Math.cos(hout) * oo;
        const uu = ((ox - ix) * fo[1] - (oz - iz) * fo[0]) / den, cx = ix + fi[0] * uu, cz = iz + fi[1] * uu;
        return { u: uu, v: (cx - ox) * fo[0] + (cz - oz) * fo[1], cx, cz };
      };
      const R = m === "R" ? R_RIGHT : m === "L" ? R_LEFT : m === "S" && G.ground && !G.ground.flat ? hillBend(ang, Math.min(G.streets[d >> 1].half, G.streets[e >> 1].half)) : R_BEND;
      const RIGHT_LANE = wide ? LANE_INNER : LANE_KERB;
      let oIn = m === "R" ? RIGHT_LANE : m === "L" ? LANE_INNER : laneOf(lo);
      // (A wide right goes over to the inner lane in what room there is, down to WIDE_MUST_CHANGE:
      // from the kerb lane its trailer would cut across the corner.)
      const legRoom = toNode + corner(oIn).u - R * Math.tan(ang / 2), mustIn = wide && m === "R" && legRoom >= WIDE_MUST_CHANGE;
      if (oIn !== laneOf(lo) && legRoom < MIN_CHANGE && !mustIn) oIn = laneOf(lo);
      // (The last turn, a left from the kerb lane with too little room after it to move back to
      // the kerb before the stop: taken wide, into the kerb lane, so the stop is at the kerb. A garage's
      // way in starts in the kerb lane, so a last left into one is taken from the kerb lane even from
      // the inner lane, where the leg before it has room to move over. On seed 13's city 7 the truck
      // otherwise moved 3 m across in 4.5 m. A car's path, `through`, has no stop at its end.)
      if (m === "L" && !route.through && ei === route.edges.length - 1 && oIn === LANE_INNER && (lo === LANE_KERB || !!route.garageIn && legRoom >= MIN_CHANGE) && route.after - corner(oIn).v - R * Math.tan(ang / 2) < MIN_CHANGE) oIn = LANE_KERB;
      // (Still swung out of a wide right just behind: this turn tightens to leave it easeLen
      // to ease back over in first; with too little room even for that, on from where it is.)
      const back = easeLen(lo, m === "S" ? BEND_RATE : 1);
      if (lo !== laneOf(lo) && toNode + corner(oIn).u - back < WIDE_T_FLOOR) oIn = lo;
      const recover = lo !== laneOf(lo) && oIn !== lo ? back : 0;
      // (Whether this is the route's last turn, past any nodes it goes straight on through after it,
      // and how far it runs on through them: a wide one's.)
      let lastTurn = true, runOn = 0;
      if (wide) for (let k = ei + 1, ek = e; k < route.edges.length; k++) {
        if (Math.abs(angleDiff(G.dedgeStartH(route.edges[k]) - G.dedgeEndH(ek))) >= 1e-4) { lastTurn = false; break; }
        runOn += G.faceLen(ek); ek = route.edges[k];
      }
      // (A wide right comes out swung: its corner where the incoming lane's line meets the swung
      // outgoing one's. Left no room to leave the kerb lane, as pulling out from a stop just short of
      // the corner: swung out further, its cab out over the centre line, always: from the kerb lane
      // unswung, its trailer would cut the corner. Otherwise not into a stop just round the corner,
      // with no room to go on over to the kerb before it.)
      // (Room after it measured from the swung corner, WIDE_SWING further on than its lane's.)
      const swing = wide && m === "R" && (oIn === LANE_KERB || !lastTurn || runOn + route.after - corner(oIn, oIn - WIDE_SWING).v - R * Math.tan(ang / 2) >= WIDE_KERB_CHANGE);
      // (Out of the kerb lane into a stop close round the corner: swung only as far as it can come
      // back from before the stop, by the room after the turn (easeLen and WIDE_T_FLOOR): out over
      // the centre line, or to the inner lane's far side, or else only into the inner lane, which
      // needs nothing made up after. The trade: the less it swings, the further its trailer clips
      // into the block at the corner; and from the inner lane the leg to the stop is too short
      // to reach the kerb, so it stops in the inner lane rather than jumping sideways to it.)
      const fits = (o: number) => runOn + route.after - corner(oIn, o).v >= easeLen(o) + WIDE_T_FLOOR;
      const kerbOut = !swing || oIn !== LANE_KERB || !lastTurn || fits(LANE_INNER - 2 * WIDE_SWING) ? LANE_INNER - 2 * WIDE_SWING : fits(LANE_INNER - WIDE_SWING) ? LANE_INNER - WIDE_SWING : LANE_INNER;
      const oOut = wide && m === "L" && oIn === LANE_INNER ? WIDE_LEFT : !swing ? oIn : oIn === LANE_INNER ? LANE_INNER - WIDE_SWING : kerbOut, { u, v, cx, cz } = corner(oIn, oOut);
      // (Where streets are short and turns close together, a turn tightens to fit the room it has:
      // the leg behind it, half the way to the next turn's corner (past any nodes it goes straight
      // on through), the way to the stop after the last. Its neighbours then never overlap it.)
      let room = NaN, run = 0, ej = e;
      for (let k = ei + 1; k < route.edges.length; k++) {
        const e2 = route.edges[k], N2 = G.nodes[G.dedgeTo(ej)], h1 = G.dedgeEndH(ej), h2 = G.dedgeStartH(e2), t2 = angleDiff(h2 - h1);
        run += G.faceLen(ej); ej = e2;
        // (A curve ahead: the turn and the move back into its lane fit on the straight before it.)
        if (N2.joint) { room = run - v - MIN_CHANGE; break; }
        if (Math.abs(t2) < 1e-4) continue;
        // (That turn's corner, in the lane it will take.)
        const o2 = Math.abs(t2) < Math.PI / 4 ? laneOf(oOut) : t2 > 0 ? LANE_INNER : RIGHT_LANE;
        const f1 = [Math.cos(h1), -Math.sin(h1)], f2 = [Math.cos(h2), -Math.sin(h2)], dn = f1[0] * f2[1] - f1[1] * f2[0];
        const ix2 = N2.x + Math.sin(h1) * o2, iz2 = N2.z + Math.cos(h1) * o2, ox2 = N2.x + Math.sin(h2) * o2, oz2 = N2.z + Math.cos(h2) * o2;
        const u2 = ((ox2 - ix2) * f2[1] - (oz2 - iz2) * f2[0]) / dn;
        room = (run + u2 - v) / 2;
        // (A bend before a turn that changes lane: it leaves that turn room to change lane in.)
        // (Never tighter for it than a bend was before it was widened: BEND_MIN.)
        if (m === "S" && Math.abs(t2) >= Math.PI / 4 && o2 !== oOut) room = Math.min(room, Math.max(run + u2 - v - (t2 > 0 ? R_LEFT : R_RIGHT) * Math.tan(Math.abs(t2) / 2) - MIN_CHANGE - LANE_LEAD, BEND_MIN * Math.tan(ang / 2)));
        break;
      }
      if (Number.isNaN(room)) {
        room = Math.max(run + route.after - v - 0.5 - settle, Math.min(run + route.after - v - 0.5, WIDE_T_FLOOR));   // (no turn left: on to the stop)
        // (A bend out of the inner lane with only the stop after it: it leaves room to move back
        // over to the kerb before the stop, as the last leg does: never tighter than BEND_MIN.)
        if (m === "S" && oOut !== LANE_KERB) room = Math.min(room, Math.max(run + route.after - v - MIN_CHANGE - LANE_LEAD, BEND_MIN * Math.tan(ang / 2)));
      }
      let T = Math.min(R * Math.tan(ang / 2), Math.max(0.3, toNode + u - recover), Math.max(0.3, room));
      // (The last turn, still swung (carried on through it): it leaves the leg to the stop room to go
      // on over to the kerb, WIDE_KERB_CHANGE (scaled to the shift), or at least back into the inner
      // lane, easeLen.)
      // (Never squeezed tighter for it than WIDE_T_FLOOR: with less room, a shorter leg.)
      if (wide && lastTurn && oOut !== laneOf(oOut)) T = Math.min(T, Math.max(Math.min(T, WIDE_T_FLOOR), run + route.after - v - WIDE_KERB_CHANGE * kerbLen(oOut) / WIDE_MUST_CHANGE, Math.min(T, run + route.after - v - easeLen(oOut))));
      pushLine(toNode + u - T, oIn, mustIn);
      this.turns.push({ s: this.length, dir: m === "L" ? -1 : m === "R" ? 1 : (turn > 0 ? -1 : 1), bend: m === "S" && ang < SIGNAL_BEND });
      const sx = cx - fi[0] * T, sz = cz - fi[1] * T;
      const tp = turnPiece(this.length, sx, sz, hin, T, turn > 0 ? 1 : -1, m === "L" ? SPEED_LEFT : m === "R" ? SPEED_RIGHT : SPEED_BEND, ang, m === "S" ? oIn : undefined, m === "S" ? BEND_MIN : R);
      this.pieces.push(tp);
      this.length += tp.len;
      d = e; lo = oOut; legS = this.length;
      // The next leg starts on the outgoing street's centre line abreast of the turn's end.
      const ex = cx + fo[0] * T, ez = cz + fo[1] * T;
      lh = hout; lx = ex - Math.sin(hout) * oOut; lz = ez - Math.cos(hout) * oOut;
      marvel();
    }
    // Final leg to the stop point, `after` metres along the last dedge from the node it leaves.
    const stE = G.streets[d >> 1], PE = G.facePt(d, route.after, -stE.half), onCurve = curved(d);
    // (Up into a garage, from the kerb lane always, as its way in starts there: else, a last leg too
    // short to change lanes on left in the inner lane, the path would jump 3 m across to it. Seed
    // 500's city 11, out of a bend in the inner lane 9.7 m short of the garage's turn.)
    if (onCurve) pushCurve(route.after);
    else {
      const run = along(PE.x, PE.z), on = Math.max(0, run - settle);
      pushLine(on, LANE_KERB, !!route.garageIn);
      if (settle) { lx += Math.cos(lh) * on; lz -= Math.sin(lh) * on; pushLine(run - on, lo); }
    }
    this.endEdge = d; this.endA = route.after; this.endLane = lo;
    if (route.garageIn) {
      // On into a garage and up onto its roof, from the kerb lane where the street leg ends.
      const ex = PE.x + Math.sin(PE.h) * LANE_KERB, ez = PE.z + Math.cos(PE.h) * LANE_KERB;
      this.tail(GARAGE_IN, ex, ez, PE.h, GARAGE_IN_RAMP, 0, GARAGE_H);
    }
    if (route.climb) {
      for (let c: ClimbOn | undefined = route.climb, y0 = route.climb.y0; c; y0 = c.y1, c = c.then) this.ramps.push({ s0: c.s0, s1: c.s1, y0, y1: c.y1, fly: true });
      // (Air mail has the right of way: it stops for no sign, gives way at no roundabout, and flies through
      // the lights, which are kept so that it can turn them green, journey.ts. It takes no notice at all
      // of a junction it passes over or under, clear of the traffic all the way across.)
      const among = (s: number) => Math.abs(this.overTraffic(s)) <= CLEAR_LANES;
      const crossed = (n: { sLine: number; sOut: number }) => { for (let s = n.sLine; s <= n.sOut; s++) if (among(s)) return true; return false; };
      const met = new Set(this.nodes.filter(crossed).map((n) => n.sLine));
      const only = <T extends { sLine: number }>(l: T[]) => { l.splice(0, l.length, ...l.filter((n) => met.has(n.sLine))); };
      only(this.signals); only(this.nodes);
      this.stops.length = this.yields.length = 0;
      // (The light past its stop is one it turns green too, so that nobody waiting there keeps it from its stop.)
      const last = G.nodes[G.dedgeTo(d)];
      if (last.control === "signal" && among(this.length)) { const ai = G.armIndexIn(d); this.signals.push({ node: last.id, phase: last.phaseOf[ai], sLine: this.length + G.faceLen(d) - route.after - last.arms[ai].mouth - STOP_BACK, move: "S" }); }
    }
  }

  private find(s: number): Piece {
    const p = this.pieces;
    if (s < p[this.cursor].s0) this.cursor = 0;
    while (this.cursor < p.length - 1 && s >= p[this.cursor].s0 + p[this.cursor].len) this.cursor++;
    return p[this.cursor];
  }

  // Lateral offset from the centre line at the last eval (traffic: NaN in a turn), and the
  // street's heading there (a turn's at its start).
  lastOffset = LANE_KERB;
  lastLineH = 0;

  // eval, leaving the search cursor and lastOffset (which traffic reads) as they were: for
  // looking elsewhere along the path than where the truck is. (The lane offset and line heading
  // eval finds there are kept in peekOffset and peekLineH.)
  peekOffset = LANE_KERB;
  peekLineH = 0;
  peek(s: number, out: Pose): Pose {
    const cursor = this.cursor, lastOffset = this.lastOffset, lastLineH = this.lastLineH;
    this.eval(s, out);
    this.peekOffset = this.lastOffset; this.peekLineH = this.lastLineH;
    this.cursor = cursor; this.lastOffset = lastOffset; this.lastLineH = lastLineH;
    return out;
  }

  eval(s: number, out: Pose): Pose {
    this.evalLane(s, out);
    if (this.route.sideIn || this.route.sideOut) { const o = this.sideAt(s); out.x += Math.sin(out.h) * o; out.z += Math.cos(out.h) * o; }
    return out;
  }
  private evalLane(s: number, out: Pose): Pose {
    s = Math.min(Math.max(s, 0), this.length);
    const p = this.find(s);
    const u = s - p.s0;
    if (p.kind === "curve") {
      // (c: how far along the centre line. Over the ease, where the offset changes, by Newton's
      // method from the even share.)
      const D = p.o - p.oa, done = p.tc + p.k * (p.oa + D / 2) * p.tc;
      let c = p.tc + (u - done) / (1 + p.k * p.o), o = p.o, slope = 0;
      if (u < done) {
        c = u * p.tc / done;
        for (let i = 0; i < 3; i++) { const t = c / p.tc; c -= (c + p.k * (p.oa * c + D * p.tc * t * t * t * t * (2.5 + t * (t - 3))) - u) / (1 + p.k * (p.oa + D * smooth(t))); }
        const t = c / p.tc; o = p.oa + D * smooth(t); slope = D * smoothD(t) / p.tc;
      }
      const h = p.h0 + p.k * c, sh = Math.sin(h), ch = Math.cos(h);
      out.x = p.x0 + (sh - Math.sin(p.h0)) / p.k + sh * o;
      out.z = p.z0 + (ch - Math.cos(p.h0)) / p.k + ch * o;
      out.h = h - Math.atan2(slope, 1 + p.k * o);
      // (The steer and the body's roll ease in and out; the path itself is the plain arc.)
      out.k = p.k / (1 + p.k * p.o) * smooth(Math.max(0, Math.min(1, u / CURVE_EASE, (p.len - u) / CURVE_EASE)));
      this.lastOffset = o; this.lastLineH = h;
      return out;
    }
    if (p.kind === "arc") {
      this.lastOffset = p.lane ?? NaN; this.lastLineH = p.h0;
      const U = turnUnit(p.ang), w = Math.min(Math.max(u / p.sc, 0), U.len);
      const f = (w / U.len) * U.N, i = Math.min(U.N - 1, Math.floor(f)), a = f - i;
      const fx = (U.xs[i] + (U.xs[i + 1] - U.xs[i]) * a) * p.sc, fy = (U.ys[i] + (U.ys[i + 1] - U.ys[i]) * a) * p.sc * p.sgn;
      const sh = Math.sin(p.h0), ch = Math.cos(p.h0);
      out.x = p.x0 + ch * fx - sh * fy;
      out.z = p.z0 - sh * fx - ch * fy;
      out.h = p.h0 + p.sgn * U.hAt(w); out.k = p.sgn * U.kAt(w) / p.sc;
      // (Through a bend, in its lane: the lane's heading is its own.)
      if (p.lane !== undefined) this.lastLineH = out.h;
      return out;
    }
    // Lane offset: o0, blending to o1 over [c0, c0 + tc].
    let o = u < p.c0 || p.tc <= 0 ? p.o0 : p.o1, od = 0, odd = 0;
    if (p.tc > 0 && u >= p.c0 && u <= p.c0 + p.tc) { const w = (u - p.c0) / p.tc, D = p.o1 - p.o0; o = p.o0 + D * smooth(w); od = D * smoothD(w) / p.tc; odd = D * smoothDD(w) / (p.tc * p.tc); }
    this.lastOffset = o; this.lastLineH = p.h;
    const sh = Math.sin(p.h), ch = Math.cos(p.h);
    out.x = p.x0 + ch * u + sh * o;
    out.z = p.z0 - sh * u + ch * o;
    out.h = p.h - Math.atan(od);
    out.k = -odd / Math.pow(1 + od * od, 1.5);
    // A box truck's: its body lies from its rear axle, on its own track, to its nose on the lane change.
    if (p.rear) {
      const L = this.route.nose!, at = (v: number) => { const f = v / p.len * (p.rear!.length - 1), i = Math.min(p.rear!.length - 2, Math.floor(f)); return p.rear![i] + (p.rear![i + 1] - p.rear![i]) * (f - i); };
      const turn = (v: number) => Math.asin((laneAt(p.o0, p.o1, p.c0, p.tc, v) - at(v)) / L);
      const r = at(u), E = 0.25, u1 = u + E <= p.len ? u + E : u - E, h0 = turn(u);
      this.lastOffset = r;
      out.x = p.x0 + ch * u + sh * r; out.z = p.z0 - sh * u + ch * r;
      out.h = p.h - h0; out.k = (h0 - turn(u1)) / (u1 - u);
      return out;
    }
    // A tractor's (route.nose, route.tail): its path is its rear axle's, and its body, on the path's
    // heading, would swing its nose out past the new lane in a change over to the kerb lane (up to
    // 2.5 m over the kerb, in a short one), and its tail out over the kerb in a change away from it.
    // Instead, over to the kerb, it points at where the path will be a nose's length on, so its nose
    // keeps to the path; away from it, from where the path was a tail's length back, so its tail does.
    const L = p.o1 > p.o0 ? this.route.nose ?? 0 : -(this.route.tail ?? 0);
    // (A street's lane changes only: not a ramp's shift off it.)
    if (L !== 0 && p.tc > 0 && Math.max(Math.abs(p.o0), Math.abs(p.o1)) <= LANE_KERB && u > p.c0 - Math.max(L, 0) && u < p.c0 + p.tc - Math.min(L, 0)) {
      // (Its curvature, for the wheels' steer, the turned heading's rate along the path.)
      const h0 = this.bodyH(p, u, L), E = 0.25;
      const u1 = u + E <= p.len ? u + E : u - E;   // (stepping back where the line ends)
      out.h = h0; out.k = (this.bodyH(p, u1, L) - h0) / (u1 - u);
    }
    return out;
  }
  // The truck's heading at u along line piece p, turned to keep its nose (L > 0) or tail (L < 0) to
  // the path through a lane change (eval).
  private bodyH(p: Extract<Piece, { kind: "line" }>, u: number, L: number) {
    const lane = (v: number) => { const w = Math.min(1, Math.max(0, (v - p.c0) / p.tc)); return p.o0 + (p.o1 - p.o0) * smooth(w); };
    const w = (u - p.c0) / p.tc, od = w > 0 && w < 1 ? (p.o1 - p.o0) * smoothD(w) / p.tc : 0;
    // (Eased in over the line's first few metres, where the nose looks on into a change that close
    // to its start, and out over its last, where the tail looks back at one that close to its end:
    // the turn either side is on the path's own heading.)
    const b = smooth(Math.min(1, Math.max(0, L > 0 ? u / Math.min(L, 4) : (p.len - u) / Math.min(-L, 4))));
    return p.h - Math.atan(od) * (1 - b) - Math.atan((lane(u + L) - lane(u)) / L) * b;
  }

  // The indicator at s: the side of a lane change under way or about to start on the straight the
  // truck is on, else of the next turn within 45 m. (It is out of the last turn before it signals a
  // change after it; a street's slight bends are not signalled.)
  indicator(s: number): -1 | 0 | 1 {
    for (const p of this.pieces) {
      if (s < p.s0 || s >= p.s0 + p.len) continue;
      if (p.kind === "line" && p.tc > 0 && Math.abs(p.o1 - p.o0) > 2 && s < p.s0 + p.c0 + p.tc && s > p.s0 + p.c0 - 25) return p.o1 > p.o0 ? 1 : -1;
      break;
    }
    for (const t of this.turns) { const d = t.s - s; if (!t.bend && d > -12 && d < 45) return t.dir; }
    return 0;
  }
  // Speed limit at s from turns and lane changes ahead (braking at `brake` m/s^2), looking
  // `range` metres on. A lane change squeezed into a short leg is a sharp S-bend: its peak
  // curvature (SMOOTH_DD_MAX * offset / length^2 for the smoothstep) is held to LANE_LAT_ACCEL.
  speedLimit(s: number, brake: number, range = 70): number {
    let v = Infinity;
    const limit = (r0: number, r1: number, vmax: number) => {
      if (r1 < s || r0 > s + range) return;
      v = Math.min(v, Math.sqrt(vmax * vmax + 2 * brake * Math.max(0, r0 - s)));
    };
    for (const p of this.pieces) {
      if (p.s0 > s + range) break;
      if (p.kind !== "line") { limit(p.s0, p.s0 + p.len, p.vmax); continue; }
      // (A box truck's rear axle takes about half as long again over it as its nose: rearTrack.)
      const tc = p.rear ? 1.5 * p.tc : p.tc;
      if (p.tc > 0) limit(p.s0 + p.c0, p.s0 + p.c0 + p.tc, Math.sqrt(LANE_LAT_ACCEL * tc * tc / (SMOOTH_DD_MAX * Math.abs(p.o1 - p.o0))));
      if (p.vmax !== undefined) limit(p.s0, p.s0 + p.len, p.vmax);
    }
    return v;
  }
}

// ---- planner --------------------------------------------------------------------------------
// A goal is a dedge to stop on: leave the node it starts from along it, stop `after` metres on.
// `straight`: reach it by going straight through that node, so the whole final leg is in the
// kerb lane (truck swaps park two vehicles nose to tail there).
export interface Goal { d: number; after: number; straight?: boolean }
const TURN_COST: Record<Move, number> = { S: 0, R: 14, L: 26 };
const MARVEL_AGAIN = 6;   // what a metre of it counts as once the visit has seen it, so that the truck drives a long way round to one it has not
const MARVEL_COST = 0.5, MARVEL_COSTS: Partial<Record<MarvelId, number>> = { bridge: 0.1, plain: 0.4 }, MARVEL_LEAST = 0.1;   // what a metre of a marvel's street counts as while the visit has not seen that marvel yet, the marvels off most routes less, and the least of these
const SCENIC_COST = 0.5;   // what a metre of a street tagged scenic counts as, so the truck goes a little out of its way to drive it

// Cheapest route from the start (dedge d, `before` metres short of its end) to any goal: A* over
// dedges (no U-turns), costed by length and turns. The first move is made at the node being
// approached, so a goal on the current dedge is reached by going round the block.
// `ok`: whether a dedge may be driven (the city's streets). `move`: whether the move from one dedge
// onto the next may be made (a tractor-trailer's: citygraph.ts noTractor). `seen`: the marvels this
// visit has already seen.
export function planRoute(G: CityGraph, d: number, before: number, goals: Goal[], maxExpand = 6000, ok: ((d: number) => boolean) | null = null, move: ((d: number, e: number) => boolean) | null = null, seen: readonly MarvelId[] = []): Route | null {
  type State = { d: number; g: number; f: number; edges: number[] };
  const least = G.streets.some((s) => s.marvel) ? MARVEL_LEAST : 1;   // (what the metres still to go cost at the least)
  const goalPts = goals.map((gl) => G.nodes[G.dedgeFrom(gl.d)]);
  const h = (e: number) => {
    const n = G.nodes[G.dedgeTo(e)];
    let best = Infinity;
    for (const p of goalPts) best = Math.min(best, Math.hypot(p.x - n.x, p.z - n.z));
    return best * least;
  };
  const open: State[] = [{ d, g: before, f: before + h(d), edges: [] }];
  const closed = new Map<number, number>();
  let expanded = 0;
  while (open.length && expanded++ < maxExpand) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const st = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    if ((closed.get(st.d) ?? Infinity) <= st.g) continue;
    closed.set(st.d, st.g);
    // (Moves in a fixed order, straight on first, then right, then left, as on the old grid.)
    const moves = G.movesFrom(st.d).sort((p, q) => MOVE_ORDER[p.move] - MOVE_ORDER[q.move] || p.turn - q.turn);
    for (const mv of moves) {
      if (move && !move(st.d, mv.to)) continue;
      for (const gl of goals)
        if (gl.d === mv.to && (!gl.straight || mv.move === "S")) {
          // Goal edges are checked when popped, so the first one found is the cheapest.
          return { d, before, edges: [...st.edges, mv.to], after: gl.after };
        }
      if (ok && !ok(mv.to)) continue;
      const on = G.streets[mv.to >> 1], g = st.g + on.len * (on.tags.scenic ? SCENIC_COST : on.marvel ? (seen.includes(on.marvel) ? MARVEL_AGAIN : MARVEL_COSTS[on.marvel] ?? MARVEL_COST) : 1) + TURN_COST[mv.move];
      open.push({ d: mv.to, g, f: g + h(mv.to), edges: [...st.edges, mv.to] });
    }
  }
  return null;
}
const MOVE_ORDER: Record<Move, number> = { S: 0, R: 1, L: 2 };

// The kerbside goals beside a block: one per face, each with the block on the truck's right.
export function blockGoals(G: CityGraph, block: number, after: number, straight = false): Goal[] {
  return G.blocks[block].faces.map((f) => ({ d: f, after, straight }));
}

// How wide a ramp's deck must be, either side of its track, for the biggest truck that uses it
// (a 26 ft box truck) to stay on it: its rear axle follows the track, so through a turn its front
// swings out wide and its back cuts in. Per sample of `step` metres along the track: the left
// edge's offset (negative) and the right's, at least `half` and with a margin, widened smoothly
// into and out of the turns (as real ramps are). In the track's own frame, so one per kind.
const SWEEPS = new Map<string, { l: number[]; r: number[] }>();
export function trackSweep(kind: "up" | "down" | ExitKind, half: number, step = 0.75): { l: number[]; r: number[] } {
  const key = `${kind}/${half}/${step}`, hit = SWEEPS.get(key);
  if (hit) return hit;
  const p = kind === "up" ? Path.garageTrack(false, 0, 0, 0) : Path.garageTrack(true, 0, 0, 0, isExitKind(kind) ? kind : undefined);
  const FRONT = 8.65, REAR = -2.7, HW = 1.32, MARGIN = 0.45, q = { x: 0, z: 0, h: 0, k: 0 };
  const S: { x: number; z: number; rx: number; rz: number }[] = [];
  for (let s = 0; s <= p.length + 1e-6; s += step) { p.eval(Math.min(s, p.length), q); S.push({ x: q.x, z: q.z, rx: Math.sin(q.h), rz: Math.cos(q.h) }); }
  const n = S.length, L = new Array<number>(n).fill(0), R = new Array<number>(n).fill(0);
  for (let s = 0; s <= p.length; s += step / 2) {
    p.eval(s, q);
    const fx = Math.cos(q.h), fz = -Math.sin(q.h), rx = Math.sin(q.h), rz = Math.cos(q.h), i0 = Math.round(s / step);
    for (let u = REAR; u <= FRONT + 1e-6; u += 0.5) for (const k of [-HW, HW]) {
      const x = q.x + fx * u + rx * k, z = q.z + fz * u + rz * k;
      let bi = i0, bd = Infinity;
      for (let i = Math.max(0, i0 - Math.ceil(6 / step)); i <= Math.min(n - 1, i0 + Math.ceil(14 / step)); i++) { const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
      const off = (x - S[bi].x) * S[bi].rx + (z - S[bi].z) * S[bi].rz;
      if (off < L[bi]) L[bi] = off; if (off > R[bi]) R[bi] = off;
    }
  }
  // Widest within a few metres either way, then eased along.
  const spread = (a: number[], pick: (x: number, y: number) => number, w: number) => a.map((_, i) => { let v = a[i]; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) v = pick(v, a[j]); return v; });
  const ease = (a: number[], w: number) => a.map((_, i) => { let t = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) { t += a[j]; c++; } return t / c; });
  const w = Math.ceil(4 / step), e = Math.ceil(5 / step);
  const l = ease(spread(L.map((v) => Math.min(-half, v - MARGIN)), Math.min, w), e).map((v) => Math.min(-half, v));
  const r = ease(spread(R.map((v) => Math.max(half, v + MARGIN)), Math.max, w), e).map((v) => Math.max(half, v));
  const out = { l, r };
  SWEEPS.set(key, out);
  return out;
}
