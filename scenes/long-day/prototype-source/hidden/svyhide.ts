// Out of sight, not there (tools/view.ts): great things stand across the road, and each is gone once a lamp or a clipped yew by the lens has passed in front of it.
//   make view VIDEO=1 VIEW='svyhide secs=18'
//
// Each thing in the road has a list of **wipers**, the posts by the camera's way that take it out of sight or bring it back. A thing is cut by the upright plane through the eye and
// the wiper's middle, so what the wiper has passed over in the picture is gone and what it has not reached yet is there. The cut is therefore always behind the wiper, however thin that is.
// The thing's shadow is cut by the same plane. All of it follows from the camera's place, and nothing is kept from one frame to the next.
import * as THREE from "three@0.187.0";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import type { SvykKey } from "./svykit.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { setCityStyle } from "../../src/palette.ts";
import { hash2 } from "../../src/rng.ts";
import { STYLES } from "../../src/styles.ts";
import { num } from "./subject.ts";
import { SVGR_SHADE, SVGR_SKY, SvgrShade, svgrBench, svgrLamp, svgrLight, svgrMaterials, svgrSkyDome, svgrTree } from "./svground.ts";
import { svpeMan, svpeWoman } from "./svpeople.ts";
import { SVYK_BACK, SVYK_LIST, svykCast, svykCount, svykClip, svykFolk, svykGround, svykRow, svykStand, svykThrough, svykTruck, svykTruckShade, svykWay } from "./svykit.ts";

const SVYH_V = 9, SVYH_FROM = -46, SVYH_LANE = 3;     // m/s; the truck's rear axle at the start, and its lane (m)
const SVYH_POST = 8.1, SVYH_GAP = 13.5;               // m: the near row of lamps' z, and from one lamp to the next
const SVYH_X0 = -170, SVYH_X1 = 290;

// ---- What stands in the road ----
interface SvyhThing { kind: "hat" | "apple"; x: number; wipers: [x: number, z: number, back: boolean][] }
// A thing's shape, and the points its shadow is worked out from.
function svyhThing(kind: SvyhThing["kind"], x: number): { solid: Batch; cast: number[][] } {
  const solid = new Batch(), cast: number[][] = [];
  if (kind === "hat") {
    const r = 5.2, h = 6, P: [number, number][] = [[0, 0.04], [0.7, 0.04], [0.88, 0.07], [0.98, 0.15], [1, 0.2], [0.94, 0.17], [0.8, 0.115], [0.69, 0.12], [0.68, 0.3], [0.69, 0.55], [0.66, 0.76], [0.55, 0.91], [0.34, 0.985], [0, 1]];
    solid.lathe("svyhhat", P, x, 0, 0, r, h, 0x25272d, 40); solid.lathe("svyhband", [[1, 0], [1, 1]], x, h * 0.13, 0, r * 0.69, h * 0.17, 0x5a5d66, 40); for (const [q, y] of P) for (let i = 0; i < 16; i++) cast.push([x + Math.cos(i / 8 * Math.PI) * q * r, y * h, Math.sin(i / 8 * Math.PI) * q * r]);
  } else {
    const r = 4.3, h = 7.9, P: [number, number][] = [[0, 0.1], [0.16, 0.05], [0.36, 0], [0.56, 0.05], [0.76, 0.19], [0.92, 0.39], [1, 0.62], [0.96, 0.8], [0.82, 0.93], [0.6, 0.99], [0.38, 0.98], [0.18, 0.91], [0, 0.86]];
    solid.lathe("svyhapple", P, x, 0, 0, r, h, 0x86ad3e, 40); solid.boxR(x - 0.1, h + 0.25, 0, 0.3, 1.9, 0.3, 0x4a3826, 0.1, 0, 0.18); for (const [q, y] of P) for (let i = 0; i < 16; i++) cast.push([x + Math.cos(i / 8 * Math.PI) * q * r, y * h, Math.sin(i / 8 * Math.PI) * q * r]);
  }
  return { solid, cast };
}
// ---- The street ----
// A clipped yew, broad and close to the ground.
function svyhYew(b: Batch, sh: SvgrShade, x: number, z: number, r: number, h: number) {
  const P: [number, number][] = [[0.78, 0], [0.92, 0.1], [1, 0.26], [0.99, 0.45], [0.9, 0.66], [0.72, 0.83], [0.42, 0.95], [0, 1]]; b.lathe("svyhyew", P, x, CURB_H, z, r, h, 0x46553f, 22);
  svykCast(sh, P.flatMap(([q, y]) => Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 6 * Math.PI) * q * r, y * h, z + Math.sin(i / 6 * Math.PI) * q * r])));
}
function svyhStreet(ctx: ViewCtx, lamps: number[], yews: number[], high: number): THREE.Group {
  const root = new THREE.Group(), G = CURB_H, A = SVYH_X0, B = SVYH_X1, sh = new SvgrShade([[A, -6, B, 6, 0], [A, -90, B, -6, G], [A, 6, B, 120, G]]), b = new Batch(), wet = 0.72, tall = new Batch();
  svykGround(root, [[A, -5.55, B, 5.55, 0], [A, -6, B, -5.55, 0, 0, wet], [A, 5.55, B, 6, 0, 0, wet]], [[A, -9.4, B, -6, G], [A, 6, B, 9.6, G], [A, 25, B, 27.4, G]]);
  for (let x = A; x < B; x += 40) { const e = Math.min(B, x + 40); for (const [p, q] of [[-6.3, -6], [6, 6.3], [9.4, 9.7]]) b.span(x, 0, p, e, G + 0.006, q, 0xc0baa9); b.span(x, 0, 9.6, e, G - 0.01, 25, 0x6a7558); b.span(x, 0, 27.4, e, G - 0.01, 60, 0x6a7558); b.span(x, 0, -60, e, G - 0.02, -9.4, 0x6f695c); b.span(x, 0, 60, e, G - 0.02, 110, 0x6f695c); }
  // The far side is one long terrace. The near side is a green, with a terrace beyond it that closes the view from behind the truck.
  const rows: Batch[] = []; for (let x = A; x < B; x += 66) { const q = new Batch(); rows.push(q); const e = Math.min(B, x + 66), k = Math.round((x - A) / 66) * 3; svykRow(q, [...SVYK_LIST.slice(k % 10), ...SVYK_LIST.slice(0, k % 10)], x, -9.4, e, -9.4, "+z", { ends: ["party", "party"] }); svykRow(q, SVYK_BACK, x, -31, e, -31, "+z", { d: 9, done: ["far"] }); svykRow(q, SVYK_BACK, x, 60, e, 60, "-z", { d: 9 }); svykCast(sh, [[x, 0, -9.4], [x, 8, -9.4], [e, 8, -9.4], [e, 0, -9.4]]); }
  { const q = new Batch(); rows.push(q); svykRow(q, SVYK_LIST, B - 6, -40, B - 6, 70, "-x"); }
  // (The near lamps are a little taller than the town's others, as lamps on a green are.)
  for (const x of lamps) { const q = new Batch(); svgrLamp(q, new SvgrShade([]), 0, 0); const m = q.take(); for (let i = 0; i < m.pos.length; i++) m.pos[i] *= high; tall.stamp(m, x, G * (1 - high), SVYH_POST, 0); sh.post(x, SVYH_POST, [[0, 0.4], [1.2 * high, 0.2], [4.3 * high, 0.2]]); sh.post(x, SVYH_POST, [[4.3 * high, 0.6 * high], [5.1 * high, 0.95 * high], [5.5 * high, 0.1]]); }
  for (const x of yews) svyhYew(b, sh, x, 9.9, 1.95, 5.8);
  for (let x = A + 12; x < B; x += 25.2) { svgrTree(b, sh, x, -7.6, 6.4, 0.6, 0.35); svgrLamp(b, sh, x + 12.6, -7.6); }
  for (let i = 0; i < 26; i++) { const x = A + 10 + i * 17.7; if (hash2(i, 8) < 0.7) svgrTree(b, sh, x, 40 + 12 * hash2(i, 9), 7.5, 0.66, 0.35); }
  for (const x of [-60, 20, 95, 170]) svgrBench(b, sh, x, 23.6);
  root.add(b.build(ctx.mats.solid, 0)!, tall.build(ctx.mats.solid, 0)!, svgrSkyDome(), ...sh.build(SVGR_SHADE)); for (const q of rows) { const m = q.build(ctx.mats.facade()); if (m) root.add(m); }
  return root;
}

// ---- The take ----
// The camera's places, as offsets from the truck's rear axle along the road; z and y are the street's own.
const SVYH_TAKES: Record<string, SvykKey[]> = {
  // Out over the green beside the truck, along behind the lamps, and in behind it as it draws ahead.
  green: [[0, -13.5, 10, 6, 16, 1, 1, 48], [0.9, -13.2, 9.2, 7, 16, 1.2, 1, 48], [3.2, -3, 2.6, 14.5, 9.5, 3.3, 0, 42], [10.2, -2.5, 2.6, 14.5, 9.5, 3.3, 0, 42], [11.9, -3.8, 2.6, 14.6, -1.5, 3.3, 0, 44], [13.2, -4.2, 2.6, 15, -5.5, 3.2, 0, 46], [14.4, -9.4, 3.8, 17.5, -7, 2.9, 0, 47], [15.9, -12.9, 8.5, 12, 7, 1.8, 1, 48], [17.8, -12.7, 13, 3, 24, 0, 1.5, 50], [20, -12.7, 13, 3, 24, 0, 1.5, 50]],
  // Low on the near pavement's edge, looking up the road past the truck.
  kerb: [[0, -13.5, 10, 6, 16, 1, 1, 48], [0.9, -13.2, 9.2, 7, 16, 1.2, 1, 48], [3, -11, 2.4, 11.2, 14, 3.4, 1, 44], [12.3, -11, 2.4, 11.2, 14, 3.4, 1, 44], [15.5, -12.7, 13, 3, 24, 0, 1.5, 50], [20, -12.7, 13, 3, 24, 0, 1.5, 50]],
  // At the lanterns' height and above it, looking down on the road.
  high: [[0, -13.5, 10, 6, 16, 1, 1, 48], [0.9, -13.2, 9.2, 7, 16, 1.2, 1, 48], [3.2, -5, 8.5, 16.5, 9, 1, 0, 42], [10.3, -5, 8.5, 16.5, 9, 1, 0, 42], [12.4, -6, 8.5, 16.5, -1.5, 1, 0, 44], [16, -12.7, 13, 3, 24, 0, 1.5, 50], [20, -12.7, 13, 3, 24, 0, 1.5, 50]],
};
const svyhSubject: Subject = {
  about: `great things that stand across the road until something by the lens has passed in front of them: move=${Object.keys(SVYH_TAKES).join(", ")}; cam=above looks on from high up`,
  make(ctx, p): Built {
    setCityStyle(STYLES.victorian, null); svgrMaterials(ctx); ctx.renderer.localClippingEnabled = true;
    const root = new THREE.Group(), count = svykCount(ctx, "svyhide"), take = SVYH_TAKES[p.move ?? "green"], high = 1.12;
    const things: SvyhThing[] = [{ kind: "apple", x: 9.4, wipers: [[-4.8, 9.6, false]] }, { kind: "hat", x: 36.4, wipers: [[25, SVYH_POST, false]] }, { kind: "apple", x: 63.4, wipers: [[52, SVYH_POST, false], [65.5, SVYH_POST, true]] }];
    const lamps: number[] = []; for (let i = -12; i < 22; i++) { const x = 25 + i * SVYH_GAP; if (Math.abs(x + 4.8) > 4) lamps.push(x); }
    root.add(svyhStreet(ctx, lamps, [-4.8, -72, 150], high));
    const T = svykTruck(svykWay([[-400, SVYH_LANE], [0, SVYH_LANE], [400, SVYH_LANE]])); T.truck.root.add(svykTruckShade(SVGR_SHADE)); root.add(T.truck.root);
    const folk = svykFolk(ctx, [
      { look: svpeMan(0x1c1e24), way: [[-60, -8.4], [140, -8.4]], pace: 1.3, from: 30 }, { look: svpeWoman(0x5a2a28, 0x3a2e30), way: [[140, -7], [-60, -7]], pace: 1.2, from: 60, size: 0.96 }, { look: svpeMan(0x2a2c32), way: [[180, -8.2], [20, -8.2]], pace: 1.2, from: 40 },
      { look: svpeWoman(0x26303a, 0x2c3238), way: [[60, 7.1], [240, 7.1]], pace: 1.2, from: 50 }, { look: svpeMan(0x24221f), way: [[240, 26], [40, 26]], pace: 1.2, from: 12 },
    ]); root.add(folk.mesh);
    const still = new Batch(); for (const [i, q] of things.entries()) { svykStand(still, q.x - 6.6, -7.2, 0.9, [0x23252b, 0x4a2a28, 0x23252b][i]); } root.add(still.build(ctx.mats.solid)!);
    // The things, each with its plane, and when each wiper begins and ends its pass.
    const eyeAt = (t: number) => { const k = svykThrough(take, t), x = SVYH_FROM + SVYH_V * t; return { x: x + k[0], y: k[1], z: k[2], ax: x + k[3], ay: k[4], az: k[5], fov: k[6] }; };
    const held = things.map((q) => {
      const plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e4), o = svyhThing(q.kind, q.x), hold = new THREE.Group(), sh = new SvgrShade([[SVYH_X0, -6, SVYH_X1, 6, 0], [SVYH_X0, -90, SVYH_X1, -6, CURB_H]]); svykCast(sh, o.cast);
      hold.add(o.solid.build(svykClip(ctx.mats.solid, [plane]))!, ...sh.build(svykClip(SVGR_SHADE, [plane]))); root.add(hold);
      // (How far the wiper's edge has gone over the thing at time t: below 0 before it, over 1 after it, by the bearings from the eye.)
      const over = (t: number, w: number, z0: number) => { const e = eyeAt(t), a = (x: number, z: number) => Math.atan2(x - e.x, e.z - z), P = o.cast.flatMap(([x, y, z]) => [a(x, z), a(x + 1.3 * y, z - 0.27 * y)]), lo = Math.min(...P), hi = Math.max(...P); return (hi - a(w, z0)) / (hi - lo); };
      const passes = q.wipers.map(([w, z, back]) => { let from = NaN, to = NaN; for (let t = 0; t < 20; t += 0.02) { const u = over(t, w, z); if (isNaN(from) && u > 0 && u < 0.4) from = t; if (!isNaN(from) && isNaN(to) && u >= 1) to = t; } ctx.sys.log(`svyhide: the ${q.kind} ${back ? "comes back" : "goes"} from ${from.toFixed(2)} to ${to.toFixed(2)} s, with the truck's nose at ${(SVYH_FROM + SVYH_V * to + 5.1 - q.x).toFixed(1)} m and its tail at ${(SVYH_FROM + SVYH_V * from - 1.8 - q.x).toFixed(1)} m`); return { x: w, z, back, from, to }; });
      return { q, hold, plane, passes };
    });
    let now = 0;
    return {
      root, focus: new THREE.Vector3(20, 4, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        now = t; const e = eyeAt(t); T.pose(400 + SVYH_FROM + SVYH_V * t, t, SVYH_V); folk.frame(t);
        for (const h of held) {
          let there = true, pass = null as (typeof h.passes)[0] | null; for (const w of h.passes) { if (t >= w.to) there = w.back; else if (t >= w.from) pass = w; }
          h.hold.visible = there || !!pass; h.plane.normal.set(1, 0, 0); h.plane.constant = 1e4;
          // (The plane's normal points to the side of the picture that is still to be passed over, or, for one that comes back, to the side that has been.)
          if (pass) { const dx = pass.x - e.x, dz = pass.z - e.z, k = (pass.back ? 1 : -1) / Math.hypot(dx, dz); h.plane.normal.set(-dz * k, 0, dx * k); h.plane.constant = -(h.plane.normal.x * e.x + h.plane.normal.z * e.z); }
        }
        svgrLight(ctx, num(shot.params, "night", 0), ctx.scene); count(t);
      },
      camera(cam, shot) {
        cam.up.set(0, 1, 0); if (shot.params.cam === "above") { cam.position.set(20, 90, 70); cam.lookAt(40, 0, 0); cam.fov = 50; return true; }
        const e = eyeAt(now); cam.position.set(e.x, e.y, e.z); cam.lookAt(e.ax, e.ay, e.az); cam.fov = e.fov; return true;
      },
    };
  },
};
export const SUBJECTS_SVYHIDE: Record<string, Subject> = { svyhide: svyhSubject };
