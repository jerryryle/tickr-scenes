// The roadside attractions (piece "attraction", countryworld.ts): one of its own on every country
// road. A road's is ATTRACTION_SET[variant] of its map's attraction piece. The list runs in road
// order, so road rN's is entry N, and test/roads.ts checks that every road has one and that it
// is the road's own entry.
//
// Each draws itself in its own frame: on the levelled ground at y = 0, its middle 40 m out from
// the road's centre line and 50 m along the piece, facing the road at -z, with x along the road.
// It keeps within 22 m of its middle along the road, 8 m towards the road (the car park's far
// edge is 9 m away) and 28 m away from it; the land is cleared of scenery out to 35 m.
import type { Attraction } from "../../src/designs.ts";
import type { Batch } from "../../src/geom.ts";
import { shade } from "../../src/colour.ts";

// These are turned shapes' profiles ([radius, height] from the foot up, both 0..1, for Batch.lathe).
const attProfile = (n: number, f: (t: number) => [number, number]) => Array.from({ length: n + 1 }, (_, k) => f(k / n));
const ATT_SPH = attProfile(8, (t) => [Math.round(Math.sin(t * Math.PI) * 1e6) / 1e6, (1 - Math.cos(t * Math.PI)) / 2]);
const ATT_DOME = attProfile(5, (t) => [Math.round(Math.cos(t * Math.PI / 2) * 1e6) / 1e6, Math.sin(t * Math.PI / 2)]);
const ATT_BOWL = attProfile(5, (t) => [Math.sin(t * Math.PI / 2), 1 - Math.cos(t * Math.PI / 2)]);
const ATT_EGG = attProfile(10, (t) => [Math.round(Math.sin(t * Math.PI) * (1 - 0.22 * t) / 0.84 * 1e6) / 1e6, (1 - Math.cos(t * Math.PI)) / 2]);
const ATT_SPINDLE = attProfile(10, (t) => [Math.round(Math.pow(Math.sin(t * Math.PI), 0.7) * 1e6) / 1e6, t]);
const ATT_TEAPOT = [[0.55, 0], [0.85, 0.12], [1, 0.35], [0.95, 0.6], [0.75, 0.82], [0.45, 0.95], [0.4, 1]] as const;
const ATT_BOTTLE = [[0.9, 0], [1, 0.05], [1, 0.55], [0.85, 0.68], [0.45, 0.78], [0.33, 0.86], [0.33, 0.97], [0.38, 0.98], [0.38, 1], [0, 1]] as const;
const ATT_MILK = [[0.9, 0], [1, 0.05], [1, 0.45], [0.8, 0.62], [0.5, 0.8], [0.45, 0.95], [0.5, 0.97], [0.5, 1], [0, 1]] as const;
const ATT_APPLE = [[0, 0.05], [0.45, 0], [0.8, 0.12], [1, 0.4], [0.95, 0.7], [0.75, 0.92], [0.35, 1], [0.12, 0.9], [0, 0.88]] as const;
const ATT_STRAWBERRY = [[0, 0], [0.35, 0.12], [0.7, 0.38], [0.95, 0.7], [1, 0.88], [0.8, 1], [0, 1]] as const;
const ATT_PINECONE = [[0, 0], [0.55, 0.12], [0.9, 0.35], [1, 0.55], [0.85, 0.78], [0.5, 0.95], [0, 1]] as const;
const ATT_ACORN = [[0, 0], [0.45, 0.06], [0.8, 0.25], [1, 0.55], [1, 0.8], [0.9, 1]] as const;
const ATT_ROCKET = [[0.85, 0], [1, 0.08], [1, 0.62], [0.85, 0.78], [0.5, 0.92], [0, 1]] as const;
const ATT_TOP = [[0, 0], [0.5, 0.2], [1, 0.5], [0.95, 0.62], [0.3, 0.75], [0.3, 1], [0, 1]] as const;
const ATT_POT = [[0.8, 0], [0.9, 0.05], [0.9, 0.7], [0.65, 0.82], [0.55, 0.9], [0.6, 0.95], [0.6, 1], [0, 1]] as const;
const ATT_FISH = [[0, 0], [0.35, 0.05], [0.8, 0.2], [1, 0.38], [0.85, 0.6], [0.45, 0.85], [0.15, 1]] as const;
const ATT_CONE = [[0, 0], [1, 1]] as const;
const ATT_PEAK = [[1, 0], [0, 1]] as const;
const ATT_CUP = [[0.75, 0], [1, 1]] as const;

// attProfR gives a profile's radius at height t, linearly between its points.
function attProfR(prof: readonly (readonly [number, number])[], t: number) {
  for (let i = 0; i + 1 < prof.length; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; if (t <= y1 && y1 > y0) return r0 + (r1 - r0) * Math.max(0, (t - y0) / (y1 - y0)); }
  return prof[prof.length - 1][0];
}
const attBall = (s: Batch, x: number, y: number, z: number, r: number, c: number, sy = 1) => s.lathe("attSph", ATT_SPH, x, y - r * sy, z, r, 2 * r * sy, c, 12);
// attLie lays a turned shape along x from its foot at x0 (turned by yaw about y: 0 runs it along +x).
const attLie = (s: Batch, key: string, prof: readonly (readonly [number, number])[], x0: number, y: number, z: number, r: number, len: number, c: number, yaw = 0, seg = 12) =>
  s.lathe(key, prof, x0, y, z, r, len, c, seg, yaw, 0, -Math.PI / 2);
// attArc sets a ring of n boxes in the x-y plane (its face to the road), radius R, from angle a0 to a1.
function attArc(s: Batch, cx: number, cy: number, cz: number, R: number, a0: number, a1: number, n: number, thick: number, depth: number, c: number) {
  const da = (a1 - a0) / n, w = R * Math.abs(da) * 1.08;
  for (let k = 0; k < n; k++) { const a = a0 + (k + 0.5) * da; s.boxR(cx + Math.cos(a) * R, cy + Math.sin(a) * R, cz, w, thick, depth, c, 0, 0, a + Math.PI / 2); }
}
// attChain sets balls along a path of [x, y, z, r] points, close enough to read as one tube.
function attChain(s: Batch, pts: number[][], c: number | ((i: number) => number)) {
  let i = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [x0, y0, z0, r0] = pts[k], [x1, y1, z1, r1] = pts[k + 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / (Math.min(r0, r1) * 0.7)));
    for (let j = 0; j < steps; j++, i++) { const u = j / steps; attBall(s, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u, r0 + (r1 - r0) * u, typeof c === "number" ? c : c(i)); }
  }
  const [x, y, z, r] = pts[pts.length - 1];
  attBall(s, x, y, z, r, typeof c === "number" ? c : c(i));
}
// attBeam runs a beam w by w across from one point to another.
function attBeam(s: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number, c: number) {
  // (Its length along y is turned onto the line: rotZ leans y over to x, then rotX swings it to z.)
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz);
  s.boxR((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, L, w, c, Math.atan2(dz, dy), 0, -Math.asin(dx / L));
}
// attLid closes a turned shape's open end (a surface is drawn from its front only, so an open end
// shows as a hole right through): a disc facing down its axis, or up it, placed and turned as the shape is.
const attLid = (s: Batch, x: number, y: number, z: number, r: number, c: number, seg: number, up = false, rotY = 0, rotX = 0, rotZ = 0) =>
  s.lathe(up ? "attLidUp" : "attLid", up ? [[1, 0], [0, 0]] : [[0, 0], [1, 0]], x, y, z, r, 1, c, seg, rotY, rotX, rotZ);
// attSoffit closes the underside of a gable roof (Batch.prism has none): w by d at its foot, at y.
const attSoffit = (s: Batch, x: number, y: number, z: number, w: number, d: number, c: number) => s.box(x, y + 0.01, z, w - 0.02, 0.02, d * 0.99, c);
// attPlinth sets a low block under an attraction.
const attPlinth = (s: Batch, w: number, d: number, h = 1, c = 0xb8b0a0) => s.box(0, h / 2, 0, w, h, d, c);
// attLegs stands an animal side on: four posts rise from the ground to y, at (±a, ±b).
function attLegs(s: Batch, a0: number, a1: number, b: number, y: number, r: number, c: number) {
  for (const a of [a0, a1]) for (const k of [-b, b]) s.cyl(a, y / 2, k, r, y, c, 8);
}
const attEye = (s: Batch, x: number, y: number, z: number, r: number) => { attBall(s, x, y, z, r, 0xf4f4f0); attBall(s, x, y, z - r * 0.55, r * 0.5, 0x141414); };

const ATT_WOOD = 0x8a5a32, ATT_DARKWOOD = 0x5a3a22, ATT_STONE = 0xb8b0a0, ATT_GOLD = 0xe0b23a, ATT_BRASS = 0xc89a40, ATT_IRON = 0x2e3440, ATT_WHITE = 0xf4f2ea, ATT_BLACK = 0x1c1c1e;

export const ATTRACTION_SET: Attraction[] = [
  // r0
  { name: "WORLD'S TALLEST CACTUS", draw(s) {
    const g = 0x3f8a4a, d = shade(g, 0.8);
    for (const [x, z, r] of [[-3, 1, 1.4], [3.5, -1, 1.1], [1, 3, 1.6]]) s.ico(x, 0.4, z, r, 0xa8865a, 0.6);
    s.cyl(0, 7.5, 0, 1.5, 15, g, 10); attBall(s, 0, 15, 0, 1.5, g);
    s.cyl(-2.6, 6, 0, 0.95, 2.8, g, 8, 0, Math.PI / 2); s.cyl(-4.1, 8, 0, 1, 4.2, g, 8); attBall(s, -4.1, 10.1, 0, 1, g); attBall(s, -4.1, 6, 0, 1, g);
    s.cyl(2.5, 8.5, 0, 0.9, 2.4, g, 8, 0, Math.PI / 2); s.cyl(3.8, 11, 0, 0.95, 5, g, 8); attBall(s, 3.8, 13.5, 0, 0.95, g); attBall(s, 3.8, 8.5, 0, 0.95, g);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; s.box(Math.sin(a) * 1.48, 7.5, Math.cos(a) * 1.48, 0.16, 14, 0.16, d, a); }
    for (const [x, y] of [[0, 16.4], [-4.1, 11.2], [3.8, 14.5]]) attBall(s, x, y, 0, 0.45, 0xf27aa8);
  } },
  // r1
  { name: "GIANT CONCH SHELL", draw(s) {
    s.ico(0, 0, 0, 7, 0xe8d6a8, 0.22);
    // (It lies along x with its spire up at +x and its canal at -x, and its opening's lip faces the road.)
    const tilt = 0.28, L = 15, R = 3.2, fx = -7, fy = 1.6, dx = Math.cos(tilt), dy = Math.sin(tilt);
    const prof = [[0, 0], [0.3, 0.1], [0.75, 0.28], [1, 0.42], [0.85, 0.56], [0.55, 0.7], [0.3, 0.86], [0, 1]] as const;
    s.lathe("attConch", prof, fx, fy, 0, R, L, 0xf2d8b8, 14, 0, 0, -Math.PI / 2 + tilt);
    const ax = (u: number, up: number, out: number): [number, number, number] => [fx + dx * L * u - dy * up, fy + dy * L * u + dx * up, out];
    for (let k = 0; k < 5; k++) { const u = 0.62 + k * 0.08; s.cyl(...ax(u, 0, 0), R * attProfR(prof, u) + 0.06, 0.25, 0xd8a878, 12, 0, -Math.PI / 2 + tilt); }
    for (let k = 0; k < 7; k++) { const ph = (k / 6 - 0.5) * 2.4; s.cone(...ax(0.44, Math.cos(ph) * (R + 0.2), Math.sin(ph) * (R + 0.2)), 0.5, 1.8, 0xe8c09a, 5, -Math.sin(ph) * 1.2, 0, 0); }
    s.boxR(...ax(0.38, -0.4, -R + 0.2), 8.5, 4.6, 0.4, 0xf29aa8, -0.35, 0, tilt);
    s.boxR(...ax(0.38, -0.6, -R + 0.05), 7, 1.2, 0.42, 0xc8586a, -0.35, 0, tilt);
  } },
  // r2
  { name: "WORLD'S LARGEST COWBOY BOOT", draw(s) {
    const b = 0xb0682e, top = 0x6a3418, d = 0x3a1e10, st = 0xf2d060;
    attPlinth(s, 14, 6, 0.8, ATT_STONE);
    s.box(-2.3, 1.8, 0, 1.8, 2, 2.6, d);                                   // the heel
    s.box(2.4, 0.95, 0, 7.6, 0.3, 2.8, d);                                 // the sole, from the arch on
    s.lathe("attShaft", [[1, 0], [1.08, 1]], -1.4, 3.2, 0, 1.9, 9.4, b, 12);   // the shaft, flaring a little
    for (const k of [-1, 1]) s.boxR(-1.4 + k * 1.2, 12.9, 0, 2.6, 1.4, 4.3, top, 0, 0, k * 0.35);   // its scalloped top
    s.boxR(1.0, 4.6, 0, 3.6, 3.6, 2.9, b, 0, 0, -0.75);                     // the instep
    s.box(2.6, 2.4, 0, 4.6, 2.6, 2.8, b);                                  // the vamp
    s.cone(6.2, 2.0, 0, 1.3, 3.6, b, 10, 0, 0, -Math.PI / 2);              // the toe
    for (const y of [5.5, 7.5, 9.5]) attArc(s, -1.4, y, -1.98, 0.8, 0.3, Math.PI - 0.3, 5, 0.14, 0.06, st);
    s.box(-1.4, 7.5, -2.0, 0.14, 6, 0.06, st);
    s.box(3, 3.2, -1.43, 3.4, 0.14, 0.06, st);
    s.cyl(-3.2, 1.6, 0, 0.7, 0.15, 0xc8c8c8, 10, 0, Math.PI / 2); s.box(-3.0, 1.6, 0, 0.5, 0.25, 0.25, 0xc8c8c8);
  } },
  // r3
  { name: "THE BIG FROG", draw(s) {
    const g = 0x5aa84a, l = 0xc8e090;
    s.cyl(0, 0.15, 0, 8, 0.3, 0x3c7a46, 16);
    attBall(s, -0.5, 4.2, 0, 4, g, 0.75); attBall(s, 0.5, 3.6, -1.8, 2.6, l, 0.8);
    attBall(s, 2.6, 6.6, 0, 2.8, g, 0.8);
    for (const k of [-1.5, 1.5]) { attBall(s, 3.4, 8.6, k, 1, g); attEye(s, 3.6, 8.9, k - 0.55, 0.65); }
    s.box(4.6, 5.9, 0, 0.4, 0.25, 3.2, 0x2a4a2a);
    for (const k of [-3.4, 3.4]) { attBall(s, -3, 1.6, k, 2.2, g, 0.6); attBall(s, -0.6, 0.6, k * 1.15, 1.2, g, 0.5); }
    for (const k of [-2, 2]) { s.cyl(3, 1.6, k, 0.6, 3.2, g, 6); attBall(s, 3.4, 0.4, k, 0.9, g, 0.5); }
  } },
  // r4
  { name: "GIANT ALLIGATOR", draw(s) {
    const g = 0x4a6a3a, l = 0xb8b890;
    attChain(s, [[-13, 0.8, 0, 0.4], [-8, 1.3, 0, 1.2], [-3, 1.8, 0, 2], [2, 1.8, 0, 2], [6, 1.6, 0, 1.4]], g);
    s.box(9, 1.5, 0, 6, 1, 2.2, g); s.box(9, 0.85, 0, 5.9, 0.5, 2.1, l);
    for (let k = 0; k < 8; k++) for (const z of [-1.05, 1.05]) s.cone(6.6 + k * 0.75, 1, z, 0.12, 0.4, ATT_WHITE, 4, Math.PI);
    for (const z of [-0.7, 0.7]) attEye(s, 6.8, 2.5, z, 0.45);
    for (let k = 0; k < 14; k++) s.cone(-10 + k * 1.2, 2.2 + Math.min(1.6, 1.6 - Math.abs(k - 8) * 0.18), 0, 0.3, 0.8, shade(g, 0.8), 4);
    for (const a of [-3, 3]) for (const z of [-2.2, 2.2]) { s.boxR(a, 0.8, z, 0.7, 1.6, 0.7, g, z > 0 ? 0.5 : -0.5, 0, 0); s.box(a + 0.3, 0.15, z * 1.25, 1.2, 0.3, 1, g); }
  } },
  // r5
  { name: "UFO LANDING SITE", draw(s) {
    s.cyl(0, 0.1, 0, 8.4, 0.2, 0x4a4e55, 20); s.cyl(0, 0.1, 0, 7.6, 0.22, 0xf2c200, 20); s.cyl(0, 0.1, 0, 7.2, 0.24, 0x4a4e55, 20);
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5; attBeam(s, Math.cos(a) * 5.5, 0.2, Math.sin(a) * 5.5, Math.cos(a) * 3, 6.5, Math.sin(a) * 3, 0.4, 0x8d9296); attBall(s, Math.cos(a) * 5.5, 0.3, Math.sin(a) * 5.5, 0.7, 0x8d9296, 0.4); }
    s.lathe("attSaucer", [[0.3, 0], [0.8, 0.25], [1, 0.5], [0.8, 0.7], [0.45, 1]], 0, 6.2, 0, 7.5, 2.4, 0xb8c0c8, 20); attLid(s, 0, 6.2, 0, 7.5 * 0.3, 0xb8c0c8, 20); attLid(s, 0, 8.6, 0, 7.5 * 0.45, 0xb8c0c8, 20, true);
    s.lathe("attDome", ATT_DOME, 0, 8.4, 0, 3.2, 2.6, 0x9ad8c8, 14);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; attBall(s, Math.cos(a) * 7.4, 7.4, Math.sin(a) * 7.4, 0.38, k % 2 ? 0xf2c200 : 0xe84a4a); }
    s.box(-7, 1.2, 8, 0.8, 1.6, 0.8, 0x6aa84a); attBall(s, -7, 2.6, 8, 0.7, 0x6aa84a);   // (a little green man by it)
  } },
  // r6
  { name: "DINO LAND", draw(s) {   // a green dinosaur
    const c = 0x4a9a4a;
    s.ico(0, 6, 0, 5, c, 0.7);
    for (let k = 0; k < 6; k++) s.ico(4 + k * 1.6, 7 + k * 1.7, 0, 1.6 - k * 0.12, c);
    s.box(14.5, 17.5, 0, 3.2, 1.8, 1.8, c);
    for (let k = 0; k < 7; k++) s.ico(-4.5 - k * 1.8, 5.5 - k * 0.6, 0, 2 - k * 0.24, c);
    for (const a of [-2.5, 2.5]) for (const b of [-2, 2]) s.cyl(a, 2, b, 0.9, 4, shade(c, 0.85), 6);
    for (let k = 0; k < 5; k++) s.cone(-2 + k * 2, 10 - Math.abs(k - 2) * 0.4, 0, 0.8, 1.6, 0xd8742a, 4);
  } },
  // r7
  { name: "WORLD'S LARGEST STEER SKULL", draw(s) {
    s.box(0, 4, 1, 0.8, 8, 0.8, ATT_DARKWOOD); s.box(0, 0.4, 1, 3, 0.8, 3, ATT_STONE);
    s.box(0, 9.4, 0, 3.6, 3.2, 2.6, 0xf2ede0); s.box(0, 6.9, -0.3, 2.4, 2.4, 1.8, 0xf2ede0); s.box(0, 5.4, -0.5, 1.6, 1.2, 1.36, 0xe8e0d0);
    for (const k of [-0.9, 0.9]) s.box(k, 9.2, -1.32, 1, 0.9, 0.06, 0x3a3226);
    for (const k of [-0.35, 0.35]) s.box(k, 5.2, -1.22, 0.3, 0.5, 0.06, 0x3a3226);
    for (const k of [-1, 1]) {
      attChain(s, [[k * 1.8, 10.4, 0, 0.75], [k * 4.5, 11, 0, 0.6], [k * 7, 12.2, 0, 0.45], [k * 8.6, 13.8, 0, 0.3]], 0xe8e0c8);
      s.cone(k * 9.1, 14.6, 0, 0.3, 1.4, 0x5a4a3a, 6, 0, 0, -k * 0.6);
    }
  } },
  // r8
  { name: "WORLD'S LARGEST RUBBER DUCK", draw(s) {
    const y = 0xf6d21c;
    s.cyl(0, 0.3, 0, 8.4, 0.6, ATT_WHITE, 20); s.cyl(0, 0.33, 0, 8, 0.62, 0x4a8ac8, 20);
    attBall(s, 0, 4, 0, 4.6, y, 0.72); s.cone(-4.6, 6, 0, 1.2, 2.4, y, 8, 0, 0, 1.1);
    attBall(s, 2.4, 9, 0, 2.8, y);
    s.boxR(5.2, 8.6, 0, 2.2, 0.7, 2, 0xf2862a, 0, 0, -0.1); s.box(5.1, 8.0, 0, 1.8, 0.4, 1.6, 0xe0701a);
    for (const k of [-1.3, 1.3]) attBall(s, 3.8, 10, k, 0.45, ATT_BLACK);
    attBall(s, -0.5, 5, -3.4, 1.6, shade(y, 0.92), 0.6);
  } },
  // r9
  { name: "GIANT CATFISH", draw(s) {
    const c = 0x6a6a5a;
    for (const a of [-3, 3]) s.box(a, 2.5, 0, 0.6, 5, 0.6, ATT_DARKWOOD);
    attLie(s, "attFish", ATT_FISH, 8, 6, 0, 2.6, 15, c, Math.PI);
    s.box(8.2, 5.2, 0, 0.6, 0.6, 3.4, shade(c, 1.2));
    s.boxR(-8, 6, 0, 3, 4.5, 0.3, shade(c, 0.85), 0, 0, 0.3); s.boxR(-8.3, 6, 0, 3, 4.5, 0.3, shade(c, 0.85), 0, 0, -0.3);
    s.boxR(1, 8.8, 0, 4, 1.6, 0.25, shade(c, 0.85), 0, 0, -0.3);
    for (const k of [-1, 1]) {
      attEye(s, 6.6, 6.8, k * 1.9, 0.4);
      s.boxR(8.4, 5.8, k * 2.2, 0.15, 3.5, 0.15, 0x3a3a32, k * 0.9, 0, 0.6);
      s.boxR(8.6, 5.4, k * 1.2, 0.12, 2.5, 0.12, 0x3a3a32, k * 0.5, 0, 1.2);
    }
  } },
  // r10
  { name: "THE GIANT TEAPOT", draw(s) {
    const c = 0x7ab0e0, d = 0xf4f4f0;
    s.lathe("attTeapot", ATT_TEAPOT, 0, 0, 0, 5.5, 8, c, 18);
    s.lathe("attDome", ATT_DOME, 0, 7.9, 0, 2.4, 1.4, d, 14); attBall(s, 0, 9.6, 0, 0.6, c);
    attChain(s, [[5, 2.5, 0, 1.1], [7, 4.2, 0, 0.8], [8.2, 6.5, 0, 0.6], [8.9, 7.4, 0, 0.55]], c);
    attArc(s, -5.4, 4.4, 0, 2.6, Math.PI / 2, Math.PI * 1.5, 7, 0.9, 1, c);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; attBall(s, Math.sin(a) * 5.45, 3, Math.cos(a) * 5.45, 0.6, d, 0.5); }
    s.box(0, 1.4, -4.7, 1.6, 2.6, 0.2, 0x5a3a22); s.box(1.9, 4.5, -5.05, 1.1, 1.1, 0.1, 0xf2e8a0); s.box(-1.9, 4.5, -5.05, 1.1, 1.1, 0.1, 0xf2e8a0);
  } },
  // r11
  { name: "WORLD'S LARGEST AXE", draw(s) {
    s.cyl(0, 1.6, 0, 3.6, 3.2, 0x6a4a2a, 14); s.cyl(0, 3.22, 0, 3.4, 0.08, 0xd8b07a, 14);
    for (let k = 1; k <= 3; k++) s.cyl(0, 3.27, 0, 3.4 * k / 4, 0.02, 0xb88a5a, 14);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; s.boxR(Math.cos(a) * 3.6, 0.3, Math.sin(a) * 3.6, 2, 0.6, 1, 0x5a3a22, 0, -a, 0); }
    s.boxR(0.6, 4.0, 0, 3, 2.6, 0.45, 0x9aa0a6, 0, 0, 0.45); s.boxR(1.5, 3.0, 0, 1.2, 1.2, 0.46, 0xc8ccd0, 0, 0, 0.45);
    s.boxR(-2.0, 8.6, 0, 0.7, 11, 0.7, 0xc8945a, 0, 0, 0.45);
  } },
  // r12
  { name: "TOADSTOOL HOLLOW", draw(s) {
    const red = 0xd8342a;
    s.lathe("attStem", [[0.85, 0], [1, 0.1], [0.8, 0.6], [0.85, 1]], 0, 0, 0, 2.4, 8, 0xf2e8d0, 14);
    s.lathe("attDome", ATT_DOME, 0, 7.6, 0, 7, 4.2, red, 18); s.cyl(0, 7.6, 0, 6.9, 0.1, 0xe8d8b8, 18);
    for (const [a, r, y] of [[0.3, 5.2, 9.2], [1.5, 4, 10.4], [2.6, 5.6, 8.9], [3.8, 3, 11], [4.9, 5.2, 9.3], [5.8, 2.2, 11.4], [0, 0, 11.75]]) attBall(s, Math.cos(a) * r, y, Math.sin(a) * r, 0.75, ATT_WHITE, 0.5);
    s.box(0, 1.3, -2.25, 1.3, 2.6, 0.3, 0x6a3a22); s.box(0, 4.6, -2.05, 1, 1, 0.3, 0xf2e8a0);
    for (const [x, z, r] of [[-5, -2, 1], [4.5, 1, 1.3], [-3, 4, 0.8]]) { s.cyl(x, r * 0.7, z, r * 0.3, r * 1.4, 0xf2e8d0, 8); s.lathe("attDome", ATT_DOME, x, r * 1.4, z, r, r * 0.6, red, 10); }
  } },
  // r13
  { name: "WORLD'S LARGEST FISHING BOBBER", draw(s) {
    s.cyl(0, 0.2, 0, 7, 0.4, 0x3a6a9a, 18);
    s.lathe("attBowl", ATT_BOWL, 0, 0.4, 0, 4.5, 4.5, ATT_WHITE, 16);
    s.lathe("attDome", ATT_DOME, 0, 4.9, 0, 4.5, 4.5, 0xe02a2a, 16); s.cyl(0, 4.9, 0, 4.55, 0.5, ATT_BLACK, 16);
    s.cyl(0, 10.5, 0, 0.35, 2.4, 0xe8e8e0, 8); attBall(s, 0, 11.8, 0, 0.4, 0xe02a2a);
    s.cyl(0, 15, 0, 0.04, 6, 0xe8e8e8, 4);
    for (const [r, h] of [[7.6, 0.3], [8.6, 0.2]]) s.cyl(0, 0.15, 0, r, h, 0x6aa0c8, 18);
  } },
  // r14
  { name: "WORLD'S LARGEST PINECONE", draw(s) {
    const b = 0x8a5a32, d = 0x6a4022;
    attPlinth(s, 6, 6, 1.2, ATT_STONE);
    s.lathe("attPinecone", ATT_PINECONE, 0, 1.2, 0, 3.4, 11, b, 12);
    for (let r = 0; r < 8; r++) {
      const t = 0.1 + r * 0.11, y = 1.2 + t * 11, rad = 3.4 * attProfR(ATT_PINECONE, t);
      for (let k = 0; k < 9; k++) { const a = (k + r * 0.5) / 9 * Math.PI * 2; attBall(s, Math.sin(a) * rad, y, Math.cos(a) * rad, 0.75, k % 2 ? d : b, 0.45); }
    }
    s.cyl(0, 12.6, 0, 0.3, 1.2, d, 6);
  } },
  // r15
  { name: "GIANT TURTLE", draw(s) {
    const sh = 0x4f7a3a, sk = 0x8a9a5a;
    s.lathe("attDome", ATT_DOME, 0, 1.4, 0, 6.2, 4, sh, 18); s.cyl(0, 1.4, 0, 6.4, 0.5, 0xc8b070, 18);
    for (const [a, r] of [[0, 0], [0, 3.3], [1.05, 3.3], [2.1, 3.3], [3.14, 3.3], [4.2, 3.3], [5.25, 3.3]]) { const y = 1.4 + 4 * Math.sqrt(Math.max(0, 1 - (r / 6.2) ** 2)); attBall(s, Math.cos(a) * r, y - 0.35, Math.sin(a) * r, 1.6, shade(sh, 0.75), 0.25); }
    attChain(s, [[5.6, 1.6, 0, 1.1], [7.6, 2.6, 0, 1.3]], sk); attEye(s, 8.2, 3.1, -0.7, 0.35);
    for (const a of [-3.6, 3.6]) for (const z of [-4.6, 4.6]) attBall(s, a, 0.8, z, 1.3, sk, 0.55);
    s.cone(-6.8, 1.2, 0, 0.5, 1.6, sk, 6, 0, 0, Math.PI / 2);
  } },
  // r16
  { name: "THE BIG BISON", draw(s) {
    const rear = 0x8a6440, front = 0x5a3a24, head = 0x4a3020;
    attPlinth(s, 15, 7, 0.8, ATT_STONE);
    attLegs(s, -3.8, 2.4, 1.5, 4.8, 0.6, head);
    attBall(s, -2.6, 6.2, 0, 3.0, rear, 0.9);
    attBall(s, 1.2, 7.2, 0, 3.8, front, 1.0); attBall(s, 0.4, 9.6, 0, 2.6, front, 0.8);
    s.box(5.0, 6.4, 0, 3.0, 3.6, 2.8, head); s.box(6.6, 5.62, 0, 1.2, 2.0, 2.2, 0x2a1a10);
    attBall(s, 4.8, 4.0, 0, 1.1, head, 1.2);
    for (const k of [-1, 1]) { attChain(s, [[5.2, 7.8, k * 1.5, 0.35], [5.4, 8.2, k * 2.3, 0.3], [5.6, 9.2, k * 2.5, 0.22]], 0xe8e0c8); attEye(s, 6.4, 7.1, k * 1.15, 0.28); }
    attChain(s, [[-5.4, 7, 0, 0.25], [-6, 5, 0, 0.2]], head); attBall(s, -6.1, 4.4, 0, 0.5, head, 1.4);
  } },
  // r17
  { name: "WORLD'S LARGEST ACORN", draw(s) {
    for (const [a, r] of [[0.5, 5.5], [2.4, 6], [4.2, 5.2]]) { s.boxR(Math.cos(a) * r * 0.55, 0.1, Math.sin(a) * r * 0.55, r, 0.15, 2.4, 0x6a9a3a, 0, -a, 0); }
    s.lathe("attAcorn", ATT_ACORN, 0, 0.2, 0, 3.6, 7.5, 0xc89050, 14);
    s.lathe("attDome", ATT_DOME, 0, 7.2, 0, 3.9, 2.8, 0x6a4422, 14); attLid(s, 0, 7.2, 0, 3.9, 0x6a4422, 14);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 10; k++) { const a = (k + r * 0.5) / 10 * Math.PI * 2, rad = 3.9 * Math.cos((0.15 + r * 0.25) * Math.PI / 2), y = 7.2 + 2.8 * Math.sin((0.15 + r * 0.25) * Math.PI / 2); attBall(s, Math.sin(a) * rad, y, Math.cos(a) * rad, 0.42, 0x8a5a32, 0.6); }
    s.boxR(0.3, 10.6, 0, 0.5, 1.8, 0.5, 0x5a3a22, 0, 0, -0.3);
  } },
  // r18
  { name: "WORLD'S LARGEST LOBSTER", draw(s) {
    const r = 0xd8342a, d = shade(r, 0.8);
    for (const [x, z, k] of [[-4, 2, 2], [3, 3, 2.4], [6, -1, 1.6], [-7, -1, 1.8]]) s.ico(x, 0.4, z, k, 0x8a8a84, 0.5);
    attBall(s, 1.5, 4, 0, 2.6, r, 0.8);
    for (let k = 0; k < 5; k++) attBall(s, -1.6 - k * 1.6, 3.8 - k * 0.2, 0, 2.1 - k * 0.25, k % 2 ? d : r, 0.7);
    for (const z of [-1, 0, 1]) s.boxR(-10.2, 3, z * 1.1, 2.2, 0.3, 1.2, r, 0, z * 0.4, 0.2);
    for (const k of [-1, 1]) {
      attChain(s, [[3.2, 4, k * 1.6, 0.5], [5, 5, k * 3, 0.55], [6.6, 7, k * 3.6, 0.6]], r);
      attBall(s, 8, 8, k * 3.8, 1.6, r, 0.8); s.boxR(9.8, 8.6, k * 3.8, 2.4, 0.8, 1, r, 0, 0, 0.4); s.boxR(9.6, 7.3, k * 3.8, 2.2, 0.7, 0.9, d, 0, 0, -0.3);
      attEye(s, 3.8, 5.4, k * 0.8, 0.35);
      s.boxR(7, 6.8, k * 1.4, 0.12, 7, 0.12, d, k * 0.4, 0, -1.0);
      for (let j = 0; j < 3; j++) s.boxR(0.6 - j * 1.2, 2.2, k * 2.6, 0.3, 3, 0.3, d, k * 0.8, 0, 0);
    }
  } },
  // r19
  { name: "WORLD'S BIGGEST PUMPKIN", draw(s) {
    const o = 0xe8701a;
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; attBall(s, Math.sin(a) * 2.6, 3.8, Math.cos(a) * 2.6, 3.2, k % 2 ? o : shade(o, 0.9), 1.15); }
    attBall(s, 0, 3.8, 0, 4.4, o, 0.85);
    s.cyl(0, 8, 0, 0.6, 1.8, 0x5a6a2a, 6); s.boxR(1.4, 7.8, -0.6, 3, 0.15, 1.6, 0x4a8a3a, 0, 0.6, -0.2);
    for (const [x, z, r] of [[-6, -1, 1.2], [5.8, 1, 1.6], [6.5, -2.5, 0.9]]) attBall(s, x, r * 0.9, z, r, o, 0.85);
    for (const [x, z] of [[-6.5, 3], [7, 3.5]]) { s.cyl(x, 0.6, z, 0.75, 1.2, 0xd8b860, 8, Math.PI / 2); }
  } },
  // r20
  { name: "THE GREAT TOP HAT", draw(s) {
    attPlinth(s, 12, 12, 1, ATT_STONE);
    s.cyl(0, 1.25, 0, 5.8, 0.5, ATT_BLACK, 20);
    s.lathe("attCrown", [[0.92, 0], [0.96, 0.5], [1, 1], [0, 1]], 0, 1.5, 0, 3.8, 8, 0x222226, 18);
    s.cyl(0, 2.3, 0, 3.6, 1.4, 0x7a1a2a, 18);
    attBeam(s, 5, 1, -2, 6.2, 8.5, -3.4, 0.35, ATT_BLACK); attBall(s, 6.3, 8.7, -3.5, 0.55, ATT_GOLD);
  } },
  // r21
  { name: "GIANT CUPCAKE", draw(s) {
    s.lathe("attCup", ATT_CUP, 0, 0, 0, 4.2, 4.4, 0xf27aa8, 16);
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; s.box(Math.sin(a) * 3.75, 2.2, Math.cos(a) * 3.75, 0.25, 4.3, 0.08, ATT_WHITE, a); }
    s.lathe("attDome", ATT_DOME, 0, 4.3, 0, 4.6, 2.2, 0xf8e8f0, 16); attLid(s, 0, 4.3, 0, 4.6, 0xf8e8f0, 16);
    s.lathe("attDome", ATT_DOME, 0, 6.1, 0, 3.4, 2.0, 0xf8e8f0, 14); attLid(s, 0, 6.1, 0, 3.4, 0xf8e8f0, 14);
    s.lathe("attDome", ATT_DOME, 0, 7.7, 0, 2.0, 1.8, 0xf8e8f0, 12); attLid(s, 0, 7.7, 0, 2.0, 0xf8e8f0, 12);
    attBall(s, 0, 10.2, 0, 1.0, 0xd02a2a); s.boxR(0.3, 11.4, 0, 0.15, 1.2, 0.15, 0x4a6a2a, 0, 0, -0.4);
    const sp = [0xf2c200, 0x3a9ad8, 0x6ac84a, 0xe84a4a];
    for (let k = 0; k < 22; k++) { const a = k * 2.4, t = (k % 7) / 7, rad = 4.4 * Math.cos(t * Math.PI / 2) * (k < 11 ? 1 : 0.7), y = (k < 11 ? 4.3 + 2.2 * Math.sin(t * Math.PI / 2) : 6.1 + 2 * Math.sin(t * Math.PI / 2)); s.boxR(Math.sin(a) * rad, y + 0.05, Math.cos(a) * rad, 0.7, 0.25, 0.25, sp[k % 4], 0, a, 0.5); }
  } },
  // r22
  { name: "WORLD'S LARGEST BALL OF TWINE", draw(s) {   // a ball of twine on a plinth, under a little roof
    s.box(0, 0.5, 0, 10, 1, 10, 0xb8b0a0);
    s.ico(0, 5.5, 0, 4.6, 0xc8a46a, 1, 0.3); s.ico(0, 5.5, 0, 4.5, 0xb89058, 1, 1.1);
    for (const [dx, dz] of [[-4.5, -4.5], [4.5, -4.5], [4.5, 4.5], [-4.5, 4.5]]) s.box(dx, 6, dz, 0.4, 10, 0.4, 0xf2ede0);
    s.prism(0, 11.5, 0, 11, 2.4, 11, 0xa83a2a); attSoffit(s, 0, 10.3, 0, 11, 11, 0xa83a2a);
  } },
  // r23
  { name: "WORLD'S LARGEST ANCHOR", draw(s) {
    s.cyl(0, 0.6, 0, 3.2, 1.2, 0xa88a5a, 14); for (let k = 0; k < 3; k++) s.cyl(0, 0.2 + k * 0.4, 0, 3.25, 0.12, 0x8a6a3a, 14);
    s.box(0, 8, 0, 1.1, 13, 1.1, ATT_IRON);
    attArc(s, 0, 6, 0, 5, Math.PI * 1.08, Math.PI * 1.92, 9, 1.1, 1.1, ATT_IRON);
    for (const k of [-1, 1]) { s.cone(k * 4.9, 5.2, 0, 1.2, 2.6, ATT_IRON, 4, 0, 0, -k * 0.3); }
    s.box(0, 13, 0, 8, 0.9, 0.9, ATT_IRON); for (const k of [-4, 4]) attBall(s, k, 13, 0, 0.6, ATT_IRON);
    attArc(s, 0, 15.6, 0, 1.3, 0, Math.PI * 2, 10, 0.45, 0.45, ATT_IRON);
    for (let k = 0; k < 8; k++) s.boxR(1.2 + k * 0.55, 13.6 - k * 1.6, -0.9, 0.3, 1.2, 0.6, 0x5a5f66, 0, k % 2 ? 1.5 : 0, 0.3);
  } },
  // r24
  { name: "GIANT CRAB", draw(s) {
    const o = 0xe8642a, d = shade(o, 0.8);
    attBall(s, 0, 3.6, 0, 4.4, o, 0.42);
    for (const k of [-1, 1]) {
      for (let j = 0; j < 4; j++) { const z = -1.5 + j * 1.3; s.boxR(k * 4.6, 2.6, z, 3.6, 0.5, 0.5, d, 0, 0, k * 0.45); s.boxR(k * 6.6, 1.2, z, 0.5, 2.8, 0.5, d, 0, 0, -k * 0.2); }
      attChain(s, [[k * 2.4, 3.5, -2.8, 0.6], [k * 3.4, 4.4, -4.6, 0.7]], o);
      attBall(s, k * 3.6, 5.4, -6, 1.7, o, 0.8); s.boxR(k * 3.2, 6.6, -7.4, 0.9, 0.7, 2.4, o, 0.3, 0, 0); s.boxR(k * 3.8, 5.0, -7.4, 0.8, 0.6, 2.2, d, -0.3, 0, 0);
      s.cyl(k * 1, 5.4, -2.6, 0.18, 1.4, o, 6); attEye(s, k * 1, 6.3, -2.6, 0.45);
    }
  } },
  // r25
  { name: "THE BIG CHICKEN", draw(s) {
    const w = ATT_WHITE, y = 0xf2b21c, red = 0xd8282a;
    attPlinth(s, 9, 6, 0.8, ATT_STONE);
    for (const k of [-1, 1]) { s.cyl(0.5, 2.4, k, 0.25, 3.2, y, 6); s.box(1.2, 0.95, k, 1.6, 0.3, 0.9, y); }
    attBall(s, -0.4, 6, 0, 3.4, w, 0.9);
    for (let k = 0; k < 4; k++) s.boxR(-3.4, 8 + k * 0.3, (k - 1.5) * 0.7, 1, 3.6, 0.4, w, 0, 0, 0.5);
    attBall(s, 2.4, 9.6, 0, 1.8, w);
    s.cone(4.6, 9.6, 0, 0.5, 1.4, y, 6, 0, 0, -Math.PI / 2);
    for (let k = 0; k < 3; k++) attBall(s, 1.6 + k * 0.7, 11.4 + (k === 1 ? 0.3 : 0), 0, 0.55, red);
    attBall(s, 3.8, 8.6, 0, 0.45, red, 1.4);
    for (const z of [-1.4, 1.4]) attBall(s, 3.2, 10.1, z * 0.75, 0.3, ATT_BLACK);
    for (const z of [-1, 1]) attBall(s, -0.6, 6.2, z * 3.1, 1.8, shade(w, 0.94), 0.5);
  } },
  // r26
  { name: "PERCY THE GIANT PELICAN", draw(s) {
    const w = 0xe8e8e2, g = 0x9aa0a6, bill = 0xf2a83a;
    s.cyl(0, 2.2, 0, 1.6, 4.4, 0x6a5a44, 12); s.cyl(0, 4.45, 0, 1.55, 0.1, 0x9a8a6a, 12);
    for (const k of [-0.6, 0.6]) s.cyl(0.2, 5.2, k, 0.2, 1.6, bill, 6);
    attBall(s, -0.6, 7.8, 0, 2.8, w, 0.85); attBall(s, -1.2, 8.2, 0, 2.2, g, 0.7);
    s.boxR(-3.8, 8.2, 0, 3, 1, 2, g, 0, 0, 0.5);
    attChain(s, [[1.4, 9.4, 0, 0.9], [2, 11, 0, 0.8], [1.6, 12.6, 0, 1.1]], w);
    s.boxR(4.2, 12.4, 0, 5, 0.5, 0.9, bill, 0, 0, -0.1); attBall(s, 3.8, 11.3, 0, 1.3, shade(bill, 0.9), 0.6);
    for (const z of [-0.8, 0.8]) attEye(s, 2, 13.1, z * 0.75, 0.3);
  } },
  // r27
  { name: "WORLD'S LARGEST GARDEN GNOME", draw(s) {
    const blue = 0x3a6ab0, red = 0xd8342a, skin = 0xf2c8a0;
    attPlinth(s, 7, 7, 0.8, 0x8a8a84);
    for (const k of [-1, 1]) { s.box(k * 1.2, 1.3, 0, 1.6, 1, 2.6, 0x4a3022); s.cyl(k * 1.2, 2.8, 0, 0.9, 2.4, 0x6a4a2a, 8); }
    s.lathe("attPeak", ATT_PEAK, 0, 4, 0, 3, 5.4, blue, 14); attLid(s, 0, 4, 0, 3, blue, 14);
    s.cyl(0, 4.4, 0, 2.6, 0.6, 0x3a2a1a, 14);
    attBall(s, 0, 10, 0, 1.9, skin); attBall(s, 0, 9.8, -1.9, 0.6, 0xe89a8a);
    s.lathe("attCone", ATT_CONE, 0, 5.4, -0.9, 2.1, 3.8, ATT_WHITE, 12); attLid(s, 0, 9.2, -0.9, 2.1, ATT_WHITE, 12, true);
    for (const k of [-0.7, 0.7]) attBall(s, k, 10.5, -1.65, 0.25, ATT_BLACK);
    s.lathe("attPeak", ATT_PEAK, 0, 11.2, 0.4, 2.2, 6, red, 14); attLid(s, 0, 11.2, 0.4, 2.2, red, 14);
    for (const k of [-1, 1]) { s.boxR(k * 2.6, 7, -0.6, 0.9, 3.4, 0.9, blue, -0.5, 0, k * 0.3); attBall(s, k * 2.8, 5.4, -1.6, 0.6, skin); }
  } },
  // r28
  { name: "WORLD'S LARGEST CANOE", draw(s) {
    const c = 0xc8402a, w = 0xd8b07a;
    for (const a of [-4, 4]) s.box(a, 0.6, 0, 1, 1.2, 3.2, ATT_DARKWOOD);
    s.lathe("attSpindle", ATT_SPINDLE, -9, 2.6, 0, 1.5, 18, c, 14, 0, 0, -Math.PI / 2);
    for (const k of [-1, 1]) attChain(s, [[k * 7.6, 3.3, 0, 0.45], [k * 8.6, 4.0, 0, 0.4], [k * 9.2, 5.0, 0, 0.35]], c);   // its prows, swept up
    s.box(0, 2.4, -1.42, 11, 0.3, 0.1, ATT_WHITE);
    for (const k of [-1, 1]) s.box(0, 4.05, k * 1.1, 14, 0.25, 0.25, w);
    s.box(0, 3.95, 0, 13, 0.1, 2.0, 0x5a2a1a);
    for (const a of [-3, 0, 3]) s.box(a, 4.1, 0, 0.5, 0.2, 2.4, w);
    for (const k of [-1, 1]) { attBeam(s, k * 2.4, 0.3, -4.6, k * 6.4, 0.3, -3.2, 0.3, w); s.boxR(k * 6.9, 0.25, -3.0, 1.8, 0.2, 0.9, w, 0, Math.atan2(1.4, 4) * -k, 0); }
  } },
  // r29
  { name: "WORLD'S LARGEST COWBOY HAT", draw(s) {
    const t = 0xc8a070, d = 0x6a4422;
    attPlinth(s, 14, 10, 0.8, 0xa88a6a);
    // (The brim's profile runs in from its rim, so its top faces up.)
    s.lathe("attBrim", [[1, 0.5], [0.92, 0.2], [0.8, 0.06], [0.55, 0], [0, 0]], 0, 0.9, 0, 6.6, 2.2, t, 20);
    s.lathe("attBrimUnder", [[0, 0], [0.55, 0], [0.8, 0.06], [0.92, 0.2], [1, 0.5]], 0, 0.9, 0, 6.6, 2.2, shade(t, 0.8), 20);
    s.lathe("attHat", [[0.95, 0], [1, 0.5], [0.92, 0.85], [0.62, 1], [0.3, 0.9], [0, 0.94]], 0, 0.9, 0, 3.4, 5.2, t, 16);
    s.cyl(0, 1.8, 0, 3.44, 1.0, d, 16); s.box(-3.5, 1.8, -0.8, 0.4, 0.8, 0.8, 0xe8e0c8);
    s.box(0, 5.6, 0, 0.6, 0.5, 4.6, shade(t, 0.8));
  } },
  // r30
  { name: "WORLD'S LARGEST EAR OF CORN", draw(s) {
    const y = 0xf2c63a;
    attPlinth(s, 6, 6, 0.8, ATT_STONE);
    s.lathe("attSpindle", ATT_SPINDLE, 0, 0.8, 0, 2.4, 13, y, 12);
    for (let r = 0; r < 12; r++) { const t = (r + 1) / 13, rad = 2.4 * Math.pow(Math.sin(t * Math.PI), 0.7); for (let k = 0; k < 8; k++) { const a = (k + (r % 2) * 0.5) / 8 * Math.PI * 2; attBall(s, Math.sin(a) * rad, 0.8 + t * 13, Math.cos(a) * rad, 0.42, shade(y, 0.92), 0.8); } }
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; attBeam(s, Math.sin(a) * 1.2, 0.9, Math.cos(a) * 1.2, Math.sin(a) * 3.4, 7.4, Math.cos(a) * 3.4, 1.1, 0x6a9a3a); }
    s.cyl(0, 14, 0, 0.6, 1.2, 0xc8b070, 6);
  } },
  // r31
  { name: "SHELDON THE GIANT SNAIL", draw(s) {
    const sh = 0xe89a5a, b = 0xb8c890;
    attLie(s, "attSpindle", ATT_SPINDLE, -7, 1.2, 0, 1.5, 15, b);
    attBall(s, -0.6, 5.2, 0, 3.8, sh);
    attChain(s, [[0.5, 5.2, -3.6, 0.5], [-0.8, 6.8, -3.4, 0.45], [-2.4, 5.6, -3.2, 0.42], [-1.2, 4, -3.5, 0.4], [-0.2, 5.4, -3.75, 0.35]], shade(sh, 0.7));
    for (const k of [-0.6, 0.6]) { attBeam(s, 6.6, 2, k, 7.4, 4.6, k * 1.8, 0.3, b); attBall(s, 7.5, 4.8, k * 1.9, 0.5, ATT_BLACK); }
  } },
  // r32
  { name: "WORLD'S LARGEST COW", draw(s) {   // a giant Holstein, side on to the road
    s.box(0, 6, 0, 11, 5, 4.5, 0xf4f4f0);
    for (const [a, b, w] of [[-2.5, 2.27, 3], [2, 2.27, 2.4], [0.5, -2.27, 3.4]] as const) s.box(a, 6.5, b, w, 2.4, 0.08, 0x1e1e1e);
    s.box(6.5, 7.5, 0, 3, 3, 3, 0xf4f4f0); s.box(8.1, 6.81, 0, 0.4, 1.6, 2.2, 0xf2a8b0);   // (its foot off the cab's underside's plane)
    for (const b of [-1.2, 1.2]) s.box(6.4, 9.3, b, 0.4, 0.6, 0.4, 0xe8e0c8);
    for (const a of [-4, 4]) for (const b of [-1.6, 1.6]) s.box(a, 1.8, b, 1, 3.6, 1, 0xf4f4f0);
    s.box(0, 3.4, 0, 2, 0.9, 1.6, 0xf2a8b0);
  } },
  // r33
  { name: "THE GREAT PENNY-FARTHING", draw(s) {
    const f = 0x2a2a2e, tyre = 0x1a1a1a;
    s.box(0, 0.25, 0, 14, 0.5, 4, ATT_STONE);
    attArc(s, 2, 6.6, 0, 6, 0, Math.PI * 2, 28, 0.45, 0.5, tyre);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI; s.boxR(2, 6.6, 0, 0.08, 11.8, 0.08, 0x8d9296, 0, 0, a); }
    s.cyl(2, 6.6, 0, 0.5, 1.2, ATT_BRASS, 10, Math.PI / 2);
    attArc(s, -5.4, 2.1, 0, 1.6, 0, Math.PI * 2, 12, 0.3, 0.35, tyre); s.cyl(-5.4, 2.1, 0, 0.2, 0.6, ATT_BRASS, 8, Math.PI / 2);
    attChain(s, [[2.4, 12.8, 0, 0.25], [0, 12.2, 0, 0.25], [-3, 8, 0, 0.25], [-5.4, 2.1, 0, 0.25]], f);
    attBeam(s, 2, 6.6, 0, 2.4, 12.8, 0, 0.3, f);
    s.box(1.4, 13.2, 0, 1.6, 0.35, 0.8, 0x5a2a1a); s.box(2.6, 13.3, 0, 0.2, 0.2, 3, f);
    for (const k of [-1.5, 1.5]) attBall(s, 2.6, 13.3, k, 0.25, 0x5a2a1a);
  } },
  // r34
  { name: "GIANT RATTLESNAKE", draw(s) {
    const c = 0xb89a6a, d = 0x6a4a2a;
    for (let r = 0; r < 3; r++) { const R = 4 - r * 0.9, y = 0.9 + r * 1.4; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; attBall(s, Math.cos(a) * R, y, Math.sin(a) * R, 1, (k + r) % 3 ? c : d, 0.85); } }
    attChain(s, [[1.6, 4.6, 0, 0.9], [2, 6.6, -0.4, 0.8], [2.6, 8.4, -1, 0.75]], (i) => (i % 3 ? c : d));
    s.box(3.2, 9, -1.8, 1.6, 0.9, 2.2, c);
    for (const k of [-0.5, 0.5]) attBall(s, 3.2 + k * 1.2, 9.4, -2.6, 0.22, 0xf2c200);
    s.boxR(3.2, 8.8, -3.6, 0.1, 0.1, 1.6, 0xd8282a, 0, 0.25, 0); s.boxR(3.4, 8.8, -3.6, 0.1, 0.1, 1.6, 0xd8282a, 0, -0.25, 0);
    for (let k = 0; k < 5; k++) attBall(s, -3, 2.5 + k * 0.7, 1.5, 0.55 - k * 0.05, 0xd8c8a0, 0.6);
  } },
  // r35
  { name: "THE GIANT ROCKING HORSE", draw(s) {
    const red = 0xc8302a, w = 0xf2ede0;
    for (const z of [-1.6, 1.6]) attArc(s, 0, 9, z, 9, Math.PI * 1.32, Math.PI * 1.68, 10, 0.6, 0.5, red);
    for (const a of [-3, 3]) for (const z of [-1.6, 1.6]) s.box(a, 2.8, z, 0.7, 4.2, 0.7, w);
    s.box(0, 5.6, 0, 8, 2.6, 2.6, w);
    s.boxR(4.4, 8, 0, 1.6, 4.6, 1.8, w, 0, 0, -0.35); s.box(5.8, 9.6, 0, 2.8, 1.4, 1.6, w);
    for (let k = 0; k < 5; k++) s.box(3.6 - k * 0.2, 7.6 + k * 0.6, 0, 0.6, 0.8, 1.9, 0x5a3a22);
    for (const z of [-0.6, 0.6]) s.box(4.8, 10.6, z, 0.4, 0.8, 0.3, w);
    attEye(s, 6.2, 9.9, -0.85, 0.22);
    s.box(0, 7, 0, 3, 0.3, 2.7, red); s.boxR(-4.4, 6, 0, 0.8, 3.4, 1, 0x5a3a22, 0, 0, 0.5);
    for (const [x, y] of [[-2, 5], [1.5, 6], [-0.8, 4.6], [2.5, 4.8]]) s.box(x, y, -1.32, 0.7, 0.6, 0.05, 0x8a8e94);
  } },
  // r36
  { name: "WORLD'S LARGEST HOURGLASS", draw(s) {
    const glass = 0xbfe4ee, sand = 0xe2c07a;
    s.cyl(0, 0.5, 0, 4.4, 1, ATT_WOOD, 16); s.cyl(0, 13.5, 0, 4.4, 1, ATT_WOOD, 16);
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5; s.cyl(Math.cos(a) * 3.8, 7, Math.sin(a) * 3.8, 0.35, 12, ATT_DARKWOOD, 8); }
    // (Each of the two bulbs runs from its wide end, t = 0, to the neck at 1. The lower one is full of
    // sand up to its waist, and the upper one has a little left at its neck.)
    for (const [up, k, t0, t1, c] of [[false, "Lo", 0, 0.42, sand], [false, "LoG", 0.42, 1, glass], [true, "Up", 0.75, 1, sand], [true, "UpG", 0, 0.75, glass]] as const) {
      const prof = attProfile(6, (u) => { const t = t0 + (t1 - t0) * u; return [0.12 + 0.88 * Math.pow(Math.sin((0.5 + t * 0.5) * Math.PI), 0.6), up ? 1 - t : t]; });
      s.lathe(`attHg${k}`, up ? [...prof].reverse() : prof, 0, up ? 7 : 1, 0, 3.2, 6, c, 16);
    }
  } },
  // r37
  { name: "THE BIG JACKRABBIT", draw(s) {
    const c = 0xb8a080, pink = 0xf2b0b0;
    attPlinth(s, 9, 6, 0.8, 0xa88a6a);
    attBall(s, -1, 4.4, 0, 3, c, 1.0); attBall(s, -2, 3.2, 0, 2.6, c, 0.8);
    attBall(s, 1.6, 7.6, 0, 1.9, c, 0.95); attBall(s, 3.2, 7.2, 0, 0.9, shade(c, 1.1));
    attBall(s, 4, 7.4, 0, 0.3, 0x3a2a2a);
    for (const k of [-1, 1]) { s.boxR(0.8, 11.6, k * 0.8, 1.4, 5.6, 0.5, c, k * 0.15, 0, 0.25); s.boxR(0.85, 11.6, k * 0.8 - k * 0.0, 0.8, 4.6, 0.52, pink, k * 0.15, 0, 0.25); attEye(s, 2.6, 8.2, k * 1.2, 0.35); }
    attBall(s, -4.6, 4, 0, 1.1, ATT_WHITE);
    for (const k of [-1, 1]) { s.box(2, 2.3, k * 1, 0.8, 3.2, 0.8, c); s.box(-1.4, 1.2, k * 1.8, 3.6, 0.9, 1, c); }
  } },
  // r38
  { name: "GIANT ARMADILLO", draw(s) {
    const c = 0xa89a88;
    attPlinth(s, 16, 7, 0.6, 0xa88a6a);
    for (let k = 0; k < 9; k++) { const x = -4.8 + k * 1.2, r = 3.8 * Math.sqrt(1 - (x / 6.2) ** 2); s.cyl(x, 1.5, 0, r, 1.15, k % 2 ? c : shade(c, 0.85), 14, 0, Math.PI / 2); }
    s.box(0, 1.2, 0, 11, 0.6, 7, 0x9a8a78);
    s.cone(7.4, 2.4, 0, 1.2, 3.4, shade(c, 0.9), 8, 0, 0, -Math.PI / 2);
    for (const z of [-0.7, 0.7]) { s.box(6.3, 3.9, z, 0.6, 1.2, 0.4, shade(c, 0.9)); attEye(s, 6.9, 3, z * 0.95, 0.25); }
    s.cone(-7.6, 1.6, 0, 0.6, 4, shade(c, 0.85), 8, 0, 0, Math.PI / 2);
    for (const a of [-3.2, 3.2]) for (const z of [-2.5, 2.5]) s.box(a, 0.9, z, 1, 1.2, 1, shade(c, 0.8));
  } },
  // r39
  { name: "WORLD'S LARGEST BEACH BALL", draw(s) {
    s.ico(0, 0, 0, 6.5, 0xe8d6a8, 0.15);
    const C = [ATT_WHITE, 0xe8342a, 0xf2c200, 0x2a7ad8, 0x3ab84a, 0xe8342a, ATT_WHITE];
    const R = 5;
    for (let k = 0; k < 7; k++) {
      const t0 = k / 7, t1 = (k + 1) / 7;
      s.lathe(`attBand${k}`, attProfile(3, (u) => { const t = t0 + (t1 - t0) * u; return [Math.round(Math.sin(t * Math.PI) * 1e6) / 1e6, (1 - Math.cos(t * Math.PI)) / 2]; }), -R + 0.0, 5.6, 0, R, 2 * R, C[k], 16, 0.4, 0, -Math.PI / 2);
    }
    s.cyl(9, 4, 4, 0.15, 8, ATT_WHITE, 6); s.lathe("attPeak", ATT_PEAK, 9, 7.2, 4, 3.6, 1.6, 0xe8342a, 8); attLid(s, 9, 7.2, 4, 3.6, 0xe8342a, 8);
  } },
  // r40
  { name: "WORLD'S BIGGEST APPLE", draw(s) {
    s.lathe("attApple", ATT_APPLE, 0, 0.1, 0, 4.8, 9, 0xd02a2a, 18);
    s.boxR(0.3, 9.6, 0, 0.5, 2, 0.5, 0x5a3a22, 0, 0, -0.25);
    s.boxR(1.6, 9.6, 0, 2.6, 0.15, 1.3, 0x4a9a3a, 0, 0.3, -0.35);
    s.cyl(-2.2, 4.5, -4.2, 0.8, 0.2, 0x3a1a1a, 10, Math.PI / 2 - 0.4, 0, 0.45);
    attChain(s, [[-2.3, 4.6, -4.5, 0.55], [-2.8, 5.4, -5.2, 0.5], [-3.6, 5.8, -5.4, 0.48]], 0x8ac84a); attBall(s, -3.9, 6.1, -5.8, 0.15, ATT_BLACK);
    s.box(0, 0.05, 0, 1, 0.1, 1, 0x3a3a3a);
  } },
  // r41
  { name: "BERNIE THE BIG BEAR", draw(s) {
    const c = 0x6a4a32, l = 0xb8946a;
    for (let k = 0; k < 3; k++) s.cyl(0, 0.5 + k * 0.01, -2 + k * 2, 0.6, 7, ATT_DARKWOOD, 8, 0, Math.PI / 2);
    for (const k of [-1, 1]) { s.cyl(k * 1.4, 2.6, 0, 1, 4, c, 8); attBall(s, k * 1.4, 0.9, -0.6, 1.1, c, 0.6); }
    s.lathe("attEgg", ATT_EGG, 0, 3.6, 0, 3.2, 8, c, 14); attBall(s, 0, 7.4, -2.2, 1.9, l, 1.2);
    attBall(s, 0, 13, 0, 2.3, c); attBall(s, 0, 12.4, -2, 1.1, l, 0.8); attBall(s, 0, 12.8, -3, 0.42, ATT_BLACK);
    for (const k of [-1, 1]) { attBall(s, k * 1.8, 15, 0, 0.8, c); attBall(s, k * 0.8, 13.6, -2, 0.28, ATT_BLACK); }
    attChain(s, [[-2.8, 10, 0, 0.9], [-4.4, 12.4, -0.4, 0.85], [-4.8, 14.4, -0.6, 0.85]], c);
    attChain(s, [[2.8, 10, 0, 0.9], [3.4, 7.6, -0.6, 0.85]], c);
  } },
  // r42
  { name: "GIANT DONUT", draw(s) {   // a giant donut on a post
    s.cyl(0, 4, 0, 0.4, 8, 0x8d9296, 6);
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, ox = Math.cos(a) * 3.2, oy = Math.sin(a) * 3.2;
      s.ico(ox, 12 + oy, 0, 1.5, 0xd9a05a, 1, a);
      s.ico(ox, 12 + oy, -0.5, 1.2, 0xf27aa8, 1, a);
    }
  } },
  // r43
  { name: "MAURICE THE GIANT MOOSE", draw(s) {
    const c = 0x4a3224, a = 0xc8a878;
    attPlinth(s, 13, 6, 0.6, 0x8a8a84);
    for (const x of [-3.2, 2.6]) for (const z of [-1.2, 1.2]) s.cyl(x, 3.6, z, 0.45, 6, shade(c, 0.85), 6);
    attLie(s, "attSpindle", ATT_SPINDLE, -5, 8, 0, 2.6, 10, c); attBall(s, 2.4, 9.2, 0, 2.4, c, 0.9);
    attBeam(s, 3.8, 9.6, 0, 5.6, 11.2, 0, 1.2, c); s.boxR(6.6, 10.4, 0, 2.6, 1.4, 1.5, c, 0, 0, -0.5); attBall(s, 7.4, 9.6, 0, 0.9, shade(c, 1.2));
    s.box(5.4, 9, 0, 0.5, 1.8, 0.5, c);
    for (const k of [-1, 1]) {
      attEye(s, 6, 11.6, k * 0.8, 0.25);
      s.boxR(5.2, 13.6, k * 2.6, 3, 0.4, 3.2, a, k * 0.5, 0, 0.1);
      for (let j = 0; j < 4; j++) s.cone(4 + j * 0.8, 14.8 + (k > 0 ? 0 : 0), k * (3.6 + j * 0.1), 0.25, 1.4, a, 5, k * 0.6, 0, 0);
    }
  } },
  // r44
  { name: "WORLD'S TALLEST ICE CREAM CONE", draw(s) {
    attPlinth(s, 5, 5, 0.6, 0xf2ede0);
    s.lathe("attCone", ATT_CONE, 0, 0.6, 0, 3, 8, 0xd8a860, 14); attLid(s, 0, 8.6, 0, 3, 0xd8a860, 14, true);
    for (let k = 0; k < 7; k++) { const t = (k + 1) / 8, r = 3 * t; s.cyl(0, 0.6 + 8 * t, 0, r + 0.02, 0.1, 0xb8884a, 14); }
    attBall(s, 0, 10.6, 0, 3.3, 0xf2a8c0); attBall(s, 0, 14.6, 0, 2.9, 0x9ae0b8); attBall(s, 0, 18.1, 0, 2.5, 0x6a3a22);
    attBall(s, 0, 20.9, 0, 0.7, 0xd02a2a);
    for (const [a, y, l] of [[0.4, 9, 1.4], [2.2, 9.2, 1], [4.3, 9.1, 1.6]]) s.cyl(Math.sin(a) * 3.05, y - l / 2, Math.cos(a) * 3.05, 0.4, l, 0xf2a8c0, 6);
  } },
  // r45
  { name: "WORLD'S LARGEST BIRDHOUSE", draw(s) {
    s.cyl(0, 4.5, 0, 0.6, 9, ATT_WOOD, 8);
    s.box(0, 11.5, 0, 5.6, 5.6, 5.6, 0x7ab0d0); s.prism(0, 15.5, 0, 6.6, 2.6, 7, 0xc8342a); attSoffit(s, 0, 14.2, 0, 6.6, 7, 0xc8342a);
    s.cyl(0, 12.2, -2.84, 0.9, 0.1, ATT_BLACK, 12, Math.PI / 2); s.cyl(0, 10.4, -3.4, 0.15, 1.2, ATT_WOOD, 6, Math.PI / 2);
    s.box(0, 8.6, 0, 6.4, 0.3, 6.4, ATT_WOOD);
    for (const [x, y, z, c] of [[-1.6, 17, 0, 0x3a6ad8], [1.8, 16.6, 1.2, 0xd83a2a], [0.2, 9.9, -3.2, 0xf2c200]] as const) { attBall(s, x, y, z, 0.6, c); attBall(s, x + 0.6, y + 0.4, z, 0.4, c); s.cone(x + 1.1, y + 0.4, z, 0.12, 0.4, 0xf2a83a, 4, 0, 0, -Math.PI / 2); }
  } },
  // r46
  { name: "WORLD'S LARGEST PINK FLAMINGO", draw(s) {
    const p = 0xf28ab0;
    s.cyl(0, 4, 0, 0.2, 8, 0x1e1e1e, 6); s.cyl(-0.8, 4, 0.4, 0.2, 8, 0x1e1e1e, 6);
    attLie(s, "attEgg", ATT_EGG, 3.4, 9, 0, 2.6, 7.4, p, Math.PI);
    s.boxR(-3.6, 10.4, 0, 3, 0.4, 2.2, shade(p, 0.85), 0, 0, 0.5);
    attChain(s, [[2.6, 9.6, 0, 0.7], [3.4, 11.4, 0, 0.6], [2.4, 13.2, 0, 0.55], [2.8, 15, 0, 0.6]], p);
    attBall(s, 3.2, 15.6, 0, 1.1, p); s.boxR(4.4, 15.2, 0, 1.6, 0.5, 0.5, ATT_WHITE, 0, 0, -0.6); s.boxR(4.9, 14.5, 0, 0.6, 0.4, 0.45, ATT_BLACK, 0, 0, -1.0);
    attEye(s, 3.6, 16, -0.8, 0.22);
    s.boxR(-0.4, 7.4, 0.8, 0.25, 2.4, 0.25, 0x1e1e1e, 0, 0, 0.9);
  } },
  // r47
  { name: "THE OLD SHOE HOUSE", draw(s) {
    const b = 0x8a5a3a, d = 0x5a3a22;
    s.box(0.8, 0.5, 0, 13, 1, 6, d);
    s.box(2.4, 2.8, 0, 6.6, 3.6, 5.6, b); attBall(s, 5.8, 2.7, 0, 2.8, b, 0.75);
    s.box(-2.6, 6, 0, 6, 10, 5.8, b); s.prism(-2.6, 12.2, 0, 7, 2.4, 6.6, 0x3a6a4a); attSoffit(s, -2.6, 11, 0, 7, 6.6, 0x3a6a4a);
    s.cyl(-2.6, 13.4, 1, 0.5, 2, 0x8a3a2a, 8);
    s.box(-2.6, 2.4, -2.95, 1.6, 2.8, 0.15, 0x3a6a4a);
    for (const [x, y] of [[-4.2, 6.5], [-1, 6.5], [-2.6, 9.4]]) { s.box(x, y, -2.95, 1.3, 1.3, 0.12, 0xf2e8a0); s.box(x, y, -3.0, 0.15, 1.3, 0.1, ATT_WHITE); }
    for (let k = 0; k < 4; k++) { s.boxR(0.6, 3 + k * 0.9, -2.83, 0.15, 2.4, 0.1, 0xf2ede0, 0, 0, 1.0); s.boxR(0.6, 3 + k * 0.9, -2.87, 0.15, 2.4, 0.1, 0xf2ede0, 0, 0, -1.0); }
  } },
  // r48
  { name: "THE GIANT DRAGONFLY", draw(s) {
    const c = 0x2a8a9a, wing = 0xd8eef2;
    for (const [x, z, h] of [[0, 0, 9], [-2, 1, 6], [1.8, 1.4, 5], [-1, -1.6, 4], [2.6, -0.8, 7]]) { s.cyl(x, h / 2, z, 0.18, h, 0x5a8a3a, 5); s.cyl(x, h + 0.6, z, 0.35, 1.4, 0x6a4a2a, 6); }
    attLie(s, "attSpindle", ATT_SPINDLE, -8, 9.6, 0, 0.7, 12, c);
    attBall(s, 3.8, 9.8, 0, 1.2, c); for (const k of [-0.7, 0.7]) attBall(s, 4.4, 10.2, k, 0.75, 0x3a5aa8);
    for (const [x, ang] of [[2.6, 0.15], [1.2, -0.15]]) for (const k of [-1, 1]) s.boxR(x, 10.2, k * 4.2, 1.6, 0.08, 7.4, wing, -k * 0.12, ang, 0);
    for (let k = 0; k < 5; k++) s.cyl(-2 - k * 1.2, 9.6, 0, 0.62, 0.15, 0x1a5a6a, 8, 0, Math.PI / 2);
  } },
  // r49
  { name: "WORLD'S TALLEST SANDCASTLE", draw(s) {
    const c = 0xe2c88a, d = shade(c, 0.85);
    s.ico(0, 0, 0, 9, 0xe8d6a8, 0.15);
    s.box(0, 1.5, 0, 14, 3, 10, c);
    for (const [x, z] of [[-6.4, -4.4], [6.4, -4.4], [-6.4, 4.4], [6.4, 4.4]]) { s.cyl(x, 4.2, z, 1.8, 8.4, c, 12); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; s.box(x + Math.sin(a) * 1.5, 8.8, z + Math.cos(a) * 1.5, 0.8, 0.8, 0.8, d, a); } }
    s.box(0, 6, 1, 6, 6, 5, c); s.cyl(0, 11, 1, 1.6, 6, c, 12); s.lathe("attPeak", ATT_PEAK, 0, 14, 1, 2, 2.8, d, 12); attLid(s, 0, 14, 1, 2, d, 12);
    s.cyl(0, 18.4, 1, 0.08, 3.2, ATT_WOOD, 4); s.box(0.8, 19.4, 1, 1.4, 0.9, 0.06, 0xd8342a);
    s.box(0, 1.6, -5.02, 2.2, 2.6, 0.1, 0x6a5a44); s.cyl(0, 2.9, -5.02, 1.1, 0.1, 0x6a5a44, 10, Math.PI / 2);
    for (let k = 0; k < 7; k++) s.box(-6 + k * 2, 3.4, -4.6, 1, 0.8, 0.8, d);
    s.box(-9, 0.5, -4, 1.4, 1, 1.4, 0xe8342a); s.cyl(-9, 1.8, -4, 0.6, 1.6, 0xe8342a, 8);
  } },
  // r50
  { name: "THE BIG PINK PIG", draw(s) {
    const p = 0xf2a8b0;
    attPlinth(s, 13, 6, 0.6, ATT_STONE);
    attLegs(s, -3, 3, 1.4, 3.4, 0.6, shade(p, 0.9));
    attLie(s, "attEgg", ATT_EGG, -5.6, 5.6, 0, 3.4, 11, p);
    attBall(s, 5.6, 6.6, 0, 2.5, p);
    s.cyl(8, 6.2, 0, 1.1, 0.9, shade(p, 0.9), 12, 0, Math.PI / 2);
    for (const k of [-0.4, 0.4]) s.cyl(8.46, 6.2, k, 0.22, 0.06, 0x8a4a5a, 8, 0, Math.PI / 2);
    for (const k of [-1, 1]) { s.cone(5.4, 9, k * 1.4, 0.8, 1.6, p, 4, k * 0.5, 0, -0.5); attEye(s, 7.4, 7.4, k * 1.1, 0.3); }
    attChain(s, [[-6.6, 6.6, 0, 0.25], [-7.4, 7, 0.4, 0.22], [-7.2, 7.8, 0, 0.2], [-7.6, 8.2, -0.4, 0.18]], shade(p, 0.9));
  } },
  // r51
  { name: "WORLD'S LARGEST JACK-IN-THE-BOX", draw(s) {
    const red = 0xd8342a, y = 0xf2c200;
    s.box(0, 3, 0, 6, 6, 6, red);
    for (const [x, z] of [[0, -3.02], [-3.02, 0]]) s.box(x, 3, z, z ? 4.2 : 0.06, 4.2, z ? 0.06 : 4.2, y);
    s.box(0, 3, -3.06, 2.4, 2.4, 0.06, 0x2a6ad8);
    s.boxR(0, 7.8, 4.4, 6, 0.4, 6, red, -1.3, 0, 0);
    for (let k = 0; k < 8; k++) s.cyl(0, 6.4 + k * 0.7, 0, 1.4, 0.25, k % 2 ? 0x8d9296 : 0xc8ccd0, 10);
    attBall(s, 0, 13, 0, 2.2, ATT_WHITE); attBall(s, 0, 12.8, -2.2, 0.6, red);
    for (const k of [-0.8, 0.8]) attBall(s, k, 13.6, -1.9, 0.3, ATT_BLACK);
    s.lathe("attPeak", ATT_PEAK, 0, 14.6, 0, 1.8, 3.4, 0x3ab84a, 10); attLid(s, 0, 14.6, 0, 1.8, 0x3ab84a, 10); attBall(s, 0, 18.1, 0, 0.5, y);
    s.box(0, 11.2, 0, 3.8, 0.6, 3.8, y, 0.78);
    s.cyl(3.4, 3, 0, 0.3, 0.8, 0x8d9296, 6, 0, Math.PI / 2); s.box(3.8, 3.8, 0, 0.3, 1.8, 0.3, 0x8d9296); s.cyl(4.1, 4.6, 0, 0.3, 0.7, ATT_WHITE, 6, 0, Math.PI / 2);
  } },
  // r52
  { name: "GIANT MESSAGE IN A BOTTLE", draw(s) {
    s.ico(0, 0, 0, 8, 0xe8d6a8, 0.18);
    attLie(s, "attBottle", ATT_BOTTLE, -7, 2.9, 0, 2.6, 14, 0x7ab8a0, 0.2, 14); attLid(s, -7, 2.9, 0, 2.6 * 0.9, 0x7ab8a0, 14, false, 0.2, 0, -Math.PI / 2);
    s.cyl(7.6 * Math.cos(0.2), 2.9, -7.6 * Math.sin(0.2), 0.75, 2, 0xc89a5a, 10, 0, Math.PI / 2, 0.2);
  } },
  // r53
  { name: "THE GREAT POCKET WATCH", draw(s) {
    attPlinth(s, 10, 4, 1, ATT_STONE);
    for (const k of [-1, 1]) s.boxR(k * 2.6, 2.6, 0, 0.6, 3.6, 0.6, ATT_BRASS, 0, 0, k * 0.5);
    s.cyl(0, 8, 0, 5.2, 1.2, ATT_GOLD, 24, Math.PI / 2);
    s.cyl(0, 8, -0.62, 4.5, 0.08, 0xf8f4e8, 24, Math.PI / 2);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; s.boxR(Math.sin(a) * 3.8, 8 + Math.cos(a) * 3.8, -0.7, 0.25, k % 3 ? 0.6 : 1.1, 0.06, ATT_BLACK, 0, 0, -a); }
    s.boxR(0.9, 9.2, -0.74, 0.3, 2.8, 0.06, ATT_BLACK, 0, 0, -0.6); s.boxR(-0.3, 9.9, -0.76, 0.2, 3.8, 0.06, ATT_BLACK, 0, 0, 0.15);
    attBall(s, 0, 8, -0.75, 0.3, ATT_BLACK, 0.5);
    s.cyl(0, 13.6, 0, 0.6, 1.2, ATT_GOLD, 10); attArc(s, 0, 15.2, 0, 1, 0, Math.PI * 2, 10, 0.35, 0.35, ATT_GOLD);
    for (let k = 0; k < 9; k++) s.boxR(1 + k * 0.6, 15 - k * 1.5, 0, 0.35, 0.7, 0.2, ATT_GOLD, 0, k % 2 ? 1.5 : 0, 0.4);
  } },
  // r54
  { name: "GIANT CLAM", draw(s) {
    const c = 0xe8d8c8, d = shade(c, 0.85);
    s.ico(0, 0, 0, 8, 0xe8d6a8, 0.15);
    s.lathe("attBowl", ATT_BOWL, 0, 0.4, 0, 5.6, 2.6, c, 16);
    // (The lid hinges open at the back, its rim's back on the bowl's and its inside to the road.)
    const lid = 0.9, cy = 3 + 5.6 * Math.sin(lid), cz = 5.6 - 5.6 * Math.cos(lid);
    s.lathe("attDome", ATT_DOME, 0, cy, cz, 5.6, 2.6, c, 16, 0, lid, 0);
    s.lathe("attDomeIn", [...ATT_DOME].reverse(), 0, cy, cz, 5.5, 2.5, 0xf2c8c8, 16, 0, lid, 0); s.lathe("attClamRim", [[0.98, 0], [1, 0]], 0, cy, cz, 5.6, 2.6, c, 16, 0, lid, 0);
    for (let k = 0; k < 7; k++) { const a = (k / 6 - 0.5) * 2.2; attBeam(s, Math.sin(a) * 5.5, 0.6 + (1 - Math.cos(a)) * 0.4, -Math.cos(a) * 5.5, 0, 0.4, 0, 0.2, d); }
    s.cyl(0, 2.95, 0, 5.55, 0.1, 0xf2a8b8, 16);
    attBall(s, 0, 4.3, -0.6, 1.6, 0xf8f4f0);
  } },
  // r55
  { name: "WORLD'S LARGEST HORSESHOE", draw(s) {
    const c = 0x8a8e94;
    s.box(0, 0.6, 0, 9, 1.2, 3, 0xa88a6a);
    attArc(s, 0, 6.2, 0, 4.4, Math.PI, Math.PI * 2, 12, 1.5, 1.2, c);
    for (const k of [-1, 1]) { s.box(k * 4.4, 9.4, 0, 1.5, 6.4, 1.2, c); s.box(k * 4.4, 12.8, 0, 2, 0.6, 1.3, c); }
    for (let k = 0; k < 6; k++) { const a = Math.PI + (k + 0.5) / 6 * Math.PI; s.box(Math.cos(a) * 4.4, 6.2 + Math.sin(a) * 4.4, -0.62, 0.4, 0.4, 0.05, 0x2a2a2a, 0); }
    for (const k of [-1, 1]) for (const y of [8, 10]) s.box(k * 4.4, y, -0.62, 0.4, 0.4, 0.05, 0x2a2a2a);
  } },
  // r56
  { name: "SAMMY THE GIANT SQUIRREL", draw(s) {
    const c = 0x9a6a42, l = 0xd8b890;
    for (let k = 0; k < 2; k++) s.cyl(0, 0.55, -1 + k * 2, 0.55, 9, ATT_DARKWOOD, 8, 0, Math.PI / 2);
    attBall(s, 0, 4.4, 0, 2.6, c, 1.3); attBall(s, 1.3, 4.2, 0, 1.9, l, 1.25);
    attBall(s, 1.2, 8.6, 0, 1.8, c); attBall(s, 2.8, 8.3, 0, 0.9, l); attBall(s, 3.6, 8.4, 0, 0.3, ATT_BLACK);
    for (const k of [-1, 1]) { s.cone(0.6, 10.6, k * 0.8, 0.5, 1.3, c, 4); attBall(s, 2.2, 9.1, k * 1.2, 0.32, ATT_BLACK); }
    attChain(s, [[-2, 2, 0, 1.5], [-4.4, 3.8, 0, 2.1], [-5.4, 7.6, 0, 2.4], [-4.2, 11, 0, 2.0], [-2.4, 12, 0, 1.6], [-1.4, 11.2, 0, 1.2]], shade(c, 1.1));
    s.lathe("attAcorn", ATT_ACORN, 3.0, 5.0, 0, 0.9, 1.8, 0xc89050, 10); s.lathe("attDome", ATT_DOME, 3.0, 6.7, 0, 0.95, 0.7, 0x6a4422, 10);
    for (const k of [-1, 1]) attChain(s, [[1.6, 7, k * 1.4, 0.5], [2.8, 6, k * 0.9, 0.45]], c);
    for (const k of [-1, 1]) attBall(s, 1.4, 1.3, k * 1.3, 1, c, 0.6);
  } },
  // r57
  { name: "WORLD'S LARGEST MILK BOTTLE", draw(s) {
    attPlinth(s, 8, 8, 0.6, 0x8a8a84);
    s.lathe("attMilk", ATT_MILK, 0, 0.6, 0, 3.4, 13, ATT_WHITE, 18);
    s.cyl(0, 13.8, 0, 1.75, 0.6, 0x2a6ad8, 14);
    s.cyl(0, 4.6, 0, 3.42, 2.4, 0x2a6ad8, 18); s.cyl(0, 4.6, 0, 3.44, 0.4, 0xd8342a, 18);
    s.box(-6, 1.6, 2, 3, 3.2, 2.6, 0xf2ede0); s.box(-6, 3.4, 2, 3.4, 0.4, 3, 0x2a6ad8);
  } },
  // r58
  { name: "WORLD'S LARGEST MOSQUITO", draw(s) {
    const c = 0x4a4a4e, wing = 0xd8e0e4;
    attLie(s, "attSpindle", ATT_SPINDLE, -8, 7.6, 0, 1.4, 7, c);
    for (let k = 0; k < 4; k++) s.cyl(-6.6 + k * 1.4, 7.6, 0, 1.4 * Math.pow(Math.sin((1.4 + k * 1.4) / 7 * Math.PI), 0.7) + 0.03, 0.25, 0xc8c8c0, 10, 0, Math.PI / 2);
    attBall(s, 0, 8.2, 0, 1.6, c); attBall(s, 2.2, 8.4, 0, 1, c);
    for (const k of [-0.6, 0.6]) attBall(s, 2.8, 8.8, k, 0.5, 0x8a2a2a);
    attBeam(s, 3.2, 8.2, 0, 7, 3.4, 0, 0.18, ATT_BLACK);
    for (const k of [-1, 1]) {
      for (const x of [-1, 0, 1]) { const fx = x * 3.4, fz = k * 4.6; attBeam(s, x * 0.6, 7.6, k * 0.6, fx * 0.6, 9.6, fz * 0.6, 0.15, ATT_BLACK); attBeam(s, fx * 0.6, 9.6, fz * 0.6, fx, 0, fz, 0.15, ATT_BLACK); }
      s.boxR(-1.6, 9.6, k * 3.6, 5.4, 0.06, 1.6, wing, k * 0.25, -k * 0.5, 0);
    }
  } },
  // r59
  { name: "THE GREAT WHALE TAIL", draw(s) {
    const c = 0x3a4a5a;
    s.cyl(0, 0.08, 0, 8, 0.16, 0x4a7ab0, 18);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; attBall(s, Math.cos(a) * 2.6, 0.4, Math.sin(a) * 2.6, 0.7, ATT_WHITE, 0.6); }
    s.lathe("attStock", [[1, 0], [0.75, 0.5], [0.4, 1]], 0, 0, 0, 2.2, 8, c, 12);
    for (const k of [-1, 1]) {
      s.boxR(k * 3.6, 9.6, 0, 7.4, 0.6, 3.4, c, 0, 0, k * 0.4);
      s.boxR(k * 6.8, 11.6, 0, 1.8, 0.6, 2.4, c, 0, 0, k * 0.9);
    }
    s.boxR(0, 8.6, 0, 1.8, 1.8, 3, c, 0, 0, Math.PI / 4);
  } },
  // r60
  { name: "THE GREAT BRASS TELESCOPE", draw(s) {
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.3; attBeam(s, Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6, 0, 7, 0, 0.45, ATT_DARKWOOD); }
    attBall(s, 0, 7.2, 0, 0.8, ATT_BRASS);
    const up = 0.5;
    s.lathe("attScope", [[0.55, 0], [0.55, 0.3], [0.75, 0.32], [0.75, 0.62], [1, 0.64], [1, 1]], -6 * Math.cos(up), 7.2 - 6 * Math.sin(up), 0, 1.2, 14, ATT_BRASS, 14, 0, 0, -Math.PI / 2 + up); attLid(s, -6 * Math.cos(up), 7.2 - 6 * Math.sin(up), 0, 1.2 * 0.55, ATT_BRASS, 14, false, 0, 0, -Math.PI / 2 + up);
    s.cyl(8 * Math.cos(up), 7.2 + 8 * Math.sin(up), 0, 1.19, 0.1, 0x1a2a3a, 14, 0, -Math.PI / 2 + up);
    for (const t of [-3, 2, 6]) s.cyl(t * Math.cos(up), 7.2 + t * Math.sin(up), 0, t < 0 ? 0.7 : t < 4 ? 0.92 : 1.24, 0.3, 0x8a6a2a, 14, 0, -Math.PI / 2 + up);
  } },
  // r61
  { name: "WORLD'S LARGEST SPINNING TOP", draw(s) {
    s.cyl(0, 0.1, 0, 6, 0.2, 0xc8a87a, 18);
    const tilt = 0.12;
    s.lathe("attTop", ATT_TOP, 0, 0.2, 0, 5, 12, 0xd8342a, 18, 0, 0, tilt);
    for (const [y, c] of [[4.4, 0xf2c200], [5.6, 0x2a6ad8]] as const) s.cyl(-Math.sin(tilt) * y, y + 0.2, 0, 4.9 - Math.abs(y - 6) * 0.4, 0.6, c, 18, 0, tilt);
    s.cyl(-Math.sin(tilt) * 12.6, 12.6, 0, 0.6, 1.4, ATT_WOOD, 10, 0, tilt);
    for (let k = 0; k < 3; k++) s.boxR(-3 - k * 1.2, 2 + k * 2.6, -5, 1.8, 0.12, 0.12, 0xc8c8c0, 0, 0.4, 0.6);
  } },
  // r62
  { name: "WORLD'S LARGEST PITCHFORK", draw(s) {
    const steel = 0x9aa0a6, hay = 0xd8b860;
    s.box(0, 2.4, 0, 8, 4.8, 4.4, hay); s.box(0, 4.82, 0, 7.8, 0.06, 4.2, 0xe8c870);
    for (const x of [-2.6, 2.6]) s.box(x, 2.4, 0, 0.2, 4.84, 4.44, 0x8a6a3a);
    // (It sticks into the bale and leans back: d runs along the handle and e across its tines.)
    const dl = Math.hypot(0.45, 1), d = [-0.45 / dl, 1 / dl], e = [1 / dl, 0.45 / dl], B = [0.6, 7.4];
    for (let k = 0; k < 4; k++) { const o = -1.8 + k * 1.2; attBeam(s, B[0] + e[0] * o, B[1] + e[1] * o, -0.6, B[0] + e[0] * o - d[0] * 4.4, B[1] + e[1] * o - d[1] * 4.4, -0.6, 0.4, steel); }
    attBeam(s, B[0] - e[0] * 2.1, B[1] - e[1] * 2.1, -0.6, B[0] + e[0] * 2.1, B[1] + e[1] * 2.1, -0.6, 0.55, steel);
    attBeam(s, B[0], B[1], -0.6, B[0] + d[0] * 1.6, B[1] + d[1] * 1.6, -0.6, 0.6, steel);
    attBeam(s, B[0] + d[0] * 1.2, B[1] + d[1] * 1.2, -0.6, B[0] + d[0] * 13, B[1] + d[1] * 13, -0.6, 0.5, 0xc8945a);
    for (let k = 0; k < 8; k++) { const a = k * 0.8; s.boxR(Math.cos(a) * 4.8, 0.1, Math.sin(a) * 3.6, 1.4, 0.06, 0.06, 0xe8c870, 0, a, 0); }
  } },
  // r63
  { name: "WORLD'S LARGEST EGG", draw(s) {
    for (let k = 0; k < 40; k++) { const a = k * 2.4, r = 4.2 + (k % 3) * 0.4, y = 0.3 + (k % 5) * 0.35; s.boxR(Math.cos(a) * r, y, Math.sin(a) * r, 4, 0.3, 0.3, k % 2 ? 0x8a6a3a : 0x6a4a2a, (k % 4) * 0.3, a + 1.3, (k % 3 - 1) * 0.3); }
    s.cyl(0, 0.3, 0, 4.4, 0.6, 0x6a4a2a, 14);
    s.lathe("attEgg", ATT_EGG, 0, 0.5, 0, 3.6, 10, 0xf4ecd8, 16);
    for (const [a, y] of [[0.5, 4], [2, 6.5], [3.4, 3.4], [4.8, 7.5], [5.6, 5]]) attBall(s, Math.sin(a) * 3.5 * Math.sin(y / 10 * Math.PI), 0.5 + y, Math.cos(a) * 3.5 * Math.sin(y / 10 * Math.PI), 0.4, 0xc8a878, 0.4);
  } },
  // r64
  { name: "WORLD'S LARGEST GUMBALL MACHINE", draw(s) {
    const red = 0xd8342a;
    s.lathe("attGumBase", [[1, 0], [0.75, 1]], 0, 0, 0, 3.4, 5.4, red, 16); attLid(s, 0, 5.4, 0, 3.4 * 0.75, red, 16, true);
    s.box(0, 3.4, -2.6, 1.6, 1.6, 0.4, 0xc8ccd0); s.cyl(0, 3.4, -2.86, 0.5, 0.2, 0x8d9296, 10, Math.PI / 2);
    s.box(0, 1.6, -2.95, 1.2, 0.9, 0.6, 0x8d9296);
    attBall(s, 0, 9.4, 0, 4.2, 0xdde8f0);
    const C = [0xe84a4a, 0xf2c200, 0x3a9ad8, 0x6ac84a, 0xf28ab0, 0xf2862a, ATT_WHITE];
    for (let k = 0; k < 34; k++) { const a = k * 2.399, u = (k % 9) / 9 * 1.7 - 0.85; const r = 3.7; attBall(s, Math.sin(a) * r * Math.cos(u), 9.4 + r * Math.sin(u) * 0.9, -Math.abs(Math.cos(a)) * r * Math.cos(u) * 0.8 - 0.4, 0.75, C[k % C.length]); }
    s.lathe("attDome", ATT_DOME, 0, 13.2, 0, 2.4, 1.6, red, 14); attLid(s, 0, 13.2, 0, 2.4, red, 14); attBall(s, 0, 15, 0, 0.55, red);
  } },
  // r65
  { name: "WORLD'S TALLEST SUNFLOWER", draw(s) {
    s.cyl(0, 7, 0, 0.45, 14, 0x4a8a2a, 8);
    for (const [y, k] of [[4, 1], [7, -1], [10, 1]]) s.boxR(k * 1.6, y, 0, 3, 0.15, 1.6, 0x5a9a3a, 0, 0, k * 0.4);
    s.cyl(0, 15, -0.3, 2.4, 0.8, 0x5a3a1a, 18, Math.PI / 2 - 0.2);
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; s.boxR(Math.cos(a) * 3.7, 15 + Math.sin(a) * 3.6, -0.2 + Math.sin(a) * 0.4 - k % 2 * 0.03, 2.8, 1.2, 0.2, k % 2 ? 0xf2c21c : 0xf2b20c, 0.2, 0, a); }
    for (let k = 0; k < 12; k++) { const a = k * 2.4, r = 0.4 + (k % 4) * 0.45; attBall(s, Math.cos(a) * r, 15 + Math.sin(a) * r, -0.8 + Math.sin(a) * r * 0.2, 0.25, 0x3a2410, 0.6); }
  } },
  // r66
  { name: "THE GIANT GOLDEN CROWN", draw(s) {
    s.box(0, 1, 0, 11, 2, 11, 0x8a1a3a); for (const [x, z] of [[-5.5, -5.5], [5.5, -5.5], [5.5, 5.5], [-5.5, 5.5]]) attBall(s, x, 0.6, z, 0.7, ATT_GOLD);
    s.lathe("attBand", [[1, 0], [1, 1]], 0, 2, 0, 4.6, 3.4, ATT_GOLD, 20); s.lathe("attBandIn", [[1, 1], [1, 0]], 0, 2, 0, 4.6, 3.4, ATT_GOLD, 20);
    s.cyl(0, 2.05, 0, 4.4, 0.06, 0x6a1a2a, 20);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; s.cone(Math.sin(a) * 4.3, 7.1, Math.cos(a) * 4.3, 0.9, 3.4, ATT_GOLD, 4, 0, a); attBall(s, Math.sin(a) * 4.3, 8.9, Math.cos(a) * 4.3, 0.45, 0xf8f4f0); attBall(s, Math.sin(a) * 4.62, 3.8, Math.cos(a) * 4.62, 0.55, [0xd8282a, 0x2a5ad8, 0x2ab85a][k % 3]); }
  } },
  // r67
  { name: "GIANT BLUE HERON", draw(s) {
    const g = 0x8a9aaa;
    s.cyl(0, 0.1, 0, 5, 0.2, 0x4a7ab0, 16);
    for (const k of [-0.6, 0.6]) s.cyl(0, 3.8, k, 0.18, 7.6, 0xd8b84a, 6);
    attLie(s, "attEgg", ATT_EGG, 2.8, 8.8, 0, 2.2, 6.4, g, Math.PI);
    s.boxR(-3.6, 9.2, 0, 3.4, 0.4, 1.4, shade(g, 0.8), 0, 0, 0.5);
    attChain(s, [[2.6, 10.4, 0, 0.6], [3.4, 12, 0, 0.5], [2.6, 13.6, 0, 0.45], [3.2, 15, 0, 0.55]], g);
    attBall(s, 3.4, 15.4, 0, 0.9, ATT_WHITE); s.boxR(5.2, 15.2, 0, 3, 0.35, 0.35, 0xe8b02a, 0, 0, -0.08);
    s.boxR(2.2, 16, 0, 2.2, 0.15, 0.15, ATT_BLACK, 0, 0, 0.3); attEye(s, 3.8, 15.7, -0.6, 0.18);
  } },
  // r68
  { name: "ROCKET PARK", draw(s) {
    s.box(0, 0.25, 0, 10, 0.5, 10, 0x8d9296);
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + Math.PI / 2; s.boxR(Math.sin(a) * 3, 2.8, Math.cos(a) * 3, 0.4, 4.4, 3, 0xd8342a, 0, a, 0); }
    s.lathe("attRocket", ATT_ROCKET, 0, 0.5, 0, 2.2, 17, 0xf2f2f2, 16);
    s.lathe("attPeak", ATT_PEAK, 0, 13.9, 0, 0.95, 3.6, 0xd8342a, 14);
    for (const y of [10, 12.5]) { s.cyl(0, y, -2.15, 0.8, 0.12, 0xc8ccd0, 12, Math.PI / 2); s.cyl(0, y, -2.22, 0.6, 0.06, 0x3a6ab0, 12, Math.PI / 2); }
    s.cyl(0, 4.5, -2.18, 0.4, 2.6, 0x1e1e22, 8, 0, 0); s.box(0, 6.8, -2.18, 1.6, 0.4, 0.05, 0x2a4a9a);
    for (const [x, z] of [[5, 3], [8, 3], [5, 6], [8, 6]]) s.box(x, 9, z, 0.3, 18, 0.3, 0xe8701a);
    for (let y = 2; y < 18; y += 3) { s.box(6.5, y, 3, 3, 0.25, 0.25, 0xe8701a); s.box(6.5, y, 6, 3, 0.25, 0.25, 0xe8701a); s.box(5, y, 4.5, 0.25, 0.25, 3, 0xe8701a); s.box(8, y, 4.5, 0.25, 0.25, 3, 0xe8701a); }
    s.box(3.6, 13, 2, 3, 0.3, 0.6, 0xe8701a);
  } },
  // r69
  { name: "ROBO THE GIANT TOY ROBOT", draw(s) {
    const m = 0xa8b0b8, d = 0x6a727a;
    attPlinth(s, 8, 6, 0.6, 0x8a8a84);
    for (const k of [-1.3, 1.3]) { s.box(k, 2.8, 0, 1.4, 4.4, 1.6, d); s.box(k, 0.95, -0.3, 1.8, 0.7, 2.4, m); }
    s.box(0, 7.6, 0, 5.4, 5, 3, m);
    s.box(0, 7.8, -1.52, 3.4, 2.6, 0.06, 0x3a3a42);
    for (const [x, y, c] of [[-1, 8.4, 0xe84a4a], [0, 8.4, 0xf2c200], [1, 8.4, 0x3ab84a], [-0.6, 7.2, 0x3a9ad8], [0.6, 7.2, 0xe84a4a]]) s.box(x, y, -1.56, 0.5, 0.5, 0.06, c);
    for (const k of [-1, 1]) { s.boxR(k * 3.4, 7.8, -0.4, 1, 4, 1, d, -0.4, 0, k * 0.15); s.box(k * 3.6, 5.6, -1.2, 0.5, 1, 1.2, m); }
    s.box(0, 10.4, 0, 1.2, 0.6, 1.2, d);
    s.box(0, 12.2, 0, 3.6, 3, 2.8, m);
    for (const k of [-0.8, 0.8]) s.cyl(k, 12.6, -1.42, 0.45, 0.1, 0xf2e030, 10, Math.PI / 2);
    s.box(0, 11.3, -1.42, 1.8, 0.35, 0.06, ATT_BLACK);
    s.cyl(0, 14.4, 0, 0.1, 1.4, d, 4); attBall(s, 0, 15.2, 0, 0.35, 0xe84a4a);
    s.box(0, 7.6, 2.1, 0.3, 0.3, 1.2, 0xc89a40); s.box(0, 7.6, 2.8, 0.25, 1.8, 0.4, 0xc89a40); s.box(0, 7.6, 2.8, 1.8, 0.25, 0.4, 0xc89a40);
  } },
  // r70
  { name: "OLIVER THE GIANT OWL", draw(s) {
    const b = 0x8a6a4a, l = 0xe8d8b8;
    s.cyl(0, 2, 0, 1.6, 4, ATT_DARKWOOD, 12); s.cyl(0, 4.02, 0, 1.55, 0.06, 0xb89a6a, 12);
    s.lathe("attEgg", ATT_EGG, 0, 4, 0, 3, 8.4, b, 14); attBall(s, 0, 7.2, -1.3, 2.1, l, 1.3);
    s.cyl(0, 10.2, -2.32, 2.4, 0.2, shade(l, 1.02), 16, Math.PI / 2 - 0.15);
    for (const k of [-1, 1]) { s.cyl(k * 1.1, 10.4, -2.48, 0.95, 0.12, 0xf2c21c, 14, Math.PI / 2 - 0.15); s.cyl(k * 1.1, 10.4, -2.58, 0.45, 0.1, ATT_BLACK, 10, Math.PI / 2 - 0.15); s.boxR(k * 1.6, 12.6, -0.4, 0.6, 1.6, 0.5, b, 0, 0, -k * 0.4); }
    s.lathe("attCone", ATT_CONE, 0, 8.6, -2.5, 0.35, 1, 0xe8a03a, 6);
    for (const k of [-1, 1]) attBall(s, k * 2.6, 7.2, 0, 1.4, shade(b, 0.8), 1.8);
    for (const k of [-0.6, 0.6]) attBall(s, k, 4.2, -2, 0.45, 0xe8a03a, 0.6);
  } },
  // r71
  { name: "OSCAR THE GIANT OCTOPUS", draw(s) {
    const c = 0xb05a9a, d = shade(c, 0.85);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2 + 0.2, ca = Math.cos(a), sa = Math.sin(a), b = a + (k % 2 ? 0.6 : -0.6);
      attChain(s, [[ca * 2, 2.6, sa * 2, 1.1], [ca * 4.4, 0.8, sa * 4.4, 0.85], [ca * 6.8, 0.6, sa * 6.8, 0.6], [ca * 7.8 + Math.cos(b) * 1.2, 1.6, sa * 7.8 + Math.sin(b) * 1.2, 0.45], [ca * 7.4 + Math.cos(b) * 1.8, 2.8, sa * 7.4 + Math.sin(b) * 1.8, 0.35]], d);
    }
    s.lathe("attEgg", ATT_EGG, 0, 1.6, 0, 3.4, 8.4, c, 16);
    for (const k of [-1.3, 1.3]) { attBall(s, k, 5.4, -2.9, 0.8, ATT_WHITE); attBall(s, k, 5.4, -3.6, 0.4, ATT_BLACK); }
    for (let k = 0; k < 6; k++) { const a = k * 1.05; attBall(s, Math.sin(a) * 2.6, 8 + (k % 2) * 1, Math.cos(a) * 2.6, 0.35, shade(c, 1.2), 0.5); }
  } },
  // r72
  { name: "THE GIANT SCORPION", draw(s) {
    const c = 0x8a5a2a, d = shade(c, 0.75);
    s.ico(0, 0, 0, 7, 0xc8a070, 0.12);
    attLie(s, "attSpindle", ATT_SPINDLE, -4, 1.8, 0, 1.8, 8, c);
    attChain(s, [[-3.6, 2, 0, 1.0], [-6, 3, 0, 0.9], [-7.4, 5.4, 0, 0.8], [-7, 8, 0, 0.75], [-5.2, 9.8, 0, 0.7], [-3.4, 9.6, 0, 0.6]], (i) => (i % 3 ? c : d));
    s.cone(-2.4, 8.8, 0, 0.45, 1.8, 0x3a2a1a, 6, 0, 0, Math.PI * 0.75);
    for (const k of [-1, 1]) {
      attChain(s, [[3.4, 2, k * 1.2, 0.5], [5.4, 2.6, k * 2.6, 0.5], [7, 2.6, k * 2, 0.55]], c);
      attBall(s, 8.2, 2.6, k * 1.8, 1, c); s.boxR(9.4, 2.8, k * 1.4, 1.8, 0.5, 0.5, c, 0, k * 0.4, 0); s.boxR(9.2, 2.4, k * 2.2, 1.6, 0.4, 0.5, d, 0, -k * 0.3, 0);
      for (let j = 0; j < 4; j++) { const x = 2 - j * 1.4; s.boxR(x, 1.4, k * 2.6, 0.35, 0.35, 2.6, d, k * -0.5, 0, 0); s.boxR(x, 0.6, k * 3.9, 0.35, 1.6, 0.35, d, k * 0.3, 0, 0); }
      attBall(s, 3.6, 2.9, k * 0.5, 0.25, ATT_BLACK);
    }
  } },
  // r73
  { name: "THE GIANT GRASSHOPPER", draw(s) {
    const g = 0x6aa83a, d = 0x3a7a2a;
    s.box(0, 0.3, 0, 13, 0.6, 5, 0x8a8a84);
    attLie(s, "attSpindle", ATT_SPINDLE, -6, 3.8, 0, 1.5, 11, g);
    attBall(s, 5, 4.6, 0, 1.5, g); s.box(6.2, 3.8, 0, 1.4, 1.8, 1.6, g);
    for (const k of [-1, 1]) {
      attEye(s, 5.6, 5.2, k * 1.1, 0.5);
      attBeam(s, -1, 4.2, k * 1.4, -3.4, 8.4, k * 1.8, 0.7, g); attBeam(s, -3.4, 8.4, k * 1.8, -5.8, 0.6, k * 2, 0.4, d);
      attBeam(s, 2.6, 3.4, k * 1.2, 3.8, 1.8, k * 2, 0.3, d); attBeam(s, 3.8, 1.8, k * 2, 4.2, 0.6, k * 2.2, 0.25, d);
      attBeam(s, 6, 5.8, k * 0.5, 9.4, 10, k * 2.4, 0.12, d);
    }
    s.boxR(-1, 4.9, 0, 9, 0.2, 2.2, d, 0, 0, 0.08);
  } },
  // r74
  { name: "WORLD'S TALLEST WINDMILL", draw(s) {
    const w = 0xc8ccd0;
    for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [2.4, 2.4], [-2.4, 2.4]]) attBeam(s, x, 0, z, x * 0.2, 16, z * 0.2, 0.3, w);
    for (let y = 3; y < 16; y += 3.2) { const r = 2.4 * (1 - y / 16 * 0.8); s.box(0, y, -r, 2 * r, 0.15, 0.15, w); s.box(0, y, r, 2 * r, 0.15, 0.15, w); s.box(-r, y, 0, 0.15, 0.15, 2 * r, w); s.box(r, y, 0, 0.15, 0.15, 2 * r, w); }
    s.box(0, 16.4, 0.4, 1.2, 1.2, 2, 0x8d9296); s.box(0, 16.4, 4.4, 0.2, 2.6, 4.4, 0xd8342a); s.box(0, 16.4, 2.6, 0.16, 0.2, 2.4, 0x8d9296);
    s.cyl(0, 16.4, -1, 0.5, 0.6, 0x8d9296, 8, Math.PI / 2);
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; s.boxR(Math.cos(a) * 3, 16.4 + Math.sin(a) * 3, -1.2 - k % 2 * 0.03, 4, 0.9, 0.06, k % 2 ? w : 0xe8e8e8, 0.35, 0, a); }
    attArc(s, 0, 16.4, -1.25, 4.9, 0, Math.PI * 2, 18, 0.15, 0.15, 0x8d9296);
    s.cyl(4, 1.2, 1, 1.6, 2.4, 0x8d9296, 14);
  } },
  // r75
  { name: "WORLD'S HOTTEST CHILI PEPPER", draw(s) {
    for (const k of [-1, 1]) s.box(k * 4.6, 6, 0, 0.6, 12, 0.6, ATT_WOOD);
    s.box(0, 12.2, 0, 10, 0.6, 0.8, ATT_WOOD);
    s.cyl(0, 11.4, 0, 0.12, 1.4, 0x5a5a5a, 4);
    s.cyl(0, 10.4, 0, 0.8, 1, 0x3a7a2a, 8); s.lathe("attDome", ATT_DOME, 0, 9.6, 0, 1.9, 1.0, 0x3a7a2a, 10); attLid(s, 0, 9.6, 0, 1.9, 0x3a7a2a, 10);
    attChain(s, [[0, 8.6, 0, 1.8], [0.4, 6, 0, 1.6], [0.6, 3.6, 0, 1.2], [0, 1.8, 0, 0.8], [-1.2, 1.0, 0, 0.45], [-2.0, 1.4, 0, 0.25]], 0xd8282a);
  } },
  // r76
  { name: "THE GIANT COFFEE POT", draw(s) {
    const b = 0x3a6ab0;
    s.lathe("attPot", ATT_POT, 0, 0, 0, 4, 10, b, 18);
    for (let k = 0; k < 30; k++) { const a = k * 2.4, y = 0.6 + (k % 10) * 0.7; s.box(Math.sin(a) * 3.62, y, Math.cos(a) * 3.62, 0.2, 0.2, 0.2, ATT_WHITE, a); }
    attBall(s, 0, 10.6, 0, 0.9, 0xbfe4ee);
    attBeam(s, 3.2, 2, 0, 6.2, 7.4, 0, 1, b); s.boxR(6.6, 7.8, 0, 1.2, 0.5, 1, b, 0, 0, -0.3);
    attArc(s, -4.2, 5, 0, 2.6, Math.PI / 2 + 0.2, Math.PI * 1.5 - 0.2, 6, 0.8, 0.9, ATT_BLACK);
    for (let k = 0; k < 4; k++) attBall(s, 0.6 + Math.sin(k * 1.4) * 0.6, 12 + k * 1.4, 0, 0.9 + k * 0.2, 0xf2f2f2);
  } },
  // r77
  { name: "WORLD'S LARGEST WAGON WHEEL", draw(s) {
    for (const k of [-1, 1]) s.box(k * 1.8, 1.2, 0, 1, 2.4, 1.8, ATT_STONE);
    attArc(s, 0, 7.2, 0, 6.6, 0, Math.PI * 2, 24, 0.5, 1.0, 0x3a3a3e);
    attArc(s, 0, 7.2, 0, 6.0, 0, Math.PI * 2, 24, 0.8, 0.9, ATT_WOOD);
    for (let k = 0; k < 7; k++) s.boxR(0, 7.2, 0, 0.45, 11.4, 0.5, shade(ATT_WOOD, 1.1), 0, 0, k / 7 * Math.PI);
    s.cyl(0, 7.2, 0, 1.2, 1.4, ATT_DARKWOOD, 12, Math.PI / 2); s.cyl(0, 7.2, 0, 0.5, 1.6, 0x3a3a3e, 8, Math.PI / 2);
  } },
  // r78
  { name: "THE BIG COVERED WAGON", draw(s) {
    s.box(0, 3, 0, 10, 2, 4, ATT_WOOD); s.box(0, 2, 0, 10.4, 0.3, 4.4, ATT_DARKWOOD);
    s.cyl(0, 4, 0, 2.3, 9.9, 0xf2eadc, 14, 0, Math.PI / 2);
    for (let k = 0; k < 5; k++) s.cyl(-4 + k * 2, 4, 0, 2.36, 0.2, 0x8a6a4a, 14, 0, Math.PI / 2);
    for (const x of [-3.4, 3.4]) for (const z of [-2.4, 2.4]) { s.cyl(x, 1.9, z, x < 0 ? 1.9 : 1.5, 0.3, 0x5a3a22, 14, Math.PI / 2); s.cyl(x, 1.9, z * 1.03, 0.4, 0.4, 0x2a2a2a, 8, Math.PI / 2); }
    s.boxR(6.8, 1.4, 0, 3.6, 0.3, 0.3, ATT_DARKWOOD, 0, 0, 0.25);
  } },
  // r79
  { name: "STELLA THE GIANT STARFISH", draw(s) {
    const m0 = s.mark();
    const o = 0xf08a3a;
    s.ico(0, 0, 0, 3, 0x8a8a84, 0.6);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; s.cone(Math.sin(a) * 2.6, 7 + Math.cos(a) * 2.6, 0, 1.4, 5.4, o, 6, Math.PI / 2 * 0, 0, -a); for (let j = 1; j < 4; j++) attBall(s, Math.sin(a) * j * 1.2, 7 + Math.cos(a) * j * 1.2, -0.75 + j * 0.12, 0.28, 0xf8c89a); }
    s.cyl(0, 7, 0, 1.6, 1.6, o, 10, Math.PI / 2); attBall(s, 0, 7, -0.85, 0.4, 0xf8c89a);
    s.scaleFrom(m0, 1.6, 0, s.dy, 0);
  } },
  // r80
  { name: "BIG JACK THE LUMBERJACK", draw(s) {
    const red = 0xc8282a, jeans = 0x2a4a7a, skin = 0xf2c8a0;
    attPlinth(s, 7, 5, 0.8, 0x8a8a84);
    for (const k of [-1.2, 1.2]) { s.box(k, 1.4, -0.4, 1.8, 1.2, 2.6, 0x2a1a12); s.box(k, 4.6, 0, 1.6, 5.2, 1.8, jeans); }
    s.box(0, 9.8, 0, 4.6, 5.4, 2.6, red);
    for (const y of [8, 10, 12]) s.box(0, y, -1.32, 4.62, 0.3, 0.06, 0x3a1010);
    for (const x of [-1.4, 0, 1.4]) s.box(x, 9.8, -1.33, 0.3, 5.42, 0.06, 0x3a1010);
    s.box(0, 7.3, 0, 4.7, 0.5, 2.7, 0x3a2a1a);
    s.box(0, 13.9, 0, 2.6, 2.8, 2.4, skin); s.box(0, 13.2, -1.0, 2.7, 1.8, 0.8, 0x6a3a1a);
    for (const k of [-0.6, 0.6]) attBall(s, k, 14.4, -1.25, 0.2, ATT_BLACK);
    s.box(0, 15.6, 0, 2.8, 0.9, 2.6, red); attBall(s, 0, 16.3, 0, 0.5, ATT_WHITE);
    s.boxR(-3, 10.4, -0.4, 1.2, 4.6, 1.2, red, 0, 0, -0.2); s.box(-3.4, 7.9, -0.4, 1, 1, 1, skin);
    s.boxR(2.8, 11.4, -0.8, 1.2, 4, 1.2, red, 0.6, 0, 0.3); s.box(2.6, 12.6, -2.4, 1, 1, 1, skin);
    attBeam(s, 2.6, 9, -2.4, 2.6, 17.4, -2.6, 0.4, 0xc8945a); s.box(2.6, 17.2, -3.6, 0.3, 1.6, 2.2, 0x9aa0a6);
  } },
  // r81
  { name: "WORLD'S BIGGEST STRAWBERRY", draw(s) {
    const r = 0xd8283a;
    s.lathe("attStrawberry", ATT_STRAWBERRY, 0, 0.2, 0, 4.2, 9, r, 16);
    for (let k = 0; k < 40; k++) { const t = 0.15 + (k % 8) / 8 * 0.7, a = k * 2.39, rad = 4.2 * attProfR(ATT_STRAWBERRY, t); s.box(Math.sin(a) * rad, 0.2 + t * 9, Math.cos(a) * rad, 0.3, 0.4, 0.3, 0xf2d24a, a); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; attBeam(s, 0, 9.3, 0, Math.sin(a) * 3.4, 8.7, Math.cos(a) * 3.4, 0.5, 0x4a9a3a); }
    s.cyl(0, 10, 0, 0.35, 1.6, 0x3a7a2a, 6);
  } },
  // r82
  { name: "THE GIANT WATERING CAN", draw(s) {
    const g = 0x4a9a6a;
    s.cyl(0, 3, 0, 3.2, 6, g, 16); s.cyl(0, 6.05, 0, 3.0, 0.1, shade(g, 0.8), 16);
    s.cyl(-0.8, 6.3, 0, 1.4, 0.5, shade(g, 0.9), 12);
    attArc(s, -0.8, 6.2, 0, 2.4, 0.2, Math.PI - 0.2, 7, 0.6, 0.7, g);
    attBeam(s, 2.6, 1.6, 0, 7.4, 6.6, 0, 0.9, g); s.cyl(7.8, 7, 0, 1.1, 0.6, shade(g, 1.2), 12, 0, -Math.PI / 4);
    for (let k = 0; k < 6; k++) attBall(s, 8.4 + k * 0.3, 5.4 - k * 0.9, -0.3 + (k % 2) * 0.6, 0.25, 0x8ac8f0);
    const C = [0xe84a4a, 0xf2c200, 0xf28ab0, 0xa85ad8];
    for (let k = 0; k < 12; k++) { const x = 6 + (k % 4) * 1.4, z = -2 + Math.floor(k / 4) * 1.6; s.cyl(x, 0.5, z, 0.08, 1, 0x4a8a2a, 4); attBall(s, x, 1.1, z, 0.45, C[k % 4]); }
  } },
  // r83
  { name: "NESSIE'S COUSIN", draw(s) {
    const c = 0x2a9a8a, f = 0xf2862a;
    s.cyl(0, 0.08, 2.5, 10, 0.16, 0x4a7ab0, 20);
    for (const [x0, R] of [[-8, 1.8], [-3.6, 2.2]] as const) { for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; attBall(s, x0 - Math.cos(a) * R, Math.sin(a) * R * 1.3, 0, 0.9, c); } s.cone(x0, R * 1.3 + 1, 0, 0.4, 1.2, f, 4); }
    attChain(s, [[1, 0, 0, 1.1], [2, 3, 0, 1.0], [3.4, 6, 0, 0.9], [5, 8.4, 0, 0.85], [6.6, 9.4, 0, 0.8]], c);
    s.box(7.8, 9.6, 0, 2.6, 1.4, 1.6, c); s.box(8.8, 9.05, 0, 1, 0.4, 1.4, shade(c, 0.8));   // (its jaw hangs 5 cm below the head's underside)
    for (const k of [-0.6, 0.6]) attEye(s, 7.6, 10.4, k, 0.3);
    for (let k = 0; k < 4; k++) s.cone(2.2 + k * 1.2, 4 + k * 1.6 + 0.9, 0, 0.35, 1.2, f, 4, 0, 0, -0.5);
  } },
  // r84
  { name: "THE GIANT PRAIRIE DOG", draw(s) {
    const m0 = s.mark();
    const c = 0xc8a070, l = 0xe8d0a8;
    s.ico(0, 0, 0, 4.4, 0x8a6a4a, 0.4);
    s.lathe("attEgg", ATT_EGG, 0, 0.8, 0, 2.4, 6.6, c, 14); attBall(s, 0, 3.8, -1.2, 1.6, l, 1.3);
    attBall(s, 0, 8.2, 0, 1.7, c); attBall(s, 0, 7.9, -1.4, 0.8, l); attBall(s, 0, 8.1, -2.1, 0.25, ATT_BLACK);
    for (const k of [-1, 1]) { attBall(s, k * 1.2, 9.4, 0.2, 0.4, c); attBall(s, k * 0.7, 8.8, -1.4, 0.24, ATT_BLACK); attChain(s, [[k * 1.6, 5.8, -0.6, 0.45], [k * 0.6, 5.2, -1.9, 0.4]], c); }
    s.ico(5, 0, 1.2, 1.6, 0x8a6a4a, 0.4); attBall(s, 5, 1.6, 1.2, 0.9, c, 1.2); attBall(s, 5, 3, 1.2, 0.7, c);
    s.scaleFrom(m0, 1.4, 0, s.dy, 0);
  } },
  // r85
  { name: "WORLD'S BIGGEST CHERRY PIE", draw(s) {
    const m0 = s.mark();
    for (const [x, z] of [[-5, -4], [5, -4], [5, 4], [-5, 4]]) s.box(x, 1.5, z, 0.6, 3, 0.6, ATT_WOOD);
    s.box(0, 3.2, 0, 12, 0.4, 10, 0xe8e0d8);
    for (let k = 0; k < 6; k++) s.box(-5 + k * 2, 3.23, 0, 1, 0.4, 10.04, 0xd8342a);
    s.lathe("attPieDish", [[0.85, 0], [1, 1]], 0, 3.4, 0, 4.8, 1.6, 0xc8c8c0, 18);
    s.cyl(0, 4.85, 0, 4.6, 0.2, 0xa8182a, 18);
    for (let k = -3; k <= 3; k++) { s.box(k * 1.25, 5.05, 0, 0.7, 0.3, 2 * Math.sqrt(Math.max(0, 4.6 ** 2 - (k * 1.25) ** 2)), 0xe0a858); s.box(0, 5.15, k * 1.25, 2 * Math.sqrt(Math.max(0, 4.6 ** 2 - (k * 1.25) ** 2)), 0.3, 0.7, 0xe0a858); }
    for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; attBall(s, Math.sin(a) * 4.7, 5.05, Math.cos(a) * 4.7, 0.45, 0xd89848, 0.7); }
    for (let k = 0; k < 3; k++) attBall(s, -1 + k, 6.6 + k * 1.2, 0, 0.6 + k * 0.15, 0xf2f2f2);
    s.scaleFrom(m0, 1.35, 0, s.dy, 0);
  } },
  // r86
  { name: "THE GREAT DIVING HELMET", draw(s) {
    attPlinth(s, 9, 9, 1, ATT_STONE);
    s.lathe("attCollar", [[1, 0], [0.85, 1]], 0, 1, 0, 4.4, 2.6, ATT_BRASS, 18); attLid(s, 0, 3.6, 0, 4.4 * 0.85, ATT_BRASS, 18, true);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; attBall(s, Math.sin(a) * 4.0, 3.2, Math.cos(a) * 4.0, 0.3, 0x8a6a2a); }
    s.lathe("attSph", ATT_SPH, 0, 3.4, 0, 3.6, 7.6, ATT_BRASS, 18);
    s.cyl(0, 7.4, -3.4, 1.7, 0.6, 0x8a6a2a, 14, Math.PI / 2); s.cyl(0, 7.4, -3.62, 1.4, 0.1, 0x2a3a4a, 14, Math.PI / 2);
    for (const k of [-1, 1]) { s.box(0, 7.4 + k * 0.5, -3.72, 2.4, 0.15, 0.1, 0x8a6a2a); s.box(k * 0.5, 7.4, -3.72, 0.15, 2.4, 0.1, 0x8a6a2a); }
    for (const k of [-1, 1]) { s.cyl(k * 3.3, 7.4, -0.6, 1.0, 0.6, 0x8a6a2a, 12, 0, Math.PI / 2 * k); s.cyl(k * 3.57, 7.4, -0.6, 0.8, 0.1, 0x2a3a4a, 12, 0, Math.PI / 2); }
    s.cyl(0, 10.9, 0.8, 0.6, 1.2, ATT_BRASS, 10, 0.5);
  } },
  // r87
  { name: "WORLD'S LARGEST UMBRELLA", draw(s) {
    const red = 0xd8342a;
    s.cyl(0, 0.06, 0, 4.4, 0.12, 0x4a7ab0, 16);
    const tilt = 0.18;
    s.cyl(-Math.sin(tilt) * 6, 6.5, 0, 0.25, 13, 0x2a2a2a, 6, 0, tilt);
    s.lathe("attUmb", [[1, 0], [0.75, 0.55], [0.4, 0.88], [0, 1]], -Math.sin(tilt) * 11.4, 11.2, 0, 7, 3, red, 8, 0, 0, tilt);
    s.lathe("attUmbIn", [[0, 1], [0.4, 0.88], [0.75, 0.55], [1, 0]], -Math.sin(tilt) * 11.4, 11.2, 0, 7, 3, shade(red, 0.8), 8, 0, 0, tilt);   // (the canopy's inside)
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2, x = Math.sin(a) * 6.9; s.cyl(-Math.sin(tilt) * 11.4 + x * Math.cos(tilt), 11.0 + x * Math.sin(tilt), Math.cos(a) * 6.9, 0.2, 0.5, ATT_WHITE, 6); }
    s.cyl(-Math.sin(tilt) * 14.6, 14.6, 0, 0.18, 1, 0x2a2a2a, 6, 0, tilt);
    attArc(s, 0.6, 1.4, 0, 0.9, Math.PI, Math.PI * 2, 6, 0.4, 0.4, 0x6a3a1a);
    for (let k = 0; k < 10; k++) s.box(-6 + (k * 3.7) % 12, 2 + (k * 1.9) % 7, -3 + (k % 3) * 2, 0.15, 0.6, 0.15, 0x8ac8f0);
  } },
  // r88
  { name: "WORLD'S LARGEST PENCIL", draw(s) {
    s.box(0, 0.6, 0, 6, 1.2, 6, 0xc8945a);
    s.cyl(0, 1.9, 0, 1.6, 1.4, 0xf28ab0, 12); s.cyl(0, 3.4, 0, 1.68, 1.6, 0xc8ccd0, 12);
    for (const y of [2.9, 3.9]) s.cyl(0, y, 0, 1.72, 0.2, 0x9aa0a6, 12);
    s.cyl(0, 10.2, 0, 1.7, 12, 0xf2c42a, 6);
    s.lathe("attPeak", ATT_PEAK, 0, 16.2, 0, 1.7, 3.2, 0xe8c89a, 6);
    s.lathe("attPeak", ATT_PEAK, 0, 18.86, 0, 0.55, 1.04, 0x2a2a2e, 6); attLid(s, 0, 18.86, 0, 0.55, 0x2a2a2e, 6);
    s.box(0, 10, -1.5, 0.08, 5, 0.06, 0x2a2a2e);
  } },
];
