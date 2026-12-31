// The strange residents of the surreal town, who walk its pavements among the crowd: a hat with no head, a man who is a hole into the
// sky, a man whose umbrella rains inside, a couple with covered heads, and a man who carries his own front door. Each is a street
// vignette (vignettes.ts Kind) and only one of each is about at a time, so no two alike are ever near each other. None of them takes
// any notice of anything. What stands or happens at a place is in surreal-life-scenes.ts, and SURREAL_VIG there holds both.
//
// A **stroller** walks along a block side in legs. A leg is a whole number of steps, begun and ended with the feet together, and
// where the block side ends or something stands in the way the stroller turns round on the spot and goes back.
import { CURB_H } from "../grid.ts";
import type { V3 } from "../bodies.ts";
import type { Figures } from "../figure.ts";
import { SIM_DT } from "../sim.ts";
import type { Ctx, DrawCtx, Kind, Vig, Vignettes } from "../vignettes.ts";
import { cityPavement } from "../cityprobes.ts";
import { clamp01, frameOf, P, sideFace, sideOk, spanOf, nk, kerbOf } from "../vignettekit.ts";
import { SURREAL_BIG, SURREAL_STRIDE, surrealEase, surrealFigure, surrealMan, surrealPoint, surrealPose, surrealStand, surrealTurn, surrealWalk, surrealWoman } from "./surreal-folk.ts";
import type { SurrealLook, SurrealPose } from "./surreal-folk.ts";
import type { SurrealShape } from "./surreal-shapes.ts";
import { SURREAL_PAINT } from "./surreal-paint.ts";

const SUL_INK = SURREAL_PAINT;
export const surrealTown = (c: Ctx) => (c.plan.style.theme?.id as string | undefined) === "surreal";
const SUL_TURN = 1.1;   // s: a turn on the spot
const SUL_LANE = -0.85;   // where strollers walk, across the pavement (vignettekit.ts P)

// ---- a scene's own frame --------------------------------------------------------------------------
// A place on a block side to draw at: x runs along the pavement, z towards the buildings and y up from the pavement, all in metres
// from the point `a` along and `n` across.
export class SurrealStage {
  yaw = 0; private ox = 0; private oz = 0; private c = 1; private s = 0;
  constructor(readonly F: Figures, v: Vig, a = v.a, n = v.n) { const f = frameOf(v.bx, v.bz, v.side, a); [this.ox, this.oz] = P(f, a, n); this.yaw = f.h0; this.c = Math.cos(f.h0); this.s = Math.sin(f.h0); }
  at(x: number, y: number, z: number): V3 { return [this.ox + this.c * x + this.s * z, CURB_H + y, this.oz - this.s * x + this.c * z]; }
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, yaw = 0, pitch = 0, roll = 0) { const p = this.at(x, y, z); this.F.box(p[0], p[1], p[2], sx, sy, sz, this.yaw + yaw, pitch, color, roll); }
  hole(x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0, pitch = 0, roll = 0) { const p = this.at(x, y, z); this.F.surreal("sky", p[0], p[1], p[2], sx, sy, sz, this.yaw + yaw, pitch, 0, roll); }
  glow(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, yaw = 0) { const p = this.at(x, y, z); this.F.glow(p[0], p[1], p[2], sx, sy, sz, this.yaw + yaw, color); }
  bar(a: V3, b: V3, w: number, color: number) { const p = this.at(...a), q = this.at(...b); this.F.seg(...p, ...q, w, color); }
  shape(kind: SurrealShape, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, yaw = 0, pitch = 0, roll = 0, bright = 1) { const p = this.at(x, y, z); this.F.surreal(kind, p[0], p[1], p[2], sx, sy, sz, this.yaw + yaw, pitch, color, roll, bright); }
  // Somebody at (x, z) facing `yaw` from the way of x: on their feet, sitting, walking or turning (surreal-folk.ts).
  who(pose: (x: number, y: number, z: number, yaw: number) => void, x: number, y: number, z: number, yaw: number) { const p = this.at(x, y, z); pose(p[0], p[1], p[2], this.yaw + yaw); }
}
// How dark it is, 0 to 1, by the hour. A cloud is a noon cloud and stays white, so after dark it is drawn brighter than the light on it.
export const surrealDark = (D: DrawCtx) => 1 - surrealEase((D.hour - 5.8) / 1.2) * surrealEase((20 - D.hour) / 1.2);
export const surrealBright = (D: DrawCtx) => 1.25 + 3 * surrealDark(D);

// ---- the lone doorway ------------------------------------------------------------------------------
// A door frame about (x, z), across the way of x: `W` and `H` its opening, `open` how far its leaf stands open (rad, towards +x, or -x under 0).
export function surrealDoorway(S: SurrealStage, x: number, y: number, z: number, W: number, H: number, open: number, yaw = 0, leaf = true) {
  const J = 0.13, c = Math.cos(yaw), s = Math.sin(yaw), at = (f: number, r: number): [number, number] => [x + c * f + s * r, z - s * f + c * r];
  const put = (f: number, h: number, r: number, d: number, t: number, w: number, ink: number) => { const [px, pz] = at(f, r); S.box(px, y + h, pz, d, t, w, ink, yaw); };
  for (const k of [-1, 1]) put(0, H / 2, k * (W + J) / 2, 0.2, H, J, SUL_INK.chalk);
  put(0, H + 0.08, 0, 0.2, 0.16, W + 2 * J, SUL_INK.chalk); put(0, H + 0.2, 0, 0.3, 0.07, W + 2 * J + 0.12, SUL_INK.chalk); put(0, 0.03, 0, 0.26, 0.06, W, SUL_INK.kerb);
  if (!leaf) return;
  // (It is hung on the side towards the houses. Its panels are raised on both faces.)
  const w = W - 0.04, [hx, hz] = at(0, W / 2 - 0.02), a = yaw + open, ca = Math.cos(a), sa = Math.sin(a), slab = (r: number, h: number, d: number, t: number, wide: number, ink: number) => S.box(hx - sa * r, y + h, hz - ca * r, d, t, wide, ink, a);
  slab(w / 2, H / 2 + 0.04, 0.07, H - 0.1, w, SUL_INK.door);
  for (const r of [0.27, 0.73]) for (const [h, t] of [[0.27, 0.32], [0.7, 0.4]]) slab(w * r, H * h, 0.1, H * t, w * 0.32, SUL_INK.panel);
  slab(w * 0.92, H * 0.47, 0.2, 0.08, 0.08, SUL_INK.brass);
}

// ---- walking ---------------------------------------------------------------------------------------
const sulPose = surrealPose(), sulStride = SURREAL_STRIDE * SURREAL_BIG;
// A stroller's state: `st` holds what they are doing and which way (the way times 1 for walking and 2 for turning, and for the door's man more),
// how far along they are, how long they have been doing it (s), how far the leg has gone (m) and where it ends (m). `c` begins with the
// stretch they keep to.
const sulWay = (v: number) => (v < 0 ? -1 : 1);
// The stretch of the pavement round `a` that is clear of furniture from n0 to n1 across.
function sulStretch(v: Vig, c: Ctx, a: number, n0: number, n1: number): [number, number] {
  const G = c.plan.graph, f = sideFace(G, v.bx, v.bz, v.side), sp = spanOf(v.bx, v.bz, v.side), k = kerbOf(f); let lo = sp.a0 + 1.5, hi = sp.a1 - 1.5;
  for (const o of cityPavement(c.probes, c.plan, v.bx, v.bz)) { const [oa, on] = G.toFace(f, o.x, o.z), n = nk(on, k); if (n + o.r < n0 || n - o.r > n1 || oa < sp.a0 - 1 || oa > sp.a1 + 1) continue; if (oa <= a) lo = Math.max(lo, oa + o.r); else hi = Math.min(hi, oa - o.r); }
  return [lo, hi];
}
// Whether anything else on the pavement takes up the stretch between two distances ahead of a stroller.
const sulTaken = (v: Vig, V: Vignettes, way: number, from: number, to: number, n0: number, n1: number) => V.clashes(v.bx, v.bz, v.side, v.st[1] + (way > 0 ? from : -to), v.st[1] + (way > 0 ? to : -from), n0, n1);
interface SulStroll { half: number; n0: number; n1: number; pace: number }   // how long they are, either way of their middle, and what they take up across (m); m/s
function sulPlace(v: Vig, c: Ctx, r: () => number, V: Vignettes, W: SulStroll, n = SUL_LANE) {
  if (!sideOk(c, v.bx, v.bz, v.side)) return false;
  const sp = spanOf(v.bx, v.bz, v.side); if (sp.a1 - sp.a0 < 14) return false;
  v.a = sp.a0 + 4 + r() * (sp.a1 - sp.a0 - 8); v.n = n;
  const [lo, hi] = sulStretch(v, c, v.a, W.n0, W.n1); if (hi - lo < 9 || v.a - lo < W.half + 0.5 || hi - v.a < W.half + 0.5 || V.clashes(v.bx, v.bz, v.side, v.a - W.half - 3.5, v.a + W.half + 3.5, W.n0, W.n1)) return false;
  v.c = [lo, hi]; v.st = [hi - v.a > v.a - lo ? 1 : -1, v.a, 0, 0, 1e9]; v.pst = v.st.slice(); return true;
}
// Whether a leg must end: the stretch does within the two steps that it takes to stop, or something is in the way within four, since it may be
// another stroller on their way here.
const sulMustTurn = (v: Vig, c: Ctx, V: Vignettes, W: SulStroll, way: number, more = 0) => { const stop = 2 * sulStride + W.half + 0.4 + more; return (way > 0 ? v.c[1] - v.st[1] : v.st[1] - v.c[0]) < stop || sulTaken(v, V, way, W.half + 0.1, stop + 2 * sulStride, W.n0, W.n1) || sulBarred(v, c, W, way, stop); };
// Whether what the truck keeps people clear of (life.ts) lies across the pavement less than `stop` ahead. (With its middle nearer than that they could not stop short of it, and walk on out of it.)
function sulBarred(v: Vig, c: Ctx, W: SulStroll, way: number, stop: number) {
  const G = c.plan.graph, f = sideFace(G, v.bx, v.bz, v.side), k = kerbOf(f);
  return c.truck.some((o) => { const [oa, on] = G.toFace(f, o.x, o.z), n = nk(on, k), d = way * (oa - v.st[1]); return d > stop && d < stop + o.r && n + o.r > W.n0 && n - o.r < W.n1; });
}
function sulStep(v: Vig, c: Ctx, V: Vignettes, W: SulStroll) {
  const s = v.st, way = sulWay(s[0]); s[2] += SIM_DT;
  if (Math.abs(s[0]) === 2) { if (s[2] >= SUL_TURN) { s[0] = -way; s[2] = s[3] = 0; s[4] = 1e9; } }
  else {
    if (s[4] === 1e9 && sulMustTurn(v, c, V, W, way)) s[4] = (Math.floor(s[3] / sulStride) + 2) * sulStride;
    const go = Math.min(W.pace * SIM_DT, s[4] - s[3]); s[3] += go; s[1] += way * go;
    if (s[3] >= s[4] - 1e-6) { s[0] = 2 * way; s[2] = 0; }
  }
  v.a = s[1];
}
// Poses a stroller, `off` to their right of the middle of the way, and gives their stage.
function sulStroller(v: Vig, F: Figures, D: DrawCtx, p: SurrealPose, off = 0, swing = 0.42): SurrealStage {
  const s = D.st, way = sulWay(s[0]), S = new SurrealStage(F, v, s[1]), yaw = way > 0 ? 0 : Math.PI, B = SURREAL_BIG;
  // (A pair turns as one about the middle between them.)
  const u = Math.abs(s[0]) === 2 ? clamp01(s[2] / SUL_TURN) : 0, face = yaw + way * Math.PI * surrealEase(u), x = Math.sin(face) * off, z = Math.cos(face) * off;
  if (Math.abs(s[0]) === 2) S.who((px, py, pz, q) => surrealTurn(p, px, py, pz, q, B, u, way * Math.PI), x, 0, z, yaw);
  else S.who((px, py, pz, q) => surrealWalk(p, px, py, pz, q, B, s[3], { from: 0, to: s[4], swing }), x, 0, z, yaw);
  return S;
}
const sulFoot = (W: SulStroll) => (v: Vig): [number, number, number, number] => [v.st[1] - W.half, v.st[1] + W.half, W.n0, W.n1];
const sulLikely = (w: number) => (d: string, c: Ctx) => (surrealTown(c) ? (d === "industrial" ? 0.3 : 1) * w : 0);

const SUL_ONE: SulStroll = { half: 0.65, n0: -1.35, n1: -0.4, pace: 1.05 }, SUL_RAIN: SulStroll = { half: 1.05, n0: -2, n1: -0.1, pace: 0.95 }, SUL_PAIR: SulStroll = { half: 0.8, n0: -1.6, n1: -0.1, pace: 0.95 };
const sulOne = (look: SurrealLook, w: number): Kind => ({
  w: sulLikely(w), trigger: 0, place: (v, c, r, V) => sulPlace(v, c, r, V, SUL_ONE), step: (v, c, V) => sulStep(v, c, V, SUL_ONE), foot: sulFoot(SUL_ONE),
  draw(v, F, _t, D) { const p = sulPose; sulStroller(v, F, D, p); if (look.carry) { const h = p.hands[1]; h[0] = h[0] * 0.45 + 0.03; h[1] = 0.84; } surrealFigure(F, p, look); },
});
const SUL_RAINED = surrealMan(0x4a4038), SUL_HE = surrealMan(0x1c1e24, { head: "cloth" }), SUL_SHE = surrealWoman(0x5a2a28, { head: "cloth" }), SUL_DOORMAN = surrealMan(0x26303a);

// ---- the man who carries his front door ------------------------------------------------------------------
// He walks with it at the side where the street is, sets it down before him, opens it, goes through, shuts it behind him and takes it up again.
// `st[0]` counts what he does: 1 walks, 2 turns, 3 sets it down, 4 opens it, 5 goes through, 6 shuts it and 7 takes it up.
const SUL_DOOR: SulStroll = { half: 2.2, n0: -2.3, n1: -0.1, pace: 1.05 }, SUL_REACH = 0.86, SUL_THROUGH = 3 * sulStride, SUL_WALK = 6 * sulStride;   // m: from him to the door in his hands; the walk through it; the walk between two doors
const SUL_BEATS = [0, 0, SUL_TURN, 1.3, 0.9, 0, 0.6, 1.4];   // s: how long each lasts, or 0 where a walk's length says
function sulDoorStep(v: Vig, c: Ctx, V: Vignettes) {
  const s = v.st, way = sulWay(s[0]), k = Math.abs(s[0]), to = (n: number, w = way) => { s[0] = w * n; s[2] = s[3] = 0; s[4] = n === 5 ? SUL_THROUGH : SUL_WALK; }; s[2] += SIM_DT;
  if (k === 1 || k === 5) {
    const go = Math.min((k === 5 ? 0.85 : SUL_DOOR.pace) * SIM_DT, s[4] - s[3]); s[3] += go; s[1] += way * go;
    if (k === 1 && s[4] === SUL_WALK && sulMustTurn(v, c, V, SUL_DOOR, way)) s[4] = Math.min(SUL_WALK - 1e-4, (Math.floor(s[3] / sulStride) + 2) * sulStride);
    // (Only where there is room to go through it and on. Else he turns round.)
    if (s[3] >= s[4] - 1e-6) to(k === 5 ? 6 : s[4] === SUL_WALK && !sulMustTurn(v, c, V, SUL_DOOR, way, SUL_THROUGH) ? 3 : 2);
  } else if (s[2] >= SUL_BEATS[k]) to(k === 2 ? 1 : k === 7 ? 1 : k + 1, k === 2 ? -way : way);
  v.a = s[1];
}
function sulDoorDraw(v: Vig, F: Figures, D: DrawCtx) {
  const s = D.st, way = sulWay(s[0]), k = Math.abs(s[0]), S = new SurrealStage(F, v, s[1]), yaw = way > 0 ? 0 : Math.PI, B = SURREAL_BIG, p = sulPose, u = s[2];
  if (k === 2) S.who((x, y, z, q) => surrealTurn(p, x, y, z, q, B, clamp01(u / SUL_TURN), way * Math.PI), 0, 0, 0, yaw);
  else if (k === 1 || k === 5) S.who((x, y, z, q) => surrealWalk(p, x, y, z, q, B, s[3], { from: 0, to: s[4], swing: k === 1 ? 0.1 : 0.3 }), 0, 0, 0, yaw);
  else { S.who((x, y, z, q) => surrealStand(p, x, y, z, q, B), 0, 0, 0, yaw); for (const i of [0, 1] as const) p.feet[i][2] = (i ? 1 : -1) * 0.085; p.lean = 0.03; }
  // Where the door is about him, from straight ahead towards the street: at his side, before him, or behind him once he is through. `held` is how firmly he has it.
  const street = way > 0 ? Math.PI / 2 : -Math.PI / 2, side = 0.74, carry = k <= 2, e = surrealEase(k === 3 ? u / 0.95 : k === 7 ? (u - 0.2) / 0.95 : 0);
  const round = carry ? street : k === 3 ? street * (1 - e) : k === 7 ? Math.sign(street) * (Math.PI - Math.PI / 2 * e) : 0;
  const held = carry ? 1 : k === 3 ? 1 - surrealEase((u - 0.95) / 0.3) : k === 7 ? surrealEase((u - 0.1) / 0.4) : 0, high = carry ? 0.12 : 0.12 * (k === 3 ? 1 - surrealEase((u - 0.6) / 0.4) : k === 7 ? surrealEase((u - 0.2) / 0.4) : 0);
  const half = SUL_THROUGH / 2, r = k === 3 ? side + (half - side) * e : k === 7 ? half + (side - half) * e : side;
  // (In the frame of the pavement, where the street is towards -z. While he turns, the door stays on the street's side.)
  const a = k === 2 ? Math.PI / 2 : yaw + round, at = k === 4 ? way * half : k === 5 ? way * (half - s[3]) : k === 6 ? -way * half : 0, x = at || Math.cos(a) * r, z = at ? 0 : -Math.sin(a) * r;
  const open = (k === 4 ? surrealEase(u / SUL_BEATS[4]) : k === 5 ? 1 : k === 6 ? 1 - surrealEase(u / SUL_BEATS[6]) : 0) * 1.75 * way, turned = at ? 0 : way > 0 ? a : a - Math.PI;
  surrealDoorway(S, x, high, z, 1.12, 2.35, open, k === 2 ? Math.PI / 2 : turned);
  // His hands are on the frame's two sides while he has it, and one is on the leaf as it opens.
  const mine = k === 2 ? Math.PI / 2 - (p.yaw - S.yaw) : round;
  if (held > 0) for (const i of [0, 1] as const) { const b = mine - (i ? 1 : -1) * 0.7, h = p.hands[i], q = (r - 0.12) / B; for (const [j, w] of [[0, Math.cos(b) * q], [1, 1.02], [2, -Math.sin(b) * q]] as const) h[j] += (w - h[j]) * held; }
  const push = k === 4 ? surrealEase(u / 0.35) : k === 5 ? 1 - surrealEase(u / 0.6) : 0; if (push > 0) { const h = p.hands[1]; for (const [j, w] of [[0, 0.46], [1, 1.08], [2, 0.2]] as const) h[j] += (w - h[j]) * push; }
  surrealFigure(F, p, SUL_DOORMAN);
}

export type SurrealWalkVK = "hatAlone" | "skyMan" | "rainInside" | "veiled" | "doorCarrier";
export const SURREAL_WALKERS: Record<SurrealWalkVK, Kind> = {
  // A coat, a collar and a briefcase go by, and the bowler over them has no head in it.
  hatAlone: sulOne(surrealMan(0x6a645a, { head: "none", carry: "case" }), 2.6),
  // A man in a bowler who is a hole into the noon sky.
  skyMan: sulOne(surrealMan(0, { sky: true }), 2.6),
  // It rains under his umbrella and nowhere else, whatever the weather. Now and then he puts out a hand to feel whether it has stopped outside.
  rainInside: {
    w: sulLikely(2.6), trigger: 0, place: (v, c, r, V) => sulPlace(v, c, r, V, SUL_RAIN, -1.08), step: (v, c, V) => sulStep(v, c, V, SUL_RAIN), foot: sulFoot(SUL_RAIN),
    draw(v, F, t, D) {
      const p = sulPose; sulStroller(v, F, D, p, 0, 0.3); const u = t % 12, out = surrealEase((u - 6) / 0.7) * surrealEase((9.4 - u) / 0.8), h = p.hands[1], R = 0.8, rim = 2.3;
      p.hands[0][0] = 0.2; p.hands[0][1] = 1.16; p.hands[0][2] = -0.12; for (const [j, w] of [[0, 0.3], [1, 1.2], [2, 0.5]] as const) h[j] += (w - h[j]) * out;
      surrealFigure(F, p, SUL_RAINED); const g = F.handL, at = surrealPoint(p, 0.06, 0, -0.02);
      F.seg(g[0], g[1] - 0.1, g[2], at[0], at[1] + rim + 0.28, at[2], 0.035, 0x17181b); F.surreal("canopy", at[0], at[1] + rim, at[2], R, 1.25, R, p.yaw, 0, 0x2c2f36);
      for (let i = 0; i < 26; i++) { const k = i * 2.39996, q = R * 0.86 * Math.sqrt((i + 0.5) / 26), f = (t * 2.6 + i * 0.618) % 1; F.box(at[0] + Math.cos(k) * q, at[1] + rim * (1 - f), at[2] + Math.sin(k) * q, 0.022, 0.2, 0.022, 0, 0, 0xaab4ba); }
    },
  },
  // A man and a woman arm in arm, a cloth over the head of each.
  veiled: {
    w: sulLikely(2.6), trigger: 0, place: (v, c, r, V) => sulPlace(v, c, r, V, SUL_PAIR), step: (v, c, V) => sulStep(v, c, V, SUL_PAIR), foot: sulFoot(SUL_PAIR),
    draw(v, F, _t, D) { for (const k of [1, -1]) { const p = sulPose; sulStroller(v, F, D, p, -k * 0.33, 0.3); const h = p.hands[k > 0 ? 1 : 0]; h[0] = 0.24; h[1] = 1.06; h[2] = k * (k > 0 ? 0.16 : 0.4); p.twist = 0; surrealFigure(F, p, k > 0 ? SUL_HE : SUL_SHE); } },
  },
  doorCarrier: {
    w: sulLikely(2.6), trigger: 0, step: (v, c, V) => sulDoorStep(v, c, V), foot: sulFoot(SUL_DOOR), draw: (v, F, _t, D) => sulDoorDraw(v, F, D),
    place(v, c, r, V) { if (!sulPlace(v, c, r, V, SUL_DOOR, -0.9)) return false; v.st[4] = SUL_WALK; v.pst = v.st.slice(); return true; },
  },
};
