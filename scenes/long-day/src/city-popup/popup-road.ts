// Storybrook's road: the land the pop-up town turns to collage as the truck nears it, over the stretch
// where its reach runs (CountryRoad.themeAt), drawn by countryworld.ts with these pieces.
//
// 1. The ground and verges go to the town's green paper (PP_PAGE.table), and fields become flat
//    panels of loud construction paper with crooked edges (prdField), glued down with green between.
// 2. The road is the town's black road with crooked yellow dashes (prdDash), and no white lines.
// 3. Roadside trees are lollipops and utility poles lolly sticks, each standing on a **road tab**: its
//    cards lie flat on the ground far ahead of the truck, fold up about their feet with a spring as
//    the truck comes within PRD.open of them along the road, and lie down again once it is PRD.close
//    past (PrdCards, prdMaterial). How far a card lies folded follows from the truck's place on the
//    road alone, which the material reads from PRD_AT each frame, so it is exact under scrubbing and
//    keeps no state.
// 4. The welcome sign and the distance boards are a child's: a paper board on lolly sticks over a
//    backing card, hand-lettered in crayon (prdBoard).
import * as THREE from "three@0.187.0";
import { Batch } from "../geom.ts";
import { kgCut, kgDisc, kgLolly, kgRect } from "./popup-collage.ts";
import { KG } from "./popup-palette.ts";
import type { KgV3 } from "./popup-collage.ts";
import { applyCraftPaper, PCF_STICK } from "./popup-craft.ts";

// The road tab's distances along the road (m): a card rises from PRD.open ahead of the truck, its
// spring settling over about PRD.rise, and lies down from PRD.close behind it over PRD.down. `lift`
// is how far the hinge sits over the ground, so a card lying flat clears the field panels.
export const PRD = { open: 48, rise: 10, close: 22, down: 8, lift: 0.14, flat: Math.PI / 2 - 0.02 };
// The truck's place, in the road map's coordinates, and the way it drives (+1 or -1): countryworld.ts
// CountryWorld.update sets it each frame.
export const PRD_AT = { s: { value: 0 }, dir: { value: 1 } };
// The fields' construction paper.
export const PRD_FIELDS = [KG.yellow, KG.orange, KG.pink, KG.lime, KG.sky, KG.purple, KG.red];
// The welcome board's paper, its backing card and its crayon.
const PRD_BOARD = KG.yellow, PRD_BACKING = KG.red, PRD_CRAYON = "#2a6bd8";
export const PRD_SIGN = { bg: "#ffd02a", fg: PRD_CRAYON, logo: false, crayon: true };

// A batch of road-tab cards: a Batch whose vertices are tagged, as they are written, with the hinge
// of the card they belong to (hinge), which the material turns them about.
// A vertex's tag (aPrd) is one vec4: its hinge line's offset across itself (e) and height (y), so the
// line runs through e times its horizontal normal and up y; the line's angle about y, plus PRD_BACK_FOLD
// when the card lies flat the other way round it; and its tab's road place.
// (One attribute: a second, two-wide one made every frame of the road a third slower to draw.)
const PRD_BACK_FOLD = 8;
export class PrdCards {
  readonly b = new Batch();
  private runs: { from: number; h: number[] }[] = [];
  // What is drawn next is a card hinged on the horizontal line through (x, y, z) at angle `axis`
  // about y (three.js's sense: 0 is +x), lying PRD.flat about that line when flat (the other way
  // round it if `back`), its tab at road place s.
  hinge(x: number, y: number, z: number, axis: number, back: boolean, s: number) {
    this.runs.push({ from: this.b.view().count, h: [x * Math.sin(axis) + z * Math.cos(axis), y, axis + (back ? PRD_BACK_FOLD : 0), s] });
  }
  build(material: THREE.Material): THREE.Mesh | null {
    const n = this.b.view().count;
    if (!n) { this.runs = []; return null; }
    const tag = new Float32Array(n * 4);
    this.runs.forEach((r, i) => {
      const to = i + 1 < this.runs.length ? this.runs[i + 1].from : n;
      for (let v = r.from; v < to; v++) tag.set(r.h, v * 4);
    });
    this.runs = [];
    const mesh = this.b.build(material)!, g = mesh.geometry;
    g.setAttribute("aPrd", new THREE.BufferAttribute(tag, 4));
    // (Lying flat, a card reaches its own height out from its foot.)
    g.boundingSphere!.radius += 8;
    return mesh;
  }
}

const PRD_GLSL = /* glsl */ `
attribute vec4 aPrd; uniform float uPrdS; uniform float uPrdDir;
vec3 prdRot(vec3 v, vec3 a, float t) { float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c); }
// How far a card whose tab is at road place s lies folded (1 flat, 0 standing): rising with a
// damped spring once the truck is within PRD.open of it, lying down from PRD.close past it.
float prdFolded(float s) {
  float d = (s - uPrdS) * uPrdDir;
  if (d < -${PRD.close.toFixed(1)}) return min(1.0, pow((-d - ${PRD.close.toFixed(1)}) / ${PRD.down.toFixed(1)}, 2.0));
  float x = (${PRD.open.toFixed(1)} - d) / ${PRD.rise.toFixed(1)};
  return x <= 0.0 ? 1.0 : max(exp(-5.0 * x) * cos(9.0 * x), -0.3);
}
`;
let prdMat: THREE.MeshLambertMaterial | null = null;
// The road tabs' material: lit, vertex-coloured, each card turned about its hinge by its fold times
// how far its tab lies folded, with the paper's finish.
export function prdMaterial(): THREE.MeshLambertMaterial {
  if (prdMat) return prdMat;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPrdS = PRD_AT.s; sh.uniforms.uPrdDir = PRD_AT.dir;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + PRD_GLSL)
      .replace("#include <beginnormal_vertex>", `bool prdBack = aPrd.z > ${(PRD_BACK_FOLD / 2).toFixed(1)};
float prdW = prdBack ? aPrd.z - ${PRD_BACK_FOLD.toFixed(1)} : aPrd.z, prdA = (prdBack ? -${PRD.flat.toFixed(4)} : ${PRD.flat.toFixed(4)}) * prdFolded(aPrd.w);
vec3 prdAx = vec3(cos(prdW), 0.0, -sin(prdW)), prdH = vec3(sin(prdW) * aPrd.x, aPrd.y, cos(prdW) * aPrd.x);
vec3 objectNormal = prdRot(normal, prdAx, prdA);
#ifdef USE_TANGENT
vec3 objectTangent = vec3( tangent.xyz );
#endif`)
      .replace("#include <begin_vertex>", "vec3 transformed = prdH + prdRot(position - prdH, prdAx, prdA);");
  };
  m.customProgramCacheKey = () => "prd-card";
  applyCraftPaper(m, { value: 1 });
  return prdMat = m;
}

// Whether a card standing in the plane of U (horizontal) and up, hinged along U, turns the other way
// round it to lie flat away from the road: `out` is the way out from the road there.
function prdBack(U: KgV3, out: [number, number]) {
  const nx = -U[2], nz = U[0];   // (U x up: where a positive turn about U lays the card)
  return nx * out[0] + nz * out[1] < 0;
}
const prdAxis = (U: KgV3) => Math.atan2(-U[2], U[0]);

// A lollipop tree (popup-collage.ts kgLolly) at (x, y, z), h tall, on a road tab at s: each of its two
// crossed cards hinged at its own foot, lying flat away from the road (`out`).
export function prdTree(c: PrdCards, x: number, y: number, z: number, h: number, s: number, out: [number, number], r: () => number) {
  const Us: KgV3[] = [[1, 0, 0], [0, 0, 1]], y0 = y + PRD.lift;
  kgLolly(c.b, x, z, y0, h, r, true, (i) => c.hinge(x, y0, z, prdAxis(Us[i]), prdBack(Us[i], out), s));
}
// A utility pole as a child makes one, at (x, y, z) on a road tab at s: a lolly stick with a lolly-stick
// crossarm and two red paper insulators, one card across the road (U), lying flat along it.
export function prdPole(c: PrdCards, x: number, y: number, z: number, U: KgV3, s: number, r: () => number) {
  const y0 = y + PRD.lift, o: KgV3 = [x, y0, z], up: KgV3 = [0, 1, 0], H = 7.2;
  c.hinge(x, y0, z, prdAxis(U), false, s);
  kgCut(c.b, o, U, up, [[-0.17, 0], [0.17, 0], [0.18, H], [-0.15, H]], 0.08, PCF_STICK);
  kgCut(c.b, [x - U[2] * 0.06, y0, z + U[0] * 0.06], U, up, kgRect(r, 0, H - 0.7, 2.6, 0.32, 0.04, (r() - 0.5) * 0.12), 0.08, PCF_STICK);
  for (const u of [-1, 1]) kgCut(c.b, [x - U[2] * 0.12, y0, z + U[0] * 0.12], U, up, kgDisc(r, u * 1.0, H - 0.35, 0.22, 8), 0.06, KG.red);
}
// A crooked yellow dash on the road: corners at p(u, v) for u along its length (-1..1) and v across.
export function prdDash(g: Batch, r: () => number, p: (u: number, v: number) => [number, number, number]) {
  const q = kgRect(r, 0, 0, 2, 2, 0.12, (r() - 0.5) * 0.1).map(([u, v]) => p(u, v));
  g.tri(...q[0], ...q[1], ...q[2], KG.yellow); g.tri(...q[0], ...q[2], ...q[3], KG.yellow);
}
// A field's paper panel: a grid of nu by nv cells over its corners (a crooked quadrilateral in road
// (s, n)), each point placed by at(s, n).
export function prdField(g: Batch, c: [number, number][], col: number, nu: number, nv: number, at: (s: number, n: number) => [number, number, number]) {
  const P = (u: number, v: number) => {
    const s = (1 - u) * (1 - v) * c[0][0] + u * (1 - v) * c[1][0] + u * v * c[2][0] + (1 - u) * v * c[3][0];
    const n = (1 - u) * (1 - v) * c[0][1] + u * (1 - v) * c[1][1] + u * v * c[2][1] + (1 - u) * v * c[3][1];
    return at(s, n);
  };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = P(i / nu, j / nv), b = P((i + 1) / nu, j / nv), d = P((i + 1) / nu, (j + 1) / nv), e = P(i / nu, (j + 1) / nv);
    g.tri(...a, ...b, ...d, col); g.tri(...a, ...d, ...e, col);
  }
}
// A child's sign board at (x, z) (its foot on the batch's dy) facing along F (towards whoever reads it,
// horizontal): a yellow paper board w by h with its middle `y` up, on a red backing card a little
// bigger and askew, on two lolly sticks. The lettering is the caller's (PRD_SIGN), a few cm in front.
export function prdBoard(b: Batch, x: number, z: number, F: [number, number], y: number, w: number, h: number, r: () => number) {
  const U: KgV3 = [F[1], 0, -F[0]], up: KgV3 = [0, 1, 0], at = (d: number): KgV3 => [x - F[0] * d, 0, z - F[1] * d];
  for (const u of [-w / 2 + 0.6, w / 2 - 0.6]) kgCut(b, [at(0.2)[0] + U[0] * u, 0, at(0.2)[2] + U[2] * u], U, up, [[-0.16, -0.3], [0.16, -0.3], [0.17, y + h / 2 - 0.2], [-0.14, y + h / 2 - 0.2]], 0.08, PCF_STICK);
  kgCut(b, at(0.1), U, up, kgRect(r, 0, y, w + 0.9, h + 0.7, 0.18, (r() - 0.5) * 0.06), 0.06, PRD_BACKING);
  kgCut(b, at(0.02), U, up, kgRect(r, 0, y, w + 0.3, h + 0.25, 0.08), 0.06, PRD_BOARD);
}
