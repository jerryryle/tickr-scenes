import * as THREE from "three@0.187.0";
import "../src_world/designs/all.ts";
import { Batch } from "../src/geom.ts";
import { Figures } from "../src/figure.ts";
import { scifiMovers } from "../src/city-scifi/hover.ts";
import { scifiSkyline } from "../src/city-scifi/scifi-skyline.ts";
import { ParcelBalloon } from "../src/city-scifi/scifi-balloon.ts";
import { TubeView } from "../src/city-scifi/tubeview.ts";
import { PL_DRESSES, PL_ROBOTS, plfDraw } from "../src/city-scifi/folk.ts";
import { PLS_KNOTS, PLS_SCENES, PlsStage } from "../src/city-scifi/life.ts";
import { mulberry32 } from "../src/rng.ts";
import { walkSwing, swingBody } from "../src/bodies.ts";
(() => {
const mat = new THREE.MeshBasicMaterial(), out: string[] = [];
const tri = (g: any) => (g.index ? g.index.count : g.attributes.position.count) / 3;
for (const [id, parts] of Object.entries(scifiMovers())) { const bb = new THREE.Box3(); let n = 0; const each: string[] = []; for (const p of parts as any[]) { const b = new Batch(); p(b); const g = b.build(mat)!.geometry; n += tri(g); g.computeBoundingBox(); each.push([g.boundingBox!.min, g.boundingBox!.max].map((v) => v.toArray().map((x: number) => x.toFixed(2)).join(",")).join(" ")); } out.push(`${id} ${n} tris [${each[0]}]`); }
{ const b = new Batch(), g = new Batch(); scifiSkyline(b, g, mulberry32(5), 900, () => 0x808080); out.push(`skyline ${tri(b.build(mat)!.geometry)} glow ${tri(g.build(mat)!.geometry)}`); }
{ const B = new (ParcelBalloon as any)(); B.root.traverse((o: any) => { if (o.geometry) { o.geometry.computeBoundingBox(); out.push(`balloon ${tri(o.geometry)} ${JSON.stringify(o.geometry.boundingBox)}`); } }); }
{ const T = new TubeView(new THREE.Scene(), [], 0, mat, 0) as any; out.push("collars " + T.solid.map((m: any) => tri(m.geometry)).join(",")); }
const F = new Figures(new THREE.Scene(), mat, 4000), body = (y: number) => ({ x: 0, z: 0, yaw: 0, shirt: 0x123456 + y * 997, pants: 0x303030, skin: 0xf1c27d, hair: 0x2a1a10 });
for (const k of [...PL_DRESSES, ...PL_ROBOTS]) { let most = 0; for (let i = 0; i < 12; i++) for (const walk of [0, 1]) { F.begin(); const b: any = body(i); if (k === "child") b.s = 0.62; if (walk) { const w = walkSwing(i * 0.7); Object.assign(b, swingBody(w, b.s)); } plfDraw(F, b, k); most = Math.max(most, F.n); } out.push(`${k} ${most} boxes`); }
for (const [k, s] of Object.entries(PLS_SCENES)) { let most = 0; for (let t = 0; t < s.len; t += 0.1) { F.begin(); s.play(new PlsStage(F).set({ kind: k as any, x: 0, y: 0, z: 0, h: 0, k: 1, s: 0, seed: 7 }), t, t); most = Math.max(most, F.n); } out.push(`scene ${k} ${most} boxes`); }
for (const [k, d] of Object.entries(PLS_KNOTS)) { F.begin(); d(new PlsStage(F).set({ kind: "queue", x: 0, y: 0, z: 0, h: 0, k: 1, s: 0, seed: 7 }), 3); out.push(`knot ${k} ${F.n} boxes`); }
console.log(out.join("\n"));

})();
