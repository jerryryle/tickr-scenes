// The pop-up town's people, dogs and crew (README.md, on the pop-up city), as a
// six-year-old cuts paper dolls for the kindergarten collage (popup-collage.ts): a big round head with
// a crayon face, a bright rectangle of a body or a triangle of a dress, and strips of paper for arms
// and legs.
//
// 1. A **doll card** is a flat piece of bright paper a couple of centimetres thick with a card a
//    little larger and half as thick behind it in crayon black, so a fat crayon line rims it seen
//    face-on and edge-on. The people are instanced boxes in one colour each (figure.ts Figures), so
//    every doll card is a box. Cards that overlap in one layer differ in thickness, so that no two of
//    their faces share a plane.
// 2. A doll stands in its own side plane, its parts in layers across it: the body and head in the
//    middle, a leg strip either side of it and an arm strip outside each leg. Seen edge-on, from
//    ahead or behind, it is a line PFG_SPAN (15 cm) wide.
// 3. Each limb is two strips joined at the hip and knee or the shoulder and elbow, and the walk
//    (bodies.ts walkSwing, character.ts walkPose) swings them about the joints.
// 4. The head is as round as boxes allow (pfgRound).
//    Its face is drawn on both sides: two dot eyes, a smile and pink cheeks, frontal however the
//    doll is turned, as a child draws it.
//
// The people's clothes and hats come from the collage's construction paper (popup-collage.ts KG),
// picked from their own colours so each keeps their look frame to frame and on a scrub. The crew are
// built once into the rig's meshes (character.ts), so their parts are real cut-out polygons
// (popup-collage.ts kgCut) instead of boxes.
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import type { Figures } from "../figure.ts";
import type { Body, DogPose, V3 } from "../bodies.ts";
import { mulberry32 } from "../rng.ts";
import { kgCut, kgDisc, kgRect, kgStar } from "./popup-collage.ts";
import { KG } from "./popup-palette.ts";

const PFG_T = 0.022;        // a card's thickness (m)
const PFG_E = 0.022;        // how far the crayon line shows round a card
const PFG_LEG_Z = 0.03;     // a leg strip's layer, either side of the middle
const PFG_ARM_Z = 0.062;    // an arm strip's layer
const PFG_DRESS_T = 0.09;   // a dress is thick enough to cover the legs' layers
export const PFG_SPAN = 2 * PFG_ARM_Z + PFG_T;
const PFG_INK = KG.black, PFG_CHEEK = 0xf79ab8, PFG_SMILE = 0xd8262b;
const PFG_TOPS = [KG.red, KG.yellow, KG.blue, KG.orange, KG.purple, KG.pink, KG.green, KG.sky, KG.lime];
const PFG_BOTTOMS = [KG.blue, KG.black, KG.brown, KG.purple, KG.green, KG.red];
const PFG_DRESSES = [KG.pink, KG.red, KG.yellow, KG.purple, KG.orange, KG.sky, KG.lime];
const PFG_SHOES = [KG.black, KG.red, KG.brown, KG.blue];
const PFG_STRIPES = [KG.white, KG.yellow, KG.red];

// A doll card centred at (x, y, z): sx along its forward, sy up, turned and tipped as Figures.box
// turns a box, with its crayon line behind it. `t` is its thickness.
function pfgCard(F: Figures, x: number, y: number, z: number, sx: number, sy: number, yaw: number, pitch: number, c: number, roll = 0, t = PFG_T) {
  F.box(x, y, z, sx, sy, t, yaw, pitch, c, roll);
  F.box(x, y, z, sx + 2 * PFG_E, sy + 2 * PFG_E, t * 0.5, yaw, pitch, PFG_INK, roll);
}
// A round card of radius r at (x, y, z), as round as boxes cut it: an octagon of four strips laid
// across each other at 45° steps, each a little thinner than the last so their faces never meet, and
// the crayon line behind it.
function pfgRound(F: Figures, x: number, y: number, z: number, r: number, yaw: number, pitch: number, c: number, roll = 0, t = PFG_T) {
  for (let i = 0; i < 4; i++) {
    const p = pitch + i * Math.PI / 4, re = r + PFG_E;
    F.box(x, y, z, 2 * r, PFG_OCT * r, t * (1 - 0.05 * i), yaw, p, c, roll);
    F.box(x, y, z, 2 * re, PFG_OCT * re, t * (0.5 - 0.03 * i), yaw, p, PFG_INK, roll);
  }
}
// A strip 2r long and this many r wide, laid four times at 45° steps, makes an octagon of inradius r.
const PFG_OCT = 2 * Math.tan(Math.PI / 8);
// A limb strip from (x, y, z), swung as Figures.limb swings a limb, with its crayon line. Writes
// its end into `end` and returns it.
function pfgLimb(F: Figures, x: number, y: number, z: number, yaw: number, swing: number, len: number, w: number, c: number, out: number, k: number, end: V3): V3 {
  const e = F.limb(x, y, z, yaw, swing, len, w, c, out, k, PFG_T);
  end[0] = e[0]; end[1] = e[1]; end[2] = e[2];
  const dx = (e[0] - x) / len, dy = (e[1] - y) / len, dz = (e[2] - z) / len;
  F.limb(x - dx * PFG_E, y - dy * PFG_E, z - dz * PFG_E, yaw, swing, len + 2 * PFG_E, w + 2 * PFG_E, PFG_INK, out, k, PFG_T * 0.5);
  return end;
}

const pfgElbow: V3 = [0, 0, 0], pfgShoulder: V3 = [0, 0, 0], pfgHip: V3 = [0, 0, 0];

// A person in the pop-up town (figure.ts Figures.person sends them here). A third of the grown women
// wear a dress, a triangle of three stepped cards down to the knee; the rest a rectangle of a top
// over strip legs, some with a stripe glued across it. A hat is one of a peaked cap, a top hat, a
// paper crown and a bobble hat, or none over the hair; a hat the caller gives is drawn as a cap, or a
// tall hat with hatH. Afterwards F.handL, handR, footL, footR, kneeL, kneeR, head and hipC hold
// where those ended up.
export function pfgPerson(F: Figures, b: Body) {
  const s = b.s ?? 1, yaw = b.yaw, fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw);
  const k = ((b.shirt * 7 + b.pants * 13 + b.skin * 3 + b.hair) >>> 0) % 997, h = Math.imul(k + 1, 2654435761) >>> 0;
  const pk = (a: readonly number[], i: number) => a[(h >>> (i * 3)) % a.length];
  const adult = s >= 0.8, dress = adult && (h >>> 9) % 10 < 3, wob = (((h >>> 20) % 9) - 4) * 0.012;
  const top = dress ? pk(PFG_DRESSES, 1) : pk(PFG_TOPS, 1), bottom = pk(PFG_BOTTOMS, 2) === top ? KG.black : pk(PFG_BOTTOMS, 2);
  const legC = dress ? b.skin : bottom, shoe = pk(PFG_SHOES, 3);
  const y0 = b.y ?? CURB_H, H = b.hip ?? 0.86 * s, hy = y0 + H, lean = b.lean ?? 0, tilt = b.tilt ?? 0, bulk = b.bulk ?? 1;
  const legs = b.legs ?? [0, 0], arms = b.arms ?? [0, 0], lo = b.legOut ?? [0, 0], ao = b.armOut ?? [0, 0];
  F.hipC[0] = b.x; F.hipC[1] = hy; F.hipC[2] = b.z;
  // up: the point d up the body from the hips, o to its right.
  const up = (d: number, o = 0): V3 => [b.x + (fx * Math.sin(lean) + rx * Math.sin(tilt)) * d + rx * o, hy + Math.cos(lean) * Math.cos(tilt) * d, b.z + (fz * Math.sin(lean) + rz * Math.sin(tilt)) * d + rz * o];
  // Legs: thigh and shin strips (straight when the pose bends no knee), a fat shoe under the foot.
  const thigh = b.shins ? 0.45 * s : 0.43 * s;
  for (let i = 0; i < 2; i++) {
    const kk = i === 0 ? -1 : 1, kn = i === 0 ? F.kneeL : F.kneeR, ft = i === 0 ? F.footL : F.footR;
    pfgHip[0] = b.x + rx * kk * PFG_LEG_Z; pfgHip[1] = hy; pfgHip[2] = b.z + rz * kk * PFG_LEG_Z;
    pfgLimb(F, pfgHip[0], hy, pfgHip[2], yaw, legs[i], thigh, 0.11 * s, legC, lo[i], kk, kn);
    pfgLimb(F, kn[0], kn[1], kn[2], yaw, b.shins ? b.shins[i] : legs[i], 0.43 * s, 0.1 * s, legC, lo[i] * 0.5, kk, ft);
    F.box(ft[0] + fx * 0.05 * s, ft[1] + 0.04 * s, ft[2] + fz * 0.05 * s, 0.24 * s, 0.09 * s, PFG_T + 0.008, yaw, 0, shoe);
  }
  // The body: a rectangle of a top, or a dress in three steps widening to the knee.
  if (dress) {
    for (const [d, w, hh, t] of [[0.42, 0.26, 0.32, 1], [0.12, 0.42, 0.3, 0.9], [-0.18, 0.6, 0.32, 0.8]]) {
      const p = up(d * s); pfgCard(F, p[0], p[1], p[2], w * s * bulk, hh * s, yaw, -lean + wob, top, -tilt, PFG_DRESS_T * t);
    }
  } else {
    const tc = up(0.3 * s);
    pfgCard(F, tc[0], tc[1], tc[2], 0.36 * s * bulk, 0.66 * s, yaw, -lean + wob, top, -tilt);
    if ((h >>> 14) % 3 === 0) { const st = up(0.3 * s); F.box(st[0], st[1], st[2], 0.362 * s * bulk, 0.1 * s, PFG_T + 0.012, yaw, -lean + wob, pk(PFG_STRIPES, 7) === top ? KG.white : pk(PFG_STRIPES, 7), -tilt); }
  }
  // Arms: upper arm and forearm strips (straight when the pose bends no elbow), a mitten of a hand.
  const fore = b.fore, foo = b.foreOut ?? [0, 0], sh = up(0.56 * s);
  for (let i = 0; i < 2; i++) {
    const kk = i === 0 ? -1 : 1, hand = i === 0 ? F.handL : F.handR;
    pfgShoulder[0] = sh[0] + rx * kk * PFG_ARM_Z; pfgShoulder[1] = sh[1]; pfgShoulder[2] = sh[2] + rz * kk * PFG_ARM_Z;
    pfgLimb(F, pfgShoulder[0], sh[1], pfgShoulder[2], yaw, arms[i], 0.3 * s, 0.09 * s, top, ao[i], kk, pfgElbow);
    pfgLimb(F, pfgElbow[0], pfgElbow[1], pfgElbow[2], yaw, fore ? fore[i] : arms[i], 0.29 * s, 0.085 * s, top, fore ? foo[i] : ao[i], kk, hand);
    F.box(hand[0], hand[1], hand[2], 0.11 * s, 0.11 * s, PFG_T + 0.004, yaw, 0, b.skin);
  }
  // The head: a big round card with its crayon face, hair glued over the top of it.
  const hc = up(0.8 * s), hyaw = yaw + (b.turn ?? 0), hp = lean + (b.nod ?? 0), hs = Math.sin(hp), hco = Math.cos(hp);
  const hfx = Math.cos(hyaw), hfz = -Math.sin(hyaw);
  F.head[0] = hc[0]; F.head[1] = hc[1]; F.head[2] = hc[2];
  // at: the point d up from the head's middle and f forward of it.
  const at = (d: number, f: number): V3 => [hc[0] + hfx * (hs * d + hco * f) * s, hc[1] + (hco * d - hs * f) * s, hc[2] + hfz * (hs * d + hco * f) * s];
  // Hd: a card on the head at (d, f), thickness t, with its crayon line or without.
  const Hd = (d: number, f: number, sx: number, sy: number, c: number, t: number, pitch = 0, edge = true) => {
    const [x, y, z] = at(d, f);
    if (edge) pfgCard(F, x, y, z, sx * s, sy * s, hyaw, -hp + pitch, c, -tilt, t);
    else F.box(x, y, z, sx * s, sy * s, t, hyaw, -hp + pitch, c, -tilt);
  };
  { const [x, y, z] = at(0, 0); pfgRound(F, x, y, z, 0.18 * s, hyaw, -hp, b.skin, -tilt); }
  // (The face, frontal: two dot eyes, a red smile turned up at its ends, pink cheeks.)
  const ft = PFG_T + 0.012;
  for (const e of [-1, 1]) {
    Hd(0.03, e * 0.06, 0.045, 0.045, PFG_INK, ft, 0, false);
    Hd(-0.035, e * 0.105, 0.04, 0.035, PFG_CHEEK, ft, 0, false);
    Hd(-0.055, e * 0.05, 0.04, 0.025, PFG_SMILE, ft, e * 0.6, false);
  }
  Hd(-0.07, 0, 0.07, 0.025, PFG_SMILE, ft, 0, false);
  const hatKind = b.hat !== undefined ? (b.hatH !== undefined ? 2 : 1) : (h >>> 11) % 6, hat = b.hat ?? pk(PFG_TOPS, 5);
  Hd(0.15, 0, 0.22, 0.07, b.hair, PFG_T * 1.3, 0, false);
  if (dress) for (const e of [-1, 1]) Hd(-0.02, e * 0.2, 0.08, 0.18, b.hair, PFG_T * 1.2);   // (bunches either side)
  if (hatKind === 1) { Hd(0.17, -0.01, 0.34, 0.1, hat, PFG_T * 1.5); Hd(0.14, 0.19, 0.14, 0.04, hat, PFG_T * 1.4, 0, false); }   // kind 1 is a peaked cap
  else if (hatKind === 2) { const ch = b.hatH ?? 0.26; Hd(0.16, 0, 0.44, 0.05, hat, PFG_T * 1.4); Hd(0.17 + ch / 2, 0, 0.26, ch, hat, PFG_T * 1.5); Hd(0.21, 0, 0.265, 0.05, KG.white, PFG_T * 1.8, 0, false); }   // kind 2 is a top hat
  else if (hatKind === 3) { Hd(0.19, 0, 0.3, 0.08, KG.yellow, PFG_T * 1.5); for (const e of [-1, 0, 1]) Hd(0.25, e * 0.1, 0.075, 0.075, KG.yellow, PFG_T * 1.4, Math.PI / 4, false); }   // kind 3 is a paper crown, its points squares on end
  else if (hatKind === 4) { Hd(0.17, 0, 0.34, 0.12, hat, PFG_T * 1.5); Hd(0.27, 0, 0.1, 0.1, KG.white, PFG_T * 1.6); }   // kind 4 is a bobble hat
}

// A dog in the pop-up town: a body, head, ear, tail and four legs cut from paper and rimmed in crayon,
// the near pair outside the body and the far pair behind it. Belle keeps her cream coat, tan ear and
// red collar.
export function pfgDog(F: Figures, d: DogPose) {
  const S = d.size ?? 1, L = S * (d.legs ?? 1), yaw = d.yaw, fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw);
  const y0 = (d.y ?? CURB_H) + (L - S) * 0.22 + (d.jump ?? 0), ds = Math.sin(d.phase * 5) * (d.gait ?? 0.6), pitch = d.pitch ?? 0, sp = Math.sin(pitch), cp = Math.cos(pitch);
  const at = (ax: number, ay: number): V3 => [d.x + fx * ax * cp, y0 + ay + ax * sp, d.z + fz * ax * cp];
  const c = d.color, belle = !!d.belle, hs = belle ? 1.25 : 1, dip = (d.head ?? 0) * 0.2 * S, lift = d.lift ?? 0;
  for (const [ax, sz] of [[0.18, -1], [0.18, 1], [-0.18, -1], [-0.18, 1]] as const) {
    const q = at(ax * S, 0.26 * S), up = ax < 0 && sz > 0 ? lift : 0, o = sz * 0.03;
    pfgLimb(F, q[0] + rx * o, q[1], q[2] + rz * o, yaw, (d.jump ? (ax > 0 ? 1.0 : -1.0) : ds * sz * (ax > 0 ? 1 : -1)) - pitch * 0.5, 0.24 * L, 0.08 * S, c, up * 1.3, sz, pfgHip);
  }
  let p = at(0, 0.33 * S); pfgCard(F, p[0], p[1], p[2], 0.54 * S, 0.24 * S, yaw, pitch, c);
  p = at(0.31 * S, 0.47 * S - dip); pfgRound(F, p[0], p[1], p[2], 0.12 * S * hs, yaw, pitch - (d.head ?? 0) * 0.6, c, 0, PFG_T * 1.1);
  p = at((0.31 + 0.12 * hs) * S, 0.45 * S - dip * 1.3); F.box(p[0], p[1], p[2], 0.07 * S, 0.07 * S, PFG_T * 1.2, yaw, 0, PFG_INK);   // (the nose)
  p = at(0.34 * S, 0.5 * S - dip); F.box(p[0], p[1], p[2], 0.04 * S, 0.04 * S, PFG_T + 0.012, yaw, 0, PFG_INK);              // (an eye on each face)
  p = at(0.25 * S, 0.45 * S - dip); F.box(p[0], p[1], p[2], 0.09 * S, 0.19 * S * hs, PFG_T * 1.4, yaw, pitch + 0.2, d.ears ?? (belle ? 0xd9b48c : KG.brown));
  if (belle) { p = at(0.2 * S, 0.38 * S); F.box(p[0], p[1], p[2], 0.05 * S, 0.16 * S, PFG_T * 1.6, yaw, pitch, KG.red); }
  p = at(-0.34 * S, 0.46 * S); pfgCard(F, p[0], p[1], p[2], 0.22 * S, 0.07 * S, yaw, 0.7 + 0.3 * Math.sin(d.tail ?? d.phase * 6), c, 0, PFG_T * 0.9);
}

// ---- the crew --------------------------------------------------------------------------------
// The crew's paper-doll dress (character.ts Character.popup), worn in the pop-up town: the driver in
// a blue body with a yellow star glued on and a blue peaked cap, the mate in a green body striped
// yellow and a yellow cap. Each part is built once in its joint's frame (x forward, y up), on the
// rig's joints; in this dress the rig brings its shoulders and hips in to the arm and leg layers
// (PFG_CREW_SHOULDER_Z, PFG_CREW_HIP_Z).
export interface PfgCrewLook { top: number; stripe?: number; trousers: number; boots: number; skin: number; hands: number; cap: number; star?: boolean; peak: boolean }
export const PFG_DRIVER: PfgCrewLook = { top: KG.blue, trousers: KG.black, boots: KG.red, skin: 0xb5815f, hands: 0xb5815f, cap: KG.blue, star: true, peak: true };
export const PFG_MATE: PfgCrewLook = { top: KG.green, stripe: KG.yellow, trousers: KG.brown, boots: KG.black, skin: 0x8a5a3c, hands: 0x8a5a3c, cap: KG.yellow, peak: false };
export const PFG_CREW_SHOULDER_Z = PFG_ARM_Z, PFG_CREW_HIP_Z = PFG_LEG_Z;

// (Each crew part's shapes stray as a child's scissors do, the same on every build: each part seeds
// its own generator.)
const PFG_U: [number, number, number] = [1, 0, 0], PFG_V: [number, number, number] = [0, 1, 0];
// A crew cut-out: polygon pts in the joint's x-y plane, z0 across it, `t` thick, with the crayon
// line behind it (the same shape grown by PFG_E about its middle, half as thick).
function pfgCutB(b: Batch, pts: number[][], c: number, t = PFG_T, z0 = 0, line = true) {
  const o: [number, number, number] = [0, 0, z0];
  kgCut(b, o, PFG_U, PFG_V, pts, t, c);
  if (!line) return;
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const grown = pts.map(([x, y]) => { const dx = x - mx, dy = y - my, l = Math.hypot(dx, dy) || 1; return [x + dx / l * PFG_E * 1.3, y + dy / l * PFG_E * 1.3]; });
  kgCut(b, o, PFG_U, PFG_V, grown, t * 0.5, PFG_INK, PFG_INK);
}
// A crew strip from (0, 0) down `len`, w wide, its end a mitten or a shoe drawn by the caller.
const pfgStripB = (b: Batch, len: number, w: number, c: number, seed: number) => pfgCutB(b, kgRect(mulberry32(seed), 0, -len / 2 + 0.02, w, len + 0.04, 0.008), c);

export function pfgCrewPelvis(b: Batch, L: PfgCrewLook) { pfgCutB(b, kgRect(mulberry32(1), 0, 0.02, 0.3, 0.2, 0.01), L.top, PFG_T * 0.9); }
export function pfgCrewTorso(b: Batch, L: PfgCrewLook) {
  const r = mulberry32(L.peak ? 2 : 3);
  pfgCutB(b, kgRect(r, 0, 0.29, 0.34, 0.62, 0.02, (r() - 0.5) * 0.06), L.top);
  const glue = (pts: number[][], c: number) => pfgCutB(b, pts, c, PFG_T + 0.014, 0, false);
  if (L.stripe !== undefined) for (const y of [0.14, 0.32]) glue(kgRect(r, 0, y, 0.345, 0.08, 0.008), L.stripe);
  if (L.star) glue(kgStar(0.02, 0.36, 0.1, 0.2), KG.yellow);   // (a yellow star on the chest)
}
export function pfgCrewHead(b: Batch, L: PfgCrewLook) {
  const r = mulberry32(L.peak ? 4 : 5);
  pfgCutB(b, kgDisc(r, 0, 0.19, 0.17, 12, 0.03), L.skin);
  // (The face, frontal, on both sides: two dot eyes, a red smile, pink cheeks.)
  const draw = (pts: number[][], c: number) => pfgCutB(b, pts, c, PFG_T + 0.012, 0, false);
  for (const e of [-1, 1]) {
    draw(kgDisc(r, e * 0.06, 0.22, 0.025, 6, 0), PFG_INK);
    draw(kgDisc(r, e * 0.105, 0.155, 0.024, 6, 0), PFG_CHEEK);
  }
  draw([[-0.08, 0.15], [-0.04, 0.12], [0.04, 0.12], [0.08, 0.15], [0.04, 0.105], [-0.04, 0.105]], PFG_SMILE);
  pfgCutB(b, kgRect(r, 0, 0.32, 0.34, 0.1, 0.01), L.cap, PFG_T * 1.4);   // (the cap's crown over the hair)
  if (L.peak) pfgCutB(b, kgRect(r, 0.2, 0.29, 0.16, 0.05, 0.005), L.cap, PFG_T * 1.3, 0, false);
  else pfgCutB(b, kgDisc(r, 0, 0.39, 0.05, 8, 0), KG.red, PFG_T * 1.3);   // (the mate's cap has a bobble)
}
export function pfgCrewUpperArm(b: Batch, L: PfgCrewLook) { pfgStripB(b, 0.29, 0.1, L.top, 6); }
export function pfgCrewForearm(b: Batch, L: PfgCrewLook) { pfgStripB(b, 0.27, 0.095, L.top, 7); pfgCutB(b, kgDisc(mulberry32(8), 0, -0.31, 0.065, 8, 0.02), L.hands, PFG_T + 0.006); }
export function pfgCrewThigh(b: Batch, L: PfgCrewLook) { pfgStripB(b, 0.43, 0.12, L.trousers, 9); }
export function pfgCrewShin(b: Batch, L: PfgCrewLook) { pfgStripB(b, 0.41, 0.11, L.trousers, 10); }
export function pfgCrewBoot(b: Batch, L: PfgCrewLook) { pfgCutB(b, kgRect(mulberry32(11), 0.05, -0.04, 0.27, 0.1, 0.01), L.boots, PFG_T + 0.008); }
