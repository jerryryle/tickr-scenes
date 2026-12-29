// Test: nobody in a people tube comes near its glass (docs/long-day-cities.md, "Its vehicles"), and the
// tubes and the streams keep to their rules. Every rider and everything in the letter pipes goes along every tube shape
// below and along those of each flown town in the catalogue, posed at moments a prime step apart, and all their
// corners are held against the glass as it is drawn: the eight sides between two of its rings. It fails if:
// 1. a corner is nearer than RIDER_CLEAR to the glass, or outside it;
// 2. two riders in one tube come nearer to each other than their trays are long;
// 3. a time looked at again shows other riders;
// 4. tubeHanging leaves a place of a tube over a street out of its boxes;
// 5. two vehicles of the background streams come within half a metre of each other at one height;
// 6. a rider reaches further from its middle than RIDER_HALF, or a thing in a letter pipe than POST_HALF, and so would vanish in sight.
import * as THREE from "three@0.187.0";
import "../src_world/designs/all.ts";
import { Batch } from "../src/geom.ts";
import { hoverRigs, eachStream, streamsOf } from "../src/city-scifi/hover.ts";
import { riderRigs } from "../src/city-scifi/riders.ts";
import { GLASS_R, PIPE_R, POST_HALF, RIDER_CLEAR, RIDER_HALF, tubeGuests, tubeHanging, TubeLine } from "../src/city-scifi/tubes.ts";
import type { TubePlace, TubeRun } from "../src/city-scifi/tubes.ts";
import { tubeFrame, tubeRing } from "../src/city-scifi/tubeview.ts";
import { catalogue } from "../src/world.ts";
import { fileOf } from "../src/cityplan.ts";

let tubeBad = 0;
const tubeFail = (m: string) => { if (tubeBad++ < 60) console.log(`FAIL ${m}`); };
const tubeSpot = (): TubePlace => ({ x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 });

// The tubeShapes: straight, level bends of 30 to 135 degrees, dives and climbs, an S, a bend while diving, and corners so
// near each other that their bends are the tightest there are.
const bend = (deg: number, dy = 0): TubeRun["at"] => { const a = deg * Math.PI / 180; return [[0, 0, 0], [30, dy, 0], [30 + 30 * Math.cos(a), 2 * dy, 30 * Math.sin(a)]]; };
const tubeShapes: [string, TubeRun["at"]][] = [
  ["straight", [[0, 0, 0], [40, 0, 0]]], ...[30, 60, 90, 120, 135].map((d): [string, TubeRun["at"]] => [`bend ${d}`, bend(d)]), ["left 90", bend(-90)],
  ["dive", [[0, 0, 0], [20, 0, 0], [40, -20, 0], [60, -20, 0]]], ["climb", [[0, 0, 0], [20, 0, 0], [40, 20, 0], [60, 20, 0]]],
  ["S", [[0, 0, 0], [20, 0, 0], [32, 0, 14], [54, 0, 14]]], ["bend in a dive", bend(90, -18)], ["tight", [[0, 0, 0], [10, 0, 0], [10, 0, 10], [20, 0, 10]]], ["into a building", [[0, 0, 0], [30, 0, 0], [30, 0, 4.6]]], ["out of one", [[0, 0, 4.6], [0, 0, 0], [30, 0, 0]]],
];
for (const c of catalogue()) for (const [i, r] of (fileOf(c)?.flown?.tubes ?? []).entries()) if (!r.post) tubeShapes.push([`${c.id} tube ${i}`, r.at]);

// Every corner of each rider's parts.
const riderList = riderRigs().map((rig) => ({ rig, post: ["ptParcel", "ptCapsule", "ptStick"].includes(rig.id), parts: rig.parts.map((build) => {
  const b = new Batch(); build(b); const P = b.build(new THREE.MeshBasicMaterial())!.geometry.attributes.position, seen = new Map<string, THREE.Vector3>();
  for (let v = 0; v < P.count; v++) { const p = new THREE.Vector3().fromBufferAttribute(P, v); seen.set(p.toArray().map((x) => x.toFixed(3)).join(), p); }
  return [...seen.values()];
}) }));

// How far p is inside the glass of L, near s along it: from the nearest of the sides of the lengths of glass round it.
const rowsOf = (L: TubeLine) => { const R = tubeRing(L.run.post ? PIPE_R : GLASS_R), q = tubeSpot(), m = new THREE.Matrix4(); return L.rings.map((s) => { tubeFrame(L.at(s, q), m); return { s, c: new THREE.Vector3(q.x, q.y, q.z), t: new THREE.Vector3(q.tx, q.ty, q.tz), at: R.map(([y, z]) => new THREE.Vector3(0, y, z).applyMatrix4(m)) }; }); };
const tri = new THREE.Triangle(), near = new THREE.Vector3(), norm = new THREE.Vector3(), mid = new THREE.Vector3();
function inside(rows: ReturnType<typeof rowsOf>, p: THREE.Vector3, s: number): number {
  let gap = Infinity;
  for (let i = 0; i + 1 < rows.length; i++) {
    const A = rows[i], B = rows[i + 1];
    if (B.s < s - 2 || A.s > s + 2) continue;
    const here = near.copy(p).sub(A.c).dot(A.t) >= 0 && near.copy(p).sub(B.c).dot(B.t) <= 0;
    for (let k = 0; k < 8; k++) for (const [a, b, c] of [[A.at[k], A.at[(k + 1) % 8], B.at[(k + 1) % 8]], [A.at[k], B.at[(k + 1) % 8], B.at[k]]]) {
      tri.set(a, b, c); tri.closestPointToPoint(p, near); const d = near.distanceTo(p);
      // (Which side of a side it is on tells only for the length it is in.)
      tri.getNormal(norm); if (norm.dot(mid.copy(A.c).add(B.c).multiplyScalar(0.5).sub(a)) < 0) norm.negate();
      gap = Math.min(gap, here && mid.copy(p).sub(a).dot(norm) < 0 ? -d : d);
    }
  }
  return gap;
}
const riderPoses = Array.from({ length: 4 }, () => new THREE.Matrix4()), riderM = new THREE.Matrix4(), riderFlip = new THREE.Matrix4().makeRotationX(Math.PI), pt = new THREE.Vector3();
// (How far out of a rider's middle line a corner is, towards the nearest of the eight sides. One NEAR of them or more within
// is held to be half that from the glass, which no bend here moves so far.)
const sideOf = (p: THREE.Vector3) => { const y = Math.abs(p.y), z = Math.abs(p.z); return Math.max(y, z, (y + z) * Math.SQRT1_2); };
const least = new Map<string, number>();
let riderCorners = 0;
for (const [name, at] of tubeShapes) for (const post of [false, true]) {
  const L = new TubeLine({ at, post }), rows = rowsOf(L), HALF = post ? POST_HALF : RIDER_HALF, q = tubeSpot(), R = post ? PIPE_R : GLASS_R, NEAR = post ? 0.3 : 0.6;
  for (const P of riderList) {
    if (P.post !== post) continue;
    let worst = Infinity, reach = 0, k = 0;
    for (let s = 1; s <= L.length - 1; s += L.length > 80 ? 1.7 : 0.7, k++) for (const turned of P.rig.id === "ptReader" ? [false, true] : [false]) {
      P.rig.pose({ odo: 0, v: 0, t: k * 0.37, seed: k * 11.3 }, riderPoses); tubeFrame(L.at(s, q), riderM); if (turned) riderM.multiply(riderFlip);
      P.parts.forEach((pts, i) => { const X = riderPoses[i]; for (const p of pts) { riderCorners++; pt.copy(p).applyMatrix4(X); reach = Math.max(reach, Math.abs(pt.x)); if (sideOf(pt) < R - NEAR) { worst = Math.min(worst, NEAR / 2); continue; } worst = Math.min(worst, inside(rows, pt.applyMatrix4(riderM), s)); } });
    }
    if (worst < RIDER_CLEAR) tubeFail(`${P.rig.id} comes within ${worst.toFixed(3)} m of the glass in ${name}${post ? ", a letter pipe" : ""}`);
    if (reach > HALF) tubeFail(`${P.rig.id} reaches ${reach.toFixed(2)} m from its middle in ${name}, more than ${HALF}`);
    least.set(P.rig.id, Math.min(least.get(P.rig.id) ?? Infinity, worst));
  }
}
console.log(`nearest to the glass (m), over ${tubeShapes.length} tubeShapes and ${riderCorners} riderCorners: ${[...least].map(([id, d]) => `${id} ${d.toFixed(2)}`).join(", ")}`);

// Who is in a tube: apart from each other, and the same at the same time.
const len = new Map(riderList.map((P) => { P.rig.pose({ odo: 0, v: 0, t: 0, seed: 0 }, riderPoses); let x0 = 0, x1 = 0; P.parts.forEach((pts, i) => pts.forEach((p) => { pt.copy(p).applyMatrix4(riderPoses[i]); x0 = Math.min(x0, pt.x); x1 = Math.max(x1, pt.x); })); return [P.rig.id, Math.max(-x0, x1)]; }));
const about = new Map<string, number>();
for (let id = 0; id < 12; id++) {
  const L = new TubeLine({ at: [[0, 0, 0], [150, 0, 0]], post: id % 3 === 2 }), list = (t: number) => { const out: { id: string; s: number }[] = []; tubeGuests(L, id, t, (g) => out.push({ id: g.id, s: g.s })); return out.sort((a, b) => a.s - b.s); };
  for (let t = 0; t < 900; t += 1.3) {
    const a = list(t); if (JSON.stringify(a) !== JSON.stringify(list(t))) tubeFail(`tube ${id} differs at ${t} s`);
    for (const g of a) about.set(g.id, (about.get(g.id) ?? 0) + 1);
    for (let i = 1; i < a.length; i++) if (a[i].s - a[i - 1].s < len.get(a[i].id)! + len.get(a[i - 1].id)!) tubeFail(`tube ${id} at ${t.toFixed(1)} s: ${a[i - 1].id} and ${a[i].id} are ${(a[i].s - a[i - 1].s).toFixed(2)} m apart`);
  }
}
for (const P of riderList) if (!about.has(P.rig.id)) tubeFail(`${P.rig.id} never comes along`);

// What hangs over a street.
const nodes = [{ id: 1, x: 0, z: 0 }, { id: 2, x: 60, z: 0 }, { id: 3, x: 0, z: 60 }], streets = [{ a: 1, b: 2 }, { a: 1, b: 3 }];
for (const [name, at] of tubeShapes) {
  const run = { at }, L = new TubeLine(run), H = tubeHanging([run], streets, nodes), q = tubeSpot();
  for (let s = 0; s <= L.length; s += 0.5) { L.at(s, q); for (const [street, u, n] of [[0, q.x, q.z], [1, q.z, -q.x]]) if (u > 0.5 && u < 59.5 && Math.abs(n) < 13 && !H.some((h) => h.street === street && u > h.a0 && u < h.a1 && n > h.n0 && n < h.n1 && q.y > h.y0 && q.y < h.y1)) tubeFail(`${name} at ${s} m is over street ${street} and in no box`); }
}

// The streams, over a town of 5 blocks by 4.
const blocks = Array.from({ length: 20 }, (_, i) => ({ cx: 60 * (i % 5), cz: 60 * Math.floor(i / 5) })), S = streamsOf({ seed: 7, flown: { lanes: 42 }, graph: { blocks } } as any), rigLen = new Map(hoverRigs().map((r) => [r.id, r.len]));
let closest = Infinity, most = 0;
for (let t = 0; t < 240; t += 0.9) {
  const all: { x: number; y: number; z: number; h: number; id: string }[] = [];
  eachStream(S, t, { x: 120, z: 90 }, (c) => all.push({ x: c.x, y: c.y, z: c.z, h: c.h, id: c.id })); most = Math.max(most, all.length);
  // (A vehicle is discs along its length, each 1.3 m round, which holds the widest of them.)
  const discs = all.map((c) => { const L = Math.max(0, rigLen.get(c.id)! / 2 - 1.2), n = Math.max(1, Math.ceil(L / 0.8)); return Array.from({ length: 2 * n + 1 }, (_, i) => [c.x + Math.cos(c.h) * L * (i / n - 1), c.z - Math.sin(c.h) * L * (i / n - 1)]); });
  for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
    const a = all[i], b = all[j];
    if (Math.abs(a.y - b.y) > 3.6 || Math.hypot(a.x - b.x, a.z - b.z) > 16) continue;
    let d = Infinity; for (const p of discs[i]) for (const q of discs[j]) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1]) - 2.6);
    closest = Math.min(closest, d); if (d < 0.5) tubeFail(`streams at ${t.toFixed(1)} s: ${a.id} and ${b.id} are ${d.toFixed(1)} m apart`);
  }
}
console.log(`streams: ${S.length}, at most ${most} vehicles near the camera, the closest two ${closest.toFixed(1)} m apart`);
if (tubeBad) { console.log(`${tubeBad} failures`); (globalThis as any).process.exit(1); }
