// What the scene keeps as code of src_world/designs/themes/whimsy-buildings-town.ts, which says what
// it draws: what is drawn most often, what other modules use, and what the design tables have no form
// for.
import * as THREE from "three@0.187.0";
import { WH } from "./whimsy-palette.ts";
import { Batch } from "../geom.ts";

export type WhP3 = [number, number, number];
// The town spends its colour as a picture book does: each building has two candy body colours (WH_BODY
// and the districts' lists, bright enough to stay candy under the facade tiles' shading at street level),
// and the deeper accents (WH_ACCENT) go on
// what should catch the eye: trims, roofs, hats, awnings, doors, pennants and the trees' crowns.
// (whimsy-style.ts gives each district its family of bodies.)
export const WH_BODY = { rose: 0xff8fb5, peach: 0xffa860, butter: 0xffd84a, pistachio: 0xa6e05a, seafoam: 0x5fd3a0, powder: 0x7fd0f0, lilac: 0xb48cf0, cream: 0xfbeedd };
export const WH_ACCENT = { red: 0xe8333a, tangerine: 0xff8a1e, gold: 0xf2c230, teal: 0x14a3a0, violet: 0x7a4fd8, magenta: 0xd83a9a, navy: 0x2b3f8a };
export const WH_ACCENTS = Object.values(WH_ACCENT);
// A piece drawn with aux.z = WH_GLOW glows after dark in its own colour (facade.ts): the whimsy's lanterns, bulbs and lit glass.
export const WH_GLOW = -6;
// These are the street's colours, laid over city.ts's C while a whimsy city is built (setCityStyle).
// (The ground sits below the walls in value, about luma 0.7 to 0.85, so at the board's resolution the
// pavements never outshine the buildings: a dusty rose sidewalk checkered in sand.)
export const WH_STREET = { asphalt: 0x5650a8, sidewalk: 0xf2dcc8, curb: 0xfbeedd, white: 0xfff8ee, yellow: 0xff7fb5, pole: 0x2a2440, lampHead: 0xffe08a, pavers: 0xe8c4c0, plaza: 0xf3dcc8, path: 0xe8c898 };
// whTube draws a chain of cylinders through `pts`, with r and colour set per piece (by i, and t from 0 to 1
// along it). Pieces overlap a little, so they are open (Batch.tubeSeg draws no end caps and so half the
// triangles), except where the radius steps between pieces, or when `capped` is set (for a spool or a disc,
// whose ends are seen).
export const WH_UP = new THREE.Vector3(0, 1, 0), WH_DV = new THREE.Vector3(), WH_Q = new THREE.Quaternion(), WH_E = new THREE.Euler(), WH_Q2 = new THREE.Quaternion();
export function whTube(b: Batch, pts: WhP3[], r: (i: number, t: number) => number, col: (i: number) => number, seg = 6, spin = 0, capped = false) {
  const R = (i: number) => r(i, i / Math.max(1, pts.length - 2));
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1];
    WH_DV.set(bx - ax, by - ay, bz - az); const L = WH_DV.length(); if (L < 1e-4) continue;
    // Each piece is turned about its own axis half a sector more than the last, then laid along the chain.
    WH_Q.setFromUnitVectors(WH_UP, WH_DV.normalize()); WH_Q2.setFromAxisAngle(WH_UP, spin + (i % 2) * Math.PI / seg);
    WH_E.setFromQuaternion(WH_Q.multiply(WH_Q2), "XYZ");
    const r0 = R(i), rr = r0 * (i % 2 ? 1.025 : 1);
    const step = (i > 0 && Math.abs(R(i - 1) - r0) > 0.05 * r0) || (i + 2 < pts.length && Math.abs(R(i + 1) - r0) > 0.05 * r0);
    if (capped || step) b.cyl((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, rr, L + rr * 0.3, col(i), seg, WH_E.x, WH_E.z, WH_E.y);
    else b.tubeSeg((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, rr, L + rr * 0.3, col(i), seg, WH_E.x, WH_E.z, WH_E.y);
  }
}
export const WH_BULB: readonly (readonly [number, number])[] = [[0, 0], [0.8, 0.12], [1, 0.46], [0.74, 0.86], [0, 1]];
export const WH_PUFF: readonly (readonly [number, number])[] = [[0, 0], [0.8, 0.12], [1, 0.42], [0.9, 0.66], [0.62, 0.9], [0, 1]];
export const WH_LENS: readonly (readonly [number, number])[] = [[0, 0], [1, 0.42], [0.82, 0.8], [0, 1]];
export const whCurve = (n: number, f: (t: number) => WhP3): WhP3[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
// whSpot hashes where something stands into [0, 1), to turn it its own way, pick its colour and so on.
export const whSpot = (x: number, z: number, k = 0) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };

// ---- buildings --------------------------------------------------------------------------------
// Walls are facade tiles (facade.ts facadePrism, facadeBox): windows and doors are paint, not
// geometry, so a whimsy building costs about what any city's does. The shape is the thing: round
// pods stacked up a bending spine, crooked shop rows under bell-cast roofs, boarded works under
// striped barrel roofs, and hats. A building has two candy body colours, the second on about half
// its pods or storeys (never the first's), and its trims, roofs and hats carry the saturated accents (WH_ACCENTS).
export type WhRand = () => number;
export const whPick = <T,>(r: WhRand, a: readonly T[]) => a[Math.floor(r() * a.length)];
export const whClamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---- lots -------------------------------------------------------------------------------------
// whArch lays a round-topped panel flat on a wall facing -z, its front at z: x - hw..x + hw wide from y0 up
// to y1, then a half ellipse `rise` high over it. (Front faces only: it lies on the wall.)
export function whArch(s: Batch, x: number, z: number, y0: number, y1: number, hw: number, rise: number, color: number, tagged = false) {
  const F: [number, number, number] = [0, 0, -1];
  s.tri(x - hw, y0, z, x + hw, y0, z, x + hw, y1, z, color, F, tagged); s.tri(x - hw, y0, z, x + hw, y1, z, x - hw, y1, z, color, F, tagged);
  if (rise <= 0.01) return;
  const N = 6;
  for (let i = 0; i < N; i++) {
    const t0 = Math.PI * i / N, t1 = Math.PI * (i + 1) / N;
    s.tri(x, y1, z, x + hw * Math.cos(t0), y1 + rise * Math.sin(t0), z, x + hw * Math.cos(t1), y1 + rise * Math.sin(t1), z, color, F, tagged);
  }
}

// ---- kerb doors -------------------------------------------------------------------------------
// WHIMSY_PORTHOLE gives a kerb door's porthole: its middle's height over the sill, its ring's outer radius
// and colour, and its glass's radius and colour. FrontDoorFx draws the same porthole on each leaf as it swings.
export const WHIMSY_PORTHOLE = { y: 1.6, r: 0.24, ring: WH.mustard, glassR: 0.17, glass: 0x2a3644 };
// whDisc lays a disc of radius r flat on a wall facing -z, its face at z (an octagon: front face only). With
// an inner radius r0 it is a ring, open in the middle.
export function whDisc(s: Batch, x: number, y: number, z: number, r: number, color: number, r0 = 0) {
  for (let i = 0; i < 8; i++) {
    const a0 = i * Math.PI / 4, a1 = a0 + Math.PI / 4, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    s.tri(x + r0 * c0, y + r0 * s0, z, x + r * c0, y + r * s0, z, x + r * c1, y + r * s1, z, color, [0, 0, -1]);
    if (r0 > 0) s.tri(x + r0 * c0, y + r0 * s0, z, x + r * c1, y + r * s1, z, x + r0 * c1, y + r0 * s1, z, color, [0, 0, -1]);
  }
}

// ---- trees ------------------------------------------------------------------------------------
// whimsyTree draws the whimsy city's trees at (x, y, z), about h tall with a crown about r across, coloured
// `color` from the style's tree colours (pink, orange, gold, violet...), each bent and turned its own way by
// where it stands. Each is kept cheap (a hundred-odd triangles), because a city has a great many. `snow`
// caps the crown.
const WH_TRUNKS: [number, number][] = [[WH.cream, WH.ink], [WH.white, WH.red], [WH.butter, WH.orange], [WH.cream, WH.plum]];
export function whimsyTree(s: Batch, kind: string, x: number, y: number, z: number, h: number, r: number, color: number, snow = false) {
  const t = whSpot(x, z) * Math.PI * 2, bx = Math.cos(t), bz = Math.sin(t), u = whSpot(x, z, 1);
  const shadeC = (c: number, f: number) => ((Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f)) >>> 0;
  if (kind === "pancake") {
    const bend = (u - 0.5) * 2.2, H = h * 0.8, at = (v: number): WhP3 => [x + bx * bend * v * v, y + v * H, z + bz * bend * v * v];
    whTube(s, whCurve(2, at), (i) => 0.24 - i * 0.05, () => 0x7a4a32, 5, t);
    let rr = r * 1.45;
    for (let i = 0; i < 3; i++) { const p = at(0.5 + i * 0.25); s.lathe("lens", WH_LENS, p[0], p[1] + i * 0.35 - rr * 0.3, p[2], rr, rr * 0.6, i % 2 ? shadeC(color, 0.8) : color, 7, t + i * 0.7); rr *= 0.7; }
    const p = at(1); if (snow) s.ico(p[0], p[1] + 0.9, p[2], r * 0.5, 0xf4f6f8, 0.4, t);
    else { const m0 = s.mark(); s.lathe("bulb", WH_BULB, p[0], p[1] + 0.65, p[2], 0.3, 0.6, WH.red, 6, t); s.fineFrom(m0); }
    return;
  }
  if (kind === "droop") {
    // a droop has a trunk curling over like a question mark, and its crown hangs tendrils
    const L = h * 0.5, at = (v: number): WhP3 => [x + bx * Math.sin(v * 2.1) * L, y + Math.sin(v * 1.8) * h * 0.95, z + bz * Math.sin(v * 2.1) * L];
    whTube(s, whCurve(3, at), (i) => 0.26 - i * 0.05, () => WH.plum, 5, t);
    const [ex, ey, ez] = at(1);
    s.lathe("puff", WH_PUFF, ex, ey + 0.2 - r * 0.68, ez, r * 0.85, r * 1.36, snow ? 0xf4f6f8 : color, 7, t);
    const m0 = s.mark(); for (let i = 0; i < 4; i++) { const a = t + i * 1.57; s.cone(ex + Math.cos(a) * r * 0.7, ey - r * 0.55 - (i % 2) * 0.4, ez + Math.sin(a) * r * 0.7, 0.2, 1.6 + (i % 2) * 0.7, shadeC(color, 0.8), 3, Math.PI, a); }
    s.fineFrom(m0);
    return;
  }
  if (kind === "spiral") {
    // a spiral is topiary: a pot, and balls clipped in a spiral up a stake
    const m0 = s.mark(); s.cyl(x, y + 0.4, z, 0.7, 0.8, WH.coral, 6, 0, 0, t); s.cyl(x, y + 0.84, z, 0.8, 0.12, WH.cream, 6, 0, 0, t + 0.5); s.fineFrom(m0);
    const g = color === WH.pink || color === WH.magenta ? WH.mint : WH.lime;
    for (let i = 0; i < 4; i++) { const v = i / 4, a = t + v * 9, rr = 0.62 * (1 - v * 0.45); s.lathe("bulb", WH_BULB, x + Math.cos(a) * 0.65 * (1 - v), y + 1.4 + v * h * 0.55 - rr, z + Math.sin(a) * 0.65 * (1 - v), rr, rr * 2, snow && i === 3 ? 0xf4f6f8 : g, 6, a); }
    return;
  }
  // a tuft has a thin striped trunk with a kink, a pom-pom crown and a ragged fringe under it
  const bend = (u - 0.5) * 2.4, H = h, [c0, c1] = WH_TRUNKS[Math.floor(whSpot(x, z, 2) * WH_TRUNKS.length)];
  const at = (v: number): WhP3 => [x + bx * bend * v * v + Math.sin(v * 5 + t) * 0.15, y + v * H, z + bz * bend * v * v];
  whTube(s, whCurve(3, at), () => 0.15, (i) => (i % 2 ? c1 : c0), 5, t);
  const [tx, ty, tz] = at(1);
  s.lathe("puff", WH_PUFF, tx, ty - r * 0.5, tz, r * 1.0, r * 1.75, snow ? 0xf4f6f8 : color, 7, t);
  const m0 = s.mark(); for (let i = 0; i < 3; i++) { const a = t + i * 2.09; s.cone(tx + Math.cos(a) * r * 0.7, ty - r * 0.25, tz + Math.sin(a) * r * 0.7, 0.24, 0.9, color, 3, Math.PI, a); }
  s.fineFrom(m0);
}
