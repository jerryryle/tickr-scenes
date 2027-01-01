// Dock doors and levellers in motion: at the bay the truck is using, the roll-up door goes up as
// the truck backs in (the dark inside showing from the floor up over the closed door the city
// draws), stays up through the stop and comes down as the truck pulls out; the leveller's lip
// swings out onto the truck's floor once it is docked and back as it leaves. A pure function of
// the journey state, so a scrub shows the same thing.
import * as THREE from "three@0.187.0";
import { ease } from "./truck.ts";
import { doorSill, doorWindow, kerbDoorLeaves, kerbDoorPanel, paintedLeaf, SHUTTER } from "./doors.ts";
import type { KerbDoor, PaintedLeaf } from "./doors.ts";
import type { DoorWay, RampPose } from "./doorway.ts";
import { shade } from "./colour.ts";
import { applySketchTone } from "./sketch.ts";
import { WHIMSY_PORTHOLE } from "./city-whimsy/whimsy-buildings-town.ts";
import { DOCK_PLATFORM } from "./facilities.ts";
import type { DockDoor, Path, Pose } from "./route.ts";
import { Journey } from "./journey.ts";

const LIP_CLEAR = 50;   // metres the truck is from both bays when a lip moves from one to the other

export class DockFx {
  private hole: THREE.Mesh;
  private lip: THREE.Group;
  constructor(scene: THREE.Scene) {
    this.hole = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x121416 }));
    this.hole.visible = false; scene.add(this.hole);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 2.0), new THREE.MeshLambertMaterial({ color: 0x70757a }));
    plate.position.x = 0.225;
    this.lip = new THREE.Group(); this.lip.add(plate); this.lip.visible = false; scene.add(this.lip);
  }

  // Where along a route to a dock stop its lip moves there from the last bay's (or, with none,
  // comes): the first point at least LIP_CLEAR from both doors; if the route never gets that far
  // from them, the point furthest from the nearer. A pure function of the route, cached.
  private switches = new WeakMap<Path, number>();
  private pose: Pose = { x: 0, z: 0, h: 0, k: 0 };
  private lipSwitch(path: Path, from: DockDoor | null, to: DockDoor) {
    let at = this.switches.get(path);
    if (at !== undefined) return at;
    let best = -1;
    at = 0;
    for (let s = 0; s <= path.length; s += 2) {
      path.peek(s, this.pose);
      const d = Math.min(Math.hypot(this.pose.x - to.lx, this.pose.z - to.lz), from ? Math.hypot(this.pose.x - from.lx, this.pose.z - from.lz) : Infinity);
      if (d >= LIP_CLEAR) { at = s; break; }
      if (d > best) { best = d; at = s; }
    }
    this.switches.set(path, at);
    return at;
  }

  update(j: Journey) {
    // (A tractor-trailer's door dwell, journey.ts doorDwell, is out in front of the bay: as driving.)
    const st = j.st, doors = st.mode === "dwell" && !!st.doors, dock = st.mode === "reverse" || (st.mode === "dwell" && !doors) ? j.dock : null;
    let door: DockDoor | undefined, H = 0, open = 0, lip = 0;
    // Along the bay path, as the truck is drawn (between steps); its leading axle, a tractor's
    // trailer's, is `trail` short of it, docked at 0.
    const s = st.s - (1 - j.alpha) * j.lastStep;
    if (dock) {
      door = dock.geom.door; H = dock.H;
      if (st.mode === "reverse") {
        open = THREE.MathUtils.clamp((13.5 - (s - dock.trail)) / 9, 0, 1);   // all the way up 4.5 m out
      } else {
        open = 1;
        const ph = j.dwellPhase();
        lip = dock.lock ? 0 : ph.phase === "park" ? ease(ph.t / ph.len) : ph.phase === "enter" ? 1 - ease(ph.t / ph.len) : ph.phase === "startup" ? 0 : 1;
      }
    } else if (st.mode === "drive" || doors) {
      // Waiting in the bay for the route out (dockExit), the door stays up; pulling out, it comes
      // down behind the truck, from where the route starts in the bay (a tractor's trail along).
      const k = st.dockExit?.geom ?? st.route?.dock;
      if (k?.door) {
        door = k.door; H = k.H;
        open = st.dockExit ? 1 : 1 - THREE.MathUtils.clamp((s - k.trail) / 14, 0, 1);
      }
    }
    this.hole.visible = !!door && open > 0.01;
    // The lip hangs at the bay last docked at (the journey's lastDock) from when the truck leaves
    // it, through any kerb stops, until the route to the next dock stop takes the truck well clear
    // of both bays, when it moves to the next (once: the way only goes forward; lipSwitch). So it
    // comes and goes away from the truck, never beside it.
    let lipDoor = dock ? door : undefined, lipH = H;
    if (!lipDoor) {
      const last = st.lastDock?.door ? st.lastDock : null, next = (st.mode === "drive" || doors) && !st.dockExit && j.path ? j.dock : null;
      if (next?.geom.door && s >= this.lipSwitch(j.path!, last?.door ?? null, next.geom.door)) { lipDoor = next.geom.door; lipH = next.H; }
      else if (last) { lipDoor = last.door; lipH = last.H; }
    }
    this.lip.visible = !!lipDoor;
    if (lipDoor) {
      this.lip.position.set(lipDoor.lx, lipDoor.y + DOCK_PLATFORM - 0.02, lipDoor.lz);
      this.lip.rotation.set(0, lipH, -Math.PI / 2 + (Math.PI / 2 - 0.2) * ease(lip), "YXZ");   // hanging, then out onto the truck's floor
    }
    if (!door || !this.hole.visible) return;
    const fx = Math.cos(H), fz = -Math.sin(H), P = door.y + DOCK_PLATFORM, h = door.h * ease(open);
    this.hole.position.set(door.x + fx * 0.12, P + h / 2, door.z + fz * 0.12);
    this.hole.rotation.set(0, H, 0);
    this.hole.scale.set(0.04, h, door.w * 2);
  }
}

// A kerb stop's front door (journey.kerbDoor): it swings open into the building as the driver
// reaches it, stays open while the load goes in or comes out, and closes before the driver turns
// away; it also opens for the worker of a team lift going in or out, and for the forklift at a
// flatbed (`forkOpen`, from the crew). Drawn over the closed door the city draws (city.ts
// entranceDoor): the dark doorway, and each leaf as it is seen swung in, a narrowing strip of it
// on its hinge side (the walls are solid, so it is drawn in the doorway). A door with two leaves
// (doors.ts kerbDoorLeaves) has them hinged at either side. A leaf's window (doors.ts doorWindow) sits in its middle, so it
// is drawn there on the strip, narrowed as the strip is. A door that its building paints itself (doors.ts PaintedLeaf)
// swings as painted, narrowed the same way.
export class FrontDoorFx {
  private hole: THREE.Mesh;
  private leaves: THREE.Mesh[];
  private windows: { root: THREE.Group; ring: THREE.Mesh; round: THREE.Mesh; square: THREE.Mesh }[];
  // The ramp over a door's steps, for what goes in on wheels or on its own legs (doorway.ts wayPlank), brought out by the crew mate.
  private plank: THREE.Mesh;
  private painted: THREE.Mesh | null = null; private paintedOf: PaintedLeaf | null = null;
  private pmat = new THREE.MeshLambertMaterial({ color: 0x7a2b22 });
  private ringMat = new THREE.MeshLambertMaterial(); private glassMat = new THREE.MeshLambertMaterial();
  constructor(private scene: THREE.Scene) {
    this.hole = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x15161a }));
    this.leaves = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.pmat));
    for (const m of [this.pmat, this.ringMat, this.glassMat]) applySketchTone(m);   // (The sketch city draws them flat in paper or ink, as it draws the movers.)
    const P = WHIMSY_PORTHOLE, ringG = new THREE.RingGeometry(P.glassR, P.r, 8), roundG = new THREE.CircleGeometry(P.glassR, 8), squareG = new THREE.PlaneGeometry(1, 1);
    this.windows = [0, 1].map(() => {
      const ring = new THREE.Mesh(ringG, this.ringMat), round = new THREE.Mesh(roundG, this.glassMat), square = new THREE.Mesh(squareG, this.glassMat);
      return { root: new THREE.Group().add(ring, round, square), ring, round, square };
    });
    this.plank = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xaab0b4 })); this.plank.visible = false; scene.add(this.plank);
    this.hole.visible = false;
    for (const l of [...this.leaves, ...this.windows.map((w) => w.root)]) l.visible = false;
    scene.add(this.hole, ...this.leaves, ...this.windows.map((w) => w.root));
  }

  // Between its ends (doorway.ts rampAt), its top face on the line between them.
  private layPlank(d: KerbDoor, w: DoorWay, { top, foot }: RampPose) {
    const run = foot[0] - top[0], drop = top[1] - foot[1], len = Math.hypot(run, drop), out = (top[0] + foot[0]) / 2;
    this.plank.position.set(d.x + d.nx * out, doorSill(d) - w.rise + (top[1] + foot[1]) / 2 + 0.012, d.z + d.nz * out);
    this.plank.rotation.set(Math.atan2(drop, run), Math.atan2(d.nx, d.nz), 0, "YXZ");
    this.plank.scale.set(2 * Math.min(w.half, d.half) - 0.08, 0.03, len);
  }
  // The painted leaf, `part` of its width showing from its hinge at (hx, hz), (tx, tz) along the wall and just out from the shut one.
  private swingPainted(L: PaintedLeaf, d: KerbDoor, hx: number, hz: number, tx: number, tz: number, part: number) {
    if (!this.painted || this.paintedOf !== L) {
      if (this.painted) { this.scene.remove(this.painted); this.painted.geometry.dispose(); }
      const g = new THREE.BufferGeometry();
      for (const [k, a] of [["position", L.pos], ["normal", L.nrm], ["color", L.col], ["aAux", L.aux]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
      this.painted = new THREE.Mesh(g, L.material); this.painted.position.set(L.ox, 0, L.oz); this.painted.frustumCulled = false; this.paintedOf = L; this.scene.add(this.painted);
    }
    const P = this.painted.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = L.pos[i * 3], z = L.pos[i * 3 + 2], off = ((x + L.ox - hx) * tx + (z + L.oz - hz) * tz) * (part - 1);
      P.setX(i, x + tx * off + d.nx * 0.04); P.setZ(i, z + tz * off + d.nz * 0.04);
    }
    P.needsUpdate = true; this.painted.visible = true;
  }
  shown = false;   // whether the door was drawn open (swung in) at the last update
  update(j: Journey, worker: THREE.Object3D | null, forkOpen = 0) {
    const d = j.st.mode === "dwell" ? j.kerbDoor : null;
    let open = 0;
    if (d) {
      open = j.frontDoorOpen;
      if (worker?.visible) open = Math.max(open, THREE.MathUtils.clamp((2.0 - Math.hypot(worker.position.x - d.x, worker.position.z - d.z)) / 0.9, 0, 1));
      open = Math.max(open, forkOpen);
    }
    const show = !!d && open > 0.01;
    this.shown = show;
    this.hole.visible = show;
    const style = j.plan?.style, sketch = style?.theme?.id === "sketch";   // (The style is the stop's city's, which the stage's plan also gives: stage.ts.)
    const two = !!d && kerbDoorLeaves(d, sketch) === 2;
    // (Where the truck's shutter hangs over the door, crewodd.ts rolls that up, and there is no leaf under it.)
    const bare = j.st.stops[0]?.by === "back", own = d && show && !bare ? paintedLeaf(d) : undefined;
    if (this.painted) this.painted.visible = !!own;
    this.leaves[0].visible = show && !own && !bare; this.leaves[1].visible = show && two && !own && !bare;
    const win = show && !own && !bare ? doorWindow(d, style?.theme?.id === "whimsy", sketch) : null;
    this.windows[0].root.visible = !!win; this.windows[1].root.visible = !!win && two;
    const ramp = d ? j.doorRamp : null;
    this.plank.visible = !!ramp && ramp.foot[0] > -0.05;
    if (d && ramp) this.layPlank(d, d.way!, ramp);
    if (!d || !show) return;
    const tx = -d.nz, tz = d.nx, yaw = Math.atan2(-tz, tx), y0 = doorSill(d), W = d.half * 2, H = d.h;   // t: along the wall
    this.hole.position.set(d.x + d.nx * 0.1, y0 + H / 2, d.z + d.nz * 0.1);
    this.hole.rotation.set(0, yaw, 0);
    this.hole.scale.set(W, H, 0.02);
    // Swung in by up to ~80 degrees: from outside a leaf covers its width cos(angle), in shade. (The
    // sketch city's leaf stays unshaded: its tone turns a shaded paper grey.)
    const LW = two ? d.half : W, lw = Math.max(0.04, LW * Math.cos(1.4 * ease(open)));
    if (own) { this.swingPainted(own, d, d.x - tx * d.half, d.z - tz * d.half, tx, tz, lw / LW); return; }
    // (A shutter rolls up instead, its foot rising.)
    if (d.look === SHUTTER) {
      const h = Math.max(0.12, H * (1 - ease(open))), leaf = this.leaves[0];
      leaf.position.set(d.x + d.nx * 0.115, y0 + H - h / 2, d.z + d.nz * 0.115); leaf.rotation.set(0, yaw, 0); leaf.scale.set(W, h, 0.02);
      this.pmat.color.setHex(d.panel); return;
    }
    (two ? [-1, 1] : [-1]).forEach((k, i) => {
      const off = k * (d.half - lw / 2), leaf = this.leaves[i];
      leaf.position.set(d.x + d.nx * 0.115 + tx * off, y0 + H / 2, d.z + d.nz * 0.115 + tz * off);
      leaf.rotation.set(0, yaw, 0);
      leaf.scale.set(lw, H, 0.02);
      if (!win) return;
      // (Its window sits just proud of the leaf's face, turned to face out, since a plane faces local +z.)
      const wn = this.windows[i];
      wn.root.position.set(d.x + d.nx * 0.13 + tx * off, y0 + win.y, d.z + d.nz * 0.13 + tz * off);
      wn.root.rotation.set(0, yaw + Math.PI, 0);
      wn.root.scale.set(lw / LW, 1, 1);
      wn.ring.visible = wn.round.visible = win.round; wn.square.visible = !win.round;
      wn.square.scale.set(win.w, win.h, 1);
    });
    const f = sketch ? 1 : 0.6 + 0.4 * (lw / LW);
    this.pmat.color.setHex(shade(kerbDoorPanel(d, sketch), f));
    if (win) { this.ringMat.color.setHex(shade(win.ring, f)); this.glassMat.color.setHex(shade(win.color, f)); }
  }
}
