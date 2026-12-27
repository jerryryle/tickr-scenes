// What the street buildings of many styles are drawn with, whatever their kind (src/street*.ts).
// A function's K is the style's own record of the building it draws. It names the fields the function reads, so any style's fits.
import type { Batch } from "../geom.ts";
import type { SbCrop, SbFace, SbP3 } from "../streetblocks.ts";
import type { Flank } from "../streetbuild.ts";
import type { HouseLine, HouseQuadR } from "./house.ts";
import type { TowerPt } from "./tower.ts";
import { FACADE } from "../facadetiles.ts";
import { sbPt } from "../streetblocks.ts";

// Tags of faces that shine after dark (facade.ts aux.z): in their own colour, and as lamplit glass. KIT_LIGHT is a plain piece of a sash, which is lit in warm light alone.
export const KIT_SHINE = -6;
export const KIT_LIGHT: SbCrop = [FACADE.VICT_SASH, 51, 37, 63, 56];
export const KIT_LAMP = -5;
// How light a colour is, from 0 to 1. kitGrey gives the same from 0 to 255.
export const kitLight = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;
// Draws f's pieces as fine ones, which are left out from afar (geom.ts fineFrom). kitFineIn takes the batch itself.
export const kitFine = (K: { s: Batch }, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
export const kitClamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
// Points along an arch over t0..t1: kitSag a parabola, kitRound half an ellipse.
export const kitSag = (t0: number, t1: number, y: number, h: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [t0 + (t1 - t0) * i / n, y + h * (1 - (2 * i / n - 1) ** 2)]);
export const kitRound = (a: number, z: number, y: number, rise: number, m = 7): HouseLine => Array.from({ length: m + 1 }, (_, i) => { const f = Math.PI * i / m; return [(a + z) / 2 - Math.cos(f) * (z - a) / 2, y + Math.sin(f) * rise] as const; });
export const kitGrey = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
export const kitFineIn = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };
// How far apart two colours are.
export const kitApart = (a: number, b: number) => Math.abs((a >> 16 & 255) - (b >> 16 & 255)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255));
// Points round a middle: an arc from angle a0 to a1 (0 along t, a quarter turn out of the front) in `n` stretches.
export const kitArc = (t: number, o: number, r: number, a0: number, a1: number, n: number): TowerPt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [t + Math.cos(a) * r, o + Math.sin(a) * r]; });
// The end of the front that stands on a street, or else the other one: 0 or 1.
export const kitCorner = (K: { ends: readonly [Flank, Flank] }): 0 | 1 => (K.ends[1] === "street" && K.ends[0] !== "street" ? 1 : 0);
export const kitGrow = (R: HouseQuadR, e: number): HouseQuadR => [R[0] - e, R[1] + e, R[2] - e, R[3] + e];
export const kitBetween = (a: number, b: number, t: number) => a + (b - a) * t;
// sbTri with a tag of facade.ts aux.z (none: -1).
export function kitLitTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag: number) {
  const P = sbPt(F, p[0], p[1]), Q = sbPt(F, q[0], q[1]), R = sbPt(F, r[0], r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
