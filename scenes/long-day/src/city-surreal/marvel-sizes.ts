// The square of the wrong sizes: a calm square with a row of houses all alike at its back, which is really drawn out to one side, so that its left end is six times as far away and as large as its right end.
//
// It is built as it seems, level and square, and the vertex shader draws it out from the **eye** (marvel-sizes-way.ts). Until the camera stands at the eye the square is drawn as it seems, among ordinary streets,
// and from then on it is drawn out. From the eye the two look the same, so nothing shows of that moment. The truck is out of sight just then, in the street to the left.
// The truck and the people are not drawn out. They keep their real sizes on the real slope, so beside the houses they seem q times as large as they should be.
import * as THREE from "three@0.187.0";
import type { MarvelMaker } from "./marvel-show.ts";
import type { MvHouse, MvKey } from "./marvel-view-kit.ts";
import { SIZES_AT, SIZES_CLOCK, SIZES_EYE, SIZES_LANE, SIZES_PULL, SIZES_THERE, SIZES_TOP, sizesAcross, sizesGround, sizesOn, sizesWay, sizesYaw } from "./marvel-sizes-way.ts";
import { MARVEL_LANE, MARVEL_MOUTH } from "./marvels.ts";
import { MV_INK, MV_LAMP_Y, MvPeople, MvSet, mvClamp, mvDispose, mvFlat, mvHouse, mvInks, mvKeyed, mvLamp, mvLevel, mvMix, mvPaved, mvShadeMaterial, mvStreet, mvSun, mvThrough, mvTree } from "./marvel-view-kit.ts";
import { mvEase } from "./marvel-view-way.ts";
import { drawRoad } from "./marvel-street.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";

const SIZES_BACK = 32, SIZES_Z0 = -19.2, SIZES_W = 6.4, SIZES_N = 6, SIZES_ROAD = [20.5, 28] as const;   // m, as they seem: the line of the row's fronts, where it begins, a house's width, how many there are, and the road across the square
const SIZES_YAW = sizesYaw(SIZES_LANE), SIZES_COS = Math.cos(SIZES_YAW), SIZES_SIN = Math.sin(SIZES_YAW);
// Before the square is drawn out, the truck's street comes to it at the same heading: its middle would meet the road across at SIZES_MEET, `SIZES_IN` along the street, and it ends SIZES_SHORT before that.
const SIZES_IN = 106, SIZES_SHORT = 36, SIZES_MEET = [SIZES_LANE - MARVEL_LANE * SIZES_SIN, -SIZES_LANE - MARVEL_LANE * SIZES_COS] as const;
const SIZES_OUT = [62, sizesWay.length - SIZES_AT] as const;   // where the ordinary street beyond begins and ends, along the truck's line from the point straight ahead of the eye

// ---- The drawing out ----
function sizesMaterial(base: THREE.Material, on: { value: number }): THREE.Material {
  const mat = base.clone();
  mat.onBeforeCompile = (sh, r) => {
    base.onBeforeCompile(sh, r); sh.uniforms.uSizesOn = on;
    // (The place is given with q as its fourth number, so that the pictures on the walls are drawn out with them. The haze goes by how far away a thing seems from the eye, or by how far it is if that is less.)
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSizesOn;").replace("#include <project_vertex>", `#include <project_vertex>
  { vec3 E = vec3(${SIZES_EYE.map((v) => v.toFixed(3)).join(", ")}), v = transformed - E; float q = 1.0 + ${SIZES_PULL} * v.z * uSizesOn;
    vec4 at = modelViewMatrix * vec4(E * q + v, q); gl_Position = projectionMatrix * at; mvPosition = vec4(at.xyz / max(q, 1.0), 1.0); }`);
  };
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + "|sizes";
  return mat;
}
// The people's material. Once the square is drawn out they stand far from the lamps, which are where they seem to be, so the lamps light them at the place where they seem to stand.
function sizesFolkMaterial(base: THREE.Material, on: { value: number }): THREE.Material {
  const mat = base.clone();
  mat.onBeforeCompile = (sh, r) => {
    base.onBeforeCompile(sh, r); sh.uniforms.uSizesOn = on;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSizesOn;").replace("vLampWP = (modelMatrix * lw).xyz;", `vec3 E = vec3(${SIZES_EYE.map((v) => v.toFixed(3)).join(", ")});
    lw.xyz = E + (lw.xyz - E) / (1.0 - ${SIZES_PULL} * lw.z * uSizesOn); vLampWP = (modelMatrix * lw).xyz;`);
  };
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + "|sizesfolk";
  return mat;
}

// ---- The houses ----
type SizesEnd = "gap" | "party";
// Houses side by side from (x, z). At a turn of 0 they run towards +x and face -z, and at a quarter turn they run towards -z and face -x. With `alike` they all have that one look.
function* sizesRow(b: Batch, x: number, z: number, turn: number, lots: readonly MvHouse[], pick: number, ends: readonly [SizesEnd, SizesEnd] = ["gap", "gap"], alike?: readonly [number, number, number]): Generator<void, void, void> {
  const c = Math.cos(turn), s = Math.sin(turn); let a = 0;
  for (const [i, h] of lots.entries()) { const m = a + h[3] / 2; a += h[3]; mvHouse(b, h, x + c * m, z - s * m, -s, -c, pick * 53 + i, [i ? "party" : ends[0], i < lots.length - 1 ? "party" : ends[1]], alike ? { design: alike, door: -0.25 } : {}); if (i % 4 === 3) yield; }
}
const SIZES_LOTS: readonly MvHouse[] = [["plainterrace", "w", 3, 6.4], ["lowhouse", "b", 2, 6.2], ["orielhouse", "r", 3, 6.4], ["plainterrace", "u", 2, 6.4], ["leadmansard", "p", 2, 6.6], ["lowhouse", "o", 2, 6.2], ["crowstepgable", "r", 2, 6.4], ["plainterrace", "b", 3, 6.4]];
// The square itself, as it seems: the row at the back, all of one house, two more rows behind it with streets between them, the road and the pavements.
function* sizesSquare(S: MvSet): Generator<void, void, void> {
  const B = SIZES_BACK, z1 = SIZES_Z0 + SIZES_N * SIZES_W, [r0, r1] = SIZES_ROAD, b = S.solid;
  for (const [x, wall, look] of [[B, "r", [5, 0x26362f, 0x4b5057]], [B + 21, "w", [949, 0x5a2a28, 0x3e4147]], [B + 42, "b", [571, 0x5a2a28, 0x3e4147]]] as const) yield* sizesRow(S.facade, x, z1, Math.PI / 2, Array.from({ length: SIZES_N }, () => ["plainterrace", wall, 2, SIZES_W] as const), 0, ["gap", "gap"], look);
  for (const z of [-14.4, -8, -1.6, 4.8, 11.2, 17.6]) { mvLamp(b, r1 + 0.8, CURB_H, z); S.lamps.push(r1 + 0.8, CURB_H + MV_LAMP_Y, z); }
  for (const x of [r0 - 0.3, r1]) for (let z = -20; z < 20; z += 8) b.span(x, -0.1, z, x + 0.3, CURB_H + 0.01, z + 8, MV_INK.kerb);
  S.flags.push([2, -20, r0 - 0.3, 20, CURB_H], [r1 + 0.3, -20, B + 0.5, 20, CURB_H, 1], [B + 9, -20, B + 21.5, 20, CURB_H, 1], [B + 30, -20, B + 42.5, 20, CURB_H, 1]); S.setts.push([r0, -20, r1, 20, 0, 1]);
}
// What stands round the square until the camera is at the eye: an ordinary level town, whose houses close the square's near side and its right one.
function* sizesRound(S: MvSet): Generator<void, void, void> {
  const [r0, r1] = SIZES_ROAD, b = S.solid, F = S.facade, L = SIZES_LOTS, all = [...L, ...L];
  S.flags.push([-160, -180, 200, 180, -0.05]); S.setts.push([r0, -26, r1, -20, 0, 1], [r0, 20, r1, 110, 0, 1]); S.flags.push([2, -25, r0 - 0.3, -20, CURB_H], [2, 20, r0 - 0.3, 110, CURB_H], [r1 + 0.3, 20, r1 + 3, 110, CURB_H, 1]);
  for (const [x, from] of [[r0 - 0.3, -25], [r0 - 0.3, 20], [r1, 20]]) b.span(x, -0.1, from, x + 0.3, CURB_H + 0.01, from < 0 ? -20 : 110, MV_INK.kerb);
  // The right side, with the road going on between two rows, and the near side.
  yield* sizesRow(F, -42, 33, 0, [...L, ["plainterrace", "p", 3, 9.6]], 3, ["gap", "gap"]); yield* sizesRow(F, r1 + 3, 33, 0, all, 4); yield* sizesRow(F, r0 - 3.2, 42.8, -Math.PI / 2, all.slice(0, 9), 5); yield* sizesRow(F, r1 + 3, 42.8 + 57.6, Math.PI / 2, all.slice(1, 10), 6);
  yield* sizesRow(F, -18, -46, -Math.PI / 2, all.slice(3, 15), 7); yield* sizesRow(F, -52, -60, -Math.PI / 2, all, 8);
  for (const z of [-34, -22, -10, 2, 14, 26]) mvTree(b, -11, 0, z, 7); for (const x of [-2, 8]) mvTree(b, x, 0, 27, 7);
}

// ---- The ground beyond the square ----
// The road and the pavements from the square's edge to the ordinary street, u along the truck's line and v to its right. The square's road really narrows to the right, so this one begins along the same line
// and as wide as that one ends. It widens to 6 m first and then to the street's width, and climbs the last of the slope.
function sizesJoin(S: MvSet) {
  const c = SIZES_COS, s = SIZES_SIN, [ox, oz] = sizesAcross(SIZES_LANE, 0), from = 20 / (1 + SIZES_PULL * 20) / -s, narrow = [-3.4, 2.6], street = [-10.5, 1.5];
  const edge = (x: number, u: number) => { const p = [10, 20].map((z) => { const q = 1 + SIZES_PULL * z, X = x / q - ox, Z = z / q - oz; return [c * X - s * Z, s * X + c * Z]; }); return p[0][1] + (p[1][1] - p[0][1]) * (u - p[0][0]) / (p[1][0] - p[0][0]); };
  const put = (u: number, v: number): [number, number] => {
    const a = mvClamp((u - from) / 18), e = a * a * (3 - 2 * a), wide = mvEase(u, 32, SIZES_OUT[0]), [l, r] = [SIZES_ROAD[1], SIZES_ROAD[0]].map((x, i) => mvMix(edge(x, u) * (1 - e) + narrow[i] * e, street[i], wide)), k = 0.4 + 0.6 * e;
    const w = v < narrow[0] ? l + (v - narrow[0]) * k : v > narrow[1] ? r + (v - narrow[1]) * k : l + (r - l) * (v - narrow[0]) / (narrow[1] - narrow[0]); return [u + Math.max(0, 1 - (u - from) / 10) * w * c / s, w];
  };
  const lay = (bands: readonly (readonly number[])[], kind: "setts" | "flags", up: number) => {
    const fine: number[][] = []; for (const [v0, v1, y] of bands) for (let u = from; u < SIZES_OUT[0] - 1e-6; u += 4) fine.push([u, v0, Math.min(SIZES_OUT[0], u + 4), v1, y]);
    const g = mvPaved(fine, kind), P = g.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) { const [u, v] = put(P.getX(i), P.getZ(i)); P.setXYZ(i, u, P.getY(i) + sizesGround(oz - s * u + c * v)[0] - SIZES_TOP + up, v + MARVEL_LANE); }
    return g;
  };
  S.ready.push([lay([[narrow[0], narrow[1], 0.02]], "setts", 0), "setts"], [lay([[2.9, 5.6, CURB_H], [-6.4, -3.7, CURB_H], [2.6, 2.9, CURB_H + 0.01], [-3.7, -3.4, CURB_H + 0.01]], "flags", 0), "flags"]);
}
// The rest of the real ground, all paved, out to the haze, in the square's frame.
function sizesPlain(S: MvSet) {
  const Z = [-250, -210, -170, -130, -92, -88, -85, -81.5, -78, -40, 0, 15, 17, 19, 21, 23, 60, 100, 140, 180], rects: number[][] = [];
  for (let i = 0; i + 1 < Z.length; i++) for (let x = -200; x < 280; x += 40) rects.push([x, Z[i], x + 40, Z[i + 1], 0]);
  const g = mvPaved(rects, "flags"), P = g.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) P.setY(i, sizesGround(P.getZ(i))[0] - 0.12); S.ready.push([g, "flags"]);
}

// ---- The people ----
// They walk along the back of the square: the metres to the right of the point straight ahead at the start, the pace to the right (m/s), the size, the line they walk on and the coat.
const SIZES_FOLK: readonly (readonly [number, number, number, number, number])[] = [[-30, 1.6, 1.15, 30.9, 0x2f333a], [-9, -1.6, 1.1, 31.2, 0x5f6266], [5, -1.7, 1.12, 31, 0x2f333a]];
// One in an apple green coat goes along the whole row while the square looks right, from `from` to `to` (m, as it seems), then crosses the road before the truck and stands across from the last house, where the truck passes
// behind. The ends are 50 m apart in truth, so the body is carried along faster than anybody walks. It always goes as fast for its seeming size, and its steps are turned square to the eye, so from there its feet stay where they are set down.
const SIZES_STAR = { coat: 0x6f9c3f, from: -12, to: 15, secs: 7.7, size: 1.3, line: 29.8, stride: 1.28 };
// Where it goes from the end of the row (real x and z): a bend from the pavement over the road, in short straight pieces with the length walked at each.
const SIZES_CROSS = (() => {
  const { to, line } = SIZES_STAR, real = (x: number, z: number): [number, number] => [x / (1 + SIZES_PULL * z), z / (1 + SIZES_PULL * z)], a = real(line, to), yaw = sizesYaw(line), c = [a[0] + Math.cos(yaw) * 0.6, a[1] - Math.sin(yaw) * 0.6], b = real(17.5, 15.6), at: [number, number, number][] = [[a[0], a[1], 0]];
  for (let i = 1; i <= 24; i++) { const u = i / 24, [x, z] = [0, 1].map((k) => a[k] * (1 - u) ** 2 + 2 * c[k] * u * (1 - u) + b[k] * u * u), p = at[i - 1]; at.push([x, z, p[2] + Math.hypot(x - p[0], z - p[1])]); }
  return at;
})();
// Its real place (x and z), the way it goes, how far it has stepped and whether it still walks, at `c` on the square's clock.
function sizesStar(c: number): { x: number; z: number; way: number; gone: number; walks: number } {
  const { from, to, secs, line, size, stride } = SIZES_STAR, q0 = 1 + SIZES_PULL * from, q1 = 1 + SIZES_PULL * to, v = Math.log(q1 / q0) / SIZES_PULL / secs, k = SIZES_PULL * Math.hypot(line, 1 / SIZES_PULL);
  if (c <= secs) { const q = q0 * (q1 / q0) ** (c / secs), [x, z] = sizesAcross(line, (q - 1) / SIZES_PULL / q * k); return { x, z, way: sizesYaw(line), gone: v * c, walks: 1 }; }
  // (It slows to 2.2 m/s, and over the last 0.9 m to a stop, where one foot is beside the other.)
  const S = stride * size / 2, long = SIZES_CROSS[24][2], v0 = v * k / q1, V = 2.2, run = (s: number) => V * s + (v0 - V) * (1 - Math.exp(-2 * s)) / 2, s = c - secs, brake = long - 0.9; let gone = run(s), walks = 1;
  if (gone > brake) { let late = s; for (let i = 0; i < 8; i++) late -= (run(late) - brake) / V; const u = Math.min(s - late, 1.8 / V); gone = brake + V * u - V * V * u * u / 3.6; walks = 1 - mvEase(s - late, 0.4 / V, 1.8 / V); }
  let i = 1; while (i < 24 && SIZES_CROSS[i][2] < gone) i++; const [x0, z0, d0] = SIZES_CROSS[i - 1], [x1, z1, d1] = SIZES_CROSS[i], u = (gone - d0) / (d1 - d0), turn = Math.atan2(z0 - z1, x1 - x0);
  return { x: x0 + (x1 - x0) * u, z: z0 + (z1 - z0) * u, way: turn > 0 ? turn - 2 * Math.PI : turn, gone: v * secs + gone * (Math.round((v * secs + long) / S) * S - v * secs) / long, walks };
}

// ---- The camera ----
// Its places on the square's clock, in the square's frame: still at the eye, up and round by the far end until both ends of the row are seen from outside the square, and down behind the truck.
const SIZES_MOVE: readonly MvKey[] = [
  { t: 0, off: SIZES_EYE, at: [32, 3.9, 0], fov: 23 }, { t: 7.4, off: SIZES_EYE, at: [32, 3.9, 0], fov: 23 }, { t: 10.6, off: [-18, 26, -44], at: [56, -1.5, -8.5], fov: 36 }, { t: 11.8, off: [-18, 25.5, -41], at: [48, -1.5, 0], fov: 38 }, { t: 15.2, off: [6, 17.3, 19.8], at: [-15.3, 6.3, 43], fov: 44 },
];

export const marvelSizes: MarvelMaker = function* (mats, seed) {
  const root = new THREE.Group(), inks = mvInks(mats), dark = mvShadeMaterial(), on = { value: 0 }, v3 = () => new THREE.Vector3(), square = new THREE.Group(), before = new THREE.Group(), after = new THREE.Group();
  // The square's frame turned so that the truck's line runs along the street, and where it stands before it is drawn out and after.
  const turned = (x: number, z: number) => [SIZES_COS * x - SIZES_SIN * z, SIZES_SIN * x + SIZES_COS * z] as const, [mx, mz] = turned(...SIZES_MEET), [ox, oz] = turned(SIZES_LANE, 0);
  const first = v3().set(SIZES_IN - mx, 0, -mz), then = v3().set(SIZES_AT - ox, -SIZES_TOP, MARVEL_LANE - oz), axis = v3().set(0, 1, 0);
  square.rotation.y = -SIZES_YAW; root.add(square, before, after);

  const drawn = { ...inks, solid: sizesMaterial(inks.solid, on), facade: sizesMaterial(inks.facade, on), setts: sizesMaterial(inks.setts, on), flags: sizesMaterial(inks.flags, on) };
  const mid = new MvSet(); yield* sizesSquare(mid); const seen = yield* mid.meshes(drawn, dark); seen.traverse((o) => { o.frustumCulled = false; }); square.add(seen); yield;
  // The street that the truck comes by, and the level town round the square as it seems.
  const street = new MvSet(); yield* mvStreet(street, MARVEL_MOUTH, SIZES_IN - SIZES_SHORT, seed, { ends: ["street", "street"], back: true }); drawRoad(street.ground, SIZES_IN - SIZES_SHORT, SIZES_IN + 3); before.add(yield* street.meshes(inks, dark)); before.position.y = -0.012; yield;
  const round = new MvSet(); yield* sizesRound(round); const seeming = yield* round.meshes(inks, dark); square.add(seeming); yield;
  // The real ground beyond the square, the houses beside the row's two ends at their right size, and the street that the truck leaves by.
  const far = new MvSet(), lots = SIZES_LOTS; sizesPlain(far); const at = far.facade.mark(); for (const [x, z, q] of [[32, 36, lots.slice(0, 4)], [34, 66, [...lots, ...lots.slice(0, 3)]], [128, 40, [...lots, ...lots]]] as const) yield* sizesRow(far.facade, x, z, 0, q, 9 + x);
  { const { pos } = far.facade.view(); for (let o = at * 3 + 1; o < pos.length; o += 3) pos[o] += SIZES_TOP; }
  const low = far.facade.mark(); yield* sizesRow(far.facade, 112, -78, Math.PI / 2, lots, 21); yield* sizesRow(far.facade, 140, -86, Math.PI / 2, lots, 22); { const { pos } = far.facade.view(), y = sizesGround(-99)[0]; for (let o = low * 3 + 1; o < pos.length; o += 3) pos[o] += y; }
  const real = yield* far.meshes(inks, dark); square.add(real); yield;
  const leave = new MvSet(), U = SIZES_OUT, side = MARVEL_LANE; sizesJoin(leave); yield* mvStreet(leave, U[0], U[1] - MARVEL_MOUTH, seed + 11, { ends: ["street", "street"], back: true }); yield;
  // Where the ground is level again, rows that face the square on both sides of the street's mouth.
  yield* sizesRow(leave.facade, U[0] + 5.5, 20 + 31.8, Math.PI / 2, lots.slice(3), 31, ["gap", "gap"]); yield* sizesRow(leave.facade, U[0] + 5.5, -20, Math.PI / 2, [...lots, ...lots.slice(0, 3)], 32, ["gap", "gap"]);
  for (const v of [-26.5, -17.5, 17.5, 26.5]) mvTree(leave.solid, 53, 0, v, 7); for (const u of [40, 54]) { mvLamp(leave.solid, u, 0, side - 9.5 - 6 * mvEase(u, 32, U[0])); leave.lamps.push(u, MV_LAMP_Y, side - 9.5 - 6 * mvEase(u, 32, U[0])); }
  after.add(yield* leave.meshes(inks, dark)); after.position.x = SIZES_AT; yield;
  const more = new MvSet(); yield* mvStreet(more, U[1] + MARVEL_MOUTH, U[1] + 60, seed + 23, { ends: ["street", "party"] }); mvFlat(more.solid, U[1] - MARVEL_MOUTH, -60, U[1] + MARVEL_MOUTH, 60, 0, MV_INK.road); const beyond = yield* more.meshes(inks, dark); after.add(beyond); yield;

  const folk = sizesFolkMaterial(inks.solid, on), people = new MvPeople([...SIZES_FOLK.map((p) => p[4]), SIZES_STAR.coat], folk), E = v3().fromArray(SIZES_EYE); square.add(people.root);
  // (The road's seeming x is one all along it.)
  const floor = (x: number, z: number) => { const seems = x / (1 - SIZES_PULL * z); return sizesGround(z)[0] + (seems > SIZES_ROAD[0] && seems < SIZES_ROAD[1] ? 0.02 : CURB_H); };
  // Puts somebody at a real place, or where that seems to be while the square is not drawn out: as much larger or smaller as the place is farther or nearer than it seems.
  const stand = (i: number, x: number, z: number, way: number, gone: number, size: number, walks: number) => { const q = on.value ? 1 : 1 / (1 - SIZES_PULL * z), y = floor(x, z); people.put(i, E.x + (x - E.x) * q, E.y + (y - E.y) * q, E.z + (z - E.z) * q, way + Math.PI / 2, gone * q, size * q, walks); };

  const spot = v3(), whole = 2.4, arrived = (t: number) => t - SIZES_CLOCK > 14.6, weight = (t: number) => mvEase(t, 0, whole) * (1 - mvEase(t - SIZES_CLOCK, 14.8, 17.6));
  const out = (p: THREE.Vector3, t: number) => p.applyAxisAngle(axis, -SIZES_YAW).add(t >= SIZES_THERE ? then : first);
  return {
    way: sizesWay, root,
    frame(t, _truck, _eye, sky) {
      const c = t - SIZES_CLOCK, really = t >= SIZES_THERE; on.value = really ? 1 : 0; square.position.copy(really ? then : first);
      before.visible = seeming.visible = !really; after.visible = real.visible = really; beyond.visible = really && !arrived(t);
      SIZES_FOLK.forEach(([d0, v, size, line], i) => { const [x, z] = sizesAcross(line, d0 + v * c); stand(i, x, z, sizesYaw(line) + (v < 0 ? Math.PI : 0), Math.abs(v) * c, size, 1); });
      const s = sizesStar(c), w = mvClamp((c - SIZES_STAR.secs + 0.4) / 1.2), turn = -Math.PI / 2 + (s.way + Math.PI / 2) * w * w * (3 - 2 * w); stand(SIZES_FOLK.length, s.x, s.z, turn, s.gone, SIZES_STAR.size, s.walks); people.sent();
      people.root.visible = t < sizesWay.secs + 3;   // (behind the camera by then: they would walk on into the next street)
      dark.opacity = mvMix(0.38, 0.1, sky.night);
    },
    town: (t) => ({ shown: t < whole || arrived(t), past: arrived(t), lays: true }),
    camera(t, L) {
      mvSun(L, weight(t), -SIZES_YAW);
      if (t < SIZES_THERE) {
        // From behind the truck it flies ahead of it to the eye, and turns to look across the square.
        const x = sizesWay.along(0) + sizesOn(t) - sizesOn(0), e = mvEase(t, 0.8, SIZES_THERE - 0.6), turn = mvEase(t, 2.8, SIZES_THERE - 0.05), yaw = -SIZES_YAW * turn, down = mvMix(Math.atan2(13, 36.8), Math.atan2(2.1, 32), mvEase(t, 1.5, SIZES_THERE - 0.05));
        out(spot.copy(E), t); L.eye.set(x - 12.8, 13, MARVEL_LANE).lerp(spot, e); L.aim.set(L.eye.x + Math.cos(yaw) * Math.cos(down) * 30, L.eye.y - Math.sin(down) * 30, L.eye.z - Math.sin(yaw) * Math.cos(down) * 30); L.fov = mvMix(50, 23, mvEase(t, 4.6, SIZES_THERE - 0.05));
        return weight(t);
      }
      const c = t - SIZES_CLOCK, w = mvClamp((c - 12.8) / 2.4), k = w * w * (3 - 2 * w), x = SIZES_AT + sizesOn(t);
      out(mvKeyed(SIZES_MOVE, c, "off", L.eye), t).lerp(spot.set(x - 26, 13, MARVEL_LANE), k); out(mvKeyed(SIZES_MOVE, c, "at", L.aim), t).lerp(spot.set(x + 8, 2, MARVEL_LANE), k); L.fov = mvMix(mvThrough(SIZES_MOVE, c, (q) => q.fov), 44, k);
      return weight(t);
    },
    dispose() { mvDispose(root, [inks, drawn, dark, folk]); },
  };
};
