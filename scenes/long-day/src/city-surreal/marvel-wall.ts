// The street on the wall: the blank end of a house closes the road, with the street beyond it painted on it, and the truck drives into the painting.
//
// The painting is what stands behind the house, drawn on the wall in perspective for one place, the **spot**. It is a picture of the scene itself, taken from the spot through the wall, so from the spot its lines run on
// from the real street's. The paint is a little faded and shows the bricks' courses, with a margin of bare brick, so it always shows that it is paint. The spot is where the camera is as it comes in behind the truck. It keeps to the camera while the
// truck drives in, which makes the wall a window, and stays where it was when the camera leaves. From then on the painting is flat again, and the truck drives away in it. The camera goes round the house and finds it on the real street.
import * as THREE from "three@0.187.0";
import type { MarvelMaker } from "./marvel-show.ts";
import type { MvInks } from "./marvel-view-kit.ts";
import { WALL_IN, WALL_OUT, WALL_ROAD, WALL_T0, wallAt, wallLine, wallPlace, wallSlant, wallWay } from "./marvel-wall-way.ts";
import { MARVEL_MOUTH } from "./marvels.ts";
import { MV_INK, MV_LAMP_Y, MvSet, mvClamp, mvDispose, mvFlat, mvHouse, mvHull, mvInks, mvLamp, mvLevel, mvMix, mvPerson, mvShadeMaterial, mvStreet, mvStrip, mvSun, mvTree } from "./marvel-view-kit.ts";
import { mvEase, mvKeys, mvPath, mvPlaced } from "./marvel-view-way.ts";
import { Batch } from "../geom.ts";
import { hash2 } from "../rng.ts";

const WALL_HOUSE = { w: 9, z0: -7.4, z1: 5.8, floors: 3 };        // the house that closes the road: its length along x from 0, its sides (m), and its storeys
const WALL_ROUND: readonly (readonly [number, number])[] = [[-50, 34], [-38, 21], [-22, 15], [-6, 16], [6, 17.5], [18, 15], [30, 8], [42, 1.5], [56, 0]];   // the road round the house
const WALL_STREET = 57, WALL_SHORT = 34;                          // m: where the street beyond begins, and how far from the square's corner the street that the truck comes by ends
const WALL_FOG = 1.6;                                             // how many times as far as in the town one sees over the square

// ---- The square ----
// `at` gives the batch for a house at (x, z). The last houses of the plain rows on the left and behind reach into the town's own side streets, so they are parts of their own, "first" at the first junction and "last" at the last.
function* wallSquare(S: MvSet, at: (x: number, z: number, part?: string) => Batch): Generator<void, void, void> {
  const kinds = ["lowhouse", "plainterrace", "crowstepgable", "leadmansard", "orielhouse", "plainterrace"], walls = "rwupborwpu", g = S.solid; let n = 60;
  // A row of houses between two ends of a line, facing the way (nx, nz).
  const row = function* (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, plain = false, part = (_x: number, _z: number): string | undefined => undefined): Generator<void, void, void> {
    const c = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 6.6)), w = Math.hypot(x1 - x0, z1 - z0) / c, a = ((x1 - x0) * -nz + (z1 - z0) * nx) > 0;
    for (let i = 0; i < c; i++) {
      const u = (i + 0.5) / c, x = mvMix(x0, x1, u), z = mvMix(z0, z1, u), type = plain ? "backrow" : kinds[Math.floor(hash2(++n, 3) * 6)], first = i === 0, last = i === c - 1;
      mvHouse(at(x, z, part(x, z)), [type, first || last ? "rub"[Math.floor(hash2(n, 7) * 3)] : walls[Math.floor(hash2(n, 7) * 10)], type === "orielhouse" ? 3 : hash2(n, 9) < 0.4 ? 3 : 2, w], x, z, nx, nz, n, [(a ? first : last) ? "gap" : "party", (a ? last : first) ? "gap" : "party"]); if (i % 4 === 3) yield;
    }
  };
  // (The row at the square's corner stands aslant, so that the camera never sees its fronts end-on. Their window frames would be narrower than a pixel there, and would flicker.)
  yield* row(-66, -9.4, WALL_STREET - 0.3, -9.4, 0, 1); yield* row(-86, 6, -68, -14, 0.743, 0.669); yield* row(-38, 40.6, 42, 40.6, 0, -1); yield* row(53, 24, 53, 40, -1, 0);
  yield* row(-66, -40, WALL_STREET, -40, 0, 1, true); yield* row(-20, 72, 150, 72, 0, -1, true, (x) => x > 143 ? "last" : undefined); yield* row(-150, -20, -150, 60, 1, 0, true, (_x, z) => z > 53 ? "first" : undefined);
  mvFlat(g, -400, -300, 420, 300, -0.09, mvLevel(MV_INK.lot), 60);
  // The square in flags, and the roads over it in setts.
  S.flags.push([-76, -9.4, 53, 40.6, -0.03], [-86, 0, -76, 22, -0.03], [53, -9.4, WALL_STREET, 9.4, -0.03]); S.setts.push([-14, -5.6, WALL_STREET, 5.6, 0]);
  const come = mvPath(WALL_ROAD); S.ready.push([mvStrip(mvPath([wallSlant(52), wallSlant(4)]), 0, 48, 10, -0.036, "flags"), "flags"], [mvStrip(come, 160 - WALL_SHORT, come.len, 5.6, -0.006, "setts"), "setts"]);
  const round = mvPath(WALL_ROUND); S.ready.push([mvStrip(round, 0, round.len, 4.4, -0.014, "setts"), "setts"]);
  yield;
  // Its planting: a stand of trees on the square, and trees and lamps along the road.
  const lamp = (x: number, z: number) => { mvLamp(g, x, 0, z); S.lamps.push(x, MV_LAMP_Y, z); };
  for (const [x, z] of [[-22, 31], [-8, 28], [4, 33], [16, 29], [28, 32], [40, 27], [-64, 10], [-56, 2]]) mvTree(g, x, 0, z, 6.4 + hash2(++n, 1));
  for (let x = -48; x < WALL_STREET; x += 20) { mvTree(g, x, 0, -6.9, 6.6 + hash2(++n, 1) * 0.6); lamp(x + 10, -6.9); } for (const [x, z] of [[-28, 33.5], [-4, 25.5], [27, 27]]) lamp(x, z);
  for (const [x, z, yaw, coat] of [[-15, 26, 0.4, 0x5a4a3f], [31, 27, 2, 0x2f333a], [38, -8, 1.57, 0x3a3340]]) { const p = new Batch(); mvPerson(p, coat); g.stamp(p.take(), x, -0.03, z, yaw); }
}

// ---- The house and its painting ----
// The painting's material: the picture `map`, faded a little, with the bricks' courses showing in it, and gone in a few patches low down at the sides.
const wallPaint = (map: THREE.Texture) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map }, uDay: { value: 1 } }, side: THREE.DoubleSide,
  vertexShader: "attribute float aIn; varying float vIn; varying vec2 vUv; varying vec2 vAt; void main() { vIn = aIn; vUv = uv; vAt = position.zy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `varying float vIn; varying vec2 vUv; varying vec2 vAt; uniform sampler2D map; uniform float uDay;
    float wallHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float wallNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wallHash(i), wallHash(i + vec2(1, 0)), f.x), mix(wallHash(i + vec2(0, 1)), wallHash(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec3 c = texture2D(map, vUv).rgb; float row = floor(vAt.y / 0.34), u = vAt.x / 0.8 + 0.5 * mod(row, 2.0), n = wallNoise(vAt * 0.7) * 0.6 + wallNoise(vAt * 2.3 + 5.0) * 0.4;
      float joint = max(step(fract(vAt.y / 0.34), 0.2), step(fract(u), 0.09)), tone = wallHash(vec2(floor(u), row));
      vec3 brick = mix(vec3(0.235, 0.115, 0.085), vec3(0.30, 0.16, 0.12), tone) * (1.0 - 0.3 * joint) * uDay;
      vec3 old = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))), 0.12) * vec3(0.97, 0.955, 0.92) * (0.9 + 0.12 * tone) * (1.0 - 0.13 * joint) * (0.9 + 0.2 * n);
      vec2 e = min(vUv, 1.0 - vUv); float bare = max(smoothstep(0.80, 0.83, n + 0.2 * smoothstep(0.14, 0.0, e.x) * smoothstep(0.4, 0.05, vUv.y)), step(vIn, 0.42));
      gl_FragColor = vec4(mix(mix(c, old, 0.95), brick, bare), 1.0);
#include <colorspace_fragment>
    }`,
});
function wallHouse(inks: MvInks, shade: THREE.Material) {
  const H = WALL_HOUSE, S = new MvSet(), b = S.facade, g = S.solid, whole = new Batch(), root = new THREE.Group();
  mvHouse(whole, ["plainterrace", "r", H.floors, H.w], H.w / 2, H.z1, 0, 1, 0, ["gap", "gap"], { d: H.z1 - H.z0, design: [864, 0x2f333a, 0x3e4147] });
  // (It has no chimney, which would stand over the painting.)
  { const Q = whole.view().pos; b.stamp(whole.take((i) => Math.max(Q[i * 9 + 1], Q[i * 9 + 4], Q[i * 9 + 7]) < WALL_TOP), 0, 0, 0, 0); }
  // The end wall's outline, from the house's own corners at that end, the ends of its eaves among them.
  const P = b.view().pos, edge: number[][] = []; for (let i = 0; i < b.mark() * 3; i += 3) if (P[i] < 0.4 && (P[i + 1] > 5 || (P[i + 2] < H.z1 + 0.05 && P[i + 2] > H.z0 - 0.05))) edge.push([P[i + 2], P[i + 1]]);
  const line = mvHull(edge), z0 = Math.min(...line.map((q) => q[0])), z1 = Math.max(...line.map((q) => q[0])), y0 = 0.02, y1 = Math.max(...line.map((q) => q[1]));
  // The painting is a fan from the wall's middle, each corner with its distance in from the wall's edge, for the margin of bare brick. (The foot has none, since the painted road meets the real one there.)
  const flat = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [], inner: number[] = [], M = [(z0 + z1) / 2, 5];
  line.forEach((a, i) => { const c = line[(i + 1) % line.length], foot = a[1] < 1 && c[1] < 1, l = Math.hypot(c[0] - a[0], c[1] - a[1]), far = Math.abs((c[0] - a[0]) * (M[1] - a[1]) - (c[1] - a[1]) * (M[0] - a[0])) / l; for (const [z, y, q] of [[...M, far], [...c, 0], [...a, 0]]) { const Y = y < 1 ? y0 : y; pos.push(-0.06, Y, z); uv.push((z - z0) / (z1 - z0), (Y - y0) / (y1 - y0)); inner.push(foot ? 9 : q); } });
  for (const [name, A, k] of [["position", pos, 3], ["uv", uv, 2], ["aIn", inner, 1]] as const) flat.setAttribute(name, new THREE.Float32BufferAttribute(A, k));
  // The painter on a ladder at the wall's left, their pots, and somebody who has stopped to look.
  const wood = 0x8a7055, lz = z0 + 1.5; for (const k of [-0.28, 0.28]) g.skin([[-1.9, 0, lz + k], [-0.2, 6.2, lz + k]], () => 0.05, () => wood, 4); for (let i = 1; i < 14; i++) { const q = i / 14; g.box(-1.9 + 1.7 * q, 6.2 * q, lz, 0.06, 0.06, 0.56, wood); }
  { const p = new Batch(); mvPerson(p, 0xb0a898); g.stamp(p.take(), -1.35, 3.1, lz, Math.PI / 2); g.boxR(-0.75, 4.55, lz + 0.3, 0.7, 0.1, 0.1, 0xb0a898, 0, 0, 0.3); } for (const [x, z, c] of [[-1.2, lz + 1, 0x5d6a50], [-1.6, lz + 1.4, 0x6b6b69], [-1.1, lz + 1.7, 0xcfc4ac]]) g.cyl(x, 0.2, z, 0.2, 0.4, c, 8);
  { const p = new Batch(); mvPerson(p, 0x2f333a); g.stamp(p.take(), -7.5, -0.03, -4.6, 1.9); }
  const target = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); target.texture.anisotropy = 8;
  const material = wallPaint(target.texture), paint = new THREE.Mesh(flat, material), cam = new THREE.PerspectiveCamera(), spot = new THREE.Vector3(), holder = new THREE.Group();
  root.add(S.build(inks, shade), paint); holder.add(root, cam); paint.renderOrder = -10; cam.rotation.y = -Math.PI / 2;
  // The picture of what is behind the wall, taken just before the wall is drawn. Its near plane is the wall itself.
  paint.onBeforeRender = (r, scene) => {
    const near = Math.max(0.05, -0.06 - spot.x), far = 900, was = r.getRenderTarget(), clears = r.autoClear;
    cam.position.copy(spot); cam.near = near; cam.far = far; cam.projectionMatrix.makePerspective(z0 - spot.z, z1 - spot.z, y1 - spot.y, y0 - spot.y, near, far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateWorldMatrix(true, false);
    root.visible = false; r.autoClear = true; r.setRenderTarget(target); r.render(scene, cam); r.setRenderTarget(was); r.autoClear = clears; root.visible = true;
  };
  return { holder, paint, material, target, spot };
}
const WALL_TOP = 13.75;   // m: what of the house stands higher is left out

// ---- The camera ----
// All in seconds from when the truck's front meets the wall. The spot keeps to the camera from WALL_SPOT[0] to WALL_SPOT[1]. Then the camera goes on along the road and round the house, by these places [s, x, y, z] and the points it looks at, and goes over to the follow camera.
const WALL_SPOT = [-0.9, 1.5] as const, WALL_JOIN = [5, 9] as const, WALL_FOV = 56;
const WALL_PATH = [[3, -13, 5.6, 8.8], [4.7, -5.5, 5.6, 14.8], [6.4, 11, 7, 17]], WALL_LOOK = [[1.5, 0, 4, 1], [3.2, 2, 4.2, 0], [4.8, 14, 3.5, 0], [6.6, 60, 2, 1]];
// Its places as it cuts the corner before that [s, x, y, z], and the ground it looks at [x, z].
const WALL_CUT = [[-6, -70, 11, 60, -30, 14], [-4.4, -50, 7.6, 37, -14, 5], [-3, -37, 6.2, 25, -10, 3], [-1.8, -29.5, 5.9, 17, -8, 2], [0, -24, 6, 6, 0, 1]];
// The follow camera, which comes down behind the truck as it reaches the square.
function wallFollow(d: number, out: THREE.Vector3, at: THREE.Vector3) {
  const s = wallAt(d + WALL_T0), low = mvEase(d, -6.5, -1.4) * (1 - mvEase(d, 5, 9)), back = mvMix(18.5, 15.5, low), q = wallLine.at(s - back), r = wallLine.at(s + mvMix(28, 16, low)), h = wallLine.at(s - back + 8);
  out.set((q.x * 2 + h.x) / 3 - 8 / 3, mvMix(13, 6.2, low), (q.z * 2 + h.z) / 3); at.set(r.x, mvMix(0, 3.4, low), r.z - 1.2);
}
const wallTmp = new THREE.Vector3(), wallAim = new THREE.Vector3(), wallWas = new THREE.Vector3(), wallSeen = new THREE.Vector3();
const wallRow = (K: readonly (readonly number[])[], d: number, out: THREE.Vector3) => out.set(mvKeys(K, d, 1), mvKeys(K, d, 2), mvKeys(K, d, 3));
// Where the camera is at `d`, what it looks at, and its field of view.
function wallFilm(d: number, eye: THREE.Vector3, look: THREE.Vector3): number {
  wallFollow(d, eye, look); const [j0, j1] = WALL_JOIN;
  // It cuts the corner of the square, on the inside of the truck's bend, with the wall before it on the slant, and comes round behind the truck as the road straightens.
  if (d < 0) { const k = mvEase(d, WALL_CUT[0][0], WALL_CUT[0][0] + 1.6) * (1 - mvEase(d, -1.9, 0)); eye.lerp(wallRow(WALL_CUT, d, wallTmp), k); look.lerp(wallAim.set(mvKeys(WALL_CUT, d, 4), 3.4, mvKeys(WALL_CUT, d, 5)), k); return 50; }
  // From when the truck is at the wall the camera slows, and then goes its own way.
  wallFollow(0, wallWas, wallSeen); const { x, y, z } = wallWas, last = WALL_PATH[2]; eye.lerp(wallRow([[-1, x - 9, y, z], [0, x, y, z], ...WALL_PATH, [last[0] + 3, last[1] + 30, 12, 6]], d, wallTmp), mvEase(d, 0, 1.2) * (1 - mvEase(d, j0, j1)));
  look.lerp(wallRow(WALL_LOOK, d, wallAim), mvEase(d, 0, 2) * (1 - mvEase(d, j0, j1))); return mvKeys([[0, 50], [2.4, WALL_FOV], [j0 + 1, WALL_FOV], [j1, 50]], d);
}

export const marvelWall: MarvelMaker = function* (mats, seed) {
  const root = new THREE.Group(), square = new THREE.Group(), inks = mvInks(mats), dark = mvShadeMaterial(); root.add(square);
  const S = new MvSet(), chunks = new Map<string, Batch>(); yield* wallSquare(S, (x, z, part) => { const k = part ?? `${Math.floor(x / 70)},${Math.floor(z / 40)}`; let b = chunks.get(k); if (!b) chunks.set(k, b = new Batch()); return b; }); yield;
  square.add(yield* S.meshes(inks, dark)); const rows = new Map<string, THREE.Mesh>(); for (const [k, b] of chunks) { rows.set(k, b.build(inks.facade)!); yield; } const first = rows.get("first")!, last = rows.get("last")!; square.add(...rows.values()); yield;
  // The street that the truck comes by, turned on to its slant, and the street beyond.
  const come = new MvSet(), IN = wallPlace(0); yield* mvStreet(come, MARVEL_MOUTH, WALL_IN - WALL_SHORT, seed, { ends: ["street", "street"], back: true }); const slant = yield* come.meshes(inks, dark), back = new THREE.Group();
  back.rotation.y = IN.turn; back.position.set(IN.x, 0, IN.z); back.updateMatrix(); back.matrix.invert().decompose(slant.position, slant.quaternion, slant.scale); square.add(slant); yield;
  const end = wallWay.length - WALL_OUT, on = new MvSet(); yield* mvStreet(on, WALL_STREET, end - MARVEL_MOUTH, seed + 11, { ends: ["gap", "street"], back: true }); square.add(yield* on.meshes(inks, dark)); yield;
  const more = new MvSet(); yield* mvStreet(more, end + MARVEL_MOUTH, end + 90, seed + 23, { ends: ["street", "party"] }); mvFlat(more.solid, end - MARVEL_MOUTH, -60, end + MARVEL_MOUTH, 60, 0, MV_INK.road); const beyond = yield* more.meshes(inks, dark); square.add(beyond); yield;
  const house = wallHouse(inks, dark); square.add(house.holder); yield;

  const near = new THREE.Vector3(), look = new THREE.Vector3(), spare = new THREE.Vector3(), whole = 2.4, arrived = (t: number) => t - WALL_T0 > 9, weight = (t: number) => mvEase(t, 0, whole) * (1 - mvEase(t - WALL_T0, 9, 11.8));
  return {
    way: wallWay, root,
    frame(t, _truck, _eye, sky) {
      const d = t - WALL_T0, p = wallPlace(t); square.rotation.y = p.turn; square.position.set(p.x, 0, p.z); wallFilm(mvClamp(d, ...WALL_SPOT), house.spot, spare); wallFilm(d, near, look);
      house.paint.visible = near.x < 0; house.material.uniforms.uDay.value = mvMix(1, 0.2, sky.night); beyond.visible = last.visible = !arrived(t); first.visible = t >= whole; slant.visible = d < 0; dark.opacity = mvMix(0.38, 0.1, sky.night);
    },
    town: (t) => ({ shown: t < whole || arrived(t), past: arrived(t), lays: true }),
    camera(t, L) {
      const p = wallPlace(t), out = (v: THREE.Vector3) => { [v.x, v.z] = mvPlaced(p, v.x, v.z); };
      L.fov = wallFilm(t - WALL_T0, L.eye, L.aim); out(L.eye); out(L.aim); L.fog = WALL_FOG; mvSun(L, weight(t), p.turn); return weight(t);
    },
    dispose() { house.target.dispose(); mvDispose(root, [inks, dark, house.material]); },
  };
};
