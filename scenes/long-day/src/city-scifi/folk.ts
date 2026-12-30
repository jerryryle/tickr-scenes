// Overpost's people (FIG_STYLE.theme === "scifi", figure.ts Figures.person). Everybody here has something to do with the post, and
// each is known by their outline when they stand 20 pixels tall:
//   clerk     a waistcoat over white sleeves with garters, an eyeshade, and a ledger under the arm
//   postie    an ink uniform and a peaked cap, with a satchel as wide as themselves
//   shopper   a swinging coat and a wide hat, and a parcel that floats on a string
//   carrier   a long coat behind a tower of parcels that is taller than they are
//   matron    round, with a feather in her hat and a parcel under each arm
//   child     on a pogo spring, or with a paper aeroplane
// About one in six is no person at all: a robot made of what a post office has in it (a pillar box, a filing cabinet, a rubber
// stamp, a sorting frame, a pair of scales), or a neighbour from elsewhere (one on three long legs, one in a mail sack, one with a
// long neck). Who somebody is comes from their own colours, as in the other dressed towns, so they stay it from frame to frame and on a
// scrub. Everything is drawn in boxes into the crowd's own mesh. The scenes beside the route (life.ts) use the same cast.
import type { Figures } from "../figure.ts";
import type { Body } from "../bodies.ts";
import { CURB_H } from "../grid.ts";
import { plNow } from "./clock.ts";

export type PlRobot = "pillar" | "cabinet" | "stamp" | "sorter" | "scales" | "strider" | "sack" | "longneck";
export type PlDress = "clerk" | "postie" | "shopper" | "carrier" | "matron" | "child";
export type PlFolk = PlDress | PlRobot;
export const PL_ROBOTS: PlRobot[] = ["pillar", "cabinet", "stamp", "sorter", "scales", "strider", "sack", "longneck"];
export const PL_DRESSES: PlDress[] = ["clerk", "postie", "shopper", "carrier", "matron", "child"];
export const PLC = { red: 0xe4572e, saffron: 0xf2b632, ink: 0x27406b, teal: 0x3f7f86, brick: 0xc2483a, plum: 0x7a3550, apricot: 0xe88a4a, cream: 0xf6e8c8, brass: 0xc99a3b, kraft: 0xb98650, dark: 0x1c2236, wood: 0x8a5632, sage: 0x8fae7c, lilac: 0xa58cc0 };
const PLF_COATS = [PLC.red, PLC.saffron, PLC.teal, PLC.apricot, PLC.plum, PLC.brick, PLC.ink];
const PLF_TROUSERS = [0x4a3a48, 0x5a4a3a, 0x2f3f58, 0x6a5a48];
const PLF_PAPER = [PLC.kraft, 0xd9b27a, PLC.cream, 0x9fb8b0];
const PLF_HEAD = 1.35;
const PLF_ODD = 6;   // (one in this many is no person)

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

// A parcel with its string, centred on (x, y, z).
export function plfParcel(F: Figures, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, c: number, tie: number = PLC.red, pitch = 0, roll = 0) {
  F.box(x, y, z, sx, sy, sz, yaw, pitch, c, roll);
  F.box(x, y, z, sx * 0.2, sy * 1.04, sz * 1.04, yaw, pitch, tie, roll); F.box(x, y, z, sx * 1.04, sy * 1.05, sz * 0.2, yaw, pitch, tie, roll);
}
export function plfLetter(F: Figures, x: number, y: number, z: number, yaw: number, pitch: number, roll = 0, k = 1) {
  F.box(x, y, z, 0.03 * k, 0.2 * k, 0.3 * k, yaw, pitch, 0xfff6de, roll); F.box(x, y, z, 0.034 * k, 0.07 * k, 0.07 * k, yaw, pitch, PLC.red, roll);
}

// ---- people ------------------------------------------------------------------------------------
function plfHuman(F: Figures, b: Body, who: PlDress) {
  const s = b.s ?? 1, h = plfKey(b), t = plNow(), own = (h >>> 3) % 100 * 0.37, pk = <T>(a: readonly T[], i: number) => a[(h >>> (i * 3)) % a.length];
  const legs = b.legs ?? [0, 0], arms = b.arms ?? [0, 0], coat = b.coat ?? pk(PLF_COATS, 2), busy = !!b.fore || Math.max(...arms) > 1 || !!b.armOut;
  const q: Body = { ...b, hat: undefined, hatH: undefined, coat: undefined, pants: pk(PLF_TROUSERS, 4) };
  let hop = 0;
  if (who === "clerk") { q.shirt = 0xfff8ea; if (!busy) { q.arms = [arms[0], 0.25]; q.fore = [arms[0] + 0.15, 1.35]; } }
  else if (who === "postie") { q.shirt = PLC.ink; q.pants = PLC.ink; }
  else if (who === "shopper") { q.shirt = coat; q.pants = 0x3a2a38; q.legs = [legs[0] * 0.6, legs[1] * 0.6]; if (!busy) { q.arms = [arms[0], 0.5]; q.fore = [arms[0], 2.3]; } }
  else if (who === "carrier") { q.shirt = coat; q.pants = 0x3a2a38; q.lean = (b.lean ?? 0) - 0.1; if (!busy) { q.arms = [0.35, 0.35]; q.fore = [1.5, 1.5]; } }
  else if (who === "matron") { q.shirt = coat; q.pants = 0x3a2a38; q.bulk = 1.5; q.s = s * 0.92; q.legs = [legs[0] * 0.5, legs[1] * 0.5]; if (!busy) q.armOut = [0.35, 0.35]; q.tilt = (b.tilt ?? 0) + (legs[1] - legs[0]) * 0.12; }
  else if ((h >>> 14) % 3) {   // (on a pogo spring: its bounces are the steps')
    const u = Math.abs(Math.sin(b.jig !== undefined ? b.jig * 0.6 : t * 5 + own));
    hop = 0.3 + 0.75 * u; q.y = (b.y ?? CURB_H) + hop * s; q.shirt = coat; const tuck = 0.5 * u;
    q.legs = [tuck, tuck]; q.shins = [-tuck, -tuck]; q.hip = 0.8 * s; q.arms = [0.5, 0.5]; q.fore = [1.3, 1.3]; q.tilt = 0.06 * Math.sin(t * 2.5 + own);
  } else { q.shirt = coat; if (!busy) { q.arms = [arms[0], 2.6]; } }
  F.personBody(q);
  const z = q.s ?? 1, yaw = q.yaw, fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = -fz, rz = fx, lean = q.lean ?? 0, sl = Math.sin(lean), cl = Math.cos(lean), [px, py, pz] = F.hipC;
  // T: a box on the torso, d up it from the hips, f forward of its middle and r to its right. L: one on the thighs, u down along their mean line.
  const T = (d: number, f: number, r: number, sx: number, sy: number, sz: number, c: number, roll = 0) =>
    F.box(px + (fx * (sl * d + cl * f) + rx * r) * z, py + (cl * d - sl * f) * z, pz + (fz * (sl * d + cl * f) + rz * r) * z, sx * z, sy * z, sz * z, yaw, -lean, c, roll);
  const lq = q.legs ?? [0, 0], m = (lq[0] + lq[1]) / 2, sm = Math.sin(m), cm = Math.cos(m), sway = (lq[1] - lq[0]) * 0.12;
  const L = (u: number, sx: number, sy: number, sz: number, c: number) => F.box(px + fx * sm * u * z, py - cm * u * z, pz + fz * sm * u * z, sx * z, sy * z, sz * z, yaw, m, c, sway);
  // H: a box on the head, d up from its middle, f forward of it and r to its right. Heads and hats are PLF_HEAD times as large as life, to read
  // on the board.
  const G = PLF_HEAD, hy = yaw + (q.turn ?? 0), hp = lean + (q.nod ?? 0), hs = Math.sin(hp), hc = Math.cos(hp), gx = Math.cos(hy), gz = -Math.sin(hy), [ax, ay, az] = F.head;
  const H = (d: number, f: number, r: number, sx: number, sy: number, sz: number, c: number, pitch = 0) =>
    F.box(ax + (gx * (hs * d + hc * f) - gz * r) * G * z, ay + ((hc * d - hs * f) * G + 0.04) * z, az + (gz * (hs * d + hc * f) + gx * r) * G * z, sx * G * z, sy * G * z, sz * G * z, hy, -hp + pitch, c);
  H(0, 0, 0, 0.21, 0.24, 0.2, b.skin); H(0.11, -0.02, 0, 0.23, 0.07, 0.22, b.hair); H(0.02, -0.09, 0, 0.06, 0.2, 0.22, b.hair);
  const hr = F.handR, hl = F.handL;
  if (who === "clerk") {
    const v = coat === PLC.saffron ? PLC.teal : coat;
    T(0.28, 0, 0, 0.28, 0.5, 0.39, v); T(0.54, 0.13, 0, 0.02, 0.09, 0.2, PLC.red);   // the waistcoat and a bow tie
    for (const k of [-1, 1]) T(0.38, k > 0 ? 0.06 : 0, k * 0.26, 0.15, 0.07, 0.15, PLC.ink);   // the garters
    H(0.06, 0.17, 0, 0.17, 0.035, 0.25, PLC.sage, -0.25); H(0.07, 0, 0, 0.23, 0.05, 0.22, PLC.sage);   // the eyeshade
    if (!busy) F.box(hr[0] + fx * 0.02, hr[1] + 0.12 * z, hr[2] + fz * 0.02, 0.1 * z, 0.4 * z, 0.32 * z, yaw, 0.1, pk([PLC.plum, PLC.brick, PLC.ink], 5));
  } else if (who === "postie") {
    L(0.06, 0.29, 0.2, 0.41, PLC.ink); T(0.06, 0, 0, 0.28, 0.05, 0.4, PLC.brass); T(0.36, 0.125, 0, 0.02, 0.44, 0.05, PLC.red);
    H(0.17, 0, 0, 0.3, 0.1, 0.3, PLC.ink); H(0.125, 0, 0, 0.25, 0.05, 0.24, PLC.red); H(0.1, 0.19, 0, 0.14, 0.03, 0.22, PLC.dark, -0.2);
    T(0.33, 0.13, -0.02, 0.02, 0.6, 0.07, PLC.kraft, 0.7);   // the strap, and the satchel on the left hip with letters standing in it
    T(-0.1, -0.02, -0.36, 0.62, 0.42, 0.26, PLC.kraft); T(0.03, -0.02, -0.38, 0.64, 0.17, 0.27, PLC.wood);
    for (const [f, d] of [[-0.18, 0.17], [0, 0.22], [0.17, 0.16]]) T(d, f, -0.34, 0.15, 0.2, 0.03, 0xfff6de);
  } else if (who === "shopper") {
    const trim = coat === PLC.saffron || coat === PLC.apricot ? PLC.plum : PLC.saffron;
    L(0.08, 0.32, 0.26, 0.42, coat); L(0.3, 0.46, 0.24, 0.58, coat); L(0.47, 0.58, 0.14, 0.7, coat); L(0.55, 0.6, 0.05, 0.72, trim);   // the coat, wider as it falls
    T(0.52, 0, 0, 0.3, 0.12, 0.42, trim);
    H(0.13, 0, 0, 0.56, 0.04, 0.56, trim); H(0.21, 0, 0, 0.25, 0.13, 0.25, trim); H(0.17, 0, 0, 0.27, 0.05, 0.27, coat); H(0.0, -0.09, 0, 0.12, 0.2, 0.26, b.hair);
    if (!busy) {   // the parcel, up over the hand, blown about a little and always behind the walk
      const bob = 0.07 * Math.sin(t * 2.1 + own), back = 0.18 + 0.1 * Math.sin(t * 1.3 + own), bx = hr[0] + (rx * 0.18 - fx * back) * z, by = ay + (0.95 + bob) * z, bz = hr[2] + (rz * 0.18 - fz * back) * z, u = (h >>> 17) % 3;
      F.seg(hr[0], hr[1], hr[2], bx, by - 0.2, bz, 0.025, PLC.cream);
      plfParcel(F, bx, by, bz, u ? 0.4 : 0.34, u === 1 ? 0.52 : 0.36, u === 2 ? 0.66 : 0.44, yaw + 0.4 * Math.sin(t * 0.7 + own), pk(PLF_PAPER, 7), pk([PLC.red, PLC.teal, PLC.plum], 8), 0, 0.12 * Math.sin(t * 1.7 + own));
    }
  } else if (who === "carrier") {
    L(0.24, 0.32, 0.58, 0.44, coat); T(0.56, 0, 0, 0.29, 0.1, 0.4, PLC.cream);
    H(0.13, 0, 0, 0.3, 0.03, 0.3, PLC.dark); H(0.2, 0, 0, 0.22, 0.12, 0.21, PLC.dark);
    if (!busy) {   // the tower, each parcel a little behind the one below it as it sways
      let y = Math.min(hl[1], hr[1]) - 0.02; const cx = (hl[0] + hr[0]) / 2, cz = (hl[2] + hr[2]) / 2;
      for (let i = 0; i < 5; i++) {
        const w = [0.62, 0.5, 0.56, 0.36, 0.26][i] * z, d = [0.42, 0.36, 0.34, 0.3, 0.26][i] * z, tall = [0.26, 0.22, 0.28, 0.2, 0.2][i] * z, a = i * i * 0.022 * Math.sin(t * 2.3 + own - i * 0.35);
        plfParcel(F, cx + fx * 0.1 + rx * a, y + tall / 2, cz + fz * 0.1 + rz * a, d, tall, w, yaw + 0.13 * ((i * 7 + h) % 5 - 2), PLF_PAPER[(h + i) % 4], [PLC.red, PLC.teal, PLC.plum][(h + i) % 3], 0, a * 0.8);
        y += tall;
      }
    }
  } else if (who === "matron") {
    L(0.02, 0.5, 0.3, 0.66, coat); L(0.28, 0.6, 0.3, 0.78, coat); L(0.46, 0.62, 0.07, 0.8, PLC.cream); T(0.3, 0, 0, 0.46, 0.3, 0.62, coat);
    T(0.6, 0, 0, 0.36, 0.1, 0.46, PLC.cream);
    H(0.15, 0, 0, 0.36, 0.1, 0.36, PLC.plum); H(0.36, -0.08, 0.08, 0.05, 0.42, 0.13, PLC.saffron, 0.35); H(0, -0.07, 0, 0.16, 0.22, 0.28, b.hair);
    if (!busy) { plfParcel(F, hl[0], hl[1] - 0.1 * z, hl[2], 0.46 * z, 0.36 * z, 0.22 * z, yaw, PLC.kraft, PLC.teal); F.box(hr[0], hr[1] - 0.14 * z, hr[2], 0.34 * z, 0.26 * z, 0.16 * z, yaw, 0, PLC.brick); }
  } else {
    L(0.12, 0.26, 0.24, 0.38, PLC.ink);
    H(0.14, 0, 0, 0.27, 0.08, 0.26, PLC.saffron); H(0.12, 0.17, 0, 0.12, 0.03, 0.2, PLC.saffron);
    if (hop) {   // the pogo stick: its handle, its foot rest, and its spring, long in the air and short on the ground
      const g = q.y! - hop * s, x = px + fx * 0.14 * z, w = pz + fz * 0.14 * z, tip = Math.max(g, q.y! - 0.62 * s);
      F.seg(x, q.y! + 0.95 * z, w, x, q.y! - 0.02, w, 0.06, PLC.red); F.box(x, q.y! + 0.95 * z, w, 0.07, 0.07, 0.6 * z, yaw, 0, PLC.dark); F.box(x, q.y! + 0.01, w, 0.1, 0.05, 0.5 * z, yaw, 0, PLC.dark);
      const n = 4, len = q.y! - tip; for (let i = 0; i < n; i++) F.box(x, tip + len * (i + 0.5) / n, w, (i % 2 ? 0.2 : 0.13), len / n * 0.55, (i % 2 ? 0.2 : 0.13), yaw, 0, PLC.brass);
    } else if (!busy) {   // a paper aeroplane, held up ready to go
      for (const k of [-1, 1]) F.box(hr[0] + fx * 0.05 + rx * k * 0.08, hr[1] + 0.12, hr[2] + fz * 0.05 + rz * k * 0.08, 0.46, 0.025, 0.2, yaw - k * 0.35, 0.15, 0xfff6de, k * 0.3);
    }
  }
}

// ---- robots and neighbours ---------------------------------------------------------------------
// Their extra moves, which the scenes beside the route set (life.ts): `act` 0..1 works what each has (the pillar box's mouth, the cabinet's
// drawer, the sorter's arms, the sack's shiver).
export const PLF_ACT = { act: -1 };
const PLF_LEG = 0x9a7a3a;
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
      B(f, u, k * apart, 0.03, d, d, 0xfffbec); B(f + 0.02, u - (b.nod ?? 0) * 0.08, k * apart - turn * 0.05, 0.03, d * 0.5, d * 0.5, PLC.dark);
    }
  };
  const head = (u: number) => { const p = P(0, u, 0); F.head[0] = p[0]; F.head[1] = p[1]; F.head[2] = p[2]; };
  if (who === "pillar") {
    // A pillar box that has got up on two legs.
    leg(-0.16, 0.38, 0.11, PLF_LEG, PLC.dark, 0); leg(0.16, 0.38, 0.11, PLF_LEG, PLC.dark, 1);
    O(0, 0.42, 0, 0.74, 0.16, PLC.dark); O(0, 1.0, 0, 0.64, 1.06, PLC.red);
    const open = act < 0 ? 0.1 : 0.1 + 0.32 * act;
    B(0.3, 1.2 - open / 2, 0, 0.08, open, 0.44, PLC.dark); B(0.32, 1.22, 0, 0.12, 0.04, 0.5, PLC.brick);   // (the mouth letters go in at)
    B(0.31, 0.72, 0, 0.05, 0.26, 0.28, PLC.cream); eyes(0.33, 1.39, 0.13, 0.2);
    O(0, 1.56, 0, 0.84, 0.12, PLC.brick); O(0, 1.66, 0, 0.6, 0.1, PLC.red); B(0, 1.75, 0, 0.14, 0.1, 0.14, PLC.brass);
    arm(0, 1.12, -0.36, 0, 0.55, PLF_LEG, PLC.cream); arm(0, 1.12, 0.36, 1, 0.55, PLF_LEG, PLC.cream); head(1.55);
  } else if (who === "cabinet") {
    // A filing cabinet with a desk lamp for a head, whose drawers slide out as it thinks of things.
    leg(-0.16, 0.34, 0.1, PLF_LEG, PLC.dark, 0); leg(0.16, 0.34, 0.1, PLF_LEG, PLC.dark, 1);
    B(0, 0.96, 0, 0.56, 1.24, 0.62, PLC.teal); B(0, 1.6, 0, 0.62, 0.06, 0.68, 0x2f5f66);
    const which = act < 0 ? Math.floor((t + own) / 2.6) % 3 : 2, o = act < 0 ? Math.max(0, Math.sin(((t + own) / 2.6 % 1) * Math.PI)) ** 2 * 0.4 : act * 0.5;
    for (let i = 0; i < 3; i++) {
      const u = 0.56 + i * 0.4, f = 0.29 + (i === which ? o : 0);
      if (i === which && o > 0.03) { B(0.28 + o / 2, u, 0, o, 0.3, 0.5, 0x2f5f66); B(0.28 + o * 0.5, u + 0.17, 0, o * 0.8, 0.12, 0.42, 0xfff6de); }
      B(f, u, 0, 0.04, 0.35, 0.55, 0x5fa0a4); B(f + 0.03, u + 0.05, 0, 0.03, 0.1, 0.22, PLC.cream); B(f + 0.04, u - 0.09, 0, 0.05, 0.04, 0.2, PLC.brass);
    }
    const nod = 0.12 * Math.sin(t * 1.7 + own) + (b.nod ?? 0);
    const a = P(-0.12, 1.62, 0), c = P(-0.26, 1.96, 0), e = P(0.08, 2.2 - nod * 0.3, 0);
    F.seg(a[0], a[1], a[2], c[0], c[1], c[2], 0.06 * s, PLC.brass); F.seg(c[0], c[1], c[2], e[0], e[1], e[2], 0.06 * s, PLC.brass);
    B(0.12, 2.16 - nod * 0.3, 0, 0.2, 0.2, 0.24, PLC.saffron, -0.6 - nod); B(0.22, 2.08 - nod * 0.35, 0, 0.16, 0.16, 0.4, PLC.saffron, -0.6 - nod); B(0.3, 2.02 - nod * 0.4, 0, 0.05, 0.1, 0.3, 0xfffbec, -0.6 - nod);
    arm(0, 1.4, -0.36, 0, 0.6, PLC.brass, PLC.cream); arm(0, 1.4, 0.36, 1, 0.6, PLC.brass, PLC.cream); head(2.05);
  } else if (who === "stamp") {
    // A rubber stamp, which gets about by stamping: a mark for every hop is left behind it.
    const k = walking ? b.jig! * 0.5 / Math.PI : 0, u = walking ? k - Math.floor(k) : 0, up = Math.sin(u * Math.PI), sq = walking ? 1 - 0.22 * Math.max(0, 1 - Math.min(u, 1 - u) * 9) : 1 + 0.03 * Math.sin(t * 3 + own), stride = Math.PI / 0.5 / 4.6;
    lift = 0.42 * up * s;
    B(0, 0.05, 0, 0.62, 0.1, 0.86, PLC.plum); B(0, 0.17, 0, 0.66, 0.16, 0.9, PLC.wood); B(0, 0.28 * sq, 0, 0.42, 0.12, 0.56, 0xa86a3c);
    B(0, 0.62 * sq, 0, 0.24, 0.6 * sq, 0.24, 0xa86a3c); O(0, 0.98 * sq, 0, 0.4, 0.14, PLC.wood); O(0, 1.24 * sq, 0, 0.56, 0.42 * sq, 0xa86a3c); O(0, 1.49 * sq, 0, 0.38, 0.12, 0xa86a3c);
    eyes(0.29, 1.3 * sq, 0.13, 0.18); B(0.29, 1.12 * sq, 0, 0.03, 0.04, 0.16, PLC.dark);
    B(0, 1.58 * sq, 0, 0.4, 0.04, 0.4, PLC.ink); B(0, 1.65 * sq, 0, 0.28, 0.12, 0.28, PLC.ink); B(0, 1.61 * sq, 0, 0.3, 0.04, 0.3, PLC.saffron);
    if (walking) for (let i = 0; i < 3; i++) {
      const d = (u + i) * stride; if (d < 0.2) continue;
      const gx = x - fx * d, gz = z - fz * d;
      F.box(gx, CURB_H + 0.012, gz, 0.6, 0.02, 0.82, yaw, 0, PLC.plum); F.box(gx, CURB_H + 0.016, gz, 0.42, 0.02, 0.62, yaw, 0, 0xe8cfa8); F.box(gx, CURB_H + 0.02, gz, 0.14, 0.02, 0.5, yaw, 0, PLC.plum);
    }
    const hand = P(0.1, 0.8, 0.3); F.handR[0] = hand[0]; F.handR[1] = hand[1]; F.handR[2] = hand[2]; head(1.4);
  } else if (who === "sorter") {
    // The sorting frame is a gentleman: pigeonholes for a waistcoat, four arms, a moustache like a brush and a top hat.
    leg(-0.26, 0.62, 0.1, PLC.dark, PLC.cream, 0); leg(0.26, 0.62, 0.1, PLC.dark, PLC.cream, 1);
    B(-0.03, 1.12, 0, 0.36, 1.0, 1.1, PLC.plum);
    for (let r = 0; r < 4; r++) for (let u = 0; u < 3; u++) { const n = (h >>> ((r * 3 + u) % 13)) % 4; B(0.16, 0.8 + u * 0.3, -0.39 + r * 0.26, 0.02, 0.22, 0.2, 0x3a1c2a); if (n) B(0.17, 0.72 + u * 0.3 + n * 0.02, -0.39 + r * 0.26, 0.03, 0.05 + n * 0.035, 0.16, [0xfff6de, PLC.saffron, PLC.apricot][n - 1]); }
    B(0, 1.8, 0, 0.32, 0.36, 0.46, PLC.brass); eyes(0.17, 1.87, 0.11, 0.13); B(0.19, 1.73, 0, 0.07, 0.09, 0.42, PLC.dark);
    B(0, 2.0, 0, 0.56, 0.05, 0.64, PLC.dark); B(0, 2.24, 0, 0.36, 0.44, 0.42, PLC.dark); B(0, 2.08, 0, 0.38, 0.08, 0.44, PLC.red);
    for (let i = 0; i < 4; i++) {
      const k = i % 2 ? 1 : -1, busy = act < 0 ? 0.5 : act, a = 1.2 + 0.7 * busy * Math.sin(t * (3 + busy * 9) + own + i * 1.7) + (i > 1 ? -0.5 : 0.3), p = P(0.02, i > 1 ? 0.95 : 1.45, k * 0.56);
      const e = F.limb(p[0], p[1], p[2], yaw, a, 0.62 * s, 0.07 * s, PLC.brass, 0.5, k); plfLetter(F, e[0], e[1] + 0.06, e[2], yaw + 0.3 * k, 0.2, 0, 1.15);
      if (i === 1) { F.handR[0] = e[0]; F.handR[1] = e[1]; F.handR[2] = e[2]; }
    }
    head(1.85);
  } else if (who === "scales") {
    // A pair of letter scales on one wheel, for ever finding its balance.
    const roll = walking ? b.jig! * 0.75 : 0, dip = 0.16 * Math.sin(t * 2.2 + own) + (legs[1] - legs[0]) * 0.1;
    B(0, 0.28, 0, 0.56, 0.56, 0.1, PLC.dark, -roll); B(0, 0.28, 0, 0.56, 0.56, 0.095, PLC.dark, -roll + Math.PI / 4); B(0, 0.28, 0, 0.3, 0.3, 0.12, PLC.saffron, -roll);
    B(0, 0.62, 0, 0.12, 0.2, 0.26, PLC.brass); O(0, 0.86, 0, 0.44, 0.34, PLC.ink); B(0, 1.2, 0, 0.1, 0.42, 0.1, PLC.brass);
    B(0, 1.62, 0, 0.16, 0.6, 0.42, PLC.ink); B(0, 1.62, 0, 0.15, 0.42, 0.6, PLC.ink); B(0.06, 1.62, 0, 0.1, 0.46, 0.34, PLC.cream); B(0.055, 1.62, 0, 0.1, 0.34, 0.46, PLC.cream);
    eyes(0.12, 1.69, 0.11, 0.13); B(0.13, 1.5, 0, 0.03, 0.04, 0.2, PLC.red, 0, dip * 3);
    B(0, 2.0, 0, 0.09, 0.09, 1.9, PLC.brass, 0, dip); B(0, 2.06, 0, 0.16, 0.16, 0.16, PLC.saffron);
    for (const k of [-1, 1]) {
      const p = P(0, 2.0 - k * dip * 0.92, k * 0.92), y = p[1] - 0.62 * s, sw = 0.05 * Math.sin(t * 2.2 + own + 1);
      for (const f of [-0.17, 0.17]) F.seg(p[0], p[1], p[2], p[0] + fx * f * s + rx * sw, y, p[2] + fz * f * s + rz * sw, 0.025, PLC.cream);
      F.box(p[0] + rx * sw, y, p[2] + rz * sw, 0.46 * s, 0.05 * s, 0.46 * s, yaw, 0, PLC.brass);
      if (k > 0) plfParcel(F, p[0] + rx * sw, y + 0.17 * s, p[2] + rz * sw, 0.3 * s, 0.28 * s, 0.32 * s, yaw + 0.3, PLC.kraft); else F.box(p[0] + rx * sw, y + 0.1 * s, p[2] + rz * sw, 0.18 * s, 0.16 * s, 0.18 * s, yaw, 0, PLC.dark);
      const g = k > 0 ? F.handR : F.handL; g[0] = p[0]; g[1] = y; g[2] = p[2];
    }
    head(1.7);
  } else if (who === "strider") {
    // A neighbour on three long legs, with a small hat for so tall a caller.
    const c = PLC.lilac, bob = 0.05 * Math.sin(walking ? b.jig! * 2 : t * 1.4 + own);
    for (let i = 0; i < 3; i++) {
      const a = walking ? Math.sin(b.jig! * 0.66 + i * Math.PI * 2 / 3) * 0.3 : 0.05 * (i - 1), g = (i - 1) * 0.24, p = P(0, 1.5 + bob, g * 0.6), kn = P(0.32 + Math.sin(a) * 0.4, 0.95, g * 1.6), e = P(Math.sin(a) * 1.3, 0.03 + (walking ? 0.14 * Math.max(0, Math.cos(b.jig! * 0.66 + i * Math.PI * 2 / 3)) : 0), g * 1.5);
      F.seg(p[0], p[1], p[2], kn[0], kn[1], kn[2], 0.08 * s, c); F.seg(kn[0], kn[1], kn[2], e[0], e[1], e[2], 0.07 * s, c); F.box(e[0] + fx * 0.05, e[1] + 0.03, e[2] + fz * 0.05, 0.24 * s, 0.08 * s, 0.15 * s, yaw, 0, PLC.red);
    }
    O(0, 1.78 + bob, 0, 0.6, 0.42, c); O(0, 1.5 + bob, 0, 0.44, 0.2, 0x8a72a8); O(0, 1.56 + bob, 0, 0.66, 0.1, PLC.saffron); B(0.22, 1.36 + bob, 0.18, 0.06, 0.36, 0.14, PLC.saffron, 0, 0.15);
    eyes(0.31, 1.86 + bob, 0.13, 0.19); B(0.31, 1.68 + bob, 0, 0.03, 0.04, 0.14, PLC.dark);
    B(0, 2.02 + bob, 0, 0.4, 0.03, 0.4, PLC.dark); B(0, 2.11 + bob, 0, 0.25, 0.16, 0.25, PLC.dark);
    lift = bob * s; arm(0.05, 1.6, -0.3, 0, 0.7, c, c); arm(0.05, 1.6, 0.3, 1, 0.7, c, c); head(1.85);
  } else if (who === "sack") {
    // A sack of post in pale canvas, tied round the neck with string. Somebody in there looks out between the letters.
    const w = walking ? Math.sin(b.jig!) : 0.4 * Math.sin(t * 1.3 + own), sh = act > 0 ? act * 0.05 * Math.sin(t * 60) : 0, C = 0xe6dcc6, D = 0xcabd9f;
    for (const k of [-1, 1]) { const p = P(0.12 + k * 0.12 * w, 0.05, k * 0.17); F.box(p[0], p[1], p[2], 0.32 * s, 0.11 * s, 0.19 * s, yaw, 0, PLC.ink); }
    const u = (n: number) => 0.012 * w * n;
    O(sh, 0.24, 0, 0.78, 0.3, D); O(sh + u(2), 0.56, u(2), 0.94, 0.42, C); O(sh + u(4), 0.9, u(4), 0.8, 0.3, C); O(sh + u(5), 1.1, u(5), 0.56, 0.16, D);
    B(0.44 + u(2), 0.62, u(2), 0.06, 0.3, 0.42, PLC.teal); B(0.46 + u(2), 0.62, u(2), 0.05, 0.18, 0.28, C);   // (its stencil)
    O(u(6), 1.21, u(6), 0.42, 0.09, PLC.red); B(0.22 + u(6), 1.14, 0.14, 0.04, 0.24, 0.06, PLC.red, 0, 0.3); O(u(7), 1.32, u(7), 0.6, 0.14, C);
    B(-0.02, 1.52, u(8), 0.3, 0.32, 0.4, PLC.dark); eyes(0.16 + u(8), 1.5, 0.12, 0.2);
    for (const [f, d, r, roll, c] of [[-0.1, 1.72, -0.24, 0.35, 0xfff6de], [-0.14, 1.8, 0.02, -0.12, PLC.saffron], [-0.1, 1.7, 0.26, -0.45, 0xfff6de], [0.08, 1.46, -0.32, 0.5, PLC.apricot], [0.08, 1.46, 0.33, -0.55, 0xfff6de]]) B(f + u(8), d + 0.03 * Math.sin(t * 2.4 + own + r * 9), r + u(8), 0.04, 0.36, 0.28, c, 0, roll);
    const p = P(0.2, 1.0, 0.45); F.handR[0] = p[0]; F.handR[1] = p[1]; F.handR[2] = p[2]; head(1.5);
  } else {
    // A neighbour with a very long neck, and a scarf that was knitted for it.
    const c = PLC.sage;
    F.personBody({ ...b, shirt: PLC.teal, pants: PLC.dark, skin: PLC.teal, hair: PLC.teal, hat: undefined });
    B(0, 0.76, 0, 0.36, 0.5, 0.46, PLC.teal);
    let q = P(0, 1.42, 0); const n = 6;
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n, w = Math.sin(t * 1.2 + own + u * 2) * 0.1 * u + turn * 0.12 * u, e = P(0.24 * Math.sin(u * 2.6) + (b.nod ?? 0) * 0.5 * u * u, 1.42 + 1.0 * u - Math.abs(b.nod ?? 0) * 0.3 * u * u, w);
      F.seg(q[0], q[1], q[2], e[0], e[1], e[2], 0.2 * s, i < 4 ? [PLC.saffron, PLC.red][i % 2] : c); q = e;
    }
    const hy = yaw + turn, gx = Math.cos(hy), gz = -Math.sin(hy), H = (f: number, u: number, r: number, sx: number, sy: number, sz: number, k: number) => F.box(q[0] + (gx * f - gz * r) * s, q[1] + u * s, q[2] + (gz * f + gx * r) * s, sx * s, sy * s, sz * s, hy, 0, k);
    H(0.08, 0.06, 0, 0.42, 0.26, 0.28, c); for (const k of [-1, 1]) { H(0.2, 0.15, k * 0.13, 0.12, 0.13, 0.07, blink ? c : 0xfffbec); if (!blink) H(0.25, 0.15, k * 0.15, 0.05, 0.07, 0.05, PLC.dark); }
    H(0.0, 0.23, 0, 0.34, 0.09, 0.34, PLC.plum); H(0.2, 0.2, 0, 0.16, 0.03, 0.24, PLC.plum);
    B(-0.2, 1.1, 0.2, 0.05, 0.6, 0.16, PLC.red, 0, 0.1 * Math.sin(t * 2 + own));
    F.head[0] = q[0]; F.head[1] = q[1]; F.head[2] = q[2];
  }
}

// ---- the pitches on the pavement ---------------------------------------------------------------
// The street musician's post horn: its coil before the chest and its bell out ahead, which swells with the tune.
export function plfHorn(F: Figures, p: { x: number; z: number; h: number; s?: number; phase: number }, b: Body) {
  const h = p.h, fx = Math.cos(h), fz = -Math.sin(h), rx = -fz, rz = fx, [ax, ay, az] = F.head, puff = 1 + 0.12 * Math.sin(p.phase * 7), at = (f: number, r: number): [number, number] => [ax + fx * f + rx * r, az + fz * f + rz * r];
  let [x, z] = at(0.45, 0); F.seg(at(0.12, 0)[0], ay - 0.06, at(0.12, 0)[1], x, ay - 0.1, z, 0.05, PLC.brass);
  for (const [u, r, a, c] of [[0.2, 0, 0.4, 0.07], [-0.2, 0, 0.4, 0.07], [0, 0.2, 0.07, 0.4], [0, -0.2, 0.07, 0.4]]) { [x, z] = at(0.45, r); F.box(x, ay - 0.1 + u, z, 0.07, c, a, h, 0, PLC.brass); }
  [x, z] = at(0.72, 0); F.box(x, ay + 0.1, z, 0.5, 0.1, 0.1, h, 0, PLC.brass);
  [x, z] = at(1.0, 0); F.box(x, ay + 0.1, z, 0.18, 0.3 * puff, 0.3 * puff, h, 0, PLC.saffron); [x, z] = at(1.1, 0); F.box(x, ay + 0.1, z, 0.05, 0.44 * puff, 0.44 * puff, h, 0, PLC.brass);
  if (!b.armOut) { const y = b.y ?? CURB_H; [x, z] = at(0.9, -0.5); F.box(x, y + 0.08, z, 0.36, 0.16, 0.36, h, 0, PLC.ink); }   // (a hat put down for pennies)
}
// The seller's cart, centred on (x, z) with its length across the heading h: hot soup by the ladle, under a stamp of an awning.
export function plfCart(F: Figures, x: number, z: number, h: number, y = CURB_H) {
  const fx = Math.cos(h), fz = -Math.sin(h), rx = -fz, rz = fx, t = plNow();
  const at = (f: number, u: number, r: number, sx: number, sy: number, sz: number, c: number, roll = 0) => F.box(x + fx * f + rx * r, y + u, z + fz * f + rz * r, sx, sy, sz, h, 0, c, roll);
  at(0, 0.7, 0, 0.8, 0.6, 1.6, PLC.red); at(0, 1.03, 0, 0.9, 0.07, 1.7, PLC.cream); at(0.41, 0.72, 0, 0.02, 0.3, 0.9, PLC.cream);
  for (const k of [-1, 1]) { at(0, 0.34, k * 0.84, 0.64, 0.64, 0.07, PLC.ink); at(0, 0.34, k * 0.87, 0.24, 0.24, 0.07, PLC.saffron); at(-0.3, 1.6, k * 0.76, 0.06, 1.15, 0.06, PLC.brass); }
  at(0, 1.24, -0.3, 0.5, 0.36, 0.5, PLC.brass); at(0, 1.44, -0.3, 0.54, 0.05, 0.54, PLC.dark); at(0, 1.2, 0.35, 0.4, 0.26, 0.5, PLC.kraft);
  for (let i = 0; i < 6; i++) at(0.05, 2.2, -0.8 + i * 0.32, 1.3, 0.08, 0.32, i % 2 ? PLC.cream : PLC.teal);
  for (let i = 0; i < 6; i++) at(0.7, 2.1, -0.8 + i * 0.32, 0.05, 0.2, 0.32, i % 2 ? PLC.cream : PLC.teal);
  for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1, d = 0.1 + 0.22 * Math.sin(u * Math.PI); at(0.05 * Math.sin(u * 5 + i), 1.5 + u * 0.6, -0.3, d, d, d, 0xfff8ea); }
}
