// What hangs over a street in the camera's map (src/occlusion.ts): a deck on two posts, declared
// overhead, is looked and driven under, hides what is above it and behind it, keeps a camera
// HANG_CLEAR under it and shows its posts to the side camera. Declared `open` it is not in the map,
// and left undeclared it stands as a wall to the ground.
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { OcclusionMap } from "../src/occlusion.ts";
import type { Overhead } from "../src/occlusion.ts";

let failed = false;
const check = (ok: boolean, what: string) => { if (!ok) { failed = true; console.log(`FAIL: ${what}`); } };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// A deck 60 m along x and 8 m across, its underside at 6.4 m and its top at 7.5 m, on posts 6.5 m out,
// with a parked car's height of something under it.
const b = new Batch();
b.span(0, 6.4, -4, 60, 7.5, 4, 0x808080);
for (const z of [-6.5, 6.5]) b.box(30, 3.2, z, 0.6, 6.4, 0.6, 0x808080);
b.span(29.6, 6.4, -7, 30.4, 7, 7, 0x808080);
b.span(10, 0.2, 2, 14, 1.5, 3.8, 0x808080);
const mesh = b.build(new THREE.MeshBasicMaterial())!;
const mapOf = (over: Overhead[] | "all" | null) => { const m = new OcclusionMap(), f = m.add(mesh, 0, 0, [], "city", null, 0, over); return { m, f }; };
const rect = { x0: 0, z0: -7, x1: 60, z1: 7, open: false };

for (const [how, over] of [["declared", [rect]], ["everywhere", "all"]] as [string, Overhead[] | "all"][]) {
  const { m, f } = mapOf(over);
  check(m.hanging === 1, `${how}: hanging is ${m.hanging}`);
  check(m.blocked(V(5, 4, 0), V(50, 1.5, 0)) === 0, `${how}: a low line along the street under the deck is blocked`);
  check(m.blocked(V(5, 13, 0), V(40, 1.5, 0)) > 0.1, `${how}: a line from over the deck to under it is clear`);
  check(m.clearance(V(20, 2.5, 0), 3) >= 3, `${how}: a camera 3.9 m under the deck has it against the lens`);
  check(m.clearance(V(20, 5.4, 0), 3) < 1.1, `${how}: a camera 1 m under the deck is called clear`);
  check(Math.abs(m.under(20, 7, 0) - 5.8) < 1e-3, `${how}: a camera in the deck is put at ${m.under(20, 7, 0)}, not 5.8`);
  check(m.under(20, 4, 0) === 4 && m.under(20, 13, 0) === 13 && m.under(20, 7, 20) === 7, `${how}: a camera clear of the deck is moved`);
  check(m.hangsAcross(V(5, 13, 0), V(40, 1.5, 0)) && !m.hangsAcross(V(5, 4, 0), V(50, 1.5, 0)), `${how}: hangsAcross is wrong`);
  check(m.hangsAcross(V(30, 2, -11.5), V(30, 1.5, 2), true) && !m.hangsAcross(V(30, 2, -11.5), V(30, 1.5, 2)) && !m.hangsAcross(V(20, 2, -11.5), V(20, 1.5, 2), true), `${how}: the posts are seen wrongly`);
  // (The car under the deck is as high as a car.)
  check(m.blocked(V(5, 3, 3), V(20, 3, 3)) === 0, `${how}: what stands under the deck reaches up to it`);
  m.remove(f); m.remove(f); check(m.hanging === 0 && m.under(20, 7, 0) === 7, `${how}: removed, it is still there`);
  m.restore(f); check(m.hanging === 1, `${how}: restored, it is not there`);
  m.clear(); check(m.hanging === 0, `${how}: cleared, it is still there`);
}
{
  const { m } = mapOf([{ ...rect, open: true }]);
  check(m.hanging === 0 && m.blocked(V(5, 13, 0), V(40, 1.5, 0)) === 0, "open: what is seen through hides something");
  const { m: w } = mapOf(null);
  check(w.hanging === 0 && w.blocked(V(5, 4, 0), V(50, 1.5, 0)) === 1, "undeclared: a deck is no longer solid to the ground");
}
console.log(failed ? "failed" : "ok: a declared deck is looked under, kept clear of and held up by its posts");
if (failed) (globalThis as any).process.exit(1);
