// Test scene: one stop staged on its own (src/stage.ts), the crew working it at the kerb by a
// building's door, filmed from a fixed camera, to see the chores quickly without a journey round
// them. Build and render it (and a clip of it) with
//   make stage [STAGE="box26 boxes drop"] [VIEW=quarter] [FROM=0] [SECS=12] [SPEED=1]
//     -> build/stage/stage.mp4
// STAGE: model cargo kind [dock] [nodoor | door=x (the door's middle along the truck)] [stoop | recess | porch] [look=n] [vic (in the
// Victorian city: the truck a carriage, the street of setts and stone, truck.ts makeCarriage)] [whimsy (in the
// whimsy city: the truck a cartoon, the crew in whimsy dress, the building's door the city's round-topped one with its portholes)]; VIEW: odd (with by=far, by=round or by=wall: the stop's own camera), quarter (from behind, by the street), side (along the
// truck's kerb side), rear (straight behind), top (straight down), near (close on the driver), mate (close on the worker who shares a long load), dock (on the driver, from the back of a dock's platform), corner (fixed on its back from the street side), door (fixed on the building's door), roof (fixed, it looks down on the cab's roof and door), into (fixed, in through its back), bed (on the driver from behind them, up in the truck), climb (fixed, side on to its back, close), lift (fixed, on a forklift and the back of the truck, or the deck of a flatbed, that it works at); FROM: seconds into the stop.
import * as THREE from "three@0.187.0";
import { Batch } from "../src/geom.ts";
import { Crew } from "../src/crew.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import { SPECS, truckLayout } from "../src/truckspec.ts";
import { CURB_H } from "../src/grid.ts";
import { DOCK_DEPTH, DOCK_PLATFORM } from "../src/facilities.ts";
import { makeStage, stageSpec } from "../src/stage.ts";
import { captureCanvasClass } from "../src/canvas.ts";
import { FrontDoorFx } from "../src/dockfx.ts";
import { updateDriverSpot } from "../src/cutaway.ts";
import { doorWindow, kerbDoorLeaves } from "../src/doors.ts";
import { DWELL } from "../src/sim.ts";
import { oddShot } from "../src/city-surreal/surreal-stops.ts";
import { FIG_STYLE } from "../src/bodies.ts";
import { whimsyKerbDoor } from "../src_world/designs/themes/whimsy-buildings-town.ts";
import { setWorldBytes } from "../src/worlddata.ts";
import { useClay } from "../src/clay.ts";
import { PACKED_CLAY } from "../build/world/clay-packed.ts";
import { WORLD_ASSET } from "../build/world/world-packed.ts";

const STAGE_SPEC: string = "box26 boxes drop";
const STAGE_VIEW: string = "quarter";
const STAGE_FROM: number = 0;
const STAGE_SPEED: number = 1;

export default function createScene({ sys, assets }: SceneInputs): Scene {
  useClay(assets[PACKED_CLAY.asset].bytes);
  setWorldBytes(assets[WORLD_ASSET].bytes);   // (the cities, the roads and the 2D art: worlddata.ts)
  let r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, crew: Crew, truck: Truck, kit: TruckKit;
  let door: FrontDoorFx | null = null, shut: THREE.Mesh | null = null;
  const words = STAGE_SPEC.split(/\s+/), vic = words.includes("vic"), whimsy = words.includes("whimsy");
  const spec = { ...stageSpec(words.filter((w) => w !== "vic" && w !== "whimsy")), victorian: vic, whimsy }, S = makeStage(spec), model = spec.model;
  // (The street's, the pavement's and the building's colours: the Victorian city's setts, flags and
  // brick, or the whimsy's plum street, pink pavement and pastel wall.)
  const STREET = vic ? 0x5c5852 : whimsy ? 0x5a4a6e : 0x34363a, PAVE = vic ? 0x8f897c : whimsy ? 0xd9a9b8 : 0x9a9890, WALL = vic ? 0x8a4632 : whimsy ? 0xc6e2a0 : 0x7a5040;
  let last = -1;
  return {
    setup() {
      const gl = sys.gl({ antialias: true });
      r = new THREE.WebGLRenderer({ canvas: gl.canvas as any, context: gl }); r.setSize(sys.width, sys.height, false);
      scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, sys.width / sys.height, 0.2, 300);
      const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-30, 50, -20);
      scene.add(sun, new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 1.8));
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      // The street, the pavement up its kerb, and the building's front with its doorway into a dark
      // room (the driver turns round in there, out of sight).
      const b = new Batch(), W = S.wallZ, d = S.kerbDoor;
      b.box(0, -0.05, 0, 80, 0.1, 30, STREET);
      if (!spec.dock) b.box(0, CURB_H / 2, (S.kerbZ + W + 8) / 2, 80, CURB_H, W + 8 - S.kerbZ, PAVE);
      // (A dock: its platform behind the truck, and the building's front at the back of it, a dark
      // doorway in it behind the truck's back.)
      if (spec.dock) {
        const e = truckLayout(model).rear, w = e - DOCK_DEPTH, P = DOCK_PLATFORM;
        b.box((e + w - 8) / 2, P / 2, 0, e - w + 8, P, 30, 0x84827c);
        b.box(e - 0.06, P - 0.05, 0, 0.14, 0.12, 30, 0xd8b020);
        if (STAGE_VIEW !== "dock" && STAGE_VIEW !== "lift") for (const s of [-1, 1]) b.box(w - 0.15, P + 1.8, s * 8.2, 0.3, 3.6, 13.6, WALL);
        if (STAGE_VIEW !== "dock" && STAGE_VIEW !== "lift") b.box(w - 0.15, P + 3.2, 0, 0.3, 0.8, 3, WALL), b.box(w - 3, P + 1.4, 0, 0.1, 2.8, 8, 0x111111), b.box(w - 1.6, P + 0.01, 0, 2.8, 0.02, 8, 0x222222);
      }
      const x0 = -40, x1 = 40, dx0 = d ? d.x - d.half : 0, dx1 = d ? d.x + d.half : 0, H = spec.by === "wall" ? 11 : 6, T = 6;
      if (d) {
        b.box((x0 + dx0) / 2, H / 2, W + T / 2, dx0 - x0, H, T, WALL);
        b.box((dx1 + x1) / 2, H / 2, W + T / 2, x1 - dx1, H, T, WALL);
        // (The way in: its steps and landing with a cheek either side, a porch's posts and roof, a recess's sides.)
        const w = d.way, R = w?.rise ?? 0, top = CURB_H + R;
        if (w) {
          for (let k = 0; k < w.steps; k++) { const o = w.land + k * w.tread, y = CURB_H + w.rise * (w.steps - k) / w.steps; b.box(d.x, y / 2, W - o / 2, 2 * w.half - 0.02 * k, y, o, k % 2 ? 0xb4aea2 : 0xc2bcb0); }
          for (const s of [-1, 1]) {
            if (!w.rise) b.box(d.x + s * (w.half + 1.4), 1.6, W - w.run / 2, 2.8, 3.2, w.run, WALL);
            else if (w.land > 1) { b.box(d.x + s * (w.half + 0.12), 1.5, W - w.land + 0.1, 0.16, 3, 0.16, 0xf0e8d8); b.box(d.x + s * (w.half + 0.7), top / 2, W - w.land / 2, 1.4, top, w.land, 0xb4aea2); }
            else b.box(d.x + s * (w.half + 0.09), (top + 0.12) / 2, W - w.run / 2, 0.18, top + 0.12, w.run, 0x9c968a);
          }
          if (!w.rise || w.land > 1) b.box(d.x, 3.15, W - w.land / 2, 2 * w.half + 3, 0.2, w.land + 0.2, w.rise ? 0xf0e8d8 : WALL);
        }
        b.box(d.x, (d.h + top + H) / 2, W + 0.15, 2 * d.half, H - d.h - top, 0.3, WALL);
        // (The room: a floor at the pavement's height, its walls and ceiling dark.)
        // (Deep enough for a line of goats led in behind the driver: chores.ts flipIn.)
        b.box(d.x, d.h + top + 0.05, W + 4.5, 2 * d.half + 6, 0.1, 9, 0x111111);
        b.box(d.x, top, W + 4.5, 2 * d.half + 6, 0.02, 9, 0x222222);
        for (const s of [-1, 1]) b.box(d.x + s * (d.half + 3), H / 2, W + 4.5, 0.1, H, 9, 0x111111);
        b.box(d.x, H / 2, W + 8.95, 2 * d.half + 6, H, 0.1, 0x111111);
        // (A whimsy stage draws the city's own door over the doorway, portholes and all, as doors.ts entranceDoor does.)
        if (whimsy) whimsyKerbDoor(b, d.x, W, CURB_H, d.half, d.h, d.panel, d.frame, d.wide);
      } else if (!spec.dock) b.box(0, H / 2, W + T / 2, 80, H, T, WALL);
      scene.add(b.build(mat)!);
      kit = new TruckKit(); truck = new Truck(kit, model, null); scene.add(truck.root);
      if (vic) truck.carriage = 1;
      if (whimsy) { truck.toon = 1; FIG_STYLE.theme = "whimsy"; }
      truck.follow(0, 0, 0, 0, 0);
      crew = new Crew(scene, new THREE.MeshLambertMaterial({ vertexColors: true }));
      // (The front door: swung open as the journey has it (FrontDoorFx), and shut, its panel.)
      if (d) {
        door = new FrontDoorFx(scene);
        // (A whimsy stage has its shut door in the batch already, where the open doorway covers it.)
        if (!whimsy) {
          shut = new THREE.Mesh(new THREE.BoxGeometry(2 * d.half, d.h, 0.06), new THREE.MeshLambertMaterial({ color: d.panel }));
          shut.position.set(d.x, CURB_H + (d.way?.rise ?? 0) + d.h / 2, W - 0.02); scene.add(shut);
          // (Its windows sit in the middle of each leaf, as the city draws them: doors.ts doorWindow.)
          const win = doorWindow(d, false, false);
          if (win) for (const cx of kerbDoorLeaves(d, false) === 2 ? [-d.half / 2, d.half / 2] : [0]) {
            const g = new THREE.Mesh(new THREE.PlaneGeometry(win.w, win.h), new THREE.MeshLambertMaterial({ color: win.color }));
            g.position.set(cx, win.y - d.h / 2, -0.031); g.rotation.y = Math.PI; shut.add(g);
          }
        }
      }
    },
    render(ctx, f) {
      if (last < 0) { captureCanvasClass(ctx); kit.paintLiveries(); }
      const t = STAGE_FROM + f.t * STAGE_SPEED, dt = last < 0 ? 0 : Math.max(0, t - last);
      last = t;
      S.setTime(Math.min(t, S.length));
      crew.update(dt, S.journey, truck, null, cam);
      truck.update(dt);
      if (door) { door.update(S.journey, crew.workerRoot, crew.forkDoor); if (shut) shut.visible = !door.shown; }
      // The camera: on the action, the driver, held level.
      const p = crew.driver.root.getWorldPosition(new THREE.Vector3());
      // (Along the truck no further back than a little behind its tail: a trailer's is 15 m back.)
      const R = truckLayout(model).bedRear, fx = THREE.MathUtils.clamp(p.x, Math.min(-12, R - 4), 4), fz = THREE.MathUtils.clamp(p.z, -1, S.wallZ);
      // (An impossible stop from its own camera once the truck is opened, and from the quarter before and after.)
      const ph = S.journey.dwellPhase(), shot = STAGE_VIEW === "odd" ? oddShot(S.chores, (S.journey as any).choreStart, t - DWELL.park) : null;
      if (shot && ph.phase !== "enter" && ph.phase !== "startup") { cam.position.copy(shot.pos); cam.lookAt(shot.look); cam.fov = shot.fov; }
      else if (STAGE_VIEW === "top") { cam.position.set(fx, 16, fz + 0.01); cam.lookAt(fx, 0, fz); cam.fov = 40; }
      else if (STAGE_VIEW === "side") { cam.position.set(fx - 7, 2.2, S.kerbZ + 1.2); cam.lookAt(fx, 1.0, fz); cam.fov = 48; }
      else if (STAGE_VIEW === "rear") { cam.position.set(R - 9, 3.2, 1.5); cam.lookAt(fx, 1.0, fz); cam.fov = 34; }
      else if (STAGE_VIEW === "cab") { const xf = SPECS[model].cabFront; cam.position.set(xf + 0.6, 2.4, -4.6); cam.lookAt(xf - 0.2, 1.4, -0.6); cam.fov = 40; }   // (fixed, on the cab and the team from the street side)
      else if (STAGE_VIEW === "roof") { const xf = SPECS[model].cabFront; cam.position.set(xf + 1.6, 4.6, -4.2); cam.lookAt(xf - 1.2, 2.6, -0.6); cam.fov = 30; }   // (it is fixed, looking down on the cab's roof and its door from the street side)
      else if (STAGE_VIEW === "climb") { cam.position.set(R - 0.2, 1.9, -6.4); cam.lookAt(R - 0.1, 1.6, -0.35); cam.fov = 31; }   // (fixed, side on to its back, close: climbing in)
      else if (STAGE_VIEW === "into") { cam.position.set(R - 3.6, 3.4, -0.6); cam.lookAt(R + 3.5, 1.2, 0.1); cam.fov = 58; }   // (fixed, in through its back)
      else if (STAGE_VIEW === "bed") { cam.position.set(p.x - 3.2, p.y + 1.7, 0.75); cam.lookAt(p.x, p.y + 0.85, p.z); cam.fov = 40; }   // (on the driver from behind them, up in the truck)
      else if (STAGE_VIEW === "dock") { cam.position.set(R - 6.4, DOCK_PLATFORM + 2.3, -3.4); cam.lookAt(p.x, DOCK_PLATFORM + 0.7, p.z); cam.fov = 24; }   // (on the driver from the back of a dock's platform, into the truck; the building's front left out)
      else if (STAGE_VIEW === "mate") { const q = crew.workerRoot.visible ? crew.workerRoot.position : p; cam.position.set(q.x - 4, q.y + 1.7, q.z - 4.2); cam.lookAt(q.x, q.y + 0.85, q.z); cam.fov = 26; }   // (close on the worker who shares a long load, feet and all; on the driver while they are out of sight)
      else if (STAGE_VIEW === "lift") {   // (a dock's from high over the platform's end, the kerb's from behind on the street side, a flatbed's from over its deck)
        if (spec.dock) { cam.position.set(R - 9, DOCK_PLATFORM + 4.6, -9); cam.lookAt(R - 2.6, DOCK_PLATFORM + 0.6, 0.2); cam.fov = 40; }
        else if (truckLayout(model).flatbed) { const m = (R + truckLayout(model).bedFront) / 2; cam.position.set(m - 7, 5.2, -6.5); cam.lookAt(m, 1.0, 2.2); cam.fov = 52; }
        else { cam.position.set(R - 5.5, 4.2, -11.5); cam.lookAt(R - 3.6, 1.0, 0); cam.fov = 36; }
      }
      else if (STAGE_VIEW === "near") { cam.position.set(p.x - 3.4, 2.0, p.z - 3.4); cam.lookAt(p.x, 0.9, p.z); cam.fov = 42; }   // (close on the driver, from a quarter in front on the street side)
      else if (STAGE_VIEW === "door") { const X = S.kerbDoor?.x ?? fx; cam.position.set(X - 5.2, 2.3, S.wallZ - 5.4); cam.lookAt(X, 1.05, S.wallZ - 0.9); cam.fov = 30; }   // (fixed, on the building's door and the way in to it)
      else if (STAGE_VIEW === "corner") { cam.position.set(R - 4.6, 3.0, -4.2); cam.lookAt(R + 0.4, 1.3, 0); cam.fov = 50; }   // (fixed, on the back of the truck from the street side)
      else { cam.position.set(fx - 7.5, 3.4, -5.5); cam.lookAt(fx, 1.0, fz); cam.fov = 40; }
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      // (The see-through spotlight on the driver and a teammate, or on a forklift in a docked trailer: longday.ts.)
      const on = S.journey.driverSpotOn, out = on && !crew.inSeat && !crew.indoors;
      updateDriverSpot(cam, out ? p.setY(p.y + 1.1) : crew.forkSpot, out ? 1 : 1.8, on ? crew.mateSpot : null);
      r.setClearColor(0x7aa7d9); r.render(scene, cam); ctx.drawImage(r.domElement as any, 0, 0);
    },
  };
}
