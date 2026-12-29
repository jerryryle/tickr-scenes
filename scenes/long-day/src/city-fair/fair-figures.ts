// Futura's people (FIG_STYLE.theme === "fair", figure.ts Figures.person) are in early-1960s dress.
// Men wear a suit or a sport coat over a white shirt and a narrow tie, and most suits have a
// short-brimmed hat; on a fair day as many again are in shirtsleeves and a straw hat, and the suits
// are summer greys and tans. Women wear a full swing skirt with a belt or an A-line shift to the knee, their
// hair up in a bouffant and now and then a pillbox hat. Boys wear shorts and girls a skirt with a bow
// in the hair. Each one's dress and colours are picked from their own colours, as the Victorian
// city's are (figure.ts vicPerson), so they stay theirs frame to frame and on a scrub, and the
// colours are the fair's pastels, navy and greys. A hat colour given (hat) colours the hat.
import type { Figures } from "../figure.ts";
import { SKIRT_LAP } from "../bodies.ts";
import type { Body } from "../bodies.ts";
import { CURB_H } from "../grid.ts";

export type FairDress = "suit" | "sport" | "sleeves" | "swing" | "shift" | "boy" | "girl";
const FF_SUIT = [0x8a9bb0, 0xc8c0a8, 0xa8aeb4, 0x6a7f96, 0x3a4a62];
const FF_SPORT = [0xc8b48a, 0x9fb8c8, 0x8aa890, 0xd8c8a8];
const FF_SLACKS = [0x4a4e56, 0x6a6458, 0x2e3440, 0x8a8a84];
const FF_SHIRT = [0xf6f4ee, 0xdfeaf2];
const FF_SLEEVES = [0xf6f4ee, 0xdfeaf2, 0xf2dc8a, 0x9fd8d6, 0xf2b0bc];
const FF_LIGHT = [0xc8b48a, 0xd8d0b8, 0x8a8a84];
const FF_TIE = [0xf08a6e, 0xe0b450, 0x2f5f98, 0x4fb8c0, 0xc8423a];
const FF_HAT = [0xe8d8a0, 0xd8c890, 0xf4f1e8, 0x5a5e66];
const FF_DRESS = [0xf08a6e, 0x9fd8d6, 0xf2dc8a, 0xb8e0c0, 0xf2b0bc, 0x4fb8c0, 0xf4f1e8, 0x8ab8e0, 0x2f5f98];
const FF_BELT = [0xf8f6f0, 0xe0b450, 0x26282c];
const FF_SHORTS = [0x2f5f98, 0x8a7a5a, 0x4a4e56];
const FF_BAND = 0x26282c;
// How far each thigh may swing from the thighs' mean line in a skirt (radians), so that it stays
// inside the skirt: a shift's narrow skirt allows the shortest steps.
const SKIRT_STRIDE = { swing: 0.33, shift: 0.22, girl: 0.4 };
// Each skirt's flare (Figures.skirt), in metres for an adult: from `up` above the hips to `down` below
// them along the thighs, `deep` and `wide` at the hem. (A shift starts high inside the torso, so that its
// sides leave the bodice at the hips in one line, with no waist. The others start just under the belt.)
const SKIRT = {
  swing: { up: 0.02, down: 0.56, deep: 0.7, wide: 0.76 },
  shift: { up: 0.3, down: 0.52, deep: 0.45, wide: 0.51 },
  girl: { up: 0.02, down: 0.36, deep: 0.6, wide: 0.66 },
};
const stride = ([a, b]: [number, number], lim: number): [number, number] => {
  const m = (a + b) / 2, c = (v: number) => m + Math.max(-lim, Math.min(lim, v - m));
  return [c(a), c(b)];
};

// ffgDress is what a person wears, from their colours and size.
export function ffgDress(b: Body): FairDress {
  const s = b.s ?? 1, k = ffgKey(b), h = Math.imul(k + 1, 2654435761) >>> 0;
  return s < 0.8 ? (k % 2 ? "boy" : "girl") : k % 20 < 11 ? ((h >>> 7) % 3 ? "swing" : "shift") : (["suit", "suit", "sport", "sleeves", "sleeves"] as const)[(h >>> 7) % 5];
}
const ffgKey = (b: Body) => ((b.shirt * 7 + b.pants * 13 + b.skin * 3 + b.hair) >>> 0) % 997;

export function ffgPerson(F: Figures, b: Body) {
  const s = b.s ?? 1, k = ffgKey(b), h = Math.imul(k + 1, 2654435761) >>> 0;
  const pk = <T>(a: readonly T[], i: number) => a[(h >>> (i * 3)) % a.length];
  const dress = ffgDress(b);
  const woman = dress === "swing" || dress === "shift", frock = pk(FF_DRESS, 1), legs = b.legs ?? [0, 0];
  const q: Body = { ...b, hat: undefined, hatH: undefined, coat: undefined };
  if (woman) { q.shirt = frock; q.pants = b.skin; q.legs = stride([legs[0] * 0.7, legs[1] * 0.7], SKIRT_STRIDE[dress]); }
  else if (dress === "girl") { q.shirt = frock; q.pants = b.skin; q.legs = stride(legs, SKIRT_STRIDE.girl); }
  else if (dress === "boy") { q.shirt = pk(FF_DRESS, 2); q.pants = b.skin; }
  else if (dress === "sleeves") { q.shirt = pk(FF_SLEEVES, 1); q.pants = pk(FF_LIGHT, 2); }
  else { q.shirt = dress === "suit" ? pk(FF_SUIT, 1) : pk(FF_SPORT, 1); q.pants = dress === "suit" ? q.shirt : pk(FF_SLACKS, 2); }
  F.personBody(q);
  const yaw = b.yaw, fx = Math.cos(yaw), fz = -Math.sin(yaw), tilt = b.tilt ?? 0;
  const lean = b.lean ?? 0, sl = Math.sin(lean), cl = Math.cos(lean), [px, py, pz] = F.hipC;
  // T: a box on the torso, d up it from the hips and f forward of its middle (metres, for an adult).
  const T = (d: number, f: number, sx: number, sy: number, sz: number, c: number) =>
    F.box(px + fx * (sl * d + cl * f) * s, py + (cl * d - sl * f) * s, pz + fz * (sl * d + cl * f) * s, sx * s, sy * s, sz * s, yaw, -lean, c, -tilt);
  // L: a box on the thighs, u down along their mean line from the hips and f forward of it.
  const lq = q.legs ?? [0, 0], m = (lq[0] + lq[1]) / 2, sm = Math.sin(m), cm = Math.cos(m);
  const L = (u: number, f: number, sx: number, sy: number, sz: number, c: number) =>
    F.box(px + fx * (sm * u + cm * f) * s, py + (-cm * u + sm * f) * s, pz + fz * (sm * u + cm * f) * s, sx * s, sy * s, sz * s, yaw, m, c);
  // Hd: a box on the head, d up from its middle, f forward of it and r to its right.
  const hyaw = yaw + (b.turn ?? 0), hp = lean + (b.nod ?? 0), hs = Math.sin(hp), hc = Math.cos(hp), hfx = Math.cos(hyaw), hfz = -Math.sin(hyaw), [hx, hy, hz] = F.head;
  const Hd = (d: number, f: number, sx: number, sy: number, sz: number, c: number, r = 0) =>
    F.box(hx + (hfx * (hs * d + hc * f) + Math.sin(hyaw) * r) * s, hy + (hc * d - hs * f) * s, hz + (hfz * (hs * d + hc * f) + Math.cos(hyaw) * r) * s, sx * s, sy * s, sz * s, hyaw, -hp, c);
  if (dress === "swing" || dress === "shift" || dress === "girl") {
    if (m < SKIRT_LAP) {
      // Standing or walking: one flare from the waist to the hem, swaying with the stride.
      const K = SKIRT[dress];
      F.skirt(s, yaw, m, K.up, K.down, K.deep, K.wide, frock, (lq[1] - lq[0]) * 0.1);
    } else if (dress === "shift") L(0.25, 0, 0.36, 0.52, 0.42, frock);
    else if (dress === "girl") L(0.15, 0, 0.36, 0.3, 0.44, frock);
    else {
      // Sitting in a swing skirt: over the lap, then down from the thighs to below the knee.
      L(0.16, 0, 0.36, 0.34, 0.44, frock);
      const kx = px + fx * sm * 0.3 * s, kz = pz + fz * sm * 0.3 * s, top = py - cm * 0.3 * s, bot = Math.max((b.y ?? CURB_H) + 0.3 * s, top - 0.34 * s), H = top - bot;
      if (H > 0.05) F.box(kx, (top + bot) / 2, kz, 0.56 * s, H, 0.62 * s, yaw, 0, frock, (lq[1] - lq[0]) * 0.08);
    }
    if (dress === "swing") T(0.05, 0, 0.26, 0.05, 0.38, pk(FF_BELT, 3));
  }
  if (woman) {
    // A bouffant, and now and then a pillbox hat on it.
    Hd(0.13, -0.025, 0.25, 0.1, 0.25, b.hair); Hd(0.0, -0.08, 0.16, 0.2, 0.25, b.hair);
    if (b.hat !== undefined || k % 6 === 0) Hd(0.22, -0.01, 0.15, 0.07, 0.15, b.hat ?? frock);
  } else if (dress === "girl") {
    Hd(0.12, -0.1, 0.05, 0.07, 0.2, pk(FF_DRESS, 4));   // a bow in the hair
  } else if (dress === "boy") {
    L(0.1, 0, 0.27, 0.22, 0.38, pk(FF_SHORTS, 3));
  } else if (dress === "sleeves") {
    // Shirtsleeves on a hot day, and a straw hat.
    const hat = b.hat ?? 0xe8d8a0;
    Hd(0.125, 0, 0.32, 0.02, 0.3, hat); Hd(0.18, -0.005, 0.21, 0.08, 0.2, hat); Hd(0.15, -0.005, 0.215, 0.03, 0.205, pk(FF_TIE, 5));
  } else {
    // The shirt front and a narrow tie, the jacket's hem over the hips, and most suits a short-brimmed hat.
    T(0.53, 0.122, 0.01, 0.15, 0.1, pk(FF_SHIRT, 4)); T(0.46, 0.128, 0.01, 0.26, 0.03, pk(FF_TIE, 5));
    L(0.08, 0, 0.29, 0.18, 0.39, q.shirt);
    if (b.hat !== undefined || (dress === "suit" && (h >>> 17) % 3 !== 0)) {
      const hat = b.hat ?? pk(FF_HAT, 6);
      Hd(0.125, 0, 0.3, 0.02, 0.28, hat); Hd(0.18, -0.005, 0.21, 0.09, 0.2, hat); Hd(0.15, -0.005, 0.215, 0.03, 0.205, FF_BAND);
    }
  }
}
