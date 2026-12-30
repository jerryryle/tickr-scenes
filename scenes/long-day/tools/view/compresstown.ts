// The viewer's subject of the town under a lens (tools/view.ts): a prototype for the surrealist town. A box truck drives
// down a dense street. In about a second the whole city shrinks, all of it at once and smoothly, into a miniature round
// the horizon, as if a great lens had passed over it, and the elephants' plain (stilts.ts) lies open in the middle.
// Some 13 s later the lens lets go and the city swells back round the truck.
//   make view VIDEO=1 VIEW='compresstown how=lens cam=back secs=21; compresstown how=picture cam=back secs=21'
//
// No house has a movement of its own. One smooth map takes every true place in the city to the place where it is drawn,
// and the vertex shader applies it from a few uniforms (svctGlsl). svctMap is the same map on the CPU, for what is in
// sight. The truck, the road, its markings, the plain and the elephants are never mapped.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { num } from "./subject.ts";
import type { Built, Subject } from "./subject.ts";
import { SVEL_HALF, SVEL_LANE, SVEL_SPEED, SVEL_V, svelChase, svelCount, svelGround, svelHerd, svelLights, svelShape, svelTris, svelTruck, svelKitSun, svelWalked, SvelSun } from "./stilts.ts";
import type { SvelWalk } from "./stilts.ts";
import { SVST2_HAZE_PLAIN, SVST2_HAZE_TOWN, SVST2_LIGHT, SVST2_WALLS, svst2House, svst2Sky } from "./stretchtown.ts";

export type SvctHow = "lens" | "zoom" | "picture" | "sweep" | "pinch" | "arch" | "roll" | "squeeze" | "curve" | "push" | "both";
// The two that take the city behind the camera. Both work on each side of the street by itself, in the camera's own frame
// (along + i across), and keep every small shape. SVCT_END m of street are drawn each way, just past the street's haze.
//   sweep: the angle from straight behind shrinks to SVCT_NARROW of itself, so the city parts ahead and swings round, and distances close on SVCT_FAR m.
//   pinch: everything flows from a point SVCT_FROM_AHEAD m ahead to one SVCT_TO_BEHIND m behind, to SVCT_PINCH of its size, and bows out round the camera by SVCT_PART m, over SVCT_BOW m each way.
export const SVCT_END = 224, SVCT_NARROW = 0.16, SVCT_FAR = 70, SVCT_FROM_AHEAD = 400, SVCT_TO_BEHIND = -75, SVCT_PINCH = 0.06, SVCT_PART = 15, SVCT_BOW = 130;
// The two that bend the city along the road. No point ever moves across the road, so every kerb and house front keeps its
// place beside it, and neighbours stay joined. A place is a m ahead of the camera and h m up, and `bend` is the strength.
//   arch: the street runs back past the camera, and the houses curl backwards over it, the more the nearer they come. Behind
//         the camera the street goes over an edge and down under the plain. It comes back over the horizon, bent towards the camera.
//   roll: the street rolls up from its far end, ground and houses together, passes over the camera and goes down behind it.
//         It comes back over the horizon as a wave that runs down towards the camera and flattens.
const SVCT_BENDS = 110, SVCT_LEAN = 0.95, SVCT_CURL = 1 / 11, SVCT_EDGE_AT = -8, SVCT_EDGE_R = 26, SVCT_ROLL_R = 30, SVCT_OVER = 60, SVCT_CREST = 36, SVCT_NEAR_END = -70;
// The three that press the city to the left and the right of the camera, on flat ground (rough versions, to choose from). Each
// leaves in one way, and comes back unfolding from the horizon along the road.
//   squeeze: the street's length shrinks towards the camera's sides, so the houses turn into thin slices beside the kerb.
//   curve: from the far end inwards, the rows turn round the camera in arcs, out to its sides and behind it.
//   push: the picture of the city is pushed out from the vanishing point and pressed against the picture's left and right edges.
const SVCT_PRESS = { squeeze: 7, curve: 8, push: 9, both: 10 } as Record<SvctHow, number>, SVCT_AFAR = 420, SVCT_ARMS = 70;
//   both: the squeeze and the curve as one map. The street's length shrinks, and from a place on it (`turn`) the kerb leaves the
//         road along a circle that tightens. The rows behind the front one lie inside that circle, so nothing overlaps.
//         It leaves with the circle ahead, running in from the horizon. It comes back along the road from the horizon with its
//         kerbs on the road, and only the last SVCT_FLARE m at its near end bend outwards. That end swings in and settles beside the camera.
//         The herd goes the way the town went: in front of the arriving rows it is drawn in along the road and swings round the camera, to the left and to the right (SVCT_SWEEP).
interface SvctBoth { near: number; far: number; thin: number; curve: number; turn: number; down: number }
const svctShut = (how: SvctHow) => SVCT_SHUT, svctBack = (how: SvctHow, d: number) => how === "both" ? d * 1.4 : d;   // s: the return's middle, and its length for a leaving of `d`
export const SVCT_FLARE = 28;
// The herd's sweep at the return, in fractions of the return: when it begins and ends, and when each elephant passes the edge of the picture. They swing round SVCT_WHEEL m from the camera.
export const SVCT_SWEEP = [-0.1, 0.6], SVCT_EXIT = [0.38, 0.385, 0.35], SVCT_WHEEL = 74;
// A smooth way through the points (u, value), flat at the last one.
function svctThrough(P: number[][], u: number): number {
  let i = 0; while (i < P.length - 2 && u > P[i + 1][0]) i++;
  const d = (j: number) => j < 0 || j > P.length - 2 ? 0 : (P[j + 1][1] - P[j][1]) / (P[j + 1][0] - P[j][0]), m = (j: number) => j === P.length - 1 ? 0 : j === 0 ? d(0) : d(j - 1) * d(j) <= 0 ? 0 : 2 * d(j - 1) * d(j) / (d(j - 1) + d(j));
  const h = P[i + 1][0] - P[i][0], c = Math.max(0, Math.min(1, (u - P[i][0]) / h)), c2 = c * c, c3 = c2 * c;
  return (2 * c3 - 3 * c2 + 1) * P[i][1] + (c3 - 2 * c2 + c) * h * m(i) + (3 * c2 - 2 * c3) * P[i + 1][1] + (c3 - c2) * h * m(i + 1);
}
// `lead` is the balance: 0 squeezes more, 1 curves more.
function svctBoth(move: number, u: number, lead: number): SvctBoth {
  const mix = (a: number, b: number) => a + (b - a) * lead, soft = (a: number) => { const c = Math.max(0, Math.min(1, a)); return c * c * (3 - 2 * c); };
  if (move === 1) { const k = Math.pow(mix(0.04, 0.15), u), R = mix(26, 9); return { near: -SVCT_END * k, far: SVCT_END * k, thin: 1, curve: 1e-4 + Math.pow(u, 1.3) / R, turn: SVCT_END / (1 + 18 * u) - (R * 0.783 + 7) * Math.pow(u, 2.5), down: 0 }; }
  const near = svctThrough([[0, 400], [0.1, 230], [0.2, 130], [0.3, 78], [0.42, 46], [0.54, 24], [0.66, 6], [0.76, -20], [0.88, -120], [1, -SVCT_END]], u);
  return { near, far: 470 - (470 - SVCT_END) * soft(u), thin: 0.08 + 0.92 * soft((u - 0.5) / 0.5), curve: 20 * (1 - soft((u - 0.4) / 0.3)), turn: near + SVCT_FLARE, down: 60 * (1 - soft(u / 0.16)) };
}
export const svctBends = (how: SvctHow) => how === "arch" || how === "roll" || how in SVCT_PRESS;
export const svctBehind = (how: SvctHow) => how === "sweep" || how === "pinch";
export const SVCT_OPEN = 4, SVCT_SHUT = 17;                                  // s: the middle of the opening and of the closing
const SVCT_LOT = 14, SVCT_DEEP = 22, SVCT_ROWS = 4, SVCT_FROM = -34, SVCT_COLS = 80;   // (lots 14 m along the street and 22 m deep)
// The lens: the miniature's distance from the truck (m), and the turn round the horizon for each metre of street, which
// makes a house there SVCT_RING * SVCT_TURN of its true size. The street's two sides meet ahead and behind, SVCT_SEEN m off.
const SVCT_RING = 240, SVCT_TURN = 0.00375, SVCT_SEEN = (Math.PI / 2 - 0.02) / SVCT_TURN;
// The zoom: how far the camera seems to draw back from the city (m), and what it then makes of depths and of widths and heights.
const SVCT_BACK = 230, SVCT_FLAT = 0.3, SVCT_SMALL = 0.75;
// The lens on the picture: what is left of an angle round the horizon and of one up from it, and the farthest a thing is drawn (m).
const SVCT_ROUND = 0.15, SVCT_UP = 0.055, SVCT_EDGE = 500;

const svctUnit = (u: number) => Math.max(0, Math.min(1, u));
// The bend at time t: whether the city is away, which movement is on (1 leaves, 2 returns, 0 neither), how far the street has run (m;
// for the roll as it leaves, the place where it lifts off the ground), and how strongly the houses lean and the street's own path bends.
export interface SvctBend { away: boolean; move: 0 | 1 | 2; run: number; lean: number; path: number; r: number; edge?: number; both?: SvctBoth }
export function svctBend(how: SvctHow, t: number, d: number, bend: number): SvctBend {
  const soft = (u: number) => { const c = svctUnit(u); return c * c * (3 - 2 * c); }, r = SVCT_ROLL_R / Math.sqrt(bend);
  const u = (t - SVCT_OPEN) / d + 0.5, w = (t - svctShut(how)) / svctBack(how, d) + 0.5, none: SvctBend = { away: false, move: 0, run: 0, lean: 0, path: 0, r };
  if (how in SVCT_PRESS && (u > 0 && u < 1 || w > 0 && w < 1)) {
    if (how === "both") { const move = u < 1 ? 1 : 2, b = svctBoth(move, u < 1 ? u : w, bend); return { away: false, move, run: b.curve, lean: b.thin, path: b.turn, r: b.down, both: b }; }
    // (Here `lean` is what is left of the street's length, `path` how far ahead its middle has gone, `run` the size of the turn or push, and `r` how far down it is.)
    if (u < 1) { const s0 = Math.pow(u, 1.2), k = Math.exp(-3.2 * s0); return { away: false, move: 1, lean: how === "squeeze" ? k : 1, path: how === "squeeze" ? -22 * u ** 4 : 0, run: how === "curve" ? 460 * Math.exp(-5 * s0) : how === "push" ? soft(u) : 0, r: 0 }; }
    const k = 1 - Math.pow(1 - Math.pow(w, 1.2), 1.8), left = 1 - soft((w - 0.15) / 0.85); return { away: false, move: 2, lean: k, path: SVCT_AFAR * (1 - k), run: how === "curve" ? SVCT_ARMS * left : how === "push" ? 0.45 * left : 0, r: 70 * (1 - soft(w / 0.2)) };
  }
  if (u <= 0 || w >= (how in SVCT_PRESS ? 1 : 1.35)) return none; if (u >= 1 && w <= 0) return { ...none, away: true };
  if (u < 1) return how === "arch" ? { away: false, move: 1, run: 290 * Math.pow(u, 1.8), lean: SVCT_LEAN * bend * soft(u / 0.35), path: 1, r } : { away: false, move: 1, run: 232 - 290 * (1 - Math.pow(1 - Math.pow(u, 1.15), 1.5)), lean: 0, path: soft((u - 0.85) / 0.15), r };
  const run = 390 * Math.pow(Math.max(0, 1 - w), 2.1), back = 1 - soft((w - 0.45) / 0.9);   // (the houses straighten a little after the street has stopped)
  return { away: false, move: 2, run, lean: how === "arch" ? SVCT_LEAN * bend * back * soft(w / 0.2) : 0, path: how === "arch" ? soft(run / 60) : bend * (1 - soft((w - 0.3) / 0.95)), r: 70 * (1 - soft(w / 0.22)) };   // (here `r` is how far the city is still below the horizon)
}
// How high the street's path runs q m ahead as it returns: down under the horizon far off, and for the roll a wave (`g` strong) just
// behind the town's near end (`lip`), which itself stays on the ground.
function svctHill(q: number, lip: number, g: number, w: number): number {
  const c = Math.max(115, lip + 80), u = svctUnit((q - lip) / 75), f = Math.max(0, q - 170); return g * SVCT_CREST * Math.exp(-(((q - c) / 50) ** 2)) * u * u * (3 - 2 * u) - w * f * f / 1000 * (g > 0 ? 0.4 : 1);
}
// How far the lens is on at time t (0 the street, 1 the plain) for a movement of `d` seconds. It settles with a slight shimmer.
export function svctLens(t: number, d: number, behind = false): number {
  const later = t > (SVCT_OPEN + SVCT_SHUT) / 2, mid = later ? SVCT_SHUT : SVCT_OPEN, u = svctUnit((t - mid) / d + 0.5), k = u * u * (3 - 2 * u), a = Math.max(0, t - mid - d / 2);
  const shimmer = 0.013 * Math.sin(a * Math.PI * 2 / 0.5) * Math.exp(-a / 0.2);
  if (behind) return later ? 1 - k + Math.max(0, shimmer) * 0.3 : k;   // (the street may open again by a hair, and never crosses the road)
  return later ? 1 - k - shimmer : k + shimmer;
}
// The zoom holds the city still while it is on, so the city goes on from the same house: the metres it has waited by time t.
function svctWaited(t: number, d: number): number {
  const area = (mid: number) => { const u = svctUnit((t - mid) / d + 0.5); return d * (u * u * u - u * u * u * u / 2) + Math.max(0, t - mid - d / 2); };
  return SVEL_V * (area(SVCT_OPEN) - area(SVCT_SHUT));
}
export interface SvctView { how: SvctHow; bend?: SvctBend; e: number; x: number; ex: number; eh: number; ez: number; yaw: number }   // (the truck's place, and the eye's: along, up, across, and the way it looks)
export interface SvctAt { x: number; y: number; z: number; size: number }
// Where the point (px, py, pz) of a lot whose middle is at `lot` along the street is drawn, and how large.
export function svctMap(v: SvctView, px: number, py: number, pz: number, lot: number, out: SvctAt): SvctAt {
  const s = pz < 0 ? -1 : 1, e = v.e;
  if (v.bend) {
    if (v.how in SVCT_PRESS) {
      const b = v.bend, X = px - v.ex, side = pz < 0 ? -1 : 1; let x = X, z = pz;
      if (b.both && b.move) {
        const B = b.both, q = (X + SVCT_END) / (2 * SVCT_END), l = B.near + (B.far - B.near) * q * (B.thin + (1 - B.thin) * q), a = Math.max(0, l - B.turn) * B.curve, R = 1 / B.curve, inner = R * Math.exp(-(Math.abs(z) - SVEL_HALF) * B.curve);
        if (b.move === 1) { x = a > 0 ? B.turn + inner * Math.sin(a) : l; z = side * (SVEL_HALF + R - inner * Math.cos(a)); }
        else { const n = svctUnit((B.turn - l) / SVCT_FLARE); x = l; z += side * B.curve * n * n; }
      } else if (b.move) {
        x = X * b.lean + b.path;
        if (v.how === "curve" && b.move === 1) { const r = Math.hypot(x, z), f = b.run, th = Math.atan2(Math.abs(z), x), n = svctUnit((r / f - 0.15) / 3), t = th + (Math.PI - th) * 0.93 * n * n * (3 - 2 * n), q = r < f ? r : f + 60 * (1 - Math.exp((f - r) / 60)); x = q * Math.cos(t); z = side * q * Math.sin(t); }
        else if (v.how === "curve") { const n = svctUnit((b.path - SVCT_END * b.lean + 150 - x) / 150); z += side * b.run * n * n; }
        else if (v.how === "push" && x > 0.5) { const E = b.edge!, U = Math.abs(z) / x, V = (py - v.eh) / x, q = Math.hypot(U, V); if (U < E) z = side * x * Math.min(E, U + b.run * E * (U / q + (1 - U / q) * b.run) * (1 - U / E)); }
      }
      out.x = v.ex + x; out.y = py - (b.move ? b.r : 0); out.z = z; out.size = 1; return out;
    }
    const k = v.bend, a = px - v.ex, roll = v.how === "roll"; let q = a, X = a, Y = 0, T = 0;
    if (k.move === 1 && roll) {
      const l = a - k.run, r = k.r, over = Math.PI * r; X = a;
      if (l > 0) {
        if (l < over) { T = l / r; X = k.run + r * Math.sin(T); Y = r * (1 - Math.cos(T)); }
        else if (l < over + SVCT_OVER) { T = Math.PI; X = k.run - (l - over); Y = 2 * r; }
        else { const b = Math.min(Math.PI / 2, (l - over - SVCT_OVER) / (2 * r)); T = Math.PI + b; X = k.run - SVCT_OVER - 2 * r * Math.sin(b); Y = 2 * r * Math.cos(b) - Math.max(0, l - over * 2 - SVCT_OVER); }
      }
      Y -= 90 * k.path; q = 999;
    } else if (k.move === 1) {
      q = X = a - k.run; if (q < SVCT_EDGE_AT) { const l = SVCT_EDGE_AT - q; T = Math.min(Math.PI / 2, l / SVCT_EDGE_R); X = SVCT_EDGE_AT - SVCT_EDGE_R * Math.sin(T); Y = -SVCT_EDGE_R * (1 - Math.cos(T)) - Math.max(0, l - SVCT_EDGE_R * Math.PI / 2); }
    } else if (k.move === 2) {
      q = X = a + k.run; const lip = SVCT_NEAR_END + k.run, g = roll ? k.path : 0, w = Math.min(1, k.path);
      if (a < SVCT_NEAR_END && k.run > 0) { q = X = a; Y = -16 * Math.min(1, k.run / 12); } else { Y = svctHill(q, lip, g, w) - k.r; T = Math.atan((svctHill(q + 1, lip, g, w) - svctHill(q - 1, lip, g, w)) / 2); }
    }
    const c = svctUnit((SVCT_BENDS - q) / SVCT_BENDS), l = k.lean * c * c * (3 - 2 * c), m = Math.max(1e-3, l), t0 = 0.3 * m, t1 = t0 + m * py * SVCT_CURL, back = (Math.cos(t0) - Math.cos(t1)) / (m * SVCT_CURL), up = (Math.sin(t1) - Math.sin(t0)) / (m * SVCT_CURL);
    out.x = v.ex + X - Math.sin(T) * up - Math.cos(T) * back; out.y = Y + Math.cos(T) * up - Math.sin(T) * back; out.z = pz; out.size = 1; return out;
  }
  if (v.how === "lens") {
    // With z = along + i across (from the truck), the street lies on the ring as W = ring * i * exp(-i turn (z - kerb)), and
    // half way there a point is at z^(1-e) W^e. Both are conformal, so a small thing keeps its shape all the way.
    const x = px - v.x, y = s * pz, r = Math.hypot(x, y), a = Math.atan2(y, x);
    const w = Math.exp((1 - e) * Math.log(r) + e * (Math.log(SVCT_RING) + SVCT_TURN * (y - SVEL_HALF))), f = (1 - e) * a + e * (Math.PI / 2 - SVCT_TURN * x);
    out.size = w * Math.hypot((1 - e) * x / (r * r), -(1 - e) * y / (r * r) - e * SVCT_TURN); out.x = v.x + w * Math.cos(f); out.z = s * w * Math.sin(f); out.y = py * out.size; return out;
  }
  if (svctBehind(v.how)) {
    const c = Math.cos(v.yaw), n = Math.sin(v.yaw), a = (px - v.ex) * c + (pz - v.ez) * n, b = s * ((pz - v.ez) * c - (px - v.ex) * n), kerb = SVEL_HALF - s * v.ez; let A: number, B: number;
    if (v.how === "sweep") {
      const m = 1 - (1 - SVCT_NARROW) * e, r = Math.hypot(a, b), f = m * Math.atan2(b, -a), w = Math.pow(SVCT_FAR, 1 - m) * Math.pow(r, m); A = -w * Math.cos(f); B = w * Math.sin(f) + kerb * e; out.size = m * w / r;
    } else {
      // w = (P - l u Q) / (1 - l u), where u = (z - P) / (z - Q).
      const l = Math.pow(SVCT_PINCH, e), P = SVCT_TO_BEHIND, Q = SVCT_FROM_AHEAD, d = (a - Q) ** 2 + b * b, ux = l * ((a - P) * (a - Q) + b * b) / d, uy = l * b * (P - Q) / d, g = (1 - ux) ** 2 + uy * uy;
      A = ((P - ux * Q) * (1 - ux) + uy * uy * Q) / g; B = uy * (P - Q) / g;
      const o = SVCT_PART * 4 * e * (1 - e), hx = 1 + (A * A - B * B) / SVCT_BOW ** 2, hy = 2 * A * B / SVCT_BOW ** 2, h = hx * hx + hy * hy; A += o * hy / h; B += o * hx / h + kerb * (1 - l); out.size = l * (Q - P) ** 2 / (d * g);
    }
    out.x = v.ex + A * c - s * B * n; out.z = v.ez + A * n + s * B * c; out.y = py * out.size; return out;
  }
  if (v.how === "zoom") {
    const g = lot < v.ex ? -1 : 1, k = Math.pow(SVCT_SMALL, e);
    out.x = v.ex + g * (Math.pow(SVCT_BACK, e) - 1 + g * (px - v.ex) * Math.pow(SVCT_FLAT, e)); out.z = s * (SVEL_HALF + (s * pz - SVEL_HALF) * k); out.y = py * k; out.size = k; return out;
  }
  // The picture is a Mercator map of what the eye sees, round the way it looks. It shrinks towards the vanishing point. A
  // point is put at the distance where the ground under it comes down on the plain.
  const dx = px - v.ex, dz = pz - v.ez, r = Math.hypot(dx, dz), a = Math.atan2(Math.sin(Math.atan2(dz, dx) - v.yaw), Math.cos(Math.atan2(dz, dx) - v.yaw)) * Math.pow(SVCT_ROUND, e) + v.yaw, up = Math.pow(SVCT_UP, e);
  let d = v.eh / Math.sinh(up * Math.asinh(v.eh / r)); d /= 1 + Math.max(0, e) * d / SVCT_EDGE;
  out.x = v.ex + d * Math.cos(a); out.z = v.ez + d * Math.sin(a); out.y = v.eh + d * Math.sinh(up * Math.asinh((py - v.eh) / r)); out.size = d / r * Math.pow(SVCT_ROUND, e); return out;
}
// How far off the plain is uncovered in the direction of (x, z): the distance of the street's kerb there.
const svctP: SvctAt = { x: 0, y: 0, z: 0, size: 1 };
export function svctBare(v: SvctView, x: number, z: number): boolean {
  if (v.e < 0.02) return false; if (v.e > 0.985) return true;
  if (v.how === "zoom") return Math.abs(x - v.ex) < Math.pow(SVCT_BACK, v.e) - 1;
  if (v.how === "lens") {
    const a = Math.atan2(Math.abs(z), x - v.x); let lo = -SVCT_SEEN, hi = SVCT_SEEN;
    for (let n = 0; n < 18; n++) { const m = (lo + hi) / 2; svctMap(v, v.x + m, 0, SVEL_HALF, 0, svctP); if (Math.atan2(svctP.z, svctP.x - v.x) > a) lo = m; else hi = m; }
    return Math.hypot(x - v.x, z) < Math.hypot(svctP.x - v.x, svctP.z);
  }
  const f = Math.atan2(z - v.ez, x - v.ex) - v.yaw, a = f / Math.pow(SVCT_ROUND, v.e); if (Math.abs(a) > 3) return true;
  const w = a + v.yaw, r = ((Math.sin(w) < 0 ? -SVEL_HALF : SVEL_HALF) - v.ez) / (Math.sin(w) || 1e-6); if (r < 0) return true;
  svctMap(v, v.ex + r * Math.cos(w), 0, v.ez + r * Math.sin(w), 0, svctP); return Math.hypot(x - v.ex, z - v.ez) < Math.hypot(svctP.x - v.ex, svctP.z - v.ez);
}
// The pinch's bow at w (along, across), a smooth map of its own: i / (1 + (w / SVCT_BOW)^2), as [along, across].
const svctBowGlsl = `vec2 svctBow(vec2 w) { vec2 h = vec2(1.0, 0.0) + vec2(w.x * w.x - w.y * w.y, 2.0 * w.x * w.y) / ${(SVCT_BOW ** 2).toFixed(1)}; return vec2(h.y, h.x) / dot(h, h); }
`;
const svctNumber = (n: number) => n.toFixed(6);
const svctGlsl = Object.entries({ OVER: SVCT_OVER, EDGE_AT: SVCT_EDGE_AT, EDGE_R: SVCT_EDGE_R, CREST: SVCT_CREST, BENDS: SVCT_BENDS, CURL: SVCT_CURL, NEAR_END: SVCT_NEAR_END, END: SVCT_END, HALF: SVEL_HALF, FLARE: SVCT_FLARE }).map(([k, n]) => `#define ${k} (${svctNumber(n)})\n`).join("") + svctBowGlsl + `uniform vec4 uLensA; uniform vec4 uLensB;   // (how, e, the truck's x, whether it is dark; the eye's x, height and z, and its bearing)
uniform vec4 uBend;   // (the movement, how far the street has run, how strongly the houses lean, how strongly its path bends)
uniform float uRollR, uEdge; uniform vec2 uBoth;
// The same as svctMap's three that press the city to the sides.
vec3 svctPress(vec3 p, out float turn) {
  float side = p.z < 0.0 ? -1.0 : 1.0, x = p.x - uLensB.x, z = abs(p.z), y = max(p.y, -0.2); turn = 0.0;
  if (uBend.x > 0.5 && uLensA.x > 9.5) {
    float q = (x + END) / (2.0 * END), l = uBoth.x + (uBoth.y - uBoth.x) * q * (uBend.z + (1.0 - uBend.z) * q), c = uBend.y;
    if (uBend.x < 1.5) { float a = max(0.0, l - uBend.w) * c, inner = exp(-(z - HALF) * c) / c; x = a > 0.0 ? uBend.w + inner * sin(a) : l; z = HALF + 1.0 / c - inner * cos(a); turn = side * a; }
    else {
      float n = clamp((uBend.w - l) / FLARE, 0.0, 1.0); x = l;
      z += c * n * n; turn = -side * atan(2.0 * c * n / FLARE);
    }
    y -= uRollR;
  } else if (uBend.x > 0.5) {
    x = x * uBend.z + uBend.w; float m = uBend.y;
    if (uLensA.x > 7.5 && uLensA.x < 8.5) {
      if (uBend.x < 1.5) { float r = length(vec2(x, z)), th = atan(z, x), d = (3.14159265 - th) * 0.93 * smoothstep(0.15, 3.15, r / m), q = r < m ? r : m + 60.0 * (1.0 - exp((m - r) / 60.0)); x = q * cos(th + d); z = q * sin(th + d); turn = side * d; }
      else { float n = clamp((uBend.w - END * uBend.z + 150.0 - x) / 150.0, 0.0, 1.0); z += m * n * n; turn = -side * atan(m * n / 75.0); }
    } else if (uLensA.x > 8.5 && x > 0.5) { float U = z / x, V = (y - uLensB.y) / x, q = length(vec2(U, V)); if (U < uEdge) z = x * min(uEdge, U + m * uEdge * mix(U / q, 1.0, m) * (1.0 - U / uEdge)); }
    y -= uRollR;
  }
  return vec3(uLensB.x + x, y, side * z);
}
float svctHill(float q, float lip, float g, float w) {
  float c = max(115.0, lip + 80.0), f = max(0.0, q - 170.0); return g * CREST * exp(-(q - c) * (q - c) / 2500.0) * smoothstep(0.0, 75.0, q - lip) - w * f * f / 1000.0 * (g > 0.0 ? 0.4 : 1.0);
}
// The same as svctMap's bend: where a point goes, and how far its upright turns back.
vec3 svctBent(vec3 p, out float tilt) {
  bool foot = p.y < -1.0; p.y = max(p.y, 0.0);   // (the foot of the kerb's wall)
  float a = p.x - uLensB.x, q = a, X = a, Y = 0.0, T = 0.0, run = uBend.y, r = uRollR; bool roll = uLensA.x > 5.5;
  if (uBend.x > 0.5) {
    if (uBend.x < 1.5 && roll) {
      float l = a - run, over = 3.14159265 * r;
      if (l > 0.0) {
        if (l < over) { T = l / r; X = run + r * sin(T); Y = r * (1.0 - cos(T)); }
        else if (l < over + OVER) { T = 3.14159265; X = run - (l - over); Y = 2.0 * r; }
        else { float b = min(1.5707963, (l - over - OVER) / (2.0 * r)); T = 3.14159265 + b; X = run - OVER - 2.0 * r * sin(b); Y = 2.0 * r * cos(b) - max(0.0, l - over * 2.0 - OVER); }
      }
      Y -= 90.0 * uBend.w; q = 999.0;
    } else if (uBend.x < 1.5) {
      q = X = a - run; if (q < EDGE_AT) { float l = EDGE_AT - q; T = min(1.5707963, l / EDGE_R); X = EDGE_AT - EDGE_R * sin(T); Y = -EDGE_R * (1.0 - cos(T)) - max(0.0, l - EDGE_R * 1.5707963); }
    } else {
      q = X = a + run; float lip = NEAR_END + run, g = roll ? uBend.w : 0.0, w = min(1.0, uBend.w); Y = svctHill(q, lip, g, w) - r; T = atan((svctHill(q + 1.0, lip, g, w) - svctHill(q - 1.0, lip, g, w)) / 2.0);
    }
  }
  float l = max(1e-3, uBend.z * smoothstep(0.0, 1.0, (BENDS - q) / BENDS)), t0 = 0.3 * l, t1 = t0 + l * p.y * CURL, back = (cos(t0) - cos(t1)) / (l * CURL), up = (sin(t1) - sin(t0)) / (l * CURL);
  if (foot && uBend.x > 1.5) { tilt = 0.0; return vec3(uLensB.x + X, min(Y, -0.2), p.z); }
  tilt = T + (uBend.z > 0.0 ? t1 : 0.0); return vec3(uLensB.x + X - sin(T) * up - cos(T) * back, Y + cos(T) * up - sin(T) * back, p.z);
}
vec3 svctDraw(vec3 p, float lot, out float turn) {
  float s = p.z < 0.0 ? -1.0 : 1.0, e = uLensA.y; turn = 0.0;
  if (uLensA.x < 0.5) {
    vec2 z = vec2(p.x - uLensA.z, s * p.z); float r = length(z);
    float w = exp((1.0 - e) * log(r) + e * (${Math.log(SVCT_RING).toFixed(6)} + ${SVCT_TURN} * (z.y - ${SVEL_HALF}))), f = (1.0 - e) * atan(z.y, z.x) + e * (${(Math.PI / 2).toFixed(6)} - ${SVCT_TURN} * z.x);
    vec2 d = vec2((1.0 - e) * z.x, -(1.0 - e) * z.y) / (r * r) - vec2(0.0, e * ${SVCT_TURN});
    turn = s * (f + atan(d.y, d.x)); return vec3(uLensA.z + w * cos(f), p.y * w * length(d), s * w * sin(f));
  }
  if (uLensA.x > 2.5) {
    float c = cos(uLensB.w), n = sin(uLensB.w), kerb = ${SVEL_HALF} - s * uLensB.z; vec2 q = p.xz - uLensB.xz, z = vec2(q.x * c + q.y * n, s * (q.y * c - q.x * n)), w; float size, by;
    if (uLensA.x < 3.5) {
      float m = 1.0 - ${(1 - SVCT_NARROW).toFixed(4)} * e, r = length(z), f = atan(z.y, -z.x), o = pow(${SVCT_FAR}.0, 1.0 - m) * pow(r, m);
      w = o * vec2(-cos(m * f), sin(m * f)) + vec2(0.0, kerb * e); size = m * o / r; by = (1.0 - m) * f;
    } else {
      float l = pow(${SVCT_PINCH}, e), P = ${SVCT_TO_BEHIND}.0, Q = ${SVCT_FROM_AHEAD}.0; vec2 k = vec2(z.x - Q, z.y); float d = dot(k, k);
      vec2 u = l * vec2((z.x - P) * k.x + z.y * z.y, z.y * (P - Q)) / d, h = vec2(1.0 - u.x, -u.y); float g = dot(h, h);
      w = vec2((P - u.x * Q) * h.x + u.y * u.y * Q, u.y * (P - Q)) / g; w += svctBow(w) * ${SVCT_PART}.0 * 4.0 * e * (1.0 - e) + vec2(0.0, kerb * (1.0 - l));
      size = l * (Q - P) * (Q - P) / (d * g); by = -2.0 * (atan(k.y, -k.x) * -1.0 + atan(h.y, h.x));
    }
    turn = s * by; return vec3(uLensB.x + w.x * c - s * w.y * n, p.y * size, uLensB.z + w.x * n + s * w.y * c);
  }
  if (uLensA.x < 1.5) {
    float g = lot < uLensB.x ? -1.0 : 1.0, k = pow(${SVCT_SMALL}, e);
    return vec3(uLensB.x + g * (pow(${SVCT_BACK}.0, e) - 1.0 + g * (p.x - uLensB.x) * pow(${SVCT_FLAT}, e)), p.y * k, s * (${SVEL_HALF} + (s * p.z - ${SVEL_HALF}) * k));
  }
  vec2 q = p.xz - uLensB.xz; float r = length(q), c = cos(uLensB.w), n = sin(uLensB.w), h = uLensB.y, up = pow(${SVCT_UP}, e);
  float a = atan(q.y * c - q.x * n, q.x * c + q.y * n), b = a * pow(${SVCT_ROUND}, e), d = h / sinh(up * asinh(h / r)); d /= 1.0 + max(0.0, e) * d / ${SVCT_EDGE}.0;
  turn = b - a; return vec3(uLensB.x + d * cos(b + uLensB.w), h + d * sinh(up * asinh((p.y - h) / r)), uLensB.z + d * sin(b + uLensB.w));
}`;
// How far the city has gone from the place (x, z) on the plain: 0 where it still stands as built, 1 from the moment its
// far end has passed. What stands drawn there now is followed back to its true place.
function svctGone(v: SvctView, x: number, z: number): number {
  const e = v.e, c = Math.cos(v.yaw), n = Math.sin(v.yaw), a = (x - v.ex) * c + (z - v.ez) * n, side = (z - v.ez) * c - (x - v.ex) * n, kerb = SVEL_HALF - Math.sign(side) * v.ez, b = Math.abs(side);
  if (v.how === "sweep") { const m = 1 - (1 - SVCT_NARROW) * e, f0 = Math.atan2(b, -a), f = Math.atan2(Math.max(0, b - kerb * e), -a) / m; return svctUnit((f - f0) / (Math.PI - f0)); }
  const l = Math.pow(SVCT_PINCH, e), P = SVCT_TO_BEHIND, Q = SVCT_FROM_AHEAD, B = Math.max(0, b - kerb * (1 - l) - SVCT_PART * 4 * e * (1 - e)), d = (a - Q) ** 2 + B * B;
  const ux = ((a - P) * (a - Q) + B * B) / d / l, uy = B * (P - Q) / d / l, was = ((P - ux * Q) * (1 - ux) + uy * uy * Q) / ((1 - ux) ** 2 + uy * uy), from = Math.min(a, SVCT_END - 40);
  return svctUnit((was - from) / (SVCT_END - from));
}
// The lit material of the city, whose vertices the lens draws.
function svctMaterial(base: THREE.Material) {
  const u = { uLensA: { value: new THREE.Vector4() }, uLensB: { value: new THREE.Vector4() }, uBend: { value: new THREE.Vector4() }, uRollR: { value: 30 }, uEdge: { value: 1 }, uBoth: { value: new THREE.Vector2() } }, m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s, r) => {
    base.onBeforeCompile(s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vSvctGlow;\n" + svctGlsl)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nfloat svctTurn = 0.0, svctTilt = 0.0; vec3 svctP = (batchingMatrix * vec4(position, 1.0)).xyz, svctAt = uLensA.x > 6.5 ? svctPress(svctP, svctTurn) : uLensA.x > 4.5 ? svctBent(svctP, svctTilt) : svctDraw(svctP, batchingMatrix[3].x, svctTurn);\nif (svctP.z < 0.0) svctTilt = -svctTilt; objectNormal.xy = mat2(cos(svctTilt), sin(svctTilt), -sin(svctTilt), cos(svctTilt)) * objectNormal.xy;\nobjectNormal.xz = mat2(cos(svctTurn), sin(svctTurn), -sin(svctTurn), cos(svctTurn)) * objectNormal.xz;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nmvPosition = viewMatrix * vec4(svctAt, 1.0); gl_Position = projectionMatrix * mvPosition; vSvctGlow = max(0.0, aAux.x) * uLensA.w;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSvctGlow;").replace("#include <opaque_fragment>", "outgoingLight += vSvctGlow * vec3(0.34, 0.25, 0.13);\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "svct-lens"; return { m, u };
}
// The same shape with every triangle cut until none is longer than `most` m along the ground, so that the lens can bow it.
function svctCut(g: THREE.BufferGeometry, most: number, high = 0): THREE.BufferGeometry {
  const names = ["position", "normal", "color", "aAux"], A = names.map((n) => g.getAttribute(n)), out: number[][] = names.map(() => []);
  type V = number[][]; const mid = (a: V, b: V): V => a.map((q, i) => q.map((c, j) => (c + b[i][j]) / 2)), far = (a: V, b: V) => Math.max(Math.hypot(a[0][0] - b[0][0], a[0][2] - b[0][2]), high ? Math.abs(a[0][1] - b[0][1]) * most / high : 0);   // (`high`: no longer than that upwards)
  const cut = (a: V, b: V, c: V) => {
    const l = [far(a, b), far(b, c), far(c, a)], k = l.indexOf(Math.max(...l));
    if (l[k] <= most) { for (const v of [a, b, c]) v.forEach((q, i) => out[i].push(...q)); return; }
    if (k === 0) { const m = mid(a, b); cut(a, m, c); cut(m, b, c); } else if (k === 1) { const m = mid(b, c); cut(a, b, m); cut(a, m, c); } else { const m = mid(c, a); cut(a, b, m); cut(m, b, c); }
  };
  const at = (i: number): V => A.map((q) => [q.getX(i), q.getY(i), q.getZ(i)]); for (let i = 0; i < A[0].count; i += 3) cut(at(i), at(i + 1), at(i + 2));
  const h = new THREE.BufferGeometry(); names.forEach((n, i) => h.setAttribute(n, new THREE.BufferAttribute(new Float32Array(out[i]), 3))); return h;
}
// A house as it is drawn when a window is under a pixel wide: its walls and roof, and its windows as one broad patch of the
// colour and, after dark, the glow they come to together, so that nothing in the miniature is thin enough to flicker.
function svctSmall(b: Batch, kind: number, front: boolean) {
  const H = [6.2, 7.4, 5.8, 8.6, 6.6, 7.8][kind], z = (front ? 5 : 3) + 5.25, wall = SVST2_WALLS[kind], W = 14, lay = (a: number, c: number, y: number, col: number) => b.poly([[-W / 2, y, c], [W / 2, y, c], [W / 2, y, a], [-W / 2, y, a]], null, col);
  lay(0, SVCT_DEEP, 0.13, front ? 0x98968c : kind % 2 ? 0x7e8a6c : 0x8d8b80); b.box(0, H / 2, z, 13.6, H, 10.5, wall);
  if (kind === 3) b.box(0, H + 0.2, z, 13.9, 0.5, 11, 0xcfcabd); else b.prism(0, H + 1.4, z, 13.9, 2.7, 11.2, [0x4c5158, 0x565049, 0x444a52, 0x5d4a42, 0x4f5550, 0x565049][kind]);
  const c = new THREE.Color(wall).lerp(new THREE.Color(0x5a6066), 0.5).getHex();
  b.aux.x = [0.7, 1, 0.8, 1, 0.75, 0.9][kind]; b.box(0, H * 0.5, z - 5.27, 12.6, H * 0.5, 0.1, c); b.aux.x = 0;   // (aux.x: how much of its front is lit after dark)
}

const svctTown: Subject = {
  about: "a dense street whose whole city shrinks under a lens into a miniature round the horizon, over the elephants' plain, and swells back: how=lens (a map that keeps every shape)|zoom (the camera's lens against its movement)|picture (the view itself squeezed to the vanishing point)|sweep (the city parts and swings round behind the camera)|pinch (it flows past the camera to a point behind it)|arch (the houses curl back over the camera as the street runs past)|roll (the street rolls up and passes over the camera), bend= how strongly these two bend (1), squeeze|curve|push|both (the city pressed to the camera's sides: along the road, in arcs round the camera, in the picture, and the first two as one, where bend= is the balance from 0, more squeeze, to 1, more curve), rise= how many times taller the far houses grow with both as the town leaves (1), every= seconds between the counts logged (1; 0 logs each frame, slow= how many times slower, dur= the movement's length (1.2 s), small=0 (the far houses drawn in full, which flicker), from= the time the shot begins at (s; it opens at 4 and closes at 17); cam=back|chase|side, and with the last four cam=chase|low|over (from high up at one side)|turn (it looks back)",
  make(ctx, p): Built {
    const root = new THREE.Group(), how = (p.how ?? "lens") as SvctHow, dur = num(p, "dur", 1.2), from = num(p, "from", 0), slow = num(p, "slow", 1), x0 = -SVEL_V * SVCT_OPEN, bend = num(p, "bend", 1), bends = svctBends(how), rear = bends || svctBehind(how);
    const el = 15 * Math.PI / 180, az = -28 * Math.PI / 180, L = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)), high = new THREE.Vector3();
    const g = new Batch(); svelGround(g, -900, 1260); const ground = g.build(ctx.mats.solid)!; ground.frustumCulled = false; root.add(ground); const sky = svst2Sky(); root.add(sky.mesh);
    // (The elephants cross well before or well after the truck, so no leg comes near the camera.)
    const walks: SvelWalk[] = [{ x: 48, dir: 1, lead: -36, kind: 0 }, { x: 94, dir: -1, lead: 42, kind: 2 }, { x: 142, dir: -1, lead: rear ? -52 : -34, kind: 1 }, { x: 186, dir: 1, lead: 44, kind: 0 }, { x: 214, dir: -1, lead: -14, kind: 2 }];
    // (With both, each stands `z` m across the road at the time `at`. The first two are the near ones at the leaving. At the return two cross the road ahead, and one stands behind the front row.)
    // At the leaving the end of the nearer row uncovers them. The follow camera sees over the roofs, so there are two ways to keep the sky over the houses empty until then:
    // 1. rise=1, the houses as they are: an elephant is drawn only as far as the upright line through the end of the row (`cut`), as if the end wall reached up into the sky.
    // 2. rise= above 1: the far houses grow that many times taller as the movement begins, and an elephant is drawn from the time `seen`, when they stand wholly in front of it from both cameras.
    //    The far ones then stand `more` m further out than their pace would put them, and walk that much faster until the plain's last seconds. The times hold for rise=2.2, bend=0.15 and dur=0.9.
    const rise = num(p, "rise", 1), seen: number[] = [], cut = { value: new THREE.Vector4(0, 0, 1e9, 1e9) };
    if (how === "both") walks.splice(0, 5, ...[[50, -52, 1, 0, 4, 4.1, 0], [70, 60, -1, 2, 4, 4.1, 0], [191, -8, 1, 1, 17, 3.8, 28], [236, 12, -1, 0, 17, 3.745, 14], [208, 39, -1, 2, 17, 3.87, 0]].map(([x, z, dir, kind, at, from, further]) => {
      const more = rise > 1 ? further : 0; seen.push(from);
      return { x, dir: dir as 1 | -1, kind, lead: dir * z - SVEL_SPEED * (at - (x - 3 - x0) / SVEL_V), hurry: (t: number) => { const u = Math.min(1, (t - 4) / 12); return -more * (u < 0.8 ? 1 - u / 0.9 : (1 - u) * (1 - u) / 0.36); } };
    }));
    const town = svctMaterial(ctx.mats.solid); if (bends) town.m.side = THREE.DoubleSide;   // (the street's ground is seen from under)
    const onTruck = svelKitSun, onHerd = new SvelSun(L), herdMat = new THREE.MeshLambertMaterial({ vertexColors: true }); herdMat.customProgramCacheKey = () => "svct-herd";
    // (The elephants stand in the plain's haze from the first, so they do not fade in while the street's haze draws back.)
    herdMat.onBeforeCompile = (s, r) => { ctx.mats.solid.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace("#include <fog_fragment>", `#ifdef USE_FOG
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(${SVST2_HAZE_PLAIN[0].toFixed(1)}, ${SVST2_HAZE_PLAIN[1].toFixed(1)}, vFogDepth));
#endif`); if (how === "both") {
      s.uniforms.uCut = cut; s.vertexShader = "varying vec2 vPlace;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvPlace = (batchingMatrix * vec4(transformed, 1.0)).xz;");
      s.fragmentShader = "uniform vec4 uCut; varying vec2 vPlace;\n" + s.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nvec2 off = vPlace - uCut.xy; if (abs(off.y) > off.x * (off.y < 0.0 ? uCut.z : uCut.w)) discard;");
    } };
    const herd = svelHerd(root, walks, L, onHerd.on(herdMat)), truck = svelTruck(root), eye = new THREE.PerspectiveCamera(), mid = new THREE.Vector3(), look = new THREE.Vector3(), gaze = new THREE.Vector3(), { sun, hemi } = svelLights(ctx);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2c2d30 })); under.position.y = 0.06; root.add(under);
    // (Where the bent street rises over the flat road, a wall under its kerb reaches down to the road, so no sand shows between them.)
    const wall = (b: Batch, front: boolean) => { if (bends && front) b.box(0, -1, 0.1, SVCT_LOT, 2, 0.16, 0x9a978d); };
    // The lots, in three forms each: as built, cut fine for the lens, and small.
    const kinds = [0, 1, 2, 3, 4, 5], built = [true, false].flatMap((f) => kinds.map((k) => svelShape((b) => { svst2House(b, k, f); wall(b, f); }, ctx.mats.solid)));
    const forms = [built, built.map((q, i) => svctBends(how) ? svctCut(q, i < 6 ? 5 : 7.5, i < 6 ? 2.7 : 4) : svctCut(q, 3.6)), [true, false].flatMap((f) => kinds.map((k) => svelShape((b) => { svctSmall(b, k, f); wall(b, f); }, ctx.mats.solid)))], tri = forms.map((F) => F.map((q) => q.getAttribute("position").count / 3));
    const lots: { x: number; side: number; row: number; kind: number; tall: number; form: number }[] = [];
    for (let i = 0; i < SVCT_COLS; i++) for (const side of [-1, 1]) for (let row = 0; row < SVCT_ROWS; row++) {
      const h = (Math.imul((i * 8 + row * 2 + side + 9) * 7 + 5, 2654435761) >>> 0) / 2 ** 32; lots.push({ x: (SVCT_FROM + i + 0.5) * SVCT_LOT, side, row, kind: (row ? 6 : 0) + Math.floor(h * 6), tall: 1 + row * 0.22 * (0.4 + (h * 37) % 1), form: 0 });
    }
    const B = new THREE.BatchedMesh(lots.length, tri.flat().reduce((a, b) => a + b, 0) * 3, 0, town.m), id = forms.map((F) => F.map((q) => B.addGeometry(q))); B.sortObjects = false; B.frustumCulled = false; B.perObjectFrustumCulled = false; root.add(B);
    for (const l of lots) B.addInstance(id[0][l.kind]);
    const M = new THREE.Matrix4(), A = new THREE.Color(), C = new THREE.Color(), D = new THREE.Color(), haze = new THREE.Color(), at: SvctAt = { x: 0, y: 0, z: 0, size: 1 }, v: SvctView = { how, e: 0, x: 0, ex: 0, eh: 0, ez: 0, yaw: 0 };
    // The follow camera. While the plain is open it drops and draws back, so that the elephants are whole in its view.
    const follow = (cam: THREE.PerspectiveCamera, x: number, t: number, low: boolean) => {
      const up = (u: number) => { const c = svctUnit(u); return c * c * c * (c * (6 * c - 15) + 10); }, o = bends ? up((t - SVCT_OPEN + 1.1) / 1.8) - up((t - svctShut(how) + (how === "both" ? 0.2 - svctBack(how, 0.9) / 2 : 0.3)) / 2) : up((t - SVCT_OPEN + 0.5) / 1.8) - up((t - SVCT_SHUT + 0.8) / 1.8), mix = (a: number, b: number) => a + (b - a) * o;
      cam.up.set(0, 1, 0); cam.fov = 50;
      if (low) { cam.position.set(x - 1.8 - 12, 3.4, SVEL_LANE); cam.lookAt(x + 30, mix(8, 11), SVEL_LANE * 0.7); } else { cam.position.set(x - 1.8 - mix(11, 23), mix(13, 7.5), SVEL_LANE); cam.lookAt(x + mix(24, 40), mix(0, 14.5), SVEL_LANE * 0.7); }
    };
    let truckX = x0, now = 0, up = 0, sum = 0, most = 0, laid = NaN, topped = NaN; const used = [0, 0, 0];
    const count = svelCount(ctx, `compresstown ${how}`, () => `lens ${v.e.toFixed(2)}; ${up} of ${lots.length} lots drawn (${used[0]} as built, ${used[1]} cut fine, ${used[2]} small), ${sum} triangles, at most ${most} so far; a lot ${tri[0][0]}, ${tri[1][0]} and ${tri[2][0]}`, num(p, "every", 1));
    return {
      root, focus: new THREE.Vector3(0, 10, 0), size: 24, ground: false,
      frame(time, shot) {
        const t = now = time / slow + from, b0 = bends ? svctBend(how, t, dur, bend) : undefined, e = v.e = b0 ? (b0.away ? 1 : b0.move === 0 ? 0 : b0.move === 1 ? svctUnit((t - SVCT_OPEN) / dur + 0.5) : 1 - svctUnit((t - svctShut(how)) / svctBack(how, dur) + 0.5)) : svctLens(t, dur, svctBehind(how)), k = svctUnit(e), dusk = num(shot.params, "night", 0) > 0, [a, b] = SVST2_LIGHT[dusk ? "dusk" : "day"], mix = (i: 0 | 1 | 2 | 3 | 5 | 6, c: THREE.Color) => c.setHex(a[i]).lerp(D.setHex(b[i]), k);
        count(time);
        const span = (i: 0 | 1) => SVST2_HAZE_TOWN[i] * Math.pow(SVST2_HAZE_PLAIN[i] / SVST2_HAZE_TOWN[i], k);
        mix(2, haze); ctx.scene.fog = new THREE.Fog(haze.getHex(), span(0), span(1)); sky.set(mix(0, A), mix(1, C));
        sun.position.copy(L).lerp(high.set(-0.35, 0.75, 0.55), 1 - k).multiplyScalar(100); mix(3, sun.color);
        sun.intensity = (a[4] * 0.77 + (b[4] * L.y - a[4] * 0.77) * k) / (sun.position.y / sun.position.length()); mix(5, hemi.color); mix(6, hemi.groundColor); hemi.intensity = a[7] + (b[7] - a[7]) * k;
        truckX = truck.at(t, x0, dusk); under.position.x = truckX + 1.7; under.position.z = SVEL_LANE;
        v.bend = b0; const behind = rear; if (behind) follow(eye, truckX, t, shot.params.cam === "low"); else this.camera!(eye, shot, time); eye.updateMatrixWorld(); eye.getWorldDirection(look); v.x = truckX; v.ex = eye.position.x; v.eh = eye.position.y; v.ez = eye.position.z; v.yaw = Math.atan2(look.z, look.x); if (b0) town.u.uEdge.value = b0.edge = Math.tan(eye.fov * Math.PI / 360) * 3 * 1.04;
        town.u.uLensA.value.set(how === "lens" ? 0 : how === "zoom" ? 1 : how === "picture" ? 2 : how === "sweep" ? 3 : how === "pinch" ? 4 : how === "arch" ? 5 : how === "roll" ? 6 : SVCT_PRESS[how], e, truckX, dusk ? 1 : 0); town.u.uLensB.value.set(v.ex, v.eh, v.ez, v.yaw); if (b0) { town.u.uBend.value.set(b0.move, b0.run, b0.lean, b0.path); town.u.uRollR.value = b0.r; if (b0.both) town.u.uBoth.value.set(b0.both.near, b0.both.far); }
        // Each elephant stands on the plain at full strength from the moment the city's edge has passed it.
        // Where the city goes behind the camera it stands hidden by the houses, lower than their roofs, and the lens lets it
        // grow to its full size as the city leaves it.
        // (How far from straight ahead the end of the nearer row stands on each side, as a tangent.)
        cut.value.set(v.ex, v.ez, 1e9, 1e9);
        if (how === "both" && rise === 1 && b0!.move === 1) for (const side of [-1, 1]) {
          let least = 1e9; for (let a = 0; a <= SVCT_END; a += 2) { svctMap(v, v.ex + a, 4, side * (SVEL_HALF + 5.4), v.ex, at); if (at.x > v.ex + 0.1) least = Math.min(least, Math.abs(at.z - v.ez) / (at.x - v.ex)); }
          if (side < 0) cut.value.z = least; else cut.value.w = least;
        }
        const back = how === "both" && b0!.move === 2 ? (t - svctShut(how)) / svctBack(how, dur) + 0.5 : b0?.away ? Math.max(-0.5, (t - svctShut(how)) / svctBack(how, dur) + 0.5) : -1;
        for (const w of walks) {
          const z = -w.dir * svelWalked(w, t, x0); if (!behind) { w.hidden = !svctBare(v, w.x, z); continue; }
          if (b0) {
            if (how === "both") {
              const n = walks.indexOf(w), a = w.x - v.ex, at0 = -z, off = Math.atan2(Math.abs(at0 - v.ez), a);
              w.size = 1; w.moved = undefined;
              w.hidden = b0.move === 0 && !b0.away || b0.move === 1 && rise > 1 && t < seen[n] || back >= 0 && (n < 2 || back > SVCT_SWEEP[1]);
              if (n > 1 && back > SVCT_SWEEP[0] && back <= SVCT_SWEEP[1]) {
                const side = Math.sign(at0 - v.ez), u = (back - SVCT_SWEEP[0]) / (SVCT_SWEEP[1] - SVCT_SWEEP[0]), edge = 55 * Math.PI / 180, end = 125 * Math.PI / 180, out = (SVCT_EXIT[n - 2] - SVCT_SWEEP[0]) / (SVCT_SWEEP[1] - SVCT_SWEEP[0]);
                const turn = (end - off) * Math.pow(u, Math.log((edge - off) / (end - off)) / Math.log(out)), far = Math.hypot(a, at0 - v.ez), c = svctUnit(u / out), nearer = (SVCT_WHEEL - far) * c * c * (3 - 2 * c);
                w.moved = new THREE.Matrix4().makeTranslation(v.ex, 0, v.ez).multiply(M.makeRotationY(-side * turn)).multiply(M.makeTranslation(a / far * nearer - v.ex, 0, (at0 - v.ez) / far * nearer - v.ez));
              }
              continue;
            }
            const a = w.x - v.ex; w.hidden = b0.move === 0 && !b0.away; w.size = 1; if (b0.away || !b0.move) continue;
            if (how in SVCT_PRESS) { const n = b0.move === 1 ? svctUnit(e / 0.7) : svctUnit((e - 0.35) / 0.4); w.size = 0.15 + 0.85 * n * n * (3 - 2 * n); continue; }
            // (The roll stands higher than an elephant, so one is there from the moment the roll is wholly in front of it.)
            if (b0.move === 1 && how === "roll") { w.hidden = a < b0.run + b0.r + 10 || b0.run > 150; continue; }
            const u = b0.move === 1 ? svctUnit((b0.run + Math.min(0, a - SVCT_END + 40)) / Math.max(40, SVCT_END - a)) : 1 - svctUnit((a - b0.run - SVCT_NEAR_END) / 130); w.size = 0.15 + 0.85 * u * u * (3 - 2 * u); continue;
          }
          const u = Math.min(svctGone(v, w.x, z), svctUnit(e / 0.3)); w.size = 0.15 + 0.85 * u * u * (3 - 2 * u); w.hidden = e < 0.01;
        }
        this.camera!(eye, shot, time); eye.updateMatrixWorld(); eye.getWorldDirection(look);   // (what sees, which is not always what the lens follows)
        herd.live.visible = herd.dark.visible = k > 0.02; const shade = how !== "both" || !b0!.move ? k : b0!.move === 1 ? svctUnit((e - 0.55) / 0.45) : 1 - svctUnit((back - 0.8) / 0.18); herd.tone(sun, hemi, shade); onTruck.deep.value = onHerd.deep.value = k;
        if (k > 0.02) { herd.frame(t, x0, truckX, eye.position); onHerd.take(herd.bulks, herd.bulks.length, null); onTruck.aim(L).take(herd.casts, herd.casts.length, mid.set(truckX + 1.7, 1.8, SVEL_LANE), 4.5); }
        // (With rise=, the houses towards the far end grow as the movement begins. They have their own heights when the town returns.)
        const wait = how === "zoom" ? svctWaited(t, dur) : 0, tops = how === "both" && t < (SVCT_OPEN + SVCT_SHUT) / 2 ? 1 + (rise - 1) * THREE.MathUtils.smoothstep(t, SVCT_OPEN - 0.5, SVCT_OPEN - 0.25) : 1, move = wait !== laid || tops !== topped; laid = wait; topped = tops; up = sum = 0; used.fill(0);
        const flat = Math.hypot(look.x, look.z), fx = look.x / flat, fz = look.z / flat, over1 = shot.params.cam === "over", wide = Math.tan(eye.fov * Math.PI / 360) * 3;
        lots.forEach((l, i) => {
          const x = l.x + wait, z = l.side * (SVEL_HALF + l.row * SVCT_DEEP); if (move) B.setMatrixAt(i, M.makeRotationY(l.side > 0 ? 0 : Math.PI).scale(mid.set(1, l.tall * (1 + (tops - 1) * svctUnit((l.x - 80) / 70)), 1)).setPosition(x, 0, z));
          let on = b0?.away ? false : behind ? Math.abs(x - v.ex) < SVCT_END - 7 : Math.abs(x - truckX) < SVCT_SEEN - 7;
          if (on) {
            svctMap(v, x, 4, z + l.side * 11, x, at); const dx = at.x - eye.position.x, dz = at.z - eye.position.z, deep = dx * fx + dz * fz, over = Math.abs(dz * fx - dx * fz), r = 16 * Math.max(1, at.size);
            if (b0 && (at.y < -30 || (b0.move === 2 && !(how in SVCT_PRESS) && x - v.ex < SVCT_NEAR_END && b0.run > 12))) on = false; else on = over1 || deep > -r && over < Math.max(0, deep) * wide * 1.1 + r * 1.6 && deep < span(1) + r;
            const near = b0 ? b0.move > 0 && Math.hypot(dx, dz) < 120 : Math.hypot(x - (behind ? v.ex : truckX), z) < 75 && Math.abs(e) > 1e-4, px = at.size * 64 / Math.tan(eye.fov * Math.PI / 360) / Math.max(1, Math.hypot(dx, dz, over1 ? eye.position.y : 0)), form = px < 1.15 && p.small !== "0" ? 2 : near ? 1 : 0;
            if (on) { up++; used[form]++; sum += tri[form][l.kind]; if (l.form !== form) { l.form = form; B.setGeometryIdAt(i, id[form][l.kind]); } }
          }
          if (B.getVisibleAt(i) !== on) B.setVisibleAt(i, on);
        });
        most = Math.max(most, sum);
      },
      camera(cam, shot) {
        const P = shot.params, x = truckX;
        if (P.cam === "over") { cam.position.set(x - 34, 78, 112); cam.up.set(0, 1, 0); cam.lookAt(x - 8, 0, 4); cam.fov = 50; return true; }   // (from high up on one side)
        if (P.cam === "turn") {
          // The follow camera turns round where it is, looks back for some 4 s, and turns on round to the front.
          follow(cam, x, now, false); cam.getWorldDirection(gaze); const u = (a: number, b: number) => { const c = svctUnit((now - a) / (b - a)); return c * c * (3 - 2 * c); }, there = u(6, 8.4), again = u(12, 14.4), w = Math.PI * (there + again), p = Math.asin(gaze.y) * (1 - there + again) - 0.09 * (there - again);
          cam.lookAt(cam.position.x + Math.cos(w) * Math.cos(p), cam.position.y + Math.sin(p), cam.position.z + Math.sin(w) * Math.cos(p)); return true;
        }
        if (rear) { follow(cam, x, now, P.cam === "low"); return true; }
        if (P.cam === "chase") { svelChase(cam, x, 24); if (P.fov === undefined) cam.fov = 50; }
        else if (P.cam === "side") { const c = (now > (SVCT_OPEN + SVCT_SHUT) / 2 ? SVEL_V * (SVCT_SHUT - SVCT_OPEN) : 0) - 4; cam.position.set(c - 34, 34, 40); cam.up.set(0, 1, 0); cam.lookAt(c + 8, 13, -8); if (P.fov === undefined) cam.fov = 50; }
        else { cam.position.set(x - 1.8 - 21, 5.2, SVEL_LANE); cam.up.set(0, 1, 0); cam.lookAt(x + 30, num(P, "ay", 12), SVEL_LANE * 0.5); if (P.fov === undefined) cam.fov = 50; }
        return true;
      },
    };
  },
};
export const SUBJECTS_COMPRESSTOWN: Record<string, Subject> = { compresstown: svctTown };
