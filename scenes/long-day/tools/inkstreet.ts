// A row of Inkwell's street buildings drawn through the drawing pass, by day, at dusk and by night, so that a type's
// look can be judged as the board shows it. Each second is one still.
//   make tool TOOL=inkstreet SECS=9 DEFINE="IS_ROWS=blockhouse,blockshop,blockhouse:close"   -> build/tool/inkstreet/inkstreet.png
// IS_ROWS lists the rows, "/" between them: a row is its types in order, then ":" and the camera (street, close, far,
// high or front, which is the default). Each row is shown at each of the IS_NIGHTS, from 0 (day) to 1 (night). A type named "old" is a
// house of the city's stock rules. IS_SEED changes every design.
import * as THREE from "three@0.187.0";
import { EXACT_FOG } from "../src/engine.ts";
import { Batch } from "../src/geom.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { hash2, mulberry32 } from "../src/rng.ts";
import { InkBatch, SK, Sketch, sketchDrawing, skFillMaterial } from "../src/sketch.ts";
import { SK_PAPER } from "../src/city-sketch/sketch-style.ts";
import { skLot } from "../src_world/designs/themes/sketch-buildings-town.ts";
import { skPen } from "../src/city-sketch/sketch-buildings-town.ts";
import type { Building } from "../src/streetbuild.ts";
import { entryOf } from "../src/streetdoors.ts";
import { DC } from "../src/decor.ts";
import { CURB_H } from "../src/grid.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { BUILDING_TYPES } from "../src_world/designs/all.ts";
import { drawDesign } from "../src/streetbuild.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const IS_ROWS: string = "blockhouse,blockshop,blockhouse";
const IS_NIGHTS: string = "0,0.5,1";
const IS_SEED: number = 1;
void EXACT_FOG;   // (the scene's engine first, which sets its modules up in the order the scene does)
interface IsRow { root: THREE.Group; w: number; high: number; cam: string; label: string }

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, sketch: Sketch;
  const rows: IsRow[] = [], nights = String(IS_NIGHTS).split(",").map(Number);
  function makeRow(spec: string, row: number): IsRow {
    const [list, view = "front"] = spec.split(":"), s = new Batch(), k = new InkBatch(); DC.ink = k; let a = 0, high = 0; const root = new THREE.Group();
    list.split(",").forEach((type, i, all) => {
      const h = (n: number) => hash2(i + row * 17, IS_SEED, 5, n), at = (v: [number, number], q: number) => v[0] + (v[1] - v[0]) * q, m = s.mark(), j = k.mark();
      if (type === "old") { skLot(skPen(s, k, 0, CURB_H), { x0: 9 + a, z0: 18.4, x1: 9 + a + 7, z1: 32 }, "residential", "skHouse", 0, mulberry32(Math.floor(h(1) * 1e6)), () => {}); sys.log(`old: ${(s.mark() - m) / 3} triangles, ${(k.mark() - j) / 2} lines`); a += 7; return; }
      const T = BUILDING_TYPES[type]; if (!T) throw new Error(`inkstreet: no type ${type}; they are ${Object.keys(BUILDING_TYPES).join(", ")}`);
      const w = Math.round(at(T.width, 0.2 + 0.6 * h(1)) * 100) / 100, gap = T.width[0] >= 9 ? 0.8 : 0;
      const b: Building = { side: 0, a0: a + gap, a1: a + gap + w, n0: 0.4, d: at(T.depth, h(2)), type, year: Math.round(at(T.years, h(3))), floors: Math.round(at(T.floors, h(4))), model: Math.floor(h(5) * 1000), mat: T.mats[0], wall: 0, trim: 0, accent: 0, roof: 0,
        door: a + gap + Math.max(1.4, Math.min(w - 1.4, w * (h(6) < 0.4 ? 0.5 : h(6) < 0.7 ? 0.2 : 0.8))), flank: [i && !gap ? "party" : "gap", i < all.length - 1 && !gap ? "party" : "gap"], shop: T.shop ? 1 : 0, done: [] };
      if (T.entries) { const E = T.entries[Math.floor(h(8) * T.entries.length)].e, out = entryOf({ ...b, entry: E })!.out; b.entry = E; b.n0 = Math.max(b.n0, out + 0.06); }
      drawDesign(b, new Batch(), s, mulberry32(Math.floor(h(7) * 1e9)));
      const v = s.view(); for (let q = m; q < s.mark(); q++) high = Math.max(high, v.pos[q * 3 + 1]);
      sys.log(`${type} m${b.model} ${w.toFixed(1)} m, ${b.floors} floors: ${(s.mark() - m) / 3} triangles, ${(k.mark() - j) / 2} lines`);
      a += w + 2 * gap;
    });
    k.seg(-20, CURB_H, 15, a + 40, CURB_H, 15); k.seg(-20, 0, 14.9, a + 40, 0, 14.9);
    const f = s.build(skFillMaterial()), l = k.build(); if (f) root.add(f); if (l) root.add(l);
    return { root, w: a, high, cam: view, label: list };
  }
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(38, sys.width / sys.height, 0.5, 400);
      IS_ROWS.split("/").forEach((q, i) => { const R = makeRow(q, i); R.root.visible = false; rows.push(R); scene.add(R.root); });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ color: SK_PAPER, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
      ground.rotation.x = -Math.PI / 2; scene.add(ground);
      sketch = new Sketch(sys.width, sys.height); sketch.weight = 1;
    },
    render(ctx, f) {
      captureCanvasClass(ctx);
      const i = Math.floor(f.t + 1e-6), R = rows[Math.floor(i / nights.length) % rows.length], n = nights[i % nights.length], mid = 9 + R.w / 2;
      for (const q of rows) q.root.visible = q === R;
      if (R.cam === "street") { cam.position.set(4, 2.6, 9); cam.lookAt(9 + R.w * 0.6, 4.2, 18); }
      else if (R.cam === "close") { cam.position.set(mid - 6, 2.4, 6); cam.lookAt(mid + 1, 3.6, 18); }
      else if (R.cam === "far") { cam.position.set(mid - 30, 9, -62); cam.lookAt(mid, 5, 18); }
      else if (R.cam === "high") { cam.position.set(mid - R.w * 0.5, R.high + 12, 18 - R.w * 0.8); cam.lookAt(mid, R.high * 0.4, 22); }
      else { const d = Math.max(R.w * 0.52, R.high * 1.6); cam.position.set(mid - d * 0.25, 3 + R.high * 0.15, 18 - d); cam.lookAt(mid, R.high * 0.47, 20); }
      cam.updateProjectionMatrix(); sketchDrawing(f.t); sketch.night = n; SK.glow.value = n;
      r.setRenderTarget(sketch.target); r.setClearColor(SK_PAPER, 1); r.clear(); r.render(scene, cam); sketch.finish(r, cam);
      ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
