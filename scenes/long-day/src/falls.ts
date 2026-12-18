// This module draws a waterfall, the `falls` recipe of a hill town whose river falls from its upper
// town to its lower one, and the moving water of a river that stands above height 0 over it.
// docs/long-day-cities.md, "Raised rivers and waterfalls", describes the recipe's fields and its frame.
// A recipe marked `creek` is a small stream between grass banks: it is drawn the same way, and fogs and
// streams in with the streets round it.
//
// The water is one mesh and the spray, mist and rainbow another, and one program draws both. The
// pattern on the water is a tiling noise read at (metres across, seconds downstream). Each row of
// the water carries the seconds a drop takes to reach it, so the pattern slides downstream at the
// water's own speed, stretches into streaks where the water falls, and spreads outward over the
// pool. A drop of spray and a puff of mist follow a fixed path over and over. All of it is worked
// out in the shader from the city's clock (setFallsTime), so a scrubbed frame shows what the played
// one does.
import * as THREE from "three@0.187.0";
import { Batch, BATCH, keepWarm } from "./geom.ts";
import { CONTENTS, DRAW } from "./contents.ts";
import type { Recipe } from "./contents.ts";
import { DC } from "./decor.ts";
import { boulder } from "./rocks.ts";
import { hash2, mulberry32 } from "./rng.ts";
import { NIGHT_GLOW } from "./nightlight.ts";
import { TILE } from "./citygraph.ts";
import type { CBlock } from "./citygraph.ts";
import type { CityPlan } from "./cityplan.ts";

export const RIVER_BLUE = 0x2f6f9a;   // This is the colour of a river's water (city.ts buildRiver).
const FL_SPLIT = 8;                   // A drop of this many metres or more gets its own outcrops and floodlights.
const FL_WET = 0x4b4741, FL_WARM = 0xffe2b0;
// A waterfall is the town's landmark. Its water fogs as the rock round it does while the fog's reach is
// FL_GONE m or more, as in clear weather with the town loaded. Under that it still fades out at FL_GONE
// m, or at twice the fog's reach if that is nearer, fogged pixel by pixel. A raised river's water always
// fogs as the streets do. Every tile within FL_SEEN m of its lip names the lip's tile as a home
// (fallsHomes), and the FL_FLANK tiles to each side of it, which hold the rock face the water stands on.
// That puts their chunks in the scene before the water shows, and the camera's far plane reaches at
// least FALLS_FAR (Engine.seaFar).
const FL_GONE = 240, FL_SEEN = 130, FL_FLANK = 2;
export const FALLS_FAR = 260;
// The shader's clock wraps here, where every period in it fits a whole number of times (the noise's
// 8 and 3.2 s, its 40 s drift through the mist, a puff's 8 s, a drop of spray's 1.25 s and a foam
// ring's 2 s).
const FL_WRAP = 800;
const flTime = { value: 0 };
export function setFallsTime(t: number) { flTime.value = t % FL_WRAP; }

const flEase = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- where a town's waterfalls run --------------------------------------------------------------
// FlCourse holds a waterfall's course: its recipe, the block it is listed under, its frame's sine and
// cosine, its profile's triples, and whether it is a creek.
interface FlCourse { r: Recipe; creek: boolean; b: CBlock; x: number; z: number; s: number; c: number; P: [number, number, number][] }
const flTriples = (a: number[]) => Array.from({ length: Math.floor(a.length / 3) }, (_, i) => [a[3 * i], a[3 * i + 1], a[3 * i + 2]] as [number, number, number]);
const FL_COURSES = new WeakMap<CityPlan, FlCourse[]>();
export function fallsOf(plan: CityPlan): readonly FlCourse[] {
  let out = FL_COURSES.get(plan);
  if (out) return out;
  FL_COURSES.set(plan, out = []);
  if (plan.ground.flat || !plan.contents) return out;
  for (const [id, rs] of plan.contents.blocks) for (const r of rs) if (r.k === "falls") {
    const [x, z, yaw] = r.at!;
    out.push({ r, creek: !!r.creek, b: plan.graph.blocks[id], x, z, s: Math.sin(yaw), c: Math.cos(yaw), P: flTriples(r.prof as number[]) });
  }
  return out;
}
// flLocal gives world (x, z) in a course's frame.
const flLocal = (C: FlCourse, x: number, z: number): [number, number] => [C.c * (x - C.x) - C.s * (z - C.z), C.s * (x - C.x) + C.c * (z - C.z)];
// flAt gives the surface's height and width at z downstream of the lip.
function flAt(P: readonly [number, number, number][], z: number): [number, number] {
  let i = 1;
  while (i < P.length - 1 && P[i][0] < z) i++;
  const [z0, y0, w0] = P[i - 1], [z1, y1, w1] = P[i], t = Math.min(1, Math.max(0, (z - z0) / (z1 - z0 || 1)));
  return [y0 + (y1 - y0) * t, w0 + (w1 - w0) * t];
}
// fallsNear gives how far (x, z) lies from the nearest waterfall's water, 0 in it and Infinity past
// 12 m. city.ts fieldGround draws the land near it as wet rock, and passes `rock` to leave out the
// creeks, whose banks are grass.
export function fallsNear(plan: CityPlan, x: number, z: number, rock = false): number {
  let best = Infinity;
  for (const C of fallsOf(plan)) {
    if (rock && C.creek) continue;
    const [lx, lz] = flLocal(C, x, z), z0 = C.P[0][0], z1 = C.P[C.P.length - 1][0];
    if (lz < z0 || lz > z1) continue;
    const d = Math.max(0, Math.abs(lx) - flAt(C.P, lz)[1] / 2);
    if (d < 12 && d < best) best = d;
  }
  return best;
}
// fallsUnder tells whether a waterfall's water runs under face f's street, from or to the land on its
// far side. The street is a bridge there.
export function fallsUnder(plan: CityPlan, f: number): boolean {
  const G = plan.graph, b = G.faceBlock[f];
  for (const C of fallsOf(plan)) {
    if (C.b.id !== b) continue;
    const p = G.facePt(f, 0, 0), q = G.facePt(f, G.faceLen(f), 0), [ax, az] = flLocal(C, p.x, p.z), [bx, bz] = flLocal(C, q.x, q.z);
    if ((ax > 0) === (bx > 0)) continue;
    const z = az + (bz - az) * ax / (ax - bx);
    if (z > C.P[0][0] && z < C.P[C.P.length - 1][0]) return true;
  }
  return false;
}
// fallsHomes gives the tiles whose chunks draw the waterfalls to be seen from tile (cx, cz) and the
// rock beside them, as flat [cx, cz, ...] pairs (chunks.ts homes). Each waterfall is drawn whole by the
// tile that holds its lip. A creek is named by the tiles it reaches, and stands on no rock face.
export function fallsHomes(plan: CityPlan, cx: number, cz: number): number[] {
  const out: number[] = [];
  for (const C of fallsOf(plan)) if (Math.hypot((cx + 0.5) * TILE - C.x, (cz + 0.5) * TILE - C.z) < (C.creek ? Math.max(-C.P[0][0], C.P[C.P.length - 1][0]) + TILE * 0.71 : FL_SEEN)) {
    const flank = C.creek ? 0 : FL_FLANK;
    for (let k = -flank; k <= flank; k++) out.push(Math.floor((C.x + k * TILE * C.c) / TILE), Math.floor((C.z - k * TILE * C.s) / TILE));
  }
  return out;
}

// ---- the material -------------------------------------------------------------------------------
// The vertex attributes are aFlow and aGlow. On the water, aFlow is metres across, seconds downstream, whiteness (0
// river blue, 1 and over white water) and cover (0 bare rock to 1 whole, and up to 1 more for foam rings).
// A puff, a drop of spray or the rainbow's veil is a quad turned to the camera: its position is
// where it starts, its normal how far it travels, and aFlow its corner in metres, its moment in its
// cycle (0..1) and its kind, FL_MIST, FL_SPRAY or FL_BOW. aGlow is the floodlights' light on it.
const FL_MIST = -1, FL_SPRAY = -2, FL_BOW = -3;
let flNoiseTex: THREE.DataTexture | null = null;
// flNoise makes a tiling, mipmapped noise with broad blobs in red and finer ones in green.
function flNoise(): THREE.DataTexture {
  if (flNoiseTex) return flNoiseTex;
  const N = 64, d = new Uint8Array(N * N * 4);
  const at = (x: number, y: number, n: number, salt: number) => {   // This is value noise on n cells across.
    const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v), f = flEase(0, 1, u - i), g = flEase(0, 1, v - j);
    const h = (a: number, b: number) => hash2((i + a) % n, (j + b) % n, salt, 0xfa11);
    return (h(0, 0) * (1 - f) + h(1, 0) * f) * (1 - g) + (h(0, 1) * (1 - f) + h(1, 1) * f) * g;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    d[o] = 255 * (0.65 * at(x, y, 8, 1) + 0.35 * at(x, y, 16, 2)); d[o + 1] = 255 * at(x, y, 16, 3); d[o + 2] = 0; d[o + 3] = 255;
  }
  const t = flNoiseTex = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const flGl = (hex: number) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
function flMaterial(air: boolean): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: !air });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFlT = flTime; sh.uniforms.uFlN = { value: flNoise() }; sh.uniforms.uNight = NIGHT_GLOW;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aFlow;\nattribute vec3 aGlow;\nuniform float uFlT;\nvarying vec4 vFlow;\nvarying vec3 vGlow;")
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n  if (aFlow.w < -0.5) objectNormal = vec3(0.0, 1.0, 0.0);")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vFlow = aFlow; vGlow = aGlow;
  if (aFlow.w < -0.5) {
    vec2 corner = aFlow.xy;
    if (aFlow.w > -2.5) {
      float spray = step(aFlow.w, -1.5), life = fract(uFlT / mix(8.0, 1.25, spray) + aFlow.z);
      transformed += normal * life;
      transformed.y -= spray * 7.0 * life * life;
      corner *= 0.55 + 0.75 * life;
      vFlow.z = sin(3.1416 * life);
    }
    transformed += vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * corner.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * corner.y;
    vFlow.xy = sign(aFlow.xy);
  }`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uFlT;\nuniform sampler2D uFlN;\nuniform float uNight;\nvarying vec4 vFlow;\nvarying vec3 vGlow;")
      .replace("#include <color_fragment>", `
  vec3 bow = vec3(0.0);
  if (vFlow.w < -0.5) {
    float edge = max(0.0, 1.0 - dot(vFlow.xy, vFlow.xy));
    if (vFlow.w > -1.5) diffuseColor = vec4(vec3(0.86, 0.9, 0.93), edge * edge * vFlow.z * 0.34 * smoothstep(8.0, 45.0, length(vViewPosition)) * texture2D(uFlN, vFlow.xy * 0.11 + vec2(vFlow.w, uFlT / 40.0)).r);
    else if (vFlow.w > -2.5) diffuseColor = vec4(vec3(0.95), edge * vFlow.z * 0.75);
    else {
      // (The rainbow stands 38 to 43 degrees from the point opposite the sun, red outermost.)
      float q = (degrees(acos(clamp(dot(normalize(-vViewPosition), -directionalLights[0].direction), -1.0, 1.0))) - 38.0) / 5.0;
      vec3 d = (vec3(q) - vec3(0.8, 0.5, 0.2)) / 0.3;
      bow = max(vec3(0.0), 1.0 - d * d);
      float sun = directionalLights[0].color.r;
      diffuseColor = vec4(vec3(0.0), max(bow.r, max(bow.g, bow.b)) * edge * smoothstep(1.0, 2.2, sun) * (1.0 - uNight) * 0.24);
    }
  } else {
    float s = vFlow.y - uFlT;
    float broad = texture2D(uFlN, vec2(vFlow.x / 16.0, s / 8.0)).r, fine = texture2D(uFlN, vec2(vFlow.x / 6.4 + 0.37, s / 3.2)).g;
    float n = broad * 0.6 + fine * 0.4, ring = max(0.0, vFlow.w - 1.0);
    float white = smoothstep(0.42, 0.68, vFlow.z * 0.75 + (n - 0.5) * 1.3 + ring * 0.5 * sin(s * 3.1416));
    diffuseColor.rgb = mix(${flGl(RIVER_BLUE)} * (0.8 + 0.4 * broad), mix(vec3(0.42, 0.56, 0.7), vec3(1.0), smoothstep(0.3, 0.6, n)), white);
    diffuseColor.a = smoothstep(0.3, 0.6, vFlow.w + (n - 0.5) * 0.8 * (1.0 - step(0.999, vFlow.w)));
  }
  if (diffuseColor.a < 0.003) discard;`)
      .replace("#include <fog_fragment>", `#ifdef USE_FOG
  float flFog = length(vViewPosition) * (vGlow.r < -0.5 ? 1.0 : clamp(fogFar / ${FL_GONE.toFixed(1)}, 0.5, 1.0));
  #define vFogDepth flFog
#endif
#include <fog_fragment>`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += bow + diffuseColor.rgb * max(vGlow, 0.0) * uNight;");
  };
  m.customProgramCacheKey = () => "falls-v3";
  return m;
}
let flWater: THREE.Material | null = null, flAir: THREE.Material | null = null;
// (fallsWaters gives its materials, which the camera sees through: longday.ts leaves them out of the
// occlusion map.)
export const fallsWaters = (): THREE.Material[] => [...flMats()];
const flMats = () => [flWater ??= flMaterial(false), flAir ??= flMaterial(true)] as const;
// warmFalls has the program compiled and drawn once at the scene's start (geom.ts keepWarm).
export function warmFalls(parent: THREE.Object3D) {
  const b = new FallsBuilder();
  b.puff(0, 0, 0, 0, 1, 0, 1, 0, FL_MIST, [0, 0, 0]);
  const g = b.build()[0].geometry; g.userData.shared = true;
  for (const m of flMats()) keepWarm(parent, g, m);
}

// ---- building -----------------------------------------------------------------------------------
class FlMesh {
  pos: number[] = []; nrm: number[] = []; flow: number[] = []; glow: number[] = []; ix: number[] = [];
  get n() { return this.pos.length / 3; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, a: number, b: number, c: number, d: number, g: readonly number[]) {
    this.pos.push(x, y, z); this.nrm.push(nx, ny, nz); this.flow.push(a, b, c, d); this.glow.push(g[0], g[1], g[2]);
    return this.n - 1;
  }
  build(m: THREE.Material, order: number): THREE.Mesh | null {
    if (!this.ix.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute("aFlow", new THREE.Float32BufferAttribute(this.flow, 4)); g.setAttribute("aGlow", new THREE.Float32BufferAttribute(this.glow, 3));
    g.setIndex(this.ix); g.computeBoundingSphere();
    // (The shader moves each puff along its normal and spreads its quad, to 1.3 times its corner, and
    // spreads the rainbow's where it stands. The sphere holds them wherever they go.)
    if (order) {
      const S = g.boundingSphere!, c = S.center, { pos: p, nrm: d, flow: q } = this;
      for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
        const spread = Math.hypot(q[j], q[j + 1]), out = q[j + 3] === FL_BOW ? spread : Math.hypot(d[i], d[i + 1], d[i + 2]) + 1.3 * spread;
        S.radius = Math.max(S.radius, Math.hypot(p[i] - c.x, p[i + 1] - c.y, p[i + 2] - c.z) + out);
      }
    }
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = order;
    return mesh;
  }
}
// A FallsBuilder collects a chunk's moving water (decor.ts DC.falls) in its tile's coordinates.
// A raised river or a creek is part of the streets' scene, so its aGlow is -1, which the shader reads as no light
// and the streets' own fog. (The shader's test is at -0.5, since a faint glow can come out a little
// below 0 at a triangle's antialiased edge.)
const FL_RIVER = [-1, -1, -1] as const;
export class FallsBuilder {
  readonly water = new FlMesh(); readonly air = new FlMesh();
  puff(x: number, y: number, z: number, dx: number, dy: number, dz: number, size: number, phase: number, kind: number, glow: readonly number[], sy = size) {
    const A = this.air, k = A.n;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.v(x, y, z, dx, dy, dz, u * size, v * sy, phase, kind, glow);
    A.ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // river adds a tile-local triangle of a raised river's water (city.ts buildRiver), which ripples
  // down the way the town's waterfall runs.
  river(plan: CityPlan, ox: number, oz: number, y: number, p: [number, number], q: [number, number], r: [number, number]) {
    const C = fallsOf(plan)[0], W = this.water, up = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) < 0;
    for (const [x, z] of up ? [p, q, r] : [p, r, q]) { const [u, v] = flLocal(C, x + ox, z + oz); W.ix.push(W.v(x, y, z, 0, 1, 0, u, v / FL_SLOW, 0.2, 1, FL_RIVER)); }
  }
  build(): THREE.Mesh[] {
    const [w, a] = flMats();
    return [this.water.build(w, 0), this.air.build(a, 2)].filter((m): m is THREE.Mesh => !!m);
  }
}

// FL_SLOW is the water's speed on the level (m/s), and FL_PULL the pull that speeds it down a drop. The
// pull is gentler than gravity, so a tall fall looks as slow as a far one does.
const FL_SLOW = 1.6, FL_PULL = 3;
// FlRow holds a row of the water: its place down the profile, the profile's normal, the seconds
// downstream, its whiteness, how steep it is (0 level, 1 falling), the metres run since the last drop's
// foot (Infinity before one) and fallen since the top of this one, how many drops are above it, and how
// far it stands out from the profile. The rows stand FL_ROW m apart or less, and a creek's FL_CREEK_ROW
// down to its first drop.
const FL_ROW = 2, FL_CREEK_ROW = 6;
interface FlRow { z: number; y: number; w: number; ny: number; nz: number; T: number; white: number; steep: number; after: number; fall: number; drop: number; out: number }
function flRows(P: readonly [number, number, number][], creek: boolean): FlRow[] {
  const rows: FlRow[] = [];
  let T = 0, v = FL_SLOW, white = 0.15, after = Infinity, fall = 0, drop = 0;
  for (let i = 1; i < P.length; i++) {
    const [z0, y0, w0] = P[i - 1], [z1, y1, w1] = P[i], L = Math.hypot(z1 - z0, y1 - y0) || 1, steep = flEase(0.25, 0.75, (y0 - y1) / L);
    if (steep > 0.5 && fall === 0) drop++;
    const n = Math.max(1, Math.ceil(L / (creek && drop === 0 ? FL_CREEK_ROW : FL_ROW))), ds = L / n;
    for (let k = rows.length ? 1 : 0; k <= n; k++) {
      if (steep > 0.5) { fall += (y0 - y1) / n; v = Math.sqrt(FL_SLOW * FL_SLOW + 2 * FL_PULL * fall); white = Math.max(Math.min(white, 0.85), Math.min(0.95, 0.3 + fall * 0.16)); after = 0; }
      else { after += ds; fall = 0; v = FL_SLOW + (v - FL_SLOW) * Math.exp(-ds / 4); white = drop > 0 ? 1.25 : 0.15; }
      T += ds / v;
      const t = k / n;
      // (A falling sheet leaps a little clear of the rock, and the water boils up where it lands.)
      const out = steep > 0.5 ? Math.min(1, 0.4 * Math.sqrt(fall)) : 0.9 * Math.exp(-after / 3);
      rows.push({ z: z0 + (z1 - z0) * t, y: y0 + (y1 - y0) * t, w: w0 + (w1 - w0) * t, ny: (z1 - z0) / L, nz: (y0 - y1) / L, T, white, steep, after, fall, drop, out });
    }
  }
  // (The normals are eased across the profile's corners.)
  return rows.map((r, i) => { const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)], y = a.ny + r.ny + b.ny, z = a.nz + r.nz + b.nz, l = Math.hypot(y, z) || 1; return { ...r, ny: y / l, nz: z / l }; });
}

DRAW.falls = (R, _g, s, rnd) => {
  const F = DC.falls;
  if (BATCH.dry || !F) return;
  const [ax, az, yaw] = R.at!, sn = Math.sin(yaw), cs = Math.cos(yaw), P = flTriples(R.prof as number[]), creek = !!R.creek, rows = flRows(P, creek), gr = DC.plan.ground;
  const W = (x: number, z: number): [number, number] => [ax + cs * x + sn * z, az - sn * x + cs * z];   // (This takes the recipe's frame to the world.)
  const snow = !!DC.plan.climate?.snowCover, salt = Math.floor(rnd() * 1e6);
  // `drops` holds each drop's top and foot rows.
  const drops: { top: FlRow; foot: FlRow }[] = [];
  for (const r of rows) if (r.steep > 0.5) { const d = drops[r.drop - 1]; if (d) d.foot = r; else drops[r.drop - 1] = { top: r, foot: r }; }
  const last = drops[drops.length - 1]?.foot, big = drops.filter((d) => d.foot.fall >= FL_SPLIT);
  // The outcrops, the stones in the level water and the floodlights are the recipe's, or set by rule. A
  // creek has only its recipe's.
  const outcrops = R.rocks ? flTriples(R.rocks as number[]) : creek ? [] : big.flatMap((d) => {
    const n = 1 + Math.floor(rnd() * 2.6), w = d.top.w, out: [number, number, number][] = [];
    for (let i = 0; i < n; i++) { const t = 0.12 + 0.5 * rnd(), z = d.top.z + (d.foot.z - d.top.z) * t; out.push([((i + 0.25 + 0.5 * rnd()) / n - 0.5) * w * 0.85, z, w * (0.07 + 0.06 * rnd())]); }
    return out;
  });
  const boulders = R.boulders ? flTriples(R.boulders as number[]) : creek ? [] : [
    ...(last ? Array.from({ length: 7 }, () => { const w = last.w; return [(rnd() < 0.5 ? -1 : 1) * w * (0.2 + 0.42 * rnd()), last.z + 2.5 + 10 * rnd(), 0.8 + 1.5 * rnd()] as [number, number, number]; }) : []),
    ...Array.from({ length: 4 }, () => [(rnd() - 0.5) * P[0][2] * 0.8, -2 - 12 * rnd(), 0.5 + 0.6 * rnd()] as [number, number, number]).filter(([, z]) => z > P[0][0] + 4),
  ];
  const lights = R.lights ? flTriples(R.lights as number[]) : creek ? [] : big.flatMap((d) => [-1, 1].map((k) => [k * (d.foot.w / 2 + 1.5), d.foot.z + 5, FL_WARM] as [number, number, number]));
  // A floodlight stands on the ground, or just over the water where the ground is under it.
  const lampAt = lights.map(([x, z, c]) => { const [wx, wz] = W(x, z), k = new THREE.Color(c); return { x, y: Math.max(gr.flat ? -Infinity : gr.at(wx, wz), flAt(P, z)[0]) + 0.5, z, k }; });
  // glowAt gives their light at a point. It fades with the distance from each, mostly within 30 m, and
  // is strongest low in its drop. (A creek's water takes none of it, and fogs as the streets do.)
  const glowAt = (x: number, y: number, z: number): readonly [number, number, number] => {
    if (creek) return FL_RIVER;
    let r = 0, g = 0, b = 0;
    for (const L of lampAt) {
      if (y < L.y - 3) continue;
      const d = Math.hypot(x - L.x, (y - L.y) * 0.7, z - L.z), k = 0.42 * Math.exp(-((d / 17) ** 2)) + 0.13 * Math.exp(-d / 30);
      r += L.k.r * k; g += L.k.g * k; b += L.k.b * k;
    }
    const top = Math.max(1, r, g, b); return [r / top, g / top, b / top];
  };

  // The water's surface has a row of vertices at each of the profile's, with one more past each edge
  // where level water runs on to its bank.
  const wide = Math.max(...P.map((p) => p[2])), N = Math.min(30, Math.max(10, Math.round(wide / 0.9))), M = F.water, ids: number[][] = [];
  const noise = (u: number, k: number) => { const i = Math.floor(u), f = flEase(0, 1, u - i); return hash2(i, k, salt, 0xfa12) * (1 - f) + hash2(i + 1, k, salt, 0xfa12) * f; };
  for (const r of rows) {
    const pool = !!last && r.z > last.z && r.drop === drops.length, row: number[] = [];
    // (`mid` and `half` are the middle and half width of this drop's main curtain, as shares of the
    // water's half width.)
    const mid = (hash2(r.drop, 1, salt, 0xfa13) - 0.5) * 0.7, half = 0.3 + 0.2 * hash2(r.drop, 2, salt, 0xfa13);
    const bank = (k: number) => {
      if (r.steep > 0.5 || gr.flat) return 0;
      for (let e = 0; e <= 8; e += 0.5) { const [wx, wz] = W(k * (r.w / 2 + e), r.z); if (gr.at(wx, wz) > r.y + 0.05) return e; }
      return 0;
    };
    for (let i = -1; i <= N + 1; i++) {
      const f = Math.min(1, Math.max(-1, i / N * 2 - 1)), x = f * r.w / 2 + (i < 0 ? -bank(-1) : i > N ? bank(1) : 0);
      let cover = 1, T = r.T, white = r.white, ring = 0;
      if (r.steep > 0.5) {
        // (The sheet is glassy and whole at the lip, then a dense curtain with separate strands
        // beside it, ragged at the edges.)
        const strands = 0.2 + 0.75 * noise((f + 1) * r.w / 2 / 1.6 + r.fall * 0.02, r.drop), main = 1 - flEase(half * 0.8, half * 1.3, Math.abs(f - mid));
        cover = 1 - (1 - Math.max(main, strands)) * flEase(0.5, 4, r.fall);
        cover = Math.min(cover, 0.99 - 0.7 * flEase(0.8, 1, Math.abs(f)));
      } else if (r.after < Infinity) {
        const d = pool ? Math.hypot(Math.max(0, Math.abs(x) - last!.w / 2), r.z - last!.z) : r.after;
        if (pool) { T = last!.T + d / FL_SLOW; white = 0.12 + 1.15 * Math.exp(-d / 6); }
        ring = 0.8 * Math.exp(-d / 14);
      }
      // (An outcrop parts the water below it, for about six times its radius.)
      for (const [rx, rz, rr] of outcrops) {
        const [ry] = flAt(P, rz), d = Math.hypot(r.z - rz, r.y - ry) * (r.z < rz ? -1 : 1), e = Math.abs(x - rx);
        if (d > -rr && d < 6 * rr && r.steep > 0.5) cover = Math.min(cover, flEase(0.75, 1.25, e / (rr * (1 - Math.max(0, d) / (6 * rr)))));
        if (d > -2 * rr && d < 6 * rr) white += 0.5 * Math.exp(-(((e - rr) / 0.9) ** 2));
      }
      for (const [bx, bz, br] of boulders) { const d = Math.hypot(x - bx, r.z - bz) - br; if (d < 3) white += 0.7 * Math.exp(-((d / 0.9) ** 2)); }
      // (Each strand stands out by its own depth.)
      const out = r.out * (0.35 + 0.9 * noise((f + 1) * r.w / 2 / 1.3, r.drop + 40)), y = r.y + out * r.ny, z = r.z + out * r.nz, [wx, wz] = W(x, z);
      // (White water scatters the light, so the sheet is lit half as if it faced the sky.)
      const nz = r.nz * 0.5, ny = 0.5 + r.ny * 0.5, l = Math.hypot(ny, nz);
      row.push(M.v(wx - CONTENTS.ox, y, wz - CONTENTS.oz, sn * nz / l, ny / l, cs * nz / l, x, T, Math.min(1.3, white), cover + (cover === 1 ? ring : 0), glowAt(x, y, z)));
    }
    const prev = ids[ids.length - 1];
    if (prev) for (let i = 0; i + 1 < row.length; i++) M.ix.push(prev[i], row[i], row[i + 1], prev[i], row[i + 1], prev[i + 1]);
    ids.push(row);
  }

  // (The batch s and the lamps are in the recipe's frame, which city.ts inFrame puts in place; the
  // moving water is put in its tile's coordinates here.)
  // The rock is drawn next: each outcrop is a tall stone with two more leaning on it, and the stones
  // in the water are single ones.
  const local = (x: number, z: number): [number, number] => { const [wx, wz] = W(x, z); return [wx - CONTENTS.ox, wz - CONTENTS.oz]; };
  const stone = (x: number, y: number, z: number, r: number, squat: number, own: () => number) => {
    boulder(s, x, y - squat * 0.55 * r, z, r, FL_WET, own, squat);
    if (snow) boulder(s, x, y + squat * 0.25 * r, z - 0.15 * r, r * 0.72, 0xeef3f8, own, squat * 0.55);
  };
  const own = mulberry32(salt);
  for (const [x, z, r] of outcrops) {
    const at = (dx: number, dz: number, k: number, q: number) => { const [y] = flAt(P, z + dz); stone(x + dx, y - 0.1 * r, z + dz - 0.1 * r, r * k, q, own); };
    at(0, 0, 1.05, 1.25); at(0.55 * r, 0.5 * r, 0.7, 1.1); at(-0.5 * r, 0.75 * r, 0.6, 1.1);
  }
  for (const [x, z, r] of boulders) stone(x, flAt(P, z)[0] + 0.15 * r, z, r, 0.75, own);

  // Spray bursts off each foot, mist drifts from it, and the rainbow stands in the last foot's mist.
  const puff = (x: number, y: number, z: number, dx: number, dy: number, dz: number, size: number, kind: number, sy = size) => {
    const [tx, tz] = local(x, z), [ex, ez] = local(x + dx, z + dz);
    F.puff(tx, y, tz, ex - tx, dy, ez - tz, size, rnd(), kind, glowAt(x, y, z), sy);
  };
  for (const { top, foot } of drops) {
    const H = top.y - foot.y, w = foot.w, end = foot === last;
    for (let i = 0, n = Math.round(w * Math.min(2, 0.5 + H * 0.06)); i < n; i++) puff((rnd() - 0.5) * w, foot.y + 0.3, foot.z + 0.6, (rnd() - 0.5) * 5, 5 + 5 * rnd(), 1 + 4 * rnd(), 0.35 + 0.5 * rnd(), FL_SPRAY);
    for (let i = 0, n = Math.round(Math.min(44, H * (end ? 1.4 : 0.4))); i < n; i++) {
      const big = end ? 1 : 0.55;
      puff((rnd() - 0.5) * w * (end ? 1.9 : 1.2), foot.y + 0.5, foot.z + 1 + 7 * rnd(), (rnd() - 0.4) * 8, (2 + 0.3 * H * rnd() ** 2) * big, (3 + 12 * rnd()) * big, (4 + 5 * rnd()) * big, FL_MIST);
    }
    if (end && foot.fall >= FL_SPLIT) puff(0, foot.y + H * 0.25, foot.z + 8, 0, 0, 0, Math.max(w * 1.3, H * 1.3), FL_BOW, H);
  }

  // Each floodlight is a dark box with a lens that glows after dark (facade.ts's lamp tag), and it
  // lights the ground round it (DC.lampSites).
  for (const L of lampAt) {
    s.box(L.x, L.y - 0.15, L.z, 0.9, 0.7, 0.6, 0x2b2e33);
    s.aux.set(0, 0, -2); s.box(L.x, L.y - 0.1, L.z - 0.34, 0.7, 0.45, 0.06, L.k.getHex()); s.aux.set(0, 0, -1);
    DC.lampSites.push(L.x, L.y + 4, L.z);
  }
  if (snow) flIce(s, rows, drops, own);
};
// In a snowy winter the falls still runs, between icicles hung down each drop's edges and shelves of
// ice along the level water's.
function flIce(s: Batch, rows: FlRow[], drops: { top: FlRow; foot: FlRow }[], r: () => number) {
  const ICE = [0xd8ecf6, 0xb8dcee, 0xeaf6fb];
  for (const { top, foot } of drops) for (const k of [-1, 1]) for (let y = top.y - 0.3; y > foot.y + 3; y -= 2.2 + 2 * r()) {
    const t = (top.y - y) / (top.y - foot.y), w = top.w + (foot.w - top.w) * t, z = top.z + (foot.z - top.z) * t;
    for (let i = 0, n = 3 + Math.floor(3 * r()); i < n; i++) {
      const h = 1.5 + 3 * r(), x = k * (w / 2 - 1 + 0.75 * i);
      s.cone(x, y - h / 2, z + 0.5 + 0.5 * r(), 0.3 + 0.2 * r(), h, ICE[i % 3], 5, Math.PI);
    }
  }
  // (The shelves stand FL_ROW m apart or less, so they run together along the bank.)
  rows.forEach((q, i) => {
    if (q.steep >= 0.5 || q.after <= 3) return;
    const p = rows[i - 1] ?? q, n = Math.max(1, Math.ceil((q.z - p.z) / FL_ROW - 0.01));
    for (let j = n - 1; j >= 0; j--) for (const k of [-1, 1]) {
      const t = j / n, w = q.w + (p.w - q.w) * t;
      s.cyl(k * (w / 2 - 0.3 + r()), q.y + (p.y - q.y) * t + 0.1, q.z + (p.z - q.z) * t, 1.2 + 1.1 * r(), 0.16, 0xe6f0f6, 7, 0, 0, 6 * r());
    }
  });
}
