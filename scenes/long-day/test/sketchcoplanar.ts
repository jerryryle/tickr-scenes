// Test: nothing the sketch city draws has two faces in one plane that would flicker against each
// other (z-fighting). Two triangles do when they lie in the same plane (within PLANE_EPS), face the
// same way, overlap by more than AREA_EPS and differ in what they show (their colour or material); a
// pair of one colour in one material shows the same whichever wins. It checks every chunk of the
// catalogue's sketch cities (their buildings, streets, doors, signs, furniture and the printing
// works), the truck of every model as every city draws it and as the sketch city does
// (sketch-truck.ts with the parts it keeps and its lamps), the sketch city's vehicles, goods, crew and
// passers-by, and the printing works' moving parts. It lists the worst overlaps of each and fails
// if there are any.
import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder } from "../src/city.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityDistance, CITY_LO, CITY_HI } from "../src/citylimits.ts";
import { STYLES } from "../src/styles.ts";
import { catalogue } from "../src/world.ts";
import { Batch } from "../src/geom.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import { SPECS, TRUCK_MODELS } from "../src/truckspec.ts";
import { skRigs } from "../src/city-sketch/sketch-vehicles.ts";
import { CARGO_MODELS } from "../src/cargomodels.ts";
import { INK_CARGO } from "../src/cargo.ts";
import { Character, DRIVER_LOOK, restPose, SK_DRIVER, SK_MATE, WORKER_LOOK } from "../src/character.ts";
import { Figures } from "../src/figure.ts";
import { FIG_STYLE, HAIRS, PANTS, SHIRTS, SKINS } from "../src/bodies.ts";
import { PrintingWorksFx, pwFrameOf } from "../src/city-sketch/sketch-landmark-printing-works.ts";

const proc = (globalThis as any).process;
const PLANE_EPS = 0.002, AREA_EPS = 2e-4, NORMAL_DOT = 0.9995, UNSEEN_Y = 0.3;
type T3 = [number, number, number];
interface Tri { a: T3; b: T3; c: T3; key: string; n: T3; d: number }

// The triangles an object shows, in its world frame, each keyed by what it shows (material and colour).
function trisOf(root: THREE.Object3D): Tri[] {
  const out: Tri[] = [], v = new THREE.Vector3(), col = new THREE.Color();
  root.updateMatrixWorld(true);
  const visible = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !visible(o)) return;
    const g = o.geometry as THREE.BufferGeometry, P = g.getAttribute("position"), C = g.getAttribute("color"), I = g.index, m = o.material as THREE.Material;
    if (!P) return;
    const n = I ? I.count : P.count, inst = o instanceof THREE.InstancedMesh ? o.count : 1, im = new THREE.Matrix4(), w = new THREE.Matrix4();
    for (let k = 0; k < inst; k++) {
      if (o instanceof THREE.InstancedMesh) { o.getMatrixAt(k, im); w.multiplyMatrices(o.matrixWorld, im); } else w.copy(o.matrixWorld);
      const ic = o instanceof THREE.InstancedMesh && o.instanceColor ? (o.getColorAt(k, col), col.getHexString()) : "";
      for (let i = 0; i + 2 < n; i += 3) {
        const at = (j: number): T3 => { const q = I ? I.getX(i + j) : i + j; v.fromBufferAttribute(P, q).applyMatrix4(w); return [v.x, v.y, v.z]; };
        const a = at(0), b = at(1), c = at(2), q0 = I ? I.getX(i) : i;
        // (What it shows: its vertex colour and its instance's, or else its material.)
        const key = C ? `c/${C.getX(q0).toFixed(3)},${C.getY(q0).toFixed(3)},${C.getZ(q0).toFixed(3)}/${ic}` : `m/${m.uuid.slice(0, 6)}/${ic}`;
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
        const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, L = Math.hypot(nx, ny, nz);
        if (L < 2e-6) continue;
        const back = m.side === THREE.BackSide ? -1 : 1, nn: T3 = [back * nx / L, back * ny / L, back * nz / L];   // (a back-side material shows the face's back)
        out.push({ a, b, c, key, n: nn, d: nn[0] * a[0] + nn[1] * a[1] + nn[2] * a[2] });
      }
    }
  });
  return out;
}
// The area two triangles in one plane share (projected onto the plane's axes, clipped).
function overlap(A: Tri, B: Tri): number {
  const n = A.n, u: T3 = Math.abs(n[0]) < 0.9 ? [0, n[2], -n[1]] : [-n[2], 0, n[0]], ul = Math.hypot(...u); u[0] /= ul; u[1] /= ul; u[2] /= ul;
  const w: T3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const pr = (p: T3): [number, number] => [p[0] * u[0] + p[1] * u[1] + p[2] * u[2], p[0] * w[0] + p[1] * w[1] + p[2] * w[2]];
  const ccw = (t: [number, number][]) => { const s = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]); return s < 0 ? [t[0], t[2], t[1]] : t; };
  let poly = ccw([pr(A.a), pr(A.b), pr(A.c)]);
  const clip = ccw([pr(B.a), pr(B.b), pr(B.c)]);
  for (let i = 0; i < 3 && poly.length; i++) {
    const p = clip[i], q = clip[(i + 1) % 3], inside = (r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) >= -1e-9;
    const next: [number, number][] = [];
    for (let j = 0; j < poly.length; j++) {
      const r = poly[j], s = poly[(j + 1) % poly.length], ri = inside(r), si = inside(s);
      if (ri) next.push(r);
      if (ri !== si) { const dx = s[0] - r[0], dy = s[1] - r[1], ex = q[0] - p[0], ey = q[1] - p[1], t = ((p[0] - r[0]) * ey - (p[1] - r[1]) * ex) / (dx * ey - dy * ex); next.push([r[0] + dx * t, r[1] + dy * t]); }
    }
    poly = next;
  }
  let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(a) / 2;
}
// The overlapping pairs among an object's triangles, worst first.
function clashes(tris: Tri[]): { at: T3; area: number; keys: string }[] {
  const buckets = new Map<string, Tri[]>(), out: { at: T3; area: number; keys: string }[] = [];
  const kOf = (t: Tri, dd: number) => `${Math.round(t.n[0] * 40)},${Math.round(t.n[1] * 40)},${Math.round(t.n[2] * 40)},${Math.round(t.d / PLANE_EPS / 2) + dd}`;
  for (const t of tris) { const k = kOf(t, 0); let b = buckets.get(k); if (!b) buckets.set(k, (b = [])); b.push(t); }
  for (const t of tris) for (const dd of [0, 1]) {
    const b = buckets.get(kOf(t, dd)); if (!b) continue;
    for (const s of b) {
      if (s === t || s.key === t.key || (dd === 0 && s.key < t.key)) continue;
      if (Math.abs(s.d - t.d) > PLANE_EPS || s.n[0] * t.n[0] + s.n[1] * t.n[1] + s.n[2] * t.n[2] < NORMAL_DOT) continue;
      if (t.n[1] < -0.9 && -t.d < UNSEEN_Y) continue;   // (faces looking down at the ground, from below UNSEEN_Y: no camera is under them)
      // (Far from the origin two planes at a small angle can have one distance to it and still be apart here.)
      const off = (p: Tri, q: Tri) => Math.abs([0, 1, 2].reduce((v, i) => v + p.n[i] * (q.a[i] + q.b[i] + q.c[i]) / 3, 0) - p.d);
      if (Math.min(off(t, s), off(s, t)) > PLANE_EPS) continue;
      const area = overlap(t, s);
      if (area > AREA_EPS) out.push({ at: [(t.a[0] + t.b[0] + t.c[0]) / 3, (t.a[1] + t.b[1] + t.c[1]) / 3, (t.a[2] + t.b[2] + t.c[2]) / 3], area, keys: `${t.key} | ${s.key}, facing ${t.n.map((v) => v.toFixed(2)).join(",")} at ${t.d.toFixed(3)}` });
    }
  }
  return out.sort((x, y) => y.area - x.area);
}
const fails: string[] = [];
const report = (what: string, root: THREE.Object3D) => {
  const c = clashes(trisOf(root));
  if (!c.length) return;
  fails.push(`${what}: ${c.length} overlapping pairs`);
  for (const x of c.slice(0, 4)) fails.push(`  at ${x.at.map((v) => v.toFixed(2)).join(", ")} (${x.area.toFixed(4)} m²): ${x.keys}`);
};
const group = (b: Batch) => { const g = new THREE.Group(), m = b.build(new THREE.MeshBasicMaterial({ vertexColors: true })); if (m) g.add(m); return g; };

// The trucks, as every other city draws them and as the sketch city does (which keeps some of
// their parts).
const kit = new TruckKit();
for (const model of TRUCK_MODELS) { const t = new Truck(kit, model, null); t.update(0); report(`truck ${model}`, t.root); t.sketchLines(1); t.update(0); report(`truck ${model} (sketch)`, t.root); }
void SPECS;
// The vehicles, each at rest.
const poses = Array.from({ length: 24 }, () => new THREE.Matrix4());
for (const rig of skRigs()) {
  rig.pose({ odo: 0, v: 0, t: 0, seed: 0 }, poses);
  const g = new THREE.Group();
  rig.parts.forEach((build, i) => { const b = new Batch(); build(b); const m = b.build(new THREE.MeshBasicMaterial({ vertexColors: true })); if (m) { m.applyMatrix4(poses[i]); g.add(m); } });
  report(`vehicle ${rig.id}`, g);
}
// The goods.
for (const id of INK_CARGO) { const b = new Batch(); CARGO_MODELS[id]?.build(b, 0, 0, 0, 0); report(`goods ${id}`, group(b)); }
// The crew, standing.
for (const [name, c] of [["driver", new Character(new THREE.MeshBasicMaterial({ vertexColors: true }), DRIVER_LOOK, false, null, null, SK_DRIVER)], ["mate", new Character(new THREE.MeshBasicMaterial({ vertexColors: true }), WORKER_LOOK, false, null, null, SK_MATE)]] as const) {
  c.sketch = true; c.apply(restPose()); report(`crew ${name}`, c.root);
}
// Passers-by, one of each of many looks.
{
  const sc = new THREE.Scene(), F = new Figures(sc, new THREE.MeshBasicMaterial(), 4000); FIG_STYLE.theme = "sketch";
  F.begin();
  for (let i = 0; i < 60; i++) F.person({ x: (i % 10) * 3, z: Math.floor(i / 10) * 3, yaw: i * 0.7, shirt: SHIRTS[i % SHIRTS.length], pants: PANTS[(i * 3) % PANTS.length], skin: SKINS[i % SKINS.length], hair: HAIRS[(i * 5) % HAIRS.length], legs: [0.3, -0.3], arms: [-0.2, 0.2] });
  F.end_(); FIG_STYLE.theme = null;
  report("passers-by", sc);
}
// The printing works' moving parts.
{ const fx = new PrintingWorksFx(new THREE.Group()); fx.buildAt(pwFrameOf((a, n) => [a, n])); fx.update(0); report("printing works' moving parts", (fx as unknown as { group: THREE.Group }).group); }
// Every chunk of the catalogue's sketch cities.
const mat = { ground: new THREE.MeshBasicMaterial({ vertexColors: true }), solid: new THREE.MeshBasicMaterial({ vertexColors: true }), lamp: new THREE.MeshBasicMaterial({ vertexColors: true }) };
let chunks = 0;
for (const F of catalogue().filter((c) => c.style === "sketch")) {
  const plan = new CityPlan(F.key, STYLES.sketch);
  plan.climate = { season: "autumn", weather: "clear", snowCover: false };
  const build = makeCityChunkBuilder(mat, plan);
  const byKind = new Map<string, number>(), pairKinds = new Map<string, number>();
  for (let cx = CITY_LO; cx <= CITY_HI; cx++) for (let cz = CITY_LO; cz <= CITY_HI; cz++) {
    if (cityDistance(cx, cz) > 0) continue;
    const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next();
    const g = r.value; if (!g) continue;
    chunks++;
    const c = clashes(trisOf(g));
    for (const x of c) { const k = x.keys.split(", facing")[0]; pairKinds.set(k, (pairKinds.get(k) ?? 0) + 1); }
    if (!c.length) continue;
    byKind.set(`${cx},${cz}`, c.length);
    if (byKind.size <= 6) { fails.push(`${F.id} chunk ${cx},${cz}: ${c.length} overlapping pairs`); for (const x of c.slice(0, 3)) fails.push(`  at ${x.at.map((v) => v.toFixed(2)).join(", ")} (${x.area.toFixed(4)} m²): ${x.keys}`); }
  }
  if (byKind.size) fails.push(`${F.id}: ${byKind.size} of its chunks have overlapping pairs`);
  for (const [k, n] of [...pairKinds].sort((a, b) => b[1] - a[1]).slice(0, 12)) fails.push(`  ${n} pairs of ${k}`);
}
console.log(`checked ${TRUCK_MODELS.length} trucks, ${skRigs().length} vehicles, ${INK_CARGO.size} goods, the crew, 60 passers-by, the works' moving parts and ${chunks} chunks`);
for (const f of fails) console.log(f.startsWith("  ") ? f : "FAIL " + f);
if (fails.length) proc.exit(1);
