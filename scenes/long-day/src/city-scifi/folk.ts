// Overpost's people (FIG_STYLE.theme === "scifi", figure.ts Figures.person). A person in a tube is freight, so everybody wears a small pale
// label, and each kind is known at 20 pixels tall by one bold outline and one part that lights up after dark (plfLit):
//   clerk     a dispatcher in a pale jumpsuit with a coloured yoke, a lit visor and a lit slate under the arm
//   postie    a courier in a dark flight suit and a round helmet, with three lit canisters standing in a wide backpack
//   shopper   a short pale coat that flares to a lit hem, under a thin saucer with a lit rim, with a container that floats on a cord
//   carrier   a short jacket and big gloves behind a tower of containers that is taller than they are
//   matron    round, in a padded travel suit with the helmet pushed back, and a container under each arm
//   child     in hop boots with a lit coil under them, or with a toy ship
// About one in six is no person at all: a robot of the Sorting Hall's (one that takes parcels in, one that keeps records, one that
// approves things, one that handles freight, one that weighs it), or a visitor who came by freight (one on three long legs, one in a round
// pressure suit, one with a long neck). Who somebody is comes from their own colours, as in the other dressed towns, so they stay it from
// frame to frame and on a scrub. Everything is drawn in boxes into the crowd's own mesh. The scenes beside the route (life.ts) use the same cast.
import type { Figures } from "../figure.ts";
import { SKIRT_LAP, skirtStride } from "../bodies.ts";
import type { Body } from "../bodies.ts";
import { CURB_H } from "../grid.ts";
import { plNow } from "./clock.ts";
import { PO_LOOK } from "./scifi-palette.ts";

export type PlRobot = "pillar" | "cabinet" | "stamp" | "sorter" | "scales" | "strider" | "sack" | "longneck";
export type PlDress = "clerk" | "postie" | "shopper" | "carrier" | "matron" | "child";
export type PlFolk = PlDress | PlRobot;
export const PL_ROBOTS: PlRobot[] = ["pillar", "cabinet", "stamp", "sorter", "scales", "strider", "sack", "longneck"];
export const PL_DRESSES: PlDress[] = ["clerk", "postie", "shopper", "carrier", "matron", "child"];
export const PLC = { ...PO_LOOK.c, cream: PO_LOOK.c.white };
const PLF_COATS = [PLC.accentA, PLC.accentB, PLC.teal, PLC.apricot, PLC.plum, PLC.brick, PLC.lilac];
const PLF_STRIDE = 0.36;   // how far a thigh swings inside a coat or a tunic (radians, bodies.ts skirtStride)
const PLF_LIGHT = [PLC.accentB, PLC.lilac, PLC.mint, PLC.accentA, PLC.steel];   // the shoppers' coats
const PLF_TROUSERS = PO_LOOK.trousers;
export const PLF_CARGO = [PLC.kraft, PLC.accentA, PLC.cream, PLC.apricot, PLC.lilac];   // the shells of the containers that people carry
const PLF_HEAD = 1.35;
const PLF_ODD = 6;   // (one in this many is no person)

// What lights up: `f` draws its boxes, which after dark are nearly as bright as their own colour whatever the light round them is. (The night's
// light on a side is the mean of what comes from above and from below, atmosphere.ts scifiLight, and this undoes it.)
const PLF_SHINE = ((): readonly [number, number, number] => {
  const lin = (hex: number, q: number) => ((hex >> q & 255) / 255) ** 2.2, N = PO_LOOK.night, of = (q: number) => Math.min(60, 0.65 * Math.PI / (N[7] * (lin(N[5], q) + lin(N[6], q)) / 2));
  return [of(16), of(8), of(0)];
})();
export function plfLit(F: Figures, f: () => void) { F.shine = PLF_SHINE; f(); F.shine = null; }

const plfKey = (b: Body) => Math.imul((((b.shirt * 7 + b.pants * 13 + b.skin * 3 + b.hair) >>> 0) % 997) + 1, 2654435761) >>> 0;
// Who they are, from their colours and size.
export function plfWho(b: Body): PlFolk {
  const h = plfKey(b);
  if ((h >>> 4) % PLF_ODD === 0) return PL_ROBOTS[(h >>> 9) % PL_ROBOTS.length];
  if ((b.s ?? 1) < 0.8) return "child";
  return (["clerk", "clerk", "postie", "shopper", "shopper", "shopper", "carrier", "matron", "clerk", "postie"] as const)[(h >>> 9) % 10];
}
export function plfPerson(F: Figures, b: Body) { plfDraw(F, b, plfWho(b)); }
// Draw `b` as `who`. A robot takes the pose from the same fields a person does (legs, arms, lean, tilt, turn, nod).
export function plfDraw(F: Figures, b: Body, who: PlFolk) {
  if ((PL_ROBOTS as string[]).includes(who)) plfRobot(F, b, who as PlRobot);
  else plfHuman(F, b, who as PlDress);
}

// A container, centred on (x, y, z): its corners are stepped back, a dark band goes round it, and a label on its two larger sides lights up.
export function plfParcel(F: Figures, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, c: number, label: number = PLC.neonB, pitch = 0, roll = 0) {
  F.box(x, y, z, sx, sy * 0.76, sz, yaw, pitch, c, roll); F.box(x, y, z, sx * 0.84, sy, sz * 0.84, yaw, pitch, c, roll);
  F.box(x, y, z, sx * 1.05, sy * 0.2, sz * 1.05, yaw, pitch, PLC.dark, roll);
  plfLit(F, () => (sx < sz ? F.box(x, y, z, sx * 1.09, sy * 0.36, sz * 0.36, yaw, pitch, label, roll) : F.box(x, y, z, sx * 0.36, sy * 0.36, sz * 1.09, yaw, pitch, label, roll)));
}
// A lit capsule of small freight, `k` times 0.32 m long, with a dark cap at each end.
export function plfCapsule(F: Figures, x: number, y: number, z: number, yaw: number, pitch: number, roll = 0, k = 1, c: number = PLC.neonC) {
  F.box(x, y, z, 0.13 * k, 0.13 * k, 0.32 * k, yaw, pitch, PLC.dark, roll); plfLit(F, () => F.box(x, y, z, 0.16 * k, 0.16 * k, 0.2 * k, yaw, pitch, c, roll));
}
// A lit ring that lies flat, `d` across and `w` wide: what holds up a thing that floats.
export function plfRing(F: Figures, x: number, y: number, z: number, d: number, w: number, yaw: number, c: number = PLC.neonB) {
  plfLit(F, () => { for (let i = 0; i < 6; i++) { const a = yaw + i * Math.PI / 3; F.box(x + Math.cos(a) * d * 0.43, y, z - Math.sin(a) * d * 0.43, w, w, d * 0.52, a, 0, c); } });
}

// ---- people ------------------------------------------------------------------------------------
function plfHuman(F: Figures, b: Body, who: PlDress) {
  const s = b.s ?? 1, h = plfKey(b), t = plNow(), own = (h >>> 3) % 100 * 0.37, pk = <T>(a: readonly T[], i: number) => a[(h >>> (i * 3)) % a.length];
  const legs = b.legs ?? [0, 0], arms = b.arms ?? [0, 0], coat = b.coat ?? pk(who === "shopper" ? PLF_LIGHT : PLF_COATS, 2), busy = !!b.fore || Math.max(...arms) > 1 || !!b.armOut;
  const q: Body = { ...b, hat: undefined, hatH: undefined, coat: undefined, pants: pk(PLF_TROUSERS, 4) };
  let hop = 0;
  if (who === "clerk") { q.shirt = PLC.cream; q.pants = PO_LOOK.pale; if (!busy) { q.arms = [arms[0], 0.25]; q.fore = [arms[0] + 0.15, 1.35]; } }
  else if (who === "postie") { q.shirt = PLC.ink; q.pants = PLC.ink; }
  else if (who === "shopper") { q.shirt = coat; q.legs = skirtStride([legs[0] * 0.7, legs[1] * 0.7], PLF_STRIDE); if (!busy) { q.arms = [arms[0], 0.5]; q.fore = [arms[0], 2.3]; } }
  else if (who === "carrier") { q.shirt = coat; q.lean = (b.lean ?? 0) - 0.1; if (!busy) { q.arms = [0.35, 0.35]; q.fore = [1.5, 1.5]; } }
  else if (who === "matron") { q.shirt = coat; q.pants = coat; q.bulk = 1.5; q.s = s * 0.92; q.legs = [legs[0] * 0.5, legs[1] * 0.5]; if (!busy) q.armOut = [0.35, 0.35]; q.tilt = (b.tilt ?? 0) + (legs[1] - legs[0]) * 0.12; }
  else if ((h >>> 14) % 3) {   // (in hop boots: the bounces are the steps')
    const u = Math.abs(Math.sin(b.jig !== undefined ? b.jig * 0.6 : t * 5 + own));
    hop = 0.3 + 0.75 * u; q.y = (b.y ?? CURB_H) + hop * s; q.shirt = coat; const tuck = 0.5 * u;
    q.legs = [tuck, tuck]; q.shins = [-tuck, -tuck]; q.hip = 0.8 * s; q.arms = [0.5, 0.5]; q.fore = [1.3, 1.3]; q.tilt = 0.06 * Math.sin(t * 2.5 + own);
  } else { q.shirt = coat; if (!busy) { q.arms = [arms[0], 2.6]; } }
  F.personBody(q);
  const z = q.s ?? 1, yaw = q.yaw, fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = -fz, rz = fx, lean = q.lean ?? 0, sl = Math.sin(lean), cl = Math.cos(lean), [px, py, pz] = F.hipC;
  // T: a box on the torso, d up it from the hips, f forward of its middle and r to its right. L: one on the thighs, u down along their mean line.
  const T = (d: number, f: number, r: number, sx: number, sy: number, sz: number, c: number, roll = 0) =>
    F.box(px + (fx * (sl * d + cl * f) + rx * r) * z, py + (cl * d - sl * f) * z, pz + (fz * (sl * d + cl * f) + rz * r) * z, sx * z, sy * z, sz * z, yaw, -lean, c, roll);
  const lq = q.legs ?? [0, 0], m = (lq[0] + lq[1]) / 2, sm = Math.sin(m), cm = Math.cos(m), sway = (lq[1] - lq[0]) * 0.1;
  const L = (u: number, sx: number, sy: number, sz: number, c: number) => F.box(px + fx * sm * u * z, py - cm * u * z, pz + fz * sm * u * z, sx * z, sy * z, sz * z, yaw, m, c, sway);
  // H: a box on the head, d up from its middle, f forward of it and r to its right. Heads and hats are PLF_HEAD times as large as life, to read
  // on the board.
  const G = PLF_HEAD, hy = yaw + (q.turn ?? 0), hp = lean + (q.nod ?? 0), hs = Math.sin(hp), hc = Math.cos(hp), gx = Math.cos(hy), gz = -Math.sin(hy), [ax, ay, az] = F.head;
  const H = (d: number, f: number, r: number, sx: number, sy: number, sz: number, c: number, pitch = 0) =>
    F.box(ax + (gx * (hs * d + hc * f) - gz * r) * G * z, ay + ((hc * d - hs * f) * G + 0.04) * z, az + (gz * (hs * d + hc * f) + gx * r) * G * z, sx * G * z, sy * G * z, sz * G * z, hy, -hp + pitch, c);
  const lit = (f: () => void) => plfLit(F, f), boots = (c: number) => { for (const e of [F.footL, F.footR]) F.box(e[0] + fx * 0.05 * z, e[1] + 0.09 * z, e[2] + fz * 0.05 * z, 0.27 * z, 0.2 * z, 0.17 * z, yaw, 0, c); };
  H(0, 0, 0, 0.21, 0.24, 0.2, b.skin); if (who !== "postie") { H(0.11, -0.02, 0, 0.23, 0.07, 0.22, b.hair); H(0.02, -0.09, 0, 0.06, 0.2, 0.22, b.hair); }
  T(0.4, 0, who === "postie" ? 0.1 : -0.09, 0.27 * (q.bulk ?? 1), 0.13, 0.12, PLC.cream);   // (the label, on the chest and the back)
  const hr = F.handR, hl = F.handL;
  if (who === "clerk") {
    T(0.55, 0, 0, 0.29, 0.17, 0.41, coat); T(0.63, 0, 0, 0.25, 0.09, 0.28, PLC.dark); T(0.03, 0, 0, 0.27, 0.07, 0.39, PLC.dark);   // the yoke, a high collar and a belt
    boots(PLC.dark);
    H(0.12, -0.02, 0, 0.25, 0.08, 0.25, PLC.dark); lit(() => H(0.045, 0.05, 0, 0.2, 0.085, 0.27, PLC.neonB));   // the visor, under its band
    if (!busy) { const at = (f: number, w: number, tall: number, c: number) => F.box(hr[0] + fx * 0.02 + rx * f * z, hr[1] + 0.1 * z, hr[2] + fz * 0.02 + rz * f * z, 0.44 * z, tall * z, w * z, yaw, 0.1, c); at(0.02, 0.07, 0.34, PLC.dark); lit(() => at(0.05, 0.05, 0.26, PLC.neonB)); }
  } else if (who === "postie") {
    boots(PLC.accentA); T(0.04, 0, 0, 0.28, 0.07, 0.4, PLC.accentA);
    H(0.04, -0.01, 0, 0.31, 0.24, 0.24, PLC.accentA); H(0.04, -0.01, 0, 0.24, 0.24, 0.31, PLC.accentA); H(0.05, -0.01, 0, 0.25, 0.32, 0.25, PLC.accentA); H(0.03, 0.09, 0, 0.16, 0.13, 0.25, PLC.dark);   // the helmet and its dark visor
    T(0.3, -0.27, 0, 0.28, 0.5, 0.72, PLC.kraft); T(0.3, -0.27, 0, 0.3, 0.12, 0.74, PLC.dark);
    for (const r of [-0.23, 0, 0.23]) { lit(() => T(0.68, -0.27, r, 0.15, 0.3, 0.15, PLC.neonC)); T(0.84, -0.27, r, 0.17, 0.06, 0.17, PLC.dark); }
  } else if (who === "shopper") {
    const trim = coat === PLC.accentB ? PLC.plum : PLC.ink;
    // (The coat, and a short flare hung inside it, whose lit hem shows under the coat's.)
    if (m < SKIRT_LAP) { F.skirt(z, yaw, m, 0.04, 0.4, 0.62, 0.7, coat, sway); lit(() => F.skirt(z, yaw, m, -0.3, 0.455, 0.64, 0.72, PLC.neonA, sway)); }
    else { L(0.16, 0.36, 0.32, 0.46, coat); lit(() => L(0.34, 0.38, 0.06, 0.48, PLC.neonA)); }
    boots(PLC.dark);
    T(0.12, 0, 0, 0.27, 0.08, 0.39, trim); T(0.61, -0.02, 0, 0.28, 0.12, 0.42, trim);
    lit(() => { H(0.135, 0, 0, 0.6, 0.035, 0.36, PLC.neonB); H(0.135, 0, 0, 0.36, 0.035, 0.6, PLC.neonB); H(0.135, 0, 0, 0.5, 0.036, 0.5, PLC.neonB); }); H(0.165, 0, 0, 0.5, 0.03, 0.3, trim); H(0.165, 0, 0, 0.3, 0.03, 0.5, trim); H(0.165, 0, 0, 0.42, 0.032, 0.42, trim);   // the saucer, over its lit rim
    if (!busy) {   // the container, up over the hand, blown about a little and always behind the walk
      const bob = 0.07 * Math.sin(t * 2.1 + own), back = 0.18 + 0.1 * Math.sin(t * 1.3 + own), bx = hr[0] + (rx * 0.18 - fx * back) * z, by = ay + (0.95 + bob) * z, bz = hr[2] + (rz * 0.18 - fz * back) * z, u = (h >>> 17) % 3;
      F.seg(hr[0], hr[1], hr[2], bx, by - 0.2, bz, 0.025, PLC.cream);
      plfParcel(F, bx, by, bz, u ? 0.4 : 0.34, 0.36, u === 2 ? 0.66 : 0.5, yaw + 0.4 * Math.sin(t * 0.7 + own), pk(PLF_CARGO, 7), PLC.neonC, 0, 0.12 * Math.sin(t * 1.7 + own));
      lit(() => F.box(bx, by - 0.24, bz, 0.3, 0.06, 0.34, yaw, 0, PLC.neonB));   // (its lifter)
    }
  } else if (who === "carrier") {
    if (m < SKIRT_LAP) F.skirt(z, yaw, m, 0.08, 0.14, 0.44, 0.56, coat, sway); else L(0.02, 0.32, 0.18, 0.44, coat); T(0.1, 0, 0, 0.3, 0.07, 0.42, PLC.dark); T(0.6, 0, 0, 0.29, 0.1, 0.4, PLC.dark); boots(PLC.dark);
    H(0.13, 0, 0, 0.27, 0.1, 0.27, PLC.accentB); H(0.2, 0, 0, 0.19, 0.07, 0.19, PLC.accentB); lit(() => H(0.13, 0.13, 0, 0.06, 0.09, 0.12, PLC.lamp));   // a hard hat and its lamp
    for (const e of [hl, hr]) F.box(e[0], e[1], e[2], 0.18 * z, 0.18 * z, 0.18 * z, yaw, 0, PLC.accentB);
    if (!busy) {   // the tower, each container a little behind the one below it as it sways
      let y = Math.min(hl[1], hr[1]) - 0.02; const cx = (hl[0] + hr[0]) / 2, cz = (hl[2] + hr[2]) / 2;
      for (let i = 0; i < 5; i++) {
        const w = [0.62, 0.5, 0.56, 0.36, 0.26][i] * z, d = [0.42, 0.36, 0.34, 0.3, 0.26][i] * z, tall = [0.26, 0.22, 0.28, 0.2, 0.2][i] * z, a = i * i * 0.022 * Math.sin(t * 2.3 + own - i * 0.35);
        plfParcel(F, cx + fx * 0.1 + rx * a, y + tall / 2, cz + fz * 0.1 + rz * a, d, tall, w, yaw + 0.13 * ((i * 7 + h) % 5 - 2), PLF_CARGO[(h + i) % 5], [PLC.neonB, PLC.neonA, PLC.neonC][(h + i) % 3], 0, a * 0.8);
        y += tall;
      }
    }
  } else if (who === "matron") {
    // (The suit is rolls of padding with dark seams between them.)
    L(0.36, 0.46, 0.2, 0.62, coat); L(0.24, 0.42, 0.08, 0.58, PLC.dark); L(0.08, 0.6, 0.26, 0.78, coat); T(0.1, 0, 0, 0.44, 0.08, 0.6, PLC.dark); T(0.28, 0, 0, 0.52, 0.28, 0.7, coat); T(0.5, 0, 0, 0.4, 0.14, 0.52, coat);
    T(0.42, 0, 0, 0.55, 0.12, 0.13, PLC.cream); boots(PLC.dark);
    H(-0.09, 0, 0, 0.3, 0.07, 0.32, PLC.dark); lit(() => H(0.09, -0.12, 0, 0.07, 0.37, 0.4, PLC.neonB)); H(0.09, -0.19, 0, 0.12, 0.3, 0.33, PLC.cream); H(0.09, -0.27, 0, 0.08, 0.2, 0.22, PLC.cream);   // the helmet, hinged back behind the head
    if (!busy) { plfParcel(F, hl[0], hl[1] - 0.1 * z, hl[2], 0.48 * z, 0.36 * z, 0.24 * z, yaw, pk(PLF_CARGO, 6), PLC.neonC); plfParcel(F, hr[0], hr[1] - 0.12 * z, hr[2], 0.4 * z, 0.3 * z, 0.22 * z, yaw, pk(PLF_CARGO, 8), PLC.neonA); }
  } else {
    T(0.06, 0, 0, 0.27, 0.08, 0.39, PLC.dark);
    H(0.13, 0, 0, 0.27, 0.1, 0.26, PLC.accentB); H(0.03, 0, 0, 0.12, 0.16, 0.28, PLC.accentB);   // (a soft helmet, its flaps down)
    if (hop) {   // the hop boots, over a coil that is long in the air and short on the ground
      const g = q.y! - hop * s, tip = Math.max(g, q.y! - 0.62 * s), len = q.y! - tip, n = 4;
      for (const e of [F.footL, F.footR]) F.box(e[0] + fx * 0.04 * z, e[1] + 0.1 * z, e[2] + fz * 0.04 * z, 0.34 * z, 0.3 * z, 0.23 * z, yaw, 0, PLC.accentA);
      lit(() => { for (let i = 0; i < n; i++) { const w = i % 2 ? 0.36 : 0.24; F.box(px, tip + len * (i + 0.5) / n, pz, w * z, len / n * 0.62, w * 1.2 * z, yaw, 0, PLC.neonB); } });
    } else if (!busy) {   // a toy ship, held up ready to go
      const S = (f: number, r: number, u: number, sx: number, sy: number, sz: number, c: number, dy = 0) => F.box(hr[0] + fx * f + rx * r, hr[1] + 0.12 + u, hr[2] + fz * f + rz * r, sx, sy, sz, yaw + dy, 0.15, c);
      S(0.05, 0, 0, 0.46, 0.13, 0.13, PLC.cream); S(-0.1, 0, 0, 0.14, 0.04, 0.42, PLC.accentA); S(-0.14, 0, 0.1, 0.14, 0.14, 0.04, PLC.accentA); lit(() => S(-0.22, 0, 0, 0.09, 0.11, 0.11, PLC.neonB));
      boots(PLC.accentA);
    }
  }
}

// ---- robots and visitors -----------------------------------------------------------------------
// Their extra moves, which the scenes beside the route set (life.ts): `act` 0..1 works what each has (the intake robot's mouth, the records
// robot's tray, the handling robot's arms, the shiver of the one in the round suit).
export const PLF_ACT = { act: -1 };
function plfRobot(F: Figures, b: Body, who: PlRobot) {
  const s = b.s ?? 1, h = plfKey(b), t = plNow(), own = (h >>> 3) % 100 * 0.37, yaw = b.yaw, x = b.x, z = b.z, y0 = b.y ?? CURB_H;
  const legs = b.legs ?? [0, 0], arms = b.arms ?? [0, 0], out = b.armOut ?? [0.12, 0.12], turn = b.turn ?? 0, walking = b.jig !== undefined;
  const fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = -fz, rz = fx, sl = Math.sin(b.lean ?? 0), cl = Math.cos(b.lean ?? 0), tilt = (b.tilt ?? 0) + (legs[1] - legs[0]) * 0.07, st = Math.sin(tilt), ct = Math.cos(tilt);
  const act = PLF_ACT.act, blink = (t + own) % 3.7 < 0.13;
  // B: a box f forward, u up and r right of the feet, in the frame that leans and tilts. P: the same place, for a limb.
  let lift = 0;
  const P = (f: number, u: number, r: number): [number, number, number] => {
    const a = f * cl + u * sl, c = u * cl - f * sl, d = c * ct - r * st, e = c * st + r * ct;
    return [x + (fx * a + rx * e) * s, y0 + lift + d * s, z + (fz * a + rz * e) * s];
  };
  const B = (f: number, u: number, r: number, sx: number, sy: number, sz: number, c: number, pitch = 0, roll = 0, dyaw = 0) => { const p = P(f, u, r); F.box(p[0], p[1], p[2], sx * s, sy * s, sz * s, yaw + dyaw, pitch - (b.lean ?? 0), c, roll + tilt); };
  // Something round: a square whose corners are stepped back.
  const O = (f: number, u: number, r: number, d: number, tall: number, c: number) => { B(f, u, r, d, tall, d * 0.5, c); B(f, u, r, d * 0.5, tall * 0.995, d, c); B(f, u, r, d * 0.82, tall * 0.99, d * 0.82, c); };
  const leg = (r: number, hip: number, w: number, c: number, shoe: number, i: number) => {
    const p = P(0, hip, r), e = F.limb(p[0], p[1], p[2], yaw, legs[i], hip * s, w * s, c);
    F.box(e[0] + fx * 0.05 * s, e[1] + 0.04 * s, e[2] + fz * 0.05 * s, 0.24 * s, 0.09 * s, 0.15 * s, yaw, 0, shoe);
  };
  const arm = (f: number, u: number, r: number, i: number, len: number, c: number, glove: number, extra = 0) => {
    const p = P(f, u, r), k = i ? 1 : -1, bent = b.fore ? 0.5 : 1;
    let e = F.limb(p[0], p[1], p[2], yaw, arms[i] + extra, len * bent * s, 0.07 * s, c, out[i], k);
    if (b.fore) e = F.limb(e[0], e[1], e[2], yaw, b.fore[i] + extra, len * 0.5 * s, 0.07 * s, c, b.foreOut?.[i] ?? 0, k);
    const g = i ? F.handR : F.handL; g[0] = e[0]; g[1] = e[1]; g[2] = e[2];
    F.box(e[0], e[1], e[2], 0.13 * s, 0.13 * s, 0.13 * s, yaw, 0, glove);
  };
  // Two eyes on a face at (f, u), each d wide, looking the way the head turns.
  const eyes = (f: number, u: number, apart: number, d: number) => {
    for (const k of [-1, 1]) {
      if (blink) { B(f, u, k * apart, 0.03, d * 0.25, d, PLC.dark); continue; }
      plfLit(F, () => B(f, u, k * apart, 0.03, d, d, PLC.lamp)); B(f + 0.02, u - (b.nod ?? 0) * 0.08, k * apart - turn * 0.05, 0.03, d * 0.5, d * 0.5, PLC.dark);
    }
  };
  const lit = (f: () => void) => plfLit(F, f), LEG = PLC.brass;
  const head = (u: number) => { const p = P(0, u, 0); F.head[0] = p[0]; F.head[1] = p[1]; F.head[2] = p[2]; };
  if (who === "pillar") {
    // The intake robot is a squat steel drum on two short legs, wider than it is tall. It has a slot as wide as itself for a mouth, a lit throat,
    // one large eye and one small one, and an aerial.
    leg(-0.22, 0.34, 0.15, PLC.dark, PLC.dark, 0); leg(0.22, 0.34, 0.15, PLC.dark, PLC.dark, 1);
    O(0, 0.38, 0, 0.8, 0.12, PLC.dark); O(0, 0.64, 0, 1.12, 0.42, PLC.steel); O(0, 0.5, 0, 1.15, 0.1, PLC.accentA);
    const open = act < 0 ? 0.14 : 0.14 + 0.3 * act;
    O(0, 0.93, 0, 1.0, 0.2, PLC.dark); lit(() => B(0.4, 1.0 - open / 2, 0, 0.24, open, 0.7, PLC.neonB));
    O(0, 1.16, 0, 1.12, 0.3, PLC.steel); O(0, 1.35, 0, 0.8, 0.1, PLC.brass);
    const eye = (r: number, u: number, d: number) => { B(0.55, u, r, 0.1, d + 0.1, d + 0.1, PLC.dark); if (blink) return; lit(() => B(0.6, u, r, 0.04, d, d, PLC.lamp)); B(0.625, u - (b.nod ?? 0) * 0.08, r - turn * 0.06, 0.03, d * 0.45, d * 0.45, PLC.dark); };
    eye(-0.2, 1.24, 0.26); eye(0.22, 1.17, 0.12);
    B(-0.1, 1.54, 0.26, 0.05, 0.32, 0.05, PLC.dark); lit(() => B(-0.1, 1.72, 0.26, 0.13, 0.13, 0.13, PLC.neonA));
    arm(0, 0.94, -0.6, 0, 0.55, PLC.brass, PLC.dark); arm(0, 0.94, 0.6, 1, 0.55, PLC.brass, PLC.dark); head(1.3);
  } else if (who === "cabinet") {
    // The records robot is a tall dark box whose three trays slide out lit as it thinks of things, with one round eye on a jointed neck.
    leg(-0.16, 0.34, 0.12, LEG, PLC.dark, 0); leg(0.16, 0.34, 0.12, LEG, PLC.dark, 1);
    B(0, 0.98, 0, 0.56, 1.28, 0.64, PLC.ink); B(-0.02, 0.98, 0, 0.44, 1.36, 0.52, PLC.ink);
    const which = act < 0 ? Math.floor((t + own) / 2.6) % 3 : 2, o = act < 0 ? Math.max(0, Math.sin(((t + own) / 2.6 % 1) * Math.PI)) ** 2 * 0.4 : act * 0.5;
    for (let i = 0; i < 3; i++) {
      const u = 0.58 + i * 0.4, f = 0.29 + (i === which ? o : 0);
      if (i === which && o > 0.03) { B(0.28 + o / 2, u - 0.05, 0, o, 0.2, 0.5, PLC.dark); lit(() => B(0.28 + o * 0.5, u + 0.1, 0, o * 0.8, 0.14, 0.42, PLC.neonB)); }
      B(f, u, 0, 0.05, 0.3, 0.54, PLC.brass); lit(() => B(f + 0.03, u + 0.06, 0, 0.03, 0.08, 0.38, PLC.neonB));
    }
    const nod = 0.12 * Math.sin(t * 1.7 + own) + (b.nod ?? 0), dn = nod * 0.4;
    const a = P(-0.08, 1.62, 0), c = P(-0.22, 1.86, 0), e = P(0.0, 2.08 - dn * 0.5, 0);
    F.seg(a[0], a[1], a[2], c[0], c[1], c[2], 0.09 * s, LEG); F.seg(c[0], c[1], c[2], e[0], e[1], e[2], 0.09 * s, LEG);
    // (The eye: a drum on its side, which shuts now and then.)
    const V = 2.12 - dn; B(0.06, V, -turn * 0.06, 0.24, 0.46, 0.28, PLC.ink, -nod); B(0.06, V, -turn * 0.06, 0.24, 0.28, 0.46, PLC.ink, -nod); B(0.06, V, -turn * 0.06, 0.24, 0.39, 0.39, PLC.ink, -nod);
    if (!blink) { lit(() => B(0.19, V, -turn * 0.08, 0.04, 0.27, 0.27, PLC.lamp, -nod)); B(0.215, V, -turn * 0.12, 0.03, 0.12, 0.12, PLC.dark, -nod); }
    arm(0, 1.4, -0.36, 0, 0.6, LEG, PLC.accentA); arm(0, 1.4, 0.36, 1, 0.6, LEG, PLC.accentA); head(2.05);
  } else if (who === "stamp") {
    // The approvals robot is a round head on a thick piston over a square foot. It gets about by hopping, and leaves a lit tick at each landing.
    const k = walking ? b.jig! * 0.5 / Math.PI : 0, u = walking ? k - Math.floor(k) : 0, up = Math.sin(u * Math.PI), sq = walking ? 1 - 0.22 * Math.max(0, 1 - Math.min(u, 1 - u) * 9) : 1 + 0.03 * Math.sin(t * 3 + own), stride = Math.PI / 0.5 / 4.6;
    lift = 0.42 * up * s;
    lit(() => B(0, 0.04, 0, 0.6, 0.08, 0.8, PLC.neonC)); B(0, 0.17, 0, 0.7, 0.2, 0.9, PLC.dark); B(0, 0.3 * sq, 0, 0.5, 0.1, 0.64, PLC.brass);
    O(0, 0.6 * sq, 0, 0.26, 0.56 * sq, PLC.brass); O(0, 0.52 * sq, 0, 0.38, 0.1, PLC.dark); O(0, 0.9 * sq, 0, 0.46, 0.12, PLC.dark);
    O(0, 1.26 * sq, 0, 0.72, 0.4 * sq, PLC.accentA); O(0, 1.27 * sq, 0, 0.54, 0.64 * sq, PLC.accentA);
    eyes(0.37, 1.32 * sq, 0.15, 0.2); B(0.36, 1.12 * sq, 0, 0.03, 0.05, 0.22, PLC.dark);
    if (walking) lit(() => { for (let i = 0; i < 3; i++) {
      const d = (u + i) * stride; if (d < 0.2) continue;
      const mark = (f: number, r: number, len: number, dy: number) => F.box(x - fx * (d - f) + rx * r, CURB_H + 0.02, z - fz * (d - f) + rz * r, len, 0.03, 0.13, yaw + dy, 0, PLC.neonC);
      mark(0.0, 0.1, 0.72, -0.6); mark(-0.17, -0.26, 0.36, 0.85);
    } });
    const hand = P(0.1, 0.8, 0.3); F.handR[0] = hand[0]; F.handR[1] = hand[1]; F.handR[2] = hand[2]; head(1.4);
  } else if (who === "sorter") {
    // The handling robot has a wide chest of lit cells, four arms with a small container in each, and one long visor.
    leg(-0.28, 0.62, 0.14, LEG, PLC.dark, 0); leg(0.28, 0.62, 0.14, LEG, PLC.dark, 1);
    B(-0.03, 1.12, 0, 0.36, 0.96, 1.14, PLC.plum); B(-0.03, 1.12, 0, 0.34, 1.1, 0.94, PLC.plum); B(0.15, 1.12, 0, 0.03, 0.86, 1.0, PLC.dark);
    lit(() => { for (let r = 0; r < 4; r++) for (let u = 0; u < 3; u++) { const n = (h >>> ((r * 3 + u) % 13)) % 4; if (n) B(0.17, 0.84 + u * 0.28, -0.36 + r * 0.24, 0.03, 0.19, 0.17, [PLC.neonB, PO_LOOK.windows[0], PLC.neonA][n - 1]); } });
    B(0, 1.72, 0, 0.2, 0.12, 0.26, PLC.dark); B(0, 1.9, 0, 0.4, 0.28, 0.72, PLC.brass); B(-0.02, 2.02, 0, 0.32, 0.12, 0.56, PLC.brass); B(0.18, 1.91, 0, 0.06, 0.17, 0.66, PLC.dark);
    if (!blink) lit(() => B(0.21, 1.91 - (b.nod ?? 0) * 0.08, 0, 0.03, 0.09, 0.56, PLC.neonB));
    for (let i = 0; i < 4; i++) {
      const k = i % 2 ? 1 : -1, busy = act < 0 ? 0.5 : act, a = 1.2 + 0.7 * busy * Math.sin(t * (3 + busy * 9) + own + i * 1.7) + (i > 1 ? -0.5 : 0.3), p = P(0.02, i > 1 ? 0.95 : 1.45, k * 0.58);
      const e = F.limb(p[0], p[1], p[2], yaw, a, 0.62 * s, 0.09 * s, LEG, 0.5, k); plfCapsule(F, e[0], e[1] + 0.06, e[2], yaw + 0.3 * k, 0.2, 0, 1.3 * s, PLC.neonC);
      if (i === 1) { F.handR[0] = e[0]; F.handR[1] = e[1]; F.handR[2] = e[2]; }
    }
    head(1.85);
  } else if (who === "scales") {
    // The weighing robot is for ever finding its balance on one wheel. Its two trays float beside it, held by nothing.
    const roll = walking ? b.jig! * 0.75 : 0, dip = 0.16 * Math.sin(t * 2.2 + own) + (legs[1] - legs[0]) * 0.1;
    B(0, 0.28, 0, 0.56, 0.56, 0.16, PLC.dark, -roll); B(0, 0.28, 0, 0.56, 0.56, 0.155, PLC.dark, -roll + Math.PI / 4); lit(() => B(0, 0.28, 0, 0.26, 0.26, 0.19, PLC.neonB, -roll));
    B(0, 0.66, 0, 0.16, 0.24, 0.3, PLC.brass); O(0, 0.94, 0, 0.5, 0.36, PLC.apricot); O(0, 1.2, 0, 0.34, 0.2, PLC.apricot); B(0, 1.36, 0, 0.14, 0.14, 0.14, PLC.dark);
    // (Its face is a round dial, whose needle shows which tray is the heavier.)
    B(0, 1.72, 0, 0.2, 0.74, 0.44, PLC.brass); B(0, 1.72, 0, 0.2, 0.44, 0.74, PLC.brass); B(0, 1.72, 0, 0.19, 0.62, 0.62, PLC.brass); B(0.06, 1.72, 0, 0.12, 0.54, 0.38, PLC.dark); B(0.06, 1.72, 0, 0.12, 0.38, 0.54, PLC.dark);
    eyes(0.13, 1.8, 0.12, 0.15); lit(() => B(0.13, 1.6, 0, 0.03, 0.05, 0.3, PLC.neonA, 0, dip * 3));
    for (const k of [-1, 1]) {
      const p = P(0, 1.36 - k * dip * 0.92, k * 0.86), y = p[1];
      F.box(p[0], y, p[2], 0.5 * s, 0.07 * s, 0.5 * s, yaw, 0, PLC.brass); lit(() => F.box(p[0], y - 0.06 * s, p[2], 0.34 * s, 0.07 * s, 0.34 * s, yaw, 0, PLC.neonB));
      if (k > 0) plfParcel(F, p[0], y + 0.19 * s, p[2], 0.3 * s, 0.3 * s, 0.36 * s, yaw + 0.3, PLC.accentA, PLC.neonC); else F.box(p[0], y + 0.12 * s, p[2], 0.2 * s, 0.18 * s, 0.2 * s, yaw, 0, PLC.dark);
      const g = k > 0 ? F.handR : F.handL; g[0] = p[0]; g[1] = y; g[2] = p[2];
    }
    head(1.7);
  } else if (who === "strider") {
    // A visitor on three long legs, whose small head is in a clear helmet.
    const c = PLC.lilac, bob = 0.05 * Math.sin(walking ? b.jig! * 2 : t * 1.4 + own);
    for (let i = 0; i < 3; i++) {
      const a = walking ? Math.sin(b.jig! * 0.66 + i * Math.PI * 2 / 3) * 0.3 : 0.05 * (i - 1), g = (i - 1) * 0.24, p = P(0, 1.42 + bob, g * 0.6), kn = P(0.32 + Math.sin(a) * 0.4, 0.95, g * 1.6), e = P(Math.sin(a) * 1.3, 0.03 + (walking ? 0.14 * Math.max(0, Math.cos(b.jig! * 0.66 + i * Math.PI * 2 / 3)) : 0), g * 1.5);
      F.seg(p[0], p[1], p[2], kn[0], kn[1], kn[2], 0.09 * s, c); F.seg(kn[0], kn[1], kn[2], e[0], e[1], e[2], 0.08 * s, c); F.box(e[0] + fx * 0.05, e[1] + 0.05, e[2] + fz * 0.05, 0.26 * s, 0.12 * s, 0.17 * s, yaw, 0, PLC.dark);
    }
    O(0, 1.44 + bob, 0, 0.5, 0.26, PLC.accentA); lit(() => O(0, 1.6 + bob, 0, 0.5, 0.07, PLC.neonB));
    // (The helmet is pale round the back and the sides, and the face is what is seen through its front.)
    const T = 1.88 + bob; B(-0.04, T, 0, 0.5, 0.36, 0.36, PLC.cream); B(-0.02, T, 0, 0.36, 0.36, 0.52, PLC.cream); B(-0.04, T, 0, 0.36, 0.52, 0.36, PLC.cream); B(0.17, T - 0.02, 0, 0.16, 0.32, 0.42, c); B(0.1, T + 0.2, -0.1, 0.2, 0.08, 0.12, PLC.white);
    eyes(0.26, T + 0.02, 0.11, 0.16); B(0.26, T - 0.12, 0, 0.03, 0.04, 0.14, PLC.dark);
    lift = bob * s; arm(0.05, 1.48, -0.27, 0, 0.7, c, c); arm(0.05, 1.48, 0.27, 1, 0.7, c, c); head(1.85);
  } else if (who === "sack") {
    // A visitor in a soft round pressure suit, of whom only two eyes show, behind a dark visor. It waddles, and sometimes shivers.
    const w = walking ? Math.sin(b.jig!) : 0.4 * Math.sin(t * 1.3 + own), sh = act > 0 ? act * 0.05 * Math.sin(t * 60) : 0, C = PLC.cream, D = PO_LOOK.pale;
    for (const k of [-1, 1]) { const p = P(0.1 + k * 0.12 * w, 0.09, k * 0.2); F.box(p[0], p[1], p[2], 0.36 * s, 0.18 * s, 0.26 * s, yaw, 0, PLC.dark); }
    const u = (n: number) => 0.012 * w * n;
    O(sh, 0.3, 0, 0.74, 0.22, D); O(sh + u(2), 0.54, u(2), 0.98, 0.28, C); O(sh + u(3), 0.8, u(3), 0.94, 0.24, D); O(sh + u(5), 1.02, u(5), 0.76, 0.22, C);
    lit(() => O(u(6), 1.16, u(6), 0.6, 0.08, PLC.neonA)); B(0.5 + u(2), 0.62, 0.13, 0.06, 0.2, 0.2, PLC.accentA); B(-0.46, 0.84, 0, 0.24, 0.6, 0.5, PLC.brass);   // (a lit collar, a valve and a tank of its own air)
    for (const k of [-1, 1]) B(0.08 + u(4), 0.84 + 0.05 * w * k, k * 0.52, 0.26, 0.42, 0.22, C, 0, k * 0.35);
    B(u(8), 1.46, u(8), 0.62, 0.48, 0.44, C); B(u(8), 1.46, u(8), 0.44, 0.48, 0.62, C); B(u(8), 1.5, u(8), 0.46, 0.56, 0.46, C); B(0.1 + u(8), 1.46, u(8), 0.48, 0.26, 0.5, PLC.dark); eyes(0.35 + u(8), 1.46, 0.12, 0.16);
    const p = P(0.2, 1.0, 0.45); F.handR[0] = p[0]; F.handR[1] = p[1]; F.handR[2] = p[2]; head(1.5);
  } else {
    // A visitor with a very long neck, in a stack of lit rings.
    const c = PLC.leaf;
    const l = skirtStride(legs, PLF_STRIDE), m = (l[0] + l[1]) / 2;
    F.personBody({ ...b, legs: l, shirt: PLC.plum, pants: PLC.dark, skin: PLC.plum, hair: PLC.plum, hat: undefined });
    if (m < SKIRT_LAP) F.skirt(s, yaw, m, 0.1, 0.36, 0.56, 0.64, PLC.plum, (l[1] - l[0]) * 0.1); else B(0, 0.78, 0, 0.36, 0.46, 0.48, PLC.plum);   // (its tunic) B(0, 1.36, 0, 0.34, 0.16, 0.42, PLC.dark);
    let q = P(0, 1.42, 0); const n = 6;
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n, w = Math.sin(t * 1.2 + own + u * 2) * 0.1 * u + turn * 0.12 * u, e = P(0.24 * Math.sin(u * 2.6) + (b.nod ?? 0) * 0.5 * u * u, 1.42 + 1.0 * u - Math.abs(b.nod ?? 0) * 0.3 * u * u, w);
      F.seg(q[0], q[1], q[2], e[0], e[1], e[2], 0.17 * s, c); if (i < 5) lit(() => F.box(e[0], e[1], e[2], 0.31 * s, 0.08 * s, 0.31 * s, yaw, 0, PLC.neonB)); q = e;
    }
    const hy = yaw + turn, gx = Math.cos(hy), gz = -Math.sin(hy), H = (f: number, u: number, r: number, sx: number, sy: number, sz: number, k: number) => F.box(q[0] + (gx * f - gz * r) * s, q[1] + u * s, q[2] + (gz * f + gx * r) * s, sx * s, sy * s, sz * s, hy, 0, k);
    H(0.08, 0.06, 0, 0.46, 0.24, 0.3, c); H(0.02, 0.16, 0, 0.28, 0.16, 0.24, c); for (const k of [-1, 1]) { if (blink) H(0.16, 0.2, k * 0.14, 0.14, 0.15, 0.1, c); else { lit(() => H(0.16, 0.2, k * 0.14, 0.14, 0.15, 0.1, PLC.lamp)); H(0.22, 0.2, k * 0.16, 0.06, 0.08, 0.08, PLC.dark); } }
    F.head[0] = q[0]; F.head[1] = q[1]; F.head[2] = q[2];
  }
}

// ---- what stands on the walkway ----------------------------------------------------------------
// The street musician's instrument is a ring of light before the chest, which changes its pitch and its colour as the hands move near it.
export function plfHorn(F: Figures, p: { x: number; z: number; h: number; s?: number; phase: number }, b: Body) {
  const h = p.h, fx = Math.cos(h), fz = -Math.sin(h), rx = -fz, rz = fx, [ax, ay, az] = F.head, f = 0.62, y = ay - 0.42, R = 0.4 + 0.03 * Math.sin(p.phase * 7), note = Math.floor(p.phase * 2.4) % 3;
  plfLit(F, () => { for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + 0.4 * p.phase, r = Math.cos(a) * R, u = Math.sin(a) * R;
    F.box(ax + fx * f + rx * r, y + u, az + fz * f + rz * r, 0.1, 0.1, 0.34, h, 0, [PLC.neonB, PLC.neonA, PLC.neonC][(note + (i >> 2)) % 3], -(a + Math.PI / 2));
  } });
  if (!b.armOut) { const y0 = b.y ?? CURB_H, x = ax + fx * 0.95 - rx * 0.5, z = az + fz * 0.95 - rz * 0.5; F.box(x, y0 + 0.05, z, 0.4, 0.1, 0.4, h, 0, PLC.dark); plfLit(F, () => F.box(x, y0 + 0.11, z, 0.26, 0.04, 0.26, h, 0, PLC.neonC)); }   // (a tray that takes payment by weight)
}
// The noodle counter, centred on (x, z) with its length across the heading h: it hovers a hand's width off the deck, under a round canopy with a
// lit rim. What it sells is Hot Wet Dinner.
export function plfCart(F: Figures, x: number, z: number, h: number, y = CURB_H) {
  const fx = Math.cos(h), fz = -Math.sin(h), rx = -fz, rz = fx, t = plNow(), up = 0.03 * Math.sin(t * 1.9);
  const at = (f: number, u: number, r: number, sx: number, sy: number, sz: number, c: number, roll = 0) => F.box(x + fx * f + rx * r, y + u + up, z + fz * f + rz * r, sx, sy, sz, h, 0, c, roll);
  const lit = (f: () => void) => plfLit(F, f);
  lit(() => at(0, 0.14, 0, 0.56, 0.08, 1.2, PLC.neonB)); at(0, 0.24, 0, 0.72, 0.16, 1.44, PLC.dark);
  at(0, 0.62, 0, 0.8, 0.62, 1.44, PLC.accentA); at(0, 0.62, 0, 0.6, 0.62, 1.7, PLC.accentA); at(0, 0.98, 0, 0.94, 0.08, 1.8, PLC.cream); lit(() => at(0.41, 0.7, 0, 0.03, 0.12, 1.1, PLC.neonC));
  at(0, 1.22, -0.35, 0.36, 0.4, 0.54, PLC.brass); at(0, 1.22, -0.35, 0.54, 0.4, 0.36, PLC.brass); at(0, 1.44, -0.35, 0.44, 0.06, 0.44, PLC.dark); at(0.05, 1.1, 0.4, 0.34, 0.16, 0.34, PLC.cream);   // the vat and a bowl
  at(-0.3, 1.6, 0, 0.1, 1.2, 0.1, PLC.brass);
  // (The canopy: a saucer in three steps, over the ring of light under its edge.)
  lit(() => { at(0.05, 2.12, 0, 1.44, 0.07, 1.0, PLC.neonA); at(0.05, 2.12, 0, 0.8, 0.07, 1.8, PLC.neonA); at(0.05, 2.12, 0, 1.2, 0.075, 1.5, PLC.neonA); });
  at(0.05, 2.2, 0, 1.5, 0.1, 1.04, PLC.accentB); at(0.05, 2.2, 0, 0.84, 0.1, 1.86, PLC.accentB); at(0.05, 2.21, 0, 1.24, 0.1, 1.56, PLC.accentB); at(0.05, 2.32, 0, 0.7, 0.14, 0.9, PLC.accentB); at(0.05, 2.42, 0, 0.3, 0.1, 0.3, PLC.dark);
  for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1, d = 0.1 + 0.22 * Math.sin(u * Math.PI); at(0.05 * Math.sin(u * 5 + i), 1.5 + u * 0.6, -0.35, d, d, d, PLC.cream); }
}
