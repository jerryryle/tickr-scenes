// Test: no two front faces of Long Day's geometry share a plane where they overlap. Faces that do
// z-fight: the depth buffer can't tell which is in front, so the board shows a shimmer of both as
// the camera moves. Built here, with each triangle tagged with the functions that drew it
// (wrapping Batch's primitives): every chunk of every city (city.ts makeCityChunkBuilder: blocks,
// streets, the outskirts ring, freeways, elevated lines); the models not built into chunks, each
// on its own (cars, boats, the trucks closed and opened up, the driver and dock worker in each
// pose they take, the crew's gear, every cargo model and carried load, the animals, pedestrians,
// traffic, trains, and the ships and harbour at sea); and the country roads between the cities
// (countryworld.ts), a stretch at a time. Instanced meshes count each instance as placed; a
// two-sided material's faces count both ways, and a back-sided one's the other way. Every pair of triangles facing the same way is checked, neighbouring chunks included: if
// they lie within GAP of one plane and overlap by more than AREA, and differ in colour (by more than SHADE) or material
// (two alike look the same whichever wins), that is a clash. Faces facing each other on one plane
// don't count: the materials draw front faces only, so one of the two is always culled; nor do
// faces turned down near the ground (the bottoms of things standing on it).
// A clash shut inside something solid (a box's face against the next box, the underside of a cap
// inside a building's walls) is listed as hidden and passes (see hidden()).
// Reported grouped by the pair of functions and colours, with the clash's area, how far apart the
// planes are, and a place (world x, y, z) to look.
// Args (all optional): the catalogue cities, by id with commas between (CITIES by default), gap in
// metres (default 0.001: flush; larger lists near-coplanar faces too, for review, without failing),
// a city's index among them to sweep just that one (-1 or "": all; given, the models and roads are
// left out), a piece of a clash's description ("buildPark", "#f2c200") to print the triangles of
// the first few such clashes ("each": the first in sight of each pair of functions; with a
// description, also what each ray met), and how many of ROADS' drives to sweep (default all).
// The parts (each city, the models, the vignettes a few kinds at a time, each road) run side by
// side in worker threads, up to half the cores (COPLANAR_SERIAL: one after another, here).
// The street vignettes (vignettes.ts) are placed in one city (COPLANAR_VIG_CITIES for more),
// run through their first minute, and swept at moments through it.
// COPLANAR_ROADS in the environment ("r64,r12", or "all") sweeps just those world roads, each driven
// both ways, and none of the other parts.
// COPLANAR_SEASON in the environment ("winter/snow") builds the cities and roads in that season.
// COPLANAR_MARVELS in the environment ("arch,wall") sweeps just those marvels of Otherwise, at a few moments of each, for review:
// some of them are moved, cut or hidden by their own shaders, which the sweep does not know, so it lists clashes that are never drawn.
// COPLANAR_CLOCK in the environment (0 to 1) is the moment of their loops that the moving parts of Otherwise's buildings are posed at.
import * as THREE from "three@0.187.0";
import { kerbDoors, makeCityChunkBuilder, pavementObstacles } from "../src/city.ts";
import { CityPlan } from "../src/cityplan.ts";
import { cityDistance, CITY_LO, CITY_HI } from "../src/citylimits.ts";
import { cityById } from "../src/visits.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import type { CityHead } from "../src/cityfile.ts";
import { catalogue } from "../src/world.ts";
import { WORLD_ROADS } from "../src/world-roads.ts";
import { worldDrive } from "../tools/run/drive.ts";
import { Batch } from "../src/geom.ts";
import { CAR_KINDS, carModel } from "../src/cars.ts";
import { boatAt } from "../src/boats.ts";
import type { BoatKind } from "../src/boats.ts";
import { BLOCK, RING } from "../src/grid.ts";
import { Truck, TruckKit } from "../src/truck.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { Character, DRIVER_LOOK, WORKER_LOOK, gesturePose, idlePose, restPose, seatedPose, stoopFor, walkPose } from "../src/character.ts";
import { Crew } from "../src/crew.ts";
import { CARGO_MODELS } from "../src/cargomodels.ts";
import { CARGO } from "../src/cargo.ts";
import { buildCarried } from "../src/loads.ts";
import type { Season } from "../src/climate.ts";
import { Horse, Tractor } from "../src/farm.ts";
import { Cow } from "../src/cow.ts";
import { Figures } from "../src/figure.ts";
import { TrafficView } from "../src/trafficview.ts";
import { Ambient } from "../src/ambient.ts";
import { SeaLife } from "../src/sealife.ts";
import { COUNTRY_CLEAR, CountryWorld } from "../src/countryworld.ts";
import { Vignettes, VIG_KINDS, placeVignette, stepVignette, drawVignette, vignetteWeight } from "../src/vignettes.ts";
import { faceSpan } from "../src/vignettekit.ts";
import type { Vig } from "../src/vignettes.ts";
import { weatherMix } from "../src/climate.ts";
import { mulberry32 } from "../src/rng.ts";
import { ppShadowMaterials } from "../src/city-popup/popup-cards.ts";
import { MARVEL_MAKERS } from "../src/city-surreal/marvel-makers.ts";
import { MARVEL_WAYS, marvelAt, marvelPose } from "../src/city-surreal/marvel-ways.ts";
import type { MarvelId } from "../src/city-surreal/marvels.ts";
import { OW_SHRINK, OW_WAYS, owTracks } from "../src/kit/surreal.ts";

// (The city's doors and pavement for the vignettes, as the scene sets them: cityprobes.ts.)
const streetProbes = { doors: kerbDoors, pavement: pavementObstacles };

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
// (The catalogue cities that seed 1's journey once drew first, and the drives it once made first,
// by world road, whether from its b end, the visit it left, which dresses its scenery, and the
// season to build it in (COPLANAR_SEASON given, that season instead). r73 is built in summer, when
// its pond grows the most lily pads, two of which overlap.)
const CITIES: CityHead[] = (argv[0] ? argv[0].split(",") : ["coastal-twin-peaks-bay", "port-north-harbor", "mainstreet-cedar-junction", "sketch-inkwell", "coastal-seacliff", "fair-futura", "scifi-overpost", "surreal-otherwise"]).map((id) => cityById(id)!);
const ROADS_ONLY = (proc.env.COPLANAR_ROADS as string | undefined) ?? "";
const ROADS: [string, boolean, number, Season][] = ROADS_ONLY
  ? WORLD_ROADS.filter((r) => ROADS_ONLY === "all" || ROADS_ONLY.split(",").includes(r.id)).flatMap((r) => [false, true].map((back): [string, boolean, number, Season] => [r.id, back, 0, "autumn"]))
  : [["r73", true, 1, "summer"], ["r45", false, 6, "autumn"], ["r77", false, 7, "autumn"]];
const SHADE = 8;   // of 255: one paint shaded by its height (Batch.shadeFrom) differs so much from face to face, which no one sees
const GAP = argv[1] ? Number(argv[1]) : 0.001, FAIL_GAP = 0.001;
// (Environment: COPLANAR_SEASON, e.g. "winter/snow", builds the cities and roads in that season
// and weather instead of autumn's.)
const SEASON = ((proc.env.COPLANAR_SEASON as string | undefined) ?? "autumn/clear").split("/") as [Season, string];
const ONLY = argv[2] ? Number(argv[2]) : -1;   // just this city (0-based), to look closer
const DETAIL = argv[3] ?? "";                  // print the triangles of the first few clashes whose key has this in it
const LAND = new Set(["buildSegment < update", "pondCell < buildSegment"]);   // what draws the country's land (countryworld.ts)
let detailed = 0, DEBUG_RAYS = false;
const shown = new Set<string>();               // (DETAIL "each": one of each pair of functions)
const AREA = 0.01;           // m²: smaller overlaps (a sliver where two edges meet; 10 cm square is about a pixel
                             // across at 10 m on the board) are let be
const COS = Math.cos(0.5 * Math.PI / 180);   // facing the same way: within half a degree
const CELL = 8;              // m: the spatial hash's cell
const DOWN_LOW = 1.2;        // m over the ground: faces turned down below this go unseen (see trianglesOf)

// ---- provenance: which functions drew each vertex ------------------------------------------------
// Each outermost call of a Batch primitive records the vertex count it began at and the first two
// callers outside geom.ts; build() writes them on the mesh's vertices as an
// attribute, which stays with a vertex that is moved later (popup-cards.ts ppShare).
const PRIMS = ["box", "boxFaces", "boxR", "span", "cyl", "cone", "ico", "prism", "wall", "tri", "poly", "boxOpen", "stamp"];
let depth = 0;
const BP = Batch.prototype as any;
const sites = new WeakMap<object, [number, string][]>(), siteNames = ["?"], siteIds = new Map<string, number>();
const siteId = (name: string) => siteIds.get(name) ?? (siteIds.set(name, siteNames.length), siteNames.push(name) - 1);
function caller(): string {
  // (Read from the stack's call sites: writing the stack out as text took most of the test's time.)
  const E = Error as any, was = E.prepareStackTrace;
  E.prepareStackTrace = (_: unknown, sites: unknown) => sites;
  const calls = new Error().stack as unknown as any[];
  E.prepareStackTrace = was;
  const out: string[] = [];
  for (const c of calls) {
    const fn: string | null = c.getFunctionName(), type: string | null = c.isToplevel() || c.isConstructor() ? null : c.getTypeName();
    const name = !type ? fn ?? "?" : !fn ? `${type}.<anonymous>` : fn.startsWith(type) ? fn : `${type}.${fn}`;
    if (/^(Batch\.|Object\.|wrapped|caller|Generator\.|Array\.)/.test(name) || name === "?") continue;
    out.push(name.replace(/^.*\./, "")); if (out.length === 2) break;
  }
  return out.join(" < ") || "?";
}
for (const k of PRIMS) {
  const f = BP[k]; if (typeof f !== "function") continue;
  BP[k] = function wrapped(this: any, ...a: unknown[]) {
    if (depth === 0) { let s = sites.get(this); if (!s) sites.set(this, s = []); s.push([this.vertexCount, caller()]); }
    depth++; try { return f.apply(this, a); } finally { depth--; }
  };
}
const build0 = BP.build;
BP.build = function (this: any, m: THREE.Material) {
  const s = sites.get(this) ?? [], fine: number[] = [...this.fine]; sites.delete(this);
  const mesh = build0.call(this, m);
  if (mesh) {
    const id = new Float32Array(mesh.geometry.attributes.position.count);
    s.forEach(([from, name], i) => id.fill(siteId(name), from, s[i + 1]?.[0]));
    // (build puts the fine vertices last: the names go with them.)
    const near: number[] = [], far: number[] = [];
    for (let i = 0, at = 0; i <= fine.length; at = fine[i + 1], i += 2) { near.push(...id.slice(at, fine[i] ?? id.length)); if (i < fine.length) far.push(...id.slice(fine[i], fine[i + 1])); }
    if (fine.length) id.set([...near, ...far]);
    mesh.geometry.setAttribute("aSite", new THREE.BufferAttribute(id, 1));
  }
  return mesh;
};
BP.take = ((t) => function (this: any) { sites.delete(this); return t.call(this); })(BP.take);

// ---- triangles ----------------------------------------------------------------------------------
// Faces drawn without a normal, which a box with no thickness has: they are lit as pure black, whatever their colour. Each site's count and a place.
const unlit = new Map<string, [number, number[]]>();
interface Tri { p: number[]; n: [number, number, number]; d: number; col: number; mat: number; site: string; lo: number[]; hi: number[] }
const matIds = new Map<string, number>();
const tmpC = new THREE.Color();   // (vertex colours are linear: reported as the sRGB hex they were given as)
const hex = (r: number, g: number, b: number) => tmpC.setRGB(r, g, b, THREE.LinearSRGBColorSpace).getHex();
// The moving parts of Otherwise's buildings (surreal-moving.ts), whose vertex shader puts each in its track's frame: the same done here, at
// COPLANAR_CLOCK of the clock's hour (0 to 1). Null for a picture that holds from wherever the eye is, whose depths are the eye's.
const CLOCK = Number(proc.env.COPLANAR_CLOCK ?? 0.71);
function posedPart(g: THREE.BufferGeometry, i: number, v: THREE.Vector3): THREE.Vector3 | null {
  const at = g.attributes.aTrackAt, dir = g.attributes.aTrackDir, how = g.attributes.aTrack, amount = how.getX(i), T = owTracks()[Math.floor(amount / 16)];
  if (T.way === OW_WAYS.gate || T.way === OW_WAYS.mill) return null;
  const turn = CLOCK * how.getY(i) + how.getZ(i), f = (turn - Math.floor(turn)) * T.frames, a = Math.floor(f), b = a + 1 < T.frames ? a + 1 : T.loop ? 0 : a, from = (amount % 16) * T.frames;
  const M = Array.from({ length: 12 }, (_, k) => T.data[(from + a) * 12 + k] * (1 - f + a) + T.data[(from + b) * 12 + k] * (f - a));
  const dx = dir.getX(i), dz = dir.getY(i), wide = Math.hypot(dx, dz), c = dx / wide, s = dz / wide, rx = v.x - at.getX(i), rz = v.z - at.getZ(i);
  const p = [(c * rx + s * rz) / wide, v.y - at.getY(i), c * rz - s * rx];
  if (T.way === OW_WAYS.ball) {   // (a block that becomes a ball as its frame shrinks)
    const out = Math.min(1, Math.max(0, (1 - Math.hypot(M[0], M[4], M[8])) / OW_SHRINK)), l = Math.hypot(p[0], p[1], p[2]) || 1, r = g.attributes.aAux.getX(i) / (1 - OW_SHRINK * out);
    if (out > 0) p.forEach((q, k) => { p[k] = q + (q / l * r - q) * out; });
  }
  const [x, y, z] = [0, 4, 8].map((r) => M[r] * p[0] + M[r + 1] * p[1] + M[r + 2] * p[2] + M[r + 3]);
  return v.set(at.getX(i) + c * x * wide - s * z, at.getY(i) + y, at.getZ(i) + s * x * wide + c * z);
}
// (`ground`: the height of the land at a place, for a town on hills.)
function trianglesOf(root: THREE.Object3D, out: Tri[], ground: (x: number, z: number) => number = () => 0) {
  root.updateMatrixWorld(true);
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3();
  root.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.some((m) => (m.transparent && !m.depthWrite) || !m.depthTest || !m.depthWrite)) return;   // (blended without depth: no z-fight)
    if (mats.some((m) => ppShadowMaterials().includes(m))) return;   // (the pop-up cards' shadows, which the GPU lays on the page: authored where the cards stand)
    const both = mats.some((m) => m.side === THREE.DoubleSide);   // (seen from either side: each face both ways)
    const back = !both && mats.every((m) => m.side === THREE.BackSide);   // (seen from behind only: each face turned round)
    // (Materials told apart by how they shade: the shared vertex-coloured Lambert ones look alike.)
    const mk = `${mats[0].type}:${(mats[0] as any).map ? (mats[0] as any).map.uuid : ""}`;
    const mat = matIds.get(mk) ?? (matIds.set(mk, matIds.size), matIds.size - 1);
    const g = mesh.geometry, pos = g.attributes.position, col = g.attributes.color, idx = g.index;
    const mc = (mats[0] as any).color as THREE.Color | undefined;
    const count = idx ? idx.count : pos.count, at = g.attributes.aSite;
    // (Instanced: each instance placed and tinted as drawn; none placed yet, the model once.)
    const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? mesh as THREE.InstancedMesh : null;
    const n = inst && inst.count > 0 ? inst.count : 1, im = new THREE.Matrix4(), M = new THREE.Matrix4(), ic = new THREE.Color();
    for (let k = 0; k < n; k++) {
      M.copy(mesh.matrixWorld);
      if (inst && inst.count > 0) { inst.getMatrixAt(k, im); M.multiply(im); }
      const tint = inst && inst.count > 0 && inst.instanceColor ? (inst.getColorAt(k, ic), ic) : null;
      for (let i = 0; i + 2 < count; i += 3) {
        const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, iC = idx ? idx.getX(i + 2) : i + 2;
        v[0].fromBufferAttribute(pos, ia); v[1].fromBufferAttribute(pos, ib); v[2].fromBufferAttribute(pos, iC);
        if (g.attributes.aTrackAt && !(posedPart(g, ia, v[0]) && posedPart(g, ib, v[1]) && posedPart(g, iC, v[2]))) continue;
        for (const q of v) q.applyMatrix4(M);
        e1.subVectors(v[1], v[0]); e2.subVectors(v[2], v[0]); nn.crossVectors(e1, e2);
        const L = nn.length(); if (L < 1e-6) continue;   // (degenerate)
        nn.divideScalar(L);
        const N = g.attributes.normal, site = at ? siteNames[at.getX(ia)] : mesh.name || (g.attributes.aTrackAt ? "moving" : "(unbatched)");
        if (N && L > 2 * AREA && Math.hypot(N.getX(ia), N.getY(ia), N.getZ(ia)) < 0.5) unlit.set(site, [(unlit.get(site)?.[0] ?? 0) + 1, v[0].toArray()]);
        let c = col ? hex(col.getX(ia), col.getY(ia), col.getZ(ia)) : mc ? mc.getHex() : 0;
        if (tint) c = hex((col ? col.getX(ia) : 1) * tint.r, (col ? col.getY(ia) : 1) * tint.g, (col ? col.getZ(ia) : 1) * tint.b);
        for (const sg of both ? [1, -1] : back ? [-1] : [1]) {
          const q = sg > 0 ? [v[0], v[1], v[2]] : [v[0], v[2], v[1]], nx = nn.x * sg, ny = nn.y * sg, nz = nn.z * sg;
          // (A face turned down near the ground is only seen from below it, where no camera goes:
          // the director keeps the camera 1.3 m up or more.)
          if (ny < -0.5 && v.every((q) => q.y - ground(q.x, q.z) < DOWN_LOW)) continue;
          const p = [q[0].x, q[0].y, q[0].z, q[1].x, q[1].y, q[1].z, q[2].x, q[2].y, q[2].z];
          out.push({ p, n: [nx, ny, nz], d: nx * v[0].x + ny * v[0].y + nz * v[0].z, col: c, mat, site,
            lo: [Math.min(p[0], p[3], p[6]), Math.min(p[1], p[4], p[7]), Math.min(p[2], p[5], p[8])],
            hi: [Math.max(p[0], p[3], p[6]), Math.max(p[1], p[4], p[7]), Math.max(p[2], p[5], p[8])] });
        }
      }
    }
  });
}

// Area of triangle a and triangle b's overlap, both projected along a's normal (convex clipping).
function overlap(a: Tri, b: Tri): { area: number; at: number[] } {
  const n = a.n, ax = Math.abs(n[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = [n[1] * ax[2] - n[2] * ax[1], n[2] * ax[0] - n[0] * ax[2], n[0] * ax[1] - n[1] * ax[0]];
  const ul = Math.hypot(u[0], u[1], u[2]); u[0] /= ul; u[1] /= ul; u[2] /= ul;
  const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const proj = (t: Tri) => [0, 3, 6].map((k) => [t.p[k] * u[0] + t.p[k + 1] * u[1] + t.p[k + 2] * u[2], t.p[k] * w[0] + t.p[k + 1] * w[1] + t.p[k + 2] * w[2]] as [number, number]);
  const ccw = (q: [number, number][]) => { const A = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]); return A < 0 ? q.reverse() : q; };
  let poly = ccw(proj(a)); const clip = ccw(proj(b));
  for (let i = 0; i < 3 && poly.length; i++) {
    const [p0, p1] = [clip[i], clip[(i + 1) % 3]];
    const side = (q: [number, number]) => (p1[0] - p0[0]) * (q[1] - p0[1]) - (p1[1] - p0[1]) * (q[0] - p0[0]);
    const next: [number, number][] = [];
    for (let j = 0; j < poly.length; j++) {
      const c = poly[j], d = poly[(j + 1) % poly.length], sc = side(c), sd = side(d);
      if (sc >= 0) next.push(c);
      if ((sc >= 0) !== (sd >= 0)) { const t = sc / (sc - sd); next.push([c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t]); }
    }
    poly = next;
  }
  let A = 0, cu = 0, cw = 0;
  for (let i = 0; i < poly.length; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]; A += x0 * y1 - x1 * y0; cu += x0 / poly.length; cw += y0 / poly.length; }
  const at = [0, 1, 2].map((k) => u[k] * cu + w[k] * cw + n[k] * a.d);
  return { area: Math.abs(A) / 2, at };
}

// How far above `o` the country's land is (Infinity: none within 24 m).
function landAbove(tris: Tri[], grid: Map<string, number[]>, o: number[]): number {
  let best = Infinity;
  for (let s = 0; s <= 24; s += CELL) for (const i of grid.get(`${Math.floor(o[0] / CELL)},${Math.floor((o[1] + s) / CELL)},${Math.floor(o[2] / CELL)}`) ?? []) {
    const t = tris[i], p = t.p; if (!LAND.has(t.site) || t.n[1] < 0.1) continue;
    const side = [0, 3, 6].map((k) => { const m = (k + 3) % 9; return (p[m] - p[k]) * (o[2] - p[k + 2]) - (p[m + 2] - p[k + 2]) * (o[0] - p[k]); });
    if (Math.min(...side) < 0 && Math.max(...side) > 0) continue;
    const y = (t.d - t.n[0] * o[0] - t.n[2] * o[2]) / t.n[1] - o[1];
    if (y > 0.003 && y < best) best = y;
  }
  return best;
}
// Whether a clash at `at` (on a face turned to `n`) is out of sight: inside something solid. From
// just in front of the face, rays out along the face's normal, up, level and up at a slant: along
// each, the faces it passes out through the back of less those it passes in through the front
// count the solids the spot is inside (overlapping ones too). If most rays find it inside one,
// it is shut in.
const RAY = 120, R2 = Math.SQRT1_2, R3 = 1 / Math.sqrt(3);
const RAYS = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [R2, 0, R2], [R2, 0, -R2], [-R2, 0, R2], [-R2, 0, -R2],
  [R3, R3, R3], [R3, R3, -R3], [-R3, R3, R3], [-R3, R3, -R3]];
function insideCount(tris: Tri[], grid: Map<string, number[]>, o: number[], d: number[]): number {
  const tested = new Set<number>(), hits = new Map<string, number>();
  for (let s = 0; s <= RAY; s += CELL / 2) {
    const k = `${Math.floor((o[0] + d[0] * s) / CELL)},${Math.floor((o[1] + d[1] * s) / CELL)},${Math.floor((o[2] + d[2] * s) / CELL)}`;
    for (const i of grid.get(k) ?? []) {
      if (tested.has(i)) continue; tested.add(i);
      const p = tris[i].p;
      const e1 = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], e2 = [p[6] - p[0], p[7] - p[1], p[8] - p[2]];
      const h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
      const det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(det) < 1e-12) continue;
      const f = 1 / det, sv = [o[0] - p[0], o[1] - p[1], o[2] - p[2]];
      const u = f * (sv[0] * h[0] + sv[1] * h[1] + sv[2] * h[2]); if (u < 0 || u > 1) continue;
      const q = [sv[1] * e1[2] - sv[2] * e1[1], sv[2] * e1[0] - sv[0] * e1[2], sv[0] * e1[1] - sv[1] * e1[0]];
      const v = f * (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]); if (v < 0 || u + v > 1) continue;
      const t = f * (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]);
      if (t <= 1e-5 || t >= RAY) continue;
      const n = tris[i].n, out = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0 ? 1 : -1;
      // (A ray through an edge meets both triangles there: counted once.)
      hits.set(`${t.toFixed(4)}:${out}`, out);
    }
  }
  let c = 0; for (const v of hits.values()) c += v;
  return c;
}
// How far below `o` the nearest face turned up is (Infinity: none within RAY).
function groundBelow(tris: Tri[], grid: Map<string, number[]>, o: number[]): number {
  const d = [0, -1, 0], tested = new Set<number>();
  let best = Infinity;
  for (let s = 0; s <= 4; s += CELL / 2) {
    for (const i of grid.get(`${Math.floor(o[0] / CELL)},${Math.floor((o[1] - s) / CELL)},${Math.floor(o[2] / CELL)}`) ?? []) {
      if (tested.has(i)) continue; tested.add(i);
      const t = tris[i]; if (t.n[1] < 0.3) continue;
      const p = t.p, e1 = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], e2 = [p[6] - p[0], p[7] - p[1], p[8] - p[2]];
      const h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
      const det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(det) < 1e-12) continue;
      const f = 1 / det, sv = [o[0] - p[0], o[1] - p[1], o[2] - p[2]];
      const u = f * (sv[0] * h[0] + sv[1] * h[1] + sv[2] * h[2]); if (u < 0 || u > 1) continue;
      const q = [sv[1] * e1[2] - sv[2] * e1[1], sv[2] * e1[0] - sv[0] * e1[2], sv[0] * e1[1] - sv[1] * e1[0]];
      const v = f * (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]); if (v < 0 || u + v > 1) continue;
      const tt = f * (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]);
      if (tt > 1e-4 && tt < best) best = tt;
    }
  }
  return best;
}
// (The country's land is a sheet with nothing at its sides, so rays do not find what lies under it
// shut in. Two faces of the land itself are out of sight where another sheet of it lies over them, as
// inside a bend (country.ts landSink), and so is a face turned down that is sunk into the ground.)
function hidden(tris: Tri[], grid: Map<string, number[]>, at: number[], n: number[], land = false): boolean {
  if (land || n[1] < -0.5) {
    const under = landAbove(tris, grid, at);
    if (under < (land ? Infinity : DOWN_LOW)) return true;
    if (land) return false;
  }
  // (A face turned down with ground under it within DOWN_LOW is seen only from below that
  // ground's level, where no camera goes: the country's land is not at y = 0.)
  if (n[1] < -0.5 && groundBelow(tris, grid, [at[0], at[1] - 0.003, at[2]]) < DOWN_LOW) return true;
  const o = [at[0] + n[0] * 0.003, at[1] + n[1] * 0.003, at[2] + n[2] * 0.003];
  let shut = 0, rays = 0;
  for (const d of [n, ...RAYS]) {
    if (d !== n && d[0] * n[0] + d[1] * n[1] + d[2] * n[2] < -0.2) continue;   // (back through the face itself: never out of sight)
    if (d !== n && d[0] * n[0] + d[1] * n[1] + d[2] * n[2] > 0.99) continue;   // (n itself already)
    rays++; const k = insideCount(tris, grid, o, d); if (k > 0) shut++; if (DEBUG_RAYS) console.log(`      ray ${d.join(",")}: inside ${k}`);
  }
  return shut * 2 > rays;
}

// (Up to SAMPLE of a group's clashes are looked at for whether they can be seen: a group with
// no more than a quarter of them in sight is listed as hidden, and doesn't fail the test. Ray
// tests misjudge now and then: an odd one in sight is let be.)
const SAMPLE = 16, IN_SIGHT = COUNTRY_CLEAR + 40;   // (the camera is near the truck, not at it)
interface Clash { key: string; area: number; n: number; gap: number; at: number[]; style: string; looked: number; seen: number }
// (`fresh`: only pairs with at least one of the first `fresh` triangles: what's new, against
// itself and the rest, the rest not against itself again. `from`: where the truck is on a country
// road; what is further off than IN_SIGHT is lost in the fog, and may lack the stretches of land not yet built.)
function sweep(tris: Tri[], style: string, clashes: Map<string, Clash>, fresh = 0, from?: { x: number; z: number }) {
  const grid = new Map<string, number[]>();
  tris.forEach((t, i) => {
    for (let x = Math.floor(t.lo[0] / CELL); x <= Math.floor(t.hi[0] / CELL); x++)
      for (let y = Math.floor(t.lo[1] / CELL); y <= Math.floor(t.hi[1] / CELL); y++)
        for (let z = Math.floor(t.lo[2] / CELL); z <= Math.floor(t.hi[2] / CELL); z++) {
          const k = `${x},${y},${z}`; let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(i);
        }
  });
  for (const [ck, cell] of grid) {
    const C = ck.split(",").map(Number);
    for (let i = 0; i < cell.length; i++) for (let j = i + 1; j < cell.length; j++) {
      if (fresh && cell[i] >= fresh && cell[j] >= fresh) continue;
      const a = tris[cell[i]], b = tris[cell[j]];
      if (a.mat === b.mat && [16, 8, 0].every((q) => Math.abs((a.col >> q & 255) - (b.col >> q & 255)) <= SHADE)) continue;
      if (a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < COS) continue;
      // (b's corners off a's plane: all within GAP)
      let gap = 0;
      for (let k = 0; k < 9; k += 3) gap = Math.max(gap, Math.abs(a.n[0] * b.p[k] + a.n[1] * b.p[k + 1] + a.n[2] * b.p[k + 2] - a.d));
      if (gap > GAP) continue;
      if (a.lo[0] > b.hi[0] + GAP || b.lo[0] > a.hi[0] + GAP || a.lo[1] > b.hi[1] + GAP || b.lo[1] > a.hi[1] + GAP || a.lo[2] > b.hi[2] + GAP || b.lo[2] > a.hi[2] + GAP) continue;
      if (from && Math.hypot((a.lo[0] + a.hi[0]) / 2 - from.x, (a.lo[2] + a.hi[2]) / 2 - from.z) > IN_SIGHT) continue;
      if (C.some((c, k) => c !== Math.floor(Math.max(a.lo[k], b.lo[k]) / CELL))) continue;   // (a pair shares several cells: looked at in the first of them)
      const ov = overlap(a, b), A = ov.area; if (A < AREA) continue;
      const [s, t] = a.site < b.site ? [a, b] : [b, a];
      const axis = Math.abs(a.n[1]) > 0.99 ? (a.n[1] > 0 ? "up" : "down") : "side";
      const key = `${style}  ${s.site} #${s.col.toString(16).padStart(6, "0")}  /  ${t.site} #${t.col.toString(16).padStart(6, "0")}  (${axis})`;
      const plain = `${s.site} / ${t.site} (${axis})`;
      if (DETAIL === "each" ? !shown.has(plain) && !hidden(tris, grid, ov.at, a.n) && !!shown.add(plain) : DETAIL && key.includes(DETAIL) && detailed++ < 8) {
        const f = (t: Tri) => `x ${t.lo[0].toFixed(2)}..${t.hi[0].toFixed(2)} y ${t.lo[1].toFixed(3)}..${t.hi[1].toFixed(3)} z ${t.lo[2].toFixed(2)}..${t.hi[2].toFixed(2)}`;
        if (DETAIL !== "each") { DEBUG_RAYS = true; hidden(tris, grid, ov.at, a.n); DEBUG_RAYS = false; }
        console.log(`  ${key}  at ${ov.at.map((v) => v.toFixed(2)).join(", ")}\n    ${s.site}: ${f(s)}\n    ${t.site}: ${f(t)}  (overlap ${A.toFixed(2)} m²)`);
      }
      let c = clashes.get(key);
      if (c) { c.area += A; c.n++; c.gap = Math.min(c.gap, gap); }
      else clashes.set(key, c = { key, area: A, n: 1, gap, at: ov.at, style, looked: 0, seen: 0 });
      if (c.looked < SAMPLE) { c.looked++; if (!hidden(tris, grid, ov.at, a.n, LAND.has(s.site) && LAND.has(t.site))) { if (!c.seen) c.at = ov.at; c.seen++; } }
    }
  }
}

// ---- the parts, run side by side ------------------------------------------------------------
// Each part (a city, the models, a city's vignettes a handful of kinds at a time, a country road)
// builds and sweeps on its own; they run in worker threads, as many at once as the machine has
// cores and memory for, and their clashes are put together after. (With a city named, or
// COPLANAR_SERIAL, all in this thread: for looking closer.)
const mat = { ground: new THREE.MeshLambertMaterial({ vertexColors: true }), solid: new THREE.MeshLambertMaterial({ vertexColors: true }), lamp: new THREE.MeshLambertMaterial({ vertexColors: true }) };
const VIG_GROUP = 6;   // vignette kinds a part
const MARVEL_MOMENTS = 4;
function runPart(part: string, clashes: Map<string, Clash>) {
  runBare(part, clashes);
  // (Put among the clashes, as flush ones in sight, so that they fail the test.)
  for (const [site, [n, at]] of unlit) clashes.set(`${part} ${site}`, { key: `${part}  ${site} draws faces with no normal`, area: 0, n, gap: 0, at, style: part, looked: 1, seen: 1 });
  unlit.clear();
}
function runBare(part: string, clashes: Map<string, Clash>) {
  const [what, a, b] = part.split(":"), N = Number(a);
  if (what === "city") {
  {
    const F = CITIES[N], style = cityStyleOf(F), plan = new CityPlan(F.key, style), sid = style.id;
    plan.climate = { season: SEASON[0], weather: SEASON[1] as any, snowCover: /snow/.test(SEASON[1]) };
    const build = makeCityChunkBuilder(mat, plan, null, false);
    const tris: Tri[] = [];
    let chunks = 0;
    for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
      if (cityDistance(cx, cz) > RING) continue;
      const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next();
      const g = r.value; if (!g) continue;
      g.position.set(cx * BLOCK, 0, cz * BLOCK); trianglesOf(g, tris, (x, z) => plan.ground.at(x, z)); chunks++;
    }
    sweep(tris, sid, clashes);
    console.log(`city ${N} (${sid}): ${chunks} chunks, ${tris.length} triangles`);
  }
  } else if (what === "models") {
  // The car models (cars.ts: traffic, and parked ones stamped into chunks), each on its own, apart,
  // and up off the ground (a parked car on a garage deck shows its underside).
  {
    const tris: Tri[] = [], b = new Batch();
    CAR_KINDS.forEach((k, i) => { carModel(b, k, 0xb22222); const m = b.build(mat.solid)!; m.position.set(i * 12, 2, 0); trianglesOf(m, tris); });
    sweep(tris, "cars", clashes);
    // And the boats (boats.ts: moored, and on the country road's water), spread out likewise.
    const boats: BoatKind[] = ["cruiser", "narrowboat", "sailboat", "rowboat", "canoe", "kayak", "jetski"], bt: Tri[] = [];
    boats.forEach((k, i) => { boatAt(b, k, i * 30, 2, 0, 0, 0x2f4f3a); const m = b.build(mat.solid)!; trianglesOf(m, bt); });
    sweep(bt, "boats", clashes);
  }
  // Everything else that isn't built into a chunk, each thing on its own, spread out and up off
  // the ground: the trucks, the people and animals, the traffic and the trains (each kind's model:
  // the meshes as built, instanced ones once), and the ships and boats at sea.
  {
    const objs = (label: string, list: THREE.Object3D[]) => {
      const tris: Tri[] = [];
      list.forEach((o, i) => { const g = new THREE.Group(); g.add(o); o.visible = true; g.position.set(i * 60, 2, 0); trianglesOf(g, tris); g.remove(o); });
      sweep(tris, label, clashes);
      console.log(`${label}: ${list.length} things, ${tris.length} triangles`);
    };
    const fresh = (make: (sc: THREE.Scene) => unknown) => { const sc = new THREE.Scene(); make(sc); return [...sc.children]; };
    const kit = new TruckKit();
    const models: TruckModel[] = ["box16", "box26", "reefer", "tractor", "flatbed"];
    objs("trucks", models.map((m) => new Truck(kit, m, null).root));
    // (And opened up: the roll-up or swing doors, the ramp out, the lift gate down, the cab door,
    // the trailer's doors; half way and all the way.)
    for (const f of [0.5, 1]) objs(`trucks open ${f}`, models.map((m) => {
      const t = new Truck(kit, m, null) as any;
      t.rearDoor = f; t.ramp = f; t.liftgate = f; t.liftgateDrop = f; t.cabDoor = f; t.trailerLeafL = f; t.trailerLeafR = f;
      t.update(0, 0); return t.root;
    }));
    // The driver and the dock worker in the poses they take: standing, walking (through a stride),
    // seated at the wheel, stooping to a load low and high, and each gesture.
    const posed = (look: typeof DRIVER_LOOK, vest: boolean, P: ReturnType<typeof restPose>) => { const c = new Character(mat.solid, look, vest); c.apply(P); return c.root; };
    const poses: ReturnType<typeof restPose>[] = [restPose(), idlePose(1.3, restPose()), seatedPose(restPose(), 0.3)];
    for (let ph = 0; ph < 1; ph += 0.125) poses.push(walkPose(ph, idlePose(0, restPose())));
    for (const [h, ahead] of [[0.2, 0.5], [0.9, 0.4], [1.4, 0.3]]) poses.push(stoopFor(restPose(), h, ahead));
    for (const g of ["clipboard", "wave", "point", "strap", "reach", "stow", "climb"] as const) for (const t of [0.3, 1.1]) { try { poses.push(gesturePose(g as any, t, restPose())); } catch { /* not a gesture */ } }
    objs("poses", [...poses.map((P) => posed(DRIVER_LOOK, false, P)), ...poses.map((P) => posed(WORKER_LOOK, true, P))]);
    // The crew's gear (crew.ts: the hand truck, dolly, pallet jack, forklift and the rest).
    objs("crew gear", fresh((sc) => new Crew(sc, mat.solid)));
    // Every cargo model in four variants, and every cargo carried.
    objs("cargo", Object.entries(CARGO_MODELS).flatMap(([, m]) => [0, 1, 2, 3].map((i) => { const b = new Batch(); m.build(b, 0, 0, 0, i); return b.build(mat.solid) ?? new THREE.Group(); })));
    // (Each posed as it moves, if it does: a penguin's head out of its crate.)
    objs("loads", CARGO.flatMap((c) => [0, 1].map((v) => { try { const L = buildCarried(c.id, mat.solid, 1, v); L.animate?.(0.4); return L.group; } catch { return new THREE.Group(); } })));
    objs("people", [new Character(mat.solid, DRIVER_LOOK).root, new Character(mat.solid, WORKER_LOOK, true).root,
      ...([0, 1, 2] as const).map((c) => new Cow(mat.solid, c).root), new Horse(mat.solid).root, new Tractor(mat.solid, mat.lamp).root,
      ...fresh((sc) => new Figures(sc, mat.solid, 1))]);
    objs("traffic", fresh((sc) => new TrafficView(sc, mat.solid, mat.solid.clone(), null)));
    objs("trains", fresh((sc) => new Ambient(sc, mat.solid)));
    // (A town on the sea's: the first of CITIES that is, else of the catalogue.)
    for (const F of [...CITIES, ...catalogue()]) {
      const plan = new CityPlan(F.key, cityStyleOf(F));
      if (plan.outline.sea === null) continue;
      const w = new THREE.Group(), sl = new SeaLife(w, mat.solid); sl.build(plan);
      objs("sea", [...w.children]); break;
    }
  }
  } else if (what === "vig") {
    const kinds = VIG_KINDS.slice(Number(b) * VIG_GROUP, (Number(b) + 1) * VIG_GROUP);
  // The street vignettes (vignettes.ts): each kind placed on a block of the first city of each
  // style where it can be (at a few hours and in a few weathers, as it needs), run through its
  // first VIG_T seconds and drawn every VIG_DT, each moment swept with the chunks round it.
  {
    const VIG_T = 70, VIG_DT = 2.5, sc = new THREE.Scene();
    const F = new Figures(sc, mat.solid, 2400, 0, { material: mat.solid, cap: 64 }), V = new Vignettes(streetProbes);
    const ctxs = [{ hour: 12, weather: "clear" }, { hour: 16, weather: "rain" }, { hour: 22, weather: "clear" }, { hour: 9, weather: "snow" }, { hour: 7.5, weather: "clear" }, { hour: 15.2, weather: "clear" }];
    const placed = new Map<string, number>();
    {
      const C = CITIES[N], style = cityStyleOf(C), plan = new CityPlan(C.key, style), G = plan.graph, sid = style.id;
      const chunks = new Map<string, Tri[]>(), build = makeCityChunkBuilder(mat, plan, null, false);
      const chunkTris = (cx: number, cz: number) => {
        const key = `${cx},${cz}`; let t = chunks.get(key);
        if (!t) { t = []; const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next(); if (r.value) { r.value.position.set(cx * BLOCK, 0, cz * BLOCK); trianglesOf(r.value, t, (x, z) => plan.ground.at(x, z)); } chunks.set(key, t); }
        return t;
      };
      const r = mulberry32(977 + N), blocks = G.blocks.filter((b) => b.inCity);
      for (const k of kinds) for (const cx of ctxs) {
        const snow = cx.weather === "snow";
        plan.climate = { season: snow ? "winter" : "summer", weather: cx.weather as any, snowCover: snow };
        const c = { plan, hour: cx.hour, w: weatherMix(cx.weather as any), season: plan.climate.season, snow, probes: streetProbes };
        let v: Vig | null = null;
        // (A parking ticket comes only for the truck parked at a kerb: stepped for with one there.)
        if (k === "ticket" && cx.hour === 12) {
          for (let tries = 0; tries < 40 && !v; tries++) {
            const B = blocks[Math.floor(r() * blocks.length)], f = B.sides[Math.floor(r() * B.sides.length)], sp = faceSpan(G, f);
            const p = G.facePt(f, (sp.a0 + sp.a1) / 2, -sp.kerb - 1.5), H = G.facePt(f, (sp.a0 + sp.a1) / 2 + 1, -sp.kerb - 1.5);
            const parked = { x: p.x, z: p.z, h: Math.atan2(-(H.z - p.z), H.x - p.x), cabX: p.x, cabZ: p.z };
            const W = new Vignettes(streetProbes); W.reset(Math.floor(r() * 2 ** 31));
            for (let i = 0; i < 3000 && !v; i++) {
              W.step({ plan, simTime: i * 0.1, prs: [], focus: { x: p.x, z: p.z }, truck: [], cars: [], peds: [], parked, busy: new Set(), hour: 12.5 });
              v = ((W as any).list as Vig[]).find((q) => q.k === "ticket") ?? null;
            }
          }
        }
        for (let tries = 0; tries < 400 && !v && k !== "ticket"; tries++) {
          const B = blocks[Math.floor(r() * blocks.length)], side = Math.floor(r() * B.sides.length);
          if (vignetteWeight(k, plan.district(B.kx, B.kz), c) <= 0) continue;   // (only where it would come)
          const w: Vig = { k, bx: B.kx, bz: B.kz, side, a: faceSpan(G, B.sides[side]).mid, n: -1, t: 0, pt: 0, on: true, seed: Math.floor(r() * 2 ** 31), c: [], st: [0, 0], pst: [0, 0], rel: 0 };
          try { if (placeVignette(w, c, V)) v = w; } catch { /* not here */ }
        }
        if (!v) continue;
        placed.set(k, (placed.get(k) ?? 0) + 1);
        if (v.pst.length !== v.st.length) v.pst = v.st.slice();
        // (A moment's clashes count only if they're still there a tenth of a second on: moving
        // figures pass through one plane for an instant, which doesn't show; standing ones stay.)
        const moment = (into: Map<string, Clash>) => {
          const tris: Tri[] = [];
          sc.updateMatrixWorld(true); trianglesOf(sc, tris);
          if (!tris.length) return;
          // (And the city round it, within 15 m of what it drew: what it drew is checked against
          // that and itself, not the city against itself again.)
          const fresh = tris.length, M = 15;
          let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
          for (const q of tris) { x0 = Math.min(x0, q.lo[0]); x1 = Math.max(x1, q.hi[0]); z0 = Math.min(z0, q.lo[2]); z1 = Math.max(z1, q.hi[2]); }
          for (let gx = Math.floor((x0 - M) / BLOCK); gx <= Math.floor((x1 + M) / BLOCK); gx++) for (let gz = Math.floor((z0 - M) / BLOCK); gz <= Math.floor((z1 + M) / BLOCK); gz++)
            for (const q of chunkTris(gx, gz)) if (q.hi[0] > x0 - M && q.lo[0] < x1 + M && q.hi[2] > z0 - M && q.lo[2] < z1 + M) tris.push(q);
          sweep(tris, `vig ${k}`, into, fresh);
        };
        for (let t = 0; t <= VIG_T; t += VIG_DT) {
          try { while (v.t < t) stepVignette(v, { ...c, simTime: v.t }, V); } catch { break; }
          const now = new Map<string, Clash>();
          F.begin(); drawVignette(F, v, v.t, { hour: cx.hour, night: cx.hour >= 20 || cx.hour < 5, st: v.st }); F.end_();
          moment(now);
          if (![...now.values()].some((q) => q.seen && q.gap <= FAIL_GAP)) { for (const [key, q] of now) if (!clashes.has(key)) clashes.set(key, q); continue; }
          const later = new Map<string, Clash>(), t1 = v.t + 0.1;
          try { while (v.t < t1) stepVignette(v, { ...c, simTime: v.t }, V); } catch { /* as it is */ }
          F.begin(); drawVignette(F, v, v.t, { hour: cx.hour, night: cx.hour >= 20 || cx.hour < 5, st: v.st }); F.end_();
          moment(later);
          for (const [key, q] of now) if (!(q.seen && q.gap <= FAIL_GAP) || later.has(key)) { const o = clashes.get(key); if (o) { o.area += q.area; o.n += q.n; o.seen += q.seen; o.looked += q.looked; } else clashes.set(key, q); }
        }
      }
      void sid;
    }
    console.log(`vignettes in city ${N}: ${[...placed.entries()].map(([k, n]) => `${k} ${n}`).join(", ")}; never placed: ${kinds.filter((k) => !placed.has(k)).join(", ") || "none"}`);
  }
  } else if (what === "marvel") {
  // One of Otherwise's marvels (marvels.ts), at MARVEL_MOMENTS moments spread over it. A clash counts
  // only if it is still there a tenth of a second on, as with the vignettes.
  {
    const id = a as MarvelId, lit = new THREE.MeshLambertMaterial({ vertexColors: true }), making = MARVEL_MAKERS[id]!({ solid: mat.solid, glow: mat.lamp, facade: lit }, 7);
    let made = making.next(); while (!made.done) made = making.next();
    const show = made.value, W = show.way, P = marvelPose(), eye = new THREE.Vector3();
    const moment = (t: number) => {
      const into = new Map<string, Clash>(), tris: Tri[] = [];
      marvelAt(W, t, P); show.frame(t, P, eye.set(P.x - 13, P.y + 8, P.z), { night: 0, wet: 0, snow: 0 }); trianglesOf(show.root, tris); sweep(tris, `marvel ${id}`, into);
      if (!t) console.log(`marvel ${id}: ${tris.length} triangles`);
      return into;
    };
    for (let i = 0; i < MARVEL_MOMENTS; i++) {
      const t = W.secs * i / (MARVEL_MOMENTS - 1), now = moment(t), open = [...now.values()].some((q) => q.seen && q.gap <= FAIL_GAP), later = open ? moment(t + 0.1) : null;
      for (const [key, q] of now) if (!later || !(q.seen && q.gap <= FAIL_GAP) || later.has(key)) mergeClash(clashes, q);
    }
    show.dispose();
  }
  } else if (what === "road") {
    const R = N;
  // The country roads between the cities (countryworld.ts): drive R of ROADS,
  // built a stretch at a time along its length as the truck would see it, and swept a stretch at
  // a time.
  {
    const sc = new THREE.Scene(), world = new CountryWorld(sc, mat, null), n = R;
    world.exact = true;
    {
      const road = worldDrive(ROADS[R - 1][0], ROADS[R - 1][1], { season: proc.env.COPLANAR_SEASON ? SEASON[0] : ROADS[R - 1][3], visit: ROADS[R - 1][2] });
      world.setRoad(road);
      let segs = 0, tris0 = 0;
      for (let s = 0; s < road.length; s += 300) {
        world.update(0, s, true, false);
        const tris: Tri[] = [];
        sc.updateMatrixWorld(true);
        trianglesOf(sc, tris);
        sweep(tris, ROADS_ONLY ? `${ROADS[R - 1][0]}${ROADS[R - 1][1] ? " back" : ""}` : `road${n}`, clashes, 0, road.center(s, { x: 0, z: 0, h: 0, k: 0 })); segs++; tris0 += tris.length;
      }
      console.log(`road ${n} (${road.key}): ${Math.round(road.length)} m, ${segs} stretches, ${tris0} triangles`);
    }
    world.setRoad(null);
  }
  }
}
function mergeClash(into: Map<string, Clash>, q: Clash) {
  const o = into.get(q.key);
  if (!o) { into.set(q.key, { ...q }); return; }
  o.area += q.area; o.n += q.n; o.gap = Math.min(o.gap, q.gap); if (!o.seen && q.seen) o.at = q.at; o.seen += q.seen; o.looked += q.looked;
}

const wt: any = await import("node:" + "worker_threads"), os: any = await import("node:" + "os");
if (!wt.isMainThread) {
  // A worker: one part, its clashes back.
  const clashes = new Map<string, Clash>();
  runPart(wt.workerData as string, clashes);
  wt.parentPort.postMessage([...clashes.values()]);
} else {
  const clashes = new Map<string, Clash>();
  const VIG_ONLY = !!proc.env.COPLANAR_ONLY_VIG;   // (just the vignettes: for working on them)
  const parts: string[] = [];
  if (!VIG_ONLY && !ROADS_ONLY) for (let N = 0; N < CITIES.length; N++) if (ONLY < 0 || N === ONLY) parts.push(`city:${N}`);
  if (ONLY < 0 && !VIG_ONLY && !ROADS_ONLY) parts.push("models");
  const marvels = proc.env.COPLANAR_MARVELS as string | undefined;
  if (marvels) parts.splice(0, parts.length, ...marvels.split(",").map((id) => `marvel:${id}`));
  // (The vignettes in one city by default; COPLANAR_VIG_CITIES for more, one style each.)
  if (ONLY < 0 && !ROADS_ONLY && !marvels && !proc.env.COPLANAR_NO_VIG) for (let N = 0; N < Number(proc.env.COPLANAR_VIG_CITIES ?? 1); N++) for (let g = 0; g * VIG_GROUP < VIG_KINDS.length; g++) parts.push(`vig:${N}:${g}`);
  if (ONLY < 0 && !VIG_ONLY && !marvels) for (let R = 1; R <= (argv[4] ? Number(argv[4]) : ROADS.length); R++) parts.push(`road:${R}`);
  if (ONLY >= 0 || DETAIL || proc.env.COPLANAR_SERIAL) for (const p of parts) runPart(p, clashes);
  else {
    // (A city's build takes 2 to 3 GB: no more at once than one for each 8 GB of memory, nor than half the
    // cores, leaving the rest to make check's other tests and its scrub renders, which have a start budget.)
    const width = Math.max(1, Math.min(parts.length, Math.floor((os.availableParallelism?.() ?? os.cpus().length) / 2), Math.floor(os.totalmem() / 2 ** 33)));
    const queue = parts.slice();   // (cities first: the longest)
    await new Promise<void>((done, fail) => {
      let running = 0;
      const next = () => {
        if (!queue.length) { if (!running) done(); return; }
        const part = queue.shift()!; running++;
        const w = new wt.Worker(new URL((import.meta as any).url), { workerData: part, argv: proc.argv.slice(2) });
        w.on("message", (list: Clash[]) => { for (const q of list) mergeClash(clashes, q); });
        w.on("error", (e: unknown) => fail(e));
        w.on("exit", (code: number) => { running--; if (code !== 0) { fail(new Error(`part ${part} exited ${code}`)); return; } next(); });
      };
      for (let i = 0; i < width; i++) next();
    });
  }
  for (const c of clashes.values()) c.seen = c.seen * 4 > c.looked ? c.seen : 0;
  const list = [...clashes.values()].sort((a, b) => (b.seen ? 1 : 0) - (a.seen ? 1 : 0) || b.area - a.area);
  for (const c of list) console.log(`${!c.seen ? "hidden" : c.gap <= FAIL_GAP ? "FLUSH " : "near  "} ${c.area.toFixed(2).padStart(8)} m² ${String(c.n).padStart(5)}x  gap ${(c.gap * 1000).toFixed(1)} mm  ${c.key}  at ${c.at.map((v) => v.toFixed(1)).join(", ")}`);
  const flush = list.filter((c) => c.seen && c.gap <= FAIL_GAP), near = list.filter((c) => c.seen && c.gap > FAIL_GAP);
  console.log(`${flush.length} flush clash groups in sight, ${near.length} near (within ${GAP * 1000} mm), ${list.length - flush.length - near.length} hidden`);
  if (flush.length) proc.exit(1);
}
