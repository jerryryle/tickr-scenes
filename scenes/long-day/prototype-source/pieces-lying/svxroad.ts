// The surreal town's house that lies in the road (tools/view.ts). A tall terrace house closes the street ahead. It is a picture laid flat over the road and the square, stretched away from
// the **eye point**, from which alone it stands upright. The truck drives over the front door and up the house, off its top and on along the road, while the camera leaves the eye point and sees the house lying whole on the ground. It then comes down behind the truck again, in the ordinary street beyond the square.
//   make view VIDEO=1 VIEW='svxroad secs=14'
import * as THREE from "three@0.187.0";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import type { SvxpHouse } from "./svxpiece.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { shade } from "../../src/colour.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import { SVGR_SKY, svgrLamp, svgrLight, svgrTree } from "./svground.ts";
import { SVXP_LANE, svxpEase, svxpHouse, svxpKeys, svxpMix, svxpPeople, svxpStage, svxpTruck } from "./svxpiece.ts";

// ---- The picture ----
// The picture is the true solid houses, each point moved along its line from the eye point to the ground. The movement is projective, so straight edges stay straight, and the weight q is passed on as
// the clip position's own w, so colours and windows stay fixed to their walls. Its light is that of the standing houses, and so is its fog wherever the camera is farther from the picture than that.
// Every point lies on the ground, so its depth is taken from its distance in the standing house instead: the picture is drawn after the ground alone, with a depth of its own that is cleared before and after it.
function svxrMaterial(ctx: ViewCtx, eye: { value: THREE.Vector3 }): THREE.Material {
  const base = ctx.mats.facade(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh, r) => {
    base.onBeforeCompile(sh, r); sh.uniforms.uSvxrEye = eye;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uSvxrEye;")
      .replace("#include <project_vertex>", `#include <project_vertex>
  { vec3 ray = transformed - uSvxrEye; float q = -ray.y / uSvxrEye.y; vec4 at = viewMatrix * vec4(uSvxrEye * q + ray, q);
    mvPosition = vec4(at.xyz / q, 1.0); gl_Position = projectionMatrix * at; gl_Position.z = -0.3; }`)
      .replace("#include <fog_vertex>", "#ifdef USE_FOG\nvFogDepth = min(-mvPosition.z, distance(transformed.xz, uSvxrEye.xz));\n#endif");
  };
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + "|svxr";
  return mat;
}

// ---- The film ----
// All times are in seconds. The truck's rear axle is at `x0` at the start and it goes at an even `v`. The house's front is at `front`. The eye point is the follow camera itself until `part`, and stays where that was from then on.
// SVXR_REST is the follow camera of the town's drive (svdrive.ts): m behind the truck's tail, m up, and m ahead of its rear axle to the point it looks at.
const SVXR_F = { x0: -11.6, v: 8, front: 20, part: 3, far: 118, back: 13, high: 19, end: 300 }, SVXR_REST = { back: 11, high: 13, ahead: 24, fov: 50 }, SVXR_GAP: [number, number] = [-9, 10.6], SVXR_TOP = 13.75;   // (m: the top of the tall house's parapet)
// The houses in the picture from the left, whose widths fill the gap. The truck's lane runs through the middle one's door.
// The rows of the street beyond the square, which begins behind the far terrace and runs on to x = `end`.
const SVXR_ON: SvxpHouse[] = [["plainterrace", "b", 2, 6.6], ["lowhouse", "r", 2, 6.2], ["orielhouse", "w", 3, 6.8], ["plainterrace", "u", 3, 6.4], ["crowstepgable", "p", 2, 6.6], ["lowhouse", "o", 2, 6], ["leadmansard", "w", 2, 7], ["plainterrace", "r", 3, 6.6]];
const SVXR_ROW: [SvxpHouse, number][] = [[["plainterrace", "p", 2, 6.4], -0.25], [["tallhouse", "r", 4, 7.4], -0.26], [["lowhouse", "b", 2, 5.8], 0.25]];
type SvxrShot = { away: [number, number]; home: [number, number]; keys: [t: number, x: number, y: number, z: number, ax: number, ay: number, az: number, fov: number][] };
// The moves tried, by the name that move= gives, as svxpiece.ts has them.
const SVXR_MOVES: Record<string, SvxrShot> = {
  crane: { away: [3, 6.5], home: [98, 99], keys: [[3, 4, 27, -10, 30, 0, 2, 50], [6.5, 38, 30, -28, 42, 0, 1, 50], [13.5, 52, 28, -30, 54, 0, 1, 50]] },
  low: { away: [3, 5], home: [11.4, 17.4], keys: [[3, 0, 9, -3, 26, 0, 3, 54], [5, 18.5, 3.4, -4, 36, 0.5, 2.4, 58], [6.6, 30, 4.6, -6, 47, 0, 2, 56], [8, 30, 15, -7.5, 50, 0, 2, 54], [10.2, 11, 34, -14, 47, 0, 2, 54], [13, 8, 36, -15, 48, 0, 2, 54]] },
};
const svxrSubject: Subject = {
  about: "the surreal town's house that lies in the road: move=low|crane (the camera's move), cam=still (from ex=,ey=,ez= to ax=,ay=,az2=), true=1 the house standing up",
  make(ctx, p): Built {
    const F = SVXR_F, move = SVXR_MOVES[p.move ?? "low"]; if (!move) throw new Error(`svxroad: no move "${p.move}"`);
    const E = truckExtents("box16"), rearAt = (t: number) => F.x0 + F.v * t, eyeAt = (t: number, high: number) => new THREE.Vector3(rearAt(t) + E.rear - F.back, high, SVXP_LANE), E1 = eyeAt(F.part, F.high), eye = { value: E1.clone() };
    const slope = SVXR_GAP.map((z) => (z - E1.z) / (F.front - E1.x)) as [number, number], stage = svxpStage(ctx, { near: F.front, far: F.far, gap: SVXR_GAP, slope, square: [18, -150, F.end, 150], bare: true, wide: 20 }), root = new THREE.Group(), truck = svxpTruck(ctx); root.add(stage.root, truck.root);
    // Behind the corner houses the square widens as far as a long terrace, with trees in it, so that over the roofs there is only an ordinary square to be seen. `sides` are its edges as they look from the eye point.
    const sides = ([[-1, slope[0]], [1, slope[1]]] as const).map(([s, k]) => (x: number, out: number): [number, number] => [x, E1.z + (x - E1.x) * k + s * out]);
    for (const [x, z] of [[52, -34], [70, -52], [88, -36], [104, -62], [60, -76], [96, -96], [54, 40], [72, 62], [90, 38], [106, 70], [64, 88], [98, 104]]) svgrTree(stage.plant, stage.sh, x, z, 7, 0.66, 0.35);
    // The far terrace's end walls are square to it, as the road goes in between them.
    { const { pos } = stage.at(F.far).view(); for (let o = 0; o < pos.length; o += 3) if (pos[o] > F.far) pos[o + 2] -= (pos[o] - F.far) * slope[pos[o + 2] < 0 ? 0 : 1]; }
    // The picture.
    const paint = new Batch(), draw = (b: Batch, line: number) => { let z = SVXR_GAP[0]; for (const [h, door] of SVXR_ROW) { svxpHouse(b, h, line, z + h[3] / 2, -1, 0, undefined, { door, d: h[2] > 3 && b === paint ? 5 : undefined }); z += h[3]; } };
    draw(paint, F.front);
    // (The picture has no chimneys on its tall house, which come so near the eye point's height that they would run on for 100 m.)
    { const { pos } = paint.view(); for (let o = 0; o < pos.length; o += 9) if (Math.max(pos[o + 1], pos[o + 4], pos[o + 7]) > SVXR_TOP) for (let j = 3; j < 9; j++) pos[o + j] = pos[o + j % 3]; }
    // (Nor does it show the roof behind that house's parapet, which from any other side would look like a box and two fins standing in the road.)
    { const { pos } = paint.view(), back = F.front + 0.6; for (let o = 0; o < pos.length; o += 3) if (pos[o + 1] > SVXR_TOP - 1.6 && pos[o] > back) pos[o] = back; }
    { const b = paint, y = 0.02; b.span(F.front - 5, -0.02, -9, F.front - 4.7, y, 10.6, 0xc0baa9); for (let i = 0; i < 4; i++) for (let j = 0; j < 14; j++) b.boxTop(F.front - 4.7 + (i + 0.5) * 1.2, y - 0.05, -9 + (j + 0.5) * 1.4, 1.2, 0.1, 1.4, shade(0xb0ab9b, (i + j) % 2 ? 1.04 : 0.95)); }
    const tris = paint.vertexCount / 3, solid = p.true === "1", picture = paint.build(solid ? ctx.mats.facade() : svxrMaterial(ctx, eye))!; root.add(picture); picture.name = "svxr-picture"; picture.frustumCulled = false;
    if (!solid) { stage.ground.traverse((o) => { if (o instanceof THREE.Mesh && o.renderOrder === 0) o.renderOrder = -8; }); picture.renderOrder = -6; picture.onBeforeRender = (r) => r.clearDepth(); picture.onAfterRender = (r) => r.clearDepth(); }
    for (const x of [84, 104]) for (const z of [-6.75, 6.75]) svgrLamp(stage.plant, stage.sh, x, z);
    // The street beyond.
    for (const s of [-1, 1]) {
      let x = F.far + 9.8; for (let i = s > 0 ? 0 : 3; x < F.end; i++) { const h = SVXR_ON[i % SVXR_ON.length], first = x < F.far + 10; svxpHouse(stage.at(x), h, x + h[3] / 2, s * 9.4, 0, -s, s > 0 ? [first ? "gap" : "party", "party"] : ["party", first ? "gap" : "party"]); x += h[3]; }
      stage.sh.cast([[F.far, 0, s * 9.4], [F.far, 8, s * 9.4], [x, 8, s * 9.4], [x, 8, s * 19], [x, 0, s * 19], [F.far, 0, s * 19]]);
      for (let q = F.far + 18; q < F.end; q += 20) { svgrLamp(stage.plant, stage.sh, q, s * 6.75); svgrTree(stage.plant, stage.sh, q + 10, s * 6.75, 7, 0.66, 0.35); }
    }
    stage.done();
    const [left, right] = sides, people = svxpPeople(ctx, [
      { look: 0, way: [[-60, -7.9], [290, -7.9]], d0: 76, pace: 1.35 }, { look: 1, way: [[-60, 7.6], [290, 7.6]], d0: 72, pace: 1.2 }, { look: 3, way: [[0, -7.9], [-60, -7.9]], d0: 4, pace: 1.2 },
      { look: 4, way: [left(36, 1), right(40, 1)], d0: -4, pace: 1.35 }, { look: 2, way: [left(60, 1), right(52, 1)], d0: -4, pace: 1.4 }, { look: 3, way: [right(38, 1), left(62, 1)], d0: -4.5, pace: 1.3 }, { look: 1, way: [left(84, 1), right(80, 1)], d0: -6, pace: 1.35 }, { look: 0, way: [right(62, 1), left(40, 1)], d0: -5, pace: 1.4 },
      { look: 3, way: [[136, 7.7], [290, 7.7]], d0: 0, pace: 1.2 }, { look: 1, way: [[190, -7.7], [90, -7.7]], d0: 0, pace: 1.1 }, { look: 2, way: [[210, 7.8], [90, 7.8]], d0: 0, pace: 1.3 }, { look: 4, way: [[150, -7.8], [290, -7.8]], d0: 0, pace: 1.2 },
    ], [], (x, z) => x > 3 || Math.abs(z) < 6 ? 0 : CURB_H); root.add(people.root);
    ctx.sys.log(`svxroad: ${tris} triangles in the picture; the eye point is at x ${E1.x.toFixed(1)}`);
    const cam3 = new THREE.Vector3(), look = new THREE.Vector3(), to = new THREE.Vector3(), peak = [0, 0]; let fov = 50, now = 0, said = false;
    const film = (t: number) => {
      const x = rearAt(t), w = svxpEase(t, ...move.away), h = svxpEase(t, ...move.home), k = svxpKeys(move.keys, t), f = eyeAt(t, F.high), rest = SVXR_REST;
      cam3.set(svxpMix(f.x, k[0], w), svxpMix(f.y, k[1], w), svxpMix(f.z, k[2], w)); look.set(svxpMix(x + 20, k[3], w), svxpMix(0, k[4], w), svxpMix(SVXP_LANE * 0.5, k[5], w)); fov = svxpMix(svxpMix(50, k[6], w), rest.fov, h);
      cam3.lerp(to.set(x + E.rear - rest.back, rest.high, SVXP_LANE), h); look.lerp(to.set(x + rest.ahead, 0, SVXP_LANE * 0.5), h);
    };
    return {
      root, focus: new THREE.Vector3(9, 5, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t) {
        now = t; film(t); truck.set(rearAt(t), F.v, t); eye.value.copy(eyeAt(Math.min(t, F.part), F.high)); people.frame(t); svgrLight(ctx, 0, ctx.scene);
        const i = ctx.renderer.info.render; peak[0] = Math.max(peak[0], i.triangles); peak[1] = Math.max(peak[1], i.calls); if (t > 17.5 && !said) { said = true; ctx.sys.log(`svxroad: peak ${peak[0]} triangles and ${peak[1]} draws`); }
      },
      camera(cam, shot) {
        const q = shot.params; cam.up.set(0, 1, 0);
        if (q.cam === "still") { cam.position.set(num(q, "ex", 0), num(q, "ey", 40), num(q, "ez", -40)); cam.lookAt(num(q, "ax", 40), num(q, "ay", 0), num(q, "az2", 0)); if (q.fov === undefined) cam.fov = 50; return true; }
        film(now); cam.position.copy(cam3); cam.lookAt(look); if (q.fov === undefined) cam.fov = fov; return true;
      },
    };
  },
};
export const SUBJECTS_SVXROAD: Record<string, Subject> = { svxroad: svxrSubject };
