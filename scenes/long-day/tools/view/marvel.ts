// The viewer's subject for a marvel of Otherwise (tools/view.ts): it plays one marvel's show with the truck, between two plain streets.
//   make view VIDEO=1 VIEW='marvel id=example from=-3 secs=14'
//   make view VIEW='marvel id=arch cam=above t=6'
//
// To add a marvel `<id>` (src/city-surreal/marvels.ts MARVEL_IDS):
//   1. src/city-surreal/marvel-<id>-way.ts exports its MarvelWay, and imports nothing that draws. Put it in marvel-ways.ts.
//   2. src/city-surreal/marvel-<id>.ts exports its MarvelMaker. Put it in marvel-makers.ts.
// marvel-example.ts, beside this file, shows both in one.
//
// Its keys: `from` is the marvel's clock (s) when the shot begins, below 0 for the road up to it, and `secs` how long the shot lasts. `night`, `wet` and
// `snow` go from 0 to 1, and `seed` is the visit's. `streets=0` leaves the plain streets out. `cam` is the camera:
//   show    the follow camera, with the show's own blended in as in the scene (the default)
//   follow  the follow camera throughout
//   side, above, front   the truck from its right, from over it and from ahead
//   far     the whole street from its right
// It logs the most triangles and draw calls of the shot, and each fault it finds in the marvel's way.
import * as THREE from "three@0.187.0";
import type { Built, Subject } from "./subject.ts";
import { num } from "./subject.ts";
import type { MarvelMaker, MarvelShow, MarvelTown } from "../../src/city-surreal/marvel-show.ts";
import type { MarvelId } from "../../src/city-surreal/marvels.ts";
import { MARVEL_MAKERS } from "../../src/city-surreal/marvel-makers.ts";
import { MARVEL_WAYS, marvelAt, marvelPose } from "../../src/city-surreal/marvel-ways.ts";
import { MarvelCamera, placeMarvelTruck } from "../../src/city-surreal/marvel-runner.ts";
import { marvelFaults } from "../../src/city-surreal/marvel-check.ts";
import { STREET_INK, drawStreet, streetBatches, streetMeshes } from "../../src/city-surreal/marvel-street.ts";
import { MARVEL_MOUTH } from "../../src/city-surreal/marvels.ts";
import { SURREAL_SETTS_LAID } from "../../src/city-surreal/surreal-walls.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { marvelExample } from "./marvel-example.ts";

const VWM_SKY = 0xc0cad1, VWM_NIGHT = 0x0a1020;   // (the night's is tools/view.ts VW_NIGHT_SKY)
const VWM_LONG = 180;   // m: how long the plain street at each end is
// A plain street of the Rows from x0 to x1 in the marvel's frame, and the junction where it meets the marvel's street, whose middle is at `cross`.
function vwmStreet(x0: number, x1: number, seed: number, cross: number): THREE.Group {
  const g = new THREE.Group(), q = streetBatches(), M = MARVEL_MOUTH;
  drawStreet(q, { x0: x0 === cross ? x0 + M : x0, x1: x1 === cross ? x1 - M : x1, seed });
  // (The crossing street lies a little lower than a marvel's own ground, which some marvels carry over the junction.)
  q.ground.poly([[cross - M, -0.03, 60], [cross + M, -0.03, 60], [cross + M, -0.03, -60], [cross - M, -0.03, -60]], [[cross - M, 60], [cross + M, 60], [cross + M, -60], [cross - M, -60]], STREET_INK.road, SURREAL_SETTS_LAID);
  g.add(...streetMeshes(q));
  return g;
}

// What a show stands in the streets that its own street runs between, just before it and just after it, while the town there is seen too: how much of it
// is over half a metre up at the junction that the truck is by, and how far out it reaches.
const VWM_SEES = 130;   // m: how far from the junction it looks
function vwmStrays(show: MarvelShow): string[] {
  const out: string[] = [], W = show.way, P = marvelPose(), eye = new THREE.Vector3(), v = new THREE.Vector3(), m = new THREE.Matrix4(), M = MARVEL_MOUTH;
  for (const [name, t, end, x0, over] of [["start", -0.5, "first", 0, (x: number) => M - x], ["end", W.secs + 0.5, "last", W.length, (x: number) => x - (W.length - M)]] as const) {
    if (!show.town(Math.min(W.secs, Math.max(0, t))).shown) continue;
    marvelAt(W, t, P); show.frame(t, P, eye.set(P.x - 15, 8, P.z), { night: 0, wet: 0, snow: 0 }); show.root.updateMatrixWorld(true);
    let n = 0, far = 0, z0 = Infinity, z1 = -Infinity;
    show.root.traverseVisible((o: any) => {
      const at = o.isMesh && o.geometry.attributes.position; if (!at || at.count > 2e6) return;
      for (let i = 0, k = o.isInstancedMesh ? o.count : 1; i < k; i++) {
        m.copy(o.matrixWorld); if (o.isInstancedMesh) { const q = new THREE.Matrix4(); o.getMatrixAt(i, q); m.multiply(q); }
        for (let j = 0; j < at.count; j++) { v.fromBufferAttribute(at, j).applyMatrix4(m); const d = over(v.x); if (v.y > 0.5 && v.y < 40 && d > 0.6 && Math.hypot(v.x - x0, v.z) < VWM_SEES) { n++; far = Math.max(far, d); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); } }
      }
    });
    if (n) out.push(`at its ${name}, ${n} corners of its set stand in the street at its ${end} junction, up to ${far.toFixed(1)} m out, from ${z0.toFixed(0)} to ${z1.toFixed(0)} m across`);
  }
  return out;
}

const vwmSubject: Subject = {
  about: "a marvel of Otherwise played with the truck: id= (a MarvelId, or example), from= the marvel's clock at the start (s), night= wet= snow= (0 to 1), seed=, streets=0, cam=show|follow|side|above|front|far",
  make(ctx, p): Built {
    const id = p.id ?? "example", maker: MarvelMaker | undefined = id === "example" ? marvelExample : MARVEL_MAKERS[id as MarvelId];
    if (!maker) throw new Error(`view: no marvel "${id}"; the marvels with a maker are: example ${Object.keys(MARVEL_MAKERS).join(" ")}`);
    const facade = ctx.mats.facade(), T0 = Date.now(), making = maker({ solid: ctx.mats.solid, glow: ctx.mats.glow, facade }, num(p, "seed", 7));
    let parts = 0, longest = 0, at = Date.now(), made = making.next();
    while (!made.done) { parts++; longest = Math.max(longest, Date.now() - at); at = Date.now(); made = making.next(); }
    const show = made.value, W = show.way; longest = Math.max(longest, Date.now() - at);
    ctx.sys.log(`marvel ${id}: ${W.length} m of street, from ${W.from} to ${W.to} m in ${W.secs.toFixed(2)} s; made in ${Date.now() - T0} ms, ${parts + 1} parts, the longest ${longest} ms`);
    for (const f of marvelFaults(W)) ctx.sys.log(`marvel ${id}: FAULT ${f}`);
    if (id !== "example" && MARVEL_WAYS[id as MarvelId] !== W) ctx.sys.log(`marvel ${id}: FAULT its way is not the one in marvel-ways.ts`);
    for (const f of vwmStrays(show)) ctx.sys.log(`marvel ${id}: FAULT ${f}`);
    setCityStyle(STYLES.victorian, null);
    const root = new THREE.Group(), before = new THREE.Group(), after = new THREE.Group(), kit = new TruckKit(), truck = new Truck(kit, "box16"), rig = new THREE.Group();
    if (p.streets !== "0") { before.add(vwmStreet(-VWM_LONG, 0, 11, 0)); after.add(vwmStreet(W.length, W.length + VWM_LONG, 12, W.length)); }
    truck.setPose(0, 0, 0); rig.add(truck.root); root.add(before, after, show.root, rig);
    const pose = marvelPose(), camera = new MarvelCamera(), eye = new THREE.PerspectiveCamera(50, 3, 0.3, 2000), from = num(p, "from", -4);
    let home: THREE.Vector3 | null = null, t = from, peak = [0, 0], most = 0, said = -1, town: MarvelTown = { shown: true, past: false };
    // The follow camera behind the truck, as it is on a street. The truck is at `along` while the marvel lasts, so this is where it would be with no marvel.
    const follow = (cam: THREE.PerspectiveCamera) => {
      const c = Math.min(W.secs, Math.max(0, t)), x = t === c ? W.along(t) : pose.x;
      cam.position.set(x - 12.8, 13, 4.5); cam.up.set(0, 1, 0); cam.lookAt(x + 24, 0, 3); cam.fov = 50; cam.near = 0.3;
    };
    const place = (cam: THREE.PerspectiveCamera, name: string) => {
      const P = pose, k = P.scale;
      follow(cam);
      if (name === "show") camera.blend(cam, show, t);
      else if (name === "side") { cam.position.set(P.x + 2, P.y + 4 * k, P.z + 22 * k); cam.lookAt(P.x + 2, P.y + 1.5 * k, P.z); }
      else if (name === "front") { cam.position.set(P.x + 24 * k, P.y + 4 * k, P.z + 3 * k); cam.lookAt(P.x, P.y + 1.5 * k, P.z); }
      else if (name === "above") { cam.position.set(P.x - 1, P.y + 45, P.z); cam.up.set(1, 0, 0); cam.lookAt(P.x, P.y, P.z); }
      else if (name === "far") { cam.position.set(W.length / 2, 30 + W.length * 0.2, W.length * 0.75); cam.lookAt(W.length / 2, 0, 0); }
      else if (name !== "follow") throw new Error(`view: marvel has no camera "${name}"; its cameras are: show, follow, side, above, front, far`);
    };
    return {
      root, focus: new THREE.Vector3(W.length / 2, 3, 0), size: 60, ground: false,
      frame(time, shot) {
        const q = shot.params, night = num(q, "night", 0);
        t = from + time; marvelAt(W, t, pose); ctx.night.value = night;
        kit.paintLiveries(); placeMarvelTruck(rig, pose); truck.distance = pose.rolled; truck.speed = pose.speed; truck.headlights = night > 0; show.truck?.(t, truck); truck.update(0, t);
        place(eye, q.cam ?? "show"); eye.updateMatrixWorld();
        show.frame(t, pose, eye.position, { night, wet: num(q, "wet", 0), snow: num(q, "snow", 0) });
        town = show.town(t); before.visible = town.shown && !town.past; after.visible = town.shown;
        const fog = (q.cam ?? "show") === "show" ? camera.fog : 1; ctx.scene.fog = new THREE.Fog(night > 0 ? VWM_NIGHT : VWM_SKY, 60 * fog, 170 * fog);
        // (The viewer's sun shines from where it stands towards the middle of the picture.)
        const sun = ctx.scene.children.find((o) => o instanceof THREE.DirectionalLight); if (sun) { home ??= sun.position.clone(); sun.position.copy(home); if ((q.cam ?? "show") === "show") camera.light(sun.position); }
        const i = ctx.renderer.info.render; if (i.triangles > peak[0]) peak = [i.triangles, t]; most = Math.max(most, i.calls);
        if (Math.floor(t) !== said) { said = Math.floor(t); if (peak[0]) ctx.sys.log(`marvel ${id}: ${t.toFixed(1)} s: most so far ${peak[0]} triangles (at ${peak[1].toFixed(2)} s) and ${most} draws`); }
      },
      sky: VWM_SKY,
      camera(cam, shot) { place(cam, shot.params.cam ?? "show"); return true; },
    };
  },
};
export const SUBJECTS_MARVEL: Record<string, Subject> = { marvel: vwmSubject };
