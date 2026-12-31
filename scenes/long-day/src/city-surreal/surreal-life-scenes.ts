// What stands or happens beside the surreal town's streets, one street vignette (vignettes.ts Kind) for each. Only one of a kind is
// about at a time, so no two alike are near each other. SURREAL_VIG at the end holds these and the strange residents (surreal-life.ts).
//
// Each scene but the few in the air takes up one side of the pavement, by the kerb or by the houses, and leaves the crowd a way
// past on the other (`foot`). Their people's feet are on the ground, on a stair or on a post. All of a scene follows from its own
// clock, except for the hour of day, so it is the same after a seek.
import type { V3 } from "../bodies.ts";
import { cityPavement, PK } from "../cityprobes.ts";
import type { District } from "../cityplan.ts";
import type { Figures } from "../figure.ts";
import type { Ctx, DrawCtx, Kind, Vig, Vignettes } from "../vignettes.ts";
import { clamp01, doorN, frameOf, freeSpot, furniture, kerbOf, nk, sideFace, wet } from "../vignettekit.ts";
import { SURREAL_BIG, SURREAL_GREEN, SURREAL_STRIDE, surrealAir, surrealEase, surrealFigure, surrealMan, surrealPose, surrealStand, surrealTurn, surrealWalk, surrealWoman } from "./surreal-folk.ts";
import type { SurrealLook } from "./surreal-folk.ts";
import { SURREAL_WALKERS, SurrealStage, surrealBright, surrealDark, surrealDoorway, surrealTown } from "./surreal-life.ts";
import type { SurrealWalkVK } from "./surreal-life.ts";
import { SURREAL_PAINT, SURREAL_LAMP } from "./surreal-street.ts";

const SLS = SURREAL_PAINT, SLS_TAU = Math.PI * 2, SLS_WHITE = 0xf4f5f2, slsPose = surrealPose(), slsMod = (v: number, n: number) => ((v % n) + n) % n;
// How likely a scene is in each district. A works street has fewer of them.
const slsLikely = (w: number, dry = false) => (d: District, c: Ctx) => (surrealTown(c) && !(dry && wet(c)) ? (d === "industrial" ? 0.3 : 1) * w : 0);
// Whether a street has a line or a road over it, where nothing can hang in the air.
const slsRoofed = (v: Vig, c: Ctx) => { const G = c.plan.graph, f = sideFace(G, v.bx, v.bz, v.side), g = f < 0 ? null : G.streets[f >> 1].tags; return !g || !!(g.elevated || g.freeway || g.monorail || g.cable); };
interface SlsPlot { len: number; n0: number; n1: number; air?: boolean }   // m along; what it takes up across (vignettekit.ts P); whether it needs the air over it
const SLS_KERB = [-2.9, -1.3], SLS_HOUSE = [-1.55, -0.05];
// Whether a stretch of pavement `len` long about `a` is straight, as a scene of any length is.
const slsStraight = (v: Vig, a: number, len: number) => len < 1.5 || Math.abs(Math.sin(frameOf(v.bx, v.bz, v.side, a - len / 2).h0 - frameOf(v.bx, v.bz, v.side, a + len / 2).h0)) < 0.03;
const SLS_APART = 3;   // m: the least from one scene to the next along the same strip, so that a stroller on the way there has room to stop
// A scene on a plot of its own, with `draw` on a stage at the plot's middle.
function slsScene(w: number, plot: SlsPlot, draw: (S: SurrealStage, F: Figures, t: number, D: DrawCtx, v: Vig) => void, dry = false): Kind {
  return {
    w: slsLikely(w, dry), trigger: 0, foot: (v) => [v.a - plot.len / 2, v.a + plot.len / 2, plot.n0, plot.n1], draw: (v, F, t, D) => draw(new SurrealStage(F, v), F, t, D, v),
    place(v, c, r, V) { if (plot.air && slsRoofed(v, c)) return false; const a = freeSpot(V, c, v.bx, v.bz, v.side, plot.len, plot.n0, plot.n1, r); if (a === null || !slsStraight(v, a, plot.len) || V.clashes(v.bx, v.bz, v.side, a - plot.len / 2 - SLS_APART, a + plot.len / 2 + SLS_APART, plot.n0, plot.n1)) return false; v.a = a; v.n = (plot.n0 + plot.n1) / 2; v.c = [r()]; return true; },
  };
}
// A scene at a lamp post.
function slsAtLamp(v: Vig, c: Ctx, r: () => number, V: Vignettes, clear: number) { const l = furniture(c, v.bx, v.bz, v.side, PK.lamp, V, clear); if (!l.length) return false; const [a, n] = l[Math.floor(r() * l.length)]; v.a = a; v.n = doorN(v, n); v.c = [r()]; return true; }

// Whether the pavement from n0 to n1 across, along from the lamp post at a scene by a0 to a1, has nothing else on it.
function slsClear(v: Vig, c: Ctx, V: Vignettes, a0: number, a1: number, n0: number, n1: number) {
  const G = c.plan.graph, f = sideFace(G, v.bx, v.bz, v.side), k = kerbOf(f);
  return !V.clashes(v.bx, v.bz, v.side, v.a + a0 - SLS_APART, v.a + a1 + SLS_APART, n0, n1) && cityPavement(c.probes, c.plan, v.bx, v.bz).every((o) => { const [a, on] = G.toFace(f, o.x, o.z), n = nk(on, k); return Math.hypot(a - v.a, n - v.n) < 0.3 || a + o.r < v.a + a0 || a - o.r > v.a + a1 || n + o.r < n0 || n - o.r > n1; });
}

// A cloud of puffs about (x, y, z), each [x, y, z, radius], by default one about 1.6 m long.
const SLS_CLOUD = [[0, 0, 0, 0.62], [0.55, -0.05, 0.1, 0.48], [-0.55, -0.02, -0.08, 0.5], [0.22, 0.38, -0.1, 0.46], [-0.28, 0.36, 0.1, 0.42], [0.95, -0.12, -0.05, 0.32], [-0.95, -0.12, 0.05, 0.34], [0.1, -0.1, 0.4, 0.4], [-0.1, -0.1, -0.4, 0.4]];
function slsCloud(S: SurrealStage, x: number, y: number, z: number, k: number, D: DrawCtx, puffs = SLS_CLOUD) { const b = surrealBright(D); for (const [a, h, c, r] of puffs) S.shape("puff", x + a * k, y + h * k, z + c * k, r * k, r * k * 0.92, r * k, SLS_WHITE, 0, 0, 0, b); }

// ---- the gardener who clips a cloud -------------------------------------------------------------------
const SLS_GARDENER = surrealMan(0x26303a, { head: "straw", apron: 0x5d5347 });
function slsGardener(S: SurrealStage, F: Figures, t: number, D: DrawCtx) {
  const s = SURREAL_BIG, round = SLS_TAU / 12, side = (v: number) => 0.34 * Math.sin(round * v), X = 0.75, up = 0.72, p = slsPose;
  // A wooden step with two rungs, and the cloud, which rests on nothing at the height of a hedge.
  for (const z of [-0.33, 0.33]) for (const x of [0.38, 1.25]) S.bar([x + (x > 0.8 ? 0.12 : -0.08), 0, z * 1.1], [x, up, z], 0.06, SLS.woodDark);
  S.box(0.8, up - 0.02, 0, 0.92, 0.05, 0.76, SLS.wood); S.box(1.33, 0.36, 0, 0.2, 0.05, 0.7, SLS.wood);
  slsCloud(S, -0.85, 1.95 + 0.03 * Math.sin(round * t), 0, 1.0, D);
  S.who((x, y, z, q) => surrealStand(p, x, y, z, q, s), X, up, 0, Math.PI); p.lean = 0.2; p.twist = side(t) * 0.8; p.turn = side(t); p.nod = 0.22;
  // Four snips and then a look at the work, three times a round. The blades cross at a point in front of him.
  const beat = slsMod(t, 4) / 0.75, gap = 0.1 + 0.42 * (beat < 4 ? 0.5 - 0.5 * Math.cos(beat * SLS_TAU) : 0), a = side(t), H = 1.2, R = 0.5;
  for (const i of [0, 1] as const) {
    const k = i ? 1 : -1, q = a + k * gap, h = p.hands[i], fx = Math.cos(a) * R, fz = -Math.sin(a) * R; h[0] = fx - Math.cos(q) * 0.24; h[1] = H; h[2] = fz + Math.sin(q) * 0.24;
    const at = (f: number, r: number): V3 => [X - f * s, up + H * s, -r * s]; S.bar(at(h[0], h[2]), at(fx + Math.cos(q) * 0.34, fz - Math.sin(q) * 0.34), 0.045, i ? 0x8d9296 : 0x7b8084);
  }
  surrealFigure(F, p, SLS_GARDENER);
  // What he clips off is cloud too, and goes up.
  for (let i = 0; i < 9; i++) { const u = slsMod(t / 6 + i / 9, 1), born = side(t - u * 6), r = 0.12 * (0.75 + 0.35 * Math.sin(i * 2.4)) * surrealEase(u * 9) * surrealEase((1 - u) * 2.2); if (r > 0.005) S.shape("puff", X - 0.95 * s + 0.16 * Math.sin(u * 5 + i * 1.7), up + 1.3 + 2.4 * u, Math.sin(born) * 0.6 + 0.28 * Math.sin(i * 2.1), r, r, r, SLS_WHITE, 0, 0, 0, surrealBright(D)); }
}

// ---- the ants ------------------------------------------------------------------------------------------
// A firm's name goes off along the houses, a letter to an ant, out of one cellar hatch and down into another. The strokes of each letter are
// [x0, y0, x1, y1] on a sheet 1 wide and 1 high, and it reads from the street.
const SLS_WORD = "REMOVALS", SLS_STROKES: Record<string, number[][]> = {
  R: [[0.1, 0, 0.1, 1], [0.1, 0.92, 0.75, 0.92], [0.1, 0.5, 0.75, 0.5], [0.8, 0.5, 0.8, 0.92], [0.4, 0.5, 0.85, 0]], E: [[0.1, 0, 0.1, 1], [0.1, 0.92, 0.85, 0.92], [0.1, 0.5, 0.75, 0.5], [0.1, 0.08, 0.85, 0.08]],
  M: [[0.08, 0, 0.08, 1], [0.92, 0, 0.92, 1], [0.08, 1, 0.5, 0.35], [0.92, 1, 0.5, 0.35]], O: [[0.12, 0.08, 0.12, 0.92], [0.88, 0.08, 0.88, 0.92], [0.12, 0.92, 0.88, 0.92], [0.12, 0.08, 0.88, 0.08]],
  V: [[0.08, 1, 0.5, 0.02], [0.92, 1, 0.5, 0.02]], A: [[0.08, 0, 0.5, 1], [0.92, 0, 0.5, 1], [0.28, 0.35, 0.72, 0.35]], L: [[0.12, 0, 0.12, 1], [0.12, 0.08, 0.85, 0.08]],
  S: [[0.12, 0.92, 0.85, 0.92], [0.12, 0.5, 0.88, 0.5], [0.12, 0.08, 0.88, 0.08], [0.12, 0.5, 0.12, 0.92], [0.88, 0.08, 0.88, 0.5]],
};
const SLS_ANT = { run: 12, down: 2.1, gap: 1.6, deep: 2, pace: 0.7 };   // m: the way between the hatches, the slope at each end, from ant to ant, and how far down a slope goes; m/s
function slsAnts(S: SurrealStage, _F: Figures, t: number) {
  const A = SLS_ANT, all = A.run + 2 * A.down, loop = SLS_WORD.length * A.gap + 5, C = 0x1d1816, W = 1.0, H = 1.1;
  for (const k of [-1, 1]) { const x = k * (A.run / 2 + 0.6); S.box(x, 0.012, 0, 1.75, 0.02, 0.8, 0x0c0b0a); for (const z of [-0.43, 0.43]) S.box(x, 0.03, z, 1.85, 0.06, 0.07, SLS.kerb); S.box(x + k * 0.93, 0.42, 0, 0.05, 0.8, 0.8, SLS.iron, 0, -k * 0.2); }
  [...SLS_WORD].forEach((ch, i) => {
    const d = slsMod(A.pace * t - i * A.gap, loop); if (d > all) return;
    const low = Math.max(0, 1 - d / A.down, 1 - (all - d) / A.down), x = d - all / 2, y = -A.deep * low, pitch = low > 0 ? (d < A.down ? 1 : -1) * 0.7 : 0, beat = d / 0.7 + i * 0.37, bob = 0.03 * Math.sin(beat * SLS_TAU * 2), c = Math.cos(pitch), n = Math.sin(pitch);
    const part = (f: number, h: number, z: number, a: number, b: number, w: number, ink = C) => S.box(x + f * c - h * n, y + bob + f * n + h * c, z, a, b, w, ink, 0, pitch);
    part(-0.5, 0.42, 0, 0.5, 0.3, 0.3); part(-0.12, 0.38, 0, 0.32, 0.17, 0.16, 0x2e2420); part(0.2, 0.44, 0, 0.3, 0.24, 0.26);
    for (const z of [-1, 1]) { S.bar([x + 0.3, y + 0.55, z * 0.08], [x + 0.5, y + 0.86, z * 0.2], 0.03, C); for (let l = 0; l < 3; l++) { const u = slsMod(beat + (l + (z > 0 ? 1 : 0)) / 2, 1), on = u < 0.5, f = 0.12 - l * 0.18 + (on ? 0.12 - 0.48 * u : -0.12 + 0.48 * (u - 0.5)), knee: V3 = [x + 0.02 - l * 0.16, y + 0.56, z * 0.27]; S.bar([x - l * 0.12, y + 0.38, z * 0.07], knee, 0.05, C); S.bar(knee, [x + f, y + 0.02 + (on ? 0 : 0.1 * Math.sin((u - 0.5) * SLS_TAU)), z * 0.36], 0.04, C); } }
    // (Each letter is held up in the jaws, over the ant.)
    const sway = 0.03 * Math.sin(beat * SLS_TAU), ly = y + 0.72 + bob;
    for (const [x0, y0, x1, y1] of SLS_STROKES[ch]) { const dx = (x1 - x0) * W, dy = (y1 - y0) * H; S.box(x + 0.35 - ((x0 + x1) / 2 - 0.5) * W, ly + (y0 + y1) / 2 * H, sway, Math.hypot(dx, dy) + 0.15, 0.17, 0.14, SURREAL_GREEN, Math.PI, Math.atan2(dy, dx)); }
  });
}

// ---- the men who hang in the air -------------------------------------------------------------------------
const SLS_AIRMEN = [0x1c1e24, 0x2a2c32, 0x24221f].map((c) => surrealMan(c));
// Two rows of men stand in the air over the road at even spacing, and rise and sink by turns. They are above the lamps and the lorries.
function slsAirmen(S: SurrealStage, F: Figures, t: number) {
  for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) {
    const p = slsPose, y = 9.2 + row * 2.8 + 1.2 * ((i + row) % 2 ? 1 : -1) * Math.sin(SLS_TAU * t / 9);
    S.who((a, b, c, q) => surrealStand(p, a, b, c, q, 1.3), (i - 2) * 5 + row * 2.5, y, row ? 2.8 : -2.8, Math.PI); for (const k of [0, 1] as const) { p.feet[k][1] = 0.05; p.feet[k][2] = (k ? 1 : -1) * 0.09; p.toes[k] = -0.55; }
    surrealFigure(F, p, SLS_AIRMEN[(i + row) % 3]);
  }
}

// ---- the queue of ever smaller people ------------------------------------------------------------------------
const SLS_QUEUE: SurrealLook[] = [surrealMan(0x1c1e24, { carry: "case" }), surrealWoman(0x5a2a28), surrealMan(0x33353c), surrealMan(0x2e2622, { carry: "cane" }), surrealWoman(0x26303a), surrealMan(0x24221f, { carry: "case" }), surrealMan(0x4a4038)];
// Seven people wait at an office's window, each three quarters of the size of the one before. They shift from foot to foot as people in a queue do.
function slsQueue(S: SurrealStage, F: Figures, t: number, D: DrawCtx) {
  const X = -3.9, dark = surrealDark(D);
  S.box(X, 1.75, 0, 1.0, 3.5, 1.3, SLS.panel); S.box(X, 3.58, 0, 1.2, 0.16, 1.45, SLS.chalk); S.box(X + 0.51, 0.95, 0, 0.16, 0.1, 1.2, SLS.woodDark); S.box(X + 0.5, 2.1, 0, 0.06, 1.7, 1.0, SLS.chalk);
  S.box(X + 0.52, 2.1, 0, 0.06, 1.5, 0.8, 0x3b3a35); if (dark > 0.02) S.glow(X + 0.56, 2.1, 0, 0.02, 1.4, 0.7, dark > 0.5 ? 0xe8c98a : 0x9c875e);
  let x = X + 1.75;
  SLS_QUEUE.forEach((L, i) => {
    const s = 1.72 * 0.76 ** i, p = slsPose, w = Math.sin(t * 0.7 + i * 2.1); S.who((a, b, c, q) => surrealStand(p, a, b, c, q, s), x, 0, 0, Math.PI); x -= 0; p.tilt = 0.03 * w; p.nod = 0.06 + 0.06 * Math.sin(t * 0.43 + i * 1.3); p.turn = 0.35 * surrealEase((Math.sin(t * 0.31 + i * 2.4) - 0.75) * 5);
    if (L.carry) p.hands[1][1] = 0.84; surrealFigure(F, p, L); x += s * 0.83;
  });
}

// ---- the two doorways ------------------------------------------------------------------------------------------
const SLS_THROUGH = surrealMan(0x5b5a58, { carry: "case" });
// Two doorways stand 5 m apart. A man goes in at one, and at the same moment comes out of the other. He is drawn in both, and in each only the
// part of him that is on the near side of it.
function slsDoorways(S: SurrealStage, F: Figures, t: number, _D: DrawCtx) {
  const s = SURREAL_BIG, step = SURREAL_STRIDE * s, leg = 6 * step, go = leg / 1.1, turn = 1.1, u = slsMod(t, 2 * (go + turn)), back = u >= go + turn, v = back ? u - go - turn : u, G = 2.5, p = slsPose, way = back ? -1 : 1, yaw = back ? Math.PI : 0;
  for (const k of [-1, 1]) surrealDoorway(S, k * G, 0, 0, 1.05, 2.45, 0, 0, false);
  const o = S.at(0, 0, 0), e = S.at(1, 0, 0), along = (x: number, z: number) => (x - o[0]) * (e[0] - o[0]) + (z - o[2]) * (e[2] - o[2]);
  for (const k of [-1, 1]) {
    // (`x` is where he is as seen at the doorway k, and what is past it, inside, is not drawn.)
    const d = Math.min(leg, v * 1.1), x = way * (d - leg / 2) + k * G; if (v < go) S.who((a, b, c, q) => surrealWalk(p, a, b, c, q, s, d, { from: 0, to: leg }), x, 0, 0, yaw); else S.who((a, b, c, q) => surrealTurn(p, a, b, c, q, s, (v - go) / turn, way * Math.PI), x, 0, 0, yaw);
    const h = p.hands[1]; h[0] = h[0] * 0.45 + 0.03; h[1] = 0.84; surrealFigure(F, p, SLS_THROUGH, (a, c) => (k < 0 ? along(a, c) > -G : along(a, c) < G));
  }
}

// ---- the man on the lamp post ------------------------------------------------------------------------------------
// He walks up the post as others walk along the pavement, stops under the bar, and walks backwards down again.
const SLS_CLIMB = 5 * 0.4 * SURREAL_BIG, SLS_CLIMBER = surrealMan(0x857a68);
function slsClimber(S: SurrealStage, F: Figures, t: number) {
  const go = SLS_CLIMB / 0.6, rest = 1.4, u = slsMod(t, 2 * (go + rest)), d = u < go ? u * 0.6 : u < go + rest ? SLS_CLIMB : u < 2 * go + rest ? SLS_CLIMB - (u - go - rest) * 0.6 : 0, p = slsPose;
  S.who((x, y, z, q) => surrealWalk(p, x, y, z, q, SURREAL_BIG, d, { from: 0, to: SLS_CLIMB, step: 0.4, swing: 0.3 }), 0.09, 1.2 + d, 0, Math.PI); p.rise = Math.PI / 2; for (const i of [0, 1] as const) p.feet[i][2] = (i ? 1 : -1) * 0.05;
  surrealFigure(F, p, SLS_CLIMBER);
}

// ---- the puddle ------------------------------------------------------------------------------------------------------
// It is a puddle of noon sky, and a woman climbs up out of it as from a cellar, walks a little way, turns and goes down into it again.
const SLS_BATHER = surrealWoman(0x5a2a28), SLS_DEEP = 2.6;
function slsPuddle(S: SurrealStage, F: Figures, t: number) {
  const s = 1.1, step = 0.55 * s, leg = 9 * step, pace = 0.8, go = leg / pace, turn = 1.1, wait = 3, u = slsMod(t, 2 * go + turn + wait), p = slsPose, X = -2.75, climb = 3.0;
  for (const [x, w, d] of [[0, 3.3, 0.5], [0, 2.9, 0.9], [0, 2.2, 1.2], [0, 1.3, 1.36], [0.1, 3.0, 0.74]]) S.hole(X + 1.5 + x, 0.012, 0, w, 0.012, d);
  const g = (e: number) => -SLS_DEEP * surrealEase(1 - (e + 0.6) / (climb + 0.6)), at = (e: number, yaw: number, d: number, way: number) => S.who((x, y, z, q) => surrealWalk(p, x, y, z, q, s, d, { from: 0, to: leg, step: 0.55, hip: e < climb ? 0.8 + 0.054 * surrealEase((e - climb + 0.8) / 0.8) : 0.854, ground: (a) => g(e + way * a) - g(e) }), X + e, g(e), 0, yaw);
  if (u < go) at(u * pace, 0, u * pace, 1); else if (u < go + turn) S.who((x, y, z, q) => surrealTurn(p, x, y, z, q, s, (u - go) / turn), X + leg, 0, 0, 0); else if (u < 2 * go + turn) { const d = (u - go - turn) * pace; at(leg - d, Math.PI, d, -1); } else return;
  surrealFigure(F, p, SLS_BATHER);
}

// ---- the kiosk that sells a kiosk --------------------------------------------------------------------------------------
function slsKiosk(S: SurrealStage, _F: Figures, _t: number, D: DrawCtx) {
  const dark = surrealDark(D);
  const one = (y: number, z: number, k: number, deep: number) => {
    const b = (x: number, h: number, d: number, w: number, tall: number, e: number, ink: number) => S.box(x * k, y + h * k, z + d * k, w * k, tall * k, e * k, ink);
    b(0, 0.46, 0, 1.7, 0.92, 1.2, SLS.panel); b(0, 0.95, -0.06, 1.8, 0.07, 1.36, SLS.woodDark); b(0, 1.7, 0.56, 1.7, 1.45, 0.08, 0x3a352c); for (const x of [-0.82, 0.82]) b(x, 1.7, 0.06, 0.07, 1.45, 1.06, SLS.door);
    b(0, 2.5, 0, 1.95, 0.14, 1.45, SLS.post); b(0, 2.66, 0, 1.4, 0.2, 1.0, SLS.post); b(0, 2.3, -0.62, 1.72, 0.28, 0.05, SLS.chalk);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) b(x, 0.6, -0.62, 0.3, 0.42, 0.04, SLS.chalk);
    if (dark > 0.02) S.glow(0, y + 1.7 * k, z + 0.51 * k, 1.56 * k, 1.05 * k, 0.02 * k, dark > 0.5 ? 0xe8c98a : 0x9c875e);   // (its back wall is lit after dark)
    if (deep) one(y + 0.985 * k, z + 0.06 * k, k * 0.46, deep - 1);
  };
  one(0, 0, 1, 2);
}

// ---- the clock whose dial goes round ----------------------------------------------------------------------------------
// Its hands stand still, at the right time, and the dial turns behind them by an hour's space each second.
function slsClock(S: SurrealStage, _F: Figures, t: number, D: DrawCtx) {
  const Y = 3.5, R = 0.85, tick = Math.floor(t), a = (tick + surrealEase((t - tick) / 0.45)) * Math.PI / 6, h = D.hour % 12 * Math.PI / 6, m = D.hour % 1 * SLS_TAU;
  S.box(0, 0.15, 0, 0.42, 0.3, 0.42, SLS.iron); S.box(0, 1.5, 0, 0.13, 2.5, 0.13, SLS.iron); S.shape("puff", 0, Y, 0, 0.14, R + 0.09, R + 0.09, SLS.iron); S.box(0, Y + R + 0.2, 0, 0.12, 0.3, 0.12, SLS.iron);
  for (const k of [-1, 1]) {
    // (Seen from the way that it faces, clockwise is towards +z on one side and towards -z on the other.)
    S.shape("puff", k * 0.09, Y, 0, 0.09, R, R, 0xf0ead8, 0, 0, 0, 1 + 0.9 * surrealDark(D));
    const ray = (q: number, r0: number, r1: number, w: number, out: number, ink: number) => S.box(k * out, Y + Math.cos(q) * (r0 + r1) / 2, -k * Math.sin(q) * (r0 + r1) / 2, 0.02, r1 - r0, w, ink, 0, 0, -k * q);
    for (let i = 0; i < 12; i++) ray(a + i * Math.PI / 6, R * (i % 3 ? 0.7 : 0.6), R * 0.86, i ? 0.07 : 0.13, i % 3 ? 0.15 : 0.16, i ? SLS.iron : SLS.post);
    ray(h, -0.08, R * 0.46, 0.09, 0.2, 0x101113); ray(m, -0.1, R * 0.74, 0.06, 0.21, 0x101113);
  }
}

// ---- the stair that goes up -----------------------------------------------------------------------------------------------
// An underground station's stair goes up, into a cloud. A man climbs it into the cloud, and after a while comes down again.
const SLS_TREADS = 14, SLS_RUN = 0.36, SLS_RISE = 0.3, SLS_RIDER = surrealMan(0x24221f, { carry: "cane" });
function slsStair(S: SurrealStage, F: Figures, t: number, D: DrawCtx) {
  const X = -2.1, L = SLS_TREADS * SLS_RUN, H = SLS_TREADS * SLS_RISE, p = slsPose, s = 1.1, leg = 17 * SLS_RUN, pace = 0.55, go = leg / pace, turn = 1.1, u = slsMod(t, 2 * (go + turn) + 2);
  for (let i = 0; i < SLS_TREADS; i++) S.box(X + (i + 0.5) * SLS_RUN, (i + 1) * SLS_RISE - 0.05, 0, SLS_RUN + 0.06, 0.1, 1.2, i % 2 ? SLS.chalk : SLS.kerb);
  for (const z of [-0.64, 0.64]) { S.bar([X - 0.1, 0, z], [X + L, H - 0.1, z], 0.12, SLS.panel); S.bar([X - 0.05, 1.05, z], [X + L, H + 0.95, z], 0.07, SLS.iron); for (let i = 0; i <= 4; i++) S.bar([X + L * i / 4, H * i / 4, z], [X + L * i / 4, H * i / 4 + 1.0, z], 0.05, SLS.iron); S.bar([X + L * 0.62, 0, z], [X + L * 0.62, H * 0.6, z], 0.12, SLS.panel); S.bar([X - 0.1, 0, z], [X - 0.1, 2.6, z], 0.09, SLS.iron); }
  S.box(X - 0.1, 2.72, 0, 0.12, 0.4, 1.5, SLS.panel); S.box(X - 0.17, 2.72, 0, 0.02, 0.1, 1.1, SLS.chalk);
  slsCloud(S, X + L + 0.1, H + 1.1, 0, 1.35, D, [...SLS_CLOUD, [0.1, 0.75, 0, 0.5], [-0.35, -0.42, 0.05, 0.42], [0.35, -0.45, 0, 0.42]]);
  // (Each foot falls in the middle of a tread.)
  const x0 = X - 3.5 * SLS_RUN, high = (x: number) => (x < X ? 0 : Math.min(SLS_TREADS, Math.floor((x - X) / SLS_RUN) + 1) * SLS_RISE), own = (x: number) => Math.max(0, (x - X + SLS_RUN / 2) / SLS_RUN * SLS_RISE);
  const at = (d: number, way: number) => { const x = way > 0 ? x0 + d : x0 + leg - d; S.who((a, b, c, q) => surrealWalk(p, a, b, c, q, s, d, { from: 0, to: leg, step: SLS_RUN / s, hip: x < X - 0.5 ? 0.83 : 0.79, swing: 0.25, ground: (f) => high(x + way * f) - own(x) }), x, own(x), 0, way > 0 ? 0 : Math.PI); };
  if (u < go) at(u * pace, 1); else if (u < go + 2) return; else if (u < 2 * go + 2) at((u - go - 2) * pace, -1); else S.who((a, b, c, q) => surrealTurn(p, a, b, c, q, s, clamp01((u - 2 * go - 2) / (2 * turn))), x0, 0, 0, Math.PI);
  p.hands[1][0] = 0.1; p.hands[1][1] = 0.86; surrealFigure(F, p, SLS_RIDER);
}

// ---- the tall chair ---------------------------------------------------------------------------------------------------------
// A kitchen chair on legs 5 m long, and the man on it reads his newspaper.
const SLS_READER = surrealMan(0x5a4a3c);
function slsChair(S: SurrealStage, F: Figures, t: number) {
  const H = 5, s = 1.3, p = slsPose, W = 0.62;
  for (const x of [-1, 1]) for (const z of [-1, 1]) { S.bar([x * W * 1.12, 0, z * W * 1.1], [x * W, H, z * W], 0.12, SLS.woodDark); if (z > 0) S.bar([x * W, H, z * W], [x * W, H + 1.9, z * (W + 0.08)], 0.1, SLS.woodDark); }
  for (const [y, k] of [[1.9, 1], [3.6, 0]]) for (const e of [-1, 1]) { if (k) S.box(0, y, e * W * 1.05, 2 * W, 0.08, 0.07, SLS.woodDark); else S.box(e * W, y, 0, 0.07, 0.08, 2 * W, SLS.woodDark); }
  S.box(0, H, 0, 1.4, 0.13, 1.4, SLS.wood); for (const y of [0.75, 1.2, 1.65]) S.box(0, H + y, W + 0.06, 1.2, 0.24, 0.06, SLS.woodDark);
  S.who((a, b, c, q) => surrealStand(p, a, b, c, q, s, 0.62), 0, H + 0.24 - 0.62 * s, 0.2, Math.PI / 2); p.nod = 0.12 + 0.08 * Math.sin(t * 0.8); p.lean = -0.05;
  const flick = surrealEase(1 - Math.abs(slsMod(t, 5) - 0.6) / 0.6);
  for (const i of [0, 1] as const) { const k = i ? 1 : -1, f = p.feet[i], h = p.hands[i]; f[0] = 0.5 + 0.1 * Math.sin(t * 1.6 + i * Math.PI); f[1] = 0.24; f[2] = k * 0.13; h[0] = 0.42; h[1] = 1.14; h[2] = k * 0.3 * (1 - (i ? flick * 0.8 : 0)); }
  surrealFigure(F, p, SLS_READER);
  // (The sheet of his paper, in two halves, one of which he turns.) His front is toward the street, at -z, and his right hand toward +x.
  for (const i of [0, 1]) { const k = i ? 1 : -1, q = k * (0.2 + (i ? flick * 1.1 : 0)), y = H + 0.24 + 0.56 * s, z = 0.2 - 0.47 * s; for (const [h, tall, w, ink, out] of [[0, 0.72, 0.5, SLS.chalk, 0], [0.24, 0.1, 0.4, 0x2b2c31, 0.012], [-0.08, 0.34, 0.4, 0xa39d8f, 0.012]]) for (const e of out ? [-1, 1] : [0]) S.box(k * 0.26 * Math.cos(q) + e * out * Math.sin(q), y + h, z + 0.26 * Math.abs(Math.sin(q)) + e * out, w, tall, 0.014, ink, -q); }
}

// ---- the piano ------------------------------------------------------------------------------------------------------------------
const SLS_HAUL = [surrealMan(0x1c1e24), surrealMan(0x33353c), surrealMan(0x2e2622)];
// Three men on the pavement hold a grand piano by its ropes, which rides in the air over the kerb as a balloon would.
function slsPiano(S: SurrealStage, F: Figures, t: number) {
  const k = 1.5, X = 0.3 + 0.25 * Math.sin(t * 0.5), Y = 7 + 0.3 * Math.sin(t * 0.8), Z = -2.6, pitch = 0.1 + 0.05 * Math.sin(t * 0.6 + 1), roll = 0.08 * Math.sin(t * 0.5);
  S.shape("piano", X, Y, Z, k, k, k, 0xffffff, 0.25, pitch, roll);
  SLS_HAUL.forEach((L, i) => {
    const p = slsPose, x = (i - 1) * 1.5, pull = Math.sin(t * 0.8 + i * 0.5); S.who((a, b, c, q) => surrealStand(p, a, b, c, q, SURREAL_BIG), x, 0, 0, Math.PI / 2 - (i - 1) * 0.2);
    p.lean = -0.16 - 0.03 * pull; p.nod = -0.35; p.feet[0][0] = 0.26; p.feet[1][0] = -0.1; p.hands[0][0] = 0.42; p.hands[0][1] = 1.62 + 0.03 * pull; p.hands[0][2] = -0.04; p.hands[1][0] = 0.3; p.hands[1][1] = 1.32 + 0.03 * pull; p.hands[1][2] = 0.05;
    surrealFigure(F, p, L); const h = F.handR, g = F.handL, e = S.at(X + (i - 1) * 1.0, Y + 0.62 * k, Z + 0.15); F.seg(e[0], e[1], e[2], g[0], g[1], g[2], 0.045, 0xb09a72); F.seg(g[0], g[1], g[2], h[0], h[1], h[2], 0.045, 0xb09a72); const f = S.at(x + 0.2, 0.02, 0.35); F.seg(h[0], h[1], h[2], f[0], f[1], f[2], 0.045, 0xb09a72);
  });
}

// ---- the washing ---------------------------------------------------------------------------------------------------------------------
// Clothes of noon sky hang on a line and blow in a wind that nothing else feels.
function slsWashing(S: SurrealStage, _F: Figures, t: number) {
  const Y = 3.2, E = 3.1; for (const x of [-E, E]) { S.box(x, Y / 2 + 0.05, 0, 0.12, Y + 0.1, 0.12, SLS.woodDark); S.box(x, Y, 0, 0.1, 0.1, 0.8, SLS.woodDark); }
  const line = (x: number) => Y - 0.16 * (1 - (x / E) ** 2); for (let i = 0; i < 8; i++) { const a = -E + E * i / 4, b = a + E / 4; S.bar([a, line(a), 0], [b, line(b), 0], 0.03, SLS.chalk); }
  // (Each piece is [its middle along, its half width, from and to down from the line, its lag], and swings about the line.)
  for (const [x, w, y0, y1, lag] of [[-2.25, 0.36, 0, 1.15, 0], [-2.7, 0.14, 0.02, 0.62, 0], [-1.8, 0.14, 0.02, 0.62, 0], [-0.75, 0.3, 0, 0.35, 1.1], [-0.93, 0.13, 0.3, 1.35, 1.1], [-0.57, 0.13, 0.3, 1.35, 1.2], [0.62, 0.6, 0, 1.4, 2], [2.1, 0.36, 0, 1.15, 3.1], [1.65, 0.14, 0.02, 0.62, 3.1], [2.55, 0.14, 0.02, 0.62, 3.1]]) {
    const q = 0.3 + 0.16 * Math.sin(t * 1.7 + lag) + 0.06 * Math.sin(t * 3.4 + lag * 2), m = (y0 + y1) / 2; S.hole(x, line(x) - Math.cos(q) * m, -Math.sin(q) * m, 2 * w, y1 - y0, 0.03, 0, 0, q);
  }
}

// ---- the birds ------------------------------------------------------------------------------------------------------------------------------
// Five birds that are holes into the noon sky go round and round over the street.
function slsBirds(S: SurrealStage, _F: Figures, t: number) {
  for (let i = 0; i < 5; i++) {
    const a = t * 0.24 + i * 0.36 + 0.05 * Math.sin(t * 0.7 + i * 2), x = 17 * Math.cos(a), z = 4.6 * Math.sin(a) + 0.8 * Math.sin(i * 2.2), y = 13 + i % 3 * 0.9 + 0.4 * Math.sin(t * 0.9 + i), yaw = Math.atan2(-4.6 * Math.cos(a), -17 * Math.sin(a)), f = 0.15 + 0.5 * Math.sin(t * 5.2 + i * 1.9);
    for (const k of [-1, 1]) S.shape("wing", x, y, z, 0.8, 1, k * 1.25, 0, yaw, 0, -k * f);
  }
}

// ---- the lamp of the other hour ----------------------------------------------------------------------------------------------------------------
// By day a cone of night hangs under one of the street's lamps, with stars in it, and after dark a cone of noon with a small cloud.
const slsNight = [0x0a, 0x12, 0x30], slsNoon = [0xbf, 0xe0, 0xff];
function slsLamp(S: SurrealStage, _F: Figures, t: number, D: DrawCtx) {
  const k = surrealDark(D), H = SURREAL_LAMP - 0.5, mix = slsNight.reduce((c, a, i) => c * 256 + Math.round(a + (slsNoon[i] - a) * k), 0); surrealAir(0.52 - 0.2 * k);
  S.shape("cone", 0, H, 0, H * 0.62, H - 0.03, H * 0.62, mix);
  if (k < 0.5) for (let i = 0; i < 14; i++) { const y = 0.9 + (i * 0.618 % 1) * 2.6, r = (H - y) * 0.52 * Math.sqrt((i * 0.377 + 0.2) % 1), a = i * 2.39996, d = 0.045 + 0.03 * Math.max(0, Math.sin(t * 1.3 + i * 1.7)); S.glow(Math.cos(a) * r, y, Math.sin(a) * r, d, d, d, 0xf4f0dc, a); }
  else slsCloud(S, 0.35 * Math.sin(t * 0.3), 2.5 + 0.1 * Math.sin(t * 0.5), 0.15 * Math.cos(t * 0.23), 0.42, D);
}

export type SurrealVK = SurrealWalkVK | "cloudGardener" | "signAnts" | "hangingMen" | "smallerQueue" | "twoDoorways" | "postClimber" | "skyPuddle" | "kioskInKiosk" | "turningDial" | "stairUp" | "tallChair" | "pianoBalloon" | "skyWashing" | "skyBirds" | "otherHour" | "loneDoor";
const slsKerb = (len: number, deep = SLS_KERB, air = false): SlsPlot => ({ len, n0: deep[0], n1: deep[1], air });
export const SURREAL_VIG: Record<SurrealVK, Kind> = {
  ...SURREAL_WALKERS,
  cloudGardener: slsScene(1.2, slsKerb(4.5, SLS_HOUSE), slsGardener),
  signAnts: slsScene(1.3, slsKerb(17.8, [-1.05, -0.05]), slsAnts),
  // (Over the road, so that nobody on the pavement steps round them.)
  hangingMen: { ...slsScene(1.4, { len: 26, n0: -11, n1: -5, air: true }, slsAirmen) },
  smallerQueue: slsScene(1.2, slsKerb(8.8, SLS_HOUSE), slsQueue),
  twoDoorways: slsScene(1.2, slsKerb(10.8, SLS_HOUSE), slsDoorways),
  postClimber: { ...slsScene(1.2, slsKerb(0), slsClimber), place: (v, c, r, V) => slsAtLamp(v, c, r, V, 3) && slsClear(v, c, V, -0.4, 2.6, -2.9, -1.6), foot: (v) => [v.a - 0.4, v.a + 2.6, -2.9, -1.6] },
  skyPuddle: slsScene(1.2, slsKerb(7.4, SLS_HOUSE), slsPuddle),
  kioskInKiosk: slsScene(1, slsKerb(2.2), slsKiosk),
  turningDial: slsScene(1, slsKerb(1), slsClock),
  stairUp: slsScene(1.2, slsKerb(7.6, SLS_KERB, true), slsStair),
  tallChair: slsScene(1, slsKerb(2), slsChair),
  pianoBalloon: slsScene(1.1, slsKerb(4.4, SLS_HOUSE, true), slsPiano),
  skyWashing: slsScene(1.1, slsKerb(6.6, [-1.35, -0.1]), slsWashing, true),
  skyBirds: slsScene(1, { len: 36, n0: -14, n1: -4.6, air: true }, slsBirds),
  otherHour: { ...slsScene(1.6, slsKerb(0), slsLamp), place: (v, c, r, V) => slsAtLamp(v, c, r, V, 1), foot: () => null },
  loneDoor: slsScene(1.2, slsKerb(2.6), (S) => { surrealDoorway(S, -0.3, 0, 0, 1.15, 2.6, 1.05, 0.12); S.hole(-0.3, 1.33, 0, 0.04, 2.56, 1.15, 0.12); }),
};
