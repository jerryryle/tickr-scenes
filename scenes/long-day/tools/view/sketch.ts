// The viewer's sketch city subjects (tools/view.ts), drawn through the sketch's own pass (sketch.ts, subject.ts
// Built.ink) on paper: one of each of its buildings and pieces (city-sketch/), its trucks (truck.ts
// Truck.sketchLines), its vehicles, its goods, its people, and rows of Inkwell's street buildings.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import { applySketchTone, InkBatch, skFillMaterial } from "../../src/sketch.ts";
import { SK_PAPER } from "../../src/city-sketch/sketch-style.ts";
import { skRigs } from "../../src/city-sketch/sketch-vehicles.ts";
import { skCourt, skGarden, skLot, skPark, skShed, skTower, skWorks, skYard } from "../../src_world/designs/themes/sketch-buildings-town.ts";
import { skPen, skTree } from "../../src/city-sketch/sketch-buildings-town.ts";
import type { SkPen } from "../../src/city-sketch/sketch-buildings-town.ts";
import { skEmblem, skKerbDoor } from "../../src_world/designs/themes/sketch-trades.ts";
import { skBin, skHydrant, skLamp, skMailbox, skManhole, skMeter, skNews, skRack, skShelter, skSignal, skStopSign, skStreetBench, skStreetLines } from "../../src_world/designs/themes/sketch-street.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import type { TruckModel } from "../../src/truckspec.ts";
import { CARGO_MODELS } from "../../src/cargomodels.ts";
import { INK_CARGO } from "../../src/cargo.ts";
import { Character, DRIVER_LOOK, restPose, SK_DRIVER, SK_MATE, walkPose, WORKER_LOOK } from "../../src/character.ts";
import { Figures } from "../../src/figure.ts";
import { FIG_STYLE, HAIRS, PANTS, SHIRTS, SKINS, walkSwing } from "../../src/bodies.ts";
import { drawDesign } from "../../src/streetbuild.ts";
import type { Building } from "../../src/streetbuild.ts";
import { entryOf } from "../../src/streetdoors.ts";
import { DC } from "../../src/decor.ts";
import { CURB_H } from "../../src/grid.ts";
import { BUILDING_TYPES } from "../../src_world/designs/all.ts";
import { num } from "./subject.ts";
import type { Built, Subject, View } from "./subject.ts";

const VS_Y0 = 0.15, VS_W = 14;
type VsPiece = { w: number; draw: (p: SkPen, x0: number) => void };
let vsKit: TruckKit | null = null;
const vsView = (eye: View["eye"], at: View["at"], fov = 30): View => ({ eye, at, fov });
// The paper everything stands on, `deep` metres of it.
function vsPaper(deep = 200): THREE.Mesh {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(1000, deep), new THREE.MeshBasicMaterial({ color: SK_PAPER, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
  g.rotation.x = -Math.PI / 2; return g;
}
// A subject on the paper: what it frames, its views and its motion.
const vsBuilt = (root: THREE.Object3D, size: number, views: NonNullable<Built["views"]>, frame?: Built["frame"]): Built => ({ root, focus: new THREE.Vector3(0, 1.6, 0), size, ground: false, sky: SK_PAPER, ink: true, views, frame });
// (A road's two edges, either side of the origin.)
const vsRoad = () => { const k = new InkBatch(); for (const z of [-3, 3]) k.seg(-100, 0.01, z, 100, 0.01, z); return k.build()!; };
// A lot's building at x0 along the street, with its trade's door and sign as the city's chunk draws them.
const vsLot = (district: "downtown" | "commercial" | "residential" | "industrial" | "park", fac: string, seed: number, w = VS_W) => (p: SkPen, x0: number) => {
  let door = null as [number, number] | null;
  skLot(p, { x0: x0 + 0.3, z0: 0.4, x1: x0 + w - 0.3, z1: 18 }, district, fac, 0.6, mulberry32(seed), (x, z) => { door = [x, z]; });
  if (door && district !== "residential") { const [x, z] = door; skKerbDoor(p.s, p.k, x, z - 0.02, VS_Y0, 0.55, 2.5, district === "industrial"); skEmblem(p.s, p.k, fac, x, z - 0.02, VS_Y0, VS_Y0 + 2.6); }
};
const VS_PIECES: Record<string, VsPiece> = {
  "houses": { w: 28, draw: (p, x) => { for (let i = 0; i < 4; i++) vsLot("residential", "skHouse", 11 + i * 7, 7)(p, x + i * 7); } },
  "more-houses": { w: 28, draw: (p, x) => { for (let i = 0; i < 4; i++) vsLot("residential", "skHouse", 3 + i * 5, 7)(p, x + i * 7); } },
  "flats": { w: VS_W, draw: vsLot("residential", "skFlats", 5) },
  "school": { w: 18, draw: vsLot("residential", "skSchool", 2, 18) },
  "shops": { w: 21, draw: (p, x) => { vsLot("commercial", "skStationer", 1, 7)(p, x); vsLot("commercial", "skComicShop", 4, 7)(p, x + 7); vsLot("commercial", "skBakery", 9, 7)(p, x + 14); } },
  "more-shops": { w: 21, draw: (p, x) => { vsLot("commercial", "skBarber", 6, 7)(p, x); vsLot("commercial", "skCafe", 2, 7)(p, x + 7); vsLot("commercial", "skFramer", 8, 7)(p, x + 14); } },
  "downtown": { w: VS_W, draw: vsLot("downtown", "skHotel", 3) },
  "gazette": { w: VS_W, draw: vsLot("downtown", "skGazette", 4) },
  "studios": { w: VS_W, draw: vsLot("downtown", "skStudios", 7) },
  "works": { w: 18, draw: vsLot("industrial", "skInkWorks", 5, 18) },
  "pencil-works": { w: 18, draw: vsLot("industrial", "skPencilWorks", 9, 18) },
  "tower": { w: VS_W, draw: (p, x) => skTower({ ...p }, { x0: x + 2, z0: 2, x1: x + 12, z1: 12 }, 0.8, mulberry32(3)) },
  "bandstand": { w: VS_W, draw: vsLot("park", "skBandstand", 1) },
  "court-and-yard": { w: 28, draw: (p, x) => { vsAt(p, x + 7, 8, () => skCourt(vsP, 12, 10)); vsAt(p, x + 21, 6, () => skYard(vsP, 8, 6, mulberry32(4))); } },
  "duck-pond": { w: 28, draw: (p, x) => skPark(p, [[x + 1, 2], [x + 27, 2], [x + 27, 22], [x + 1, 22]], true) },
  "garden-and-shed": { w: VS_W, draw: (p, x) => { skGarden(p, x + 1, 2, x + 13, 12, true); skShed(p, x + 10, 9); } },
  "street-furniture": { w: 24, draw: (p, x) => { [skHydrant, skBin, skStreetBench, skMailbox, skNews, skMeter, skShelter, skRack].forEach((f, i) => f(p.s, p.k, x + 1.5 + i * 3, 0, 0, 1, VS_Y0)); skManhole(p.k, x + 12, -3); } },
  "streetlight-and-stop-sign": { w: VS_W, draw: (p, x) => { skLamp(p.s, p.k, x + 4, 0.6, x + 4, -1.0, VS_Y0); skStopSign(p.s, p.k, x + 9, 0.6, 0, -1, -1, 0); } },
  "signal": { w: VS_W, draw: (p, x) => { skSignal(p.s, vsLamps, p.k, x + 11, 0.6, 1, 0, 0, -1, 8, [0xff2a1a, 0xffb020, 0x30e070], () => {}); } },
  "a-streets-lines": { w: 40, draw: (p, x) => skStreetLines(p.k, (u, y, v) => [x + u, y, v - 18], { a0: 0, a1: 40, width: 18, kerb: 3, curbH: VS_Y0, stopBack: 4, oneway: false, ring: false, fwdLo: 9, fwdHi: 15, backLo: 3, backHi: 9, drives: [null, [20, 24]] }) },
  "trees-and-works-shed": { w: 28, draw: (p, x) => { for (let i = 0; i < 3; i++) skTree(p, x + 2 + i * 4, VS_Y0, 2, 6 + i, 1.8); skWorks(p, { x0: x + 15, z0: 3, x1: x + 27, z1: 15 }, 7); } },
};
// (A piece drawn centred on (x, z): its pen's fills and lines moved there afterwards.)
let vsP: SkPen;
let vsLamps = new Batch();
function vsAt(p: SkPen, x: number, z: number, fn: () => void) {
  const m = p.s.mark(), i = p.k.mark(); vsP = p; fn();
  p.s.transformFrom(m, { ox: x, oz: z, rot: 0 }); p.k.transformFrom(i, { ox: x, oz: z, rot: 0 });
}


// A row of a city's street buildings, as tools/view/street.ts gives the other towns' (its street face at z = 18.4).
function vsInkRow(p: Record<string, string>) {
  const s = new Batch(), k = new InkBatch(), seed = num(p, "seed", 1), root = new THREE.Group(), list = (p.types ?? "blockhouse,blockshop,blockhouse").split(","); let a = 0, high = 0;
  DC.ink = k;
  list.forEach((type, i) => {
    const h = (n: number) => hash2(i, seed, 5, n), at = (v: [number, number], q: number) => v[0] + (v[1] - v[0]) * q, m = s.mark(), j = k.mark();
    if (type === "old") { skLot(skPen(s, k, 0, CURB_H), { x0: 9 + a, z0: 18.4, x1: 9 + a + 7, z1: 32 }, "residential", "skHouse", 0, mulberry32(Math.floor(h(1) * 1e6)), () => {}); a += 7; return; }
    const T = BUILDING_TYPES[type]; if (!T) throw new Error(`inkrow: no type ${type}; they are ${Object.keys(BUILDING_TYPES).join(", ")}`);
    const w = Math.round(at(T.width, 0.2 + 0.6 * h(1)) * 100) / 100, gap = T.width[0] >= 9 ? 0.8 : 0;
    const b: Building = { side: 0, a0: a + gap, a1: a + gap + w, n0: 0.4, d: at(T.depth, h(2)), type, year: Math.round(at(T.years, h(3))), floors: Math.round(at(T.floors, h(4))), model: Math.floor(h(5) * 1000), mat: T.mats[0], wall: 0, trim: 0, accent: 0, roof: 0,
      door: a + gap + Math.max(1.4, Math.min(w - 1.4, w * (h(6) < 0.4 ? 0.5 : h(6) < 0.7 ? 0.2 : 0.8))), flank: [i && !gap ? "party" : "gap", i < list.length - 1 && !gap ? "party" : "gap"], shop: T.shop ? 1 : 0, done: [] };
    if (T.entries) { const E = T.entries[Math.floor(h(8) * T.entries.length)].e, out = entryOf({ ...b, entry: E })!.out; b.entry = E; b.n0 = Math.max(b.n0, out + 0.06); }
    drawDesign(b, new Batch(), s, mulberry32(Math.floor(h(7) * 1e9)));
    const v = s.view(); for (let q = m; q < s.mark(); q++) high = Math.max(high, v.pos[q * 3 + 1]);
    console.log(`${type} m${b.model} ${w.toFixed(1)} m, ${b.floors} floors: ${(s.mark() - m) / 3} triangles, ${(k.mark() - j) / 2} lines`);
    a += w + 2 * gap;
  });
  k.seg(-20, CURB_H, 15, a + 40, CURB_H, 15); k.seg(-20, 0, 14.9, a + 40, 0, 14.9);
  for (const o of [s.build(skFillMaterial()), k.build(), vsPaper(900)]) if (o) root.add(o);
  return { root, w: a, high };
}

export const SUBJECTS_SKETCH: Record<string, Subject> = {
  sketchpiece: {
    about: `one of the sketch city's buildings or pieces: piece=${Object.keys(VS_PIECES).join("|")}`,
    make(_ctx, p) {
      const P = VS_PIECES[p.piece ?? "houses"]; if (!P) throw new Error(`sketchpiece: no piece "${p.piece}"; they are ${Object.keys(VS_PIECES).join(", ")}`);
      const s = new Batch(), k = new InkBatch(), root = new THREE.Group(), d = Math.max(16, P.w * 0.9); vsLamps = new Batch();
      P.draw(skPen(s, k, 0, VS_Y0), 0);
      k.seg(-60, VS_Y0, 0, P.w + 60, VS_Y0, 0); k.seg(-60, 0, -0.15, P.w + 60, 0, -0.15);
      for (const o of [vsPaper(), s.build(skFillMaterial()), k.build(), vsLamps.build(new THREE.MeshBasicMaterial({ vertexColors: true }))]) if (o) root.add(o);
      return vsBuilt(root, P.w, { front: vsView([P.w / 2 - d * 0.35, 4 + d * 0.12, -d], [P.w / 2, 4, 6], 34) });
    },
  },
  inkrow: {
    about: "a row of Inkwell's street buildings: types= them in order, commas between (old: a house of the city's stock rules), seed= changes every design; night= from 0 (day) to 1; cam=front|street|close|far|high",
    make(_ctx, p) {
      const { root, w, high } = vsInkRow(p), mid = 9 + w / 2, d = Math.max(w * 0.52, high * 1.6);
      return vsBuilt(root, w, {
        front: vsView([mid - d * 0.25, 3 + high * 0.15, 18 - d], [mid, high * 0.47, 20], 38), street: vsView([4, 2.6, 9], [9 + w * 0.6, 4.2, 18], 38), close: vsView([mid - 6, 2.4, 6], [mid + 1, 3.6, 18], 38),
        far: vsView([mid - 30, 9, -62], [mid, 5, 18], 38), high: vsView([mid - w * 0.5, high + 12, 18 - w * 0.8], [mid, high * 0.4, 22], 38),
      });
    },
  },
  sketchtruck: {
    about: "a truck in ink: model=; cam=front|rear|kerb",
    make(_ctx, p) {
      const root = new THREE.Group(), kit = vsKit ??= new TruckKit(), t = new Truck(kit, (p.model ?? "box26") as TruckModel, null); root.add(vsPaper(), vsRoad(), t.root);
      return vsBuilt(root, 5, { front: vsView([9, 2.6, 11], [0.5, 1.6, 0]), rear: vsView([-10, 2.6, -11], [0, 1.6, 0]), kerb: vsView([6, 3.2, -9], [0, 1.6, 0]) }, () => { kit.paintLiveries(); t.sketchLines(1); });
    },
  },
  sketchcar: {
    about: "one of the sketch city's own vehicles running on the spot: only= its number, from 0",
    make(_ctx, p) {
      const rigs = skRigs(), rig = rigs[num(p, "only", 0)]; if (!rig) throw new Error(`sketchcar: the vehicles are 0 to ${rigs.length - 1}`);
      const root = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), poses = Array.from({ length: 24 }, () => new THREE.Matrix4()), v = Math.min(rig.vmax, 4), d = Math.max(5, rig.len * 1.4); applySketchTone(mat);
      const parts = rig.parts.map((build) => { const b = new Batch(); build(b); const m = b.build(mat)!; m.matrixAutoUpdate = false; return m; }); root.add(vsPaper(), vsRoad(), ...parts);
      return vsBuilt(root, 3, { front: vsView([d * 0.5, 1.8, -d], [0, 0.9, 0]) }, (t) => { rig.pose({ odo: t * v, v, t, seed: num(p, "only", 0) }, poses); parts.forEach((m, i) => m.matrix.copy(poses[i])); });
    },
  },
  sketchgoods: {
    about: "the sketch city's goods, eight to a row: row=1, 2, ...",
    make(_ctx, p) {
      const root = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), b = new Batch(), goods = [...INK_CARGO], row = num(p, "row", 1), z = (row - 1) * 2.2; applySketchTone(mat);
      if (row < 1 || row > Math.ceil(goods.length / 8)) throw new Error(`sketchgoods: there are ${Math.ceil(goods.length / 8)} rows`);
      goods.forEach((id, i) => CARGO_MODELS[id]?.build(b, (i % 8) * 1.8, 0, Math.floor(i / 8) * 2.2, 0)); root.add(vsPaper(), b.build(mat)!);
      return vsBuilt(root, 6, { front: vsView([4, 1.6, z - 3.2], [4, 0.3, z]) });
    },
  },
  sketchfolk: {
    about: "the sketch city's people walking a pavement, the crew beside them",
    make() {
      const root = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), of = (n: number[], i: number) => n[(i * 7) % n.length]; applySketchTone(mat);
      const crew = [new Character(mat, DRIVER_LOOK, false, null, null, SK_DRIVER), new Character(mat, WORKER_LOOK, false, null, null, SK_MATE)];
      crew.forEach((c, i) => { c.sketch = true; c.root.position.set(1 + i * 1.6, 0, -2.2); c.root.rotation.y = -Math.PI / 2 + 0.4; root.add(c.root); }); root.add(vsPaper(), vsRoad());
      const F = new Figures(root as unknown as THREE.Scene, mat, 400);
      return vsBuilt(root, 3, { front: vsView([2, 1.6, -9], [0, 1, -2.5]) }, (t) => {
        FIG_STYLE.theme = "sketch"; crew.forEach((c, i) => c.apply(i ? walkPose(t * 1.6, restPose()) : restPose())); F.begin();
        for (let i = 0; i < 6; i++) { const sw = walkSwing(t * 5 + i); F.person({ x: -6 + ((t * 1.3 + i * 3.1) % 18), z: -4.2 - (i % 2) * 0.9, y: 0, yaw: 0, legs: sw.legs, arms: sw.arms, shirt: of(SHIRTS, i), pants: of(PANTS, i), skin: of(SKINS, i), hair: of(HAIRS, i), s: i === 3 ? 0.65 : 1 }); }
        F.end_();
      });
    },
  },
};
