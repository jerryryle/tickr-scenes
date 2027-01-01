// How near the small truck of the arch (src/city-surreal/marvel-arch.ts) comes to everyone and everything that it goes between, measured from the show's own shapes.
// For each it prints when the truck is there, the smallest gap to the truck, the smallest gap on the ground between the truck's shadow and whatever stands there, and how near the camera comes.
// It fails when a gap is under ARCK_LEAST, or when people walk through each other or through a vehicle. To build it and run it, in this folder:
//   mkdir -p build/archcheck && node ../../scripts/flatten.ts tools/archcheck.ts --root src --first src_world/designs/all.ts > build/archcheck/scene.ts
//   ../../node_modules/.bin/esbuild build/archcheck/scene.ts --bundle --platform=node --format=esm --alias:three@0.187.0=three --outfile=build/archcheck/archcheck.mjs
//   node build/archcheck/archcheck.mjs [truck, box26 by default] [seconds between the moments, 0.04 by default] [from] [to]
// (`from` and `to` are in seconds on the set's clock, so that parts of the show can be measured at the same time.)
import * as THREE from "three";
import type { TruckModel } from "../src/truckspec.ts";
import { ARCH_S, archAt, archPlace } from "../src/city-surreal/marvel-arch-way.ts";
import { ARCH_CORNERS, archThrown } from "../src/city-surreal/marvel-arch-set.ts";
import { archLife } from "../src/city-surreal/marvel-arch-folk.ts";
import { archShoot } from "../src/city-surreal/marvel-arch.ts";
import { SPECS, truckLayout } from "../src/truckspec.ts";

const arckProc = (globalThis as any).process;
const ARCK_LEAST = 0.02, ARCK_GRAIN = 0.03;   // m: the least gap allowed, and how far apart the points on each face are
// The small truck as boxes in its own frame [x0, x1, y0, y1, half width]: its wheels, cab and cargo box, and its mirrors.
const arckModel = (arckProc.argv[2] ?? "box26") as TruckModel, arckL = truckLayout(arckModel), ARCK_TAIL = arckL.rear * ARCH_S, ARCK_NOSE = arckL.front * ARCH_S;
// (A box truck is as tall as its box from its tail to the box's front, and as its cab from there on. The mirrors reach 0.32 m out from the cab.)
const ARCK_BOX = SPECS[arckModel].cargo!, ARCK_BOXES = [[ARCK_TAIL, ARCK_BOX.x1 * ARCH_S, 0, ARCK_BOX.top * ARCH_S, (ARCK_BOX.hw + 0.05) * ARCH_S], [ARCK_BOX.x1 * ARCH_S, ARCK_NOSE, 0, SPECS[arckModel].cabTop * ARCH_S, SPECS[arckModel].cabHW * ARCH_S],
  [(SPECS[arckModel].cabFront - 0.8) * ARCH_S, SPECS[arckModel].cabFront * ARCH_S, 0.31, 0.46, (SPECS[arckModel].cabHW + 0.32) * ARCH_S]];
const archTruckShade = (yaw: number) => archThrown(ARCH_CORNERS, yaw).map(([x, z]) => [x * ARCH_S, z * ARCH_S]);
const arckBox = (x: number, y: number, z: number) => { let best = Infinity; for (const [x0, x1, y0, y1, w] of ARCK_BOXES) { const a = Math.max(x0 - x, x - x1), b = Math.max(y0 - y, y - y1), c = Math.abs(z) - w; best = Math.min(best, Math.hypot(Math.max(0, a), Math.max(0, b), Math.max(0, c)) + Math.min(0, Math.max(a, b, c))); } return best; };
const arckFlat = (P: number[][], x: number, z: number) => { let best = Infinity, side = 0, inside = true; for (let i = 0; i < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz; if (l2 < 1e-12) continue; const c = ux * (z - az) - uz * (x - ax); if (side === 0) side = Math.sign(c); else if (Math.sign(c) !== side) inside = false; const q = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2)); best = Math.min(best, Math.hypot(x - ax - ux * q, z - az - uz * q)); } return inside ? -best : best; };
function arckPoints(g: THREE.BufferGeometry, m: THREE.Matrix4): Float32Array {
  const p = g.getAttribute("position"), ix = g.index, out: number[] = [], n = ix ? ix.count : p.count, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), at = (i: number, v: THREE.Vector3) => v.fromBufferAttribute(p as THREE.BufferAttribute, ix ? ix.getX(i) : i), k = m.getMaxScaleOnAxis();
  for (let i = 0; i < n; i += 3) { at(i, A); at(i + 1, B); at(i + 2, C); const long = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) * k, d = Math.min(120, Math.max(1, Math.ceil(long / ARCK_GRAIN))); for (let a = 0; a <= d; a++) for (let b = 0; b <= d - a; b++) { const c = d - a - b; out.push((A.x * a + B.x * b + C.x * c) / d, (A.y * a + B.y * b + C.y * c) / d, (A.z * a + B.z * b + C.z * c) / d); } }
  return new Float32Array(out);
}
const arckWhole = <T,>(g: Generator<void, T, void>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
function arckRun() {
  const dt = Number(arckProc.argv[3] ?? 0.04), from = Number(arckProc.argv[4] ?? 10), to = Number(arckProc.argv[5] ?? 36), mat = new THREE.MeshBasicMaterial({ vertexColors: true }), mats = { solid: mat, glow: mat, facade: mat };
  const life = arckWhole(archLife(mats)), eye = new THREE.Vector3(), aim = new THREE.Vector3(), v = new THREE.Vector3(), cache = new Map<THREE.BufferGeometry, Float32Array>(), rows = new Map<string, { gap: number; at: number; y: number; dark: number; darkAt: number; cam: number; camAt: number; a: number; b: number }>(); let cord = 0, bad = 0, folk = Infinity, folkAt = 0, folkCam = Infinity, folkCamAt = 0;
  for (let i = 0; from + i * dt < to; i++) {
    const t = from + i * dt, P = archPlace(archAt(t)), S = archTruckShade(P.yaw).map(([x, z]) => [P.x + x * P.hx - z * P.hz, P.z + x * P.hz + z * P.hx]); life.frame(t); archShoot(t, eye, aim); if (t > life.hound.T && t < life.hound.end) cord = Math.max(cord, life.hound.cord().long);
    for (const q of life.folk()) { const a = Math.hypot(q.x - P.x - P.hx * 0.29, q.z - P.z - P.hz * 0.29), b = Math.hypot(q.x - eye.x, q.z - eye.z); if (a < folk) { folk = a; folkAt = t; } if (b < folkCam) { folkCam = b; folkCamAt = t; } }
    for (const { name, solids } of life.solids()) for (const { geo, at } of solids) {
      if (!geo.boundingSphere) geo.computeBoundingSphere(); const k = at.getMaxScaleOnAxis(), R = geo.boundingSphere!.radius * k; v.copy(geo.boundingSphere!.center).applyMatrix4(at); const near = Math.hypot(v.x - P.x, v.z - P.z) < R + 0.6, seen = v.distanceTo(eye) < R + 0.3; if (!near && !seen) continue;
      let pts = cache.get(geo); if (!pts) cache.set(geo, pts = arckPoints(geo, at)); const e = at.elements, r = rows.get(name) ?? { gap: Infinity, at: 0, y: 0, dark: Infinity, darkAt: 0, cam: Infinity, camAt: 0, a: Infinity, b: 0 }; rows.set(name, r);
      for (let j = 0; j < pts.length; j += 3) {
        const a = pts[j], b = pts[j + 1], c = pts[j + 2], x = e[0] * a + e[4] * b + e[8] * c + e[12], y = e[1] * a + e[5] * b + e[9] * c + e[13], z = e[2] * a + e[6] * b + e[10] * c + e[14];
        if (seen) { const q = Math.hypot(x - eye.x, y - eye.y, z - eye.z); if (q < r.cam) { r.cam = q; r.camAt = t; } } if (!near) continue;
        const dx = x - P.x, dz = z - P.z, f = dx * P.hx + dz * P.hz, s = dz * P.hx - dx * P.hz, g = arckBox(f, y - P.y - P.rise * f / 0.68, s); if (g < r.gap) { r.gap = g; r.at = t; r.y = y; } if (f > ARCK_TAIL && f < ARCK_NOSE && Math.abs(s) < 1.2) { r.a = Math.min(r.a, t); r.b = Math.max(r.b, t); }
        if (y - P.y < 0.06) { const q = arckFlat(S, x, z); if (q < r.dark) { r.dark = q; r.darkAt = t; } }
      }
    }
  }
  // Whether people walk through each other or through a vehicle while the camera sees them.
  const met = new Map<string, string>(), CARTS = /omnibus|cab|dray|growler|penny|cart|barrow/; for (let t = Math.max(9, from); t < Math.min(to, 35); t += 0.15) {
    life.frame(t); archShoot(t, eye, aim); const all = life.solids(), P = [...all.filter((o) => "pose" in o && o.name !== "dog").map((o) => ({ name: o.name, at: (o as unknown as { pose: { hip: THREE.Vector3 } }).pose.hip })), ...life.folk().map((at, i) => ({ name: `pavement ${i}`, at }))].filter((o) => o.at.x < eye.x + 1 && o.at.x > eye.x - 24);
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const q = Math.hypot(P[i].at.x - P[j].at.x, P[i].at.z - P[j].at.z); if (q < 0.4) met.set(`${P[i].name} and ${P[j].name}`, `${t.toFixed(1)} s, ${q.toFixed(2)} m, x ${P[i].at.x.toFixed(1)} z ${P[i].at.z.toFixed(1)}`); }
    for (const o of all) if (CARTS.test(o.name)) for (const { geo, at } of o.solids) { if (!geo.boundingBox) geo.computeBoundingBox(); const b = geo.boundingBox!.clone().applyMatrix4(at).expandByScalar(0.18); if (b.min.y < 1.6) for (const q of P) if (q.at.x > b.min.x && q.at.x < b.max.x && q.at.z > b.min.z && q.at.z < b.max.z) met.set(`${q.name} and ${o.name}`, `${t.toFixed(1)} s, x ${q.at.x.toFixed(1)} z ${q.at.z.toFixed(1)}`); }
  }
  for (const [a, b] of met) { bad++; console.log(`IN EACH OTHER'S WAY: ${a}, ${b}`); }
  const n = (q: number) => q === Infinity ? "    -" : q.toFixed(3); console.log("name                          beside it, s    gap m  at s   height  shadow gap  at s   camera m  at s");
  for (const [name, r] of [...rows].sort((a, b) => a[1].a - b[1].a)) { if (r.gap > 0.6 && r.cam > 0.3) continue; const f = r.gap < ARCK_LEAST || r.dark < ARCK_LEAST || r.cam < 0.1; if (f) bad++; console.log(`${name.padEnd(30)}${n(r.a)}-${r.b.toFixed(2)}  ${n(r.gap)}  ${r.at.toFixed(2)}  ${r.y.toFixed(2)}    ${n(r.dark)}     ${r.darkAt.toFixed(2)}   ${n(r.cam)}   ${r.camAt.toFixed(2)}${f ? "   TOO NEAR" : ""}`); }
  console.log(`everyone else stays ${folk.toFixed(2)} m from the middle of the truck (${folkAt.toFixed(2)} s) and ${folkCam.toFixed(2)} m from the camera (${folkCamAt.toFixed(2)} s), from their hips`);
  console.log(`the leash is at most ${cord.toFixed(3)} m from hand to collar; the dog strains from ${life.hound.T.toFixed(2)} to ${life.hound.end.toFixed(2)} s`); if (bad) arckProc.exitCode = 1;
}
arckRun();
