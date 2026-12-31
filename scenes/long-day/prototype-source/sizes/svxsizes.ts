// The surreal town's square of the wrong sizes (tools/view.ts): a calm square with a row of houses all alike at its back, which is really drawn out to one side, so that its left end is six times as
// far away and as large as its right end.
//   make view VIDEO=1 VIEW='svxsizes cam=take secs=14; svxsizes cam=plan'
//
// The square is built as it seems, level and square, and the vertex shader draws it out. Seen from the **eye**, a point stays on its own line of sight, and its distance is divided by q = 1 + SVXZ_PULL z,
// where z is how far to the right of the eye it seems to be. That keeps flat things flat and upright things upright, and it turns the level ground into a slope that rises to the right.
// The truck and the people are not drawn out. They keep their real sizes on the real slope, so beside the houses they seem q times as large as they should be.
import * as THREE from "three@0.187.0";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import type { SvwlLook } from "./svwlfolk.ts";
import type { SvxkLot, SvxkP } from "./svxkit.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { num } from "./subject.ts";
import { SVGR_INK, SVGR_SHADE, SVGR_SKY, svgrLamp, svgrLight, svgrLit, svgrPaving, svgrSkyDome, svgrTree } from "./svground.ts";
import { SVWL_GREY, SVWL_MAN, SvwlCast, svwlPerson, svwlPoseNew, svwlShow, svwlStand, svwlWalk } from "./svwlfolk.ts";
import { SvxkShade, svxkCount, svxkKeys, svxkPave, svxkReset, svxkRow, svxkTruck } from "./svxkit.ts";

// ---- The places (m) ----
// Those of the square are where things seem to be. Those of the ground beyond it are real.
const SVXZ_EYE: SvxkP = [0, 6, 0], SVXZ_PULL = 0.038, SVXZ_RISE = SVXZ_PULL * SVXZ_EYE[1];   // (the real ground rises by SVXZ_RISE m for each metre to the right)
const SVXZ_BACK = 32, SVXZ_Z0 = -19.2, SVXZ_W = 6.4, SVXZ_N = 6, SVXZ_Z1 = SVXZ_Z0 + SVXZ_W * SVXZ_N;   // the row at the back: the line of its fronts, and where it begins and ends
const SVXZ_ROAD = [20.5, 28], SVXZ_LANE = 24;   // the road across the square and the truck's lane on it
const SVXZ_LEVEL = [15, 23];   // the ground beyond the square's right side: the slope dies away between these two real z, and an ordinary street goes on from there
const SVXZ_LOW = [-78, -92];   // and on the left side, beyond the row's large end
// The real ground's height at a real z, and its slope.
function svxzGround(z: number): [number, number] {
  if (z < SVXZ_LOW[0]) { const [a, b] = SVXZ_LOW, u = a - Math.max(z, b), L = a - b; return [(a - u + u * u / (2 * L)) * SVXZ_RISE, SVXZ_RISE * (1 - u / L)]; }
  const [a, b] = SVXZ_LEVEL; if (z <= a) return [z * SVXZ_RISE, SVXZ_RISE]; const u = Math.min(z, b) - a, L = b - a; return [(a + u - u * u / (2 * L)) * SVXZ_RISE, SVXZ_RISE * (1 - u / L)];
}
// A line across the square at the seeming distance x ahead, by its real length from the point straight ahead of the eye: the real x and z `d` metres to the right along it.
const svxzAcross = (x: number, d: number): [number, number] => { const l = Math.hypot(x, 1 / SVXZ_PULL); return [x - d * x / l, d / SVXZ_PULL / l]; };
// The way it runs, as a heading.
const svxzYaw = (x: number) => Math.atan2(-1 / SVXZ_PULL, -x);

// ---- The drawing out ----
const SVXZ_ON = { value: 1 };   // 0 leaves the square as it seems (true=1)
function svxzDraw(mat: THREE.Material): THREE.Material {
  const prev = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r); sh.uniforms.uSvxzOn = SVXZ_ON;
    // (The place is given with q as its fourth number, so that the pictures on the walls are drawn out with them. The haze goes by how far away a thing seems from the eye, or by how far it is if that is less.)
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uSvxzOn;")
      .replace("#include <project_vertex>", `#include <project_vertex>
  { vec3 E = vec3(${SVXZ_EYE.map((v) => v.toFixed(3)).join(", ")}), v = (modelMatrix * vec4(transformed, 1.0)).xyz - E; float q = 1.0 + ${SVXZ_PULL} * v.z * uSvxzOn;
    vec4 at = viewMatrix * vec4(E * q + v, q); gl_Position = projectionMatrix * at; mvPosition = vec4(at.xyz / max(q, 1.0), 1.0); }`);
  };
  mat.customProgramCacheKey = () => key() + "|svxz"; return mat;
}
function svxzFacade(ctx: ViewCtx): THREE.Material {
  const base = ctx.mats.facade(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh, r) => base.onBeforeCompile(sh, r); mat.customProgramCacheKey = () => base.customProgramCacheKey(); return svxzDraw(mat);
}

// ---- The square ----
const svxzLots = (n: number, type: string, wall: string, floors: number, w = SVXZ_W): SvxkLot[] => Array.from({ length: n }, () => [type, wall, floors, w]);
function svxzSquare(ctx: ViewCtx, flags: THREE.Texture, setts: THREE.Texture): THREE.Group {
  const root = new THREE.Group(), b = new Batch(), sh = new SvxkShade(CURB_H), I = SVGR_INK, B = SVXZ_BACK, [r0, r1] = SVXZ_ROAD, z0 = -20, z1 = 20;
  // The row at the back, all of one house, and behind it two more rows with streets between them.
  svxkRow(b, B, SVXZ_Z1, Math.PI / 2, svxzLots(SVXZ_N, "plainterrace", "r", 2), ["gap", "gap"], 9.6, 5);
  svxkRow(b, B + 21, SVXZ_Z1, Math.PI / 2, svxzLots(SVXZ_N, "plainterrace", "w", 2), ["gap", "gap"], 9.6, 6); svxkRow(b, B + 42, SVXZ_Z1, Math.PI / 2, svxzLots(SVXZ_N, "plainterrace", "b", 2), ["gap", "gap"], 9.6, 7);
  for (const z of [-14.4, -8, -1.6, 4.8, 11.2, 17.6]) svgrLamp(b, sh, r1 + 0.8, z);
  for (const [x, w] of [[r0 - 0.3, 0.3], [r1, 0.3]]) for (let z = z0; z < z1; z += 8) b.span(x, -0.1, z, x + w, CURB_H + 0.01, z + 8, I.kerb);
  const mesh = b.build(svxzFacade(ctx))!, walk = svxkPave([[2, z0, r0 - 0.3, z1, CURB_H], [r1 + 0.3, z0, B + 0.5, z1, CURB_H, 1], [B + 9, z0, B + 21.5, z1, CURB_H, 1], [B + 30, z0, B + 42.5, z1, CURB_H, 1]], 5.4, flags, I.flag), road = svxkPave([[r0, z0, r1, z1, 0, 1]], 6, setts, I.road), shade = sh.build(SVGR_SHADE.clone() as THREE.Material);
  for (const m of [walk, road, ...shade]) svxzDraw(m.material as THREE.Material);
  for (const m of [mesh, walk, road, ...shade]) { m.frustumCulled = false; root.add(m); }
  return root;
}
// The ordinary ground and street that the truck drives off into, at their real places. The road goes on along the line of the square's.
function svxzBeyond(ctx: ViewCtx, flags: THREE.Texture, setts: THREE.Texture): THREE.Group {
  const root = new THREE.Group(), I = SVGR_INK, yaw = svxzYaw(SVXZ_LANE);
  // (Its own frame: x along the road from where the lane crosses the line straight ahead of the eye, and z to the right of it.)
  const [ox, oz] = svxzAcross(SVXZ_LANE, 0), at = (u: number, v: number): [number, number] => [ox + Math.cos(yaw) * u + Math.sin(yaw) * v, oz - Math.sin(yaw) * u + Math.cos(yaw) * v], from = 20 / (1 + SVXZ_PULL * 20) / -Math.sin(yaw), long = 200;
  // (The square's road narrows to the right in truth, so this one begins along the same line and as wide as that one ends, and widens to its own width.)
  const edge = (x: number, u: number) => { const p = [10, 20].map((z) => { const q = 1 + SVXZ_PULL * z, X = x / q - ox, Z = z / q - oz; return [Math.cos(yaw) * X - Math.sin(yaw) * Z, Math.sin(yaw) * X + Math.cos(yaw) * Z]; }); return p[0][1] + (p[1][1] - p[0][1]) * (u - p[0][0]) / (p[1][0] - p[0][0]); };
  const wide = [-3.4, 2.6], join = (u: number, v: number): [number, number] => {
    const a = Math.min(1, (u - from) / 18), e = a * a * (3 - 2 * a), [l, r] = [SVXZ_ROAD[1], SVXZ_ROAD[0]].map((x, i) => edge(x, u) * (1 - e) + wide[i] * e), s = 0.4 + 0.6 * e;
    const w = v < wide[0] ? l + (v - wide[0]) * s : v > wide[1] ? r + (v - wide[1]) * s : l + (r - l) * (v - wide[0]) / (wide[1] - wide[0]); return [u + Math.max(0, 1 - (u - from) / 10) * w * Math.cos(yaw) / Math.sin(yaw), w];
  };
  const lay = (rects: number[][], tex: THREE.Texture, size: number, c: number) => {
    const fine: number[][] = []; for (const [x0, a, x1, c1, ...r] of rects) for (let x = x0; x < x1; x += 4) fine.push([x, a, Math.min(x1, x + 4), c1, ...r]);
    const m = svxkPave(fine, size, tex, c), P = m.geometry.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) { const [x, z] = at(...join(P.getX(i), P.getZ(i))); P.setXYZ(i, x, P.getY(i) + svxzGround(z)[0], z); } m.frustumCulled = false; root.add(m);
  };
  lay([[from, -3.4, long, 2.6, 0.02]], setts, 6, I.road); lay([[from, 2.9, long, 7, CURB_H], [from, -7.8, long, -3.7, CURB_H]], flags, 5.4, I.flag); lay([[from, 2.6, long, 2.9, CURB_H + 0.01], [from, -3.7, long, -3.4, CURB_H + 0.01]], flags, 5.4, I.kerb);
  const b = new Batch(), lots: SvxkLot[] = [["plainterrace", "w", 3, 6.4], ["lowhouse", "b", 2, 6.2], ["orielhouse", "r", 3, 6.4], ["plainterrace", "u", 2, 6.4], ["leadmansard", "p", 2, 6.6], ["lowhouse", "o", 2, 6.2], ["crowstepgable", "r", 2, 6.4], ["plainterrace", "b", 3, 6.4]];
  const first = 58, row = [...lots, ...lots], end = row.reduce((a, l) => a + l[3], 9);
  svxkRow(b, first, 7, 0, [["cornerterrace", "r", 3, 9], ...row], ["street", "gap"]); svxkRow(b, first + end, -7.8, Math.PI, [...row, ["cornerterrace", "p", 3, 9]], ["gap", "street"]);
  svxkRow(b, first + 22, 27, 0, svxzLots(12, "backrow", "u", 3), ["gap", "gap"]); svxkRow(b, first + 98.8, -27.8, Math.PI, svxzLots(12, "backrow", "b", 3), ["gap", "gap"]);
  // (Where the ground is level again, rows that face the square on both sides of the street's mouth.)
  const five = lots.slice(3); svxkRow(b, first + 9.5, 16.8 + five.reduce((a, l) => a + l[3], 0), Math.PI / 2, five, ["gap", "party"]); svxkRow(b, first + 9.5, -17.6, Math.PI / 2, [...lots, ...lots.slice(0, 3)], ["party", "gap"]);
  const sh = new SvxkShade(CURB_H); for (const v of [-31, -22, -13, 13, 22, 31]) svgrTree(b, sh, 53, v, 6, 0.7, 0.35); for (const u of [40, 54, 72, 90]) svgrLamp(b, sh, u, -4.2);
  const m = new THREE.Group(); m.add(b.build(ctx.mats.facade())!, ...sh.build(SVGR_SHADE)); m.rotation.y = yaw; m.position.set(ox, svxzGround(99)[0], oz); root.add(m);
  // The rest of the ground, all paved, out to the haze.
  const Z = [-250, -210, -170, -130, -92, -88, -85, -81.5, -78, -40, 0, 15, 17, 19, 21, 23, 60, 100, 140, 180], plain: number[][] = [];
  for (let i = 0; i + 1 < Z.length; i++) for (let x = -200; x < 280; x += 40) plain.push([x, Z[i], x + 40, Z[i + 1], 0]);
  const all = svxkPave(plain, 5.4, flags, I.flag), P = all.geometry.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) P.setY(i, svxzGround(P.getZ(i))[0] - 0.12); all.frustumCulled = false; root.add(all);
  // Ordinary houses on the level ground behind the row's small end.
  const e = new Batch(); for (const [x, z, q] of [[32, 36, lots.slice(0, 4)], [34, 66, [...lots, ...lots.slice(0, 3)]], [128, 40, [...lots, ...lots]]] as const) svxkRow(e, x, z, 0, [...q], ["gap", "gap"]); const right = e.build(ctx.mats.facade())!; right.position.y = svxzGround(99)[0]; root.add(right);
  // Ordinary houses on the level ground to the left, beside the row's large end and at their right size.
  const o = new Batch(); svxkRow(o, 112, -78, Math.PI / 2, lots, ["gap", "gap"]); svxkRow(o, 140, -86, Math.PI / 2, lots, ["gap", "gap"]);
  const left = o.build(ctx.mats.facade())!; left.position.y = svxzGround(-99)[0]; left.frustumCulled = false; root.add(left, svgrSkyDome());
  return root;
}

// ---- The people ----
// They walk along the back of the square: [metres to the right of the point straight ahead at the start, m/s to the right, size, the line they walk on].
const SVXZ_FOLK: [number, number, number, number][] = [[-30, 1.6, 1.15, 30.9], [-9, -1.6, 1.1, 31.2], [5, -1.7, 1.12, 31]];
// And one in an apple green coat goes along the whole row while the square looks right, from SVXZ_STAR.from to .to (seeming z, m), and then crosses the road before the truck and stands across from the last house, where the truck passes behind. The ends are 50 m apart in truth, so the
// body is carried along faster than anybody walks. It always goes as fast for its seeming size, and its steps are turned square to the eye, so that from there its feet stay where they are set down.
const SVXZ_STAR = { look: { name: "star", coat: 0x6f9c3f, legs: 0x2b2c31, hat: "bowler", hatInk: 0x131417, band: 0x3c3e46 } as SvwlLook, from: -12, to: 15, secs: 7.7, size: 1.3, line: 29.8, step: 0.68 };
// Where it goes from the end of the row (real x and z): a bend from the pavement over the road, by [start, corner, end], in short straight pieces with the length walked at each.
const SVXZ_CROSS = (() => {
  const { to, line } = SVXZ_STAR, real = (x: number, z: number): [number, number] => [x / (1 + SVXZ_PULL * z), z / (1 + SVXZ_PULL * z)], a = real(line, to), yaw = svxzYaw(line), c = [a[0] + Math.cos(yaw) * 0.6, a[1] - Math.sin(yaw) * 0.6], b = real(17.5, 15.6), at: [number, number, number][] = [[a[0], a[1], 0]];
  for (let i = 1; i <= 24; i++) { const u = i / 24, [x, z] = [0, 1].map((k) => a[k] * (1 - u) ** 2 + 2 * c[k] * u * (1 - u) + b[k] * u * u), p = at[i - 1]; at.push([x, z, p[2] + Math.hypot(x - p[0], z - p[1])]); }
  return at;
})();
// At a time: its place (real x and z), the way it faces, how far it has stepped, and whether it still walks.
function svxzStar(t: number): [number, number, number, number, boolean] {
  const { from, to, secs, line, size, step } = SVXZ_STAR, q0 = 1 + SVXZ_PULL * from, q1 = 1 + SVXZ_PULL * to, v = Math.log(q1 / q0) / SVXZ_PULL / secs, k = SVXZ_PULL * Math.hypot(line, 1 / SVXZ_PULL);
  if (t <= secs) { const q = q0 * (q1 / q0) ** (t / secs); return [...svxzAcross(line, (q - 1) / SVXZ_PULL / q * k), svxzYaw(line), v * t, true]; }
  // (It slows to 2.2 m/s, and over the last 0.9 m to a stop, where one foot is beside the other.)
  const S = step * size, long = SVXZ_CROSS[24][2], v0 = v * k / q1, V = 2.2, run = (s: number) => V * s + (v0 - V) * (1 - Math.exp(-2 * s)) / 2, s = t - secs, brake = long - 0.9; let gone = run(s), walks = true;
  if (gone > brake) { let late = s; for (let i = 0; i < 8; i++) late -= (run(late) - brake) / V; const u = Math.min(s - late, 1.8 / V); gone = brake + V * u - V * V * u * u / 3.6; walks = s - late < 1.8 / V; }
  let i = 1; while (i < 24 && SVXZ_CROSS[i][2] < gone) i++; const [x0, z0, d0] = SVXZ_CROSS[i - 1], [x1, z1, d1] = SVXZ_CROSS[i], u = (gone - d0) / (d1 - d0), turn = Math.atan2(z0 - z1, x1 - x0);
  return [x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, turn > 0 ? turn - 2 * Math.PI : turn, v * secs + gone * (Math.round((v * secs + long) / S) * S - v * secs) / long, walks];
}

function svxzFolk(ctx: ViewCtx) {
  const cast = new SvwlCast(ctx.mats.solid), star = svwlPerson(cast, SVXZ_STAR.look), ids = SVXZ_FOLK.map((_, i) => svwlPerson(cast, i % 3 === 1 ? SVWL_GREY : SVWL_MAN)), root = new THREE.Group(), mesh = cast.build(), pose = svwlPoseNew(); root.add(mesh);
  const disc: number[] = []; for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI, c = (i + 1) / 6 * Math.PI; disc.push(0, 0, 0, Math.cos(c), 0, Math.sin(c), Math.cos(a), 0, Math.sin(a)); }
  const spots = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(disc, 3)), SVGR_SHADE, SVXZ_FOLK.length + 1), M = new THREE.Matrix4(); spots.frustumCulled = false; spots.renderOrder = 1; root.add(spots);
  const show = (i: number, on: number[], s: number) => { svwlShow(pose, on, cast, null); const r = 0.55 * s; M.set(r, 0, 0, pose.hip.x, 0, 1, SVXZ_RISE * r, pose.base + 0.03, 0, 0, r, pose.hip.z, 0, 0, 0, 1); spots.setMatrixAt(i, M); };
  const floor = (x: number, z: number) => { const at = x / (1 - SVXZ_PULL * z); return svxzGround(z)[0] + (at > SVXZ_ROAD[0] && at < SVXZ_ROAD[1] ? 0.02 : CURB_H); };   // (the road's seeming x is one all along it)
  return { root, frame(t: number) {
    SVXZ_FOLK.forEach(([d0, v, s, line], i) => { const on = Math.sign(v), yaw = svxzYaw(line) + (on < 0 ? Math.PI : 0); svwlWalk(pose, (d) => { const [x, z] = svxzAcross(line, d0 + on * d); return [x, z, yaw]; }, Math.abs(v) * t, s, floor); show(i, ids[i], s); });
    const { size, secs } = SVXZ_STAR, [x, z, way, done, walks] = svxzStar(t), w = Math.min(1, Math.max(0, t - secs + 0.4) / 1.2), yaw = -Math.PI / 2 + (way + Math.PI / 2) * w * w * (3 - 2 * w);
    if (walks) svwlWalk(pose, (d) => [x + Math.cos(yaw) * (d - done), z - Math.sin(yaw) * (d - done), yaw], done, size, floor); else svwlStand(pose, x, z, floor(x, z), yaw, size);
    show(SVXZ_FOLK.length, star, size);
    spots.instanceMatrix.needsUpdate = true;
  } };
}

// ---- The take ----
const SVXZ_FROM = -37.5;   // where the truck's rear axle starts, in metres to the right of the point straight ahead
// How far the truck has gone and how fast it goes: at 3.6 m/s behind the walker, and from 9.2 s, when the walker is over the road, faster, up to 11.5.
function svxzGone(t: number): [number, number] { const q = Math.min(1, Math.max(0, t - 9.2) / 3); return [3.6 * t + 7.9 * (3 * (q ** 3 - q ** 4 / 2) + Math.max(0, t - 12.2)), 3.6 + 7.9 * q * q * (3 - 2 * q)]; }
// The camera that follows the truck: 23.5 m behind it and 13 m up.
function svxzFollow(t: number): number[] { const d = SVXZ_FROM + svxzGone(t)[0], [x, z] = svxzAcross(SVXZ_LANE, d - 26), [ax, az] = svxzAcross(SVXZ_LANE, d + 8); return [x, svxzGround(99)[0] + 13, z, ax, svxzGround(99)[0] + 2, az, 44]; }
// The camera: [time, eye x y z, the point it looks at x y z, field of view].
const SVXZ_TAKES: Record<string, number[][]> = {
  // (Up and round by the far end until both ends of the row are seen from outside the square, and down behind the truck.)
  take: [[0, 0, 6, 0, 32, 3.9, 0, 23], [7.4, 0, 6, 0, 32, 3.9, 0, 23], [10.6, -18, 26, -44, 56, -1.5, -8.5, 36], [11.8, -18, 25.5, -41, 48, -1.5, 0, 38], [15.2, 6, 17.3, 19.8, -15.3, 6.3, 43, 44]],
  // (Straight up.)
  crane: [[0, 0, 6, 0, 32, 3.9, 0, 23], [7.8, 0, 6, 0, 32, 3.9, 0, 23], [11, -14, 45, -4, 40, -4, -14, 46], [15.8, -14, 45, -4, 40, -4, -14, 46]],
};
const svxzSubject: Subject = {
  about: "the surreal town's square of the wrong sizes: cam=take (the clip), eye (from where it looks right), plan (from above), spot (from x=, y=, z= to ax=, ay=, az2=); true=1 the square as it seems",
  make(ctx, p): Built {
    setCityStyle(STYLES.victorian, null); svxkReset(); svgrLit(ctx);
    const root = new THREE.Group(), flags = svgrPaving(4, 4, 3, 34), setts = svgrPaving(12, 8, 3, 46), folk = svxzFolk(ctx), truck = svxkTruck(ctx), slope = new THREE.Group(), count = svxkCount(ctx, "svxsizes"), on = p.true === "1" ? 0 : 1;
    slope.matrixAutoUpdate = false; slope.add(truck.root); root.add(svxzSquare(ctx, flags, setts), svxzBeyond(ctx, flags, setts), folk.root, slope);
    return {
      root, focus: new THREE.Vector3(30, 5, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        count(); SVXZ_ON.value = on; svgrLight(ctx, num(shot.params, "night", 0), ctx.scene); folk.frame(t);
        const [gone, speed] = svxzGone(t), [x, z] = svxzAcross(SVXZ_LANE, SVXZ_FROM + gone), [, zf] = svxzAcross(SVXZ_LANE, SVXZ_FROM + gone + 4); truck.pose({ x, z, yaw: svxzYaw(SVXZ_LANE), bend: 0 }, gone, speed, t, num(shot.params, "night", 0));
        // (It is leaned with the ground, from its rear axle to its front one, and its sides stay upright.)
        const y0 = svxzGround(z)[0], s = (svxzGround(zf)[0] - y0) / (zf - z); slope.matrix.set(1, 0, 0, 0, 0, 1, s, y0 - s * z, 0, 0, 1, 0, 0, 0, 0, 1); slope.matrixWorldNeedsUpdate = true;
      },
      camera(cam, shot, t) {
        const q = shot.params, set = (v: number[]) => { cam.up.set(0, 1, 0); cam.position.set(v[0], v[1], v[2]); cam.lookAt(v[3], v[4], v[5]); if (q.fov === undefined) cam.fov = v[6]; return true; };
        if (q.cam === "eye") return set([...SVXZ_EYE, 32, 3.9, 0, 23]);
        if (q.cam === "plan") return set([40, 170, -30, 41, 0, -30, 50]);
        if (q.cam === "spot") return set([num(q, "x", 0), num(q, "y", 9), num(q, "z", 0), num(q, "ax", 30), num(q, "ay", 5), num(q, "az2", 0), 40]);
        const v = svxkKeys(SVXZ_TAKES[q.cam ?? "take"] ?? SVXZ_TAKES.take, t); if (q.cam === "crane") return set(v);
        const u = Math.min(1, Math.max(0, t - 12.8) / 2.4), w = u * u * (3 - 2 * u), f = svxzFollow(t); return set(v.map((a, i) => a + (f[i] - a) * w));   // (the take ends as the camera that follows)
      },
    };
  },
};
export const SUBJECTS_SVXSIZES: Record<string, Subject> = { svxsizes: svxzSubject };
