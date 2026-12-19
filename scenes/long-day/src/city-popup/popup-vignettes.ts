// The pop-up town's own street vignettes (vignettes.ts POP_IN), little scenes of paper and card that
// play near the truck in Storybrook: a boy throwing a paper plane, a fan dancer, a busker pulling a
// paper chain from a hat, a child working a fortune teller on a bench, a flock of origami cranes over
// the park, a lantern procession after dark, people popping paper umbrellas open in the rain and a
// birthday party with a pop-up cake. Each is a vignette kind as vignettes.ts describes them: placed
// on a block side's frontage for its district, hour and weather, and posed as a function of its own
// clock. Their people are the town's paper dolls (figure.ts, popup-figures.ts), and their props are
// boxes of the vignettes' mesh in the kindergarten collage's construction paper (popup-collage.ts KG),
// cut big and plain as a child cuts them.
import { KG } from "./popup-palette.ts";
import { walkSwing } from "../bodies.ts";
import type { Figures } from "../figure.ts";
import type { V3 } from "../bodies.ts";
import { pick } from "../rng.ts";
import { shade } from "../colour.ts";
import type { GPt } from "../citygraph.ts";
import { PK, cityDoors } from "../cityprobes.ts";
import { SIM_DT } from "../sim.ts";
import { P, Y0, along, cast, castAt, city, clamp01, day, doorN, extra, faceCorner, frameOf, freeSpot, furniture, graph, lerp, ramp, release, roundCorner, sideFace, sideOk, sitting, spanOf, toStreet, vEase, wet } from "../vignettekit.ts";
import type { Ctx, Kind, Vig } from "../vignettes.ts";

export type PvgK = "planeBoy" | "fanDancer" | "chainBusker" | "fortuneTeller" | "craneFlock" | "lanterns" | "paperBrollies" | "birthday";

// The collage's paper, its black, a lolly stick's brown and a paper lantern's colours.
const PVG_PAPER = [KG.red, KG.blue, KG.yellow, KG.green, KG.pink, KG.purple, KG.orange, KG.sky];
const PVG_DARK = KG.black, PVG_STICK = KG.brown;
const PVG_LANTERN_COLS = [KG.orange, KG.red, KG.yellow, KG.pink, KG.lime];
// The paper-plane boy throws every PVG_PLANE_T s from one end of his stretch and runs to the other,
// PVG_PLANE_RUN m away, where the plane comes down.
const PVG_PLANE_T = 8, PVG_PLANE_RUN = 7;
// The fan dancer's fan: its sticks' length (m), how many sticks it has, and the pairs of colours its
// pleats can take by turns.
const PVG_FAN_R = 1.1, PVG_FAN_N = 11;
const PVG_FAN_COLS = [[KG.red, KG.yellow], [KG.blue, KG.white], [KG.pink, KG.purple], [KG.green, KG.yellow], [KG.orange, KG.red]];
// The busker's paper chain: a link's length, how much one pull draws out of the hat and how long a
// pull takes (rising for its first 0.6 s), and the pile on the pavement, which runs in rows
// PVG_PILE_ROW m long, PVG_PILE_ROWS of them across, and keeps only its last PVG_PILE_MAX m.
const PVG_LINK = 0.16, PVG_PULL = 0.75, PVG_PULL_T = 1.0, PVG_PILE_ROW = 1.2, PVG_PILE_ROWS = 4, PVG_PILE_MAX = 4.5;
// The crane flock: how many cranes fly in it.
const PVG_CRANES = 7;
// The lantern procession: how many walk in the line, how far apart and how fast (m/s).
const PVG_LANTERNS = 6, PVG_LANTERN_GAP = 1.7, PVG_LANTERN_PACE = 0.8;
// The umbrellas: three people come out of a door, one every PVG_BROLLY_GAP s.
const PVG_BROLLY_GAP = 3.2;
// The birthday party's phrase repeats every PVG_PARTY_T s.
const PVG_PARTY_T = 16;
const PVG_PT: GPt = { x: 0, z: 0, h: 0 };

const pvgTown = (c: Ctx) => c.plan.style.theme?.id === "popup";
// A flat bar of card from a to b, `w` across and `h` thick, its broad faces up when h is the thinner.
function pvgBar(F: Figures, ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, h: number, col: number) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dz);
  F.box((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, Math.hypot(L, dy), h, w, Math.atan2(-dz, dx), Math.atan2(dy, L), col);
}
// An eased rise that overshoots and settles (0 to 1 over u from 0 to 1), for things that pop.
function pvgPop(u: number) { const x = clamp01(u) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; }
// A paper plane centred at (x, y, z), heading yaw, its nose pitched up by `pitch` and banked by `roll`:
// a white keel under two wings with a little dihedral.
function pvgPlane(F: Figures, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, col: number) {
  const L = 0.55, rx = Math.sin(yaw), rz = Math.cos(yaw);
  F.box(x, y - 0.04, z, L, 0.08, 0.012, yaw, pitch, KG.white, roll);
  for (const k of [-1, 1]) F.box(x + rx * k * 0.085, y - k * Math.sin(roll) * 0.085, z + rz * k * 0.085, L * 0.9, 0.008, 0.16, yaw, pitch, col, roll - k * 0.2);
}
// An origami crane at (x, y, z) heading h, its wings raised by `flap` (rad): a diamond body, a neck
// with its head bent down, a tail swept up and two wings.
function pvgCrane(F: Figures, x: number, y: number, z: number, h: number, flap: number, col: number) {
  const S = 2, fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
  F.box(x, y, z, 0.3 * S, 0.08 * S, 0.08 * S, h, 0, col, Math.PI / 4);
  const nx = x + fx * 0.14 * S, nz = z + fz * 0.14 * S, hx = nx + fx * 0.16 * S, hz = nz + fz * 0.16 * S;
  F.seg(nx, y, nz, hx, y + 0.16 * S, hz, 0.025 * S, col);
  F.seg(hx, y + 0.16 * S, hz, hx + fx * 0.07 * S, y + 0.12 * S, hz + fz * 0.07 * S, 0.025 * S, col);
  const tx = x - fx * 0.14 * S, tz = z - fz * 0.14 * S;
  F.seg(tx, y, tz, tx - fx * 0.18 * S, y + 0.14 * S, tz - fz * 0.18 * S, 0.025 * S, col);
  // (A wing's roll lowers its right side, so the right wing rolls by -flap to rise and the left by +flap.)
  const d = 0.04 * S + 0.18 * S;
  for (const k of [-1, 1]) F.box(x + rx * k * Math.cos(flap) * d, y + Math.sin(flap) * d, z + rz * k * Math.cos(flap) * d, 0.16 * S, 0.008, 0.36 * S, h, 0, col, -k * flap);
}
// A paper umbrella on a bamboo shaft from `hand` up to `top`: ten panels round the top, hanging
// furled along the shaft at k = 0 and spread at k = 1 (more than 1 spreads them flatter, as it
// overshoots in popping open).
function pvgBrolly(F: Figures, hand: V3, top: V3, col: number, k: number, yaw: number) {
  const N = 10, R = 0.6, th = lerp(1.45, 0.28, k), w = lerp(0.04, 2 * R * Math.sin(Math.PI / N) * 0.62, clamp01(k));
  F.seg(hand[0], hand[1], hand[2], top[0], top[1], top[2], 0.025, PVG_STICK);
  for (let j = 0; j < N; j++) {
    const ang = yaw + j * 2 * Math.PI / N, r = Math.cos(th) * R / 2;
    F.box(top[0] + Math.cos(ang) * r, top[1] - Math.sin(th) * R / 2, top[2] - Math.sin(ang) * r, R, 0.012, w, ang, -th, j % 2 ? col : shade(col, 0.85));
  }
  F.box(top[0], top[1] + 0.02, top[2], 0.07, 0.05, 0.07, yaw, 0, KG.white);
}
// The busker's chain drawn out by time t (m), as pulls rise and rest.
function pvgPulled(t: number) { const n = Math.floor(t / PVG_PULL_T); return n * PVG_PULL + PVG_PULL * vEase(clamp01((t - n * PVG_PULL_T) / 0.6)); }
// A point `g` m along the busker's pile from its free end, in vignette v's frontage (a, n), and how
// high: rows to and fro along the pavement on his right, a layer's rows lying between the last's.
function pvgPile(v: Vig, g: number): [number, number, number] {
  const row = Math.floor(g / PVG_PILE_ROW), w = g - row * PVG_PILE_ROW, layer = Math.floor(row / PVG_PILE_ROWS), ri = row % PVG_PILE_ROWS;
  return [v.a + 0.55 + (ri % 2 ? PVG_PILE_ROW - w : w), v.n - 0.2 - ri * 0.22 + (layer % 2) * 0.11, Y0 + 0.03 + (layer % 2) * 0.04];
}

export const PVG_KINDS: Record<PvgK, Kind> = {
  // A boy throws a paper plane along the pavement: he winds up and throws, and it glides away,
  // weaving, and comes down 7 m on. He runs after it, picks it up, turns and throws it back the
  // other way.
  planeBoy: {
    w: (d, c) => (pvgTown(c) && city(d, "residential", "park") && !wet(c) && c.w.storm < 0.5 && day(c, 8, 19) ? 2.0 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, PVG_PLANE_RUN + 2, -2.4, -0.4, r);
      if (a === null) return false;
      v.a = a; v.n = -1.4; cast(r, v.c); v.c.push(pick(r, PVG_PAPER));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), cyc = Math.floor(t / PVG_PLANE_T), u = t - cyc * PVG_PLANE_T, dir = cyc % 2 ? -1 : 1;
      const a0 = v.a - dir * PVG_PLANE_RUN / 2, a1 = v.a + dir * PVG_PLANE_RUN / 2, land = a1 + dir * 0.45;
      // The boy: winding up (to 0.6 s), throwing (to 0.85 s), watching, running after it (2.2 to
      // 5.2 s), bending to pick it up (to 6 s) and turning back (to 6.8 s).
      const run = ramp(u, 2.2, 5.2), running = u > 2.2 && u < 5.2, bend = Math.sin(Math.PI * ramp(u, 5.2, 6.0)), turn = vEase(ramp(u, 6.0, 6.8));
      const a = lerp(a0, a1, run), [x, z] = P(f, a, v.n), ws = walkSwing(run * PVG_PLANE_RUN / 0.62, true);
      const armR = u < 0.6 ? lerp(0.6, -0.9, vEase(ramp(u, 0, 0.6))) : u < 0.85 ? lerp(-0.9, 2.3, vEase(ramp(u, 0.6, 0.85))) : u < 2.2 ? lerp(2.3, 0.2, vEase(ramp(u, 0.85, 1.6))) : running ? ws.arms[1] : u < 5.6 ? 0.5 : 1.1;
      const lean = u < 0.6 ? -0.15 * ramp(u, 0, 0.6) : u < 1.2 ? 0.2 : running ? 0.15 : 0.9 * bend;
      F.person({ x, z, s: 0.62, yaw: along(f, dir) + turn * Math.PI, y: Y0 + (running ? ws.bob : 0), legs: running ? ws.legs : [0, 0], arms: [running ? ws.arms[0] : 0.2 + 0.3 * bend, armR], lean, nod: 0.2 * bend, ...castAt(v, 0) });
      // The plane: in his hand until he throws it and from when he picks it up; gliding (0.8 to 3.6
      // s), rising a little and weaving; then lying where it came down.
      const col = v.c[4], hr = F.handR;
      if (u < 0.8 || u >= 5.6) { const y = along(f, dir) + (u >= 5.6 ? turn * Math.PI : 0); pvgPlane(F, hr[0] + Math.cos(y) * 0.12, hr[1] + 0.04, hr[2] - Math.sin(y) * 0.12, y, 0.2, 0, col); return; }
      if (u < 3.6) {
        const k = (u - 0.8) / 2.8, hAt = (q: number) => lerp(Y0 + 0.95, Y0 + 0.03, q * q) + 0.55 * Math.sin(Math.PI * q) * (1 - 0.3 * q);
        const pa = lerp(a0 + dir * 0.4, land, 1 - (1 - k) ** 1.6), [px, pz] = P(f, pa, v.n + 0.35 * Math.sin(2 * Math.PI * k));
        const pitch = Math.atan2(hAt(Math.min(1, k + 0.02)) - hAt(k), 0.02 * 7 * 1.6 * (1 - k) ** 0.6 + 0.02);
        pvgPlane(F, px, hAt(k), pz, along(f, dir) - 0.35 * Math.cos(2 * Math.PI * k) * dir, pitch, 0.4 * Math.sin(2 * Math.PI * k), col);
        return;
      }
      const [px, pz] = P(f, land, v.n);
      pvgPlane(F, px, Y0 + 0.035, pz, along(f, dir) + 0.3, 0, 0, col);
    },
    foot: (v) => [v.a - PVG_PLANE_RUN / 2 - 1, v.a + PVG_PLANE_RUN / 2 + 1, -2.4, -0.4],
  },

  // A street performer dances with a giant concertina fan: they raise it shut, flick it open over
  // their head and sway with it, snap it shut, twirl, and open it again in front of them to flutter
  // it before it shuts. Two people watch and clap, and an upturned hat waits for coins.
  fanDancer: {
    w: (d, c) => (pvgTown(c) && city(d, "commercial", "downtown", "park") && !wet(c) && day(c, 9, 21) ? 1.8 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 4.6, -2.8, -0.3, r);
      if (a === null) return false;
      v.a = a; v.n = -1.2; cast(r, v.c);
      v.c.push(...pick(r, PVG_FAN_COLS));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), u = t % 10;
      // (A ten-second phrase. The fan opens over 1.5 to 2.4 s and shuts at 5 to 5.6 s; the dancer twirls
      // at 5.7 to 6.9 s; it opens again at 7 to 7.8 s, flutters, and shuts at 9.3 to 9.9 s.)
      const open1 = vEase(ramp(u, 1.5, 2.4)) * (1 - vEase(ramp(u, 5, 5.6))), open2 = vEase(ramp(u, 7, 7.8)) * (1 - vEase(ramp(u, 9.3, 9.9)));
      const flutter = u > 7.8 && u < 9.3 ? 0.15 * (1 + Math.sin((u - 7.8) * 10)) : 0, spread = Math.PI * Math.max(open1, open2 * (1 - flutter));
      const sway = Math.sin(u * 1.6) * open1, spin = vEase(ramp(u, 5.7, 6.9)) * Math.PI * 2;
      const armR = u < 5.6 ? lerp(0.4, 2.6, vEase(ramp(u, 0.4, 1.4))) : u < 9.4 ? lerp(2.6, 1.4, vEase(ramp(u, 5.6, 6.4))) : lerp(1.4, 0.4, vEase(ramp(u, 9.4, 10)));
      const [x, z] = P(f, v.a, v.n), step = Math.sin(u * 3.2) * 0.25;
      F.person({ x, z, yaw: toStreet(f) + spin + sway * 0.3, legs: [step, -step], arms: [0.6 + 0.5 * Math.sin(u * 1.6 + 1), armR], armOut: [0.7, 0.3 + sway * 0.3], tilt: -sway * 0.12, nod: -0.15, ...castAt(v, 0) });
      // The fan, pivoting in the right hand, in the upright plane along the pavement, a little in
      // front of the dancer: its sticks from the pivot, and its leaf in pleats of the two colours by
      // turns, each a touch nearer or further from the street, as the folds lie.
      const hr = F.handR, sx = -f.rx, sz = -f.rz, px = hr[0] + sx * 0.12, py = hr[1], pz = hr[2] + sz * 0.12;
      const base = Math.PI / 2 + sway * 0.6 + (u > 7 ? 0.4 * Math.sin((u - 7) * 2) : 0), R = PVG_FAN_R;
      for (let i = 0; i < PVG_FAN_N; i++) {
        const ph = base - spread / 2 + spread * i / (PVG_FAN_N - 1), ca = Math.cos(ph), sa = Math.sin(ph), dep = (i % 2 ? 1 : -1) * 0.012;
        F.seg(px, py, pz, px + f.fx * ca * R * 0.42, py + sa * R * 0.42, pz + f.fz * ca * R * 0.42, 0.02, PVG_STICK);
        const rm = R * 0.7;
        F.box(px + f.fx * ca * rm + sx * dep, py + sa * rm, pz + f.fz * ca * rm + sz * dep, R * 0.6, Math.max(0.02, rm * spread / (PVG_FAN_N - 1) * 1.3), 0.01, f.h0, ph, i % 2 ? v.c[4] : v.c[5]);
      }
      // Two who watch, turned to the dancer, clapping when the fan has opened and when the phrase ends.
      const clap = (u > 2.4 && u < 3.6) || u > 9.4, cl = 0.2 + 0.3 * Math.abs(Math.sin(t * 12));
      for (let i = 0; i < 2; i++) {
        const [wx, wz] = P(f, v.a + (i ? 1.8 : -1.7), -2.5), s = i ? 0.64 : 1;
        F.person({ x: wx, z: wz, s, yaw: Math.atan2(-(z - wz), x - wx), arms: clap ? [1.2, 1.2] : [0.1, 0.1], fore: clap ? [1.5, 1.5] : null, foreOut: clap ? [-cl, cl] : [0, 0], nod: -0.1, ...extra(v, i) });
      }
      // The hat, upturned for coins.
      const [hx, hz] = P(f, v.a + 0.8, v.n - 0.7);
      F.box(hx, Y0 + 0.07, hz, 0.22, 0.14, 0.22, f.h0, 0, PVG_DARK); F.box(hx, Y0 + 0.14, hz, 0.34, 0.015, 0.34, f.h0, 0, PVG_DARK);
    },
    foot: (v) => [v.a - 2.3, v.a + 2.4, -2.8, -0.3],
  },

  // A busker holds out a top hat and pulls a paper chain out of it, hand over hand, more and more of
  // it, the links in three colours by turns. It falls from his hand and piles up on the pavement
  // beside him, and a child watches.
  chainBusker: {
    w: (d, c) => (pvgTown(c) && city(d, "commercial", "downtown", "park") && !wet(c) && day(c, 9, 20) ? 1.8 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 3.8, -2.7, -0.3, r);
      if (a === null) return false;
      v.a = a - 0.6; v.n = -1.1; cast(r, v.c);
      const c1 = pick(r, PVG_PAPER), c2 = pick(r, PVG_PAPER.filter((x) => x !== c1)); v.c.push(c1, c2, pick(r, PVG_PAPER.filter((x) => x !== c1 && x !== c2)));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), [x, z] = P(f, v.a, v.n), fr = (t % PVG_PULL_T) / PVG_PULL_T;
      const armR = fr < 0.6 ? lerp(0.9, 2.7, vEase(fr / 0.6)) : lerp(2.7, 0.9, vEase((fr - 0.6) / 0.4));
      F.person({ x, z, yaw: toStreet(f), arms: [0.9, armR], fore: [1.55, armR], armOut: [0.1, 0.25], nod: -0.2 * vEase(fr < 0.6 ? fr / 0.6 : 1 - (fr - 0.6) / 0.4), ...castAt(v, 0) });
      // The hat in his left hand, its crown down; the chain comes out of its mouth (H).
      const hl = F.handL, hr: V3 = [F.handR[0], F.handR[1], F.handR[2]];
      F.box(hl[0], hl[1] - 0.02, hl[2], 0.22, 0.2, 0.22, f.h0, 0, PVG_DARK); F.box(hl[0], hl[1] + 0.08, hl[2], 0.34, 0.02, 0.34, f.h0, 0, PVG_DARK);
      const H: V3 = [hl[0], hl[1] + 0.09, hl[2]];
      // The chain, from its free end in the pile to the hat: up to his right hand (s1), down to where
      // it lands on the pile (s2), and along the pile. Links sit at fixed places along it from its free
      // end, so they ride along it as it is drawn out; the pile keeps its last PVG_PILE_MAX m.
      const out = 0.4 + pvgPulled(t), s1 = Math.hypot(hr[0] - H[0], hr[1] - H[1], hr[2] - H[2]);
      const gTot = Math.max(0, out - s1 - (hr[1] - Y0)), [da, dn, dy] = pvgPile(v, gTot), [dx, dz] = P(f, da, dn), s2 = Math.hypot(dx - hr[0], dy - hr[1], dz - hr[2]);
      const k0 = Math.max(0, Math.ceil((gTot - PVG_PILE_MAX) / PVG_LINK)), k1 = Math.floor(out / PVG_LINK);
      for (let k = k0; k <= k1; k++) {
        const u = out - k * PVG_LINK, col = v.c[4 + (k % 3)], h = PVG_LINK * 0.45;
        let p: V3, q: V3;
        if (u <= s1 + s2) {
          const [A, B, L, w] = u <= s1 ? [H, hr, s1, u] : [hr, [dx, dy, dz] as V3, s2, u - s1];
          const e = [(B[0] - A[0]) / L, (B[1] - A[1]) / L, (B[2] - A[2]) / L], c = [A[0] + e[0] * w, A[1] + e[1] * w, A[2] + e[2] * w];
          p = [c[0] - e[0] * h, c[1] - e[1] * h, c[2] - e[2] * h]; q = [c[0] + e[0] * h, c[1] + e[1] * h, c[2] + e[2] * h];
        } else {
          const g = k * PVG_LINK, [a0, n0, y0] = pvgPile(v, Math.max(0, g - h)), [a1, n1, y1] = pvgPile(v, g + h), [x0, z0] = P(f, a0, n0), [x1, z1] = P(f, a1, n1);
          p = [x0, y0, z0]; q = [x1, y1, z1];
        }
        // (Each link a loop of paper strip: by turns flat and on edge, as the loops link.)
        pvgBar(F, p[0], p[1], p[2], q[0], q[1], q[2], k % 2 ? 0.09 : 0.015, k % 2 ? 0.015 : 0.09, col);
      }
      // The child watching, eyes on the rising hand.
      const [cx, cz] = P(f, v.a - 1.5, v.n - 1.1);
      F.person({ x: cx, z: cz, s: 0.64, yaw: Math.atan2(-(z - cz), x - cx), arms: [0.15, 0.15], nod: -0.25 - 0.15 * Math.sin(t * 2 * Math.PI / PVG_PULL_T), ...extra(v, 0) });
    },
    foot: (v) => [v.a - 2.1, v.a + 2.3, -2.7, -0.3],
  },

  // Two children sit on a bench with a paper fortune teller. One works it while the other picks a
  // colour, opening it one way and the other as they count; the other picks a number, the first
  // lifts a flap and reads the fortune, and both laugh.
  fortuneTeller: {
    w: (d, c) => (pvgTown(c) && city(d, "park", "residential", "commercial") && !wet(c) && day(c, 9, 19) ? 1.8 : 0), trigger: 0,
    place(v, c, r, V) {
      const b = furniture(c, v.bx, v.bz, v.side, PK.bench, V);
      if (!b.length) return false;
      [v.a, v.n] = pick(r, b); cast(r, v.c); cast(r, v.c);
      const cols = PVG_PAPER.slice();
      for (let i = 0; i < 4; i++) v.c.push(cols.splice(Math.floor(r() * cols.length), 1)[0]);
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), u = t % 9;
      // (A nine-second phrase: a colour picked (0.2 to 1.2 s), counted out in eight openings (1.2 to
      // 4.4 s), a number picked (4.4 to 5.4 s), a flap lifted and read (5.4 to 6.4 s), the laugh (6.4
      // to 7.6 s).)
      const counting = u > 1.2 && u < 4.4, i8 = Math.floor((u - 1.2) / 0.4), open = counting ? Math.sin(Math.PI * ((u - 1.2) / 0.4 - i8)) : 0;
      const pointing = (u > 0.2 && u < 1.2) || (u > 4.4 && u < 5.4), read = Math.sin(Math.PI * ramp(u, 5.4, 6.4)), laugh = u > 6.4 && u < 7.6 ? Math.abs(Math.sin((u - 6.4) * 9)) : 0;
      const cy = toStreet(f) - 0.45, [x, z] = P(f, v.a - 0.35, v.n + 0.17);
      F.person({ x, z, s: 0.66, yaw: cy, ...sitting(0.5), y: Y0 + 0.03 * laugh, arms: [1.1, 1.1], fore: [1.5 + 0.1 * open, 1.5 + 0.1 * open], foreOut: [-0.5, 0.5], nod: 0.3 + 0.3 * read - 0.3 * laugh, ...castAt(v, 0) });
      // The fortune teller between their hands: four pockets in the four colours, parting along one
      // way or the other by turns as it is worked, the white inside showing between them.
      const fx = Math.cos(cy), fz = -Math.sin(cy), rx = Math.sin(cy), rz = Math.cos(cy);
      const C: V3 = [(F.handL[0] + F.handR[0]) / 2, (F.handL[1] + F.handR[1]) / 2 + 0.08, (F.handL[2] + F.handR[2]) / 2];
      const gX = counting && i8 % 2 === 0 ? 0.06 * open : 0, gZ = counting && i8 % 2 ? 0.06 * open : 0;
      for (let q = 0; q < 4; q++) {
        const sxq = q & 1 ? 1 : -1, szq = q & 2 ? 1 : -1, ox = sxq * (0.05 + gX), oz = szq * (0.05 + gZ), lift = q === 3 ? 0.08 * read : 0;
        F.box(C[0] + fx * ox + rx * oz, C[1] + lift, C[2] + fz * ox + rz * oz, 0.095, 0.1, 0.095, cy, -sxq * gX * 5 - (q === 3 ? 0.8 * read : 0), v.c[8 + q], szq * gZ * 5);
      }
      if (gX + gZ > 0.01 || read > 0.1) F.box(C[0], C[1] - 0.01, C[2], 0.12, 0.02, 0.12, cy, 0, KG.white);
      // The friend beside them, turned to them: pointing to pick, and laughing at the fortune.
      const [x2, z2] = P(f, v.a + 0.4, v.n + 0.17), pt = pointing ? 1 : 0;
      F.person({ x: x2, z: z2, s: 0.64, yaw: toStreet(f) + 0.45, ...sitting(0.5), y: Y0 + 0.04 * laugh, arms: laugh ? [2.4, 2.4] : [0.9, 0.9 + 0.6 * pt], fore: laugh ? null : [1.4, 1.4 + 0.2 * pt], tilt: 0.1 * laugh, nod: 0.2 - 0.4 * laugh, ...castAt(v, 1) });
    },
  },

  // A flock of origami cranes in a V flies round over the park, beating their paper wings, out over
  // the street on one side of their loop and back in over the trees.
  craneFlock: {
    w: (d, c) => (pvgTown(c) && d === "park" && c.w.rain < 0.3 && c.w.storm < 0.5 && day(c, 7, 19) ? 2.2 : 0), trigger: 0,
    place(v, c, r) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      v.a = spanOf(v.bx, v.bz, v.side).mid; v.n = 0;
      for (let i = 0; i < PVG_CRANES; i++) v.c.push(pick(r, PVG_PAPER));
      v.c.push(r() * Math.PI * 2);
      return true;
    },
    draw(v, F, t) {
      // The leader goes round an ellipse 15 m along the frontage by 9 m across, its middle 6 m in over
      // the park, so the loop comes out to the kerb; the rest follow in a V behind it.
      const f = frameOf(v.bx, v.bz, v.side, v.a), ph = t * 0.24 + v.c[PVG_CRANES];
      const da = 15 * Math.cos(ph), dn = 6 + 9 * Math.sin(ph), ta = -15 * Math.sin(ph), tn = 9 * Math.cos(ph);
      const lx = f.ox + f.fx * da + f.rx * dn, lz = f.oz + f.fz * da + f.rz * dn, h = Math.atan2(-(f.fz * ta + f.rz * tn), f.fx * ta + f.rx * tn);
      const hx = Math.cos(h), hz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h);
      for (let i = 0; i < PVG_CRANES; i++) {
        const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1, back = rank * 1.3, lat = side * rank * 1.0;
        const y = 7.5 + 0.6 * Math.sin(t * 0.5 + i) - rank * 0.15, flap = 0.55 * Math.sin(t * 7 + i * 1.3);
        pvgCrane(F, lx - hx * back + rx * lat, y, lz - hz * back + rz * lat, h, flap, v.c[i]);
      }
    },
    foot: () => null,
  },

  // After dark a line of people carrying paper lanterns on poles walks slowly round a block, adults
  // and children, the lanterns swinging as they go.
  lanterns: {
    w: (d, c) => (pvgTown(c) && city(d, "residential", "commercial", "downtown", "park") && (c.hour >= 19 || c.hour < 5) && c.w.rain < 0.5 ? 2.0 : 0), trigger: 0,
    place(v, c, r) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const sp = spanOf(v.bx, v.bz, v.side);
      if (sp.a1 - sp.a0 < 20) return false;
      v.a = sp.a0 + 2 + PVG_LANTERN_GAP * (PVG_LANTERNS - 1); v.n = -0.7;   // (inside the signal posts and the trees)
      for (let i = 0; i < PVG_LANTERNS; i++) v.c.push(pick(r, PVG_LANTERN_COLS));
      v.st = [0, v.a]; v.pst = v.st.slice();
      return true;
    },
    step(v) { v.st[1] += PVG_LANTERN_PACE * SIM_DT; roundCorner(v); },
    draw(v, F, t, D) {
      const G = graph();
      for (let i = 0; i < PVG_LANTERNS; i++) {
        // (A walker behind the corner the leader has turned is on the side before, back from its corner.)
        let fc = sideFace(G, v.bx, v.bz, v.side), a = D.st[1] - i * PVG_LANTERN_GAP;
        for (let k = 0; k < 4; k++) {
          const g = G.prevFace(fc), [gEnd, start] = faceCorner(G, g, v.n);
          if (a >= start) break;
          a = gEnd - (start - a); fc = g;
        }
        const q = G.facePt(fc, a, v.n, PVG_PT), s = i % 3 === 1 ? 0.66 : 1, ws = walkSwing(t * PVG_LANTERN_PACE / s + i * 0.37), yaw = q.h;
        F.person({ x: q.x, z: q.z, s, yaw, y: Y0 + ws.bob * s, legs: ws.legs, arms: [ws.arms[0], 1.3], fore: [ws.arms[0], 2.0], ...extra(v, i) });
        // The pole from the right hand, forward and up; the lantern hanging from its tip, swinging.
        const hr = F.handR, fx = Math.cos(yaw), fz = -Math.sin(yaw), tx = hr[0] + fx * 0.45 * s, ty = hr[1] + 0.75 * s, tz = hr[2] + fz * 0.45 * s;
        F.seg(hr[0], hr[1], hr[2], tx, ty, tz, 0.025, PVG_STICK);
        const sw = 0.07 * Math.sin(t * 3 + i * 1.7), lx = tx + fx * sw, lz = tz + fz * sw, ly = ty - 0.3;
        F.seg(tx, ty, tz, lx, ly + 0.18, lz, 0.015, PVG_DARK);
        if (D.night) F.glow(lx, ly, lz, 0.3, 0.34, 0.3, yaw, v.c[i]); else F.box(lx, ly, lz, 0.3, 0.34, 0.3, yaw, 0, v.c[i]);
        for (const dy of [-0.18, 0.18]) F.box(lx, ly + dy, lz, 0.32, 0.05, 0.32, yaw, 0, PVG_DARK);
      }
    },
    foot: () => null,
  },

  // In the rain three people come out of a door one after another. Each looks up at the sky and
  // pops a paper umbrella open in one motion, its panels flicking out past flat and back, then
  // turns and walks off under it.
  paperBrollies: {
    w: (d, c) => (pvgTown(c) && city(d, "commercial", "downtown", "residential") && c.w.rain > 0.3 ? 2.4 : 0), trigger: 0,
    place(v, c, r, V) {
      if (!sideOk(c, v.bx, v.bz, v.side)) return false;
      const door = cityDoors(c.probes, c.plan, v.bx, v.bz)[v.side], sp = spanOf(v.bx, v.bz, v.side);
      if (!door || door.y !== undefined || door.a < sp.a0 + 6 || door.a > sp.a1 - 6 || V.clashes(v.bx, v.bz, v.side, door.a - 4, door.a + 4, -2.5, 0)) return false;
      v.a = door.a; v.n = doorN(v, door.n);
      for (let i = 0; i < 3; i++) cast(r, v.c);
      for (let i = 0; i < 3; i++) v.c.push(pick(r, PVG_PAPER));
      return true;
    },
    // (Each walks on as one of the crowd 6.5 s after coming out.)
    step(v, c, V) {
      for (let i = 0; i < 3; i++) {
        const u = v.t - (0.5 + i * PVG_BROLLY_GAP), dir = i % 2 ? -1 : 1;
        if (u > 6.5) release(v, i, V, { a: v.a + (i - 1) * 0.25 + dir * (u - 2.6) * 1.1, n: v.n - 1.0, dir, ...castAt(v, i), umbrella: v.c[12 + i] });
      }
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a);
      for (let i = 0; i < 3; i++) {
        const u = t - (0.5 + i * PVG_BROLLY_GAP), dir = i % 2 ? -1 : 1;
        if (u < 0 || v.rel & (1 << i)) continue;
        // (Out of the door to 1 s, looking up to 1.6 s, the pop over 0.25 s, turning to 2.6 s, then walking.)
        const out = clamp01(u), walking = u > 2.6, k = pvgPop((u - 1.6) / 0.25), turn = vEase(ramp(u, 1.85, 2.6));
        const a = v.a + (i - 1) * 0.25 + (walking ? dir * (u - 2.6) * 1.1 : 0), [x, z] = P(f, a, lerp(v.n - 0.15, v.n - 1.0, out));
        const ws = walkSwing(u < 1 ? u * 1.1 : (u - 2.6) * 1.1), moving = u < 1 || walking, raise = vEase(ramp(u, 1.0, 1.5));
        const yaw = lerp(toStreet(f), along(f, dir), turn);
        F.person({ x, z, yaw, y: Y0 + (moving ? ws.bob : 0), legs: moving ? ws.legs : [0, 0], arms: [moving ? ws.arms[0] : 0.05, lerp(0.5, 1.3, raise)], fore: [moving ? ws.arms[0] : 0.05, lerp(0.5, 2.3, raise)], nod: -0.4 * Math.sin(Math.PI * ramp(u, 1.0, 1.9)), ...castAt(v, i) });
        const hr: V3 = [F.handR[0], F.handR[1], F.handR[2]];
        pvgBrolly(F, hr, [hr[0], hr[1] + 0.55, hr[2]], v.c[12 + i], u < 1.6 ? 0 : k, yaw);
      }
    },
    foot: (v) => [v.a - 1.0, v.a + 1.0, -1.4, 0],
    done: (v) => (v.rel & 7) === 7,
  },

  // A birthday party on the pavement: a trestle table with a pop-up card on it, which opens flat
  // and a three-tier cake rises out of it, candles lit. The guests clap, the birthday child blows
  // the candles out and everyone cheers; later the card folds shut, and opens again.
  birthday: {
    w: (d, c) => (pvgTown(c) && city(d, "residential", "park") && !wet(c) && day(c, 11, 18) ? 1.6 : 0), trigger: 0,
    place(v, c, r, V) {
      const a = freeSpot(V, c, v.bx, v.bz, v.side, 4.6, -2.7, -0.2, r);
      if (a === null) return false;
      v.a = a; v.n = -1.5;
      for (let i = 0; i < 3; i++) cast(r, v.c);
      // (The cloth in a plain sheet of paper, the cake and the card in bright ones.)
      v.c.push(pick(r, [KG.white, KG.yellow, KG.sky, KG.lime]), pick(r, PVG_PAPER), pick(r, PVG_PAPER));
      for (let i = 0; i < 3; i++) v.c.push(pick(r, PVG_PAPER));
      return true;
    },
    draw(v, F, t) {
      const f = frameOf(v.bx, v.bz, v.side, v.a), u = t % PVG_PARTY_T, top = Y0 + 0.74;
      // (The phrase: the card opens at 1.2 to 1.8 s and the tiers pop up after it; clapping to 6 s;
      // the candles blown out at 6 to 7.5 s; cheering to 9.5 s; the card folds shut at 14 to 15 s.)
      const shut = vEase(ramp(u, 14, 15)), card = vEase(ramp(u, 1.2, 1.8)) * (1 - shut), clap = u > 2.7 && u < 6;
      const blow = Math.sin(Math.PI * ramp(u, 6, 7.5)), cheer = u > 7.5 && u < 9.5 ? Math.abs(Math.sin((u - 7.5) * 6)) : 0, lit = u > 2 && u < 7.2;
      // The trestle table: its top, and an A-frame of legs at either end.
      const [tx, tz] = P(f, v.a, v.n);
      F.box(tx, top - 0.02, tz, 1.8, 0.04, 0.75, f.h0, 0, v.c[12]);
      for (const e of [-0.7, 0.7]) for (const s of [-1, 1]) {
        const [x0, z0] = P(f, v.a + e, v.n + s * 0.3), [x1, z1] = P(f, v.a + e, v.n);
        F.seg(x0, Y0, z0, x1, top - 0.04, z1, 0.04, PVG_STICK);
      }
      // The card: two halves hinged along its middle, upright together when shut, flat when open.
      const al = (1 - card) * Math.PI / 2 * 0.95;
      for (const j of [-1, 1]) F.box(tx + f.rx * j * Math.cos(al) * 0.25, top + 0.005 + Math.sin(al) * 0.25, tz + f.rz * j * Math.cos(al) * 0.25, 0.7, 0.01, 0.5, f.h0, 0, v.c[14], -j * al);
      // The cake: three tiers popping up one after the other, each iced white on top; the candles.
      let y = top + 0.01;
      for (let i = 0; i < 3; i++) {
        const k = Math.max(0, pvgPop(ramp(u, 1.7 + 0.18 * i, 2.0 + 0.18 * i)) * (1 - vEase(ramp(u, 14 - 0.15 * i, 14.4 - 0.15 * i)))), h = 0.15 * k, w = [0.5, 0.38, 0.26][i];
        if (k < 0.02) break;
        F.box(tx, y + h / 2, tz, w, h, w * 0.8, f.h0, 0, v.c[13]); F.box(tx, y + h + 0.01, tz, w + 0.02, 0.02, w * 0.8 + 0.02, f.h0, 0, KG.white);
        y += h + 0.02;
        if (i === 2 && k > 0.9) for (const e of [-0.07, 0, 0.07]) {
          const [cx, cz] = P(f, v.a + e, v.n); F.box(cx, y + 0.05, cz, 0.02, 0.1, 0.02, 0, 0, KG.white);
          if (lit) F.box(cx, y + 0.14, cz, 0.045, 0.07, 0.045, 0, 0, KG.orange);
        }
      }
      // The birthday child behind the table, the guests at its ends; each in a party hat.
      const who: [number, number, number, number][] = [[0, 0.75, toStreet(f), 0.66], [-1.25, 0.05, along(f, 1), 0.62], [1.3, -0.15, along(f, -1) + 0.25, 1]];
      for (let i = 0; i < 3; i++) {
        const [ea, en, yaw, s] = who[i], [x, z] = P(f, v.a + ea, v.n + en), hop = s < 1 ? 0.08 * cheer : 0;
        const arms: [number, number] = cheer ? [2.6, 2.6] : clap ? [1.2, 1.2] : i === 0 ? [0.9, 0.9] : [0.15, 0.15], cl = 0.2 + 0.3 * Math.abs(Math.sin(t * 11 + i));
        F.person({ x, z, s, yaw, y: Y0 + hop, arms, fore: clap && !cheer ? [1.5, 1.5] : null, foreOut: clap && !cheer ? [-cl, cl] : [0, 0], lean: i === 0 ? 0.35 * blow : 0, nod: i === 0 ? 0.3 * blow : -0.1 * cheer, ...castAt(v, i) });
        const hd = F.head, hc = v.c[15 + i];
        F.box(hd[0], hd[1] + 0.18 * s, hd[2], 0.13 * s, 0.1 * s, 0.13 * s, yaw, 0, hc); F.box(hd[0], hd[1] + 0.27 * s, hd[2], 0.06 * s, 0.1 * s, 0.06 * s, yaw, 0, hc);
      }
    },
    foot: (v) => [v.a - 2.2, v.a + 2.2, -2.7, -0.3],
  },
};

// How the debug camera (vignettes.ts Vignettes.view) watches each: how far back, how high, and how
// high it looks.
export const PVG_VIEW: Record<PvgK, [number, number, number]> = {
  planeBoy: [7, 2.0, 0.9], fanDancer: [7, 2.2, 1.6], chainBusker: [6, 2.0, 1.2], fortuneTeller: [4.5, 1.6, 0.6],
  craneFlock: [20, 2.5, 5], lanterns: [9, 2.6, 1.4], paperBrollies: [7, 2.2, 1.4], birthday: [6.5, 2.2, 0.9],
};
