// This module works out a facility block's front doors from its buildings, for the drafting tools
// (tools/cityfiles.ts writes them into a city's file, which the scene reads: city.ts kerbDoors) and
// the tests that check a file's doors against them (test/doors.ts, test/doorways.ts).
// A door is found by building the block's tile (without signs) and looking in from the sidewalk at
// head height for the first wall that faces the street, near where a truck stopping on that side
// has its back; a row house or a park stand places its own (citykit.ts doorSpot), and a garage's is
// its stair tower's.
import * as THREE from "three@0.187.0";
import { CLAY } from "../src/clay.ts";
import { cityBatches, doorBase, doorKerb, kerbDoors } from "../src/city.ts";
import type { CityPlan } from "../src/cityplan.ts";
import { lotFace } from "../src/cityfile.ts";
import { BAY } from "../src/facade.ts";
import { facilityAt, GARAGE_DOOR, siteLayout, wideDoor } from "../src/facilities.ts";
import { BLOCK } from "../src/grid.ts";
import { hash2 } from "../src/rng.ts";
import { GARAGE_H } from "../src/route.ts";
import { cityDress } from "../src/citydress.ts";
import { DC } from "../src/decor.ts";
import { STYLES } from "../src/styles.ts";
import { DOOR_H, DOOR_HALF, DOOR_SPOTS, WIDE_DOOR_H, WIDE_DOOR_HALF } from "../src/citykit.ts";
import type { KerbDoor } from "../src/doors.ts";
import { SPOT, doorSill, overPaintedDoor, paintedDoorWalls, paintedDoorsAlong } from "../src/doors.ts";

// A block's doors: its file's when it lists them (city.ts kerbDoors), else worked out (workedDoors).
export function doorsOf(plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[] {
  const blk = plan.blockOf(bx, bz);
  return blk && plan.fileDoors(blk.id) ? kerbDoors(plan, bx, bz) : workedDoors(plan, bx, bz);
}

const WORKED = new Map<string, (KerbDoor | null)[]>();
let workedPlan: CityPlan | null = null;
// (Tests: when `out` is set, workedDoors adds a line for each painted door it leaves showing beside
// a real one. Only blocks worked out while it is set: the doors are cached.)
export const DOOR_CLASHES: { out: string[] | null } = { out: null };
const DOOR_PROBE_MAT = new THREE.MeshBasicMaterial();

// A tile drawn as the doors are worked out from it, without the city's own trim (city.ts cityBatches).
function bareBatches(plan: CityPlan, tx: number, tz: number) {
  DOOR_SPOTS.out = [];
  try { return cityBatches(plan, tx, tz, null); } finally { DOOR_SPOTS.out = null; }
}
// The sides of a block whose door has some of the city's trim in front of it: over 0.12 m nearer to the
// pavement than what stands there without the trim.
export function trimmedOver(plan: CityPlan, bx: number, bz: number): number[] {
  const blk = plan.blockOf(bx, bz), doors = kerbDoors(plan, bx, bz).filter((d) => d !== null);
  if (!blk || !doors.length || !plan.ground.flat || !cityDress(plan.style.city)?.trim) return [];
  const tx = Math.floor(blk.cx / BLOCK), tz = Math.floor(blk.cz / BLOCK), o = new THREE.Vector3(), dir = new THREE.Vector3();
  const [own, bare] = [cityBatches, bareBatches].map((build) => {
    const mesh = build(plan, tx, tz, null).solid.build(DOOR_PROBE_MAT)!, pos = mesh.geometry.getAttribute("position").array;
    mesh.geometry.dispose();
    return new LevelProbe(pos, 24);
  });
  return doors.filter((d) => [0.5, 1, 1.6].some((y) => [-0.8, 0, 0.8].some((k) => {
    // (From 1.5 m out in front of the door, in towards it.)
    o.set(d.x + d.nx * 1.5 - d.nz * d.half * k - tx * BLOCK, y, d.z + d.nz * 1.5 + d.nx * d.half * k - tz * BLOCK); dir.set(-d.nx, 0, -d.nz);
    const near = (p: LevelProbe) => Math.min(1.5, p.first(o, dir)?.distance ?? 1.5);
    return near(own) < near(bare) - 0.12;
  }))).map((d) => d.side);
}

// A block's doors worked out from its buildings, whatever its file lists. Cached per block.
export function workedDoors(plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[] {
  if (plan !== workedPlan) { WORKED.clear(); workedPlan = plan; }   // one plan's doors at a time (a hill town's and its flat twin's differ: KerbDoor.base)
  const key = `${plan.style.id}|${bx},${bz}`, hit = WORKED.get(key);
  if (hit) return hit;
  const G = plan.graph, blk = plan.blockOf(bx, bz);
  const none: (KerbDoor | null)[] = (blk?.sides ?? [0, 0, 0, 0]).map(() => null);
  const fac = facilityAt(plan, bx, bz), site = siteLayout(plan, bx, bz);
  if (!blk) { WORKED.set(key, none); return none; }
  // A side's frontage point (world) and the way out of the block to the street there.
  const fp = (side: number, a: number, n: number) => G.facePt(blk.sides[side], a, n);
  const outward = (side: number, a: number): [number, number] => { const h = fp(side, a, 0).h; return [-Math.sin(h), -Math.cos(h)]; };
  if (fac && site.kind === "garage") {
    // On the roof: the stair tower's door, beside the lane where trucks stop.
    const [a0, n] = GARAGE_DOOR, a = a0 + plan.siteDelta(bx, bz), P = fp(site.side, a, n), [nx, nz] = outward(site.side, a), out = none.slice();
    out[site.side] = { side: site.side, a, n, x: P.x, z: P.z, nx, nz, frame: 0xf2efe8, panel: 0x23365e, half: DOOR_HALF, h: DOOR_H, plain: false, wide: false, base: doorBase(plan, blk.sides[site.side], a, n), kerb: doorKerb(plan, site, blk, site.side, n), y: GARAGE_H };
    WORKED.set(key, out); return out;
  }
  if (!fac || (site.kind !== "kerb" && site.kind !== "stand")) { WORKED.set(key, none); return none; }
  // (The block is drawn by the tile its centroid is in, in that tile's coordinates.)
  const tx = Math.floor(blk.cx / BLOCK), tz = Math.floor(blk.cz / BLOCK), ox = tx * BLOCK, oz = tz * BLOCK;
  const spots: number[] = [];
  DOOR_SPOTS.out = spots; DOOR_SPOTS.bx = bx; DOOR_SPOTS.bz = bz;
  // (A city's doors were drafted with its style's trees, which the search takes for the end of a wall.
  // A look that gives each of their kinds another shape moves no door.)
  let built: ReturnType<typeof cityBatches>;
  const st = plan.style, trees = st.trees, stock = STYLES[st.id]?.trees.kinds;
  if (st.city && stock?.length === trees.kinds.length) st.trees = { ...trees, kinds: stock };
  try { built = cityBatches(plan, tx, tz, null); } finally { DOOR_SPOTS.out = null; st.trees = trees; }
  const out = none.slice();
  // A facility that loads flatbeds by forklift, or takes pallets in and out on the pallet jack,
  // has wide double service doors (facilities.ts wideDoor).
  const [half, dh] = wideDoor(fac) ? [WIDE_DOOR_HALF, WIDE_DOOR_H] : [DOOR_HALF, DOOR_H];
  const door = (side: number, a: number, n: number): KerbDoor => {
    const P = fp(side, a, n), [nx, nz] = outward(side, a);
    const r = (salt: number) => hash2(bx * 7 + side, bz, plan.seed, salt);
    return { side, a, n, x: P.x, z: P.z, nx, nz,
      frame: [0xf2efe8, 0x2a2b2e, 0x5b4636][Math.floor(r(1) * 3)], panel: [0x7a2b22, 0x23365e, 0x2e5a3a, 0x5b4636, 0xd8d2c4, 0x3a3c40][Math.floor(r(2) * 6)], half, h: dh, plain: false, wide: half > DOOR_HALF, base: doorBase(plan, blk.sides[side], a, n), kerb: doorKerb(plan, site, blk, side, n) };
  };
  // A block whose file shapes its lots (a hill town's tier block) has doors only on the faces its
  // upper row fronts; its other faces are its lower row's (`back` lots) or climbing streets.
  const lots = plan.fileLots(blk.id), fronted = lots ? new Set(lots.filter((l) => !l.back).map(lotFace)) : null;
  const doorless = (side: number) => fronted !== null && !fronted.has(blk.sides[side]);
  // Where the truck's back is, stopped centred on a side.
  const back = (side: number) => (G.faceA0(blk.sides[side]) + G.faceA1(blk.sides[side])) / 2 - 5;
  // Doors the builders placed themselves (row houses, park stands): the one nearest the truck's back.
  for (let i = 0; i < spots.length; i += SPOT) {
    const side = spots[i], a = spots[i + 1], cur = out[side];
    if (doorless(side) || (cur && Math.abs(a - back(side)) >= Math.abs(cur.a - back(side)))) continue;
    const dd = out[side] = door(side, a, spots[i + 2]), [, , , h, hf, panel, frame, plain, y, look, run, rise, land, tread, steps, lane] = spots.slice(i, i + SPOT);
    if (h) dd.h = h;
    if (hf) { dd.half = hf; dd.wide = hf > DOOR_HALF && !look; }
    if (panel >= 0) dd.panel = panel;
    if (frame >= 0) dd.frame = frame;
    dd.plain = plain > 0;
    if (y >= 0) dd.y = y;
    if (look) dd.look = look;
    if (run) dd.way = { run, rise, land, tread, steps, half: lane };
  }
  // The walls the tile's facades paint a door on (overPaintedDoor), taken before the probe's mesh
  // takes the batch.
  const walls = paintedDoorWalls(built.solid.view());
  // Elsewhere, look for a wall to put one in (a park has none).
  const mesh = site.kind === "kerb" && out.some((d) => !d) ? built.solid.build(DOOR_PROBE_MAT) : null;
  if (mesh) {
    const probe = new LevelProbe(mesh.geometry.getAttribute("position").array, 24), o = new THREE.Vector3(), dir = new THREE.Vector3();
    // (In the tile's coordinates, as the probe mesh is.)
    const lp = (side: number, a: number, n: number): [number, number] => { const P = fp(side, a, n); return [P.x - ox, P.z - oz]; };
    // (Each ray's height is over the ground just in from the pavement where it looks in: in a hill
    // town, the pad of the lot there.)
    const gy = (side: number, a: number) => doorBase(plan, blk.sides[side], a, 0.55);
    for (let side = 0; side < out.length; side++) {
      if (out[side] || doorless(side)) continue;
      const f = blk.sides[side], A0 = G.faceA0(f), A1 = G.faceA1(f), a25 = back(side);
      for (let k = 0; k <= 30; k++) {
        let a = a25 + (k % 2 ? -1 : 1) * Math.ceil(k / 2);   // 25, 24, 26, 23, ... out to 10 and 40 (on the grid)
        // From the middle of the pavement (n is measured from the block's edge, the back of the
        // pavement), in towards the block: the first wall facing the street at or behind the
        // block's edge (trees, poles and signs on the pavement don't count), not too far back.
        const [px, pz] = lp(side, a, -1.8), [onx, onz] = outward(side, a), rx = -onx, rz = -onz;
        o.set(px, gy(side, a) + 2.0, pz); dir.set(rx, 0, rz);
        let n = -99;
        for (const h of probe.hits(o, dir)) {
          const nn = -1.8 + h.distance;
          if (nn < -0.3) continue;
          if (h.nx * rx + h.nz * rz > -0.7) break;   // something else in the way
          n = nn; break;
        }
        if (n < -0.3 || n > 16) continue;
        // The facade's windows are painted one to a bay, centred, so the door goes between two
        // of them: find the wall's ends (where the ray stops meeting it at the same depth), split
        // it into bays as facadeBox does, and take the bay boundary nearest the truck's back.
        const at = (aa: number) => {
          const [qx, qz] = lp(side, aa, -1.8);
          o.set(qx, gy(side, aa) + 1.0, qz);
          const h2 = probe.first(o, dir);
          return h2 ? -1.8 + h2.distance : 99;
        };
        let w0 = a, w1 = a;
        while (w0 > A0 && Math.abs(at(w0 - 0.25) - n) < 0.05) w0 -= 0.25;
        while (w1 < A1 && Math.abs(at(w1 + 0.25) - n) < 0.05) w1 += 0.25;
        const len = w1 - w0, bays = Math.max(1, Math.round(len / BAY));
        // (A wide service door takes a whole bay, over its window.)
        const wideD = half > DOOR_HALF;
        if (wideD ? len < 2 * half + 0.6 : bays < 2) continue;    // one window, nowhere to put a door
        let best = -1;
        for (let i = wideD ? 0 : 1; i < bays; i++) { const b = w0 + (len * (wideD ? i + 0.5 : i)) / bays; if (best < 0 || Math.abs(b - a25) < Math.abs(best - a25)) best = b; }
        a = best;
        // Room for the door: the wall is there a door's width either side too.
        let wide = true;
        for (const da of [-half - 0.1, half + 0.1]) {
          const [qx, qz] = lp(side, a + da, n - 0.4);
          o.set(qx, gy(side, a + da) + 1.2, qz);
          const h2 = probe.first(o, dir);
          if (!h2 || h2.distance > 0.6) { wide = false; break; }
        }
        if (!wide) continue;
        out[side] = door(side, a, n);
        break;
      }
    }
    mesh.geometry.dispose();
  }
  for (let side = 0; side < out.length; side++) {
    const d = out[side];
    if (!d || d.plain) continue;
    const o = overPaintedDoor(walls, d, fp, ox, oz);
    out[side] = o === d ? d : { ...o, base: doorBase(plan, blk.sides[side], o.a, o.n) };
  }
  // (Tests: a painted door left within a metre of a door it doesn't cover. A wide door can't
  // cover the next shop's door 3.4 m on, and doesn't try.)
  if (DOOR_CLASHES.out) for (const d of out) {
    if (!d || d.plain || d.wide) continue;
    const F = d.half + 0.1;
    for (const p of paintedDoorsAlong(walls, d, fp, ox, oz)) {
      if (p.l >= -F - 0.01 && p.r <= F + 0.01) continue;
      const gap = Math.max(-F - p.r, p.l - F);
      if (gap < 1) DOOR_CLASHES.out.push(`block ${bx},${bz} side ${d.side}: a painted door ${gap.toFixed(2)} m from the real one at a=${d.a.toFixed(2)}`);
    }
  }
  WORKED.set(key, out);
  return out;
}

// The triangles of tile (tx, tz) that are solid: its solid batch's, and its clay models' in Kneadham, which are meshes of their own
// (clay.ts).
export function solidTriangles(plan: CityPlan, tx: number, tz: number): Float32Array {
  const b = cityBatches(plan, tx, tz, null).solid; b.takeMoving(); const solid = b.view().pos; if (!CLAY.items.length) return solid;
  const out = new Float32Array(solid.length + CLAY.items.reduce((n, i) => n + i.lods[0].tris * 9, 0)); out.set(solid);
  let o = solid.length;
  for (const i of CLAY.items) {
    const l = i.lods[0], c = Math.cos(i.rot), s = Math.sin(i.rot);
    for (let k = 0; k < l.tris * 3; k++) {
      const a = l.idx[k] * 4, x = l.pos[a] * l.k * i.sx, z = l.pos[a + 2] * l.k * i.sz;
      out[o++] = i.x + c * x + s * z; out[o++] = i.y + l.pos[a + 1] * l.k * i.sy; out[o++] = i.z + c * z - s * x;
    }
  }
  return out;
}

// doorWalls gives, for each side's door, how far behind its plane the wall it stands in is: the
// worst of three level rays across its width at waist height. It is Infinity where nothing faces the street within
// 3 m, and null where the side has no door. `ds` is the block's doors and `solid` the triangles of tile (tx, tz), which
// draws it. It is called straight after that tile is drawn, while DC still holds the tile's cards. (Tests only:
// test/doorways.ts.)
export function doorWalls(ds: (KerbDoor | null)[], tx: number, tz: number, solid: Float32Array): (number | null)[] {
  const ox = tx * BLOCK, oz = tz * BLOCK;
  // (The pop-up city's buildings are cards, standing as drawn, in their own batch beside the solid one.)
  const cards = DC.pp?.b.view().pos;
  const pos = cards ? new Float32Array(solid.length + cards.length) : solid;
  if (cards) { pos.set(solid); pos.set(cards, solid.length); }
  if (!pos.length) return ds.map((d) => (d ? Infinity : null));
  const probe = new LevelProbe(pos, 4), o = new THREE.Vector3(), dir = new THREE.Vector3();
  const out = ds.map((d) => {
    if (!d) return null;
    let worst = 0;
    for (const k of [-0.7, 0, 0.7]) {
      const tx2 = -d.nz, tz2 = d.nx;   // tx2 and tz2 point along the face.
      o.set(d.x + d.nx * 1 + tx2 * k * d.half - ox, doorSill(d) + 1.1, d.z + d.nz * 1 + tz2 * k * d.half - oz);
      dir.set(-d.nx, 0, -d.nz);
      let dist = Infinity;
      for (const h of probe.hits(o, dir)) if (h.nx * -d.nx + h.nz * -d.nz < -0.5) { dist = h.distance - 1; break; }
      worst = Math.max(worst, dist);
    }
    return worst;
  });
  return out;
}
// The probe's rays, all level: the same test three.js's raycaster makes against a front-side mesh
// (ray.intersectTriangle with back faces culled, hits in order of distance, the face's normal),
// but only against the triangles that reach the ray's height, found once per height. The
// raycaster tries every triangle in the block for every ray, which made a block's doors cost
// several times the block itself.
class LevelProbe {
  private byY = new Map<number, number[]>();
  private ray = new THREE.Ray(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3();
  private p = new THREE.Vector3(); private nrm = new THREE.Vector3();
  constructor(private pos: ArrayLike<number>, private far: number) {}
  private trisAt(y: number) {
    let t = this.byY.get(y);
    if (t) return t;
    t = [];
    const P = this.pos;
    for (let i = 0; i + 8 < P.length; i += 9) {
      const y0 = P[i + 1], y1 = P[i + 4], y2 = P[i + 7];
      if (Math.min(y0, y1, y2) <= y + 1e-6 && Math.max(y0, y1, y2) >= y - 1e-6) t.push(i);
    }
    this.byY.set(y, t);
    return t;
  }
  // Every hit along the ray from `o` in direction `d` (level), nearest first: distance and the face normal's x and z.
  hits(o: THREE.Vector3, d: THREE.Vector3): { distance: number; nx: number; nz: number }[] {
    const out: { distance: number; nx: number; nz: number }[] = [], P = this.pos;
    this.ray.set(o, d);
    for (const i of this.trisAt(o.y)) {
      this.a.set(P[i], P[i + 1], P[i + 2]); this.b.set(P[i + 3], P[i + 4], P[i + 5]); this.c.set(P[i + 6], P[i + 7], P[i + 8]);
      if (!this.ray.intersectTriangle(this.a, this.b, this.c, true, this.p)) continue;
      const distance = o.distanceTo(this.p);
      if (distance > this.far) continue;
      THREE.Triangle.getNormal(this.a, this.b, this.c, this.nrm);
      out.push({ distance, nx: this.nrm.x, nz: this.nrm.z });
    }
    return out.sort((x, y) => x.distance - y.distance);
  }
  first(o: THREE.Vector3, d: THREE.Vector3) { const h = this.hits(o, d); return h.length ? h[0] : null; }
}
// Whether two doors have the same width, leaves and way in, to within the centimetre that a city's file rounds to.
type DoorKind = Pick<KerbDoor, "half" | "way"> & { wide?: boolean; look?: KerbDoor["look"] };
export function sameDoorKind(d: DoorKind, e: DoorKind): boolean {
  const near = (p = 0, q = 0) => Math.abs(p - q) <= 0.02, v = d.way, w = e.way;
  return near(d.half, e.half) && !!d.wide === !!e.wide && (d.look ?? 0) === (e.look ?? 0) && !v === !w && v?.steps === w?.steps
    && near(v?.run, w?.run) && near(v?.rise, w?.rise) && near(v?.land, w?.land) && near(v?.tread, w?.tread) && near(v?.half, w?.half);
}
