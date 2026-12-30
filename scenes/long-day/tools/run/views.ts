// A test render's camera views (tools/run.ts, its spec's `view`): fixed shots of the truck, its
// crew, a stop or a gridlock, and the tours over the town, its sea and its landmarks. The scene
// (longday.ts placeCamera) asks them after the director each tick, and the director's shot stands
// when neither takes the frame. The views are listed in tools/run.ts.
import * as THREE from "three@0.187.0";
import type { SceneParts } from "../../src/parts.ts";
import type { TestCamera } from "../../src/longday.ts";
import { shoreMoorings } from "../../src/city.ts";
import { watchedVignette } from "../../src/vignettes.ts";
import { CITY_HI, CITY_LO, gateEnd } from "../../src/citylimits.ts";
import { NO_CUT_BOXES, updateCutaway, updateDriverSpot } from "../../src/cutaway.ts";
import { elevatedLine } from "../../src/citylimits.ts";
import { elevatedLift } from "../../src/elevated.ts";
import { DOCK_DEPTH, DOCK_PLATFORM, facilityAt, facilityName, worksAnchor } from "../../src/facilities.ts";
import { BLOCK } from "../../src/grid.ts";
import { interchangeTrack } from "../../src/interchange.ts";
import { truckLayout } from "../../src/truckspec.ts";
import type { CityPlan } from "../../src/cityplan.ts";

// (Test renders: the stretch of shore nearest the middle of the town's sea side.)
function midShore(plan: CityPlan) {
  const O = plan.outline, mx = (O.X0 + O.X1) / 2, mz = (O.Z0 + O.Z1) / 2;
  let best = null as CityPlan["shore"][number] | null, bd = Infinity;
  for (const e of plan.shore) { const d = Math.hypot((e.ax + e.bx) / 2 - mx, (e.az + e.bz) / 2 - mz); if (d < bd) { bd = d; best = e; } }
  return best;
}

const EYE_SECS = 3;   // s: each "eye:" shot held this long in turn
const FLY_SECS = 8;   // s: each leg of a "fly:" view
const TOUR_FOV = 38;  // degrees: the tours' lens, the director's own (director.ts FOV)

export class TestViews implements TestCamera {
  // (The "block:bx,bz", "at:x,z[,h[,d]]", "over:x,z[,y]" and "eye:x,y,z,tx,ty,tz;..." views, parsed once.)
  private readonly block: number[] | null; private readonly at: number[] | null; private readonly over: number[] | null; private readonly eyes: number[][] | null; private readonly looks: number[][] | null; private readonly fly: number[][] | null;
  private chaseH = NaN;   // ("chase": the heading its offset follows, eased after the truck's)
  // (The views that tour the town, which stream the city round their own camera.)
  private readonly touring: boolean;
  private readonly siteEdgeAt = new THREE.Vector3();   // (the siteEdge view's streaming centre)
  private follow = -1; private followT = 0;   // ("traffic": the vehicle followed, and since when)
  private t = 0; private t0 = NaN; private tLast = NaN; private train = -1; private bend: { x: number; z: number; nx: number; nz: number; ex: number; ez: number } | null = null;   // (the tour's time; bend: lineBend's shot)
  private pass: { x: number; z: number; h: number } | null = null;   // ("monorailPass": the fixed spot, once set)
  private jamShot: { x: number; y: number; z: number; lx: number; lz: number } | null = null;   // ("jam": the fixed shot, once set up)
  private subjectState = ""; private readonly subjectAt = new THREE.Vector3();   // (checkSubject's last report, "" in frame, and its scratch point)
  // `view`: the view's name; `jamAt`: for "jam", "x,z,h", where the truck will stand held, to set
  // the shot up there from the first frame; `log`: where checkSubject reports.
  constructor(private readonly S: SceneParts, private readonly view: string, private readonly jamAt = "", private readonly log: ((line: string) => void) | null = null) {
    const v = view;
    this.block = v.startsWith("block:") ? v.slice(6).split(",").map(Number) : null;
    this.at = v.startsWith("at:") ? v.slice(3).split(",").map(Number) : null;
    this.over = v.startsWith("over:") ? v.slice(5).split(",").map(Number) : null;
    this.eyes = v.startsWith("eye:") ? v.slice(4).split(";").map((e) => e.split(",").map(Number)) : null;
    this.looks = v.startsWith("look:") ? v.slice(5).split(";").map((e) => e.split(",").map(Number)) : null;
    this.fly = v.startsWith("fly:") ? v.slice(4).split(";").map((e) => e.split(",").map(Number)) : null;
    this.touring = v !== "" && !["countryTop", "vignette", "rear", "tail", "door", "yard", "dock", "dockIn", "dockSide", "siteEdge", "jam", "top", "chase", "exhaust"].includes(v) && !v.startsWith("crew");
  }
  frame(dt: number) {
    const took = this.fixed(dt) || this.tour(dt);
    if (took) this.checkSubject();
    return took;
  }
  // The views that film the truck report each time it leaves their frame or is hidden, and each
  // time it is back, as "VIEW" log lines, which make shot and make replay turn into a failed
  // render (Makefile view-check). The truck's points: both ends of a chase's truck, its back for
  // "rear", its middle for the others; each is in the frame when it projects inside the frame's
  // middle 96%.
  private checkSubject() {
    const v = this.view;
    if (!this.log || !["chase", "countryTop", "top", "rear", "jam"].includes(v)) return;
    const { engine, journey, truck } = this.S, cam = engine.camera, L = truckLayout(truck.model), p = truck.root.position, h = truck.heading;
    const xs = v === "chase" ? [Math.min(L.rear, L.bedRear), L.front] : v === "rear" ? [L.bedRear] : [(L.rear + L.front) / 2];
    cam.updateMatrixWorld();
    let state = truck.root.visible ? "" : "hidden";
    for (const x of xs) {
      if (state) break;
      const q = this.subjectAt.set(p.x + Math.cos(h) * x, p.y + 1.5, p.z - Math.sin(h) * x).project(cam);
      if (q.z > 1 || Math.abs(q.x) > 0.96 || Math.abs(q.y) > 0.96) state = "out of frame";
    }
    if (state === this.subjectState) return;
    const t = (journey.st.simTime + journey.frac).toFixed(1);
    this.log(state ? `VIEW ${v}: the truck is ${state} from journey time ${t}s` : `VIEW ${v}: the truck is back in frame at journey time ${t}s`);
    this.subjectState = state;
  }
  // Whether this view streams the city round its own camera: a tour, or a cast vignette in view.
  streams() {
    if (this.touring) return true;
    const k = this.view === "vignette" ? watchedVignette(this.S.journey.visits.of(0).spec) : null;
    return !!(k && this.S.crowd.vig.view(k));
  }
  drawn() { if (this.view === "traffic") this.tour(0); }
  // A fixed shot of the truck, its crew, its stop or a gridlock, for the views that ask for one:
  // true when one took the frame.
  fixed(dt = 0): boolean {
    const { engine, journey, truck, crew, crowd, streamer, focus } = this.S;
    if (this.view === "countryTop") {   // test renders: straight down over the truck
      const p = truck.root.position;
      engine.camera.position.set(p.x, 160, p.z + 0.01); engine.camera.lookAt(p.x, 0, p.z);
      focus.copy(p); engine.setViewDistance(400, 160); return true;
    }
    if (this.view === "vignette") {   // test renders: watching the debug vignette from the street
      const k = watchedVignette(journey.visits.of(0).spec), w = k ? crowd?.vig.view(k) : null;
      if (w) {
        engine.camera.position.set(w.x + w.ox * w.back - w.fx * w.back * 0.45, w.y, w.z + w.oz * w.back - w.fz * w.back * 0.45);
        engine.camera.lookAt(w.x, w.look, w.z); focus.copy(truck.root.position); updateDriverSpot(engine.camera, null);
        streamer.update(new THREE.Vector3(w.x, 0, w.z));
        updateCutaway(engine.camera, NO_CUT_BOXES, false); engine.setViewDistance(streamer.clearDistance(engine.camera.position.x, engine.camera.position.z), 30); return true;
      }
    }
    // test renders: low in the street by a site laid on its block's anchor, looking past either end
    // of its square (by turns, 5 s each) at the lots beside it
    const ss = this.view === "siteEdge" ? journey.st.stops[0]?.site : null, sb = ss ? journey.plan.blockOf(ss.bx, ss.bz) : null;
    if (sb?.anchor && !sb.square) {
      const { face, delta } = sb.anchor, end = Math.floor(journey.st.simTime / 5) % 2, s = end ? 1 : -1, a = delta + (end ? 51 : 9);
      const G = journey.plan.graph, c = G.facePt(face, a - s * 9, -7), l = G.facePt(face, a + s * 6, 3);
      engine.camera.position.set(c.x, 1.3, c.z); engine.camera.lookAt(l.x, 0.4, l.z); engine.camera.fov = 50; engine.camera.updateProjectionMatrix();
      focus.copy(truck.root.position); updateDriverSpot(engine.camera, null); streamer.update(this.siteEdgeAt.set(c.x, 0, c.z)); return true;
    }
    const fd = this.view === "frontdoor" && journey.st.mode === "dwell" ? journey.kerbDoor : null;
    if (fd) {   // test renders: the stop's front door and the way in to it, from the kerb beyond the truck's back
      const h = truck.heading, out = fd.kerb + 1.6, bx = -Math.cos(h) * 7.5, bz = Math.sin(h) * 7.5;
      engine.camera.position.set(fd.x + fd.nx * out + bx, fd.base + 2.7, fd.z + fd.nz * out + bz); engine.camera.lookAt(fd.x + fd.nx * 1.4, fd.base + 1.35, fd.z + fd.nz * 1.4); engine.camera.fov = 30; engine.camera.updateProjectionMatrix();
      focus.copy(truck.root.position); updateDriverSpot(engine.camera, null); streamer.update(this.siteEdgeAt.set(fd.x, 0, fd.z)); return true;
    }
    const dk = this.view === "dock" ? journey.dock : null;
    if (dk) {   // test renders: high over the street, looking down on the bay the truck backs into (over the dock's ground)
      const ox = Math.cos(dk.H), oz = -Math.sin(dk.H), y = dk.geom.door?.y ?? 0;
      engine.camera.position.set(dk.edge.x + ox * 24, y + 30, dk.edge.z + oz * 24); engine.camera.lookAt(dk.edge.x + ox * 13, y, dk.edge.z + oz * 13); engine.camera.fov = 62; engine.camera.updateProjectionMatrix();
      focus.copy(truck.root.position); updateDriverSpot(engine.camera, null); return true;
    }
    if (this.view === "jam") {
      // Test renders, a gridlock clearing: one fixed shot, set up at about head height 14 m out in
      // front of the cab and a little to its right once the truck has stood held 5 s (journey.ts
      // jam), looking back at its front across the street ahead that holds it up; held
      // there, not following it. (Before that, from out ahead of it: trim it off.)
      const p = truck.root.position;
      // (Where the truck will stand held, given (jamAt): from the first frame. Else as it
      // has stood held 5 s.)
      // (The journey's coordinates, the world's less however far the world has been moved: rebase.)
      const J = this.jamAt ? this.jamAt.split(",").map(Number) : null;
      const o = this.S.worldOffset(), at = J ? [J[0] + o[0], J[1] + o[1], J[2]] : (journey.st.jamT ?? 0) > 5 ? [p.x, p.z, truck.heading] : null;
      if ((!this.jamShot || J) && at) {   // (the given spot: each frame, as the world may move under it)
        const [x, z, h] = at, fx = Math.cos(h), fz = -Math.sin(h), rx = Math.sin(h), rz = Math.cos(h), nose = truckLayout(truck.model).front;
        this.jamShot = { x: x + fx * (nose + 14) + rx * 2.5, y: 4.5, z: z + fz * (nose + 14) + rz * 2.5, lx: x + fx * (nose - 1), lz: z + fz * (nose - 1) };
      }
      if (this.jamShot) { engine.camera.position.set(this.jamShot.x, this.jamShot.y, this.jamShot.z); engine.camera.lookAt(this.jamShot.lx, 1.8, this.jamShot.lz); }
      else { const h = truck.heading; engine.camera.position.set(p.x + Math.cos(h) * 30, 7, p.z - Math.sin(h) * 30); engine.camera.lookAt(p.x, 1.5, p.z); }
      focus.copy(p); updateDriverSpot(engine.camera, null); return true;
    }
    if (this.view === "dockIn" || this.view === "dockSide") {   // test renders, at a dock: from the platform's back by the building's wall, out into the truck; or on the platform beside the bay, the street side
      const L = truckLayout(truck.model), h = truck.heading, p = truck.root.position, P = p.y + DOCK_PLATFORM;   // (over the truck's ground, the dock's)
      const at = (x: number, y: number, z: number) => new THREE.Vector3(p.x + Math.cos(h) * x + Math.sin(h) * z, y, p.z - Math.sin(h) * x + Math.cos(h) * z);
      engine.camera.fov = 50; engine.camera.updateProjectionMatrix();
      if (this.view === "dockIn") { engine.camera.position.copy(at(L.rear - DOCK_DEPTH + 0.3, P + 2.3, 0.6)); engine.camera.lookAt(at(L.rear + 4, P + 0.5, 0)); }
      else { engine.camera.position.copy(at(L.rear - 1.4, P + 2.4, -4.0)); engine.camera.lookAt(at(L.rear + 1.0, P + 0.5, 0)); }
      focus.copy(p); updateDriverSpot(engine.camera, null); return true;
    }
    if (this.view === "chase") {
      // Test renders: 12 m behind the truck's back, 4 m to its left and 5.5 m over its ground,
      // looking 30 m past its front at 1 m over the truck's own ground, so the whole truck stands
      // a little right of and below the frame's middle with the street ahead past it. (Higher and
      // closer, the truck fell below the frame's bottom edge: the lens is 45 degrees tall.) The
      // offset follows a heading eased after the truck's (0.05 a tick at 30 Hz); the camera
      // follows the truck's position at once. The cutaway is off: the director's, set for its
      // own camera, would thin the wrong things.
      const p = truck.root.position, cam = engine.camera, L = truckLayout(truck.model);
      if (this.chaseH !== this.chaseH) this.chaseH = truck.heading;
      else { const d = Math.atan2(Math.sin(truck.heading - this.chaseH), Math.cos(truck.heading - this.chaseH)); this.chaseH += d * (1 - Math.pow(0.95, dt * 30)); }
      const h = this.chaseH, fx = Math.cos(h), fz = -Math.sin(h), back = Math.min(L.rear, L.bedRear) - 12, ahead = L.front + 30;
      cam.fov = 45; cam.updateProjectionMatrix();
      cam.position.set(p.x + fx * back - Math.sin(h) * 4, p.y + 5.5, p.z + fz * back - Math.cos(h) * 4);
      cam.lookAt(p.x + fx * ahead, p.y + 1, p.z + fz * ahead);
      focus.copy(p); updateDriverSpot(cam, null); updateCutaway(cam, NO_CUT_BOXES, false); engine.setViewDistance(streamer.clearDistance(engine.camera.position.x, engine.camera.position.z), engine.camera.position.distanceTo(truck.root.position)); return true;
    }
    if (this.view === "top") {   // test renders: straight down over the back of the truck and the pavement beside it, the truck along the frame, the pavement below it
      const L = truckLayout(truck.model), h = truck.heading, p = truck.root.position;
      const cx = p.x + Math.cos(h) * (L.bedRear - 3) + Math.sin(h) * 2.4, cz = p.z - Math.sin(h) * (L.bedRear - 3) + Math.cos(h) * 2.4;
      engine.camera.fov = 40; engine.camera.updateProjectionMatrix();
      engine.camera.position.set(cx, p.y + 15, cz); engine.camera.up.set(-Math.sin(h), 0, -Math.cos(h)); engine.camera.lookAt(cx, p.y, cz);
      focus.copy(p); updateDriverSpot(engine.camera, null); return true;
    }
    if (this.view.startsWith("crew") && !crew.inSeat) {   // test renders: close on the driver (crewSide, crewBack, crewFront, crewQ: from the street side, behind the truck, ahead, a rear quarter), a long lens
      const h = truck.heading, d = crew.driver.root.position;
      const o = this.view === "crewBack" ? [-6, -1.2] : this.view === "crewFront" ? [6, -1.5] : this.view === "crewQ" ? [-4.2, -4.2] : [0.6, -6];
      engine.camera.fov = 24; engine.camera.updateProjectionMatrix();
      engine.camera.position.set(d.x + Math.cos(h) * o[0] + Math.sin(h) * o[1], d.y + 1.5, d.z - Math.sin(h) * o[0] + Math.cos(h) * o[1]);
      engine.camera.lookAt(d.x, d.y + 0.95, d.z);
      focus.copy(truck.root.position); updateDriverSpot(engine.camera, null); return true;
    }
    if (this.view === "exhaust" && truck.exhaust.length) {   // Test renders look at the exhaust's first mouth: a stack from behind on the street side, a pipe from behind the truck along the side it blows out to.
      const m = truck.exhaust[0], h = truck.heading, p = truck.root.position, stack = m.y > 3;
      const at = (x: number, y: number, z: number) => new THREE.Vector3(p.x + Math.cos(h) * x + Math.sin(h) * z, p.y + y, p.z - Math.sin(h) * x + Math.cos(h) * z);
      engine.camera.fov = stack ? 40 : 26; engine.camera.updateProjectionMatrix();
      if (stack) { engine.camera.position.copy(at(m.x - 8, m.y + 1.6, -7)); engine.camera.lookAt(at(m.x, m.y + 0.6, 0)); }
      else { engine.camera.position.copy(at(m.x - 11, 2.4, m.z + 2)); engine.camera.lookAt(at(m.x, 1, m.z + 1)); }
      focus.copy(p); updateDriverSpot(engine.camera, null); return true;
    }
    if (this.view === "tail") {   // test renders: a flown truck's tail and the top of the tube under it, from behind on the street side
      const L = truckLayout(truck.model), h = truck.heading, p = truck.root.position;
      const at = (x: number, y: number, z: number) => new THREE.Vector3(p.x + Math.cos(h) * x + Math.sin(h) * z, p.y + y, p.z - Math.sin(h) * x + Math.cos(h) * z);
      engine.camera.fov = 38; engine.camera.updateProjectionMatrix();
      engine.camera.position.copy(at(L.bedRear - 9, 4.2, -9)); engine.camera.lookAt(at(L.bedRear - 1, 1.2, 0));
      focus.copy(p); updateDriverSpot(engine.camera, null); return true;
    }
    if (this.view === "rear" || this.view === "door" || this.view === "yard") {   // test renders: close on the back of the truck (street side), towards the building, or down on the yard beside it
      // (Heights are over the truck's or the door's ground: a hill town's street or lot is raised.)
      const L = truckLayout(truck.model), h = truck.heading, p = truck.root.position;
      const at = (x: number, y: number, z: number) => new THREE.Vector3(p.x + Math.cos(h) * x + Math.sin(h) * z, p.y + y, p.z - Math.sin(h) * x + Math.cos(h) * z);
      const kd = journey.kerbDoor;
      if (this.view === "yard") { engine.camera.position.copy(at(L.bedRear - 6, 13, -9)); engine.camera.lookAt(at(L.bedRear + 3, 0.5, 5)); }
      else if (this.view === "door" && kd) {   // facing the front door from across the pavement, a little to one side
        engine.camera.position.set(kd.x + kd.nx * 3.2 - kd.nz * 7, kd.base + 2.4, kd.z + kd.nz * 3.2 + kd.nx * 7); engine.camera.lookAt(kd.x + kd.nx * 1.2, kd.base + 1.3, kd.z + kd.nz * 1.2);
      } else if (this.view === "door") { engine.camera.position.copy(at(L.bedRear - 12, 3.2, 0)); engine.camera.lookAt(at(L.bedRear - 2, 1.4, 6)); }
      else { engine.camera.position.copy(at(L.bedRear - 4.5, 2.6, -5.5)); engine.camera.lookAt(at(L.bedRear + 0.3, 1.5, 0)); }
      focus.copy(p); updateDriverSpot(engine.camera, null); return true;
    }
    return false;
  }
  // A tour camera on the downtown core nearest the start (or the view's own subject): true when
  // one took the frame.
  tour(dt: number): boolean {
    const { engine, journey, truck, traffic, trafficView, ambient, monorail, streamer, focus } = this.S;
    if (!this.view || this.view === "countryTop") return false;
    // (The tour's clock is the journey's time since its first frame. A frame's part-tick steps the
    // scene and is undone after drawing, so a clock that added each step's dt ran ahead of the
    // journey: a flight ended at two thirds of its legs' time and held its last point.)
    const now = journey.st.simTime + journey.frac;
    // (A jump forward of more than a second, such as the start's skip to its stop, does not move the
    // tour on, so a flight starts at its first point on the first frame drawn.)
    if (this.t0 !== this.t0) this.t0 = now - dt;
    else if (now - this.tLast > 1) this.t0 += now - this.tLast - dt;
    this.tLast = now;
    this.t = now - this.t0;
    // (The lens is the scene's own, TOUR_FOV. The director sets the camera's lens each tick before
    // a test view takes the frame, and a tour that kept it filmed through the director's long lens
    // whenever it chose one.)
    if (engine.camera.fov !== TOUR_FOV) { engine.camera.fov = TOUR_FOV; engine.camera.updateProjectionMatrix(); }
    // "traffic" shows the vehicle nearest the truck, from its front quarter, and picks a new one every 8 s.
    if (this.view === "traffic") {
      if (this.follow < 0 || this.t - this.followT > 8 || !trafficView.vehiclePose(traffic, this.follow)) { this.follow = traffic.vehicleNear(truck.root.position.x, truck.root.position.z); this.followT = this.t; }
      const v = trafficView.vehiclePose(traffic, this.follow);
      if (!v) return false;
      const fx = Math.cos(v.h), fz = -Math.sin(v.h), d = 4 + v.len * 0.8;
      engine.camera.position.set(v.x + fx * d - fz * d * 0.8, v.y + 2.6, v.z + fz * d + fx * d * 0.8);
      engine.camera.lookAt(v.x, v.y + 1.3, v.z);
      return true;
    }
    const plan = journey.plan;
    let best = Infinity, bx = 0, bz = 0;
    for (let z = -12; z <= 12; z++) for (let x = -12; x <= 12; x++) {
      const d = this.view.startsWith("baton")
        ? (/^Baton/.test(facilityName(plan, facilityAt(plan, x, z), x, z)) ? Math.hypot(x, z) : Infinity)
        : plan.coreDistance(x, z);
      if (d < best) { best = d; bx = x; bz = z; }
    }
    let cx = bx * BLOCK + 9, cz = bz * BLOCK + 9;
    const cam = engine.camera;
    if (this.view.startsWith("baton")) {
      cx += 30; cz += 30;
      const a = this.t * 0.25;
      const near = this.view === "batonNear";
      cam.position.set(cx + Math.cos(a) * (near ? 28 : 70), near ? 40 : 24, cz + Math.sin(a) * (near ? 28 : 70));
      cam.lookAt(cx, near ? 38 : 18, cz);
    } else if (this.view === "fwBend" && plan.fwCurve) {
      // A still shot of an organic town's freeway round its curve, from beside and above its middle.
      const C = plan.fwCurve, i = Math.floor(C.pts.length * 0.55), [px, pz] = C.pts[i], [qx, qz] = C.pts[i + 1], l = Math.hypot(qx - px, qz - pz) || 1;
      const nx = -(qz - pz) / l, nz = (qx - px) / l, ex = (qx - px) / l, ez = (qz - pz) / l;
      cx = px; cz = pz;
      cam.position.set(px + nx * 38 - ex * 22, 22, pz + nz * 38 - ez * 22); cam.lookAt(px, 7, pz);
    } else if (this.view === "lineBend") {
      // A still shot of the sharpest bend on the first elevated line (or, with none, a cable car's
      // avenue), from beside it and above, to watch the trains or cable cars round it.
      if (!this.bend) {
        const G = plan.graph, L = plan.elevatedLines[0]?.pts ?? [];
        let pts = L;
        if (pts.length < 3) {
          // (A cable car's avenue: the junction where two of its streets meet at the sharpest angle.)
          let bn = -1, bb = -1;
          for (const N of G.nodes) {
            const cs = N.arms.filter((a) => G.streets[a.street].tags.cable && G.streets[a.street].inCity);
            if (cs.length !== 2) continue;
            const d = cs[0].h - cs[1].h, t = Math.PI - Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
            if (t > bb) { bb = t; bn = N.id; }
          }
          if (bn >= 0) { const N = G.nodes[bn], a = N.arms.find((q) => G.streets[q.street].tags.cable)!; pts = [[N.x - Math.cos(a.h) * 30, N.z + Math.sin(a.h) * 30], [N.x, N.z], [N.x + Math.cos(a.h) * 30, N.z - Math.sin(a.h) * 30]]; }
        }
        let best = 1, bt = -1;
        for (let i = 1; i + 1 < pts.length; i++) {
          const h0 = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), h1 = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
          const t = Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)));
          if (t > bt) { bt = t; best = i; }
        }
        const P = pts[best] ?? [0, 0], Q = pts[best + 1] ?? [P[0] + 1, P[1]], l = Math.hypot(Q[0] - P[0], Q[1] - P[1]) || 1;
        this.bend = { x: P[0], z: P[1], nx: -(Q[1] - P[1]) / l, nz: (Q[0] - P[0]) / l, ex: (Q[0] - P[0]) / l, ez: (Q[1] - P[1]) / l };
      }
      const B = this.bend;
      cx = B.x; cz = B.z;
      cam.position.set(B.x + B.nx * 40 - B.ex * 25, 34, B.z + B.nz * 40 - B.ez * 25); cam.lookAt(B.x, 3, B.z);
    } else if (this.view.startsWith("elevated")) {
      // The first elevated line: "elevated" pans east alongside it from inside town out over the
      // ramp to the country; "elevatedStreet" looks east along the street beneath it.
      let line = NaN;
      for (let z = CITY_LO; z <= CITY_HI && Number.isNaN(line); z++) if (elevatedLine(plan.style, z)) line = z;
      if (Number.isNaN(line)) line = 1;
      const lz = line * BLOCK + 9, east = (CITY_HI + 1) * BLOCK;
      if (this.view === "elevatedBridge") {
        // A bridge over a road out of town: the first place on any line, either side, where the
        // line climbs again after reaching the ground.
        let bx = NaN, bl = line;
        for (let z = CITY_LO; z <= CITY_HI && Number.isNaN(bx); z++) {
          if (!elevatedLine(plan.style, z)) continue;
          for (const d of [1, -1]) {
            let down = false;
            for (let s = 0; s < 2500 && Number.isNaN(bx); s += 4) {
              const x = d > 0 ? east + s : CITY_LO * BLOCK - s, f = elevatedLift(z, x);
              if (f === 0) down = true; else if (down && f > 0.99) { bx = x; bl = z; }
            }
          }
        }
        if (Number.isNaN(bx)) bx = east + 300;
        const a = this.t * 0.15, bz = bl * BLOCK + 9;
        cam.position.set(bx + Math.cos(a) * 70, 22, bz + Math.sin(a) * 70); cam.lookAt(bx, 3, bz);
      } else if (this.view === "elevatedTrain" && ambient?.trainX.length) {
        // The train that comes nearest the ramp east of town in the next 80 s.
        if (this.train < 0) { let best = Infinity; ambient.trainX.forEach((x, k) => { for (const d of [-1, 1]) { const m = Math.abs(x + d * 14 * 40 - east - 120); if (m < best) { best = m; this.train = k; } } }); }
        const x = ambient.trainX[this.train];
        cam.position.set(x - 25, 9, lz + 38); cam.lookAt(x, 3, lz);
      } else if (this.view === "elevatedStreet") {
        const x = east - 260 + this.t * 6;
        cam.position.set(x, 2.2, lz + 5.5); cam.lookAt(x + 60, 5, lz);
      } else {
        const x = east - 60 + this.t * 8;
        cam.position.set(x - 30, this.view === "elevatedHigh" ? 30 : 9, lz + 40); cam.lookAt(x, 3, lz);
      }
      cx = cam.position.x; cz = lz;
    } else if (/^station\d$/.test(this.view) && monorail.station(+this.view[7])) {
      // A monorail's station (by its number round the loop), from low on the far side of its street
      // and along a little.
      const P = monorail.station(+this.view[7])!, fx = Math.cos(P.h), fz = -Math.sin(P.h), lx = -Math.sin(P.h), lz = -Math.cos(P.h);
      cam.position.set(P.x + lx * 11 - fx * 24, 4, P.z + lz * 11 - fz * 24); cam.lookAt(P.x, 10.5, P.z);
      cx = P.x; cz = P.z;
    } else if ((this.view === "monorail" || this.view === "monorailPass") && monorail.trainPose(0)) {
      // A monorail's first train: from above the street beside it and behind, keeping pace; or
      // ("monorailPass") from a fixed spot beside the beam 90 m ahead of where it starts, as it
      // comes by.
      if (this.view === "monorailPass") this.pass ??= monorail.trainPose(0, 90);
      const P = this.view === "monorailPass" ? this.pass! : monorail.trainPose(0)!, fx = Math.cos(P.h), fz = -Math.sin(P.h), lx = -Math.sin(P.h), lz = -Math.cos(P.h);
      const back = this.view === "monorailPass" ? -10 : 12, out = this.view === "monorailPass" ? 15 : 16;
      cam.position.set(P.x + lx * out - fx * back, this.view === "monorailPass" ? 7 : 14, P.z + lz * out - fz * back);
      cam.lookAt(P.x, 10.5, P.z);
      cx = P.x; cz = P.z;
    } else if (this.view === "exit" && plan.interchange) {
      // Over where the freeway's off-ramp comes down to the street: high, then low from the street.
      const t = interchangeTrack(plan), q = { x: 0, z: 0, h: 0, k: 0 };
      t.eval(t.length - 14, q);
      const low = Math.floor(this.t / 4) % 2 === 1, fx = Math.cos(q.h), fz = -Math.sin(q.h);
      if (low) cam.position.set(q.x + fx * 16 - Math.sin(q.h) * 7, 3.5, q.z + fz * 16 - Math.cos(q.h) * 7);
      else cam.position.set(q.x - fx * 4 + Math.sin(q.h) * 16, 24, q.z - fz * 4 + Math.cos(q.h) * 16);
      cam.lookAt(q.x, 0, q.z);
      cx = q.x; cz = q.z;
    } else if (this.view === "aerial") {
      // High over the downtown nearest the middle of town, circling slowly, looking down at the layout.
      // (Over the river if the city has one, else a roundabout's park, else the residential block
      // nearest the middle; but the shore before any of them. A hill town's is its plaza, on its summit.)
      const G = plan.graph, ring = G.streets.find((st) => st.ring), pickB = G.blocks.find((b) => b.water) ?? (ring ? [G.faceBlock[ring.id * 2], G.faceBlock[ring.id * 2 + 1]].map((b) => G.blocks[b]).find((b) => b?.park) : undefined) ?? (!plan.ground.flat && plan.plaza >= 0 ? G.blocks[plan.plaza] : undefined) ?? G.blocks.filter((b) => plan.district(b.kx, b.kz) === "residential").sort((p, q) => Math.hypot(p.cx, p.cz) - Math.hypot(q.cx, q.cz))[0];
      if (pickB) { cx = pickB.cx; cz = pickB.cz; }
      // (Over the shore first, in a town on the sea: outline.ts.)
      const sh = midShore(plan);
      if (sh) { cx = (sh.ax + sh.bx) / 2 + sh.nx * 10; cz = (sh.az + sh.bz) / 2 + sh.nz * 10; }
      const a = this.t * 0.05, y = plan.ground.at(cx, cz);   // (over the ground there: a hill town's)
      cam.position.set(cx + Math.cos(a) * 70, y + 95, cz + Math.sin(a) * 70); cam.lookAt(cx, y, cz);
    } else if (this.view === "wharf" && shoreMoorings(plan).wharf) {
      // From the quay beside a port's container wharf, watching its cranes work (sealife.ts).
      const W = shoreMoorings(plan).wharf!, sw = Math.sin(this.t * 0.05) * 25;
      cx = W.x; cz = W.z;
      cam.position.set(W.x - W.nx * 4 + W.ex * (48 + sw), 14, W.z - W.nz * 4 + W.ez * (48 + sw)); cam.lookAt(W.x + W.nx * 14, 10, W.z + W.nz * 14);
    } else if (this.view === "sea" && midShore(plan)) {
      // Low on the shore nearest the middle of a town on the sea, looking out over the water and
      // turning slowly from along the coast one way to the other (sealife.ts).
      const sh = midShore(plan)!, mx = (sh.ax + sh.bx) / 2, mz = (sh.az + sh.bz) / 2, L = Math.hypot(sh.bx - sh.ax, sh.bz - sh.az);
      const ex = (sh.bx - sh.ax) / L, ez = (sh.bz - sh.az) / L, sw = Math.sin(this.t * 0.06) * 160;
      cx = mx; cz = mz;
      cam.position.set(mx - sh.nx * 22, 13, mz - sh.nz * 22); cam.lookAt(mx + sh.nx * 140 + ex * sw, -1, mz + sh.nz * 140 + ez * sw);
    } else if (this.block) {
      // Circling low over one block (its key after the colon: "block:kx,kz"), to see its ground.
      const B = plan.graph.block(this.block[0], this.block[1]);
      if (B) { cx = B.cx; cz = B.cz; }
      const a = this.t * 0.12, y = plan.ground.at(cx, cz);   // (over the block's ground)
      cam.position.set(cx + Math.cos(a) * 55, y + 38, cz + Math.sin(a) * 55); cam.lookAt(cx, y, cz);
    } else if (this.view.startsWith("works") && plan.worksBlock >= 0) {
      // These show the whimsy city's knitting works or the Victorian city's steam brewery from across its
      // street, drifting along it ("works"), or circling high ("worksHigh"); close on the knitting works' vats
      // ("worksVats"), spools ("worksSpools"), kettle engine ("worksKettle") or claw and chute ("worksClaw");
      // close on the brewery's engine ("worksEngine"), its cooperage yard ("worksYard"), its dock ("worksDock")
      // or the top of its brewhouse ("worksTop").
      const an = worksAnchor(plan)!, G = plan.graph;
      const P = (a: number, n: number) => G.facePt(an.face, a + an.delta, n);
      const [ca, cn, cy, la, ln, ly] = this.view === "worksVats" ? [44, -15, 6, 41, 9, 5] : this.view === "worksSpools" ? [24, -10, 5, 20.5, 13, 9] : this.view === "worksEngine" ? [43, -11, 11, 44, 16, 7.5] : this.view === "worksYard" ? [40, -5, 8, 40, 7, 1] : this.view === "worksDock" ? [24, -12, 3.5, 20.5, 13, 3.5]
        : this.view === "worksTop" ? [26, -22, 14, 22, 20, 21] : this.view === "worksKettle" ? [27, 3, 4, 31.5, 13, 2] : this.view === "worksClaw" ? [35, 25, 13, 42, 36, 7] : this.view === "worksHigh" ? [30, 22, 50, 30, 22, 4]
        : [Math.min(46, 14 + this.t), -G.streets[an.face >> 1].half, 9, 30 + this.t * 0.3, 20, 7];
      // (The drift keeps to the street's middle, and the high circle is laid out in the world: a face's frame
      // runs round the block's corners past its ends, so a circle in it would cut through the buildings.)
      const C0 = P(ca, cn), C1 = P(la, ln);
      if (this.view === "worksHigh") { C0.x += Math.cos(this.t * 0.15) * 60; C0.z += Math.sin(this.t * 0.15) * 60; }
      cx = C1.x; cz = C1.z;
      cam.position.set(C0.x, cy, C0.z); cam.lookAt(C1.x, ly, C1.z);
    } else if (this.view === "gate" && plan.graph.gates[0]) {
      // This view stands on the road in, outside the entry gate, looking into town past it (a whimsy city's
      // arch stands just inside), and drifts in slowly.
      const e = gateEnd(plan.graph.gates[0]), fx = Math.cos(e.h), fz = -Math.sin(e.h), d = 45 - this.t * 2;
      cx = e.x; cz = e.z;
      cam.position.set(e.x + fx * d - fz * 3, 5, e.z + fz * d + fx * 3); cam.lookAt(e.x - fx * 20, 7, e.z - fz * 20);
    } else if (this.eyes) {
      // Fixed shots in turn ("eye:x,y,z,tx,ty,tz;..."), to see one place from several sides.
      const e = this.eyes[Math.min(this.eyes.length - 1, Math.floor(this.t / EYE_SECS))];
      cx = e[3]; cz = e[5];
      cam.position.set(e[0], e[1], e[2]); cam.lookAt(e[3], e[4], e[5]);
    } else if (this.fly) {
      // A flight along points in turn ("fly:x,z,y,tx,tz,ty;...", in the journey's coordinates, y
      // over the world's 0), FLY_SECS from each to the next.
      const F = this.fly, o = this.S.worldOffset(), s = this.t / FLY_SECS, i = Math.min(Math.floor(s), F.length - 2), w = Math.min(1, s - i);
      const v = (j: number) => F[i][j] + (F[i + 1][j] - F[i][j]) * w;
      cam.position.set(v(0) + o[0], v(2), v(1) + o[1]); cx = v(3) + o[0]; cz = v(4) + o[1]; cam.lookAt(cx, v(5), cz);
    } else if (this.looks) {
      // Fixed shots in turn ("look:x,z,dy,tx,tz,tdy;..."), as "eye:" but in the journey's coordinates
      // (as "at:" is) and each height over the ground at its point: a hill town's hills from several
      // places. The city streams round the camera, so it sees as far as the streamed radius.
      const e = this.looks[Math.min(this.looks.length - 1, Math.floor(this.t / EYE_SECS))], o = this.S.worldOffset(), gr = journey.plan.ground;
      cx = e[0] + o[0]; cz = e[1] + o[1];
      cam.position.set(cx, gr.at(e[0], e[1]) + e[2], cz); cam.lookAt(e[3] + o[0], gr.at(e[3], e[4]) + e[5], e[4] + o[1]);
    } else if (this.over) {
      // The camera looks straight down over a point ("over:x,z") from 40 m up (or y m, "over:x,z,y"),
      // north up, so a junction's traffic is seen turning as on a plan. The point is in the
      // journey's coordinates.
      const o = this.S.worldOffset(), y = journey.plan.ground.at(this.over[0], this.over[1]);
      cx = this.over[0] + o[0]; cz = this.over[1] + o[1];
      cam.position.set(cx, y + (this.over[2] ?? 40), cz); cam.up.set(0, 0, -1); cam.lookAt(cx, y, cz);
    } else if (this.at) {
      // Circling low over a point ("at:x,z"), a junction's poles and its traffic; or, given a
      // heading too ("at:x,z,h"), from a fixed spot in the street 16 m out that way and 5 m up (or d m out and 9 m up, "at:x,z,h,d"). The
      // point is in the journey's coordinates, moved to the world's as the jam shot's is.
      const o = this.S.worldOffset();
      cx = this.at[0] + o[0]; cz = this.at[1] + o[1];
      // (Heights are over the ground at the point: a hill town's.)
      const a = this.t * 0.25, y = journey.plan.ground.at(this.at[0], this.at[1]);
      if (this.at.length > 2) { const h = this.at[2], d = this.at[3] ?? 16, far = d > 16; cam.position.set(cx + Math.cos(h) * d, y + (far ? 9 : 5), cz - Math.sin(h) * d); cam.lookAt(cx, y + (far ? 28 : 1.2), cz); }
      else { cam.position.set(cx + Math.cos(a) * 30, y + 22, cz + Math.sin(a) * 30); cam.lookAt(cx, y, cz); }
    } else if (this.view === "street") {
      // (Over the ground where it stands: in a hill town a camera at a fixed height is under the hill.)
      const z = cz + 150 - this.t * 3, y = plan.ground.at(cx - 1.5, z);
      cam.position.set(cx - 1.5, y + 3.2, z);
      cam.lookAt(cx - 1.5, y + 9, cz - 100);
    } else {
      const a = this.t * 0.12, y = plan.ground.at(cx, cz);   // (over the ground there)
      cam.position.set(cx + Math.cos(a) * 95, y + 38, cz + Math.sin(a) * 95);
      cam.lookAt(cx, y + 6, cz);
    }
    focus.set(cx, 0, cz);
    streamer.update(focus);
    updateCutaway(cam, NO_CUT_BOXES, false);
    // (A flight streams the town round the point it looks at, and sees out past it.)
    if (this.fly) { const d = Math.hypot(cam.position.x - cx, cam.position.z - cz); engine.setViewDistance(streamer.clearDistance(cx, cz) + d, d); }
    else engine.setViewDistance(streamer.clearDistance(cam.position.x, cam.position.z), 30);
    return true;
  }
}
