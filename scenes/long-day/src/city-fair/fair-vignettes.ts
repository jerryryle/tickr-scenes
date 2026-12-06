// Futura's own street vignettes (vignettes.ts FAIR_IN), little scenes of a World's Fair day that
// play near the truck: a balloon seller whose child customer lets a balloon slip away, a tour guide
// leading visitors round a block behind a pennant, a marching band with a drum majorette, fireworks
// over the park after dark, a queue at a waffle stand, a tourist photographing the family and
// children running with pinwheels. Each is a vignette kind as vignettes.ts describes them: placed on
// a block side's frontage for its district, hour and weather, and posed as a function of its own
// clock. Their props are boxes of the vignettes' mesh in the fair's white, aqua, gold and coral.
import { walkSwing } from "../bodies.ts";
import type { Body, V3 } from "../bodies.ts";
import type { Figures } from "../figure.ts";
import { hash2, pick } from "../rng.ts";
import type { GPt } from "../citygraph.ts";
import { SIM_DT } from "../sim.ts";
import { P, Y0, adoptK, along, cast, castAt, city, clamp01, day, extra, faceCorner, frameOf, freeSpot, graph, lerp, ramp, roundCorner, sideFace, sideOk, spanOf, toBldg, toStreet, vEase, wet } from "../vignettekit.ts";
import type { Cast, VFrame } from "../vignettekit.ts";
import type { Ctx, Kind, Vig } from "../vignettes.ts";

export type FvgK = "balloonSeller" | "tourGuide" | "marchingBand" | "fireworks" | "waffleStand" | "touristPhoto" | "pinwheels";

// The fair's palette (fair-buildings-town.ts FR) and the props' own colours.
const FV = { white: 0xf8f6f0, aqua: 0x9fd8d6, teal: 0x4fb8c0, gold: 0xe0b450, coral: 0xf08a6e, navy: 0x2f5f98, yellow: 0xf2dc8a, pink: 0xf2b0bc, mint: 0xb8e0c0, red: 0xd8423a, dark: 0x26282c, chrome: 0xdfe4ea, string: 0xe8e4dc, waffle: 0xd8a050 };
const FVG_BRIGHT = [FV.coral, FV.aqua, FV.yellow, FV.mint, FV.pink, FV.teal, FV.red, FV.gold];
const FVG_SPARKS = [0xffd890, 0xff8a6a, 0x9ff0e8, 0xfff4d0, 0xf2a0d8, 0xb8f0a0];
// The balloon seller's bunch, and when the child's balloon slips (s after it starts) and the seller
// hands over another (from FVG_HAND to 1 s after).
const FVG_BUNCH = 8, FVG_SLIP = 4, FVG_HAND = 9;
// The tour: how many follow the guide, how far apart and how fast (m/s).
const FVG_TOURISTS = 6, FVG_TOUR_GAP = 1.3, FVG_TOUR_PACE = 0.75;
// The band: the drum majorette and rows of two behind her, how far apart the rows are and how fast
// it marches (m/s), and the two files' places across the pavement.
const FVG_ROWS = 3, FVG_ROW_GAP = 1.4, FVG_BAND_PACE = 0.9, FVG_FILES = [-0.8, -1.9];
// The fireworks: a rocket goes up every FVG_FW_T s, climbs for FVG_FW_UP s and bursts into
// FVG_FW_N sparks that fall and fade over FVG_FW_LIFE s.
const FVG_FW_T = 1.7, FVG_FW_UP = 1.3, FVG_FW_N = 22, FVG_FW_LIFE = 2.4;
// The waffle stand serves one every FVG_WAFFLE_T s.
const FVG_WAFFLE_T = 9;
// The photograph's phrase repeats every FVG_PHOTO_T s.
const FVG_PHOTO_T = 10;
// The pinwheel children run to and fro along FVG_PIN_RUN m of pavement.
const FVG_PIN_RUN = 9;
const FVG_PT: GPt = { x: 0, z: 0, h: 0 };

const fvgTown = (c: Ctx) => c.plan.style.theme?.id === "fair";
// A balloon of radius r at (x, y, z): a ball of two boxes turned against each other. An atom
// balloon (kind 1) has three orbits round it; a planet balloon (kind 2) has a ring.
function fvgBalloon(F: Figures, x: number, y: number, z: number, r: number, col: number, kind: number, spin: number) {
  F.box(x, y, z, r * 1.6, r * 1.75, r * 1.6, spin, 0, col);
  F.box(x, y, z, r * 1.9, r * 1.35, r * 1.35, spin + 0.785, 0.5, col);
  if (kind === 1) for (let k = 0; k < 3; k++) F.box(x, y, z, r * 2.7, 0.025, 0.07, spin + k * 2.09, 0.6, FV.white, 0.4);
  if (kind === 2) F.box(x, y, z, r * 2.8, 0.02, r * 2.8, spin, 0.35, FV.gold);
}
// Someone standing or walking at (a, n) on a frame, heading yaw: walking (moving) swings them by the
// distance `phase` they have come.
function fvgWalker(F: Figures, f: VFrame, a: number, n: number, yaw: number, phase: number, cs: Cast, moving: boolean, more: Partial<Body> = {}) {
  const [x, z] = P(f, a, n), w = walkSwing(phase);
  F.person({ x, z, yaw, y: Y0 + (moving ? w.bob : 0), legs: moving ? w.legs : [0, 0], arms: moving ? w.arms : [0.05, -0.05], ...cs, ...more });
}
// Where someone `back` m behind a procession's leader walks, `n` across, round the corners the
// leader has turned (the face before, back from its corner).
function fvgTrail(v: Vig, lead: number, back: number, n: number): GPt {
  const G = graph();
  let fc = sideFace(G, v.bx, v.bz, v.side), a = lead - back;
  for (let k = 0; k < 4; k++) {
    const g = G.prevFace(fc), [gEnd, start] = faceCorner(G, g, n);
    if (a >= start) break;
    a = gEnd - (start - a); fc = g;
  }
  return G.facePt(fc, a, n, FVG_PT);
}
// A procession's start: on a long enough side, the leader `len` m along from its start.
function fvgProcession(v: Vig, c: Ctx, len: number, n: number): boolean {
  if (!sideOk(c, v.bx, v.bz, v.side)) return false;
  const sp = spanOf(v.bx, v.bz, v.side);
  if (sp.a1 - sp.a0 < len + 12) return false;
  v.a = sp.a0 + 2 + len; v.n = n; v.st = [0, v.a]; v.pst = v.st.slice();
  return true;
}

export const FVG_KINDS: Record<FvgK, Kind> = {
  // A balloon seller in a white jacket holds up a bunch of atom and planet balloons. A child beside
  // him holding one of them lets it slip; it rises away into the sky as they all look up, and the
  // seller hands the child another from his bunch.
  balloonSeller: {
    w: (d, c) => (fvgTown(c) && city(d, "commercial", "downtown", "park") && !wet(c) && c.w.storm < 0.5 && day(c, 9, 19) ? 2.0 : 0), trigger: 30,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 4.4, -2.7, -0.3, r);
      if (a === null) return false;
      v.a = a - 0.6; v.n = -1.3; cast(r, v.c); cast(r, v.c); cast(r, v.c);
      for (let i = 0; i <= FVG_BUNCH; i++) v.c.push(pick(r, FVG_BRIGHT));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), [x, z] = P(f, v.a, v.n), up = t > FVG_SLIP && t < FVG_SLIP + 4.5 ? vEase(ramp(t, FVG_SLIP + 0.2, FVG_SLIP + 0.9)) : 0;
      const give = vEase(ramp(t, FVG_HAND, FVG_HAND + 0.6)) * (1 - vEase(ramp(t, FVG_HAND + 1, FVG_HAND + 1.6)));
      F.person({ x, z, yaw: toStreet(f) + 0.5, arms: [0.1 + 1.3 * give, 2.5], armOut: [0, 0.2], nod: -0.5 * up, ...castAt(v, 0), shirt: FV.white, hat: FV.navy, dress: "own" });
      const hr: V3 = [F.handR[0], F.handR[1], F.handR[2]], hl: V3 = [F.handL[0], F.handL[1], F.handL[2]];
      // The bunch on its strings, swaying; the first goes to the child's hand as he hands it over.
      for (let i = 0; i < FVG_BUNCH; i++) {
        if (i === 0 && t > FVG_HAND + 0.5) continue;
        const ang = i * 2.4, sw = 0.08 * Math.sin(t * 1.3 + i), bx = hr[0] + Math.cos(ang) * 0.32 + sw * f.fx, by = hr[1] + 1.0 + (i % 3) * 0.22, bz = hr[2] - Math.sin(ang) * 0.32 + sw * f.fz;
        F.seg(hr[0], hr[1], hr[2], bx, by - 0.2, bz, 0.01, FV.string);
        fvgBalloon(F, bx, by, bz, 0.17, v.c[12 + i], i % 3, t * 0.3 + i);
      }
      // The child: holding a balloon until it slips, reaching and hopping after it, turning to the
      // seller and taking the new one. The parent behind looks up after it too.
      const [cx, cz] = P(f, v.a + 1.2, v.n - 0.5), reach = Math.sin(Math.PI * ramp(t, FVG_SLIP, FVG_SLIP + 1.8)), hop = 0.1 * Math.abs(Math.sin(Math.PI * 2 * ramp(t, FVG_SLIP + 0.3, FVG_SLIP + 1.5)));
      const turnTo = vEase(ramp(t, FVG_SLIP + 3, FVG_SLIP + 4)), cyaw = toStreet(f) + lerp(0.2, -1.2, turnTo);
      F.person({ x: cx, z: cz, s: 0.62, yaw: cyaw, y: Y0 + hop, arms: [0.15, t < FVG_SLIP ? 1.0 : lerp(1.0, 2.9, reach) + (t > FVG_HAND + 0.4 ? 0.2 : 0)], nod: -0.6 * up, ...castAt(v, 1) });
      const ch: V3 = [F.handR[0], F.handR[1], F.handR[2]];
      const [px, pz] = P(f, v.a + 1.9, v.n + 0.2);
      F.person({ x: px, z: pz, yaw: toStreet(f) - 0.6 + 0.5 * turnTo, arms: [0.1, 0.1], nod: -0.5 * up, ...castAt(v, 2) });
      if (t < FVG_SLIP) { F.seg(ch[0], ch[1], ch[2], ch[0], ch[1] + 0.85, ch[2], 0.01, FV.string); fvgBalloon(F, ch[0], ch[1] + 1.05, ch[2], 0.17, v.c[12 + FVG_BUNCH], 1, t * 0.3); }
      else {
        // (The slipped balloon rises faster and faster and drifts along the street, its string trailing.)
        const u = t - FVG_SLIP, y = ch[1] + 1.05 + 0.8 * u + 0.12 * u * u;
        if (y < 45) {
          const [bx, bz] = P(f, v.a + 1.2 + 0.35 * u + 0.2 * Math.sin(u * 1.7), v.n - 0.5 - 0.15 * u);
          F.seg(bx, y - 0.2, bz, bx - 0.1 * f.fx, y - 1.0, bz - 0.1 * f.fz, 0.01, FV.string);
          fvgBalloon(F, bx, y, bz, 0.17, v.c[12 + FVG_BUNCH], 1, t * 0.6);
        }
        // (The new one: in the seller's left hand as he holds it out, then the child's.)
        if (t > FVG_HAND) {
          const h = t > FVG_HAND + 0.5 ? ch : hl;
          F.seg(h[0], h[1], h[2], h[0], h[1] + 0.85, h[2], 0.01, FV.string);
          fvgBalloon(F, h[0], h[1] + 1.05, h[2], 0.17, v.c[12], 0, t * 0.3);
        }
      }
    },
    foot: (v) => [v.a - 0.8, v.a + 2.6, -2.7, -0.3],
  },

  // A tour guide in a navy blazer walks round a block holding a pennant up on a pole, visitors in a
  // line behind. Now and then the guide turns and points out a building, and a visitor lifts a
  // camera.
  tourGuide: {
    w: (d, c) => (fvgTown(c) && city(d, "commercial", "downtown", "park") && !wet(c) && day(c, 9, 18) ? 1.8 : 0), trigger: 0,
    place(v, c, r) {
      if (!fvgProcession(v, c, FVG_TOUR_GAP * FVG_TOURISTS, -1.2)) return false;
      v.c.push(pick(r, [FV.coral, FV.gold, FV.teal]));
      return true;
    },
    step(v) { v.st[1] += FVG_TOUR_PACE * SIM_DT; roundCorner(v); },
    draw(v, F, t, D) {
      const point = Math.sin(Math.PI * ramp(t % 11, 6, 8.5));
      for (let i = 0; i <= FVG_TOURISTS; i++) {
        const q = fvgTrail(v, D.st[1], i === 0 ? 0 : 0.6 + i * FVG_TOUR_GAP, v.n + (i % 2 ? 0.3 : -0.2)), s = i > 0 && i % 4 === 2 ? 0.66 : 1;
        const ws = walkSwing((t * FVG_TOUR_PACE) / s + i * 0.41);
        if (i === 0) {
          // The guide: the pennant's pole up from the right hand; pointing with the left at the buildings.
          F.person({ x: q.x, z: q.z, yaw: q.h, y: Y0 + ws.bob, legs: ws.legs, arms: [lerp(ws.arms[0], 1.6, point), 1.5], armOut: [-0.9 * point, 0], fore: [lerp(ws.arms[0], 1.6, point), 2.4], turn: -0.8 * point, shirt: FV.navy, pants: FV.navy, skin: extra(v, 0).skin, hair: extra(v, 0).hair, hat: FV.white, dress: "own" });
          const h = F.handR, top: V3 = [h[0], h[1] + 1.2, h[2]];
          F.seg(h[0], h[1] - 0.1, h[2], top[0], top[1], top[2], 0.025, FV.chrome);
          const fl = Math.sin(t * 2.2) * 0.15, bx = -Math.cos(q.h), bz = Math.sin(q.h);
          F.box(top[0] + bx * 0.22, top[1] - 0.13, top[2] + bz * 0.22, 0.42, 0.24, 0.015, q.h + fl, 0, v.c[0]);
          continue;
        }
        const snap = ((t * 0.17 + i * 0.29) % 1) < 0.12, cs = extra(v, i);
        F.person({ x: q.x, z: q.z, s, yaw: q.h, y: Y0 + ws.bob * s, legs: ws.legs, arms: snap ? [1.2, 1.2] : ws.arms, fore: snap ? [2.5, 2.5] : null, foreOut: snap ? [-0.4, 0.4] : [0, 0], turn: -0.6 * point, ...cs });
        if (snap) { const hd = F.head, fx = Math.cos(q.h), fz = -Math.sin(q.h); F.box(hd[0] + fx * 0.16, hd[1], hd[2] + fz * 0.16, 0.08, 0.09, 0.15, q.h, 0, FV.dark); }
      }
    },
    foot: () => null,
  },

  // A marching band in white and gold marches round a block, a drum majorette ahead twirling her
  // baton, then trumpets, drums and a sousaphone in rows of two, high-stepping in time.
  marchingBand: {
    w: (d, c) => (fvgTown(c) && city(d, "park", "downtown") && !wet(c) && day(c, 11, 17) ? 1.6 : 0), trigger: 0,
    place(v, c) { return fvgProcession(v, c, FVG_ROW_GAP * (FVG_ROWS + 1), -1.35); },
    step(v) { v.st[1] += FVG_BAND_PACE * SIM_DT; roundCorner(v); },
    draw(v, F, t, D) {
      const ws = walkSwing(t * FVG_BAND_PACE), legs: [number, number] = [ws.legs[0] * 1.7, ws.legs[1] * 1.7], skin = (i: number) => extra(v, i).skin;
      const dress = (i: number): Body => ({ x: 0, z: 0, yaw: 0, shirt: FV.white, pants: FV.navy, skin: skin(i), hair: FV.dark, hat: FV.white, hatH: 0.24, dress: "own" });
      // The majorette: the baton spinning in her right hand, held out in front.
      const m = fvgTrail(v, D.st[1], 0, v.n);
      F.person({ ...dress(0), x: m.x, z: m.z, yaw: m.h, y: Y0 + ws.bob, legs, arms: [ws.arms[0], 1.5], fore: [ws.arms[0], 1.6], pants: FV.white, shirt: FV.coral });
      { const h = F.handR, a = t * 9, fx = Math.cos(m.h), fz = -Math.sin(m.h), rx = Math.sin(m.h), rz = Math.cos(m.h), dx = Math.cos(a) * 0.35, dy = Math.sin(a) * 0.35;
        F.seg(h[0] - rx * dx - fx * 0.05, h[1] - dy, h[2] - rz * dx - fz * 0.05, h[0] + rx * dx + fx * 0.05, h[1] + dy, h[2] + rz * dx + fz * 0.05, 0.025, FV.chrome);
        F.box(h[0] + rx * dx, h[1] + dy, h[2] + rz * dx, 0.06, 0.06, 0.06, m.h, 0, FV.white); }
      // The rows: trumpets, drums, then a sousaphone and a trombone; each player's plume gold.
      for (let row = 0; row < FVG_ROWS; row++) for (let k = 0; k < 2; k++) {
        const i = 1 + row * 2 + k, q = fvgTrail(v, D.st[1], (row + 1) * FVG_ROW_GAP, FVG_FILES[k]), fx = Math.cos(q.h), fz = -Math.sin(q.h);
        const horn = row === 0 || (row === 2 && k === 1), drum = row === 1;
        F.person({ ...dress(i), x: q.x, z: q.z, yaw: q.h, y: Y0 + ws.bob, legs, arms: horn ? [1.2, 1.2] : drum ? [0.6, 0.6] : [0.9, 0.9], fore: horn ? [2.0, 2.0] : drum ? [1.4 + 0.4 * Math.sin(t * 12), 1.4 - 0.4 * Math.sin(t * 12)] : [1.5, 1.5], foreOut: horn ? [-0.3, 0.3] : [0, 0] });
        const hd = F.head;
        F.box(hd[0], hd[1] + 0.4, hd[2], 0.05, 0.14, 0.05, q.h, 0, FV.gold);
        if (horn) { const len = row === 2 ? 0.75 : 0.42; F.seg(hd[0] + fx * 0.1, hd[1] - 0.06, hd[2] + fz * 0.1, hd[0] + fx * (0.1 + len), hd[1] - 0.1, hd[2] + fz * (0.1 + len), 0.04, FV.gold); F.box(hd[0] + fx * (0.12 + len), hd[1] - 0.1, hd[2] + fz * (0.12 + len), 0.05, 0.13, 0.13, q.h, 0, FV.gold); }
        if (drum) { F.box(q.x + fx * 0.25, Y0 + 0.92, q.z + fz * 0.25, 0.4, 0.3, 0.4, q.h, 0, FV.white); F.box(q.x + fx * 0.25, Y0 + 0.92, q.z + fz * 0.25, 0.42, 0.06, 0.42, q.h, 0, FV.coral); }
        if (row === 2 && k === 0) { F.seg(q.x - fx * 0.1, Y0 + 1.0, q.z - fz * 0.1, hd[0], hd[1] + 0.35, hd[2], 0.09, FV.gold); F.box(hd[0] + fx * 0.05, hd[1] + 0.45, hd[2] + fz * 0.05, 0.12, 0.5, 0.5, q.h, -0.3, FV.gold); }
      }
    },
    foot: () => null,
  },

  // After dark a crowd on the pavement by the park watches fireworks: a rocket climbs every couple
  // of seconds over the trees and bursts into a ball of sparks that falls and fades.
  fireworks: {
    w: (d, c) => (fvgTown(c) && d === "park" && (c.hour >= 20.5 || c.hour < 0.5) && c.w.rain < 0.3 && c.w.storm < 0.3 ? 2.6 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 7, -2.6, -0.4, r);
      if (a === null) return false;
      v.a = a; v.n = -1.6;
      return true;
    },
    draw(v, F, t, D) {
      const f = frameOf(v.bx, v.bz, v.side, v.a);
      // The crowd, looking up over the park; children on tiptoe.
      for (let i = 0; i < 5; i++) {
        const [x, z] = P(f, v.a - 3 + i * 1.5 + (i % 2) * 0.3, v.n + (i % 2 ? -0.6 : 0.4)), s = i % 3 === 1 ? 0.64 : 1, wow = Math.max(0, Math.sin(t * 1.1 + i));
        F.person({ x, z, s, yaw: toBldg(f) + (i - 2) * 0.12, y: Y0 + (s < 1 ? 0.03 : 0), arms: s < 1 && wow > 0.8 ? [2.4, 2.4] : [0.1, 0.1], nod: -0.8, ...extra(v, i) });
      }
      if (!D.night) return;
      const k0 = Math.floor(t / FVG_FW_T);
      for (let j = k0 - 3; j <= k0; j++) {
        const age = t - j * FVG_FW_T;
        if (j < 0 || age < 0) continue;
        const h = (s: number) => hash2(v.seed, j, s, 0xf1e), ca = v.a + (h(1) - 0.5) * 18, cn = 14 + h(2) * 8, H = 15 + h(3) * 6, col = FVG_SPARKS[Math.floor(h(4) * FVG_SPARKS.length)];
        if (age < FVG_FW_UP) {
          const u = age / FVG_FW_UP, [x, z] = P(f, ca, lerp(4, cn, u * 0.3 + 0.7));
          const y = lerp(3, H, 1 - (1 - u) * (1 - u));
          F.glow(x, y, z, 0.25, 0.5, 0.25, 0, 0xfff0c0); F.glow(x, y - 0.8, z, 0.12, 0.9, 0.12, 0, 0xffb060);
          continue;
        }
        const u = (age - FVG_FW_UP) / FVG_FW_LIFE;
        if (u >= 1) continue;
        const R = 6.5 * (1 - Math.exp(-3 * u)), drop = 2.5 * u * u, sz = 0.9 * (1 - u) + 0.2, [cx, cz] = P(f, ca, cn);
        for (let i = 0; i < FVG_FW_N; i++) {
          // (Spread evenly over a ball: a spiral down from its top.)
          const yy = 1 - 2 * (i + 0.5) / FVG_FW_N, rr = Math.sqrt(1 - yy * yy), ang = i * 2.39996 + h(5) * 6;
          F.glow(cx + Math.cos(ang) * rr * R, H + yy * R - drop, cz + Math.sin(ang) * rr * R, sz, sz, sz, ang, i % 4 === 0 ? 0xfff4d0 : col);
        }
      }
    },
    foot: (v) => [v.a - 3.6, v.a + 3.6, -2.6, -0.4],
  },

  // A waffle stand under a coral and white striped awning. A queue waits on the pavement; the
  // vendor hands the one at the front a waffle with cream and strawberries, they go off with it,
  // and the queue shuffles up as another joins it.
  waffleStand: {
    w: (d, c) => (fvgTown(c) && city(d, "commercial", "downtown", "park") && !c.snow && c.w.storm < 0.5 && day(c, 10, 20) ? 2.0 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 6.5, -2.6, 0, r);
      if (a === null) return false;
      v.a = a + 1.8; v.n = -0.8;
      v.c.push(c.hour >= 11.5 && c.hour < 14 ? 4 : 2 + Math.floor(r() * 2), 0, 0, 0);
      cast(r, v.c);   // the vendor
      return true;
    },
    // (The one served walks on as one of the crowd when the next is served.)
    step(v, c, V) {
      const k = Math.floor(v.t / FVG_WAFFLE_T);
      if (k > 0 && !(v.st[1] >= k)) {
        v.st[1] = k; v.rel = 0;
        adoptK(V, { bx: v.bx, bz: v.bz, side: v.side, a: v.a + 0.8, n: -1.5, dir: 1, ...extra(v, k - 1), speed: 1.1 });
      }
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), L = v.c[0];
      // The stand: a white counter with a coral band, the waffle iron on it, and the awning on four
      // poles, striped across in coral and white.
      const [sx, sz] = P(f, v.a, v.n);
      F.box(sx, Y0 + 0.5, sz, 1.6, 1.0, 0.7, f.h0, 0, FV.white); F.box(sx, Y0 + 0.75, sz, 1.62, 0.16, 0.72, f.h0, 0, FV.coral);
      F.box(sx + f.fx * 0.4, Y0 + 1.06, sz + f.fz * 0.4, 0.34, 0.12, 0.3, f.h0, 0, FV.dark);
      for (const ea of [-0.8, 0.8]) for (const en of [-0.4, 0.75]) { const [px, pz] = P(f, v.a + ea, v.n + en); F.seg(px, Y0, pz, px, Y0 + 2.2, pz, 0.04, FV.chrome); }
      for (let i = 0; i < 6; i++) { const [ax, az] = P(f, v.a - 0.9 + (i + 0.5) * 0.3, v.n + 0.15); F.box(ax, Y0 + 2.24, az, 0.3, 0.06, 1.5, f.h0, 0, i % 2 ? FV.white : FV.coral); }
      { const [gx, gz] = P(f, v.a, v.n + 0.15); F.box(gx, Y0 + 2.5, gz, 0.5, 0.42, 0.04, f.h0, 0, FV.gold); F.box(gx, Y0 + 2.5, gz, 0.36, 0.3, 0.05, f.h0, 0, FV.waffle); }
      // The vendor behind the counter, handing the waffle over as the one in front is served.
      const k = Math.floor(t / FVG_WAFFLE_T), ph = t - k * FVG_WAFFLE_T, hand = Math.sin(Math.PI * ramp(ph, 4.6, 6.2));
      const [vx, vz] = P(f, v.a - 0.2, v.n + 0.6);
      F.person({ x: vx, z: vz, yaw: toStreet(f), arms: [0.4 + 0.9 * hand, 0.6 + 0.5 * Math.sin(t * 2)], fore: [0.8 + 0.8 * hand, 1.4], nod: 0.3 - 0.3 * hand, ...castAt(v, 1), shirt: FV.white, hat: FV.white, hatH: 0.18, dress: "own" });
      if (hand > 0.2) { const h = F.handL; F.box(h[0], h[1], h[2], 0.2, 0.04, 0.2, f.h0, 0, FV.waffle); }
      // The queue: the front at the counter, the rest along the pavement, shuffling up as each is
      // served; the newcomer walking up to the back.
      const shuffle = vEase(ramp(ph, 0.4, 2.2)), slotA = (i: number) => v.a + (i === 0 ? 0 : -0.6 - i * 0.75), slotN = (i: number) => (i === 0 ? v.n - 0.8 : v.n - 1.1);
      for (let j = 0; j <= L; j++) {
        const id = k + j, cs = extra(v, id);
        if (j === L) { const u = ramp(ph, 0, 7), a = lerp(slotA(L) - 12, slotA(L), u); fvgWalker(F, f, a, slotN(L), along(f, 1), ph * 1.2, cs, u < 1); continue; }
        const a = lerp(slotA(j + 1), slotA(j), shuffle), n = lerp(slotN(j + 1), slotN(j), shuffle), moving = shuffle > 0 && shuffle < 1;
        const yaw = j === 0 && shuffle > 0.9 ? toBldg(f) : along(f, 1), got = j === 0 && ph > 5.8;
        fvgWalker(F, f, a, n, yaw, t * 1.2 + j, cs, moving, moving ? {} : { turn: Math.sin(t * 0.3 + id) * 0.4, arms: [0.05, got ? 1.1 : -0.05], fore: got ? [0.05, 1.6] : null });
        if (got) { const h = F.handR; F.box(h[0], h[1] + 0.03, h[2], 0.2, 0.04, 0.2, yaw, 0, FV.waffle); F.box(h[0], h[1] + 0.07, h[2], 0.12, 0.05, 0.12, yaw, 0, FV.white); F.box(h[0], h[1] + 0.11, h[2], 0.05, 0.04, 0.05, yaw, 0, FV.red); }
      }
    },
    foot: (v) => [v.a - 0.6 - (v.c[0] + 1) * 0.75 - 0.4, v.a + 1.0, -2.4, 0],
  },

  // A tourist with a flashcube camera steps back and crouches to photograph the family against a
  // building; the flash goes, the family relaxes, he winds the film on, and they pose again.
  touristPhoto: {
    w: (d, c) => (fvgTown(c) && city(d, "commercial", "downtown", "park") && !wet(c) && day(c, 9, 18) ? 1.8 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 3.4, -2.9, 0, r);
      if (a === null) return false;
      v.a = a; v.n = -0.6;
      for (let i = 0; i < 4; i++) cast(r, v.c);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), cyc = Math.floor(t / FVG_PHOTO_T), u = t - cyc * FVG_PHOTO_T;
      // (Stepping back to 2 s, crouching and raising the camera to 3.2 s, the flash at 4.2 s, standing
      // and winding on to 7 s, stepping in again to 9.5 s.)
      const back = vEase(ramp(u, 0, 2)) * (1 - vEase(ramp(u, 7, 9.5))), crouch = vEase(ramp(u, 2, 3)) * (1 - vEase(ramp(u, 5, 5.8)));
      const raise = vEase(ramp(u, 2.2, 3.2)) * (1 - vEase(ramp(u, 5, 5.6))), wind = u > 5.8 && u < 7 ? Math.sin((u - 5.8) * 14) * 0.2 : 0, stepping = (u < 2 && u > 0.1) || (u > 7 && u < 9.5);
      const pn = lerp(-1.9, -2.7, back), [x, z] = P(f, v.a, pn), ws = walkSwing(u * 0.4);
      F.person({ x, z, yaw: toBldg(f), y: Y0 + (stepping ? ws.bob : 0), hip: lerp(0.92, 0.74, crouch), legs: stepping ? ws.legs : [0.7 * crouch, 0.7 * crouch], shins: crouch > 0.05 ? [-0.5 * crouch, -0.5 * crouch] : null, arms: [lerp(0.6, 1.2, raise), lerp(0.6, 1.2, raise)], fore: [lerp(1.2, 2.5, raise), lerp(1.2 + wind, 2.5, raise)], foreOut: [-0.4, 0.4], lean: 0.25 * crouch, ...castAt(v, 0), hat: FV.gold });
      const cy = toBldg(f), fx = Math.cos(cy), fz = -Math.sin(cy), cm: V3 = [(F.handL[0] + F.handR[0]) / 2 + fx * 0.05, (F.handL[1] + F.handR[1]) / 2 + 0.04, (F.handL[2] + F.handR[2]) / 2 + fz * 0.05];
      F.box(cm[0], cm[1], cm[2], 0.09, 0.08, 0.16, cy, 0, FV.dark); F.box(cm[0], cm[1] + 0.06, cm[2], 0.06, 0.05, 0.06, cy, 0, FV.white);
      if (u > 4.2 && u < 4.4) F.glow(cm[0], cm[1] + 0.06, cm[2], 0.12, 0.12, 0.12, cy, 0xffffff);
      // The family against the building: a parent with an arm round each child, waving on alternate
      // takes, and the children jumping as it is done.
      const pose = vEase(ramp(u, 2.4, 3.2)) * (1 - vEase(ramp(u, 4.6, 5.2))), wave = cyc % 2 === 1, joy = u > 4.6 && u < 5.8 ? Math.abs(Math.sin((u - 4.6) * 8)) : 0;
      const who: [number, number][] = [[0, 1], [-0.55, 0.62], [0.55, 0.66]];
      for (let i = 0; i < 3; i++) {
        const [ea, s] = who[i], [px, pz] = P(f, v.a + ea, v.n), hop = s < 1 ? 0.1 * joy : 0;
        const arms: [number, number] = i === 0 ? (wave ? [0.1, lerp(0.1, 2.8, pose)] : [lerp(0.1, 0.4, pose), lerp(0.1, 0.4, pose)]) : [0.15, s < 1 && joy > 0.5 ? 2.6 : 0.15];
        F.person({ x: px, z: pz, s, yaw: toStreet(f) + (i === 0 ? 0 : -ea * 0.4), y: Y0 + hop, arms, armOut: i === 0 && !wave ? [0.9 * pose, 0.9 * pose] : [0, 0], fore: i === 0 && wave && pose > 0.3 ? [0.1, 2.8 + 0.3 * Math.sin(t * 9)] : null, nod: -0.05, ...castAt(v, i + 1) });
      }
    },
    foot: (v) => [v.a - 1.2, v.a + 1.2, -2.9, 0],
  },

  // Three children run to and fro along the pavement holding pinwheels up, the pinwheels spinning as
  // they run and slowing as they turn.
  pinwheels: {
    w: (d, c) => (fvgTown(c) && city(d, "residential", "park", "commercial") && !wet(c) && c.w.storm < 0.5 && day(c, 9, 19) ? 1.8 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, FVG_PIN_RUN + 2, -2.6, -0.4, r);
      if (a === null) return false;
      v.a = a; v.n = -1.5;
      for (let i = 0; i < 3; i++) { cast(r, v.c); }
      for (let i = 0; i < 6; i++) v.c.push(pick(r, FVG_BRIGHT));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), A = FVG_PIN_RUN / 2;
      for (let i = 0; i < 3; i++) {
        const w = 0.55 + i * 0.07, ph = t * w + i * 2.1, da = A * Math.sin(ph), vel = A * w * Math.cos(ph), sp = Math.abs(vel) / (A * w);
        const yaw = along(f, 1) + Math.PI * vEase(clamp01(0.5 - vel / (A * w))), run = sp > 0.25, ws = walkSwing(t * 2.4 + i, true);
        const [x, z] = P(f, v.a + da, v.n + [0, -0.7, 0.6][i]);
        F.person({ x, z, s: 0.6 + i * 0.03, yaw, y: Y0 + (run ? ws.bob * sp : 0), legs: [ws.legs[0] * sp, ws.legs[1] * sp], arms: [ws.arms[0] * sp, 1.4], fore: [ws.arms[0] * sp, 2.1], lean: 0.15 * sp, ...castAt(v, i) });
        // The pinwheel: a stick up and forward from the right hand, and four vanes in two colours
        // spinning about it, faster the faster the child runs.
        const h = F.handR, fx = Math.cos(yaw), fz = -Math.sin(yaw), tip: V3 = [h[0] + fx * 0.06, h[1] + 0.4, h[2] + fz * 0.06];
        F.seg(h[0], h[1], h[2], tip[0], tip[1], tip[2], 0.015, FV.white);
        const spin = t * (2 + 14 * sp) + i;
        for (let k = 0; k < 2; k++) F.box(tip[0] + fx * 0.03, tip[1], tip[2] + fz * 0.03, 0.012, 0.3, 0.08, yaw, 0, v.c[12 + i * 2 + k], spin + k * Math.PI / 2);
        F.box(tip[0] + fx * 0.04, tip[1], tip[2] + fz * 0.04, 0.03, 0.03, 0.03, yaw, 0, FV.gold);
      }
    },
    foot: (v) => [v.a - FVG_PIN_RUN / 2 - 1, v.a + FVG_PIN_RUN / 2 + 1, -2.6, -0.4],
  },
};

// How the debug camera (vignettes.ts Vignettes.view) watches each: how far back, how high, and how
// high it looks.
export const FVG_VIEW: Record<FvgK, [number, number, number]> = {
  balloonSeller: [6.5, 2.2, 1.8], tourGuide: [10, 2.6, 1.3], marchingBand: [10, 2.6, 1.3], fireworks: [13, 1.7, 7],
  waffleStand: [7, 2.2, 1.2], touristPhoto: [6.5, 2.0, 1.0], pinwheels: [8, 2.0, 0.8],
};
