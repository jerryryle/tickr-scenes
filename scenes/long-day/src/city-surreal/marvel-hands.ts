// The delivery across the town: the driver holds up a parcel, and somebody on a balcony more than two hundred metres away takes it.
//
// The one on the balcony is a giant, HANDS_K times the driver's size and HANDS_K times as far from the camera as the driver, at the moment that counts. From the camera's place then, HANDS_EYE,
// the two are of one size and their hands meet. Everything about the giant is therefore made in the **near frame**, as if they were a person who leans from a balcony beside the driver, and the frame is scaled
// about HANDS_EYE by HANDS_K. The parcel is scaled about the same point while the driver holds it up, so nothing in the picture moves then. Nothing may
// overlap it at that moment, because what was behind it is then in front of it: the giant's hand is drawn back, and the driver's hands are below it. The giant and their tower stand still from first to last, and the truck
// drives on past them. By the time the town is back they stand in the marvel's own street, behind the truck.
import * as THREE from "three@0.187.0";
import type { BodyPose } from "../character.ts";
import type { MarvelMaker } from "./marvel-show.ts";
import type { MvKey, MvStreetLook } from "./marvel-view-kit.ts";
import { handsCab, HANDS_ENDS, HANDS_LAG, HANDS_SECS, HANDS_T, handsAt, handsWay, handsX } from "./marvel-hands-way.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";
import { MV_INK, MV_LAMP_Y, MvSet, MvShades, MvTruckShade, mvClamp, mvDispose, mvFarHouse, mvFlat, mvHazed, mvHouse, mvInks, mvKeyed, mvLamp, mvLevel, mvMix, mvPerson, mvShadeMaterial, mvStreet, mvSun, mvThrough, mvTree } from "./marvel-view-kit.ts";
import { mvEase } from "./marvel-view-way.ts";
import { Character, DRIVER_LOOK, restPose } from "../character.ts";
import { shade } from "../colour.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { truckLayout } from "../truckspec.ts";

const handsVec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HANDS_K = 16;
const HANDS_EYE = [-5.5, 0.7, -1.4] as const;         // m: the camera from `take` to `grip`, as the parcel changes hands. The truck stands with its rear axle at x = 0
const HANDS_MEET = [8.6, 2.1, -1.75] as const;        // m: the parcel's middle at that moment
const HANDS_STAND = [8.75, -1.3] as const;            // m: where the driver stands, x and z
const HANDS_BOX = [0.42, 0.36, 0.46] as const, HANDS_GREEN = 0x7fb03a;   // m: the parcel, from front to back, its height, and across
const HANDS_PARK = [44, 200], HANDS_SQUARE = [204, 262];                 // m: the park on the left of the street, and the tower's square after it, by x
const HANDS_FOG = 3.2;                                                   // how many times as far as in the town one sees
const HANDS_FACE = handsVec(-0.3, 0, 0.95).normalize();                  // the way the giant faces: over the street, and a little to the camera
const HANDS_FEET = handsVec(...HANDS_MEET).addScaledVector(HANDS_FACE, -1.12).add(handsVec(0, -0.86, 0));   // in the near frame
const HANDS_FAR = HANDS_FEET.clone().sub(handsVec(...HANDS_EYE)).multiplyScalar(HANDS_K).add(handsVec(...HANDS_EYE));   // the giant's feet in the town

// ---- The town ----
// The set is in three parts along the street, by where the town's two junctions are once it is back. `S` gets what lies before the first of them, `F` what stands in the marvel's own street,
// and `O` and `b` what lies past the second.
const HANDS_SPLIT = HANDS_ENDS[1] - handsWay.length + MARVEL_MOUTH, HANDS_CUT = HANDS_ENDS[1] - MARVEL_MOUTH, HANDS_SEEN = 560;   // m: where the parts meet, and how far the houses go on
function* handsTown(S: MvSet, F: MvSet, O: MvSet, b: Batch): Generator<void, void, void> {
  const g = S.solid, [j0, j1] = HANDS_ENDS, split = HANDS_SPLIT, cut = HANDS_CUT, part = (x: number) => x < split ? S : x < cut ? F : O, on = (x: number) => part(x).solid, [p0, p1] = HANDS_PARK, [t0, t1] = HANDS_SQUARE, grass = mvLevel(MV_INK.grass), Y = CURB_H - 0.01; let n = 300;
  mvFlat(g, -200, -420, split, 420, -0.09, mvLevel(MV_INK.lot), 100); mvFlat(F.solid, split, -420, cut, 420, -0.09, mvLevel(MV_INK.lot), 100); mvFlat(O.solid, cut, -420, 900, 420, -0.09, mvLevel(MV_INK.lot), 100);
  // The park and the tower's square, with a path across the one.
  S.flags.push([p0, -112, p0 + 3, -9, Y]); F.flags.push([p1 - 1, -112, t1 + 2, -9, Y]); mvFlat(g, p0 + 3, -112, split, -9, Y, grass, 30); mvFlat(F.solid, split, -112, p1 - 1, -9, Y, grass, 30);
  for (let i = 0; i < 20; i++) { const P = (t: number) => [p0 + 10 + t * 136, -20 - 74 * t + 13 * Math.sin(t * 6)], [a, c] = P(i / 20), [d, e] = P((i + 1) / 20); on(a).boxR((a + d) / 2, Y + 0.02, (c + e) / 2, Math.hypot(d - a, e - c) + 0.5, 0.04, 2.6, MV_INK.flag, 0, -Math.atan2(e - c, d - a), 0); }
  for (let i = 0; i < 20; i++) { const x = p0 + 11 + hash2(i, 1) * 134; mvTree(on(x), x, Y, -34 - 72 * hash2(i, 2), 5.5 + 2 * hash2(i, 4), 0.3, 8); }
  yield;
  // The street's left side past the second junction, and plain houses to the horizon.
  for (let x = j1 + MARVEL_MOUTH; x < HANDS_SEEN; x += 6.7) mvHouse(b, ["backrow", "rwupborwpu"[Math.floor(hash2(++n, 7) * 10)], hash2(n, 9) < 0.3 ? 3 : 2, 6.7], x + 3.35, -9.4, 0, 1, n);
  for (const s of [-1, 1]) for (let q = 0; q < 5; q++) { yield; for (let x = -60; x < HANDS_SEEN; x += 13.4) {
    const z = s * (s > 0 || x > t1 ? 80 : 122) + s * q * 28; if ((x + 660) % 74 < 10 || (x > j1 && s > 0 && q > 3)) continue; mvFarHouse(on(x + 13.3), x + 6.7, -0.05, z, "rwupborwpu"[Math.floor(hash2(++n, 7) * 10)], hash2(n, 9) < 0.3 ? 3 : 2, 13.3, false, n);
  } }
  yield;
  // Trees and lamps that leave the view of the balcony and the truck's own place clear, and a lamp by the driver.
  for (let x = j0 + 19, i = 0; x < j1 - 12; x += 10, i++) for (const s of [-1, 1]) { if (s < 0 ? x > -36 && x < t1 + 8 : x > -14 && x < 16) continue; if ((i + (s > 0 ? 1 : 0)) % 2) { mvLamp(on(x), x, CURB_H, s * 6.75); part(x).lamps.push(x, CURB_H + MV_LAMP_Y, s * 6.75); } else mvTree(on(x), x, CURB_H, s * 6.75, 7); }
  mvLamp(g, 12, CURB_H, -6.75); S.lamps.push(12, CURB_H + MV_LAMP_Y, -6.75);
  [[-26, 7.8], [-24.9, 8.2], [22, 7.7], [31, 8.1], [58, 7.9], [57, -8.3], [59, -8.6], [84, -8.4], [90, 8], [92, 7.6], [150, -8.4], [-40, -8], [31, -8.2], [205, 8], [214, -10]].forEach(([x, z], i) => { const o = new Batch(); mvPerson(o, [0x2f333a, 0x5a4a3f, 0x3a3340, 0x494d3f][i % 4]); on(x).stamp(o.take(), x, CURB_H, z, (i % 2 ? 1 : -1) * Math.PI / 2 + hash2(i, 5) * 0.6); });
}
// The tower is an ordinary tall house of fifteen storeys, whose windows are of the common size. The balcony and the door behind it are the giant's size.
function handsTower(S: MvSet) {
  const b = S.solid, f = HANDS_FAR, K = HANDS_K, [x0, x1, z0, z1, H] = [f.x - 10, f.x + 10, f.z - 26, f.z - 7.5, 54], wall = 0x9b7a6c, trim = 0xcfc7b5, glass = 0x43494f, F = 3.5, iron = 0x2f3337;
  b.span(x0, 0, z0, x1, H, z1, wall); b.span(x0 - 0.25, 0, z0 - 0.25, x1 + 0.25, 4.4, z1 + 0.25, 0xb3ab9a);
  for (const y of [4.4, 14.9, 32.4, 46.4]) b.span(x0 - 0.45, y, z0 - 0.45, x1 + 0.45, y + 0.5, z1 + 0.45, trim); b.span(x0 - 1.1, H - 0.6, z0 - 1.1, x1 + 1.1, H + 0.5, z1 + 1.1, trim);
  for (let i = 0; i < 6; i++) { const e = 0.4 + i * 0.9; b.span(x0 + e, H + 0.5 + i * 1.3, z0 + e, x1 - e, H + 1.8 + i * 1.3, z1 - e, mvLevel(i % 2 ? 0x4b5057 : 0x43484f)); } for (const [x, z] of [[x0 + 4, z0 + 3], [x1 - 4, z0 + 3], [x0 + 4, z1 - 4]]) { b.box(x, H + 7, z, 1.4, 6, 2.6, shade(wall, 0.85)); b.box(x, H + 10, z, 1.7, 0.4, 2.9, trim); }
  // Its windows, on the faces that look up and down the street (-x and +x) and at it (+z), but for the giant's door. After dark some of them are lit, and those are drawn with the houses' material, which is the one that glows.
  const half = 7.6, top = f.y + 2.15 * K, pane = (on: boolean, mask: number, x: number, y: number, z: number, w: number, d: number) => { const q = on ? S.facade : b; if (on) q.aux.set(0, 0, -2); q.boxFaces(mask, x, y, z, w, 1.9, d, glass); q.aux.set(0, 0, -1); };
  for (let y = 5.4, i = 0; y + F < H; y += F, i++) for (let j = 0; j < 6; j++) {
    const z = z0 + (z1 - z0) * (j + 0.5) / 6, x = x0 + (x1 - x0) * (j + 0.5) / 6;
    b.boxFaces(2, x0 - 0.02, y + 1.6, z, 0.1, 2.2, 1.55, trim); pane(hash2(i, j + 3) < 0.4, 2, x0 - 0.06, y + 1.6, z, 0.1, 1.2); b.box(x0 - 0.1, y + 0.5, z, 0.3, 0.14, 1.7, trim); b.boxFaces(2, x0 - 0.1, y + 1.65, z, 0.06, 0.1, 1.2, trim);
    b.boxFaces(1, x1 + 0.02, y + 1.6, z, 0.1, 2.2, 1.55, trim); pane(hash2(i, j + 43) < 0.4, 1, x1 + 0.06, y + 1.6, z, 0.1, 1.2);
    if (Math.abs(x - f.x) < half + 1.4 && y + 3 > f.y && y < top + 1) continue; b.boxFaces(16, x, y + 1.6, z1 + 0.02, 1.55, 2.2, 0.1, trim); pane(hash2(i, j + 23) < 0.4, 16, x, y + 1.6, z1 + 0.06, 1.2, 0.1);
  }
  b.span(f.x - half - 1, f.y - 0.5, z1, f.x + half + 1, top + 1.2, z1 + 0.5, trim); b.span(f.x - half, f.y, z1, f.x + half, top, z1 + 0.56, 0x2c2a28);
  // The balcony: its floor, its two brackets and its railing, all in the near frame's metres times HANDS_K.
  const out = f.z + 0.5 * K, wide = 0.68 * K, y = f.y, rail = y + 0.84 * K, r = 0.28; b.span(f.x - wide - 0.8, y - 1.5, z1, f.x + wide + 0.8, y, out + 0.8, trim); b.span(f.x - wide, y - 2.4, z1, f.x + wide, y - 1.5, out, shade(trim, 0.82));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.span(f.x + s * wide * 0.66 - 0.9, y - 2.4 - (5 - i) * 1.3, z1, f.x + s * wide * 0.66 + 0.9, y - 2.4 - (4 - i) * 1.3, z1 + (out - z1) * (0.2 + 0.17 * i), shade(trim, 0.9));
  b.span(f.x - wide - 0.5, rail - 0.6, out - 0.5, f.x + wide + 0.5, rail, out + 0.5, iron); b.span(f.x - wide, y + 1.2, out - 0.2, f.x + wide, y + 1.6, out + 0.2, iron); for (let i = 0; i <= 10; i++) b.box(f.x - wide + 2 * wide * i / 10, (y + rail) / 2, out, 2 * r, rail - y, 2 * r, iron);
  for (const s of [-1, 1]) { const x = f.x + s * wide; b.span(x - 0.5, rail - 0.6, z1, x + 0.5, rail, out, iron); b.span(x - 0.2, y + 1.2, z1, x + 0.2, y + 1.6, out, iron); const m = Math.round((out - z1) / 2.2); for (let i = 1; i < m; i++) b.box(x, (y + rail) / 2, z1 + (out - z1) * i / m, 2 * r, rail - y, 2 * r, iron); }
}

// ---- The people ----
// A material like `from` that is lit by `glow` besides. The driver, the giant and the parcel wear it, so that all three have the same warm light at night, however far each is from a lamp.
function handsLit(from: THREE.Material, glow: { value: number }): THREE.Material {
  const m = from.clone();
  m.onBeforeCompile = (sh, r) => { from.onBeforeCompile(sh, r); sh.uniforms.uHandsGlow = glow; sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uHandsGlow;").replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * vec3(1.0, 0.8, 0.52) * uHandsGlow * (0.65 + 0.35 * normal.y);\n#include <opaque_fragment>"); };
  m.customProgramCacheKey = () => from.customProgramCacheKey() + "|hands"; return m;
}
const HANDS_UP = handsVec(0, 1, 0), handsBasis = new THREE.Matrix4();
const handsPlace = (o: THREE.Object3D, at: THREE.Vector3, face: THREE.Vector3) => { o.position.copy(at); o.quaternion.setFromRotationMatrix(handsBasis.makeBasis(face, HANDS_UP, handsVec().crossVectors(face, HANDS_UP))); };
// A walk over level ground through points [x, z]: its length, the place `a` metres along it and `lat` to the right, on past either end in a straight line, and its direction there.
interface HandsWalk { len: number; at(a: number, lat?: number): THREE.Vector3; dir(a: number): THREE.Vector3 }
function handsWalk(points: readonly (readonly [number, number])[]): HandsWalk {
  const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => handsVec(x, 0, z)), false, "centripetal"); c.arcLengthDivisions = 400; const len = c.getLength(), dir = (a: number) => c.getTangentAt(mvClamp(a / len));
  return { len, dir, at(a, lat = 0) { const T = dir(a); return c.getPointAt(mvClamp(a / len)).addScaledVector(T, a - mvClamp(a, 0, len)).add(handsVec(-T.z * lat, 0, T.x * lat)); } };
}
// How far along a walk of `len` m that lasts `T` s the walker is at `t`: an even pace, eased over the first `e0` and the last `e1` seconds.
function handsWalked(t: number, len: number, T: number, e0: number, e1: number): number { const v = len / (T - e0 / 2 - e1 / 2), q = mvClamp(t, 0, T); return q < e0 ? v * q * q / (2 * e0) : q > T - e1 ? len - v * (T - q) * (T - q) / (2 * e1) : v * (q - e0 / 2); }
// The walker at `a`. Two steps cover HANDS_STRIDE m, and each foot stands still on its own print for HANDS_PRINT of that and swings to the next. `still` (0 to 1) brings the feet in under the body, to stand.
const HANDS_STRIDE = 1.3, HANDS_PRINT = 0.58;
function handsStroll(D: Character, P: BodyPose, way: HandsWalk, a: number, still: number): THREE.Vector3 {
  const at = way.at(a), s = Math.sin(a / HANDS_STRIDE * Math.PI * 2), k = 1 - still, h = HANDS_PRINT / 2;
  Object.assign(P, restPose(), { drop: 0.03 + 0.045 * s * s * k, bend: -0.04 * k, shLP: -0.4 * s * k, shRP: 0.4 * s * k, elL: 0.3, elR: 0.3 }); handsPlace(D.root, at, way.dir(a)); D.apply(P); D.root.updateWorldMatrix(true, true);
  for (const [side, o, lat] of [["L", 0, -0.1], ["R", 0.5, 0.1]] as const) {
    const n = a / HANDS_STRIDE - o, j = Math.round(n), u = n - j, print = (i: number) => way.at((i + o) * HANDS_STRIDE, lat); let foot = print(j), lift = 0;
    if (Math.abs(u) > h) { const v = (u > 0 ? u - h : u + 1 - h) / (1 - 2 * h), i = u > 0 ? j : j - 1; foot = print(i).lerp(print(i + 1), v * v * (3 - 2 * v)); lift = Math.sin(Math.PI * v); }
    foot.lerp(way.at(a, lat), still); foot.y += 0.11 * lift * k; D.step(side, D.root.parent!.localToWorld(foot), P);
  }
  D.apply(P); return at;
}
// Somebody who stands at `at` and faces the way `face`, with their feet `spread` to each side and their hips `over` m ahead of them.
function handsStand(C: Character, P: BodyPose, at: THREE.Vector3, face: THREE.Vector3, set: Partial<BodyPose>, spread = 0.1, over = 0) {
  Object.assign(P, restPose(), set); P.drop += 0.03; handsPlace(C.root, at.clone().addScaledVector(face, over), face); C.apply(P); C.root.updateWorldMatrix(true, true);
  for (const [e, l] of [["L", -spread], ["R", spread]] as const) C.step(e, C.root.parent!.localToWorld(at.clone().addScaledVector(handsVec(-face.z, 0, face.x), l)), P); C.apply(P); C.root.updateMatrixWorld(true);
}
const handsTurn = (a: THREE.Vector3, c: THREE.Vector3, k: number) => { const y = Math.atan2(-a.z, a.x), d = Math.atan2(-c.z, c.x) - y, q = y + Math.atan2(Math.sin(d), Math.cos(d)) * k; return handsVec(Math.cos(q), 0, -Math.sin(q)); };
const HANDS_LOOKS = handsVec(-0.2, 0, -0.98).normalize();   // the way the driver faces as they hold the parcel up

// ---- The camera ----
// Down past the truck as it draws in, to the driver's side, with a slow push in as the parcel is held up, and up and back over the roofs as the driver walks back. Its places and the points it looks at have their x from the truck's rear axle.
const HANDS_AIM = [8.6, 1.56, -1.35] as const, HANDS_LENS = 14.2;
const HANDS_TAKE: readonly MvKey[] = [
  { t: -2, off: [-26, 13, 2.4], at: [30, 6, 0], fov: 40 }, { t: 1.6, off: [-26, 13, 2.4], at: [30, 6, 0], fov: 40 }, { t: 7.4, off: [-8, 1.5, -1.9], at: [9, 1.9, -0.6], fov: 24 }, { t: 9.1, off: [-5.75, 0.72, -1.42], at: HANDS_AIM, fov: HANDS_LENS },
  { t: HANDS_T.take, off: HANDS_EYE, at: HANDS_AIM, fov: HANDS_LENS }, { t: HANDS_T.grip, off: HANDS_EYE, at: HANDS_AIM, fov: HANDS_LENS }, { t: 11.2, off: [-5.4, 0.8, -1.42], at: HANDS_AIM, fov: HANDS_LENS + 0.6 }, { t: 13.6, off: [-10, 5.2, -1.6], at: [16, 5, -2], fov: 33 }, { t: 15.5, off: [-19, 12, -1.4], at: [22, 4.4, -1.2], fov: 42 },
  { t: 17.8, off: [-26, 13, 3], at: [24, 4, 2], fov: 43 }, { t: 23, off: [-26, 12, 3], at: [34, 6, -1], fov: 43 },
  // (Low behind the truck, looking up at the giant as the truck comes to the tower and passes below them, and then on after the truck. It keeps to the middle of the road, clear of the trees.)
  { t: 30, off: [-32, 4, -1.5], at: [20, 16, -8], fov: 46 }, { t: 33.5, off: [-41, 3, -2], at: [2, 15, -8], fov: 52 }, { t: 35.2, off: [-40, 3.6, -2], at: [3, 13, -7], fov: 52 }, { t: 40, off: [-26, 13, 3], at: [24, 4, 2], fov: 46 }, { t: 60, off: [-26, 13, 3], at: [24, 4, 2], fov: 46 },
];

export const marvelHands: MarvelMaker = function* (mats, seed) {
  const root = new THREE.Group(), set = new THREE.Group(), inks = mvInks(mats), dark = mvShadeMaterial(), [j0, j1] = HANDS_ENDS, T = HANDS_T, glow = { value: 0 }, haze = { value: 1 }; root.add(set);
  const S = new MvSet(), F = new MvSet(), O = new MvSet(), rows = new Batch(), before = new THREE.Group(), beyond = new THREE.Group(); set.add(before, beyond); yield* handsTown(S, F, O, rows); yield; handsTower(F); beyond.add(yield* O.meshes(inks, dark), rows.build(inks.facade)!); yield; before.add(yield* S.meshes(inks, dark)); set.add(yield* F.meshes(inks, dark)); yield;
  // The street: with houses on both sides as far as the park, on its right beside the park and the square, on both sides again to the second junction, and on to the horizon beyond it.
  const row = function* (to: THREE.Group, x0: number, x1: number, n: number, ends: MvStreetLook["ends"], sides: MvStreetLook["sides"]) { const q = new MvSet(); yield* mvStreet(q, x0, x1, seed + n, { ends, back: true, sides, plant: [0, 0] }); to.add(yield* q.meshes(inks, dark)); }, past = HANDS_SQUARE[1] + 2;
  yield* row(before, j0 + MARVEL_MOUTH, HANDS_PARK[0], 0, ["street", "gap"], [-1, 1]); yield;
  yield* row(before, HANDS_PARK[0], HANDS_SPLIT, 5, ["gap", "party"], [1]); yield;
  yield* row(set, HANDS_SPLIT, past, 11, ["party", "party"], [1]); yield;
  yield* row(set, past, HANDS_CUT, 17, ["party", "street"], [-1, 1]); yield;
  yield* row(beyond, j1 + MARVEL_MOUTH, HANDS_SEEN, 23, ["street", "party"], [1]); const cross = new MvSet(); mvFlat(cross.solid, HANDS_CUT, -60, j1 + MARVEL_MOUTH, 60, 0, MV_INK.road); beyond.add(yield* cross.meshes(inks, dark)); yield;
  // The two people. The giant is posed in the near frame, which `far` scales.
  const lit = handsLit(mats.solid, glow), eye0 = handsVec(...HANDS_EYE), meet = handsVec(...HANDS_MEET), D = new Character(lit, DRIVER_LOOK), P = restPose(), Q = restPose(), far = new THREE.Group(); set.add(D.root, far); far.scale.setScalar(HANDS_K); far.position.copy(eye0).multiplyScalar(1 - HANDS_K);
  const G = new Character(lit, { ...DRIVER_LOOK, gloves: 0xc9a58a, skin: 0xc9a58a }, false, { shirt: 0xe8e2d4, waistcoat: 0x4a4e55, neck: 0x5e2a27, trousers: 0x3b3a3d, boots: 0x1d1c1e, hat: 0x22242a, bowler: true, jacket: 0x7d3b34 }); G.period = true; far.add(G.root);
  // The parcel. It hangs in `held`, which is scaled about the camera's place as it changes hands. Its haze goes on from the near distance to the far one.
  const held = new THREE.Group(), parcel = new THREE.Group(), pb = new Batch(), [pl, ph, pw] = HANDS_BOX, paper = mvHazed(lit, haze), string = 0xf4f1e6; pb.box(0, 0, 0, pl, ph, pw, HANDS_GREEN); for (const [l, h, w] of [[pl + 0.01, ph + 0.01, 0.07], [0.07, ph + 0.01, pw + 0.01]]) pb.box(0, 0, 0, l, h, w, string); for (const s of [-1, 1]) pb.boxR(0, ph / 2 + 0.03, s * 0.07, 0.06, 0.05, 0.14, string, s * 0.35, 0, 0);
  parcel.add(pb.build(paper)!); held.add(parcel); set.add(held);
  const under = new MvTruckShade(), mine = new MvShades(); mine.cast([[0.2, 0], [0.24, 1.4], [0.13, 1.8]].flatMap(([w, y]) => [-1, 1].flatMap((s) => [[0, y, s * w], [s * 0.12, y, 0]])), 0.012); const foot = mine.build(dark)!; set.add(under.mesh, foot);
  const L = truckLayout("box16"), door = L.doorX, by = MARVEL_LANE + L.doorZ, [sx, sz] = HANDS_STAND, cab = [door + 0.25, by] as const, come = handsWalk([cab, [door + 1.4, by - 0.9], [sx - 1.6, sz + 0.75], [sx, sz]]), away = handsWalk([[sx, sz], [sx - 1.5, sz + 0.9], [door + 1.5, by - 0.75], cab]);
  const FQ = new THREE.Quaternion().setFromAxisAngle(HANDS_UP, Math.atan2(-HANDS_LOOKS.z, HANDS_LOOKS.x)), GQ = new THREE.Quaternion().setFromAxisAngle(HANDS_UP, Math.atan2(-HANDS_FACE.z, HANDS_FACE.x) + Math.PI); yield;

  const whole = 2.4, end = HANDS_SECS - 2, arrived = (t: number) => t >= end, weight = (t: number) => mvEase(t, 0, whole) * (1 - mvEase(t, end, HANDS_SECS));
  // The driver at `c` on the scene's clock: out with the parcel, to the place, the parcel up, and back with empty hands. Returns where they stand.
  const driver = (c: number, high: number): THREE.Vector3 => {
    if (c < T.there) return handsStroll(D, P, come, handsWalked(c - T.out, come.len, T.there - T.out, 0, 0.5), mvEase(c, T.there - 0.4, T.there));
    if (c >= T.back) return handsStroll(D, P, away, handsWalked(c - T.back, away.len, T.in - T.back, 0.4, 0.2), 1 - mvEase(c, T.back, T.back + 0.35));
    const at = handsVec(sx, 0, sz); handsStand(D, P, at, handsTurn(handsTurn(come.dir(come.len), HANDS_LOOKS, mvEase(c, T.there - 0.05, T.there + 0.5)), away.dir(0), mvEase(c, T.grip + 0.7, T.back + 0.1)), { bend: 0.06 * high, headP: 0.3 * high, drop: -0.05 * high }); return at;
  };
  return {
    way: handsWay, root,
    truck(t, truck) { const cab = handsCab(t); truck.cabDoor = cab.door; return cab.out; },
    frame(t, truck, _eye, sky) {
      const c = t - HANDS_LAG; set.position.x = handsAt(t); set.updateWorldMatrix(true, true); dark.opacity = mvMix(0.38, 0.1, sky.night); under.put(truck, handsAt(t), dark.opacity * weight(t)); glow.value = 0.8 * sky.night;
      before.visible = beyond.visible = !arrived(t);
      const mineNow = c < T.take, up = mvEase(c, T.lift, T.up), done = mvEase(c, T.grip + 0.1, T.grip + 1); D.root.visible = foot.visible = c > T.out && c < T.in; held.visible = c > T.out;
      if (D.root.visible) foot.position.copy(driver(c, up * (1 - done)));
      // The giant: they lean out with an arm held down. As the driver comes they look up at them and draw the hand back a little. Once the parcel is up they bring the hand round to the side of it that the
      // camera sees, stand up with it in both hands, and look down after the truck as it drives by.
      const look = mvEase(c, T.go + 1, T.go + 4), dx = handsX(c) + 2 - HANDS_FAR.x, dz = MARVEL_LANE - HANDS_FAR.z, down = Math.min(0.6, Math.atan2(HANDS_FAR.y + 1.6 * HANDS_K, Math.hypot(dx, dz)));
      const turn = Math.max(-1.1, Math.min(1.1, Math.atan2(HANDS_FACE.z * dx - HANDS_FACE.x * dz, HANDS_FACE.x * dx + HANDS_FACE.z * dz)));
      const sees = mvEase(c, T.out + 0.9, T.out + 2), drawn = mvEase(c, T.out + 1.2, T.there - 0.1), round = mvEase(c, T.grip - 0.75, T.grip - 0.25), hold = mvEase(c, T.grip - 0.6, T.grip);
      const got = mvEase(c, T.grip + 0.1, T.grip + 1.75), sway = 0.02 * Math.sin(c * 1.3) * (1 - mvEase(c, T.take - 1.5, T.take - 0.5)); handsStand(G, Q, HANDS_FEET, HANDS_FACE, { bend: -1.02 * (1 - got) - 0.06 - 0.1 * look + sway, headP: mvMix(mvMix(-0.05 + 0.6 * sees, -0.2, got), -down, look), headY: turn * look, drop: 0.02 }, 0.13, 0.17 * hold * (1 - got));
      const chest = HANDS_FEET.clone().addScaledVector(HANDS_FACE, 0.4).add(handsVec(0, 1.2, 0)), near = meet.clone().lerp(chest, got); near.y += 0.12 * Math.sin(Math.PI * got);
      // The parcel, in the driver's hands and then in the giant's.
      if (mineNow) { D.root.updateMatrix(); parcel.position.set(0.42, 1.1 - P.drop, 0).applyMatrix4(D.root.matrix).lerp(meet, up); parcel.quaternion.copy(D.root.quaternion).slerp(FQ, up); } else { parcel.position.copy(near); parcel.quaternion.copy(FQ).slerp(GQ, got); }
      held.scale.setScalar(mineNow ? 1 : HANDS_K); held.position.copy(eye0).multiplyScalar(mineNow ? 0 : 1 - HANDS_K); haze.value = mineNow ? 1 : mvMix(HANDS_K, 1, mvEase(c, T.take, T.take + 1.2));
      const w = D.root.visible ? 1 - mvEase(c, T.grip + 0.05, T.grip + 0.85) : 0;
      if (w > 0) { const q = mineNow ? parcel.position : meet, a = handsVec(1, 0, 0).applyQuaternion(D.root.quaternion), side = handsVec(-a.z, 0, a.x); for (const [e, l] of [["L", -1], ["R", 1]] as const) D.reach(e, set.localToWorld(q.clone().addScaledVector(side, l * mvMix(pw / 2 + 0.03, 0.13, up)).addScaledVector(a, -0.06).add(handsVec(0, mvMix(-0.1, -ph / 2 - 0.07, up), 0))), w); }
      const side = handsVec(-HANDS_FACE.z, 0, HANDS_FACE.x), grip = near.clone().addScaledVector(HANDS_FACE, -0.16 - 0.32 * drawn * (1 - hold) + 0.2 * hold).add(handsVec(0, 0.1 - 0.04 * hold, 0)).addScaledVector(side, mvMix(0.15, pw / 2 + 0.09, round)), rail = HANDS_FEET.clone().addScaledVector(HANDS_FACE, 0.36).addScaledVector(side, -0.34).add(handsVec(0, 0.9, 0));
      G.reach("R", far.localToWorld(grip)); G.reach("L", far.localToWorld(rail.lerp(near.clone().addScaledVector(side, -pw / 2 - 0.02).add(handsVec(0, -0.08, 0)), mvEase(c, T.grip + 0.05, T.grip + 1.05))));
    },
    town: (t) => ({ shown: t < whole || arrived(t), past: arrived(t), lays: true }),
    camera(t, k) {
      const c = t - HANDS_LAG, x = handsX(c) + handsAt(t), w = weight(t); mvKeyed(HANDS_TAKE, c, "off", k.eye); mvKeyed(HANDS_TAKE, c, "at", k.aim); k.eye.x += x; k.aim.x += x; k.fov = mvThrough(HANDS_TAKE, c, (q) => q.fov);
      // (The tower comes out of the haze as the town is left behind. The haze is back to the town's own, with the tower behind the camera, before the town returns.)
      k.fog = Math.exp(Math.log(HANDS_FOG) * mvEase(t, whole, whole + 1.6) * (1 - mvEase(t, end - 5, end))); mvSun(k, w); return w;
    },
    dispose() { mvDispose(root, [inks, dark, under.material, lit, paper]); },
  };
};
