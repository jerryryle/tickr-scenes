// Billboard ambushes (docs/long-day-cities.md, "Its ambushes"): in a flown town a rocket billboard cuts
// in front of the ship, the ship shoots it with its one big laser, and it flies through what is left.
//
// Where a leg has one is settled as its route is made (ambush-plan.ts). The clock of an ambush is how far the ship
// has come along its route from where it began, at the speed a ship flies a straight at, so all that is drawn here
// (Ambushes) is a function of the ship's place and nothing is carried from frame to frame. It is drawn in the street's frame: x along the way the ship goes from
// the middle of the junction whose side street the billboard comes out of, y up from the height the ship flies
// at, z to the right of the street's middle.
//
// AmbStage, which skirmish.ts uses too, draws the billboard (AmbSign), one mesh of lumps for its flames, the fireball, the smoke and the sparks, and one
// mesh of light for the beam, the flash and the ring. The laser is the ship's own (ship-laser.ts), which it works.
import * as THREE from "three@0.187.0";
import type { FlownTown, Hull } from "../flight.ts";
import type { CityGraph } from "../citygraph.ts";
import { CITY_HI, CITY_LO } from "../citylimits.ts";
import { BLOCK } from "../grid.ts";
import type { Path, Pose } from "../route.ts";
import type { Truck } from "../truck.ts";
import { hash3, mulberry32 } from "../rng.ts";
import { AMB_LEAD, AMB_V, ambRise } from "./ambush-plan.ts";
import type { AmbushKind, AmbushPlan } from "./ambush-plan.ts";
import { Batch, markInstances } from "../geom.ts";
import { PO_LOOK } from "./scifi-palette.ts";
import { scifiAdvertNames, scifiAdvertTexture } from "./scifi-signs.ts";

// ---- its beats ---------------------------------------------------------------------------------
const amb01 = (x: number) => Math.min(1, Math.max(0, x));
export const ambEase = (x: number, a: number, b: number) => { const u = amb01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const ambMix = (a: number, b: number, u: number) => a + (b - a) * u;
// A knock at 0 that rings at `w` radians a second and dies away at `d`.
const ambRing = (t: number, w: number, d: number) => (t > 0 ? Math.sin(w * t) * Math.exp(-d * t) : 0);
// From 0 at 0 to 1, past it and back.
export const ambPop = (t: number, w = 13, d = 6) => (t > 0 ? 1 - Math.cos(w * t) * Math.exp(-d * t) : 0);

const AMB_AHEAD = 23;      // m: how far ahead of the ship's rear axle the billboard holds
// The seconds of each beat. `gun` the laser starts up, `take` the billboard sees it, `fire` the beam and the
// blast at once, `again` the second billboard's, `away` it flies off, `fold` the laser goes back down, `cut` the
// shot from ahead, `end` the last frame.
export interface AmbBeats { gun: number; take: number; fire: number; again: number; away: number; fold: number; cut: number; end: number }
const AMB_NO = 1e9;
export const AMB_BEATS: Record<AmbushKind, AmbBeats> = {
  shot: { gun: 1.8, take: 2.35, fire: 2.95, again: AMB_NO, away: AMB_NO, fold: 4.5, cut: 4.05, end: 5.72 },
  sorry: { gun: 1.65, take: 2.15, fire: 3.45, again: AMB_NO, away: AMB_NO, fold: 5.0, cut: 4.55, end: 6.22 },
  nested: { gun: 1.8, take: 2.35, fire: 2.95, again: 4.55, away: AMB_NO, fold: 5.2, cut: AMB_NO, end: 5.7 },
  leaves: { gun: 1.65, take: 2.3, fire: AMB_NO, again: AMB_NO, away: 3.35, fold: 4.75, cut: AMB_NO, end: 5.15 },
  other: { gun: 1.9, take: 2.6, fire: 2.75, again: AMB_NO, away: AMB_NO, fold: 4.35, cut: AMB_NO, end: 4.95 },
};
const AMB_SMALL = 0.55;    // the second billboard's size
const AMB_GUN_RISE = 0.8;      // s: the laser's way up
const AMB_SIGN_W = 12, AMB_SIGN_H = 6.75;   // m: a billboard's picture, with the frame that is printed round it

export interface AmbPose { x: number; y: number; z: number; yaw: number; roll: number; lean: number; tall: number; size: number; push: number }
const ambPose = (): AmbPose => ({ x: 0, y: 0, z: 0, yaw: 0, roll: 0, lean: 0, tall: 1, size: 1, push: 0 });
// Where the ship is t seconds in, along the street.
export const ambShip = (t: number) => t * AMB_V - AMB_LEAD;
// How a billboard stands t seconds in: the first, or the small `second` one. It leans towards the ship with `lean`,
// and `push` is how hard its rockets work.
export function ambSign(p: AmbushPlan, t: number, second: boolean, out: AmbPose): AmbPose {
  ambSignLevel(p, t, second, out);
  if (!p.drop) out.y += ambRise(p, out.x);   // (it keeps to the ship's way where that climbs or dives, but on the way in it stays under the ring over the junction)
  return out;
}
function ambSignLevel(p: AmbushPlan, t: number, second: boolean, out: AmbPose) {
  const B = AMB_BEATS[p.kind], k = p.side, C = Math.min(p.lat, 9 - AMB_SIGN_W / 2), ship = ambShip(t);
  if (second) {   // (It was behind the first all along, and slides out of the smoke to be looked at.)
    const q = t - B.fire, up = ambPop(q - 0.35, 9, 4), sees = ambEase(t, B.again - 0.45, B.again - 0.38);
    out.size = AMB_SMALL; out.x = ship + ambMix(AMB_AHEAD, 17, ambEase(q, 0.3, 0.8)) + 1.5 * ambEase(t, B.again - 0.3, B.again - 0.1); out.y = 3.6 + 2.4 * up + 0.12 * Math.sin(9 * t); out.z = C - 2.6;
    out.yaw = 0.25 * ambRing(q - 0.4, 11, 2.5); out.roll = 0.16 * Math.sin(5.2 * t); out.lean = 0.12; out.tall = 1 + 0.2 * ambRing(q - 0.35, 14, 4) + 0.12 * sees;
    out.push = 0.6;
    return;
  }
  // In: fast and leaning over, out of the side street, then hard on the brakes, past its place and back.
  const u = amb01(t / 0.72), far = (1 - u) ** 1.75, brake = t - 0.6, held = ambEase(t, 0.3, 1.0);
  out.size = 1;
  out.x = ambMix(0, ship + AMB_AHEAD - 3.4 * ambRing(t - 0.85, 5.5, 3.2), held);
  out.z = C + k * (42 * far - 2.0 * ambRing(brake, 8, 4.2));
  out.y = 4.3 + 0.9 * far - 0.5 * ambRing(brake, 9, 3);
  if (p.drop) { out.z -= k * 42 * far; out.y += p.drop * 30 * far; }
  out.yaw = -k * (1.15 * (1 - ambEase(t, 0.42, 0.78)) - 0.35 * ambRing(t - 0.72, 10, 3.4));
  out.roll = k * (0.42 * (1 - ambEase(t, 0.45, 0.72)) - 0.3 * ambRing(t - 0.62, 9.5, 3));
  out.tall = 1 - 0.16 * ambEase(t, 0, 0.1) * (1 - ambEase(t, 0.5, 0.64)) + 0.17 * ambRing(t - 0.62, 13, 4);
  out.push = 1 - 0.55 * ambEase(t, 0.75, 1.1) + 0.8 * Math.max(0, ambRing(brake, 6, 3));
  // It leans in close, and hops twice to be noticed.
  const close = ambEase(t, 1.2, 1.5) * (1 - ambEase(t, B.take, B.take + 0.07)), hop = (at: number) => { const v = (t - at) / 0.26; return v > 0 && v < 1 ? 4 * v * (1 - v) : 0; };
  const hops = hop(1.42) + hop(1.72);
  out.x -= 3.6 * close; out.lean = 0.2 * close - 0.1 * ambRing(t - 0.8, 7, 3); out.roll += 0.1 * close * Math.sin(10.5 * (t - 1.3)); out.yaw += 0.09 * close * Math.sin(5.2 * (t - 1.2));
  out.y += 0.85 * hops; out.tall += 0.08 * hops - 0.07 * close * (1 - Math.min(1, hops)) * ambEase(t, 1.38, 1.42);
  // It sees the laser: up on its toes, back out of reach, then small and trembling.
  const see = t - B.take;
  if (see > 0) {
    const jump = Math.exp(-((see - 0.13) ** 2) / 0.006), small = ambEase(see, 0.2, 0.34);
    out.x += 2.6 * ambPop(see, 12, 7); out.y += 1.5 * jump - 0.35 * small; out.tall += 0.2 * jump - 0.13 * small; out.lean -= 0.2 * ambPop(see, 13, 6) * (1 - 0.4 * small);
    out.z += 0.1 * small * Math.sin(88 * t); out.roll += 0.02 * small * Math.sin(71 * t); out.push += 0.5 * jump;
  }
  if (p.kind === "sorry") out.yaw += -k * 2 * Math.PI * ambTurn(p, t);
  if (p.kind === "leaves") {
    // It looks to one side and the other, dips politely, and goes straight up.
    const side = ambEase(see, 0.35, 0.45) - 2 * ambEase(see, 0.58, 0.68) + ambEase(see, 0.78, 0.86), q = t - B.away;
    const dip = ambEase(q, -0.3, -0.1) * (1 - ambEase(q, 0, 0.1));
    out.yaw += 0.55 * side; out.lean += 0.35 * dip; out.y -= 1.2 * dip; out.tall -= 0.2 * dip;
    if (q > 0) { out.y += 62 * q * q; out.x += 26 * q * q; out.z -= 9 * q * q; out.tall += 0.3 * ambEase(q, 0, 0.12); out.lean -= 0.35 * ambEase(q, 0, 0.4); out.push = 2.2; }
  }
  // (Its guidance never sits quite still.)
  const n = held * (1 - ambEase(see, 0, 0.1));
  out.y += n * (0.1 * Math.sin(6.1 * t) + 0.05 * Math.sin(13.7 * t)); out.z += n * 0.09 * Math.sin(7.9 * t + 1); out.roll += n * 0.018 * Math.sin(11.3 * t);
}
// In the variation that says sorry, how much (0 to 1) of a whole turn it has made. Its picture is changed while its back is to the ship.
const ambTurn = (p: AmbushPlan, t: number) => (p.kind === "sorry" ? ambPop(t - AMB_BEATS.sorry.take - 0.42, 8, 8) : 0);

// ---- the billboard -----------------------------------------------------------------------------
// It is drawn in its own frame: its picture faces -x, y is up and z to a reader's right.
const AMB_SIGN_ROCKET_Z = 4.1;
const AMB_DARK = PO_LOOK.dark, AMB_BODY = PO_LOOK.c.iron, AMB_PALE = PO_LOOK.c.white, AMB_RED = 0xff2a48, AMB_LAMP = 0xffb03a;
type AmbRole = "" | "flap";

// A mesh of parts, whose points are worked out afresh for a part that has moved.
interface AmbPart { at: number; n: number; c: THREE.Vector3; pos: Float32Array; nrm: Float32Array; shown: THREE.Matrix4; role: AmbRole; side: number; big: number }
class PartMesh {
  readonly mesh: THREE.Mesh;
  readonly parts: AmbPart[] = [];
  private pos: number[] = []; private nrm: number[] = []; private col: number[] = []; private base!: Float32Array; private burnt = 0;
  constructor(material: THREE.Material) { this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; }
  // `big` is how much of a piece it makes, from a scrap (0) to a slab (1).
  add(draw: (b: Batch) => void, side = 0, big = 0, role: AmbRole = "") {
    const b = new Batch(); draw(b);
    const m = b.take(), lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = new THREE.Vector3(-1e9, -1e9, -1e9), v = new THREE.Vector3(), at = this.pos.length / 3;
    for (let i = 0; i < m.count; i++) { v.fromArray(m.pos, i * 3); lo.min(v); hi.max(v); }
    const c = lo.add(hi).multiplyScalar(0.5), local = m.pos.slice();
    for (let i = 0; i < m.count; i++) { local[i * 3] -= c.x; local[i * 3 + 1] -= c.y; local[i * 3 + 2] -= c.z; }
    for (let i = 0; i < m.count * 3; i++) { this.pos.push(m.pos[i]); this.nrm.push(m.nrm[i]); this.col.push(m.col[i]); }
    this.parts.push({ at, n: m.count, c, pos: local, nrm: m.nrm, shown: new THREE.Matrix4().makeTranslation(c.x, c.y, c.z), role, side, big });
  }
  done(uv: boolean) {
    const g = this.mesh.geometry, put = (name: string, a: ArrayLike<number>, n: number) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), n));
    put("position", this.pos, 3); put("normal", this.nrm, 3); put("color", this.col, 3);
    if (uv) { const n = this.pos.length / 3, U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const u = this.pos[i * 3 + 2] / AMB_SIGN_W; U[i * 2] = 0.5 + (this.nrm[i * 3] > 0.9 ? -u : u); U[i * 2 + 1] = this.pos[i * 3 + 1] / AMB_SIGN_H + 0.5; } put("uv", U, 2); }
    this.base = new Float32Array(this.col); this.pos = this.nrm = this.col = [];
    return this;
  }
  // Put part i where m has its middle.
  put(i: number, m: THREE.Matrix4) {
    const p = this.parts[i];
    if (p.shown.equals(m)) return;
    p.shown.copy(m);
    const g = this.mesh.geometry, P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, e = m.elements, A = P.array as Float32Array, B = N.array as Float32Array;
    for (let k = 0, o = p.at * 3; k < p.n * 3; k += 3, o += 3) {
      const x = p.pos[k], y = p.pos[k + 1], z = p.pos[k + 2], a = p.nrm[k], b = p.nrm[k + 1], c = p.nrm[k + 2];
      A[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; A[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; A[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      B[o] = e[0] * a + e[4] * b + e[8] * c; B[o + 1] = e[1] * a + e[5] * b + e[9] * c; B[o + 2] = e[2] * a + e[6] * b + e[10] * c;
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  // Blacken it: k 0 as it was painted, 1 as burnt as it gets.
  burn(k: number) {
    if (k === this.burnt) return;
    this.burnt = k;
    const C = this.mesh.geometry.attributes.color as THREE.BufferAttribute, A = C.array as Float32Array;
    this.parts.forEach((p, i) => { const d = 1 - k * (0.12 + 0.35 * hash3(i, 1, 0, 7)); for (let q = p.at * 3; q < (p.at + p.n) * 3; q += 3) { A[q] = this.base[q] * d; A[q + 1] = this.base[q + 1] * d * (1 - 0.25 * k); A[q + 2] = this.base[q + 2] * d * (1 - 0.35 * k); } });
    C.needsUpdate = true;
  }
}

// A billboard: its picture in shards, the same on both sides, and what carries it.
class AmbSign {
  readonly face: PartMesh; readonly gear: PartMesh;
  constructor(readonly paint: THREE.MeshLambertMaterial, metal: THREE.Material) {
    // The picture, torn along crooked lines: 5 by 2 shards, each a slab.
    const R = mulberry32(0x57a4), NX = 5, NY = 2, T = 0.24, X: number[][] = [], Y: number[][] = [], face = this.face = new PartMesh(paint);
    const torn = (i: number, n: number) => (i + (i % n ? (R() - 0.5) * 0.62 : 0)) / n - 0.5;
    for (let j = 0; j <= NY; j++) { X.push([]); Y.push([]); for (let i = 0; i <= NX; i++) { X[j].push(AMB_SIGN_W * torn(i, NX)); Y[j].push(AMB_SIGN_H * torn(j, NY)); } }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) face.add((b) => {
      const q = [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]].map(([r, s]) => [Y[r][s], X[r][s]]), my = (q[0][0] + q[2][0]) / 2, mz = (q[0][1] + q[2][1]) / 2;
      const tri = (P: [number, number][], n: [number, number, number]) => { const [a, d, e] = P.map(([x, k]) => [x, q[k][0], q[k][1]]); b.tri(a[0], a[1], a[2], d[0], d[1], d[2], e[0], e[1], e[2], 0xffffff, n); };
      for (const [k, l, m] of [[0, 1, 2], [0, 2, 3]]) { tri([[0, k], [0, l], [0, m]], [-1, 0, 0]); tri([[T, k], [T, l], [T, m]], [1, 0, 0]); }
      for (let k = 0; k < 4; k++) {
        const l = (k + 1) % 4, n: [number, number, number] = [0, q[l][1] - q[k][1], q[k][0] - q[l][0]];
        if ((q[k][0] - my) * n[1] + (q[k][1] - mz) * n[2] < 0) { n[1] *= -1; n[2] *= -1; }
        tri([[0, k], [0, l], [T, l]], n); tri([[0, k], [T, l], [T, k]], n);
      }
    }, i < NX / 2 ? -1 : 1, 1);
    face.done(true);
    const gear = this.gear = new PartMesh(metal);
    for (const s of [-1, 1]) {
      // A thruster pod on its back, with a mast on top and a wide nozzle, and half of the dark frame round the picture.
      const z = s * AMB_SIGN_ROCKET_Z, x = 1.05, W = AMB_SIGN_W / 2 + 0.06, H = AMB_SIGN_H / 2 + 0.06, CUT = 0.62;
      gear.add((b) => {
        b.cyl(x, 0.2, z, 0.72, 6.4, AMB_BODY, 8); for (const [y, c] of [[-2.5, AMB_PALE], [2.6, AMB_PALE], [2.1, AMB_LAMP]] as const) b.cyl(x, y, z, 0.78, 0.34, c, 8); for (const y of [-1.7, 1.2]) b.box(0.42, y, z, 0.4, 0.7, 2.2, AMB_DARK);
        for (const [y, w] of [[H, W - CUT], [-H, W]]) b.box(0.14, y, s * w / 2, 0.44, 0.24, w, AMB_DARK);
        b.box(0.14, -CUT / 2, s * W, 0.44, 2 * H - CUT, 0.24, AMB_DARK); b.boxR(0.14, H - CUT / 2, s * (W - CUT / 2), 0.44, 0.24, CUT * Math.SQRT2 + 0.12, AMB_DARK, s * Math.PI / 4, 0, 0);
      }, s, 0.9);
      gear.add((b) => { b.cyl(x, 3.65, z, 0.5, 0.5, AMB_DARK, 8); b.box(x, 4.4, z, 0.16, 1.2, 0.16, AMB_PALE); b.box(x, 5.12, z, 0.36, 0.36, 0.36, AMB_RED); }, s, 0.6);
      gear.add((b) => { b.cyl(x, -3.35, z, 0.5, 0.7, AMB_DARK, 8); b.cyl(x, -3.85, z, 0.86, 0.4, AMB_BODY, 8); b.cyl(x, -4.13, z, 0.86, 0.24, AMB_LAMP, 8); }, s, 0.6);
      // (A fin on each side, which steers it.)
      gear.add((b) => { b.box(0.35, 0.1, s * (AMB_SIGN_W / 2 + 0.5), 0.16, 2.0, 1.1, AMB_BODY); b.box(0.24, 0.1, s * (AMB_SIGN_W / 2 + 0.85), 0.1, 2.0, 0.3, AMB_RED); }, s, 0.5, "flap");
    }
    gear.done(false);
  }
  get shown() { return this.face.mesh.visible; }
  set shown(on: boolean) { this.face.mesh.visible = this.gear.mesh.visible = on; }
  picture(name: string) { this.paint.map = this.paint.emissiveMap = scifiAdvertTexture(name); }
}

// ---- lumps: flames, fireball, smoke and sparks -------------------------------------------------
// Each is a disc that faces the camera, drawn as a cartoon's is: a dark rim below, its own colour, and a light patch above.
const AMB_LUMPS = 420;
class AmbLumps {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private right = new THREE.Vector3(); private up = new THREE.Vector3(); private back = new THREE.Vector3();
  private x = new THREE.Vector3(); private y = new THREE.Vector3(); private m = new THREE.Matrix4();
  constructor() {
    const pos: number[] = [], col: number[] = [];
    const disc = (cx: number, cy: number, z: number, rad: number, n: number, tone: number[]) => {
      const at = (k: number) => { const a = 2 * Math.PI * k / n, q = rad * (1 + 0.035 * Math.sin(3 * a + 1) + 0.03 * Math.sin(5 * a)); return [cx + q * Math.cos(a), cy + q * Math.sin(a), z]; };
      for (let k = 0; k < n; k++) { pos.push(cx, cy, z, ...at(k), ...at(k + 1)); for (let v = 0; v < 3; v++) col.push(...tone); }
    };
    disc(0, 0, 0, 1, 20, [0.86, 0.56, 0.44]); disc(-0.03, 0.09, 0.02, 0.88, 18, [1, 1, 1]); disc(-0.2, 0.34, 0.04, 0.45, 12, [1.12, 1.16, 1.22]);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), AMB_LUMPS);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  // `view`: the camera's place, in the ambush's frame.
  start(view: THREE.Matrix4) { this.n = 0; view.extractBasis(this.right, this.up, this.back); for (const a of [this.right, this.up, this.back]) a.normalize(); }   // (the frame may be a scaled one)
  // A lump of radius r. Given a way to point, it is `l` long to each side along it.
  add(x: number, y: number, z: number, r: number, c: THREE.Color, l = 0, ax = 0, ay = 0, az = 0) {
    if (this.n >= AMB_LUMPS || r <= 0.02) return;
    const u = l ? ax * this.right.x + ay * this.right.y + az * this.right.z : 0, v = l ? ax * this.up.x + ay * this.up.y + az * this.up.z : 1, d = Math.hypot(u, v) || 1;
    // (Every other one is mirrored, so that they do not look alike.)
    const flip = this.n % 2 ? -r : r, tall = l ? r + (l - r) * Math.min(1, d) : r;
    this.x.copy(this.right).multiplyScalar(v / d).addScaledVector(this.up, -u / d).multiplyScalar(flip);
    this.y.copy(this.up).multiplyScalar(v / d).addScaledVector(this.right, u / d).multiplyScalar(tall);
    this.mesh.setMatrixAt(this.n, this.m.makeBasis(this.x, this.y, this.back).setPosition(x, y, z)); this.mesh.setColorAt(this.n++, c);
  }
  done() { this.mesh.count = this.n; markInstances(this.mesh); }
}

// ---- the polite ones ---------------------------------------------------------------------------
// Billboards that hover about town as street furniture, one over the middle of some of its streets. They turn to
// the ship as it passes, bob, and rise out of its way. Where they are is a function of the town alone.
const POLITE = { apart: 260, sees: 175, most: 2, clear: 11 };   // how far apart (m) they are at least, how near one is drawn, how many at once, and how far over the ship it rises
export interface PoliteSpot { x: number; z: number; y: number; seed: number }
export function politeSpots(G: CityGraph, F: FlownTown): PoliteSpot[] {
  const out: PoliteSpot[] = [];
  for (const st of [...G.streets].sort((a, b) => hash3(a.id, 1, 0, 0x9011) - hash3(b.id, 1, 0, 0x9011))) {
    if (!st.inCity || st.k || st.len < 50) continue;
    // (Between two decks' heights, clear of the lanes' traffic and of the tubes, with room to rise.)
    const y = [11, 24, -20][Math.floor(3 * hash3(st.id, 2, 0, 0x9011))], a = st.len * (0.42 + 0.16 * hash3(st.id, 3, 0, 0x9011)), n = G.nodes[st.n1], u = a / st.len;
    if (F.hanging.some((H) => H.street === st.id && H.a1 > a - 9 && H.a0 < a + 9 && H.y1 > y - 7 && H.y0 < y + 22)) continue;
    const x = st.x0 + (n.x - st.x0) * u, z = st.z0 + (n.z - st.z0) * u;
    if (out.some((s) => Math.hypot(s.x - x, s.z - z) < POLITE.apart)) continue;
    out.push({ x, z, y: F.lanes + y, seed: Math.floor(hash3(st.id, 4, 0, 0x9011) * 1e6) });
  }
  return out;
}
// The ones drawn with the ship at (x, z), and how big each is (0 to 1). It grows as the ship comes, and with how much
// nearer it is than the next one after those drawn, so one gives way to another at no size. All are gone as it
// crosses the town's edge, past which none is drawn. `calm` is ambCalm.
export function politeShown(spots: PoliteSpot[], x: number, z: number, calm: number): { s: PoliteSpot; d: number; size: number }[] {
  const near = spots.map((s) => ({ s, d: Math.hypot(s.x - x, s.z - z), size: 0 })).sort((a, b) => a.d - b.d), next = near[POLITE.most]?.d ?? Infinity;
  const edge = ambEase(Math.min(x - CITY_LO * BLOCK, z - CITY_LO * BLOCK, (CITY_HI + 1) * BLOCK - x, (CITY_HI + 1) * BLOCK - z), 2, 40);
  for (const q of near) q.size = calm * edge * ambEase(-q.d, -POLITE.sees, 25 - POLITE.sees) * ambEase(next - q.d, 0, 30);
  return near.slice(0, POLITE.most).filter((q) => q.size > 0.01);
}
// How far an ambush `p` on the ship's route leaves them alone, with the ship `s` metres along it: they shrink away over the last
// metres before it, and are back soon after.
export const ambCalm = (p: AmbushPlan | null, s: number) => p ? Math.max(1 - ambEase(s, p.s0 - 35, p.s0 - 5), ambEase(s - p.s0 - AMB_BEATS[p.kind].end * AMB_V, 2, 27)) : 1;

// ---- light: the beam, the flash and the ring ---------------------------------
const AMB_GLOW_VERTS = 1500;
class AmbGlow {
  readonly mesh: THREE.Mesh;
  private pos = new Float32Array(AMB_GLOW_VERTS * 3); private col = new Float32Array(AMB_GLOW_VERTS * 4); private n = 0;
  readonly eye = new THREE.Vector3();   // the camera, in the ambush's frame
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(this.col, 4));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false;
  }
  start() { this.n = 0; }
  private tri(c: THREE.Color, ...at: [THREE.Vector3, number][]) {
    if (this.n + 3 > AMB_GLOW_VERTS) return;
    for (const [p, a] of at) { const i = this.n++; p.toArray(this.pos, i * 3); c.toArray(this.col, i * 4); this.col[i * 4 + 3] = a; }
  }
  // A ribbon from p to q, r0 and r1 either side of the line between them, turned to the camera, `a` solid along its middle and `edge` at its sides.
  beam(p: THREE.Vector3, q: THREE.Vector3, r0: number, r1: number, c: THREE.Color, a: number, edge: number) {
    const s = new THREE.Vector3().subVectors(q, p).cross(new THREE.Vector3().subVectors(this.eye, p)).normalize();
    for (const k of [-1, 1]) { const C = q.clone().addScaledVector(s, k * r1), D = p.clone().addScaledVector(s, k * r0); this.tri(c, [p, a], [q, a], [C, edge]); this.tri(c, [p, a], [C, edge], [D, edge]); }
  }
  // A star at p that faces the camera, a in its middle and `edge` at its rim, whose radius goes from r out to
  // `points` times that and back `n` times round.
  disc(p: THREE.Vector3, r: number, c: THREE.Color, a: number, edge: number, n = 12, points = 1, turn = 0) {
    const f = new THREE.Vector3().subVectors(this.eye, p).normalize(), x = new THREE.Vector3(0, 1, 0).cross(f).normalize(), y = new THREE.Vector3().crossVectors(f, x);
    const at = (i: number) => { const t = turn + Math.PI * i / n, k = r * (i % 2 ? 1 : points * (points > 1 ? 0.75 + 0.25 * Math.sin((i % (2 * n)) * 7.3) : 1)); return p.clone().addScaledVector(x, Math.cos(t) * k).addScaledVector(y, Math.sin(t) * k); };
    for (let i = 0; i < 2 * n; i++) this.tri(c, [p, a], [at(i), edge], [at(i + 1), edge]);
  }
  // A ring round p from radius r0 to r1, tilted from level by `tilt` towards the way the ship comes from, clear at its inner side.
  ring(p: THREE.Vector3, r0: number, r1: number, tilt: number, c: THREE.Color, a: number) {
    const N = 40, at = (i: number, r: number) => { const t = 2 * Math.PI * i / N; return new THREE.Vector3(p.x + r * Math.cos(t) * Math.cos(tilt), p.y + r * Math.cos(t) * Math.sin(tilt), p.z + r * Math.sin(t)); };
    for (let i = 0; i < N; i++) { const A = at(i, r0), C = at(i + 1, r1); this.tri(c, [A, 0], [at(i + 1, r0), 0], [C, a]); this.tri(c, [A, 0], [C, a], [at(i, r1), a]); }
  }
  done() { const g = this.mesh.geometry; this.mesh.visible = this.n > 0; g.setDrawRange(0, this.n); if (this.n) g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; }
}

// The other ship: a stubby courier.
function ambCourier(b: Batch) {
  b.pod("ambCourier", [[0, 0], [0.12, 0.55], [0.35, 0.95], [0.7, 1], [0.92, 0.8], [1, 0.55]], 0, 1.6, 0, 8.4, 3.2, 3.0, PO_LOOK.hulls[0], 14);
  b.box(1.9, 2.25, 0, 1.5, 0.9, 1.9, AMB_DARK); b.box(-0.4, 1.0, 0, 5.4, 0.5, 3.1, AMB_BODY);
  for (const s of [-1, 1]) { b.box(-1.2, 1.3, s * 2.3, 1.7, 0.18, 1.9, AMB_BODY); b.cyl(-1.4, 1.35, s * 3.2, 0.5, 2.7, AMB_DARK, 10, 0, Math.PI / 2); b.cyl(-0.5, 1.35, s * 3.2, 0.53, 0.3, AMB_LAMP, 10, 0, Math.PI / 2); }
  b.cyl(1.4, 3.6, 0, 0.36, 2.6, AMB_DARK, 10, 0, Math.PI / 2); for (const x of [1.5, 2.0]) b.cyl(x, 3.6, 0, 0.4, 0.2, PO_LOOK.neonB, 10, 0, Math.PI / 2); b.cyl(0.6, 3.1, 0, 0.3, 0.9, AMB_PALE, 8);
}

// ---- the whole of it ---------------------------------------------------------------------------
const AMB_DRAG = 1.6, AMB_FALL = 8.5;    // how a piece slows (a second) and half how fast it gathers its fall (m/s^2)
interface AmbShard { part: AmbPart; v: THREE.Vector3; to: number; ax: THREE.Vector3; w: number; hot: boolean; drag: number }
interface AmbBall { d: THREE.Vector3; r: number; s: number; late: number; life: number; dark: number }
const AMB_HEAT = [[0, 0xfffdf0], [0.13, 0xffe25a], [0.3, 0xffa41f], [0.48, 0xf2541b], [0.63, 0xa52a1c], [0.76, 0x4d2c33]].map(([t, c]) => [t, new THREE.Color(c)] as [number, THREE.Color]);
const AMB_FLAME = 0xff8a1f;
const AMB_BALLS = 170;

// What draws an ambush, in the frame of `root`: `n` billboards, their pieces, and the lumps and the light.
export class AmbStage {
  protected root = new THREE.Group();
  protected metal = new THREE.MeshLambertMaterial({ vertexColors: true });
  protected signs: AmbSign[]; protected lumps = new AmbLumps(); protected glow = new AmbGlow();
  protected night = 0;
  protected sp = ambPose(); private late = ambPose();
  private shards: AmbShard[][] = []; private balls: AmbBall[] = [];
  protected m = new THREE.Matrix4(); private m2 = new THREE.Matrix4(); private board = new THREE.Matrix4(); protected c = new THREE.Color(); private c2 = new THREE.Color();
  protected v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private q = new THREE.Quaternion(); protected hit = new THREE.Vector3();
  constructor(scene: THREE.Scene, n: number) {
    this.signs = Array.from({ length: n }, () => new AmbSign(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5 }), this.metal));
    this.root.add(...this.signs.flatMap((s) => [s.face.mesh, s.gear.mesh]), this.lumps.mesh, this.glow.mesh); this.root.visible = false;
    scene.add(this.root);
  }
  // Starts a frame, with the root where it is to be. Answers the way into its frame. (A billboard lights its own picture a little by day too.)
  protected begin(cam: THREE.Camera, night: number): THREE.Matrix4 {
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    this.night = night; for (const s of this.signs) s.paint.emissive.setScalar(0.2 + 0.7 * night);
    this.glow.eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv);
    this.lumps.start(this.m.multiplyMatrices(inv, cam.matrixWorld)); this.glow.start();
    return inv;
  }
  // What each piece and each ball of the fireball does, from the ambush's seed.
  protected throwDice(seed: number, lat?: number) {
    const R = mulberry32(seed), r = (a: number, b: number) => a + (b - a) * R(), one = this.signs[0];
    this.shards = [one.face, one.gear].map((m) => m.parts.map((s, i) => {
      // (Pieces come to rest over the left of the street, or drop at once on the ship's side of it, so none is in its way or over a walkway.)
      const right = s.c.z > 2.4, up = !right && s.big > 0.3;
      return { part: s, v: new THREE.Vector3(r(-13, 13), up ? r(5, 21) + 1.4 * s.c.y : r(-9, 3), 0), to: right ? r(1.5, 6) : r(-8, 2.4), ax: new THREE.Vector3(r(-1, 1), r(-1, 1), r(-1, 1)).normalize(), w: r(3, 9) * (R() < 0.5 ? -1 : 1), hot: s.big > 0.85 && i % 2 === 0, drag: AMB_DRAG };
    }));
    // (With the ship at `lat`, one large shard goes spinning right past the camera.)
    if (lat !== undefined) Object.assign(this.shards[0][7], { v: new THREE.Vector3(-33, 9.5, 0), to: lat - 8.2, w: 6, drag: 0.25, hot: false });
    this.balls = Array.from({ length: AMB_BALLS }, (_, i) => {
      const y = 1 - 2 * (i + 0.5) / AMB_BALLS, a = i * 2.39996, k = Math.sqrt(1 - y * y), arm = i % 9 === 0, core = i % 4 === 1;
      return { d: new THREE.Vector3(Math.cos(a) * k, y * 0.95 + 0.08, Math.sin(a) * k * 0.86), r: core ? r(1, 5) : arm ? r(10.5, 13) : r(5.8, 9.6), s: core ? r(2.4, 3.6) : arm ? r(0.9, 1.5) : r(1.3, 2.6), late: core ? r(0, 0.03) : r(0, 0.07), life: core ? r(0.75, 0.95) : r(0.8, 1.35), dark: core ? r(0.6, 0.85) : r(0.8, 1.45) };
    });
  }
  protected setBoard(P: AmbPose) {
    const M = this.m;
    this.board.makeRotationY(P.yaw).multiply(M.makeRotationX(P.roll)).multiply(M.makeRotationZ(P.lean)).multiply(M.makeScale(P.size, P.size * P.tall, P.size / Math.sqrt(Math.max(0.3, P.tall))));
    return this.board.setPosition(P.x, P.y, P.z);
  }
  // A billboard whole: its pose, its flaps and its flames.
  protected stand(s: AmbSign, P: AmbPose, t: number) {
    this.setBoard(P);
    for (const part of [s.face, s.gear]) {
      part.burn(0); part.mesh.matrix.copy(this.board); part.mesh.matrixWorldNeedsUpdate = true;
      part.parts.forEach((q, i) => {
        const M = this.m.makeTranslation(q.c.x, q.c.y, q.c.z);
        if (q.role === "flap") M.multiply(this.m2.makeRotationZ(0.5 * Math.sin(17 * t + q.side) + 1.4 * P.roll * q.side));
        part.put(i, M);
      });
    }
    // (Two flames, each a hot core in an outer one, which flicker.)
    const z = P.size, L = this.lumps, down = new THREE.Vector3(0, -1, 0).transformDirection(this.board);
    for (const k of [-1, 1]) {
      const f = P.push * (1 + 0.22 * Math.sin(47 * t + k) + 0.14 * Math.sin(79 * t)) * z, v = this.v.set(1.05, -4.3, k * AMB_SIGN_ROCKET_Z).applyMatrix4(this.board);
      for (const [d, r, l, c] of [[1.5, 0.7, 2.3, AMB_FLAME], [0.8, 0.76, 1.3, 0xfff0a0]]) L.add(v.x + down.x * d * f, v.y + down.y * d * f, v.z + down.z * d * f, r * z, this.c.setHex(c), l * f, down.x, down.y, down.z);
    }
  }
  // Puffs of its rockets' smoke, one each 45 ms, that stay where they were left.
  protected trail(p: AmbushPlan, t: number) {
    const B = AMB_BEATS[p.kind], P = this.late, step = 0.045, life = 0.75;
    for (let i = Math.floor(t / step); i > 0 && t - i * step < life; i--) {
      const at = i * step, a = (t - at) / life, hard = at < 0.95 || at > B.away;
      if (!hard && i % 3) continue;
      ambSign(p, at, false, P);
      const s = (hard ? 1.25 : 0.7) * (0.45 + 1.1 * a) * (1 - ambEase(a, 0.55, 1));
      this.lumps.add(P.x + 1, P.y - 5.2 - 2.4 * a, P.z + (i % 2 ? 1 : -1) * AMB_SIGN_ROCKET_Z * Math.cos(P.yaw), s, this.smoke(a, 0.25));
    }
  }
  // The colour of smoke at `a` of its life, `glow` of it lit from within.
  protected smoke(a: number, glow: number) { return this.c.setHex(0xe9ddcf).lerp(this.c2.setHex(0xb0a3a6), a).multiplyScalar(1 - 0.8 * this.night).lerp(this.c2.setHex(0xffa040), glow * (1 - a)); }
  private heat(t: number) {
    let i = 0; while (i < AMB_HEAT.length - 2 && t > AMB_HEAT[i + 1][0]) i++;
    const a = AMB_HEAT[i], b = AMB_HEAT[i + 1];
    return this.c.copy(a[1]).lerp(b[1], amb01((t - a[0]) / (b[0] - a[0])));
  }

  // Where a piece is q seconds after the hit.
  private fly(S: AmbShard, q: number, out: THREE.Vector3) {
    const d = (1 - Math.exp(-S.drag * q)) / S.drag;
    out.copy(S.part.c).applyMatrix4(this.board);
    out.x += S.v.x * d; out.y += S.v.y * d - AMB_FALL * q * q; out.z += (S.to - out.z) * (1 - Math.exp(-2.6 * q));
    return out;
  }
  // The billboard in pieces, q seconds after the hit, the large ones trailing fire (`few` of them).
  protected scatter(s: AmbSign, q: number, few: boolean) {
    const k = 1 - ambEase(q, 1.9, 2.5), turn = new THREE.Matrix4().extractRotation(this.board);
    [s.face, s.gear].forEach((mesh, n) => {
      mesh.mesh.matrix.identity(); mesh.mesh.matrixWorldNeedsUpdate = true; mesh.burn(Math.round(10 * ambEase(q, 0.05, 0.9)) / 10);
      this.shards[n].forEach((S, i) => {
        const at = this.fly(S, q, this.v);
        this.m.makeRotationFromQuaternion(this.q.setFromAxisAngle(S.ax, S.w * (1 - Math.exp(-0.9 * q)) / 0.9)).multiply(turn).scale(this.v2.setScalar(k)).setPosition(at.x, at.y, at.z);
        mesh.put(i, this.m);
        // (A flame each 35 ms, each a little to one side, that shrinks and reddens where it was left.)
        if (S.hot && (!few || i % 4 === 0)) for (let j = Math.floor(q / 0.035); j > 0; j--) {
          const age = q - j * 0.035, a = age / 0.36; if (a > 1) break;
          const w = this.fly(S, q - age, this.v2), r = (1.0 - 0.85 * a) * k * (0.7 + 0.6 * hash3(i, j, 1, 5)), off = 1.1 * (0.3 + a);
          this.lumps.add(w.x + off * (hash3(i, j, 2, 5) - 0.5), w.y + 1.5 * age, w.z + off * (hash3(i, j, 3, 5) - 0.5), r, this.heat(0.14 + 0.6 * a));
        }
      });
    });
  }

  // The explosion at `at`, q seconds on, `big` of its full size. `last` is how much of its usual time it takes to clear, and `wash` whether its flash fills the picture.
  protected blast(at: THREE.Vector3, q: number, big: number, last: number, wash = true) {
    const L = this.lumps, G = this.glow, c2 = this.c2;
    for (const [i, b] of this.balls.entries()) {
      const age = q - b.late, u = age / (b.life * last); if ((big < 1 && i % 2) || age <= 0 || u >= 1) continue;
      // It is at two thirds of its size within two frames, swells on, and is eaten away as it turns to smoke.
      const out = b.r * big * (0.42 + 0.58 * (1 - Math.exp(-7 * age))), s = b.s * big * (0.55 + 0.45 * (1 - Math.exp(-12 * age)) + 0.25 * u) * (1 - ambEase(u, 0.55, 1));
      const col = this.heat(u * b.dark + 0.12 * (b.dark - 0.6));
      if (u > 0.5) col.lerp(c2.setHex(i % 3 ? 0x8b7f86 : 0xb9aaa4).multiplyScalar(1 - 0.78 * this.night), ambEase(u, 0.5, 0.75) * 0.85);
      L.add(at.x + b.d.x * out, at.y + b.d.y * out + 1.6 * age * age, at.z + b.d.z * out, s, col);
    }
    // Sparks, long the way they fly.
    for (let i = 0; i < 26 * big; i++) {
      const a = i * 2.4, y = 1 - 2 * ((i * 0.618) % 1), k = Math.sqrt(1 - y * y), u = q / (0.35 + 0.35 * ((i * 0.37) % 1)); if (u >= 1) continue;
      const r = big * (4 + 21 * (1 - (1 - u) ** 2) * (0.7 + 0.3 * ((i * 0.77) % 1))), l = 1.5 * (1 - u) * big;
      L.add(at.x + Math.cos(a) * k * r, at.y + y * r - 5 * q * q, at.z + Math.sin(a) * k * r * 0.8, 0.2 * (1 - 0.6 * u), this.heat(0.05 + 0.4 * u), 0.2 + l, Math.cos(a) * k, y, Math.sin(a) * k);
    }
    // The flash: a wash of white over the whole picture, held off for the first frame so that the beam is seen to
    // land, then a star, and the ring.
    c2.setHex(0xfffcf0);
    const f = q < 0.03 ? 0.4 : 0.92 * (1 - q / 0.17), star = 1 - q / 0.24, ring = 1 - q / 0.5;
    if (wash && f > 0) G.disc(this.v2.copy(at).sub(G.eye).setLength(1.2).add(G.eye), 5, c2, big * f, big * f, 6);
    if (star > 0) G.disc(at, big * (5 + 34 * q), c2, star, 0.5 * star, 9, 2.7, 0.3);
    if (ring > 0) { const r = big * (3 + 25 * (1 - ring ** 2.2)); G.ring(at, r * 0.72, r, 0.32, c2, 0.9 * ring); G.ring(at, r * 0.93, r * 1.02, 0.32, this.c.setHex(0xffc860), 0.9 * ring); }
  }

  // A gun's shots, from its muzzle: light gathers, then one thick beam is there all at once and thins away, and the muzzle smokes.
  protected shoot(M: THREE.Vector3, t: number, shots: [number, THREE.Vector3, number][]) {
    const G = this.glow, c = this.c;
    for (const [at, to, big] of shots) {
      const q = t - at, draw = q < 0 ? big * ambEase(q, -0.42, -0.08) : 0;
      if (draw > 0) { G.disc(M, 0.5 + 1.9 * draw, c.setHex(0xff4a66), 0.95, 0, 10, 1.6, 6 * t); G.disc(M, 0.35 + 0.8 * draw, c.setHex(0xffffff), 1, 0.6, 10); }
      if (q >= 0) this.ray(M, to, q, big, 0xff1434, 0xff7a90);
      for (let i = 0; i < 6; i++) { const age = q - 0.2 - i * 0.1, a = age / 0.6; if (a > 0 && a < 1) { const s = 0.45 * (0.5 + a) * (1 - ambEase(a, 0.5, 1)); this.lumps.add(M.x - age * 9, M.y + 1.6 * age, M.z + 0.2 * Math.sin(i * 2), s, this.smoke(a, 0)); } }
    }
  }
  protected ray(from: THREE.Vector3, to: THREE.Vector3, q: number, big: number, outer: number, inner: number) {
    const w = big * (1 - ambEase(q, 0.12, 0.27)), G = this.glow, c = this.c;
    if (w <= 0) return;
    // (It goes on through what it hits. It is drawn nearer the camera, and as much smaller, so that the fireball does not hide it.)
    const near = 0.5, a = from.clone().lerp(G.eye, near), b = to.clone().addScaledVector(new THREE.Vector3().subVectors(to, from).normalize(), 9).lerp(G.eye, near), k = w * (1 - near);
    G.beam(a, b, 1.9 * k, 2.3 * k, c.setHex(outer), 0.8, 0); G.beam(a, b, 1.25 * k, 1.5 * k, c.setHex(inner), 1, 0.95); G.beam(a, b, 0.85 * k, 1.05 * k, c.setHex(0xffffff), 1, 1);
    G.disc(from, 2.6 * w, c.setHex(0xffd0d8), 1, 0.2, 7, 2.2, 1);
  }
}

export class Ambushes extends AmbStage {
  private other: THREE.Mesh;
  private plan: AmbushPlan | null = null; private diced = -1; private t = -1; private calm = 1;
  private late2 = ambPose(); private look = new THREE.Vector3(); private muzzle = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    super(scene, 2);
    const b = new Batch(); ambCourier(b); this.other = b.build(this.metal)!; this.other.frustumCulled = false; this.root.add(this.other);
  }
  // What is to be drawn once before any of it shows, for its programs.
  warm(): THREE.Object3D[] {
    for (const s of this.signs) { s.picture(scifiAdvertNames()[0]); s.paint.emissive.setScalar(0.01); }
    return [this.signs[0].face.mesh, this.lumps.mesh, this.glow.mesh, this.other];
  }

  // The ambush of the route the ship is on (null: none), and the ship `s` metres along it.
  at(p: AmbushPlan | null, s: number) {
    const t = p ? (s - p.s0) / AMB_V : -1;
    this.plan = p && t > 0 && t < AMB_BEATS[p.kind].end ? p : null; this.t = t;
    this.calm = ambCalm(p, s);
    if (this.plan && this.diced !== p!.seed) this.throwDice(this.diced = p!.seed, p!.lat);
  }

  // Whether one is under way.
  get busy() { return this.plan !== null; }
  // How the ship takes it: its hull (flight.ts Hull), and its laser (ship.ts ShipPose), which it is given to work.
  act(H: Hull, gun: { laser: number; kick: number; aim: number } | null) {
    const p = this.plan, t = this.t;
    if (!p) return;
    const B = AMB_BEATS[p.kind], mine = p.kind !== "other", k = p.side, half = mine ? 1 : 0.6;
    // It rears up and squashes as the billboard stops in front of it, shakes itself, and settles.
    const f = t - 0.8, rear = ambEase(f, 0, 0.12) * (1 - ambEase(f, 0.3, 0.75));
    H.pitch += 0.23 * rear - 0.09 * ambRing(f - 0.4, 11, 4); H.heave += 0.75 * rear - 0.25 * ambRing(f - 0.4, 11, 4); H.stretch -= 0.15 * rear - 0.05 * ambRing(f - 0.35, 14, 4);
    H.bank += k * (0.2 * rear * Math.sin(16 * f) + 0.1 * rear); H.yaw += 0.06 * rear * Math.sin(21 * f);
    // It turns its nose to the billboard to aim, braces, is kicked back by the shot, and shudders as the blast reaches it.
    H.yaw += 0.15 * half * ambPop(t - B.gun - 0.3, 10, 7) * (1 - ambEase(t, B.fold - 0.5, B.fold));
    let kick = 0;
    for (const [at, big] of [[B.fire, mine ? 1 : 0], [B.again, 0.6]]) {
      const q = t - at, brace = big * ambEase(q, -0.45, -0.1) * (1 - ambEase(q, -0.02, 0.01));
      H.pitch -= 0.075 * brace; H.heave -= 0.3 * brace; H.stretch -= 0.05 * brace;
      if (q < 0) continue;
      const back = big * Math.exp(-6 * q) * Math.cos(9 * q), first = at === B.fire, wind = first ? ambRing(q - 0.1, 23, 3.6) : 0;
      H.pitch += 0.21 * back; H.stretch -= 0.13 * back; H.heave += 0.35 * back + 0.22 * wind; H.bank += 0.12 * wind; H.yaw += 0.03 * ambRing(q - 0.1, 31, 4);
      kick = Math.max(kick, big * Math.exp(-6 * q));
      // (Out of the smoke with a spring.)
      const out = first ? ambEase(q, 1.05, 1.3) * (1 - ambEase(q, 1.5, 2.1)) : 0;
      H.spring = Math.max(H.spring, out); H.stretch += 0.1 * out; H.pitch += 0.07 * out;
    }
    if (!gun) return;
    // (Where another ship is first, it is only half up when there is nothing left to shoot, and droops.)
    const sad = p.kind === "leaves" ? ambPop(t - B.away - 0.45, 8, 4) : p.kind === "other" ? ambPop(t - B.fire - 0.35, 8, 4) : 0, after = ambEase(t, B.away, B.away + 0.2) * (1 - ambEase(t, B.away + 0.4, B.away + 0.6));
    gun.laser = half * amb01((t - B.gun) / AMB_GUN_RISE) * (1 - amb01((t - B.fold) / 0.45)); gun.kick = kick; gun.aim = 0.03 - (mine ? 0.3 : 0.45) * sad + 0.5 * after;
  }

  // Films it, where there is one: from behind and over the ship, on the street's side, and for the last second and a half
  // from ahead, as the ship comes out of the smoke and past the lens. The director's own shot goes on from there.
  camera(cam: THREE.PerspectiveCamera): boolean {
    const p = this.plan, t = this.t, pos = this.v, look = this.look;
    if (!p) return false;
    const B = AMB_BEATS[p.kind], S = ambShip(t), q = t - B.fire, q2 = t - B.again;
    let fov: number, roll = 0, sx = 0, sy = 0;
    if (t >= B.cut) {
      const c = t - B.cut, boom = ambShip(B.fire) + AMB_AHEAD;
      // (It stands as far to the ship's left where the ship is moving over.)
      pos.set(boom + 14, 1.7, p.lat - 4.4 + (p.drift ?? 0)); look.set(boom - 4, ambMix(4.2, 3.4, ambEase(c, 0.1, 0.8)), p.lat - 1.6 + 0.8 * ambEase(c, 0.6, 1.5));
      fov = ambMix(42, 50, ambEase(c, 0.7, 1.7));
      // (Rocked as the ship goes by.)
      sx = 0.02 * ambRing(c - 1.25, 26, 2.5); sy = 0.03 * ambRing(c - 1.22, 33, 2.5);
    } else {
      // It hangs back a little late: it looks where the billboard was a moment ago, and is thrown by the ship's stop.
      const late = ambSign(p, Math.max(0, t - 0.1), false, this.late2), stop = ambEase(t, 0.82, 0.95) * (1 - ambEase(t, 1.1, 1.9)), gun = ambEase(t, B.gun - 0.1, B.gun + 0.5);
      pos.set(S - 10.2 + 1.9 * stop + 3.7 * gun, 7.9 - 1.1 * gun + 0.35 * stop, p.lat - 5.0 - 5.6 * gun);
      look.set(S + 17, 2.8 + 1.2 * gun + (p.kind === "leaves" ? Math.min(9, 0.35 * Math.max(0, late.y - 5)) * (1 - ambEase(t, B.away + 0.6, B.away + 1.0)) : 0), ambMix(p.lat - 1.6, Math.min(12, Math.max(-14, late.z)), ambMix(0.3, 0.52, ambEase(t, 0, 0.35)) - 0.14 * ambEase(t, 0.6, 0.9) - 0.13 * gun));
      fov = 38 - 3.5 * ambEase(t, 1.1, 2.0) - 2.5 * ambEase(q, -0.6, -0.05);
      roll = 0.05 * p.side * (1 - ambEase(t, 0.3, 0.9)) - 0.035 * p.side * ambRing(t - 0.8, 9, 3);
      // The blast throws it back and wide, and shakes it.
      for (const [x, big] of [[q, 1], [q2, 0.45]]) if (x > 0) {
        const w = big * Math.exp(-4.2 * x);
        fov += 11 * big * Math.exp(-3.4 * x) * Math.min(1, x / 0.05); pos.x -= 2.6 * big * ambEase(x, 0, 0.09) * Math.exp(-2.6 * x); pos.y += 1.1 * w;
        sx += 0.03 * w * Math.sin(61 * x); sy += 0.045 * w * Math.cos(53 * x); roll += 0.05 * w * Math.sin(37 * x + 1);
      }
    }
    pos.y += ambRise(p, pos.x); look.y += ambRise(p, p.drop && t < B.cut ? S : look.x);
    this.toWorld(pos); this.toWorld(look).sub(pos);
    cam.position.copy(pos); cam.rotation.set(Math.atan2(look.y, Math.hypot(look.x, look.z)) + sy, Math.atan2(-look.x, -look.z) + sx, roll, "YXZ");
    cam.fov = fov; cam.near = 0.5; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    return true;
  }
  private toWorld(v: THREE.Vector3) { const { x, z, y, h } = this.plan!, c = Math.cos(h), s = Math.sin(h); return v.set(x + c * v.x + s * v.z, y + v.y, z - s * v.x + c * v.z); }

  // Draws the moment, with the ship as it stands now and `night` of the night's lights on. The blast lights the street by night through `flood`.
  draw(cam: THREE.Camera, truck: Truck, night: number, time: number, town: { flown?: FlownTown | null; graph: CityGraph } | null, flood: (x: number, y: number, z: number, w: number) => void) {
    const p = this.plan, t = this.t, [one, two] = this.signs;
    this.root.visible = !!p;
    if (!p) { if (town?.flown) this.polite(cam, truck, night, time, town.graph, town.flown); return; }
    const all = scifiAdvertNames(), n = Math.floor(hash3(p.seed, 1, 0, 3) * all.length);
    one.picture(ambTurn(p, t) > 0.5 ? "sorry" : all[n]); if (p.kind === "nested") two.picture(all[(n + 1) % all.length]);
    const B = AMB_BEATS[p.kind], q = t - B.fire, q2 = t - B.again;
    this.root.position.set(p.x, p.y, p.z); this.root.rotation.y = p.h;
    const inv = this.begin(cam, night);
    truck.root.updateMatrixWorld(true);
    if (!truck.muzzle(this.muzzle, this.v)) this.muzzle.set(7, 5.3, 0);
    this.muzzle.applyMatrix4(truck.root.matrixWorld).applyMatrix4(inv);
    one.shown = q < 2.6; two.shown = p.kind === "nested" && q > 0.12 && q2 < 0;
    if (q < 0) { this.stand(one, ambSign(p, t, false, this.sp), t); this.trail(p, t); }
    else {
      // (The first billboard's place as it is hit is where its pieces and its blast start.)
      this.hit.setFromMatrixPosition(this.setBoard(ambSign(p, B.fire, false, this.sp)));
      this.scatter(one, q, p.kind === "nested"); this.blast(this.hit, q, 1, p.kind === "nested" ? 0.62 : 1); if (B.cut < AMB_NO) this.haze(this.hit, q, ambShip(t) + 8.6, p);
      if (q < 0.9) { const w = this.toWorld(this.v.copy(this.hit)); flood(w.x, w.y + 3, w.z, 2.6 * (1 - q / 0.9) ** 1.5); }
    }
    if (two.shown) this.stand(two, ambSign(p, t, true, this.sp), t);
    const small = new THREE.Vector3();
    if (q2 >= 0) this.blast(small.setFromMatrixPosition(this.setBoard(ambSign(p, B.again, true, this.sp))), q2, 0.5, 0.8);
    if (p.kind !== "other") this.shoot(this.muzzle, t, [[B.fire, this.hit, 1], [B.again, small, 0.55]]);
    this.other.visible = p.kind === "other" && t > B.fire - 1.35;
    if (this.other.visible) this.passBy(p, B, t);
    this.lumps.done(); this.glow.done();
  }

  // The nearest of the polite ones, at time t.
  private spots: PoliteSpot[] = []; private spotsOf: FlownTown | null = null;
  private polite(cam: THREE.Camera, truck: Truck, night: number, t: number, G: CityGraph, F: FlownTown) {
    if (this.spotsOf !== F) { this.spotsOf = F; this.spots = politeSpots(G, F); }
    const at = truck.root.position, all = scifiAdvertNames(), P = this.sp, near = politeShown(this.spots, at.x, at.z, this.calm);
    this.root.visible = near.length > 0;
    for (const s of this.signs) s.shown = false;
    this.other.visible = false;
    if (!near.length) return;
    this.root.position.set(0, 0, 0); this.root.rotation.y = 0; this.begin(cam, night);
    near.forEach(({ s, d, size }, i) => {
      const S = this.signs[i], w = t + s.seed % 97, by = 1 - ambEase(d, 22, 48), dy = at.y - s.y, out = by * Math.max(0, dy + POLITE.clear) * (1 - ambEase(dy, 13, 18)), hello = ambEase(d, 48, 62) * (1 - ambEase(d, 62, 80));
      P.size = 0.85 * size; P.x = s.x; P.z = s.z; P.tall = 1 + 0.03 * Math.sin(2.1 * w) + 0.1 * hello * Math.sin(9 * w);
      P.y = s.y + out + 0.35 * Math.sin(1.3 * w) + 0.12 * Math.sin(3.1 * w) + 0.7 * hello * Math.abs(Math.sin(4.5 * w));
      // (Its picture faces -x.)
      P.yaw = Math.atan2(at.z - s.z, -(at.x - s.x)) + 0.06 * Math.sin(0.9 * w); P.roll = 0.04 * Math.sin(1.7 * w); P.lean = 0.12 + 0.3 * by; P.push = 0.55 + 0.4 * by * (out > 1 ? 1 : 0);
      S.shown = true; S.picture(all[s.seed % all.length]); this.stand(S, P, w);
    });
    this.lumps.done(); this.glow.done();
  }

  // The smoke that hides the ship until it bursts through: a bank of it across its way, in which it leaves a hole, and wisps
  // that it takes with it. `nose` is how far its nose has come.
  private haze(at: THREE.Vector3, q: number, nose: number, p: AmbushPlan) {
    if (q < 0.3 || q > 2.7) return;
    const face = at.x + 1, cy = 2.6 + ambRise(p, at.x), lat = p.lat;
    for (let i = 0; i < 90; i++) {
      const h = (n: number) => hash3(i, n, 0, 0x4a2e), x = face - 5 * h(1), y = cy + 12 * (h(2) - 0.5), z = ambMix(at.z, lat, 0.8) + 14 * (h(3) - 0.5);
      const by = nose - x, open = ambPop((by + 4.5) / 11, 12, 6), dy = y - cy, dz = z - lat, d = Math.max(0.4, Math.hypot(dy, dz)), out = open * Math.max(0, 4.6 - 0.6 * d);
      const s = (0.8 + 1.4 * h(4)) * ambEase(q, 0.3 + 0.3 * h(5), 0.85) * (1 - ambEase(q, 1.85 + 0.4 * h(6), 2.3 + 0.4 * h(5)));
      const zz = z + out * dz / d, room = amb01((9.2 - Math.abs(zz)) / Math.max(0.1, s));   // (it dwindles as it meets the buildings, which would slice it)
      this.lumps.add(x + 3 * h(9) * Math.max(0, open), y + out * dy / d + 0.5 * q, zz, s * room, this.smoke(h(7), 0.6 * (1 - ambEase(q, 0.7, 1.4))).multiplyScalar(0.74 + 0.28 * h(8)));
    }
    // (The wisps: left round the hull as it comes through, drawn after it and gone in half a second.)
    for (let i = 0; i < 40; i++) {
      const x = face + 0.45 * i, a = (nose - 2 - x) / 11 / 0.5; if (a <= 0 || a >= 1) continue;
      const g = 2.4 * i, r = 2.3 + 0.9 * a, s = 0.85 * (1 - i / 48) * (0.5 + 0.6 * a) * (1 - ambEase(a, 0.35, 1));
      this.lumps.add(x + 4 * a, cy + r * Math.sin(g), lat + r * Math.cos(g), s, this.smoke(hash3(i, 1, 0, 9), 0), 2.2 * s, 1, 0, 0);
    }
  }

  // Another ship gets it first: out of the left side street and whole across the picture's left, a stop beside the
  // billboard, one shot, a waggle, and away over the smoke.
  private passBy(p: AmbushPlan, B: AmbBeats, t: number) {
    const u = t - B.fire, S = ambShip(t), come = ambEase(u, -1.35, -0.5), up = Math.max(0, u - 0.3), kick = u > 0 ? Math.exp(-6 * u) * Math.cos(10 * u) : 0, turn = ambEase(u, -0.95, -0.4);
    const x = ambMix(3, S + 13, ambEase(u, -1.1, -0.35)) + 3 * Math.max(0, u) + 11 * up * up, y = 4.1 + 0.15 * Math.sin(6 * t) + 0.5 * ambRing(u + 0.5, 9, 5) + 7 * ambEase(u, 0.3, 1.0) + ambRise(p, x), z = p.lat - 14.6 - 26 * (1 - come) + 0.9 * ambRing(u + 0.5, 8, 4) + 13 * ambEase(u, 0.55, 1.5);
    const M = this.other; M.position.set(x - 1.2 * kick, y, z);
    M.rotation.set(0.5 * ambRing(u - 0.35, 9, 1.4) + 0.3 * ambEase(u, -1.2, -0.9) * (1 - turn), -1.35 * (1 - turn) - 0.35 * turn * (1 - ambEase(u, 0.2, 0.6)) - 0.35 * ambEase(u, 0.5, 0.8), 0.16 * kick + 0.28 * ambEase(u, 0.3, 0.7), "YZX"); M.updateMatrix();
    for (const s of [-1, 1]) { const e = this.v.set(-3.4, 1.35, s * 3.2).applyMatrix4(M.matrix); this.lumps.add(e.x - 0.8, e.y, e.z, 0.42, this.c.setHex(AMB_FLAME), 1.9 * (1 + 0.2 * Math.sin(50 * t + s)), 1, 0, 0); }
    if (u >= 0) this.ray(this.v.set(2.8, 3.6, 0).applyMatrix4(M.matrix), this.hit, u, 0.75, 0x1f8f8a, 0xc8fff0);
  }
}
