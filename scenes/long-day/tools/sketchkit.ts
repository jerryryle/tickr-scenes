// This test scene lays out one of each of the sketch city's buildings and pieces along a street and
// shows them one a second, drawn as the city draws them (sketch.ts, city-sketch/), so their look
// can be judged close up. Render it with
//   make tool TOOL=sketchkit SECS=21   -> build/tool/sketchkit/sketchkit.png
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { mulberry32 } from "../src/rng.ts";
import { InkBatch, Sketch, skFillMaterial, sketchDrawing } from "../src/sketch.ts";
import { SK_PAPER } from "../src/city-sketch/sketch-style.ts";
import { skCourt, skGarden, skLot, skPark, skShed, skTower, skWorks, skYard } from "../src_world/designs/themes/sketch-buildings-town.ts";
import { skPen, skTree } from "../src/city-sketch/sketch-buildings-town.ts";
import type { SkPen } from "../src/city-sketch/sketch-buildings-town.ts";
import { skEmblem, skKerbDoor } from "../src_world/designs/themes/sketch-trades.ts";
import { skBin, skHydrant, skLamp, skMailbox, skManhole, skMeter, skNews, skRack, skShelter, skSignal, skStopSign, skStreetBench, skStreetLines } from "../src_world/designs/themes/sketch-street.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const KT_Y0 = 0.15, KT_W = 14;
type KtShot = { label: string; w: number; draw: (p: SkPen, x0: number) => void };
// A lot's building at x0 along the street, with its trade's door and sign as the city's chunk draws them.
const ktLot = (district: "downtown" | "commercial" | "residential" | "industrial" | "park", fac: string, seed: number, w = KT_W) => (p: SkPen, x0: number) => {
  let door = null as [number, number] | null;
  skLot(p, { x0: x0 + 0.3, z0: 0.4, x1: x0 + w - 0.3, z1: 18 }, district, fac, 0.6, mulberry32(seed), (x, z) => { door = [x, z]; });
  if (door && district !== "residential") { const [x, z] = door; skKerbDoor(p.s, p.k, x, z - 0.02, KT_Y0, 0.55, 2.5, district === "industrial"); skEmblem(p.s, p.k, fac, x, z - 0.02, KT_Y0, KT_Y0 + 2.6); }
};
const KT_SHOTS: KtShot[] = [
  { label: "houses", w: 28, draw: (p, x) => { for (let i = 0; i < 4; i++) ktLot("residential", "skHouse", 11 + i * 7, 7)(p, x + i * 7); } },
  { label: "more houses", w: 28, draw: (p, x) => { for (let i = 0; i < 4; i++) ktLot("residential", "skHouse", 3 + i * 5, 7)(p, x + i * 7); } },
  { label: "flats", w: KT_W, draw: ktLot("residential", "skFlats", 5) },
  { label: "school", w: 18, draw: ktLot("residential", "skSchool", 2, 18) },
  { label: "shops", w: 21, draw: (p, x) => { ktLot("commercial", "skStationer", 1, 7)(p, x); ktLot("commercial", "skComicShop", 4, 7)(p, x + 7); ktLot("commercial", "skBakery", 9, 7)(p, x + 14); } },
  { label: "more shops", w: 21, draw: (p, x) => { ktLot("commercial", "skBarber", 6, 7)(p, x); ktLot("commercial", "skCafe", 2, 7)(p, x + 7); ktLot("commercial", "skFramer", 8, 7)(p, x + 14); } },
  { label: "downtown", w: KT_W, draw: ktLot("downtown", "skHotel", 3) },
  { label: "the Gazette", w: KT_W, draw: ktLot("downtown", "skGazette", 4) },
  { label: "studios", w: KT_W, draw: ktLot("downtown", "skStudios", 7) },
  { label: "works", w: 18, draw: ktLot("industrial", "skInkWorks", 5, 18) },
  { label: "pencil works", w: 18, draw: ktLot("industrial", "skPencilWorks", 9, 18) },
  { label: "tower", w: KT_W, draw: (p, x) => skTower({ ...p }, { x0: x + 2, z0: 2, x1: x + 12, z1: 12 }, 0.8, mulberry32(3)) },
  { label: "bandstand", w: KT_W, draw: ktLot("park", "skBandstand", 1) },
  { label: "court and yard", w: 28, draw: (p, x) => { ktAt(p, x + 7, 8, () => skCourt(ktP, 12, 10)); ktAt(p, x + 21, 6, () => skYard(ktP, 8, 6, mulberry32(4))); } },
  { label: "duck pond", w: 28, draw: (p, x) => skPark(p, [[x + 1, 2], [x + 27, 2], [x + 27, 22], [x + 1, 22]], true) },
  { label: "garden and shed", w: KT_W, draw: (p, x) => { skGarden(p, x + 1, 2, x + 13, 12, true); skShed(p, x + 10, 9); } },
  { label: "street furniture", w: 24, draw: (p, x) => { [skHydrant, skBin, skStreetBench, skMailbox, skNews, skMeter, skShelter, skRack].forEach((f, i) => f(p.s, p.k, x + 1.5 + i * 3, 0, 0, 1, KT_Y0)); skManhole(p.k, x + 12, -3); } },
  { label: "streetlight and stop sign", w: KT_W, draw: (p, x) => { skLamp(p.s, p.k, x + 4, 0.6, x + 4, -1.0, KT_Y0); skStopSign(p.s, p.k, x + 9, 0.6, 0, -1, -1, 0); } },
  { label: "signal", w: KT_W, draw: (p, x) => { skSignal(p.s, ktLamps, p.k, x + 11, 0.6, 1, 0, 0, -1, 8, [0xff2a1a, 0xffb020, 0x30e070], () => {}); } },
  { label: "a street's lines", w: 40, draw: (p, x) => skStreetLines(p.k, (u, y, v) => [x + u, y, v - 18], { a0: 0, a1: 40, width: 18, kerb: 3, curbH: KT_Y0, stopBack: 4, oneway: false, ring: false, fwdLo: 9, fwdHi: 15, backLo: 3, backHi: 9, drives: [null, [20, 24]] }) },
  { label: "trees and works shed", w: 28, draw: (p, x) => { for (let i = 0; i < 3; i++) skTree(p, x + 2 + i * 4, KT_Y0, 2, 6 + i, 1.8); skWorks(p, { x0: x + 15, z0: 3, x1: x + 27, z1: 15 }, 7); } },
];
// (A piece drawn centred on (x, z): its pen's fills and lines moved there afterwards.)
let ktP: SkPen;
const ktLamps = new Batch();
function ktAt(p: SkPen, x: number, z: number, fn: () => void) {
  const m = p.s.mark(), i = p.k.mark(); ktP = p; fn();
  p.s.transformFrom(m, { ox: x, oz: z, rot: 0 }); p.k.transformFrom(i, { ox: x, oz: z, rot: 0 });
}

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, sketch: Sketch, last = -1;
  const starts: number[] = [];
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(34, sys.width / sys.height, 0.5, 400);
      const s = new Batch(), k = new InkBatch(), p = skPen(s, k, 0, KT_Y0);
      let x = 0;
      for (const sh of KT_SHOTS) { starts.push(x); sh.draw(p, x); x += sh.w + 10; }
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(x + 200, 200), new THREE.MeshBasicMaterial({ color: SK_PAPER, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
      ground.rotation.x = -Math.PI / 2; ground.position.set(x / 2, 0, 0); scene.add(ground);
      // (The kerb along the street.)
      k.seg(-20, KT_Y0, 0, x + 20, KT_Y0, 0); k.seg(-20, 0, -0.15, x + 20, 0, -0.15);
      scene.add(s.build(skFillMaterial())!, k.build()!, ktLamps.build(new THREE.MeshBasicMaterial({ vertexColors: true }))!);
      sketch = new Sketch(sys.width, sys.height); sketch.weight = 1;
    },
    render(ctx, f) {
      if (last < 0) captureCanvasClass(ctx);
      last = f.t;
      const i = Math.min(KT_SHOTS.length - 1, Math.floor(f.t)), sh = KT_SHOTS[i], cx = starts[i] + sh.w / 2, d = Math.max(16, sh.w * 0.9);
      cam.position.set(cx - d * 0.35, 4 + d * 0.12, -d); cam.lookAt(cx, 4, 6); cam.updateProjectionMatrix();
      sketchDrawing(f.t);
      r.setRenderTarget(sketch.target); r.setClearColor(SK_PAPER, 1); r.clear(); r.render(scene, cam);
      sketch.finish(r, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
      ctx.fillStyle = "#1e1e24"; ctx.font = "bold 9px sans-serif"; ctx.fillText(sh.label, 4, 11);
    },
  };
}
