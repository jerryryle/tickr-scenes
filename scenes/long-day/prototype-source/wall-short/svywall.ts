// The street on the wall, a subject of the viewer (tools/view.ts): the blank end of a house that closes a street, with the street beyond it painted on it.
//   make view VIDEO=1 VIEW='svywall cam=round secs=19'
//
// The road bends round the house and goes on behind it. The painting is what stands behind the house, drawn on the wall in perspective for one place, the **spot**. It is a picture of the scene itself, taken from the
// spot through the wall and shown on the wall, so from the spot its lines run on from the real street's. The paint is old and yellowed, with a margin of bare brick, so it always shows that it is paint. The spot is where the camera is as it comes in behind the truck. It keeps to the camera while the truck drives in,
// which makes the wall a window, and stays where it was when the camera leaves. From then on the painting is flat again, and the truck drives away in it.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { hash2 } from "../../src/rng.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { SVGR_SHADE, SVGR_SKY, svgrLight, svgrSkyDome } from "./svground.ts";
import { SvykHull, SvykShades, svykCount, svykFlat, svykHouse, svykHull, svykMats, svykMix, svykPaved, svykPerson, svykStep, svykThrough, svykTruck, svykTruckShade, svykWay } from "./svykit.ts";

const SVYW_V = 9, SVYW_LANE = 3;                                  // m/s, m
const SVYW_HOUSE = { w: 9, z0: -7.4, z1: 5.8, floors: 3 };        // the house that closes the road: its length along x from 0, its sides (m), and its storeys
const SVYW_COME: [number, number][] = [[-148, 134.2], [-113, 98.5], [-85, 70], [-64, 48.6], [-46, 30.2], [-32, 11], [-20, 1.4], [-9, 0], [2, 0]];   // the road the truck comes by
const SVYW_ROUND: [number, number][] = [[-50, 34], [-38, 21], [-22, 15], [-6, 16], [6, 17.5], [18, 15], [30, 8], [42, 1.5], [56, 0]];   // the road round the house
const SVYW_INK = { kerb: 0xc0baa9, yard: 0x6d6b5a, wood: 0x8a7055, iron: 0x2b3034 };

// A paved strip along a way, `half` m to each side, in the material of `like`.
export function svywStrip(P: [number, number][], half: number, y: number, like: THREE.Mesh, a0 = 0, a1 = 1): THREE.Mesh {
  const way = svykWay(P), n = Math.ceil(way.len / 1.5), pos: number[] = [], uv: number[] = [], ink: number[] = [], nrm: number[] = [];
  const at = (i: number, k: number) => { const a = way.len * svykMix(a0, a1, i / n), q = way.at(a); return [q.x + Math.sin(q.yaw) * k * half, q.z + Math.cos(q.yaw) * k * half, a, k * half]; };
  for (let i = 0; i < n; i++) for (const [j, k] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) { const [x, z, u, v] = at(j, k); pos.push(x, y, z); nrm.push(0, 1, 0); uv.push(v / 6, u / 6); ink.push(1, 1, 1); }
  const g = new THREE.BufferGeometry(); for (const [name, A, m] of [["position", pos, 3], ["normal", nrm, 3], ["uv", uv, 2], ["color", ink, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(A, m)); return new THREE.Mesh(g, like.material);
}

// ---- The town round the house ----
function svywTown(ctx: ViewCtx): THREE.Group {
  const root = new THREE.Group(), { solid, facade } = svykMats(ctx), g = new Batch(), sh = new SvykShades(), chunks = new Map<string, Batch>(), at = (x: number, z: number) => { const k = `${Math.floor(x / 70)},${Math.floor(z / 40)}`; if (!chunks.has(k)) chunks.set(k, new Batch()); return chunks.get(k)!; }; let n = 60;
  const kinds = ["lowhouse", "plainterrace", "crowstepgable", "leadmansard", "orielhouse", "plainterrace"], walls = "rwupborwpu";
  // A row of houses between two ends of a line, facing the way (nx, nz).
  const row = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, plain = false) => {
    const l = Math.hypot(x1 - x0, z1 - z0), c = Math.max(1, Math.round(l / 6.6)), w = l / c; for (let i = 0; i < c; i++) {
      const u = (i + 0.5) / c, x = svykMix(x0, x1, u), z = svykMix(z0, z1, u), type = plain ? "backrow" : kinds[Math.floor(hash2(++n, 3) * 6)], a = ((x1 - x0) * -nz + (z1 - z0) * nx) > 0, first = i === 0, last = i === c - 1;
      svykHouse(at(x, z), [type, first || last ? "rub"[Math.floor(hash2(n, 7) * 3)] : walls[Math.floor(hash2(n, 7) * 10)], type === "orielhouse" ? 3 : hash2(n, 9) < 0.4 ? 3 : 2, w], x, z, nx, nz, [(a ? first : last) ? "gap" : "party", (a ? last : first) ? "gap" : "party"]);
    }
    const P: number[][] = []; for (const [x, z] of [[x0, z0], [x1, z1], [x0 - nx * 9.6, z0 - nz * 9.6], [x1 - nx * 9.6, z1 - nz * 9.6]]) for (const y of [0, 7.4]) P.push([x, y, z]); sh.cast(P, 0.17);
  };
  row(-66, -9.4, 210, -9.4, 0, 1); row(-76, 14, -76, -20, 1, 0); row(-38, 40.6, 42, 40.6, 0, -1); row(57, 9.4, 210, 9.4, 0, -1); row(53, 24, 53, 40, -1, 0);
  row(-66, -40, 210, -40, 0, 1, true); row(-20, 72, 210, 72, 0, -1, true); row(-150, -20, -150, 60, 1, 0, true);
  // (The street that comes in at the square's corner, on the slant.)
  { const at = (s: number, k: number): [number, number] => [-36 - 0.7 * s + 0.714 * k, 20 + 0.714 * s + 0.7 * k]; row(...at(34, 10), ...at(150, 10), -0.714, -0.7); row(...at(26, -10), ...at(150, -10), 0.714, 0.7); } row(63, 40, 210, 40, 0, 1, true);
  svykFlat(g, -400, -300, 420, 300, -0.06, SVYW_INK.yard, 60);
  // The square and the pavements in flags, and the roads on them in setts, each with its kerb.
  root.add(svykPaved([[-76, -9.4, 53, 40.6, 0], [53, -9.4, 210, 9.4, 0]], false));
  const setts = svykPaved([[-14, -5.6, 210, 5.6, 0.09]], true); const flags = svykPaved([[0, 0, 1, 1, -0.2]], false); root.add(setts, svywStrip([[-150, 136.3], [-90, 75], [-46, 30.2]], 10, -0.01, flags), svywStrip(SVYW_COME, 5.6, 0.075, setts), svywStrip(SVYW_ROUND, 4.4, 0.06, setts));
  // Its planting: a stand of trees on the square, and trees and lamps along the streets.
  for (const [x, z] of [[-22, 31], [-8, 28], [4, 33], [16, 29], [28, 32], [40, 27], [-64, 10], [-56, 2]]) sh.tree(g, x, z, 6.4 + hash2(++n, 1), 0.02);
  for (let x = -48; x < 205; x += 20) { sh.tree(g, x, -6.9, 6.6 + hash2(++n, 1) * 0.6, 0.1); sh.lamp(g, x + 10, -6.9, 0.1); if (x > 55) { sh.tree(g, x + 4, 6.9, 6.8, 0.1); sh.lamp(g, x + 14, 6.9, 0.1); } }
  for (let s = 40; s < 150; s += 18) for (const [q, lamp] of [[s, false], [s + 9, true]] as const) for (const k of [-7, 7]) { const x = -36 - 0.7 * q + 0.714 * k, z = 20 + 0.714 * q + 0.7 * k; if (lamp) sh.lamp(g, x, z, 0.1); else sh.tree(g, x, z, 6.8, 0.1); } for (const [x, z] of [[-28, 33.5], [-4, 25.5], [27, 27]]) sh.lamp(g, x, z, 0.1);
  for (const [x, z, a, c] of [[-15, 26, 0.4, 0x5a4a3f], [31, 27, 2, 0x2f333a], [38, -8, 1.57, 0x3a3340], [62, 7.8, -1.57, 0x2f333a], [90, -7.9, 1.57, 0x494d3f], [120, 7.8, 1.57, 0x5a4a3f]]) { const b = new Batch(); svykPerson(b, false, c); g.stamp(b.take(), x, 0.05, z, a); }
  root.add(g.build(solid)!, sh.build()); for (const b of chunks.values()) root.add(b.build(facade)!); return root;
}

// ---- The house and its painting ----
interface SvywWall { root: THREE.Group; paint: THREE.Mesh; see(spot: THREE.Vector3): void; box: number[]; drawn: { triangles: number; calls: number } }
function svywWall(ctx: ViewCtx): SvywWall {
  const root = new THREE.Group(), { solid, facade } = svykMats(ctx), H = SVYW_HOUSE, b = new Batch(), d = H.z1 - H.z0, sh = new SvykShades(), whole = new Batch(); svykHouse(whole, ["plainterrace", "r", H.floors, H.w], H.w / 2, H.z1, 0, 1, ["gap", "gap"], d);
  { const Q = whole.view().pos; b.stamp(whole.take((i) => Math.max(Q[i * 9 + 1], Q[i * 9 + 4], Q[i * 9 + 7]) < 13.75), 0, 0, 0, 0); }   // (it has no chimney, which would stand over the painting)
  // The end wall's outline, from the house's own corners at that end, the ends of its eaves among them.
  const P = b.view().pos, edge: number[][] = []; for (let i = 0; i < b.mark() * 3; i += 3) if (P[i] < 0.4 && (P[i + 1] > 5 || (P[i + 2] < H.z1 + 0.05 && P[i + 2] > H.z0 - 0.05))) edge.push([P[i + 2], P[i + 1]]);
  const line = svykHull(edge), z0 = Math.min(...line.map((q) => q[0])), z1 = Math.max(...line.map((q) => q[0])), y0 = 0.02, y1 = Math.max(...line.map((q) => q[1])), box = [z0, z1, y0, y1];
  ctx.sys.log(`svywall: the end wall's outline is ${line.map((q) => q.map((v) => v.toFixed(2)).join(" ")).join(", ")}`);
  const target = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); target.texture.anisotropy = 8;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: target.texture }, uWorn: { value: 0.95 } }, vertexShader: "attribute float aIn; varying float vIn; varying vec2 vUv; varying vec2 vAt; void main() { vIn = aIn; vUv = uv; vAt = position.zy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying float vIn; varying vec2 vUv; varying vec2 vAt; uniform sampler2D map; uniform float uWorn;
      float swh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float swn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(swh(i), swh(i + vec2(1, 0)), f.x), mix(swh(i + vec2(0, 1)), swh(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 c = texture2D(map, vUv).rgb; float row = floor(vAt.y / 0.34), u = vAt.x / 0.8 + 0.5 * mod(row, 2.0), n = swn(vAt * 0.7) * 0.6 + swn(vAt * 2.3 + 5.0) * 0.4;
        float joint = max(step(fract(vAt.y / 0.34), 0.2), step(fract(u), 0.09)), tone = swh(vec2(floor(u), row));
        vec3 brick = mix(vec3(0.235, 0.115, 0.085), vec3(0.30, 0.16, 0.12), tone) * (1.0 - 0.3 * joint);
        // Old paint: yellowed, a little dull, with the bricks' courses showing in it, and gone in a few patches low down at the sides.
        vec3 old = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))), 0.18) * vec3(1.0, 0.86, 0.62) * (0.9 + 0.12 * tone) * (1.0 - 0.13 * joint) * (0.9 + 0.2 * n);
        vec2 e = min(vUv, 1.0 - vUv); float bare = max(smoothstep(0.80, 0.83, n + 0.2 * smoothstep(0.14, 0.0, e.x) * smoothstep(0.4, 0.05, vUv.y)), step(vIn, 0.42));
        gl_FragColor = vec4(mix(mix(c, old, uWorn), brick, bare), 1.0);
#include <colorspace_fragment>
      }`,
  });
  // (Its mesh is a fan from the wall's middle, each corner with its distance in from the wall's edge, for the margin of bare brick. The foot has no margin, since the painted road meets the real one there.)
  const flat = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [], inner: number[] = [], M = [(z0 + z1) / 2, 5];
  line.forEach((a, i) => { const c = line[(i + 1) % line.length], foot = a[1] < 1 && c[1] < 1, l = Math.hypot(c[0] - a[0], c[1] - a[1]), far = Math.abs((c[0] - a[0]) * (M[1] - a[1]) - (c[1] - a[1]) * (M[0] - a[0])) / l; for (const [z, y, q] of [[...M, far], [...c, 0], [...a, 0]]) { const Y = y < 1 ? y0 : y; pos.push(-0.06, Y, z); uv.push((z - z0) / (z1 - z0), (Y - y0) / (y1 - y0)); inner.push(foot ? 9 : q); } });
  flat.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); flat.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); flat.setAttribute("aIn", new THREE.Float32BufferAttribute(inner, 1)); mat.side = THREE.DoubleSide; const paint = new THREE.Mesh(flat, mat);
  // The painter on a ladder at the wall's left, their pots, and someone who has stopped to look.
  const g = new Batch(), I = SVYW_INK, lz = z0 + 1.5; for (const k of [-0.28, 0.28]) g.skin([[-1.9, 0, lz + k], [-0.2, 6.2, lz + k]], () => 0.05, () => I.wood, 4); for (let i = 1; i < 14; i++) { const q = i / 14; g.box(-1.9 + 1.7 * q, 6.2 * q, lz, 0.06, 0.06, 0.56, I.wood); }
  { const p = new Batch(); svykPerson(p, false, 0xb0a898); p.liftFrom(0, 3.1); g.stamp(p.take(), -1.35, 0, lz, Math.PI / 2); g.boxR(-0.75, 4.55, lz + 0.3, 0.7, 0.1, 0.1, 0xb0a898, 0, 0, 0.3); } for (const [x, z, c] of [[-1.2, lz + 1, 0x5d6a50], [-1.6, lz + 1.4, 0x6b6b69], [-1.1, lz + 1.7, 0xcfc4ac]]) g.cyl(x, 0.2, z, 0.2, 0.4, c, 8);
  { const p = new Batch(); svykPerson(p, false, 0x2f333a); g.stamp(p.take(), -7.5, 0.05, -4.6, 1.9); }
  const S: number[][] = []; for (const x of [0, H.w]) for (const [z, y] of line) S.push([x, y, z]); sh.cast(S, 0.12); root.add(b.build(facade)!, g.build(solid)!, sh.build(), paint);
  const cam = new THREE.PerspectiveCamera(), drawn = { triangles: 0, calls: 0 };
  return { root, paint, box, drawn, see(spot) {
    // The picture of what is behind the wall, whose near plane is the wall itself.
    const r = ctx.renderer, near = Math.max(0.05, -0.06 - spot.x), far = 900; cam.position.copy(spot); cam.up.set(0, 1, 0); cam.lookAt(spot.x + 1, spot.y, spot.z); cam.near = near; cam.far = far;
    cam.projectionMatrix.makePerspective(z0 - spot.z, z1 - spot.z, y1 - spot.y, y0 - spot.y, near, far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
    root.visible = false; r.setRenderTarget(target); r.clear(); r.render(ctx.scene, cam); drawn.triangles = r.info.render.triangles; drawn.calls = r.info.render.calls; r.setRenderTarget(null); root.visible = true;
  } };
}

// ---- The camera ----
// Each take: when the spot begins and ceases to keep to the camera, in seconds from when the truck's front meets the wall; the camera's places after that [s, x, y, z] and the points it looks at; and when it goes over to the follow camera.
interface SvywTake { spot: [number, number]; path: number[][]; look: number[][]; fov: number; join: [number, number] }
const SVYW_TAKES: Record<string, SvywTake> = {
  // On along the road, round the house.
  round: { spot: [-0.9, 1.5], path: [[3, -13, 5.6, 8.8], [4.7, -5.5, 5.6, 14.8], [6.4, 11, 7, 17]], look: [[1.5, 0, 4, 1], [3.2, 2, 4.2, 0], [4.8, 14, 3.5, 0], [6.6, 60, 2, 1]], fov: 56, join: [5, 9] },
  // Up and over its roof.
  over: { spot: [-0.9, 1.5], path: [[2.8, -13, 13, 5], [4.2, -4, 19, 3], [5.8, 12, 19, 3]], look: [[1.5, 0, 4, 1], [3, 0, 5, 0], [4.4, 14, 4, 1], [6, 60, 2, 2]], fov: 56, join: [4.6, 8.6] },
  // Straight on after the truck, through the painting.
  into: { spot: [-0.9, 9], path: [[2.6, -5, 6, 3], [4, 10, 7, 3], [5.4, 26, 9, 3]], look: [[1.5, 20, 3, 2], [3, 40, 2, 2], [4.4, 52, 2, 2], [6, 70, 2, 2]], fov: 50, join: [3, 7] },
};
// The camera's places as it cuts the corner [s, x, y, z] and the ground it looks at [x, z], in seconds from when the truck's front meets the wall.
const SVYW_CUT = [[-6, -70, 11, 60, -30, 14], [-4.4, -50, 7.6, 37, -14, 5], [-3, -37, 6.2, 25, -10, 3], [-1.8, -29.5, 5.9, 17, -8, 2], [0, -24, 6, 6, 0, 1]];
const svywSubject: Subject = {
  about: "the painted street on the end of the house that closes the road: cam=round, over or into, the camera's take; cam=map, from above",
  make(ctx, p): Built {
    setCityStyle(STYLES.victorian, null); const root = new THREE.Group(), count = svykCount(ctx, "svywall"), dome = svgrSkyDome(), skyMat = dome.material as THREE.ShaderMaterial; skyMat.vertexShader = skyMat.vertexShader.replace("* 10.0", "* 600.0");
    const wall = svywWall(ctx); root.add(dome, svywTown(ctx), wall.root); const d = svykTruck(ctx), E = d.E, shade = new SvykHull(SVGR_SHADE, 0.12), lift = new THREE.Group(); lift.position.y = 0.09; lift.add(d.truck.root); root.add(lift, shade.mesh);
    // The truck's way: its lane beside the road's middle, and then straight on through the wall.
    const mid = svykWay(SVYW_COME), lane: [number, number][] = []; for (let a = 0; a < mid.len - 18; a += 6) { const q = mid.at(a); lane.push([q.x + Math.sin(q.yaw) * SVYW_LANE, q.z + Math.cos(q.yaw) * SVYW_LANE]); } for (let x = -13; x < 260; x += 14) lane.push([x, SVYW_LANE]);
    const way = svykWay(lane); let wallAt = 0; for (let a = 0; a < way.len; a += 0.1) if (way.at(a).x >= -E.front) { wallAt = a; break; }
    const T0 = 9, gone = (t: number) => wallAt + (t - T0) * SVYW_V, take = SVYW_TAKES[p.cam] ?? SVYW_TAKES.round, v3 = () => new THREE.Vector3(), eye = v3(), look = v3(), tmp = v3(), aim = v3(), spot = v3(), was = v3(), seen = v3(); let fov = 50;
    // The follow camera, which comes down behind the truck as it reaches the square.
    const follow = (t: number, out: THREE.Vector3, at: THREE.Vector3) => {
      const s = gone(t), low = svykStep(t, 2.5, 7.6) * (1 - svykStep(t, T0 + 5, T0 + 9)), back = svykMix(18.5, 15.5, low), q = way.at(s - back), r = way.at(s + svykMix(28, 16, low)), h = way.at(s - back + 8); out.set((q.x * 2 + h.x) / 3 - 8 / 3, svykMix(13, 6.2, low), (q.z * 2 + h.z) / 3); at.set(r.x, svykMix(0, 3.4, low), r.z - 1.2);
    };
    const pose = (t: number, eye: THREE.Vector3, look: THREE.Vector3) => {
      const d = t - T0, K = take, from = 0; follow(t, eye, look); fov = 50;
      // It cuts the corner of the square, on the inside of the truck's bend, with the wall before it on the slant, and comes round behind the truck as the road straightens.
      if (d < from) { const k = svykStep(d, SVYW_CUT[0][0], SVYW_CUT[0][0] + 1.6) * (1 - svykStep(d, -1.9, 0)); tmp.set(svykThrough(SVYW_CUT, d, 1), svykThrough(SVYW_CUT, d, 2), svykThrough(SVYW_CUT, d, 3)); eye.lerp(tmp, k); aim.set(svykThrough(SVYW_CUT, d, 4), 3.4, svykThrough(SVYW_CUT, d, 5)); look.lerp(aim, k); return; }
      // From when the truck is at the wall the camera slows, and then goes its own way.
      follow(T0 + from, was, seen); const v = SVYW_V, first = [from, was.x, was.y, was.z], P = [[from - 1, was.x - v, was.y, was.z], first, ...K.path, [K.path[2][0] + 3, K.path[2][1] + 30, 12, 6]];
      tmp.set(svykThrough(P, d, 1), svykThrough(P, d, 2), svykThrough(P, d, 3)); eye.lerp(tmp, svykStep(d, from, from + 1.2) * (1 - svykStep(d, K.join[0], K.join[1])));
      aim.set(svykThrough(K.look, d, 1), svykThrough(K.look, d, 2), svykThrough(K.look, d, 3)); look.lerp(aim, svykStep(d, from, from + 2) * (1 - svykStep(d, K.join[0], K.join[1])));
      fov = svykThrough([[from, 50], [from + 2.4, K.fov], [K.join[0] + 1, K.fov], [K.join[1], 50]], d);
    };
    const own = v3(), ownLook = v3();
    return {
      root, focus: new THREE.Vector3(0, 4, 0), size: 40, ground: false, sky: SVGR_SKY.day,
      frame(t) {
        const s = gone(t), q = way.at(s); d.pose(q.x, q.z, q.yaw, s, SVYW_V, t, way.curve(s + 3)); shade.set(svykTruckShade(E, q.x, q.z, q.yaw));
        svgrLight(ctx, 0, ctx.scene); const fog = ctx.scene.fog as THREE.Fog; fog.near = 70; fog.far = 300;
        pose(t, eye, look); pose(THREE.MathUtils.clamp(t, T0 + take.spot[0], T0 + take.spot[1]), own, ownLook); spot.copy(own); count(t, wall.drawn);
        const inside = spot.x > -0.6; wall.root.visible = true; if (inside) { wall.root.visible = eye.x > 12; wall.paint.visible = false; } else { wall.paint.visible = true; wall.see(spot); }
      },
      camera(cam, shot, t) {
        pose(t, eye, look); cam.up.set(0, 1, 0); cam.position.copy(eye); cam.lookAt(look); cam.fov = fov;
        if (shot.params.cam === "map") { cam.position.set(-60, 60, 70); cam.lookAt(-10, 0, 5); cam.fov = 50; } return true;
      },
    };
  },
};
export const SUBJECTS_SVYWALL: Record<string, Subject> = { svywall: svywSubject };
