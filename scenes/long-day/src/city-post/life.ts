// The scenes beside the route in Overpost: small wordless jokes, eight of them, each with a beginning, a turn and an end. Seven last about seven to
// nine seconds and one lasts 11.
//
// Where they are. A leg of the route has one at up to two of the corners it turns, on the deck across the junction (plsCorners), one for each
// stretch of straight or so, on the walkway the ship flies along or in the air over the street's left (plsFlight), and one on the walkway of
// each kerb stop, clear of the door and the crew (plsStop). They are dealt from the visit's seed (plsHand): one is not seen twice on a leg, nor
// on the leg after it. Everyone in one stands on its block's deck, from the first of the cast to the last (plsFit).
//
// When they play. The clock of a scene the ship passes is how far the ship has come, at the speed it flies there, set so that
// the turn falls a little before the ship comes level with it, when the cameras behind the ship and ahead of it both have it in view. The clock of
// a stop's scene is the time since the ship stopped, or since it left. Before it
// begins the cast stand about in their places, and after its end they stay as it left them. So all of this is a function of the seed, the
// route and the time, and nothing is carried from frame to frame.
//
// How they are drawn. The cast are the town's people and robots (folk.ts) with props of boxes, in the mesh the other cities' vignettes
// use (crowdview.ts), whose own vignettes are not played here.
import * as THREE from "three@0.187.0";
import type { Body } from "../bodies.ts";
import { OCCLUSION } from "../occlusion.ts";
import { walkSwing } from "../bodies.ts";
import type { Figures } from "../figure.ts";
import { DECK_CORNER, DECK_FROM, frontAt } from "../flight.ts";
import type { CBlock } from "../citygraph.ts";
import { siteLayout } from "../facilities.ts";
import { CURB_H } from "../grid.ts";
import type { Journey } from "../journey.ts";
import { hash3, mulberry32 } from "../rng.ts";
import { CLEAR_LANES } from "../route.ts";
import type { ClimbOn, Path, Pose } from "../route.ts";
import { SCENE_LAMPS } from "../nightlight.ts";
import { SIM_DT } from "../sim.ts";
import { plNow } from "./clock.ts";
import { PLC, PLF_ACT, plfCart, plfDraw, plfHorn, plfLetter, plfParcel } from "./folk.ts";
import type { PlFolk } from "./folk.ts";

export type PlsKind = "sneeze" | "posts" | "queue" | "duckling" | "spheres" | "tower" | "lift" | "sneaky";
export interface PlsPlan { kind: PlsKind; x: number; y: number; z: number; h: number; k: number; s: number; seed: number; stop?: number; tube?: boolean; view?: PlsView }
interface PlsView { x: number; y: number; z: number; lx: number; ly: number; lz: number }   // (`h`: the way a viewer's right is; `k`: its size; `s`: where on the route the ship is at its turn, or -1 at a stop)
type Pls3 = [number, number, number];
type Pls2 = [number, number];

// ---- the stage ---------------------------------------------------------------------------------
// A scene is drawn in metres on a stage of its own: u to a viewer's right, y up from the deck, w towards the viewer. Someone facing 0
// looks to the right, PI to the left and PLS_FRONT at the viewer.
const PLS_FRONT = -Math.PI / 2;
interface PlsWho extends Partial<Body> { walk?: number; act?: number }   // (`walk`: the metres walked so far, for the swing of the steps)
export class PlsStage {
  private x = 0; private y = 0; private z = 0; private h = 0; private k = 1; private c = 1; private n = 0;
  readonly F: Figures; r: () => number = () => 0;
  constructor(F: Figures) { this.F = F; }
  set(p: PlsPlan) { this.x = p.x; this.y = p.y; this.z = p.z; this.h = p.h; this.k = p.k; this.c = Math.cos(p.h); this.n = Math.sin(p.h); this.r = mulberry32(p.seed); return this; }
  at(u: number, y: number, w: number): Pls3 { const k = this.k; return [this.x + (u * this.c + w * this.n) * k, this.y + y * k, this.z + (-u * this.n + w * this.c) * k]; }
  box(u: number, y: number, w: number, su: number, sy: number, sw: number, c: number, yaw = 0, pitch = 0, roll = 0) { const p = this.at(u, y, w), k = this.k; this.F.box(p[0], p[1], p[2], su * k, sy * k, sw * k, this.h + yaw, pitch, c, roll); }
  bar(a: Pls3, b: Pls3, w: number, c: number) { const p = this.at(...a), q = this.at(...b); this.F.seg(p[0], p[1], p[2], q[0], q[1], q[2], w * this.k, c); }
  // (Something round: a square with its corners stepped back.)
  ball(u: number, y: number, w: number, d: number, c: number, tall = 1) {
    this.box(u, y, w, d, d * 0.55 * tall, d * 0.55, c); this.box(u, y, w, d * 0.55, d * tall, d * 0.55, c); this.box(u, y, w, d * 0.55, d * 0.55 * tall, d, c); this.box(u, y, w, d * 0.82, d * 0.82 * tall, d * 0.82, c);
  }
  parcel(u: number, y: number, w: number, su: number, sy: number, sw: number, c: number, tie: number = PLC.red, yaw = 0, pitch = 0, roll = 0) { const p = this.at(u, y, w), k = this.k; plfParcel(this.F, p[0], p[1], p[2], su * k, sy * k, sw * k, this.h + yaw, c, tie, pitch, roll); }
  letter(u: number, y: number, w: number, yaw = 0, pitch = 0, roll = 0, big = 1.3) { const p = this.at(u, y, w); plfLetter(this.F, p[0], p[1], p[2], this.h + yaw, pitch, roll, big * this.k); }
  cart(u: number, w: number) { const p = this.at(u, 0, w); plfCart(this.F, p[0], p[2], this.h + PLS_FRONT, p[1]); }
  // Somebody who plays the post horn at time T.
  horn(look: number, u: number, w: number, face: number, T: number) {
    const p = this.at(u, 0, w), arms: Pls2 = [1.0, 1.1]; this.who("clerk", look, u, w, face, { coat: PLC.plum, arms, fore: [1.9, 1.9], tilt: 0.06 * Math.sin(T * 3.5) });
    plfHorn(this.F, { x: p[0], z: p[2], h: this.h + face, phase: T }, { x: p[0], y: p[1], z: p[2], yaw: 0, shirt: 0, pants: 0, skin: 0, hair: 0 });
  }
  // A pigeon that looks to the left, its wings beating or folded.
  bird(u: number, y: number, w: number, T: number, flies: boolean) {
    const f = Math.sin(T * 24), c = 0xfff6e2;
    this.box(u, y + 0.2, w, 0.5, 0.3, 0.28, c, 0, -0.15); this.box(u - 0.26, y + 0.42, w, 0.2, 0.22, 0.2, c); this.box(u - 0.42, y + 0.4, w, 0.14, 0.08, 0.1, PLC.red); this.box(u - 0.3, y + 0.45, w, 0.06, 0.06, 0.22, PLC.dark);
    if (flies) for (const s of [-1, 1]) this.box(u, y + 0.32 + 0.1 * f, w + s * 0.32, 0.34, 0.05, 0.5, PLC.cream, 0, 0, -s * 0.7 * f);
  }
  // One of the cast, standing at (u, w), y up, or walking there. `look` picks their colours where `coat` does not say.
  who(who: PlFolk, look: number, u: number, w: number, face: number, o: PlsWho = {}) {
    const p = this.at(u, o.y ?? 0, w), s = (o.s ?? 1) * this.k, W = o.walk === undefined ? null : walkSwing(o.walk);
    PLF_ACT.act = o.act ?? -1;
    plfDraw(this.F, {
      shirt: 0x102030 + look * 4099, pants: 0x203040 + look * 257, skin: [0xf1c27d, 0x8d5524, 0xe0ac69, 0xffdbac, 0xc68642][look % 5], hair: [0x2a1a10, 0xc8a050, 0x8a3a1a, 0x5a3a1a][look % 4],
      ...(W ? { legs: W.legs, arms: W.arms, jig: W.jig } : {}), ...o, x: p[0], y: p[1] + (W ? W.bob * s : 0), z: p[2], yaw: this.h + face, s, hip: o.hip === undefined ? undefined : o.hip * s,
    }, who);
    PLF_ACT.act = -1;
  }
}
const pls01 = (x: number) => Math.min(1, Math.max(0, x));
const plsEase = (t: number, a: number, b: number) => { const u = pls01((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const plsMix = (a: number, b: number, u: number) => a + (b - a) * u;
// A jump of height 1 from a that lasts d. A knock at a that rings and dies away.
const plsHop = (t: number, a: number, d: number) => { const u = (t - a) / d; return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; };
const plsRing = (t: number, a: number, w = 14, d = 5) => (t > a ? Math.sin((t - a) * w) * Math.exp(-(t - a) * d) : 0);
// Up from a to b, and down again from c to d.
const plsHold = (t: number, a: number, b: number, c: number, d: number) => plsEase(t, a, b) * (1 - plsEase(t, c, d));
// How far something thrown at v has come after q seconds in air that holds it back.
const plsDrift = (v: number, q: number, drag: number) => v * (1 - Math.exp(-drag * q)) / drag;
const plsIn = (t: number, a: number, b: number) => t > a && t < b;

// ---- the scenes --------------------------------------------------------------------------------
// `len` and `turn` are in seconds. `air`: over the street, with no deck. `tall`: it goes up as high as a ship hovers. `fly`: large enough to be read from a passing ship.
// `span`: how far its cast and their things go to the left and right of the stage's middle (m).
interface PlsScene { len: number; turn: number; span: Pls2; tall?: boolean; air?: boolean; fly?: boolean; play(S: PlsStage, t: number, T: number): void }
const PLS_PLAIN: PlsWho = { armOut: [0.08, 0.08] };   // (empty hands)
export const PLS_SCENES: Record<PlsKind, PlsScene> = {
  // A pillar box has a cold, and sneezes its letters all over a clerk, who offers it a handkerchief.
  sneeze: { len: 6.8, turn: 3.0, span: [-2.6, 2.7], fly: true, play(S, t, T) {
    const a1 = plsHold(t, 0.6, 1.0, 1.1, 1.35), a2 = plsHold(t, 1.7, 2.5, 2.9, 2.98), go = plsHold(t, 2.96, 3.04, 3.3, 3.9), bow = plsHold(t, 5.6, 5.9, 6.3, 6.7);
    const u = -1.5 - 0.55 * plsEase(t, 3.0, 3.25), face = -0.55, q = t - 3.0, up = 2.2 * a2 - 0.6 * go;
    S.who("pillar", 3, u, 0.1, face, { s: 1.3 * (1 + 0.06 * a1 + 0.14 * a2 - 0.08 * go), y: 0.3 * plsHop(t, 3.0, 0.3), lean: -0.22 * a1 - 0.42 * a2 + 0.5 * go + 0.3 * bow, act: Math.max(0.25 * a1, 0.55 * a2, go), arms: [up, up], legs: [-0.3 * go, 0.3 * go] });
    if (q > 0) for (let i = 0; i < 44; i++) {
      const a = (S.r() - 0.5) * 1.1 - face * 0.55, v = 5 + 9 * S.r(), rise = 1.5 + 5 * S.r(), p = q - 0.25 * S.r(), spin = 3 + 6 * S.r(), ph = S.r() * 6;
      if (p <= 0) continue;
      const d = plsDrift(v, p, 1.9), y = 1.55 + plsDrift(rise, p, 1.6) - 1.5 * p * p / (1 + 0.5 * p) + 0.08 * Math.sin(p * 5 + ph), U = u + 0.5 + Math.cos(a) * d, W = 0.3 + Math.sin(a) * d;
      if (y < 0.05 && W < 1.9) S.letter(U, 0.04, W, ph, Math.PI / 2); else if (y > -14) S.letter(U, y, W, spin * p, 0.8 * Math.sin(p * 4 + ph), 0.8 * Math.cos(p * 3 + ph));
    }
    const hit = plsHold(t, 3.12, 3.2, 3.6, 4.1), give = plsEase(t, 4.3, 4.7), c = 1.75 + 0.4 * plsEase(t, 3.12, 3.4), sway = 0.1 * Math.sin(T * 4);
    S.who("clerk", 8, c, 0.1, Math.PI, { coat: PLC.teal, lean: -0.5 * hit, arms: [0.1 + 1.6 * hit, 0.1 + 1.6 * hit + 1.35 * give], fore: [0.3 + 2 * hit, 0.3 + 2 * hit + 1.25 * give], nod: 0.2 * give });
    if (t > 3.15) for (const [y, w, f] of [[1.15, 0.12, 0.3], [1.5, -0.1, -0.4], [0.7, 0.05, 0.1]]) S.letter(c - 0.2 + 0.25 * hit * y, y, w, 0, 0.1, f, 1);
    if (give > 0.3) { S.box(c - 0.75, 1.16, -0.15, 0.05, 0.42, 0.42, PLC.red, 0.2, sway); S.box(c - 0.76, 1.16, -0.15, 0.06, 0.12, 0.12, PLC.cream, 0.2, sway); }
  } },
  // A filing cabinet puts a stamp on itself, takes a run, and posts itself. The box swallows, and gives a receipt.
  posts: { len: 7.4, turn: 4.0, span: [-5.7, 3.3], fly: true, play(S, t) {
    const gulp = plsHold(t, 4.3, 4.45, 4.5, 4.75), burp = plsHold(t, 5.6, 5.7, 5.75, 5.95), w = 1 + 0.16 * gulp + 0.08 * burp, y = 0.45 * plsHop(t, 4.75, 0.35), X = 2.0;
    const B = (u: number, v: number, z: number, su: number, sy: number, sz: number, c: number) => S.box(X + u * w, y + v, z * w, su * w, sy, sz * w, c);
    B(0, 0.14, 0, 2.2, 0.28, 1.36, PLC.dark); B(0, 0.86, 0, 2.0, 1.2, 1.3, PLC.red); B(0.06, 1.86, 0, 1.86, 0.86, 1.1, PLC.dark); B(0, 2.6, 0, 2.0, 0.66, 1.3, PLC.red); B(0, 3.02, 0, 2.3, 0.2, 1.4, PLC.brick); B(0, 3.2, 0, 1.6, 0.2, 1.0, PLC.red);
    for (const z of [-0.6, 0.6]) B(0, 1.86, z, 1.98, 0.88, 0.12, PLC.red);
    B(0.94, 1.86, 0, 0.12, 0.88, 1.1, PLC.red); B(0, 1.5, 0.66, 1.1, 0.74, 0.06, 0xfff6de); for (const k of [-1, 1]) S.box(X + k * 0.26 * w, y + 1.66, 0.71 * w, 0.62, 0.07, 0.04, PLC.red, 0, k * 0.5);   // (its sign is an envelope)
    const flap = plsHold(t, 3.5, 3.6, 4.2, 4.3); S.box(X - 1.05 * w - 0.22 * flap, y + 2.3 + 0.05 * flap, 0, 0.07, 0.8 - 0.3 * flap, 1.1, PLC.brass, 0, -1.2 * flap);
    if (t < 4.35) {
      const come = plsEase(t, -0.4, 1.0), back = plsEase(t, 2.1, 2.6), run = pls01((t - 2.75) / 0.65), fly = pls01((t - 3.4) / 0.35), slide = plsEase(t, 3.75, 4.35), slap = plsHop(t, 1.35, 0.4), high = fly > 0 ? 1.55 * plsEase(t, 3.4, 3.72) : 0, l = 1.5 * plsEase(t, 3.38, 3.7);
      const u = plsMix(-5.2, -1.7, come) - 0.9 * back + 1.75 * run * run + 0.85 * fly + 1.0 * slide, face = -0.75 * (1 - plsEase(t, 2.65, 2.85)), moving = come > 0 && come < 1 || back > 0 && back < 1 || run > 0 && run < 1, kick = fly * (1 - slide) * Math.sin(t * 34) * 0.7;
      S.who("cabinet", 5, u, 0, face, { s: 1.0 - 0.35 * plsEase(t, 3.5, 4.1), y: high, lean: l, walk: moving ? u * (run > 0 ? 1.4 : 1) : undefined, ...(fly > 0 ? { legs: [kick, -kick] as Pls2, arms: [2.6, 2.6] as Pls2 } : slap > 0 ? { arms: [0.2, 1.5 * slap] as Pls2 } : {}), act: 0 });
      if (plsIn(t, 1.5, 3.6)) { const f = 0.4 * Math.cos(l) + 1.36 * Math.sin(l), v = high + 1.36 * Math.cos(l) - 0.4 * Math.sin(l); S.box(u + f * Math.cos(face), v, -f * Math.sin(face), 0.05, 0.5, 0.5, PLC.cream, face, -l); S.box(u + (f + 0.03) * Math.cos(face), v, -(f + 0.03) * Math.sin(face), 0.05, 0.34, 0.34, PLC.red, face, -l); }
    }
    const r = t - 5.7; if (r > 0) { const v = 2.1 - 0.55 * r + 0.12 * Math.sin(r * 6); S.letter(X - 1.2 - plsDrift(1.9, Math.min(r, 4), 1.6), Math.max(0.05, v), 0.1, 0.4, v > 0.05 ? 0.7 * Math.sin(r * 6) : Math.PI / 2, 0, 1.7); }
  } },
  // A clerk stops to tie a shoe, and a queue forms behind. The clerk gets up, sees a queue, and goes to the end of it.
  queue: { len: 8.6, turn: 4.4, span: [-3.3, 11.2], play(S, t, T) {
    const cast: [PlFolk, number][] = [["shopper", 4], ["pillar", 2], ["strider", 6], ["matron", 9]];
    cast.forEach(([k, look], i) => {
      const goal = -1.3 + i * 1.35, a = 0.9 + i * 0.7, on = 7.2 + i * 0.16, u = plsMix(goal + 8, goal, pls01((t - a + 1.5) / 1.6)) - 1.35 * plsEase(t, on, on + 0.4), go = plsIn(t, a - 1.5, a + 0.1) || plsIn(t, on, on + 0.4);
      S.who(k, look, u, 0, Math.PI, { y: go ? 0.24 * Math.abs(Math.sin(t * 9 + i)) : 0, walk: go ? -u : undefined, tilt: go ? 0.1 * Math.sin(t * 9 + i) : 0.05 * Math.sin(T * 1.1 + i), turn: plsHold(t, 4.9 + i * 0.35, 5.2 + i * 0.35, 6.0 + i * 0.35, 6.4 + i * 0.35) * 1.1 });
    });
    // (He springs up when he sees them, arms in the air, and runs round in front of them all to the end.)
    const down = plsHold(t, 0.0, 0.35, 3.7, 4.0), leap = pls01((t - 4.4) / 0.6), up = 0.75 * 4 * leap * (1 - leap), g = pls01((t - 5.1) / 1.8), going = g > 0 && g < 1, u = plsMix(-2.9, 4.0, g), w = 1.25 * Math.min(1, 6 * g, 6 * (1 - g)), low = down > 0.2, wild = plsHold(t, 4.3, 4.5, 6.7, 6.95), wave = 0.45 * Math.sin(t * 19);
    S.who("clerk", 1, u, w, going ? 0 : Math.PI * (g >= 1 ? plsEase(t, 6.9, 7.15) : 1 - plsEase(t, 4.05, 4.35)), { coat: PLC.saffron, y: up + (going ? 0.2 * Math.abs(Math.sin(t * 12)) : 0), lean: 0.75 * down + (going ? 0.25 : 0), nod: 0.5 * down, arms: low ? [0.5, 0.5] : [(2.6 + wave) * wild, (2.6 - wave) * wild], armOut: [0.08 + 0.5 * wild, 0.08 + 0.5 * wild],
      ...(low ? { legs: [1.45 * down, -0.1] as Pls2, shins: [-0.15, -1.45 * down] as Pls2, hip: 0.86 - 0.4 * down } : {}), ...(going ? { walk: u * 0.8 } : {}) });
  } },
  // A traffic robot stops a whole lane for a family of ducks, the last of whom has a tiny fan.
  duckling: { len: 7.6, turn: 3.6, span: [-7, 7], air: true, fly: true, play(S, t, T) {
    const hold = plsHold(t, 0.5, 0.75, 6.0, 6.4), bob = 0.08 * Math.sin(T * 2.2);
    for (const [i, c, a] of [[0, PLC.red, 0.7], [1, PLC.teal, 1.05], [2, PLC.saffron, 1.4]]) {
      const stop = plsEase(t, a - 0.7, a), nose = 0.28 * plsHold(t, a - 0.5, a - 0.1, a, a + 0.25) - 0.1 * plsRing(t, a, 10, 4), w = -3.0 - i * 5.2 - 9 * (1 - stop), hb = 0.1 * Math.sin(T * 1.9 + i * 2);
      // (A van that hovers, seen from the front: its cab, its glass, two lamps and a box behind.)
      const V = (u: number, y: number, z: number, su: number, sy: number, sz: number, k: number) => S.box(u + 1.2, y + hb - z * nose * 0.9, w + z, su, sy, sz, k, 0, 0, nose);
      V(0, 1.2, -1.4, 2.5, 2.5, 2.8, c); V(0, 0.75, 0.6, 2.4, 1.5, 1.3, c); V(0, 1.75, 0.3, 2.1, 0.8, 1.1, PLC.dark); V(0, 0.15, -0.4, 2.7, 0.3, 4.2, PLC.dark); V(0, 0.7, 1.28, 1.2, 0.4, 0.08, PLC.cream);
      for (const k of [-0.85, 0.85]) V(k, 0.7, 1.28, 0.42, 0.42, 0.1, 0xfff3c0);
    }
    // (The robot on its stand, with a paddle.)
    const arm = 1.0 + 2.0 * hold, ph: Pls3 = [-2.75, bob + 1.6 - 0.9 * Math.cos(arm), -0.1], pt: Pls3 = [ph[0] + 0.25, ph[1] + 1.5 * hold - 0.5, 0];
    S.box(-3.4, bob - 0.12, -0.6, 1.5, 0.24, 1.5, PLC.ink); S.box(-3.4, bob - 0.4, -0.6, 0.9, 0.34, 0.9, PLC.brass);
    S.who("pillar", 4, -3.4, -0.6, PLS_FRONT + 0.5 * hold, { y: bob, s: 1.35, arms: [2.9 * plsHold(t, 6.7, 6.9, 7.3, 7.5), arm], armOut: [0.15, 0.4], act: 0 });
    S.bar(ph, pt, 0.1, PLC.brass); for (const [a, b] of [[1.15, 0.7], [0.7, 1.15], [0.95, 0.95]]) S.box(pt[0], pt[1] + 0.35, pt[2], a, b, 0.1, PLC.red, 0.2); S.box(pt[0], pt[1] + 0.35, pt[2] + 0.07, 0.8, 0.2, 0.04, PLC.cream, 0.2);
    // (The ducks paddle on the air. The last is a long way behind, and stops to look at the vans.)
    for (let i = 0; i < 4; i++) {
      const lost = i === 3, k = i ? 0.62 : 1.15, wait = lost ? plsHold(t, 3.3, 3.5, 4.2, 4.4) : 0, u = lost ? plsMix(-7, 7, pls01((t - 1.2 - 0.9 * plsEase(t, 3.3, 4.3)) / 4.4)) : plsMix(-6, 9, pls01((t - 0.5 - i * 0.38) / 3.9));
      if (u <= -5.9 || u >= 6.9) continue;
      const y = 0.9 + (lost ? 0.35 : 0) + 0.12 * Math.abs(Math.sin(T * 7 + i)), wad = 0.14 * Math.sin(T * 9 + i * 2), w = 1.2, c = i ? PLC.saffron : 0xfff6e2, turn = 1.4 * wait, hx = Math.cos(turn), hz = -Math.sin(turn);
      const H = (f: number, v: number, a: number, b: number, d: number, q: number) => S.box(u + f * k * hx, y + v * k, w + f * k * hz, a * k, b * k, d * k, q, turn);
      S.box(u, y, w, 0.9 * k, 0.5 * k, 0.6 * k, c, 0, 0, wad); S.box(u - 0.45 * k, y + 0.2 * k, w, 0.3 * k, 0.24 * k, 0.4 * k, c, 0, 0.5, wad);
      H(0.4, 0.5, 0.4, 0.6, 0.4, c); H(0.72, 0.56, 0.34, 0.13, 0.32, PLC.red); H(0.5, 0.68, 0.12, 0.1, 0.44, PLC.dark);
      if (lost) { S.bar([u - 0.05, y + 0.2, w], [u - 0.05, y + 0.72, w], 0.07, PLC.ink); for (const a of [0, Math.PI / 2]) S.box(u - 0.05, y + 0.74, w, 1.0, 0.05, 0.16, PLC.red, T * 13 + a); }
    }
  } },
  // A visitor made of three balls pays three fares, and puts itself together upside down on the other side.
  spheres: { len: 7.8, turn: 4.9, span: [-6.3, 2.4], play(S, t, T) {
    const D = [0.92, 0.7, 0.5], C = [PLC.plum, PLC.apricot, PLC.saffron], u0 = plsMix(-6, -1.5, plsEase(t, -0.4, 1.1)), paid = [1.6, 2.6, 3.6];
    const spin = paid.reduce((a, b) => a + plsEase(t, b + 0.15, b + 0.5), 0) * Math.PI / 2;
    for (const k of [-1, 1]) S.box(0, 0.5, k * 0.65, 0.24, 1.0, 0.36, PLC.ink);
    for (let i = 0; i < 4; i++) S.box(0.3 * Math.cos(spin + i * Math.PI / 2), 0.85, -0.3 * Math.sin(spin + i * Math.PI / 2), 0.6, 0.08, 0.09, PLC.brass, spin + i * Math.PI / 2);
    S.who("clerk", 2, 0.5, -0.5, PLS_FRONT, { coat: PLC.red, arms: [0.1, 1.25], armOut: [0.1, 0.2], nod: 0.25 * paid.reduce((a, b) => a + plsHop(t, b, 0.4), 0), turn: 0.7 * (1 - plsEase(t, 1.6, 4)) - 0.5 * plsEase(t, 4, 4.6) });
    // (Which ball stands where: before the gate from the largest up, and after it in the order they came through, until they change places.)
    const again = plsEase(t, 5.9, 6.5), wob = 0.1 * plsHold(t, 4.4, 4.7, 5.8, 6.2) * Math.sin(t * 9), under = (list: number[], d: number) => list.reduce((x, e) => x + e * 0.95, 0) + d / 2;
    for (let i = 0; i < 3; i++) {
      const a = paid[2 - i], j = pls01((t - a) / 0.75), before = under(D.slice(0, i), D[i]), after = under(D.slice(i + 1), D[i]), swap = plsHop(t, 5.9, 0.6);
      const y = plsMix(plsMix(before, after, j), before, again) + 1.5 * plsHop(t, a, 0.75) + (i === 1 ? 0 : 0.5) * swap, u = plsMix(u0, 1.7, j) + wob * after * 1.2 + (i - 1) * 0.9 * swap;
      S.ball(u, y, 0, D[i], C[i], 1 + 0.16 * plsRing(t, a + 0.75, 16, 6) + 0.03 * Math.sin(T * 2 + i));
      if (i === 2) { for (const k of [-1, 1]) { S.box(u + 0.08 + k * 0.1, y + 0.06, 0.27, 0.14, 0.16, 0.05, 0xfffbec); S.box(u + 0.1 + k * 0.1, y + 0.05, 0.31, 0.07, 0.08, 0.04, PLC.dark); } S.box(u, y + 0.27, 0, 0.5, 0.05, 0.5, PLC.ink); S.box(u, y + 0.38, 0, 0.3, 0.2, 0.3, PLC.ink); }
      const q = (t - a - 0.05) / 0.6; if (q > 0 && q < 1) S.box(plsMix(-1, 0.55, q), 1.2 + 4 * q * (1 - q), -0.5 * q, 0.22, 0.22, 0.06, PLC.saffron, t * 14);
    }
  } },
  // A tower of parcels sways all the way along, and is brought to a stop by a hair. A pigeon lands on it.
  tower: { len: 7.4, turn: 4.4, span: [-5.9, 3], fly: true, play(S, t, T) {
    const N = 11, H = 0.4, go = pls01((t + 1.2) / 3.4), u = plsMix(-5.5, 0, 1 - (1 - go) ** 1.6), still = plsEase(t, 2.0, 3.1), fall = t - 4.35, bury = plsEase(t, 4.4, 4.75);
    const sway = (i: number) => i * i * 0.014 * (Math.sin(t * 3.0 - i * 0.16) * (1 - still) + 0.05 * Math.sin(T * 5) * still + 0.35 * plsEase(t, 3.95, 4.3));
    if (bury < 1) S.who("clerk", 6, u, 0, 0, { coat: PLC.brick, y: -0.9 * bury, walk: go > 0 && go < 1 ? u : undefined, lean: -0.1, arms: [0.4, 0.4], fore: [1.5, 1.5] });
    for (let i = 0; i < N; i++) {
      const w = 0.85 - 0.25 * S.r(), yaw = 0.5 * (S.r() - 0.5), c = [PLC.kraft, 0xd9b27a, PLC.cream, 0x9fb8b0][Math.floor(S.r() * 4)], vu = (S.r() - 0.35) * 3.2, vw = (S.r() - 0.4) * 2.2, spin = (S.r() - 0.5) * 7, x = u + 0.6 + sway(i);
      const q = Math.max(0, fall - 0.025 * (N - i)), rest = i < 5 ? 0.2 : i < 9 ? 0.6 : 1.0, from = 1.0 + H * (i + 0.5), tl = Math.sqrt(Math.max(0.01, from - rest) / 5), qq = Math.min(q, tl), out = i < 5 ? 0.9 : i < 9 ? 0.55 : 0.25, g = qq / tl;
      S.parcel(plsMix(x, u + 0.5 + vu * out, g), from - 5 * qq * qq + 0.25 * plsHop(q, tl, 0.3), g * (0.1 + vw * out), w, H * 0.98, 0.7, c, [PLC.red, PLC.teal, PLC.plum][i % 3], yaw + spin * 0.3 * qq, q > 0 && q < tl ? spin * qq : 0);
    }
    // (His hat comes down last, on the heap, and the pigeon on the hat.)
    const top = 1.0 + N * H, hat = plsMix(2.8, 1.28, plsEase(t, 4.7, 5.3));
    if (t > 4.6) { S.box(u + 0.5, hat, 0.1, 0.62, 0.06, 0.62, PLC.dark, 0.3); S.box(u + 0.5, hat + 0.18, 0.1, 0.38, 0.32, 0.38, PLC.dark, 0.3); S.box(u + 0.5, hat + 0.08, 0.1, 0.4, 0.09, 0.4, PLC.red, 0.3); }
    const come = plsEase(t, 2.7, 3.85), down = plsEase(t, 5.2, 6.2);
    if (t > 2.6) S.bird(plsMix(plsMix(4.5, u + 0.6 + (t < 4.4 ? sway(N) : 0), come), u + 0.5, down), plsMix(plsMix(top + 3.2, top, come), 1.62, down) + 0.6 * plsHold(t, 4.38, 4.6, 5.2, 6.2), 0.05, T, come < 1 || plsIn(t, 4.38, 6.2));
  } },
  // A parcel is lighter than air, and carries off a shopper, the postman who holds on to her, and the lady who holds on to him. A pigeon lands
  // on it, and they all come down.
  lift: { len: 8.4, turn: 5.0, span: [-6.4, 6.4], tall: true, fly: true, play(S, t, T) {
    const up = 1.55 * plsEase(t, 0.5, 1.5) + 1.7 * plsEase(t, 1.9, 3.0) + 1.3 * plsEase(t, 3.2, 4.2), down = plsEase(t, 5.2, 7.2), air = Math.min(1, up / 2) * (1 - down), y = up * (1 - down) + 0.1 * Math.sin(T * 1.7) * air, sway = 0.22 * Math.sin(T * 1.3) * air;
    const top = y + 3.8 - 0.12 * plsRing(t, 4.95, 12, 4), x = sway * 1.4, hang = 1.9, kicks = (k: number): PlsWho => { const a = 0.45 * Math.sin(T * 7 + k) * (y > 0.3 ? 1 : 0); return { arms: [3.0, 3.0], armOut: [0.1, 0.1], legs: [a, -a] }; };
    S.bar([sway, y + 2.0, 0.1], [x, top - 0.6, 0], 0.05, PLC.cream); S.parcel(x, top, 0, 1.7, 1.3, 1.4, PLC.kraft, PLC.red, 0.3, 0, 0.08 * Math.sin(T * 1.3)); S.box(x, top + 0.75, 0, 0.7, 0.2, 0.25, PLC.red, 0.3); S.box(x, top + 0.75, 0, 0.25, 0.2, 0.7, PLC.red, 0.3);
    S.who("shopper", 4, sway, 0.1, PLS_FRONT + 0.4, { coat: PLC.red, y, ...kicks(0) });
    // (Each comes running, takes hold of the feet above at t0, and comes down beside the others.)
    for (const [who, look, coat, t0, from, n] of [["postie", 5, PLC.ink, 1.8, 6, 1], ["matron", 9, PLC.teal, 3.2, -6, 2]] as const) {
      const c = pls01((t - t0 + 1.1) / 1.1), runs = c > 0 && c < 1, yy = t > t0 ? Math.max(0, y - n * hang + 0.05) : 0, aside = Math.sign(from) * 0.85 * (t > t0 ? 1 - Math.min(1, y / (n * hang)) : 1), u = plsMix(from, aside + sway * (1 - n * 0.3), c);
      S.who(who, look, u, 0.1, runs ? (from > 0 ? Math.PI : 0) : PLS_FRONT - 0.3, { coat, y: yy, walk: runs ? u * 0.8 : undefined, armOut: [0.1, 0.1], ...(t > t0 - 0.15 && y > n * hang - 1.2 ? kicks(n * 2) : {}), ...(yy < 0.05 && !runs ? { legs: [0, 0] as Pls2 } : {}) });
    }
    const come = plsEase(t, 3.9, 4.95);
    if (t > 3.8) S.bird(plsMix(6, x, come), plsMix(top + 3, top + 0.8, come), 0, T, come < 1);
  } },
  // A parcel follows the postman, and is only a parcel whenever he looks round. He sits down on it for a rest.
  sneaky: { len: 11, turn: 5.2, span: [-7.3, 4], play(S, t, T) {
    // (One look round, a sit down, and it is off with him, to and fro for as long as anybody watches.)
    const walk = plsEase(t, 0.2, 2.0), look = plsHold(t, 2.2, 2.4, 3.3, 3.5), sit = plsEase(t, 4.1, 4.6), off = Math.max(0, t - 5.2), rides = off > 0, swing = off * 1.25, back = rides && Math.cos(swing) < 0;
    const m = plsMix(-4.2, 0.4, walk), p = plsMix(-6.6, -1.9, plsEase(t, 0.3, 2.1)) + 1.9 * plsEase(t, 3.6, 4.05) + 3.2 * Math.sin(swing), tip = plsIn(t, 0.3, 2.1) || plsIn(t, 3.6, 4.05) || rides;
    const land = 0.16 * plsHold(t, 2.1, 2.16, 2.2, 2.45), up = tip ? 0.5 + 0.14 * Math.abs(Math.sin(t * 13)) : 0, wob = tip ? 0.16 * Math.sin(t * 13) : 0, face = back ? -1 : 1, top = up + 1.25 * (1 - land);
    if (tip) for (const k of [-1, 1]) { const a = 0.75 * Math.sin(t * 13) * k, f: Pls3 = [p + 0.48 * Math.sin(a), Math.max(0.06, up - 0.5 * Math.cos(a)), k * 0.3]; S.bar([p, up + 0.02, k * 0.3], f, 0.13, PLC.ink); S.box(f[0] + 0.09 * face, f[1], f[2], 0.36, 0.13, 0.24, PLC.ink); }
    S.parcel(p, (up + top) / 2, 0, 1.4 * (1 + land), top - up, 1.3, PLC.kraft, PLC.red, 0, 0, wob);
    if (tip || t > 4.8) for (const k of [-1, 1]) { S.box(p + 0.36 * face + k * 0.17, up + 0.86, 0.68, 0.27, 0.3, 0.05, 0xfffbec); S.box(p + 0.42 * face + k * 0.17, up + 0.84, 0.71, 0.13, 0.15, 0.04, PLC.dark); }   // (its eyes, which it shuts)
    const wave = 0.6 * Math.sin(T * 13), n = plsMix(m, p, sit);
    S.who("postie", 10, n, 0.05, look > 0.5 ? Math.PI * 0.98 : back ? Math.PI : -0.5 * sit * (rides ? 0 : 1), { ...PLS_PLAIN, y: walk > 0 && walk < 1 ? 0.12 * Math.abs(Math.sin(t * 9)) : sit * top - 0.42 * sit, lean: 0.4 * look - (rides ? 0.3 : 0), walk: walk > 0 && walk < 1 ? m : undefined, ...(sit > 0.1 ? { legs: [1.45 * sit, 1.45 * sit] as Pls2, shins: [0.05, 0.05] as Pls2, hip: 0.86 } : {}),
      arms: rides ? [2.5 + wave, 2.5 - wave] : [0.05, 0.05], armOut: rides ? [0.7, 0.7] : [0.08, 0.08] });
  } },
};

// ---- knots of people ---------------------------------------------------------------------------
// People gather where something goes on, and leave the walkway between quiet. Each of these is a few people and what they stand about,
// on a stage like a scene's, for as long as the ship is near. They only stand there: a scene is where something happens.
type PlsKnot = "stall" | "gossip" | "horn" | "scales" | "map" | "bench" | "bounce";
export const PLS_KNOTS: Record<PlsKnot, (S: PlsStage, T: number) => void> = {
  // The soup cart, with somebody eating, somebody being served and somebody who cannot choose.
  stall(S, T) {
    const n = Math.floor(S.r() * 90), eat = Math.max(0, Math.sin(T * 1.9)), hop = Math.max(0, Math.sin(T * 1.1)); S.cart(0, -0.1);
    S.who("clerk", n, -0.3, -0.9, PLS_FRONT, { coat: 0xfff8ea, arms: [0.3, 0.9 + 0.3 * Math.sin(T * 2.3)], fore: [1.3, 1.6], turn: 0.4 * Math.sin(T * 0.7) });
    S.who("matron", n + 1, 0.6, 1.1, Math.PI / 2 - 0.2, { ...PLS_PLAIN, nod: 0.1, arms: [0, 1.3 * hop] }); S.who("postie", n + 2, -1.5, 0.9, 0.9, { arms: [0.5, 0.6 + 0.3 * eat], fore: [1.5, 1.6 + 0.9 * eat], nod: 0.15 - 0.1 * eat });
    S.box(-1.25, 1.12, 0.65, 0.24, 0.12, 0.24, PLC.cream); S.who("strider", n + 3, 2.2, 0.3, Math.PI - 0.5, { turn: 0.5 * Math.sin(T * 0.6), nod: 0.2 });
  },
  // Three with news. One tells it with both arms, and the others cannot believe it.
  gossip(S, T) {
    const n = Math.floor(S.r() * 90), told = Math.sin(T * 2.7), laugh = Math.max(0, Math.sin(T * 0.9)) ** 3, kinds: PlFolk[] = S.r() < 0.5 ? ["matron", "shopper", "pillar"] : ["sorter", "matron", "clerk"];
    S.who(kinds[0], n, -0.85, 0, -0.5, { arms: [1.3 + 0.7 * told, 1.3 - 0.7 * told], armOut: [0.4, 0.4], lean: 0.08 }); S.who(kinds[1], n + 1, 0.75, 0.35, Math.PI - 0.1, { lean: -0.25 * laugh, tilt: 0.06 * Math.sin(T * 11) * laugh }); S.who(kinds[2], n + 2, 0.2, -0.85, PLS_FRONT - 0.2, { lean: -0.14 * laugh, turn: 0.3 * told });
  },
  // A post horn, two who listen, and one who dances to it.
  horn(S, T) {
    const n = Math.floor(S.r() * 90), beat = Math.abs(Math.sin(T * 3.5)); S.horn(n, -1.1, -0.4, -0.5, T);
    S.who("sack", n + 1, 1.2, 0.2, Math.PI - 0.3, { y: 0.1 * beat, tilt: 0.14 * Math.sin(T * 3.5) }); S.who("shopper", n + 2, 1.9, -0.45, Math.PI + 0.2, { tilt: 0.05 * Math.sin(T * 3.5) }); S.who("child", 4, 0.4, 1.0, 2.4, { s: 0.62, ...PLS_PLAIN, y: 0.16 * beat, arms: [2.4, 2.4], tilt: 0.1 * Math.sin(T * 3.5) });
  },
  // A robot weighs a parcel for its sender, with a tower of them still to come.
  scales(S, T) {
    const n = Math.floor(S.r() * 90); S.who("scales", n, 0, -0.5, PLS_FRONT, { turn: 0.4 * Math.sin(T * 0.8) }); S.who("shopper", n + 1, -1.7, 0.3, 0.3, { nod: 0.12, ...PLS_PLAIN, arms: [0.2, 0.2] }); S.who("carrier", n + 2, 1.9, 0.2, Math.PI - 0.2, {});
  },
  // Two from far away and a map. Each points the other way.
  map(S, T) {
    const n = Math.floor(S.r() * 90), a = plsHold(T % 6, 0.4, 0.8, 2.2, 2.6), b = plsHold(T % 6, 3.0, 3.4, 5.0, 5.4);
    S.who("longneck", n, -0.75, 0, 0.1, { arms: [0.2 + 1.4 * a, 0.9], armOut: [0.5 * a, 0], nod: 0.5 * (1 - a), turn: 1.2 * a }); S.who("clerk", n + 1, 0.8, 0, Math.PI - 0.1, { arms: [1.0, 0.9 + 0.7 * b], fore: [1.3, 1.3 + 0.3 * b], nod: 0.3 * (1 - b), turn: -1.0 * b });
    S.box(0, 1.12, 0.1, 0.8, 0.03, 0.95, 0xfff6de, 0, 0.12); S.box(0, 1.14, 0.1, 0.1, 0.03, 0.9, PLC.red, 0.6, 0.12); S.box(0.15, 1.14, -0.05, 0.5, 0.03, 0.09, PLC.teal, 0.3, 0.12);
  },
  // A bench, with a newspaper at one end of it and somebody asleep at the other.
  bench(S, T) {
    const n = Math.floor(S.r() * 90), nod = 0.45 + 0.12 * Math.sin(T * 1.3), sat: PlsWho = { legs: [1.5, 1.5], shins: [0, 0], hip: 0.52 };
    S.box(0, 0.46, -0.6, 2.6, 0.08, 0.55, PLC.wood); S.box(0, 0.86, -0.9, 2.6, 0.4, 0.07, PLC.wood); for (const k of [-1, 1]) S.box(k * 1.1, 0.22, -0.6, 0.1, 0.44, 0.5, PLC.ink);
    S.who("postie", n, -0.75, -0.6, PLS_FRONT, { ...sat, arms: [0.8, 0.8], fore: [1.6, 1.6], nod: 0.1 }); S.box(-0.75, 1.1, -0.05, 0.9, 0.6, 0.03, 0xfff6de); for (const y of [1.28, 1.1, 0.95]) S.box(-0.75, y, -0.02, 0.7, 0.07, 0.02, y > 1.2 ? PLC.dark : 0xa89a88);
    S.who("matron", n + 1, 0.75, -0.6, PLS_FRONT, { ...sat, ...PLS_PLAIN, arms: [0.5, 0.5], nod, tilt: 0.12 });
  },
  // Children on springs round a rubber stamp, who would like a turn.
  bounce(S, T) {
    const n = Math.floor(S.r() * 90); S.who("stamp", n, 0, -0.5, PLS_FRONT, { y: 0.06 * Math.abs(Math.sin(T * 5)), turn: 0.6 * Math.sin(T * 1.6), nod: 0.2 });
    for (const [i, u, w] of [[0, -1.3, 0.2], [1, 1.3, 0.35], [2, 0.3, 1.1]]) S.who("child", [2, 3, 7][i], u, w, 0.4 + i * 2, { s: 0.62, jig: T * (6.6 + i * 0.7) + i });
  },
};
const PLS_KNOT_KINDS = Object.keys(PLS_KNOTS) as PlsKnot[];
interface PlsGroup extends PlsPlan { knot: PlsKnot }

const PLS_KINDS = Object.keys(PLS_SCENES) as PlsKind[], PLS_FLY = PLS_KINDS.filter((k) => PLS_SCENES[k].fly), PLS_ASHORE = PLS_KINDS.filter((k) => !PLS_SCENES[k].air);
export const PLS_AFLOAT = (k: PlsKind) => !!PLS_SCENES[k].air;   // (test/postfeet.ts)
const PLS_BEST: PlsKind[] = ["queue", "sneaky"], PLS_QUIET: PlsKind[] = PLS_KINDS.filter((k) => !PLS_BEST.includes(k) && !PLS_FLY.includes(k));   // those to be seen from a ship that is slow, the best of them first

// ---- where and when ----------------------------------------------------------------------------
const PLS_V = 11;                  // m/s: a ship's speed on a straight (journey.ts VMAX)
const PLS_APART = 240, PLS_FIRST = 45, PLS_LAST = 40;   // m of the route: between two scenes, from a leg's start, and to its end
const PLS_SHARE = 0.9;             // of the places there is room for, how many have a scene
const PLS_NEAR = 15;               // m: how far ahead of the ship's rear axle a scene is as it turns
const PLS_IN = 2.02, PLS_IN_KNOT = 1.6;   // m: the middle of a stage in from its deck's edge, and a knot's: walkers go by between it and the shops (crowd.ts)
const PLS_SHOPS = 3.7, PLS_PASS = 0.5, PLS_TRY = 0.5, PLS_KNOT_WIDE = 2.3;   // m: how far in from the deck's edge the shops are behind a stage, for how far on each side of it, the steps it is moved in to find that, and half a knot's width
const PLS_STEP = 2;                // m: how much more room than that there is on each side of a scene, in which walkers step out round a front or in again (crowd.ts)
const PLS_LAMPS = 6;               // m: between the lamps along a scene
const PLS_REACH = 18;              // m: from the middle of a deck to where its cut corners begin to narrow the walkway
const PLS_ALOFT = 70;               // m: from a stop to a scene that is `tall`
const PLS_YARD = 8;                // m: from there to a dock's yard, on the two sides that meet the yard's
const PLS_DOOR = 4.8, PLS_DOOR_AT = -9.5;   // m: how much of the walkway on each side of a stop's door is the crew's, and where the door is from the ship's rear axle
const PLS_SEEN = 95, PLS_GONE = 22;   // m: how far ahead of the ship its cast come out, and how far behind they go
const PLS_STOP_AT = 5, PLS_LEFT_AT = 3;   // s into a stop that its scene begins: at a ramp the cameras are on the crew, so there it is s after the ship leaves
const PLS_ROOM = 6, PLS_BY = 3.5;   // m: the room that a camera standing on a deck has about it, and one that flies by
const PLS_BIG = 1.25;              // how much larger than the crowd a scene's cast is
const PLS_TURN = 18, PLS_BEFORE = 2;   // m: a corner's scene from the middle of its junction, and how far before the bend begins the ship is as it turns
const PLS_VIEW = [13, 4, 2.8];   // m: a corner's camera beyond its scene, from the middle of the street towards it, and over its deck
const PLS_HIDDEN = 0.6;   // how much may stand between that camera and its scene: a lamp post
const PLS_SHOT = [-3.4, 3.4], PLS_FOV = 42;   // s: when that camera has the picture, from the scene's turn
const PLS_CLEAR = DECK_FROM + DECK_CORNER + 5;   // m: from the middle of a junction to the middle of a stage
// A test render's: every scene is this one ("off" draws no scenes and no knots), and what plays is logged.
export const PLS_TEST: { kind: PlsKind | "off" | null; log: ((s: string) => void) | null } = { kind: null, log: null };

// The scenes that leg number `leg` of a visit may have, in the order they are taken. The eight are dealt into two hands of four, which the legs
// have in turn, so no scene of one leg is on the next. Each place on a leg takes the first of its hand that suits it and that no other place has
// taken: the stop first, then the corners, then the straights. A place with none left has no scene.
const plsHand = (seed: number, leg: number): PlsKind[] => {
  const test = PLS_TEST.kind;
  if (test && test !== "off") return [test];
  const mix = (l: readonly PlsKind[], n: number) => { const key = (k: PlsKind) => hash3(PLS_KINDS.indexOf(k), n, 1, seed, 0x5ce); return [...l].sort((a, b) => key(a) - key(b)); }, best = mix(PLS_BEST, 0), fly = mix(PLS_FLY, 1);
  return leg & 1 ? [best[1], ...PLS_QUIET, ...fly.slice(3)] : [best[0], ...fly.slice(0, 3)];
};
// (A stop's comes from further down the hand each time, so the best is at a corner as often as at a stop.)
const plsStopHand = (seed: number, stop: number) => { const H = plsHand(seed, stop), n = ((stop >> 1) + 1) % H.length; return [...H.slice(n), ...H.slice(0, n)].filter((k) => PLS_ASHORE.includes(k) && !PLS_SCENES[k].tall); };
// Whether the side of a block that looks along (ex, ez) has a dock's yard in place of its walkway.
function plsYard(j: Journey, B: CBlock, ex: number, ez: number): boolean {
  const L = siteLayout(j.plan, B.kx, B.kz); if (L.kind !== "dock") return false;
  const q = j.plan.graph.facePt(B.sides[L.side], 30, 0); return (q.x - B.cx) * ex + (q.z - B.cz) * ez > 15;
}
// Whether scene `kind` at (x, z) is one that goes up too near where the ship hovers at a stop, at either end of the route P.
const plsTooTall = (P: Path, kind: PlsKind, x: number, z: number) => !!PLS_SCENES[kind].tall && [0, P.length].some((s) => { const q = P.peek(s, { x: 0, z: 0, h: 0, k: 0 }); return Math.hypot(q.x - x, q.z - z) < PLS_ALOFT; });
// Whether walkers have room to go by between the shops and a stage that reaches from `l` to `r` m along (fx, fz) from (x, z), on the side of block B
// that looks along (ex, ez): no front comes far out there, which they step out round (crowd.ts).
function plsRoom(j: Journey, B: CBlock, ex: number, ez: number, x: number, z: number, fx: number, fz: number, l: number, r: number, least = PLS_SHOPS): boolean {
  const G = j.plan.graph, q = { x: 0, z: 0, h: 0 }, f = B.sides.find((s) => { G.facePt(s, 30, 0, q); return (q.x - B.cx) * ex + (q.z - B.cz) * ez > 15; });
  if (f === undefined) return true;
  const a = G.toFace(f, x + fx * l, z + fz * l)[0], b = G.toFace(f, x + fx * r, z + fz * r)[0];
  return frontAt(j.plan.flown!, f, Math.min(a, b) - PLS_PASS, Math.max(a, b) + PLS_PASS) >= least;
}
// Puts a stage where its whole cast has deck under their feet and walkers can pass behind them: moved along its walkway, from the place it has, to within `lo` to `hi` m of the
// middle of its block along the way (fx, fz). Null where it does not fit, or would move by more than `most`.
function plsFit<T extends PlsPlan>(j: Journey, p: T, fx: number, fz: number, most = 99, lo = -PLS_REACH, hi = PLS_REACH): T | null {
  const B = j.plan.graph.blockNear(p.x, p.z, 5); if (!B || plsYard(j, B, Math.sin(p.h), Math.cos(p.h))) return null;
  if (plsYard(j, B, fx, fz)) hi = Math.min(hi, PLS_YARD); if (plsYard(j, B, -fx, -fz)) lo = Math.max(lo, -PLS_YARD);
  const [a, b] = PLS_SCENES[p.kind].span, on = Math.cos(p.h) * fx - Math.sin(p.h) * fz > 0, l = (on ? a : -b) * p.k, r = (on ? b : -a) * p.k, at = (p.x - B.cx) * fx + (p.z - B.cz) * fz;
  if (hi - lo < r - l) return null;
  const near = Math.min(hi - r, Math.max(lo - l, at)) - at;
  for (let k = 0; k < 2 * (hi - lo) / PLS_TRY; k++) {
    const by = near + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * PLS_TRY, x = p.x + fx * by, z = p.z + fz * by;
    if (Math.abs(by) <= most && at + by + l >= lo - 1e-6 && at + by + r <= hi + 1e-6 && plsRoom(j, B, Math.sin(p.h), Math.cos(p.h), x, z, fx, fz, l - PLS_STEP, r + PLS_STEP)) return { ...p, x, z };
  }
  return null;
}
// How long into the route P a ship is at each metre of it, at the speeds its turns allow (journey.ts): s.
function plsTimes(P: Path): Float32Array {
  const out = new Float32Array(Math.ceil(P.length) + 2);
  for (let i = 1, v = 1, t = 0; i < out.length; i++) { v = Math.max(1, Math.min(PLS_V, P.speedLimit(i, 2.2), Math.sqrt(v * v + 2 * 1.6))); t += 1 / v; out[i] = t; }
  return out;
}
// The scenes at the corners a leg turns: on the deck across the junction, along the street it turns into, which the ship comes towards, slows
// down before and then goes by.
function plsCorners(j: Journey, P: Path, seed: number, leg: number, taken: Set<PlsKind>): PlsPlan[] {
  const G = j.plan.graph, D = j.plan.decks, out: PlsPlan[] = [], p: Pose = { x: 0, z: 0, h: 0, k: 0 }, q: Pose = { x: 0, z: 0, h: 0, k: 0 };
  for (const T of P.turns) {
    if (T.bend || T.s < 25 || T.s > P.length - 30 || out.length > 1) continue;
    P.peek(T.s, p); P.peek(T.s + 30, q);
    const fx = Math.cos(p.h), fz = -Math.sin(p.h), gx = Math.round(Math.cos(q.h)), gz = Math.round(-Math.sin(q.h));
    if (Math.abs(fx * gx + fz * gz) > 0.1) continue;   // (it does not go round a square corner)
    const N = G.nodes.reduce((a, b) => (Math.hypot(b.x - p.x - fx * 12, b.z - p.z - fz * 12) < Math.hypot(a.x - p.x - fx * 12, a.z - p.z - fz * 12) ? b : a));
    const x = N.x + gx * PLS_TURN + fx * (DECK_FROM + PLS_IN), z = N.z + gz * PLS_TURN + fz * (DECK_FROM + PLS_IN), up = D.at(x, z) - P.yAt(T.s);
    if (!G.blockNear(x, z, 5) || up > 3 || up < -7) continue;
    // (Its camera stands over the street beyond it, between the lanes: the scene is to one side, and the ship comes round the corner on the other.)
    const right = gx * -fz + gz * fx > 0, along = PLS_TURN + PLS_VIEW[0], over = right ? PLS_VIEW[1] : -PLS_VIEW[1], cx = N.x + gx * along + fx * over, cz = N.z + gz * along + fz * over, cy = D.at(x, z) + PLS_VIEW[2];
    const mid = right ? 4 : 6, view: PlsView = { x: cx, y: cy, z: cz, lx: N.x + gx * 8 + fx * mid, ly: cy - 1.4, lz: N.z + gz * 8 + fz * mid };
    for (const kind of plsHand(seed, leg)) {
      if (taken.has(kind) || !PLS_ASHORE.includes(kind) || plsTooTall(P, kind, x, z)) continue;
      const p1 = plsFit(j, { view, kind, x, z, y: D.at(x, z) + CURB_H, h: Math.atan2(-fx, -fz), k: PLS_BIG, s: T.s - PLS_BEFORE, seed: Math.floor(hash3(leg, out.length, 5, seed, 0x5ce) * 1e9) }, gx, gz, 8);
      // (Its camera goes along the deck with it.)
      if (p1) { const mx = p1.x - x, mz = p1.z - z; out.push({ ...p1, view: { ...view, x: cx + mx, z: cz + mz, lx: view.lx + mx, lz: view.lz + mz } }); if (!PLS_TEST.kind) taken.add(kind); break; }
    }
  }
  return out;
}
// The place for a stage on the deck to the right of someone at p, `ahead` m on along the street. It is `inn` in from the deck's own edge, however
// far from that they fly: a ship is further out by a tube, and on its way to and from one.
function plsSpot(j: Journey, p: Pose, ahead: number, inn = PLS_IN): { x: number; z: number; deck: number; block: CBlock; mid: number } | null {
  const fx = Math.round(Math.cos(p.h)), fz = Math.round(-Math.sin(p.h)), x = p.x + fx * ahead - fz * 8, z = p.z + fz * ahead + fx * 8, B = j.plan.graph.blockNear(x, z, 5);
  if (!B) return null;
  const mid = (B.cx - x) * fx + (B.cz - z) * fz, e = 30 - DECK_FROM - inn;   // (`mid`: how much further on the block's middle is)
  return { x: B.cx - fx * mid + fz * e, z: B.cz - fz * mid - fx * e, deck: j.plan.decks.blockBase(B.id), block: B, mid };
}
// The scenes a leg of the route passes along its straights: none in a climb or an ambush, or near those at its `corners`.
function plsFlight(j: Journey, P: Path, seed: number, leg: number, corners: readonly PlsPlan[], taken: Set<PlsKind>): PlsPlan[] {
  const C = P.route.climb, A = j.st.ambush, out: PlsPlan[] = [], p: Pose = { x: 0, z: 0, h: 0, k: 0 }, q: Pose = { x: 0, z: 0, h: 0, k: 0 };
  const climbs: { s0: number; s1: number }[] = [];
  for (let c: ClimbOn | undefined = C; c; c = c.then) if (c.s1 > c.s0) climbs.push(c);
  for (let s = Math.max(PLS_FIRST, P.dockOut + 25), n = 0; s < P.length - PLS_LAST; s += 4) {
    if (climbs.some((c) => s > c.s0 - 25 && s < c.s1 + 30) || (A && s > A.s0 - 40 && s < A.s0 + 100) || corners.some((c) => Math.abs(s - c.s) < 60)) continue;
    P.peek(s, p);
    if ([-32, 14].some((d) => Math.cos(p.h - P.peek(s + d, q).h) < 0.995)) continue;
    const fx = Math.cos(p.h), fz = -Math.sin(p.h), kind = plsHand(seed, leg).find((k) => PLS_FLY.includes(k) && !taken.has(k) && !plsTooTall(P, k, p.x, p.z)); if (!kind) continue;
    const air = PLS_AFLOAT(kind), y = P.yAt(s);
    const at = air ? { x: p.x + fx * 22 + fz * 8.5, z: p.z + fz * 22 - fx * 8.5, deck: y } : plsSpot(j, p, PLS_NEAR);
    if (!at) continue;
    const { x, z, deck } = at;
    if (air ? Math.abs(P.overTraffic(s)) <= CLEAR_LANES : Math.abs(deck - y + 1.75) > 3.25) continue;
    const p1: PlsPlan = { kind, x, z, y: air ? y + 0.4 : deck + CURB_H, h: air ? p.h - Math.PI / 2 : Math.atan2(-Math.round(fz), Math.round(fx)) + Math.PI, k: PLS_BIG, s, seed: Math.floor(hash3(leg, n, 3, seed, 0x5ce) * 1e9) }, fit = air ? p1 : plsFit(j, p1, Math.round(fx), Math.round(fz), 3);
    if (!fit) continue;
    if (PLS_TEST.kind || hash3(leg, n, 2, seed, 0x5ce) < PLS_SHARE) { out.push(fit); if (!PLS_TEST.kind) taken.add(kind); }
    n++; s += PLS_APART;
  }
  return out;
}
// The knots of people along the walkways a leg passes at about its own height: two places on each side of a block, some of them empty, and none
// where a scene plays or a crew works (`clear`).
const PLS_PLACES = [-10.5, 9.5], PLS_EMPTY = 0.3, PLS_BELOW = 16, PLS_KNOT_SEEN = 80;
function plsKnots(j: Journey, P: Path, seed: number, clear: readonly { x: number; z: number; r: number }[]): PlsGroup[] {
  const out: PlsGroup[] = [], had = new Set<string>(), p: Pose = { x: 0, z: 0, h: 0, k: 0 };
  for (let s = 0; s <= P.length; s += 6) {
    P.peek(s, p);
    if (Math.max(Math.abs(Math.cos(p.h)), Math.abs(Math.sin(p.h))) < 0.999) continue;   // (in a turn)
    const f = Math.round(p.h / (Math.PI / 2)) & 3, h = f * Math.PI / 2, fx = Math.round(Math.cos(h)), fz = Math.round(-Math.sin(h));   // (along the street, which a ship drifts a little across)
    const at = plsSpot(j, p, 0, PLS_IN_KNOT);
    if (!at || Math.abs(at.deck - P.yAt(s)) > PLS_BELOW) continue;
    const key = `${at.block.id},${f}`;
    if (had.has(key)) continue;
    had.add(key);
    if (plsYard(j, at.block, fz, -fx)) continue;
    PLS_PLACES.forEach((on, i) => {
      const u0 = on + 3 * (hash3(at.block.id, f, i, seed, 0x4e0) - 0.5), u = [0, 2, -2, 4, -4].map((d) => u0 + d).find((v) => plsRoom(j, at.block, fz, -fx, at.x + fx * (at.mid + v), at.z + fz * (at.mid + v), fx, fz, -PLS_KNOT_WIDE, PLS_KNOT_WIDE, PLS_SHOPS + 0.1)); if (u === undefined) return;
      const X = at.x + fx * (at.mid + u), Z = at.z + fz * (at.mid + u), pick = hash3(at.block.id, f, 10 + i, seed, 0x4e0);
      if (Math.abs(u) > PLS_YARD - 2.5 && plsYard(j, at.block, Math.sign(u) * fx, Math.sign(u) * fz)) return;
      if (pick < PLS_EMPTY || plsCorner(j, X, Z, fx, fz) || clear.some((c) => Math.hypot(c.x - X, c.z - Z) < c.r)) return;
      out.push({ kind: "queue", knot: PLS_KNOT_KINDS[Math.floor((pick - PLS_EMPTY) / (1 - PLS_EMPTY) * PLS_KNOT_KINDS.length)], x: X, y: at.deck + CURB_H, z: Z, h: h + Math.PI, k: 1, s, seed: Math.floor(hash3(at.block.id, f, 20 + i, seed, 0x4e0) * 1e9) });
    });
  }
  return out;
}
// Whether a stage at (x, z), on a street that runs (fx, fz), is too near the deck's end.
const plsCorner = (j: Journey, x: number, z: number, fx: number, fz: number) => j.plan.graph.nodes.some((N) => Math.abs((N.x - x) * fx + (N.z - z) * fz) < PLS_CLEAR && Math.abs((N.x - x) * -fz + (N.z - z) * fx) < 30);
// The scene of a stop at the kerb, whose route is P: at its end, or (`left`) the stop it leaves from at its start.
function plsStop(j: Journey, P: Path, seed: number, stop: number, left: boolean): PlsPlan | null {
  const R = P.route, s = left ? 0 : P.length, p = P.peek(s, { x: 0, z: 0, h: 0, k: 0 }), tube = left ? !!R.sideOut : !!R.sideIn;
  if (left ? P.dockOut > 0 : !!R.dock) return null;
  const fx = Math.round(Math.cos(p.h)), fz = Math.round(-Math.sin(p.h)), door = plsSpot(j, p, PLS_DOOR_AT);
  if (!door || Math.abs(door.deck - P.yAt(s)) > 9) return null;
  // (On beyond the door from where it stands, or else short of it: as near to where it is best seen as it fits.)
  for (const kind of plsStopHand(seed, stop)) for (const a of tube ? [6, -19] : [8, -19]) {
    const u = a - PLS_DOOR_AT, d = -door.mid, p1: PlsPlan = { stop, tube, kind, x: door.x + fx * u, z: door.z + fz * u, y: door.deck + CURB_H, h: Math.atan2(-fz, fx) + Math.PI, k: PLS_BIG, s: -1, seed: Math.floor(hash3(stop, 1, 4, seed, 0x5ce) * 1e9) };
    p1.x = door.x + fx * Math.min(u, PLS_REACH - d); p1.z = door.z + fz * Math.min(u, PLS_REACH - d);
    const fit = u > 0 ? plsFit(j, p1, fx, fz, 99, d + PLS_DOOR) : plsFit(j, p1, fx, fz, 99, -PLS_REACH, d - PLS_DOOR);
    if (fit) return fit;
  }
  return null;
}

export class RouteScenes {
  private cam!: THREE.PerspectiveCamera; private room = PLS_BY;
  private stage: PlsStage; private path: Path | null = null; private passes: PlsPlan[] = []; private next: PlsPlan | null = null; private last: PlsPlan | null = null; private times: Float32Array = new Float32Array(1); private knots: PlsGroup[] = []; private said = "";
  private shot: PlsPlan | null = null; private open = false;   // the corner whose camera has the picture, and whether it sees
  constructor(F: Figures) { this.stage = new PlsStage(F); }
  // What plays on the route the ship is on. Answers whether there is one.
  private plan(j: Journey): boolean {
    const st = j.st, P = j.path, dwell = st.mode === "dwell";
    if (!j.plan.flown || !P || PLS_TEST.kind === "off" || !dwell && st.mode !== "drive") return false;
    if (P !== this.path) {
      const seed = j.visit.jobs, n = st.stopsDone - st.city * 1000; this.path = P;
      // (Standing at a stop, it is at the end of the path it came by, or by now at the start of the one it leaves by, which is the next leg's.)
      const leaves = +(dwell && st.s < P.length / 2), leg = n + leaves, taken = new Set<PlsKind>();
      this.next = (st.stops[leaves]?.kind ?? "depart") === "depart" ? null : plsStop(j, P, seed, leg, false); this.last = leg > 0 ? plsStop(j, P, seed, leg - 1, true) : null;
      if (this.next && !PLS_TEST.kind) taken.add(this.next.kind);
      const corners = plsCorners(j, P, seed, leg, taken); this.times = plsTimes(P); this.passes = [...corners, ...plsFlight(j, P, seed, leg, corners, taken)];
      const at = (q: number, a: number) => { const p = P.peek(q, { x: 0, z: 0, h: 0, k: 0 }); return { x: p.x + Math.cos(p.h) * a, z: p.z - Math.sin(p.h) * a, r: 11 }; };   // (about a stop's door)
      this.knots = plsKnots(j, P, seed, [...[...this.passes, this.next, this.last].flatMap((p) => (p ? [{ x: p.x, z: p.z, r: 10 }] : [])), at(P.length, -9), ...(leg > 0 ? [at(0, -9)] : [])]);
      if (PLS_TEST.log) for (const p of [...this.passes, this.next, this.last]) if (p) PLS_TEST.log(`scene ${p.kind} ${p.s < 0 ? "at the stop" : `at ${p.s.toFixed(0)} of ${P.length.toFixed(0)} m, about ${(this.time(p.s) - this.time(st.s)).toFixed(0)} s on`}`);
    }
    return true;
  }
  // Whether a corner's camera has the picture, or had it or will within `by` seconds: the director makes no cut of its own then.
  filming(j: Journey, by: number): boolean {
    if (!this.plan(j) || j.st.mode !== "drive") return false;
    const t = this.time(j.st.s - (1 - j.alpha) * j.lastStep);
    return this.passes.some((p) => p.view && t - this.time(p.s) > PLS_SHOT[0] - by && t - this.time(p.s) < PLS_SHOT[1] + by);
  }
  // The camera at a corner's scene, in place of the director's while it plays (longday.ts, as an ambush's), where nothing stands in its way. Whether it does.
  camera(j: Journey, cam: THREE.PerspectiveCamera): boolean {
    if (!this.plan(j) || j.st.mode !== "drive" || j.st.ambush) return false;
    const s = j.st.s - (1 - j.alpha) * j.lastStep;
    for (const p of this.passes) {
      const V = p.view, t = this.time(s) - this.time(p.s);
      if (!V || t < PLS_SHOT[0] || t > PLS_SHOT[1]) { if (this.shot === p) this.shot = null; continue; }
      if (this.shot !== p) { this.shot = p; const at = new THREE.Vector3(V.x, V.y, V.z), on = new THREE.Vector3(p.x, p.y + 1.5, p.z); this.open = OCCLUSION.clearance(at, 1) >= 1 && OCCLUSION.blocked(at, on, [], 3) < PLS_HIDDEN; PLS_TEST.log?.(`scene ${p.kind} camera ${this.open ? "clear" : "blocked"} ${OCCLUSION.clearance(at, 1).toFixed(1)} ${OCCLUSION.blocked(at, on, [], 3).toFixed(2)}`); }
      if (!this.open) return false;
      const x = V.lx - V.x, y = V.ly - V.y, z = V.lz - V.z;
      cam.position.set(V.x, V.y, V.z); cam.rotation.set(Math.atan2(y, Math.hypot(x, z)), Math.atan2(-x, -z), 0, "YXZ");
      cam.fov = PLS_FOV; cam.near = 0.5; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      return true;
    }
    return false;
  }
  // Each scene there is as the journey stands now, with how far into it that is.
  private playing(j: Journey, f: (p: PlsPlan, t: number) => void) {
    if (!this.plan(j)) return;
    const st = j.st, P = j.path!, dwell = st.mode === "dwell", s = st.s - (1 - j.alpha) * j.lastStep, now = st.modeTime - (1 - j.alpha) * SIM_DT;
    if (!dwell) for (const p of this.passes) if (s > p.s - PLS_SEEN && s < p.s + PLS_GONE) f(p, PLS_SCENES[p.kind].turn + this.time(s) - this.time(p.s));
    const here = dwell ? (st.s < P.length / 2 ? this.last : this.next) : null;
    if (here) f(here, here.tube ? now - PLS_STOP_AT : -1);
    if (!dwell && this.next && P.length - s < PLS_SEEN) f(this.next, -1);
    if (!dwell && this.last && s < PLS_GONE + 40) f(this.last, this.last.tube ? 99 : now - PLS_LEFT_AT);
  }
  // Sets the scenes' own light after dark: a row of lamps along each, over the heads of its cast. (Before the lamps are lit, atmosphere.ts
  // updateLampLights, which comes before the people are drawn.)
  lamps(j: Journey) {
    SCENE_LAMPS.length = 0;
    this.playing(j, (p) => {
      const S = PLS_SCENES[p.kind], [a, b] = S.span, n = Math.ceil((b - a) * p.k / PLS_LAMPS);
      for (let i = 0; i < n; i++) { const q = this.stage.set(p).at(a + (b - a) * (i + 0.5) / n, 0, 0.4); SCENE_LAMPS.push(q[0], p.y + (S.tall || p.kind === "tower" ? 9 : 5), q[2]); }
    });
  }
  // Draw what plays as the journey stands now. `stands`: the camera is one that stands on a deck. (After the crowd, whose own vignettes are off in a flown town.)
  draw(j: Journey, cam: THREE.PerspectiveCamera, stands = false) {
    this.cam = cam;
    if (!this.plan(j)) return;
    const F = this.stage.F, T = plNow();
    this.room = stands ? PLS_ROOM : PLS_BY;
    F.begin(); F.drape = null;
    this.playing(j, (p, t) => this.play(p, t, T));
    const X = j.pose.x, Z = j.pose.z;
    for (const p of this.knots) if (!this.crowded(p) && Math.hypot(p.x - X, p.z - Z) < PLS_KNOT_SEEN && F.room(200)) PLS_KNOTS[p.knot](this.stage.set(p), T + p.seed % 100);
    F.end_();
  }
  private time(s: number) { const A = this.times, i = Math.min(A.length - 2, Math.max(0, Math.floor(s))); return plsMix(A[i], A[i + 1], pls01(s - i)); }
  // Whether a camera would be among them: whoever stands there is away while it is.
  private crowded(p: PlsPlan) { const c = this.cam.position; return Math.abs(c.y - p.y - 1.5) < 2.5 && Math.hypot(c.x - p.x, c.z - p.z) < this.room; }
  private play(p: PlsPlan, t: number, T: number) {
    if (this.crowded(p)) return;
    PLS_SCENES[p.kind].play(this.stage.set(p), t, T);
    if (!PLS_TEST.log || t < 0 || t > PLS_SCENES[p.kind].len) return;
    // (For a test render: each half second, where in the picture it is, -1 to 1 across and up, and how many pixels a person is tall.)
    const k = `${p.kind} ${Math.floor(t * 2) / 2}`, v = new THREE.Vector3(p.x, p.y + 1.2, p.z), d = v.distanceTo(this.cam.position), e = v.project(this.cam);
    if (k !== this.said) { this.said = k; PLS_TEST.log(`scene ${k} s in, at ${e.z < 1 ? `${e.x.toFixed(2)}, ${e.y.toFixed(2)}` : "the back"}, ${(1.75 * p.k * 64 / d / Math.tan(this.cam.fov * Math.PI / 360)).toFixed(0)} px, ${this.stage.F.mesh.count} boxes`); }
  }
}
