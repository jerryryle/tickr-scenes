// The viewer's subject for a prototype of a surreal town (tools/view.ts): a plain ochre hall whose roof carries a
// square stair of four flights that climbs for ever.
//
// The stair is one rigid mesh and closes in space, so it holds from any camera and never changes shape. Every
// riser goes up SVST_RISE, and each tread between two risers slopes down a little (SVST_FALL) by just enough that
// a flight ends as high as it began. The eye counts the dark risers, which all go up, and takes the pale treads as
// level. An earlier version had level treads and closed only in the picture: it lengthened and shortened the
// flights each frame for the camera, which showed as the camera moved.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";

const SVST_N = 5;            // cells in a flight: its corner landing, which is level, and the steps after it
const SVST_ALL = SVST_N * 4;   // cells in a lap
const SVST_SIDE = 8;         // m: a flight's length from corner to corner
const SVST_WIDE = 1.7;       // m: the stair's width
const SVST_RISE = 0.3;       // m: a riser
const SVST_FALL = SVST_RISE * SVST_N / (SVST_N - 1);   // m: how far a step's tread falls from its riser to the next
const SVST_DEEP = (SVST_SIDE - SVST_WIDE) / (SVST_N - 1);   // m: a step's tread
const SVST_LIFT = 1.2;       // m: the landings' height over the roof
const SVST_WELL = 7;         // m: how far the well inside the stair goes down from the landings
const SVST_HALF = 8;         // m: half the building's side
const SVST_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;   // the flights' directions, x and z, in climbing order

interface SvstSpot { x: number; y: number; z: number; yaw: number }
// The place w cells round the lap and `side` m to the right of its middle line, from the stair's middle and the
// landings' height, and the way someone climbing faces there.
function svstSpot(w: number, side: number): SvstSpot {
  const n = ((w % SVST_ALL) + SVST_ALL) % SVST_ALL, cell = Math.floor(n), k = n - cell, f = Math.floor(cell / SVST_N), j = cell % SVST_N, d = SVST_DIRS[f], e = j ? d : SVST_DIRS[(f + 3) % 4], h = SVST_SIDE / 2;
  let x = [-h, h, h, -h][f], z = [-h, -h, h, h][f], y = 0;
  // (A landing is crossed to its middle and then turned from.)
  if (j) { const on = SVST_WIDE / 2 + (j - 1 + k) * SVST_DEEP; x += d[0] * on; z += d[1] * on; y = SVST_FALL * (1 - j / SVST_N - k); }
  else { const q = k < 0.5 ? e : d, on = (k - 0.5) * SVST_WIDE; x += q[0] * on; z += q[1] * on; }
  const r = j ? 1 : svstEase((k - 1 / 6) * 1.5), yaw = Math.atan2(-(e[1] + (d[1] - e[1]) * r), e[0] + (d[0] - e[0]) * r);
  return { x: x + Math.sin(yaw) * side, y, z: z + Math.cos(yaw) * side, yaw };
}
// The stair, with the landings' tops at y. Its treads are pale, its risers and the nosings are dark, and a dark band as
// deep as a riser runs along the walls under the treads and shows the climb as a zigzag. Neighbouring faces share
// all their corners, since a corner in the middle of another face's edge let a dotted line of the background through.
function svstSteps(b: Batch, y: number, roof: number) {
  const T = 0xf6efdd, R = 0x8c4a36, N = 0x5a2e22, S = 0xd9c9a8, G = 0x8d8269, D = 0x4a4238, nose = 0.13, w = SVST_WIDE / 2, deep = y - SVST_WELL, mid = y - 2.6;
  type P = [number, number, number];
  const fan = (ps: P[], c: number, face: [number, number, number]) => { for (let i = 1; i + 1 < ps.length; i++) b.tri(...ps[0], ...ps[i], ...ps[i + 1], c, face); };
  for (let c = 0; c < SVST_ALL; c++) {
    const f = Math.floor(c / SVST_N), j = c % SVST_N, d = SVST_DIRS[f], e = j ? d : SVST_DIRS[(f + 3) % 4], long = j ? SVST_DEEP : SVST_WIDE, a = svstSpot(c + 1e-9, 0), y0 = y + a.y, y1 = y0 - (j ? SVST_FALL : 0);
    // (u m on from the riser and v m to the right, in the cell's own terms.)
    const at = (u: number, v: number, h: number): P => [a.x + e[0] * u - e[1] * v, h, a.z + e[1] * u + e[0] * v], yn = y0 + (y1 - y0) * nose / long, back: [number, number, number] = [-e[0], 0, -e[1]];
    fan([at(0, -w, y0), at(0, w, y0), at(nose, w, yn), at(nose, -w, yn)], N, [0, 1, 0]);
    fan([at(nose, -w, yn), at(nose, w, yn), at(long, w, y1), at(long, -w, y1)], T, [0, 1, 0]);
    fan([at(0, -w, y0), at(0, w, y0), at(0, w, y0 - SVST_RISE), at(0, -w, y0 - SVST_RISE)], R, back);
    // One wall: `on` turns metres along it into a place, h0 and h1 are the tread's heights at its ends, and `under` how many risers' feet meet it at its start.
    const wall = (on: (u: number, h: number) => P, h0: number, h1: number, face: [number, number, number], inner: boolean, under: number, nosed: boolean) => {
      const top: P[] = [on(0, h0)]; if (nosed) top.push(on(nose, yn)); top.push(on(long, h1));
      fan([on(0, h0 - SVST_RISE), ...top, on(long, h1 - SVST_RISE)], R, face);
      const foot = inner ? mid : roof - 0.3, side: P[] = []; for (let i = under; i >= 1; i--) side.push(on(0, h0 - SVST_RISE * (i + 1)));
      fan([on(long, foot), on(0, foot), ...side, on(0, h0 - SVST_RISE), on(long, h1 - SVST_RISE)], S, face);
      if (inner) { b.aux.set(0, 0, -2); fan([on(0, mid), on(long, mid), on(long, (mid + deep) / 2), on(0, (mid + deep) / 2)], G, face); fan([on(0, (mid + deep) / 2), on(long, (mid + deep) / 2), on(long, deep), on(0, deep)], D, face); b.aux.set(0, 0, -1); }
    };
    // (Outside is on the left of the climb. A landing has two outer walls and none inside.)
    wall((u, h) => at(u, -w, h), y0, y1, [e[1], 0, -e[0]], false, 1, true);
    if (j) wall((u, h) => at(u, w, h), y0, y1, [-e[1], 0, e[0]], true, j === 1 ? 2 : 1, true);
    else wall((u, h) => at(long, u - w, h), y0, y1, [e[0], 0, e[1]], false, 0, false);
  }
  const i = SVST_SIDE / 2 - w; b.tri(-i, deep, -i, i, deep, -i, i, deep, i, D); b.tri(-i, deep, -i, i, deep, i, -i, deep, i, D);
  // (The roof runs from the parapet to just inside the stair's outer wall.)
  const h = SVST_HALF, o = SVST_SIDE / 2 + w - 0.1, out: P[] = [[-h, roof, -h], [h, roof, -h], [h, roof, h], [-h, roof, h]], hole: P[] = [[-o, roof, -o], [o, roof, -o], [o, roof, o], [-o, roof, o]];
  for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; fan([out[k], out[n], hole[n], hole[k]], 0x6e7479, [0, 1, 0]); }
}
// A walker 1.8 m tall facing +x: a long robe, sleeves joined in front, and a pointed hood with a dark opening. The
// hem is SVST_HEM over the walker's height, clear of the step ahead, and the legs and shoes under it are boxes of their own.
const SVST_HEM = 0.34, SVST_SHOE = [0.26, 0.1, 0.11] as const, SVST_PACES = 3;   // m; m, a shoe's length, height and width; footfalls to a cell
function svstWalker(): THREE.BufferGeometry {
  const b = new Batch();
  b.lathe("svstrobe", [[0.82, 0], [0.76, 0.35], [0.62, 0.7], [0.6, 0.85], [0.25, 1]], 0, SVST_HEM, 0, 0.34, 1.45 - SVST_HEM, 0xffffff, 8);
  b.lathe("svsthood", [[0.7, 0], [1, 0.3], [0.8, 0.65], [0, 1]], 0, 1.3, 0, 0.23, 0.55, 0xffffff, 7, 0, 0, 0.12);
  b.box(0.17, 1.51, 0, 0.12, 0.22, 0.2, 0x1a1614);
  b.box(0.24, 1.02, 0, 0.2, 0.16, 0.42, 0xd8d8d8);
  return b.build(new THREE.MeshBasicMaterial())!.geometry;
}
const svstEase = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
// How a walker stands `beat` footfalls on: the footfall each foot is at or between, and how far its swing has got.
// A foot lands on its own footfall, stays until just after the other has landed, and swings to the one after.
export interface SvstFoot { from: number; swing: number }
export function svstFeet(beat: number): [SvstFoot, SvstFoot] {
  return [0, 1].map((side) => { const from = Math.floor((beat - side) / 2) * 2 + side, t = beat - from; return { from, swing: Math.max(0, (t - 1.2) / 0.8) }; }) as [SvstFoot, SvstFoot];
}
// A swinging foot: how far it has gone on, how far up, and its lift (m; more over a riser, whose edge stands higher than the spot it lands on).
export const svstSwing = (t: number) => ({ on: svstEase((t - 0.15) / 0.85), up: svstEase(t * 2.8), lift: 0.15 * Math.sin(Math.PI * t) });

// A unit box standing on its foot, for the shoes and the legs.
function svstLeg(): THREE.BufferGeometry { const b = new Batch(); b.box(0, 0.5, 0, 1, 1, 1, 0xffffff); return b.build(new THREE.MeshBasicMaterial())!.geometry; }
const svstOf = (o: THREE.InstancedMesh, i: number, m: THREE.Matrix4, c: THREE.Color) => { o.setMatrixAt(i, m); o.setColorAt(i, c); };

// The hall with its stair and walkers alone, for the test block (svblock.ts): its middle at the root's origin, its front to +z.
export function svstHall(ctx: ViewCtx, H = 3.8, walkers = 10): { root: THREE.Group; walk(time: number): void } {
    const house = new THREE.Group(), h = SVST_HALF;
    // The building: a plain ochre hall with an arcade of deep square bays on each side, a dark plinth, a pale
    // cornice, a tall pale door bay at the front with steps up to it, and a low pier at each corner of the roof.
    const b = new Batch(), wall = 0xb59a68, trim = 0xe0d9c8, gloom = 0x3a3630, plinth = 0x6b5a4a, t = 0.4;
    b.span(-h, 0, h - t, h, H + 0.3, h, wall); b.span(-h, 0, -h, h, H + 0.3, -h + t, wall); b.span(-h, 0, -h, -h + t, H + 0.3, h, wall); b.span(h - t, 0, -h, h, H + 0.3, h, wall);
    const side = (u: number, y: number, w: number, tall: number, out: number, c: number) => { for (const g of [-1, 1]) { b.box(u, y, g * h, w, tall, out, c); b.box(g * h, y, u, out, tall, w, c); } };
    side(0, 0.25, 2 * h + 0.3, 0.5, 0.3, plinth); side(0, H - 0.1, 2 * h + 0.44, 0.4, 0.44, trim); side(0, H + 0.36, 2 * h + 0.2, 0.12, 0.5, trim);
    const tall = H - 1.4;
    for (let i = -3; i <= 3; i++) { const u = i * 2.1; b.aux.set(0, 0, -2); side(u, 0.6 + tall / 2, 1.2, tall, 0.06, gloom); b.aux.set(0, 0, -1); side(u, 0.56, 1.5, 0.12, 0.4, trim); side(u - 1.05, 0.5 + (H - 0.8) / 2, 0.34, H - 0.8, 0.34, wall); }
    side(3 * 2.1 + 1.05, 0.5 + (H - 0.8) / 2, 0.34, H - 0.8, 0.34, wall);
    b.box(0, H / 2, h + 0.1, 2.3, H, 0.5, trim); b.box(0, 1.6, h + 0.36, 1.2, 2.4, 0.04, 0x3f2a22); b.box(0, 0.2, h + 0.7, 2.6, 0.4, 0.8, trim); b.box(0, 0.1, h + 1.2, 3, 0.2, 0.6, trim);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(x * (h - 0.3), H + 0.6, z * (h - 0.3), 0.9, 0.7, 0.9, trim); }
    svstSteps(b, H + SVST_LIFT, H);
    const hall = b.build(ctx.mats.solid)!; house.add(hall);
    // (The sloping treads are lit as level ones, so that their shade does not give the slope away.)
    const N = hall.geometry.getAttribute("normal"); for (let v = 0; v < N.count; v++) if (N.getY(v) > 0.9) N.setXYZ(v, 0, 1, 0);
    // The walkers are one instanced model, and their shoes and legs an instanced box.
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), people = new THREE.InstancedMesh(svstWalker(), mat, walkers), legs = new THREE.InstancedMesh(svstLeg(), mat, walkers * 4);
    people.frustumCulled = legs.frustumCulled = false; house.add(people, legs);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), foot = new THREE.Vector3(), hip = new THREE.Vector3(), tip = new THREE.Quaternion(), across = new THREE.Vector3(0, 0, 1);
    const shoe = new THREE.Color(0x1c1a1a), robe = [0x4a3a30, 0x3a3f4a, 0x5a4a38, 0x42382f].map((x) => new THREE.Color(x)), top = H + SVST_LIFT;
    // How a shoe lies at footfall m: level on a landing, and with the tread's slope on a step.
    const cell = (m: number) => (m + 0.5) / SVST_PACES, step = (m: number) => Math.floor(cell(m)), pitch = (m: number) => step(m) % SVST_N ? -Math.atan(SVST_FALL / SVST_DEEP) : 0;
    const walk = (time: number) => {
      for (let n = 0; n < walkers; n++) {
        const beat = (n * SVST_ALL / walkers + time * 0.8) * SVST_PACES, a = svstSpot(beat / SVST_PACES, 0), tone = robe[n % 4];
        // (The body is over a foot at the middle of its stance, and goes up or down to the next between.)
        const m0 = Math.floor(beat - 0.6), y0 = svstSpot(cell(m0), 0).y, y = top + y0 + (svstSpot(cell(m0 + 1), 0).y - y0) * svstEase((beat - 0.6 - m0 - 0.15) / 0.7);
        M.compose(P.set(a.x, y, a.z), Q.setFromAxisAngle(Y, a.yaw), S.setScalar(1)); svstOf(people, n, M, tone);
        svstFeet(beat).forEach(({ from, swing }, j) => {
          const side = j ? 0.1 : -0.1, p1 = svstSpot(cell(from), side), p2 = svstSpot(cell(from + 2), side), h = svstSwing(swing), turn = ((p2.yaw - p1.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, [long, tall, wide] = SVST_SHOE;
          foot.set(p1.x + (p2.x - p1.x) * h.on, top + p1.y + (p2.y - p1.y) * (p2.y > p1.y ? h.up : h.on) + h.lift * (step(from + 2) > step(from) ? 1.8 : 1), p1.z + (p2.z - p1.z) * h.on);
          M.compose(foot, Q.setFromAxisAngle(Y, p1.yaw + turn * h.on).multiply(tip.setFromAxisAngle(across, pitch(from) * (1 - h.up) + pitch(from + 2) * svstEase(swing * 4 - 3))), S.set(long, tall, wide)); svstOf(legs, n * 4 + j, M, shoe);
          // (The leg runs from the shoe up under the hem.)
          foot.y += tall * 0.8; hip.set(a.x + Math.sin(a.yaw) * side, y + SVST_HEM + 0.12, a.z + Math.cos(a.yaw) * side).sub(foot); const len = hip.length();
          M.compose(foot, Q.setFromUnitVectors(Y, hip.divideScalar(len)), S.set(0.1, len, 0.1)); svstOf(legs, n * 4 + 2 + j, M, tone);
        });
      }
      for (const o of [people, legs]) { o.instanceMatrix.needsUpdate = true; o.instanceColor!.needsUpdate = true; }
    };
    return { root: house, walk };
}

const svstStair: Subject = {
  about: "a building whose roof stair climbs for ever: cam=fixed|orbit|follow (the follow car behind the truck)|high (the high follow); sink= the building's ground this far under the street (m), and back= how much farther it then stands from the kerb (m); tall= the building's height (m); arc= the degrees cam=orbit turns through; walkers= how many; still=1 the truck stands",
  make(ctx, p): Built {
    const root = new THREE.Group(), town = new THREE.Group(), house = new THREE.Group();
    const sink = num(p, "sink", 0), H = num(p, "tall", 3.8), mid = new THREE.Vector3(0, -sink, -9 - SVST_HALF - (sink ? num(p, "back", 10.2) : 0)), walkers = Math.min(SVST_ALL, num(p, "walkers", 10));
    root.add(town, house); house.position.copy(mid);
    // The street, the pavements and the ground, which leaves the building's own plot open for the well.
    const s = new Batch(), plot = 5.3, W = 260;
    s.span(-W, -0.3, -5, W, 0, 5, 0x55585c); s.span(-W, -0.3, 5, W, 0.15, 9, 0xb4aea2); s.span(-W, -0.3, -9, W, 0.15, -5, 0xb4aea2); s.span(-W, -0.3, 9, W, 0, 200, 0x7f9268);
    for (let x = -W; x < W; x += 6) s.boxTop(x, 0.02, 0, 2.6, 0.02, 0.14, 0xe4dfd0);
    const gy = -sink, floor = sink ? 0x8f9a7c : 0xa8a294;
    // (One ring round the plot, whose four sides share their corners. Slabs laid edge to edge showed a dotted line.)
    const out = [[-W, -200], [-W, -8.9], [W, -8.9], [W, -200]], hole = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, z]) => [mid.x + x * plot, mid.z + z * plot]);
    for (let i = 0; i < 4; i++) { const n = (i + 1) % 4, P = (q: number[]) => [q[0], gy, q[1]] as const; s.tri(...P(out[i]), ...P(out[n]), ...P(hole[n]), floor); s.tri(...P(out[i]), ...P(hole[n]), ...P(hole[i]), floor); }
    if (sink) { s.span(-W, gy, -9.3, W, 0.15, -9, 0xb9b2a4); for (let x = -60; x <= 60; x += 3) s.box(x, 0.6, -8.9, 0.08, 0.9, 0.08, 0x3a3f44); s.span(-60, 1, -8.94, 60, 1.08, -8.86, 0x3a3f44); }
    // The building's shadow on the ground, away from the sun, and plain neighbours down the street.
    const sh = gy + 0.02, h = SVST_HALF, dx = -H * 0.67, dz = -H * 0.83, dark = 0x6f6b62;
    const flat = (a: number[], b: number[], c: number[], d: number[]) => { const P = (q: number[]) => [mid.x + q[0], sh, mid.z + q[1]] as const, [A, B, C, D] = [P(a), P(b), P(c), P(d)]; s.tri(...A, ...B, ...C, dark); s.tri(...A, ...C, ...D, dark); };
    { flat([-h, h], [-h + dx, h + dz], [-h + dx, -h + dz], [-h, -h]); flat([-h, -h], [-h + dx, -h + dz], [h + dx, -h + dz], [h, -h]); }
    const inks = [0xcfc6b2, 0xbdb6a8, 0xd6cfbe, 0xc4b8a4];
    for (let i = 0; i < 10; i++) { const x = (i < 5 ? -1 : 1) * (30 + (i % 5) * 21), t = 7 + (i * 5 % 4) * 1.6; for (const far of i % 5 ? [0, 1] : [1]) {   // (The plots beside the building are empty.)
      const z = far ? 17 : mid.z, y = far ? 0 : gy; s.span(x - 9, y, z - 8, x + 9, y + t, z + 8, inks[(i + far) % 4]);
      for (let w = -3; w <= 3; w++) for (const v of [2, 4.8]) s.box(x + w * 2.4, y + v, far ? z - 8 : z + 8, 1, 1.5, 0.1, 0x4a5058);
    } }
    const st = s.build(ctx.mats.solid)!; town.add(st);
    // The building: a plain ochre hall with an arcade of deep square bays on each side, a dark plinth, a pale
    // cornice, a tall pale door bay at the front with steps up to it, and a low pier at each corner of the roof.
    const b = new Batch(), wall = 0xb59a68, trim = 0xe0d9c8, gloom = 0x3a3630, plinth = 0x6b5a4a, t = 0.4;
    b.span(-h, 0, h - t, h, H + 0.3, h, wall); b.span(-h, 0, -h, h, H + 0.3, -h + t, wall); b.span(-h, 0, -h, -h + t, H + 0.3, h, wall); b.span(h - t, 0, -h, h, H + 0.3, h, wall);
    const side = (u: number, y: number, w: number, tall: number, out: number, c: number) => { for (const g of [-1, 1]) { b.box(u, y, g * h, w, tall, out, c); b.box(g * h, y, u, out, tall, w, c); } };
    side(0, 0.25, 2 * h + 0.3, 0.5, 0.3, plinth); side(0, H - 0.1, 2 * h + 0.44, 0.4, 0.44, trim); side(0, H + 0.36, 2 * h + 0.2, 0.12, 0.5, trim);
    const tall = H - 1.4;
    for (let i = -3; i <= 3; i++) { const u = i * 2.1; side(u, 0.6 + tall / 2, 1.2, tall, 0.06, gloom); side(u, 0.56, 1.5, 0.12, 0.4, trim); side(u - 1.05, 0.5 + (H - 0.8) / 2, 0.34, H - 0.8, 0.34, wall); }
    side(3 * 2.1 + 1.05, 0.5 + (H - 0.8) / 2, 0.34, H - 0.8, 0.34, wall);
    b.box(0, H / 2, h + 0.1, 2.3, H, 0.5, trim); b.box(0, 1.6, h + 0.36, 1.2, 2.4, 0.04, 0x3f2a22); b.box(0, 0.2, h + 0.7, 2.6, 0.4, 0.8, trim); b.box(0, 0.1, h + 1.2, 3, 0.2, 0.6, trim);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(x * (h - 0.3), H + 0.6, z * (h - 0.3), 0.9, 0.7, 0.9, trim); }
    svstSteps(b, H + SVST_LIFT, H);
    const hall = b.build(ctx.mats.solid)!; house.add(hall);
    // (The sloping treads are lit as level ones, so that their shade does not give the slope away.)
    const N = hall.geometry.getAttribute("normal"); for (let v = 0; v < N.count; v++) if (N.getY(v) > 0.9) N.setXYZ(v, 0, 1, 0);
    // The walkers are one instanced model, and their shoes and legs an instanced box.
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), people = new THREE.InstancedMesh(svstWalker(), mat, walkers), legs = new THREE.InstancedMesh(svstLeg(), mat, walkers * 4);
    people.frustumCulled = legs.frustumCulled = false; house.add(people, legs);
    const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), long = E.front - E.rear, half = (E.front + E.rear) / 2;
    const under = new Batch(); under.boxTop(half - 0.5, 0.03, 1.1, long, 0.02, 3.4, 0x34363a); truck.root.add(under.build(ctx.mats.solid)!); truck.root.rotation.y = Math.PI; root.add(truck.root);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), foot = new THREE.Vector3(), hip = new THREE.Vector3(), tip = new THREE.Quaternion(), across = new THREE.Vector3(0, 0, 1);
    const shoe = new THREE.Color(0x1c1a1a), robe = [0x4a3a30, 0x3a3f4a, 0x5a4a38, 0x42382f].map((x) => new THREE.Color(x)), top = H + SVST_LIFT; let told = false;
    // How a shoe lies at footfall m: level on a landing, and with the tread's slope on a step.
    const cell = (m: number) => (m + 0.5) / SVST_PACES, step = (m: number) => Math.floor(cell(m)), pitch = (m: number) => step(m) % SVST_N ? -Math.atan(SVST_FALL / SVST_DEEP) : 0;
    const walk = (time: number) => {
      for (let n = 0; n < walkers; n++) {
        const beat = (n * SVST_ALL / walkers + time * 0.8) * SVST_PACES, a = svstSpot(beat / SVST_PACES, 0), tone = robe[n % 4];
        // (The body is over a foot at the middle of its stance, and goes up or down to the next between.)
        const m0 = Math.floor(beat - 0.6), y0 = svstSpot(cell(m0), 0).y, y = top + y0 + (svstSpot(cell(m0 + 1), 0).y - y0) * svstEase((beat - 0.6 - m0 - 0.15) / 0.7);
        M.compose(P.set(a.x, y, a.z), Q.setFromAxisAngle(Y, a.yaw), S.setScalar(1)); svstOf(people, n, M, tone);
        svstFeet(beat).forEach(({ from, swing }, j) => {
          const side = j ? 0.1 : -0.1, p1 = svstSpot(cell(from), side), p2 = svstSpot(cell(from + 2), side), h = svstSwing(swing), turn = ((p2.yaw - p1.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, [long, tall, wide] = SVST_SHOE;
          foot.set(p1.x + (p2.x - p1.x) * h.on, top + p1.y + (p2.y - p1.y) * (p2.y > p1.y ? h.up : h.on) + h.lift * (step(from + 2) > step(from) ? 1.8 : 1), p1.z + (p2.z - p1.z) * h.on);
          M.compose(foot, Q.setFromAxisAngle(Y, p1.yaw + turn * h.on).multiply(tip.setFromAxisAngle(across, pitch(from) * (1 - h.up) + pitch(from + 2) * svstEase(swing * 4 - 3))), S.set(long, tall, wide)); svstOf(legs, n * 4 + j, M, shoe);
          // (The leg runs from the shoe up under the hem.)
          foot.y += tall * 0.8; hip.set(a.x + Math.sin(a.yaw) * side, y + SVST_HEM + 0.12, a.z + Math.cos(a.yaw) * side).sub(foot); const len = hip.length();
          M.compose(foot, Q.setFromUnitVectors(Y, hip.divideScalar(len)), S.set(0.1, len, 0.1)); svstOf(legs, n * 4 + 2 + j, M, tone);
        });
      }
      for (const o of [people, legs]) { o.instanceMatrix.needsUpdate = true; o.instanceColor!.needsUpdate = true; }
    };
    return {
      root, focus: new THREE.Vector3(mid.x, mid.y + H, mid.z), size: 14, ground: false, sky: 0xb9cbd6,
      frame(time) {
        kit.paintLiveries(); walk(time);
        if (!told && time > 0.5) { told = true; const n = (o: THREE.Mesh) => o.geometry.getAttribute("position").count / 3, i = ctx.renderer.info; ctx.sys.log(`svst: building and stair ${n(hall)} walkers ${n(people) * walkers + n(legs) * walkers * 4} street ${n(st)}; view draws ${i.render.calls} triangles ${i.render.triangles} programs ${i.programs?.length}`); }
      },
      camera(cam, shot, time) {
        const v = shot.params, way = v.cam ?? "fixed", drive = way === "follow" || way === "high", speed = 11, from = num(v, "from", 62), x = drive ? from - speed * time : way === "fixed" && p.still !== "1" ? 5 - 5 * time : -12;
        truck.root.position.set(x + half, 0, -2.4); truck.update(1 / 30, way === "orbit" || p.still === "1" ? 0 : drive ? speed : 7);
        cam.up.set(0, 1, 0);
        if (way === "follow") { cam.position.set(x + 8 + long / 2, 4, -2.4 + 1.4); cam.lookAt(x - 3, 1.6, -2.4); if (!v.fov) cam.fov = 34; cam.rotateX(Math.atan(0.12 * Math.tan(17 * Math.PI / 180))); }
        else if (way === "high") { cam.position.set(x + num(v, "back", 11) + long / 2, num(v, "up", 13), 1.1); cam.lookAt(x - 5, 0.8, -2.4); if (!v.fov) cam.fov = 36; cam.rotateX(Math.atan(0.2 * Math.tan(18 * Math.PI / 180))); }
        else {
          const arc = num(v, "arc", 360), az = (num(v, "yaw", 48) + (way === "orbit" ? arc * time / shot.secs : 0)) * Math.PI / 180, el = num(v, "el", 33) * Math.PI / 180, d = num(v, "dist", 27);
          cam.position.set(mid.x + Math.sin(az) * Math.cos(el) * d, mid.y + H + Math.sin(el) * d, mid.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(mid.x, mid.y + num(v, "aim", 4.2), mid.z + num(v, "side", way === "orbit" ? 0 : 4)); if (!v.fov) cam.fov = 32;
        }
        return true;
      },
    };
  },
};
export const SUBJECTS_SURREAL_STAIR: Record<string, Subject> = { surrealstair: svstStair };
