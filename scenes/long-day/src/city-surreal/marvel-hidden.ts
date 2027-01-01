// Out of sight, not there: great things stand across the road, and each is gone once a lamp or a clipped yew by the lens has passed in front of it.
//
// Each thing has a list of **wipers**, the posts by the camera's way that take it out of sight or bring it back. A thing is cut by the upright plane through the eye and the wiper's middle, so what the wiper has
// passed over in the picture is gone and what it has not reached yet is there. The cut is therefore always behind the wiper, however thin that is. The thing's shadow is cut by the same plane.
import * as THREE from "three@0.187.0";
import type { MarvelMaker } from "./marvel-show.ts";
import type { MvWalker } from "./marvel-view-kit.ts";
import { HIDDEN_ENDS, HIDDEN_LAG, hiddenAt, hiddenWay, hiddenX } from "./marvel-hidden-way.ts";
import { MARVEL_MOUTH } from "./marvels.ts";
import { MV_CAST, MV_INK, MV_LAMP_Y, MvSet, MvShades, MvWalkers, mvDispose, mvFlat, mvHouse, mvInks, mvLamp, mvLevel, mvMix, mvPerson, mvShadeMaterial, mvStreet, mvSun, mvTree } from "./marvel-view-kit.ts";
import { mvEase, mvKeys } from "./marvel-view-way.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { hash2 } from "../rng.ts";

const HIDDEN_GREEN = [-44, 101] as const;                          // m: where the green lies beside the street
const HIDDEN_POST = 8.1, HIDDEN_TALL = 1.12;    // the z of the lamps on the green's edge (m), and how much taller than the town's others they are
const HIDDEN_LAMPS = [-29, -15.5, 11.5, 25, 38.5, 52, 65.5, 79, 92.5];   // m
const HIDDEN_FOG = 1.6;                                            // how many times as far as in the town one sees over the green

// ---- What stands in the road ----
interface HiddenThing { kind: "hat" | "apple"; x: number; wipers: readonly (readonly [x: number, z: number, back: boolean])[] }
const HIDDEN_THINGS: readonly HiddenThing[] = [
  { kind: "apple", x: 9.4, wipers: [[-4.8, 9.9, false]] }, { kind: "hat", x: 36.4, wipers: [[25, HIDDEN_POST, false]] }, { kind: "apple", x: 63.4, wipers: [[52, HIDDEN_POST, false], [65.5, HIDDEN_POST, true]] },
];
// Draws a thing, and returns the points that its shadow and its width in the picture are worked out from.
function hiddenThing(b: Batch, kind: HiddenThing["kind"], x: number): number[][] {
  const hat = kind === "hat", [r, h] = hat ? [5.2, 6] : [4.3, 7.9];
  const P: [number, number][] = hat ? [[0, 0.04], [0.7, 0.04], [0.88, 0.07], [0.98, 0.15], [1, 0.2], [0.94, 0.17], [0.8, 0.115], [0.69, 0.12], [0.68, 0.3], [0.69, 0.55], [0.66, 0.76], [0.55, 0.91], [0.34, 0.985], [0, 1]]
    : [[0, 0.1], [0.16, 0.05], [0.36, 0], [0.56, 0.05], [0.76, 0.19], [0.92, 0.39], [1, 0.62], [0.96, 0.8], [0.82, 0.93], [0.6, 0.99], [0.38, 0.98], [0.18, 0.91], [0, 0.86]];
  if (hat) { b.lathe("hiddenHat", P, x, 0, 0, r, h, 0x25272d, 40); b.lathe("hiddenBand", [[1, 0], [1, 1]], x, h * 0.13, 0, r * 0.69, h * 0.17, 0x5a5d66, 40); }
  else { b.lathe("hiddenApple", P, x, 0, 0, r, h, 0x86ad3e, 40); b.boxR(x - 0.1, h + 0.25, 0, 0.3, 1.9, 0.3, 0x4a3826, 0.1, 0, 0.18); }
  return P.flatMap(([q, y]) => Array.from({ length: 16 }, (_, i) => [x + Math.cos(i / 8 * Math.PI) * q * r, y * h, Math.sin(i / 8 * Math.PI) * q * r]));
}
// A material like `from` that draws only what lies on the side of the upright plane `cut` (x, z and a distance, in the marvel's frame) where its value is above 0.
function hiddenCut(from: THREE.Material, cut: { value: THREE.Vector3 }, at: { value: number }): THREE.Material {
  const m = from.clone();
  m.onBeforeCompile = (sh, r) => {
    from.onBeforeCompile(sh, r); sh.uniforms.uHiddenCut = cut; sh.uniforms.uHiddenAt = at;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vHidden;\nuniform float uHiddenAt;").replace("#include <project_vertex>", "#include <project_vertex>\nvHidden = vec2(transformed.x + uHiddenAt, transformed.z);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vHidden;\nuniform vec3 uHiddenCut;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (dot(uHiddenCut.xy, vHidden) + uHiddenCut.z < 0.0) discard;");
  };
  m.customProgramCacheKey = () => from.customProgramCacheKey() + "|hidden";
  return m;
}

// ---- The street ----
function* hiddenStreet(S: MvSet): Generator<void, void, void> {
  const g = S.solid, F = S.facade, [a, e] = HIDDEN_GREEN, grass = mvLevel(MV_INK.grass), [j0, j1] = HIDDEN_ENDS; let n = 40;
  // The green, a path across it, and a terrace beyond that closes the view from behind the truck.
  mvFlat(g, a, 9, e, 25, CURB_H - 0.01, grass); mvFlat(g, a, 27.4, e, 60, CURB_H - 0.01, grass); S.flags.push([a, 25, e, 27.4, CURB_H]); mvFlat(g, j0 + 9, 60, j1 - 9, 110, CURB_H - 0.02, mvLevel(MV_INK.lot));
  for (let x = a, w = (e - a) / 22; x < e - 1; x += w) mvHouse(F, ["backrow", "rwupborwpu"[Math.floor(hash2(++n, 7) * 10)], hash2(n, 9) < 0.4 ? 3 : 2, w], x + w / 2, 60, 0, -1, n);
  yield;
  // (The lamps on the green's edge are a little taller than the town's others.)
  for (const x of HIDDEN_LAMPS) { const q = new Batch(); mvLamp(q, 0, 0, 0); const m = q.take(); for (let i = 0; i < m.pos.length; i++) m.pos[i] *= HIDDEN_TALL; g.stamp(m, x, CURB_H, HIDDEN_POST, 0); S.lamps.push(x, CURB_H + MV_LAMP_Y * HIDDEN_TALL, HIDDEN_POST); }
  // The clipped yew, broad and close to the ground.
  g.lathe("hiddenYew", [[0.78, 0], [0.92, 0.1], [1, 0.26], [0.99, 0.45], [0.9, 0.66], [0.72, 0.83], [0.42, 0.95], [0, 1]], -4.8, CURB_H, 9.9, 1.95, 5.8, 0x46553f, 22);
  for (let i = 0; i < 9; i++) { const x = a + 6 + i * 16.4; if (hash2(i, 8) < 0.75) mvTree(g, x, CURB_H, 40 + 12 * hash2(i, 9), 7.5, 0.35, 8); }
  for (const x of [-26, 20, 88]) { g.span(x - 1, CURB_H + 0.42, 23.3, x + 1, CURB_H + 0.5, 23.9, 0x6b553d); g.span(x - 1, CURB_H + 0.55, 23.85, x + 1, CURB_H + 1, 23.92, 0x6b553d); for (const k of [-0.8, 0.8]) g.span(x + k - 0.05, CURB_H, 23.35, x + k + 0.05, CURB_H + 0.42, 23.9, MV_INK.iron); }
  // Somebody on the far pavement looks at each thing.
  HIDDEN_THINGS.forEach((q, i) => { const p = new Batch(); mvPerson(p, [0x23252b, 0x4a2a28, 0x23252b][i]); g.stamp(p.take(), q.x - 6.6, CURB_H, -7.6, 0.9); });
}
const HIDDEN_WALK: readonly MvWalker[] = [
  { way: [[-60, -8.4], [140, -8.4]], pace: 1.3, d0: 30, coat: 0x1c1e24 }, { way: [[140, -7.6], [-60, -7.6]], pace: 1.2, d0: 60, coat: 0x5a2a28 }, { way: [[170, -8.2], [20, -8.2]], pace: 1.2, d0: 40, coat: 0x2a2c32 },
  { way: [[60, 7.1], [165, 7.1]], pace: 1.2, d0: 50, coat: 0x26303a }, { way: [[98, 26], [-40, 26]], pace: 1.2, d0: 12, coat: 0x24221f },
];

// ---- The camera ----
// Out over the green beside the truck, along behind the lamps, and in behind the truck as it draws ahead. Each key is [s, x, y, z, x, y, z, fov]: its place and the point it looks at, with both x from the truck's rear axle.
const HIDDEN_TAKE = [
  [0, -13.5, 10, 6, 16, 1, 1, 48], [0.9, -13.2, 9.2, 7, 16, 1.2, 1, 48], [3.2, -3, 2.6, 14.5, 9.5, 3.3, 0, 42], [10.2, -2.5, 2.6, 14.5, 9.5, 3.3, 0, 42], [11.9, -3.8, 2.6, 14.6, -1.5, 3.3, 0, 44], [13.2, -4.2, 2.6, 15, -5.5, 3.2, 0, 46],
  [14.4, -9.4, 3.8, 17.5, -7, 2.9, 0, 47], [15.9, -12.9, 8.5, 12, 7, 1.8, 1, 48], [17.8, -12.7, 13, 3, 24, 0, 1.5, 50], [20, -12.7, 13, 3, 24, 0, 1.5, 50],
];
// Puts the camera of `t` into `eye` and `aim`, in the set's frame, and returns its field of view.
function hiddenFilm(t: number, eye: THREE.Vector3, aim: THREE.Vector3): number {
  const x = hiddenX(t), k = (j: number) => mvKeys(HIDDEN_TAKE, t - HIDDEN_LAG, j); eye.set(x + k(1), k(2), k(3)); aim.set(x + k(4), k(5), k(6)); return k(7);
}

export const marvelHidden: MarvelMaker = function* (mats, seed) {
  const root = new THREE.Group(), set = new THREE.Group(), inks = mvInks(mats), dark = mvShadeMaterial(), [j0, j1] = HIDDEN_ENDS, [g0, g1] = HIDDEN_GREEN, at = { value: 0 }, eye = new THREE.Vector3(), aim = new THREE.Vector3(); root.add(set);
  const green = new MvSet(); yield* hiddenStreet(green); set.add(yield* green.meshes(inks, dark)); yield;
  // The street that the truck comes by, the one beside the green, the one it leaves by, and a little of the one after that.
  const near = new MvSet(); yield* mvStreet(near, j0 + MARVEL_MOUTH, g0, seed, { ends: ["street", "gap"], back: true, sides: [1] }); set.add(yield* near.meshes(inks, dark)); yield;
  const long = new MvSet(); yield* mvStreet(long, j0 + MARVEL_MOUTH, j1 - MARVEL_MOUTH, seed + 5, { ends: ["street", "street"], back: true, sides: [-1] }); set.add(yield* long.meshes(inks, dark)); yield;
  const last = new MvSet(); yield* mvStreet(last, g1, j1 - MARVEL_MOUTH, seed + 11, { ends: ["gap", "street"], back: true, sides: [1] }); set.add(yield* last.meshes(inks, dark)); yield;
  const more = new MvSet(); yield* mvStreet(more, j1 + MARVEL_MOUTH, j1 + 90, seed + 23, { ends: ["street", "party"] }); mvFlat(more.solid, j1 - MARVEL_MOUTH, -60, j1 + MARVEL_MOUTH, 60, 0, MV_INK.road); const beyond = yield* more.meshes(inks, dark); set.add(beyond); yield;
  const folk = new MvWalkers(HIDDEN_WALK, inks.solid, () => CURB_H); set.add(folk.root);
  // The things, each with its plane, and when each of its wipers begins and ends its pass.
  const things: { hold: THREE.Group; cut: { value: THREE.Vector3 }; passes: { x: number; z: number; back: (typeof HIDDEN_THINGS)[number]["wipers"][number][2]; from: number; to: number }[]; body: THREE.Material; shade: THREE.Material }[] = [];
  for (const { kind, x, wipers } of HIDDEN_THINGS) {
    const b = new Batch(), cast = hiddenThing(b, kind, x), shades = new MvShades(), cut = { value: new THREE.Vector3() }, hold = new THREE.Group(), body = hiddenCut(inks.solid, cut, at), shade = hiddenCut(dark, cut, at); shades.cast(cast, 0.01); hold.add(b.build(body)!, shades.build(shade)!); set.add(hold);
    // (How far a wiper at (w, z) has gone over the thing at time t, by the bearings from the eye: below 0 before it, and over 1 after it.)
    const points = cast.flatMap(([a, y, c]) => [[a, c], [a + MV_CAST[0] * y, c + MV_CAST[1] * y]]), over = (t: number, w: number, z: number) => { hiddenFilm(t, eye, aim); const to = (a: number, c: number) => Math.atan2(a - eye.x, eye.z - c), B = points.map(([a, c]) => to(a, c)), lo = Math.min(...B), hi = Math.max(...B); return (hi - to(w, z)) / (hi - lo); };
    const passes: (typeof things)[number]["passes"] = []; let tries = 0; for (const [w, z, back] of wipers) { yield; let from = NaN, to = NaN; for (let t = HIDDEN_LAG; t < hiddenWay.secs && isNaN(to); t += 0.02) { if (++tries % 100 === 0) yield; const u = over(t, w, z); if (isNaN(from) && u > 0 && u < 0.4) from = t; if (!isNaN(from) && u >= 1) to = t; } passes.push({ x: w, z, back, from, to }); }
    things.push({ hold, cut, passes, body, shade }); yield;
  }

  const whole = 2.4, over = hiddenWay.secs - 1.6, arrived = (t: number) => t >= over, weight = (t: number) => mvEase(t, 0, whole) * (1 - mvEase(t, over, hiddenWay.secs));
  return {
    way: hiddenWay, root,
    frame(t, _truck, _eye, sky) {
      set.position.x = at.value = hiddenAt(t); hiddenFilm(t, eye, aim); eye.x += at.value; folk.frame(t); beyond.visible = !arrived(t); dark.opacity = mvMix(0.38, 0.1, sky.night);
      for (const { hold, cut, passes, shade } of things) {
        let there = true, pass: (typeof passes)[number] | null = null; for (const w of passes) { if (t >= w.to) there = w.back; else if (t >= w.from) pass = w; }
        hold.visible = there || !!pass; shade.opacity = dark.opacity; cut.value.set(0, 0, 1);
        // (The plane faces the side of the picture that is still to be passed over, or, for a thing that comes back, the side that has been.)
        if (pass) { const dx = pass.x + at.value - eye.x, dz = pass.z - eye.z, k = (pass.back ? 1 : -1) / Math.hypot(dx, dz); cut.value.set(-dz * k, dx * k, (dz * eye.x - dx * eye.z) * k); }
      }
    },
    town: (t) => ({ shown: t < whole || arrived(t), past: arrived(t), lays: true }),
    camera(t, L) { L.fov = hiddenFilm(t, L.eye, L.aim); L.eye.x += hiddenAt(t); L.aim.x += hiddenAt(t); L.fog = HIDDEN_FOG; mvSun(L, weight(t)); return weight(t); },
    dispose() { mvDispose(root, [inks, dark, ...things.flatMap((q) => [q.body, q.shade])]); },
  };
};
