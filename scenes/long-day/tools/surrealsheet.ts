// The designers' sheet for Otherwise: one building type a second on a lot of its own, in the town's own material. Each still holds it by day from its front
// left, by day from behind and above, and at night from its front right. Render it with
//   make -f tools/surrealsheet.mk surrealsheet TYPES=plainterrace,skygap [EACH=2] [LOOK=...] [AT=<s>] [SURREALSHEET_OUT=build/<yours>]   -> build/surrealsheet/sheet00.png, ...
// EACH is how many models of each type are shown, from the lowest to the tallest, and AT is the second that what moves is shown at. The looks are
//   std     the whole building            close   its lower floors          high   its roof            back   its back and its far end
//   far     without what is fine (geom.ts fineFrom)
//   edge    from 110 m, where the detail changes, as many pixels to a metre as on the board: whole by day, without what is fine by day, and the same by night
//   road    from over the lane beside it, 46 m and 22 m before it by day and 22 m before it by night
//   time    its front by day at three moments, 1.5 s apart, for what moves
//   row     the types wall to wall along one side of a street of the Rows, by day and by night from two places, with their share of the street
//   street  a stretch of the Rows as a marvel draws it (marvel-street.ts); TYPES is not read
import * as THREE from "three@0.187.0";
import { BUILDING_TYPES } from "../src_world/designs/all.ts";
import type { Building } from "../src/streetbuild.ts";
import { updateLampLights } from "../src/atmosphere.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { drawBackRows, drawPavement, drawPlanting, drawLots, drawRoad, drawStreet, streetBatches, streetMeshes, WALK_BACK } from "../src/city-surreal/marvel-street.ts";
import { plSetClock } from "../src/city-scifi/clock.ts";
import { surrealMovingMesh } from "../src/city-surreal/surreal-moving.ts";
import { surrealFacades, surrealWalls } from "../src/city-surreal/surreal-walls.ts";
import { setFacadeAtlas } from "../src/facade.ts";
import { paintFacadeAtlas } from "../src/facadeart.ts";
import { Batch } from "../src/geom.ts";
import { SURREAL_DOORS, SURREAL_INK, SURREAL_ROOFS } from "../src/kit/surreal.ts";
import { LAMPS_ON, NIGHT_GLOW } from "../src/nightlight.ts";
import { frontPt } from "../src/shapes.ts";
import { setCityStyle } from "../src/palette.ts";
import { mulberry32 } from "../src/rng.ts";
import { drawBuilding } from "../src/streetbuild.ts";
import { STYLES } from "../src/styles.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const OS_TYPES: string = "plainterrace";
const OS_EACH: number = 2;
const OS_LOOK: string = "std";
const OS_AT: number = 0;
const OS_WALLS = [SURREAL_INK.rose, SURREAL_INK.putty, SURREAL_INK.blue, SURREAL_INK.ochre, SURREAL_INK.grey, SURREAL_INK.umber], OS_STONE = [SURREAL_INK.lime, SURREAL_INK.grey, SURREAL_INK.putty], OS_WORKS = [SURREAL_INK.clay, SURREAL_INK.sand, SURREAL_INK.rust, SURREAL_INK.ochre], OS_FOV = OS_LOOK === "far" ? 3 : 24, OS_DAY = 0xc0cad1, OS_NIGHT = 0x0a1020;
const OS_TALL = ["turningtower", "airingtower"];   // (types whose moving part is what is tall)
const osStreet = OS_LOOK === "street" || OS_LOOK === "row";

export default function createScene({ sys, assets }: SceneInputs): Scene {
  setWorldBytes(assets[WORLD_ASSET].bytes);
  setCityStyle(STYLES.victorian, null);
  const list = (OS_LOOK === "street" ? "plainterrace" : OS_TYPES).split(",").flatMap((type, n) => Array.from({ length: OS_EACH }, (_, i): Building => {
    const T = BUILDING_TYPES[type]; if (!T) throw new Error(`surrealsheet: no type "${type}"`);
    const k = n + i * 2, q = OS_EACH > 1 ? i / (OS_EACH - 1) : 0.5, w = T.width[0] + (T.width[1] - T.width[0]) * (OS_LOOK === "row" ? 0.5 : q), a0 = 40 - w / 2, walls = T.mats[0] === "stone" ? OS_STONE : T.years[0] === 1890 ? OS_WORKS : OS_WALLS, wall = walls[k % walls.length], shop = T.shop ? 1 : 0, E = T.entries?.[i % T.entries.length], a1 = a0 + w, corner = T.corner === "only";
    return { side: 0, a0, a1, n0: 0.4, d: (T.depth[0] + T.depth[1]) / 2, type, year: Math.min(T.years[1], Math.max(T.years[0], 1910)), floors: Math.round(T.floors[0] + (T.floors[1] - T.floors[0]) * q), model: 11 + i * 17 + n, mat: k % 2 ? "stucco" : "brick", wall, trim: SURREAL_INK.chalk, accent: SURREAL_DOORS[k % 3], roof: SURREAL_ROOFS[k % 3],
      door: corner ? a0 + 1.65 : a0 + w * (T.mid ? 0.5 : i % 2 ? 0.25 : 0.75), flank: [OS_LOOK === "row" ? "party" : "gap", corner ? "street" : OS_LOOK === "row" ? "party" : "gap"], shop, done: [], ...(E ? { entry: E.e } : {}) } as Building;
  }));
  let r: THREE.WebGLRenderer, now = -1, bare: Batch, plain: THREE.Mesh, whole: THREE.Mesh, box = new THREE.Box3(), painted = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(OS_FOV, 1, OS_LOOK === "far" ? 20 : 0.5, 3000), sun = new THREE.DirectionalLight(0xffffff, 2.4), hemi = new THREE.HemisphereLight(0xcfe6ff, 0x887f70, 2), root = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: 0x8f8c80 }));
  const show = (b: Building) => { const s = new Batch(); drawBuilding(b, new Batch(), s, mulberry32(b.model)); return s; };
  const say = (i: number, b: Building, s: Batch) => {
    // (The trims of a moving part are drawn from afar too, with the rest of it: geom.ts takeMoving.)
    const still = (v: number) => s.moving.reduce((t, p) => t - Math.max(0, Math.min(v, p.to) - p.from), v);
    const n = s.mark() / 3, go = s.moving.reduce((t, p) => t + p.to - p.from - 3, 0) / 3, far = n - ((s as any).fine as number[]).reduce((t, v, i) => t + (i % 2 ? still(v) : -still(v)), 0) / 3;
    sys.log(`${osStreet ? "lot" : "building"}: ${String(i).padStart(3, "0")} ${b.type} m${b.model} f${b.floors} ${(b.a1 - b.a0).toFixed(1)}x${b.d.toFixed(1)} ${n} triangles, ${far} from afar, ${go} of them moving`);
  };
  // The street of `row` and `street`, in a marvel's frame.
  const long = OS_LOOK === "row" ? Math.max(60, list.reduce((t, b) => t + b.a1 - b.a0, 0)) : 142;
  const lay = () => {
    const q = streetBatches();
    if (OS_LOOK === "street") drawStreet(q, { x0: 0, x1: long, seed: 7 });
    else {
      drawRoad(q.ground, 0, long); for (const k of [-1, 1] as const) { drawPavement(q, k, 0, long); drawPlanting(q, k, 0, long); drawLots(q.walls, k, 0, long); }
      let x = 0; for (const [i, b] of list.entries()) { const m = q.walls.mark(); drawBuilding(b, q.walls, q.walls, mulberry32(b.model)); q.walls.transformFrom(m, { ox: x - b.a0, oz: WALK_BACK - 18, rot: 0 }); x += b.a1 - b.a0; say(i, b, show(b)); }
      // (Side 0 has its corner's other front at its a0 end, which the row stands on x = 0 with.)
      drawBackRows(q.walls, 1, { x0: 0, x1: long, seed: 5 });
    }
    sys.log(`street: ${q.ground.mark() / 3 + q.walls.mark() / 3} triangles in all`);
    return streetMeshes(q);
  };
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false); r.setScissorTest(true);
      ground.rotation.x = -Math.PI / 2; ground.position.y = osStreet ? -0.05 : 0.13; scene.add(sun, hemi, root, ground);
      if (osStreet) root.add(...lay());
    },
    render(c2d, f) {
      captureCanvasClass(c2d); if (!painted) { setFacadeAtlas(surrealFacades(), paintFacadeAtlas()); painted = true; }
      plSetClock(OS_AT + f.t % 1); const i = Math.floor(f.t + 1e-6), light = (dark: boolean, u = 0, v = 1) => { sun.position.set(u * 1.6 || 0.5, 0.9, v); sun.intensity = dark ? 0.05 : 2.4; hemi.intensity = dark ? 0.25 : 2; NIGHT_GLOW.value = LAMPS_ON.value = dark ? 1 : 0; };
      if (osStreet) {
        const dark = i >= 2, eye = [[8, 13, 4.5, 45, 0, 3], [long * 0.35, 9, -5, long * 0.35 + 13, 3, 12]][i % 2]; if (i > now) { now = i; sys.log(`building: ${String(i).padStart(3, "0")} the street by ${dark ? "night" : "day"}`); }
        cam.fov = 50; cam.aspect = sys.width / sys.height; cam.position.set(eye[0], eye[1], eye[2]); cam.lookAt(eye[3], eye[4], eye[5]); cam.updateProjectionMatrix(); light(dark, 0.4, -0.7);
        updateLampLights(new THREE.Vector3(eye[3], 0, 0)); scene.fog = new THREE.Fog(dark ? OS_NIGHT : OS_DAY, 60, 170);
        r.setViewport(0, 0, sys.width, sys.height); r.setScissor(0, 0, sys.width, sys.height); r.setClearColor(dark ? OS_NIGHT : OS_DAY); r.clear(); r.render(scene, cam); c2d.drawImage(r.domElement as any, 0, 0); return;
      }
      const b = list[Math.min(list.length - 1, i)];
      if (i !== now && i < list.length) { now = i; root.clear(); const s = show(b); say(i, b, s); const moving = surrealMovingMesh(s), wall = surrealWalls(), far = wall.userData.fineFar; if (OS_LOOK === "edge") { wall.userData.fineFar = -1e6; bare = show(b); surrealMovingMesh(bare); root.add(plain = bare.build(wall)!); wall.userData.fineFar = 1e6; } const m = s.build(wall)!; wall.userData.fineFar = far; whole = m; root.add(m); if (moving) root.add(moving); m.geometry.computeBoundingBox(); box = m.geometry.boundingBox!.clone(); if (moving && OS_TALL.includes(b.type)) box.max.y = Math.max(box.max.y, 28); }
      const mid = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2, back = R / Math.tan(OS_FOV / 2 * Math.PI / 180) * (OS_LOOK === "close" ? 0.42 : 0.94), w = sys.width / 3;
      if (OS_LOOK === "close") mid.y = Math.min(mid.y, 4.5);
      const high = OS_LOOK === "high" ? 1.4 : 0, rear = OS_LOOK === "back" ? -1 : 1, F = -1;   // (side 0 has its street at its low z)
      const pane = (k: number, dark: boolean) => { r.setViewport(w * k, 0, w, sys.height); r.setScissor(w * k, 0, w, sys.height); r.setClearColor(dark ? OS_NIGHT : OS_DAY); r.clear(); r.render(scene, cam); };
      if (OS_LOOK === "road") {
        cam.fov = 44; ([[46, false], [22, false], [22, true]] as const).forEach(([far, dark], k) => { const [x, z] = frontPt(0, b.a0 - far, -5), [ax, az] = frontPt(0, b.a0 + 4, -7); cam.position.set(x, 13, z); cam.lookAt(ax, 6, az); cam.updateProjectionMatrix(); light(dark, -0.6, 0.7 * F); pane(k, dark); });
      } else if (OS_LOOK === "edge") {
        for (const k of [0, 1, 2]) { whole.visible = !(plain.visible = k > 0); cam.fov = 44; cam.position.copy(mid).addScaledVector(new THREE.Vector3(-0.45, 0.12, F).normalize(), 110); cam.lookAt(mid); cam.updateProjectionMatrix(); light(k === 2, -0.45, F * 0.6); pane(k, k === 2); }
      } else if (OS_LOOK === "time") {
        for (const k of [0, 1, 2]) { plSetClock(OS_AT + k * 1.5); const dir = new THREE.Vector3(-0.45, 0.25, F).normalize(); cam.position.copy(mid).addScaledVector(dir, back * 0.8); cam.lookAt(mid); cam.updateProjectionMatrix(); light(false, -0.45, F * 0.6); pane(k, false); }
      } else ([[-0.75, high || 0.2, 1, 0], [0.7, high || 0.75, -1, 0], [0.6, high || 0.3, 1, 1]] as const).forEach(([u, up, v, dark], k) => {
        const dir = new THREE.Vector3(u, up, v * F * rear).normalize();
        cam.position.copy(mid).addScaledVector(dir, back); cam.position.y = Math.max(cam.position.y, 1.6); cam.lookAt(mid); cam.updateProjectionMatrix(); light(!!dark, u, v * F * rear * 0.6); pane(k, !!dark);
      });
      c2d.drawImage(r.domElement as any, 0, 0);
    },
  };
}
