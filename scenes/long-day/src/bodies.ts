// The people of street life as data (figure.ts draws them): a person's pose and look (Body) and a
// dog's (DogPose), the clothes' colours, and the swing of a walk. The crowd, the vignettes and the
// clowns step their people with these and need nothing that draws.
import type { ThemeId } from "./styles.ts";
import { CURB_H } from "./grid.ts";

export type V3 = [number, number, number];

export const SHIRTS = [0xc0392b, 0x2e86c1, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xecf0f1, 0x2c3e50, 0xe67e22, 0x16a085, 0xd35400, 0x34495e, 0xff8fb0];
export const PANTS = [0x2c3e50, 0x1f2a44, 0x4a4a4a, 0x7a5a3a, 0x222222, 0x5a6a7a, 0xc8b89a];
export const SKINS = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0x6b4423];
export const HAIRS = [0x2a1a10, 0x5a3a1a, 0x111111, 0xc8a050, 0x8a3a1a, 0xaaaaaa];
// FIG_STYLE.theme is the theme of the city being drawn, null for none (longday.ts sets it as each city is
// built): people dress for it (Figures.person), and in the pop-up town dogs are card too (Figures.dog).
export const FIG_STYLE: { theme: ThemeId | null } = { theme: null };
export const UMBRELLAS = [0x1a1a1a, 0xc0392b, 0x2e86c1, 0xf1c40f, 0x16a085, 0x8e44ad, 0xff8fb0];
// A person's pose. Swings are about the body's side axis from hanging straight down (+ forward,
// PI straight up); `out` raises a limb sideways. Left first, then right, in every pair.
export interface Body {
  x: number; z: number; yaw: number;
  y?: number;                       // the feet (default: on the sidewalk)
  s?: number;                       // scale: 1 an adult, about 0.6 a child
  hip?: number;                     // hip height above the feet (default straight legs)
  legs?: [number, number];          // thigh swing
  shins?: [number, number] | null;  // shin swing (absolute), when the knees bend
  legOut?: [number, number];
  arms?: [number, number];          // upper-arm swing
  armOut?: [number, number];
  fore?: [number, number] | null;   // forearm swing (absolute), when the elbows bend
  foreOut?: [number, number];
  lean?: number;                    // torso pitch, forward
  tilt?: number;                    // torso roll, to the right
  turn?: number; nod?: number;      // head yaw (to the left) and pitch (down)
  shirt: number; pants: number; skin: number; hair: number;
  hat?: number; hatH?: number;      // a cap (or a tall hat with hatH)
  bulk?: number;                    // torso width factor (a bouncer)
  coat?: number;                    // a long coat over the shirt
  // In Victorian dress (FIG_STYLE.theme === "victorian"), what they wear: one of VicDress, chosen for them from
  // their colours unless given here. Given, their own colours dress it (vicPerson). "own" keeps
  // the body as drawn, for someone the caller costumes.
  dress?: VicDress | "own";
  vicHat?: VicHat;                  // their hat, in place of the one their dress gives them
  parasol?: number;                 // a parasol of this colour, held up by a woman in Victorian dress
  jig?: number;                     // the whimsy costume's swing phase (rad): the stride's, or time standing (whimsyOutfit)
}
// The Victorian wardrobe (Figures.vicPerson): men in a frock coat, a sack coat, a jacket and flat
// cap, or shirtsleeves with a waistcoat and apron; women in a long full skirt; children; a bobby.
export type VicDress = "frock" | "sack" | "cap" | "sleeves" | "woman" | "boy" | "girl" | "bobby";
export type VicHat = "top" | "bowler" | "cap" | "bonnet" | "wide" | "helmet" | "none";
// Umbrellas and parasols in the Victorian city: black and dark umbrellas, pale parasols.
export const VIC_UMBRELLAS = [0x1a1a1a, 0x1a1a1a, 0x24242c, 0x3a2626, 0x26302a];
export const VIC_PARASOLS = [0xf4efe4, 0xead6de, 0xd6e2ea, 0xf0e0c0, 0xe0e8d0];
export interface DogPose {
  x: number; z: number; yaw: number; y?: number;
  phase: number; gait?: number;     // leg swing phase and amplitude
  color: number; size?: number; legs?: number;   // body scale, and leg length on top of it
  belle?: boolean; ears?: number;
  lift?: number;                    // a hind leg raised (0..1), on the right
  tail?: number;                    // tail wag phase (radians)
  jump?: number; pitch?: number;    // up off the ground, nose up
  head?: number;                    // head dipped (0..1): sniffing, licking
}

// Walking: legs and arms swinging with `phase` (metres walked), as the crowd walks. The body is
// lowest at contact, the legs spread widest, and highest as they pass. In the whimsy city (and
// not running) the walk is a cartoon's: quicker steps, the swinging knee folding, a bouncing-ball
// bob that rounds over at passing and bounces sharply at contact, arms pumping with bent elbows, a
// waddle, the chest out in a strut, and the head nodding a beat behind. `jig` is the stride's phase
// for the costume's loose parts (Figures.whimsyOutfit), and `hip` the hip height for the jointed legs.
export interface Swing {
  legs: [number, number]; arms: [number, number]; bob: number;
  shins?: [number, number]; fore?: [number, number]; tilt?: number; lean?: number; nod?: number; jig: number; hip?: number;
}
// A walking body's pose from a swing, for a person of scale s (the bob is added to their feet's y by the caller).
export function swingBody(w: Swing, s = 1): Partial<Body> {
  const b: Partial<Body> = { legs: w.legs, arms: w.arms, jig: w.jig };
  if (w.shins) { b.shins = w.shins; b.hip = (w.hip ?? 0.86) * s; }
  if (w.fore) b.fore = w.fore;
  if (w.lean !== undefined) b.lean = w.lean;
  if (w.tilt !== undefined) { b.tilt = w.tilt; b.nod = w.nod; }
  return b;
}
export function walkSwing(phase: number, run = false, whimsy = FIG_STYLE.theme === "whimsy"): Swing {
  if (whimsy && !run) {
    const k = phase * 5.4, w = Math.sin(k), c = Math.cos(k), sw = 0.4 * w, am = 0.7 * w;
    return { legs: [-sw, sw], shins: [-sw - 0.9 * Math.max(0, -c), sw - 0.9 * Math.max(0, c)], arms: [am, -am], fore: [am + 0.7, -am + 0.7],
      bob: 0.12 * Math.abs(c), tilt: 0.07 * w, lean: -0.06, nod: 0.08 * Math.abs(Math.cos(k - 0.6)), jig: k, hip: 0.88 };
  }
  const k = phase * (run ? 3.2 : 4.6), w = Math.sin(k), sw = w * (run ? 0.75 : 0.5);
  return { legs: [-sw, sw], arms: [sw * 0.8, -sw * 0.8], bob: Math.abs(Math.cos(k)) * (run ? 0.08 : 0.04), jig: k };
}
// The legs of a stride in a skirt: each thigh swings at most `lim` radians from the thighs' mean line, which the skirt hangs along.
export const skirtStride = ([a, b]: [number, number], lim: number): [number, number] => {
  const m = (a + b) / 2, c = (v: number) => m + Math.max(-lim, Math.min(lim, v - m));
  return [c(a), c(b)];
};
export const SKIRT_LAP = 0.7;   // thighs raised past this (radians) are a lap, which a skirt lies over in boxes (Figures.skirt hangs it otherwise)
// Standing about at time t: the weight shifting from foot to foot. In the whimsy city they
// fidget too, now and then tapping a toe for a moment and bouncing on their heels, each in their own
// time (`seed`), and their costumes swing as they do.
export function standIdle(b: Body, t: number, seed: number) {
  b.tilt = 0.05 * Math.sin(t * 1.1 + seed);
  if (FIG_STYLE.theme !== "whimsy") return;
  b.jig = t * 1.5 + seed;
  const tap = (t + seed) % 5, heel = (t + seed * 1.7) % 4;
  if (tap < 1.2) { const k = 0.5 - 0.5 * Math.cos(tap * Math.PI * 2 * 3); b.legs = [0, 0.12 * k]; b.shins = [0, -0.25 * k]; b.hip = 0.88 * (b.s ?? 1); }
  if (heel < 0.4) b.y = (b.y ?? CURB_H) + 0.05 * Math.sin(heel / 0.4 * Math.PI);
}
