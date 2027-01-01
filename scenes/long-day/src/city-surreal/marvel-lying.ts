// The house that lies in the road. A tall terrace house closes the street ahead. It is really a picture laid flat over the road and the square, stretched away from
// the **eye point**, from which alone it stands upright. The truck drives over the front door and up the house, off its top and on along the road, while the camera leaves the eye point and
// sees the house lying whole on the ground. It then comes down behind the truck again, in the ordinary street beyond the square.
//
// Until the camera is at the eye point, the house stands there as it seems to. From the eye point the two look the same, so nothing shows of the moment (`laid`) at which the picture takes its place.
import * as THREE from "three@0.187.0";
import type { MarvelMaker } from "./marvel-show.ts";
import type { MvHouse, MvWalker } from "./marvel-view-kit.ts";
import { LYING_CLOCK, LYING_EXTRA, LYING_MOVED, LYING_X, lyingAt, lyingWay } from "./marvel-lying-way.ts";
import { MARVEL_MOUTH } from "./marvels.ts";
import { MV_INK, MV_LAMP_Y, MvSet, MvWalkers, mvCurve, mvDispose, mvFlat, mvHouse, mvInks, mvLamp, mvLevel, mvMix, mvShadeMaterial, mvStreet, mvSun, mvTree } from "./marvel-view-kit.ts";
import { mvEase } from "./marvel-view-way.ts";
import { shade } from "../colour.ts";
import { Batch } from "../geom.ts";
import { CURB_H, LOT_TOP } from "../grid.ts";

// Places here are along the picture from the end of the first street (LYING_X), and times are on the camera's clock (LYING_CLOCK).
const LYING = { front: 20, part: 3, far: 118, on: 128, lane: 3, tail: 1.8, end: 230 };   // m: the house's front, the far terrace's, where the street goes on, the truck's line, its tail behind its rear axle and the far junction. `part` is when the camera leaves the eye point (s)
const LYING_FILM = { back: 13, high: 19, rest: { back: 11, high: 13, ahead: 24, fov: 50 }, away: [3, 5], home: [11.4, 17.4] } as const;   // m behind the truck's tail and up, on the way to the eye point and in the street beyond, and when the camera leaves the one and comes to the other
// The camera's move between them: the time, the eye and the point looked at in metres, and the field of view.
const LYING_MOVE = [[3, 0, 9, -3, 26, 0, 3, 54], [5, 18.5, 3.4, -4, 36, 0.5, 2.4, 58], [6.6, 30, 4.6, -6, 47, 0, 2, 56], [8, 30, 15, -7.5, 50, 0, 2, 54], [10.2, 11, 34, -14, 47, 0, 2, 54], [13, 8, 36, -15, 48, 0, 2, 54]] as const;
const LYING_GAP = [-9, 10.6] as const, LYING_TOP = 13.75;   // m: the ends of the picture's three houses across the street, and the top of the tall one's parapet
// The houses in the picture from the left. The truck's line runs through the middle one's door.
const LYING_ROW: readonly { house: MvHouse; door: number; design: readonly [number, number, number] }[] = [
  { house: ["plainterrace", "p", 2, 6.4], door: -0.25, design: [915, 0x24324a, 0x43484f] }, { house: ["tallhouse", "r", 4, 7.4], door: -0.26, design: [945, 0x24324a, 0x4b5057] }, { house: ["lowhouse", "b", 2, 5.8], door: 0.25, design: [586, 0x5a2a28, 0x43484f] },
];
const LYING_TERRACE: readonly MvHouse[] = [["plainterrace", "r", 3, 6.6], ["lowhouse", "p", 2, 6], ["orielhouse", "w", 3, 6.8], ["crowstepgable", "u", 2, 6.4], ["plainterrace", "b", 2, 6.6], ["lowhouse", "o", 2, 6], ["leadmansard", "w", 2, 7], ["plainterrace", "u", 3, 6.4], ["lowhouse", "r", 2, 6.2], ["crowstepgable", "p", 2, 6.6], ["plainterrace", "o", 2, 6.4]];

// The picture is the true solid houses, each point moved along its line from the eye point to the ground once `lie` is 1. The movement is projective, so straight edges stay straight, and the weight q is
// passed on as the clip position's own w, so colours and windows stay fixed to their walls. Its light is that of the standing houses, and so is its haze wherever the camera is farther from the picture than that.
// Every point then lies on the ground, so its depth is taken from its distance in the standing house instead: the picture is drawn after the ground alone, with a depth of its own that is cleared before and after it.
function lyingMaterial(base: THREE.Material, eye: { value: THREE.Vector3 }, lie: { value: number }): THREE.Material {
  const mat = base.clone();
  mat.onBeforeCompile = (sh, r) => {
    base.onBeforeCompile(sh, r); sh.uniforms.uLyingEye = eye; sh.uniforms.uLyingLie = lie;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uLyingEye; uniform float uLyingLie;")
      .replace("#include <project_vertex>", `#include <project_vertex>
  if (uLyingLie > 0.5) { vec3 ray = transformed - uLyingEye; float q = -ray.y / uLyingEye.y; vec4 at = modelViewMatrix * vec4(uLyingEye * q + ray, q);
    mvPosition = vec4(at.xyz / q, 1.0); gl_Position = projectionMatrix * at; gl_Position.z = -0.3; }`)
      .replace("#include <fog_vertex>", "#include <fog_vertex>\n#ifdef USE_FOG\nif (uLyingLie > 0.5) vFogDepth = min(vFogDepth, distance(transformed.xz, uLyingEye.xz));\n#endif");
  };
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + "|lying";
  return mat;
}

export const marvelLying: MarvelMaker = function* (mats, seed) {
  const F = LYING, FILM = LYING_FILM, root = new THREE.Group(), set = new THREE.Group(), inks = mvInks(mats), dark = mvShadeMaterial(), v3 = () => new THREE.Vector3(); root.add(set);
  const rearAt = (c: number) => lyingAt(c + LYING_CLOCK) - LYING_X, eyeAt = (c: number, out: THREE.Vector3) => out.set(rearAt(c) - F.tail - FILM.back, FILM.high, F.lane), E = eyeAt(F.part, v3());
  const slope = LYING_GAP.map((z) => (z - E.z) / (F.front - E.x)), G = LOT_TOP + 0.02;
  // The street up to the crossing, and the ground of the crossing and the square, which is drawn before the picture.
  const first = new MvSet(); yield* mvStreet(first, MARVEL_MOUTH - LYING_X, 0, seed, { ends: ["street", "street"], back: true, plant: [MARVEL_MOUTH - LYING_X, -2] }); yield;
  const ground = new MvSet(), b = ground.solid, K = 0.3, SIDE = 150;
  ground.setts.push([0, -5.55, F.on, 5.55, 0], [3.45, 5.55, 14.55, SIDE, 0, 1], [3.45, -SIDE, 14.55, -5.55, 0, 1]);
  for (const s of [-1, 1]) {
    const span = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, ink: number) => b.span(x0, y0, Math.min(s * z0, s * z1), x1, y1, Math.max(s * z0, s * z1), ink), kerb = MV_INK.kerb;
    for (const x of [3, 14.55]) ground.setts.push([x, Math.min(s * 5.55, s * SIDE), x + 0.45, Math.max(s * 5.55, s * SIDE), 0, 1, 0.7]);
    for (const [x0, x1] of [[0, 3], [15, F.on]]) { ground.setts.push([x0, Math.min(s * 5.55, s * 6), x1, Math.max(s * 5.55, s * 6), 0, 0, 0.7]); span(x0, 6, x1, 6 + K, -0.05, CURB_H + 0.005, kerb); }
    for (const x of [3 - K, 15]) span(x, 6 + K, x + K, SIDE, -0.05, CURB_H + 0.005, kerb);
    ground.flags.push([0, Math.min(s * 6.3, s * 9.4), 3 - K, Math.max(s * 6.3, s * 9.4), CURB_H], [0, Math.min(s * 9.4, s * SIDE), 3 - K, Math.max(s * 9.4, s * SIDE), CURB_H, 1], [15 + K, Math.min(s * 6.3, s * SIDE), 18, Math.max(s * 6.3, s * SIDE), CURB_H, 1]);
    // The square, in broad pale slabs.
    for (let x = 18; x < F.on - 0.1; x += 8) for (let z = 6 + K, i = Math.round(x / 8); z < SIDE; z += 8, i++) b.boxTop(Math.min(x + 4, (x + F.on) / 2), G, s * (z + 4), Math.min(8, F.on - x), 0.02, 8, mvLevel(shade(0xa39f92, i % 2 ? 1.02 : 0.985)));
    mvFlat(b, F.on, Math.min(s * 60, s * SIDE), F.on + 90, Math.max(s * 60, s * SIDE), LOT_TOP, mvLevel(MV_INK.lot));
  }
  const floor = yield* ground.meshes(inks, dark); floor.traverse((o) => { o.renderOrder = -8; }); set.add(floor); yield;
  // The two lines of houses across the view: the row that the tall house seems to belong to, its ends cut along the lines of sight so that no end wall shows from the eye point, and the far terrace.
  const stand = new MvSet(), across = (line: number, n: number, cut: boolean) => {
    for (const s of [-1, 1]) {
      const m = stand.facade.mark(), k = slope[s < 0 ? 0 : 1]; let z: number = LYING_GAP[s < 0 ? 0 : 1];
      for (let i = 0; i < n; i++) { const h = LYING_TERRACE[(i * 3 + (s < 0 ? 1 : 5)) % LYING_TERRACE.length], end = i ? "party" : "gap"; mvHouse(stand.facade, h, line, z + s * h[3] / 2, -1, 0, seed * 61 + line + i * 2 + s, s < 0 ? [end, "party"] : ["party", end]); z += s * h[3]; }
      if (cut) { const { pos } = stand.facade.view(); for (let o = m * 3; o < pos.length; o += 3) if (pos[o] > line) pos[o + 2] += (pos[o] - line) * k; }
    }
  };
  across(F.front, 12, true); yield; across(F.far, 17, false); yield;
  for (const [x, z] of [[52, -34], [70, -52], [88, -36], [104, -62], [60, -76], [96, -96], [54, 40], [72, 62], [90, 38], [106, 70], [64, 88], [98, 104]]) mvTree(stand.solid, x, G, z, 7);
  for (const x of [84, 104]) for (const z of [-6.75, 6.75]) { mvLamp(stand.solid, x, CURB_H, z); stand.lamps.push(x, CURB_H + MV_LAMP_Y, z); }
  yield* mvStreet(stand, F.on, F.end - MARVEL_MOUTH, seed + 11, { ends: ["street", "street"], back: true }); yield;
  const more = new MvSet(); yield* mvStreet(more, F.end + MARVEL_MOUTH, F.end + 60, seed + 23, { ends: ["street", "party"] }); mvFlat(more.solid, F.end - MARVEL_MOUTH, -60, F.end + MARVEL_MOUTH, 60, 0, MV_INK.road); yield;
  const beyond = yield* more.meshes(inks, dark); set.add(yield* first.meshes(inks, dark), yield* stand.meshes(inks, dark), beyond); yield;

  // The picture. It has no chimneys on its tall house, which come so near the eye point's height that they would run on for 100 m, and it does not show the roof behind that house's parapet,
  // which from any other side would look like a box and two fins standing in the road.
  const paint = new Batch(); { let z: number = LYING_GAP[0]; for (const { house, door, design } of LYING_ROW) { mvHouse(paint, house, F.front, z + house[3] / 2, -1, 0, 0, undefined, { door, design, d: house[2] > 3 ? 5 : undefined }); z += house[3]; } }
  const { pos } = paint.view();
  for (let o = 0; o < pos.length; o += 9) if (Math.max(pos[o + 1], pos[o + 4], pos[o + 7]) > LYING_TOP) for (let j = 3; j < 9; j++) pos[o + j] = pos[o + j % 3];
  for (let o = 0; o < pos.length; o += 3) if (pos[o + 1] > LYING_TOP - 1.6 && pos[o] > F.front + 0.6) pos[o] = F.front + 0.6;
  // It brings the pavement before its doors with it.
  paint.span(F.front - 5, -0.02, LYING_GAP[0], F.front - 4.7, 0.02, LYING_GAP[1], MV_INK.kerb);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 14; j++) paint.boxTop(F.front - 4.7 + (i + 0.5) * 1.2, -0.03, LYING_GAP[0] + (j + 0.5) * 1.4, 1.2, 0.1, 1.4, mvLevel(shade(MV_INK.flag, (i + j) % 2 ? 1.04 : 0.95)));
  const eye = { value: E.clone() }, lie = { value: 0 }, ink = lyingMaterial(inks.facade, eye, lie), picture = paint.build(ink)!; picture.frustumCulled = false; set.add(picture);
  picture.onBeforeRender = (r) => { if (lie.value) r.clearDepth(); }; picture.onAfterRender = (r) => { if (lie.value) r.clearDepth(); };

  const [left, right] = ([[-1, slope[0]], [1, slope[1]]] as const).map(([s, k]) => (x: number, out: number): [number, number] => [x, E.z + (x - E.x) * k + s * out]);
  const C = [0x2f333a, 0x5a2a28, 0x494d3f, 0x8a7455, 0xa06a62], folk: MvWalker[] = [
    { coat: C[0], way: [[-50, -7.9], [220, -7.9]], d0: 66, pace: 1.35 }, { coat: C[1], way: [[-50, 7.6], [220, 7.6]], d0: 62, pace: 1.2 }, { coat: C[3], way: [[0, -7.9], [-50, -7.9]], d0: 8, pace: 1.2 },
    { coat: C[4], way: [left(36, 1), right(40, 1)], d0: -4, pace: 1.35 }, { coat: C[2], way: [left(60, 1), right(52, 1)], d0: -4, pace: 1.4 }, { coat: C[3], way: [right(38, 1), left(62, 1)], d0: -4.5, pace: 1.3 }, { coat: C[1], way: [left(84, 1), right(80, 1)], d0: -6, pace: 1.35 }, { coat: C[0], way: [right(62, 1), left(40, 1)], d0: -5, pace: 1.4 },
    { coat: C[3], way: [[130, 7.7], [220, 7.7]], d0: 6, pace: 1.2 }, { coat: C[1], way: [[190, -7.7], [90, -7.7]], d0: 6, pace: 1.1 }, { coat: C[2], way: [[210, 7.8], [90, 7.8]], d0: 6, pace: 1.3 }, { coat: C[4], way: [[145, -7.8], [220, -7.8]], d0: 6, pace: 1.2 },
  ];
  const people = new MvWalkers(folk, inks.solid, (x, z) => Math.abs(z) < 6 || (x > 3 && x < 15) || (x > 19 && x < 80 && z > left(x, 0)[1] && z < right(x, 0)[1]) ? 0.02 : CURB_H); set.add(people.root);

  const near = v3(), look = v3(), to = v3(), laid = 1, whole = 3.4, weight = (t: number) => mvEase(t, 0, whole) * (1 - mvEase(t - LYING_CLOCK, 18, 21));
  // The camera at `c` on its clock, in the set's frame, and its field of view.
  const film = (c: number) => {
    const x = rearAt(c), w = mvEase(c, ...FILM.away), h = mvEase(c, ...FILM.home), k = mvCurve(LYING_MOVE, c), rest = FILM.rest;
    eyeAt(c, near).lerp(to.set(k[0], k[1], k[2]), w); look.set(x + 20, 0, F.lane * 0.5).lerp(to.set(k[3], k[4], k[5]), w);
    near.lerp(to.set(x - F.tail - rest.back, rest.high, F.lane), h); look.lerp(to.set(x + rest.ahead, 0, F.lane * 0.5), h);
    return mvMix(mvMix(50, k[6], w), rest.fov, h);
  };
  const shift = (t: number) => LYING_X - (t >= LYING_MOVED ? LYING_EXTRA : 0), arrived = (t: number) => t - LYING_CLOCK > 17.4;
  return {
    way: lyingWay, root,
    frame(t, _truck, _eye, sky) {
      const c = t - LYING_CLOCK; set.position.x = shift(t); eyeAt(Math.min(c, F.part), eye.value);
      lie.value = c >= laid ? 1 : 0; picture.renderOrder = lie.value ? -6 : 0; people.frame(c); beyond.visible = !arrived(t); dark.opacity = mvMix(0.38, 0.1, sky.night);
    },
    town: (t) => ({ shown: t < whole || arrived(t), past: arrived(t), lays: true }),
    camera(t, L) { L.fov = film(t - LYING_CLOCK); L.eye.copy(near); L.aim.copy(look); L.eye.x += shift(t); L.aim.x += shift(t); mvSun(L, weight(t)); return weight(t); },
    dispose() { mvDispose(root, [inks, ink, dark]); },
  };
};
