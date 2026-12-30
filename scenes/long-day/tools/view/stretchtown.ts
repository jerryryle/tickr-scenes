// The viewer's subject of the town that stretches (tools/view.ts): a prototype for the surrealist town. A box truck drives
// down a dense street, and in about a second the town pulls away to the horizon and leaves the elephants' plain
// (stilts.ts). Some 13 s later it rushes back in and the street carries on from the same house.
//   make view VIDEO=1 VIEW='stretchtown how=rigid cam=chase secs=22; stretchtown how=elastic cam=back secs=22'
//
// Everything is a pure function of time. The road and the truck on it never move from their places. The town is one set
// of lots given by their place along the street, and the street resumes at the place it was cut: before the plain a lot
// stands at its place, and after it the same lot stands the plain's length farther on.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { num } from "./subject.ts";
import type { Built, Subject } from "./subject.ts";
import { SVEL_HALF, SVEL_LANE, SVEL_PLAIN, SVEL_V, svelChase, svelCount, svelGround, svelHerd, svelLights, svelShade, svelShape, svelTris, svelTruck, svelKitSun, SvelSun } from "./stilts.ts";
import type { SvelWalk } from "./stilts.ts";

export type Svst2How = "rigid" | "elastic" | "fold";
// When the middle of the opening and of the closing fall (s), and the plain's length that comes to (m).
const SVST2_OPEN = 4, SVST2_SHUT = 17, SVST2_LONG = (SVST2_SHUT - SVST2_OPEN) * SVEL_V;
// The town: lots 14 m along the street and 22 m deep, two to a block, in four rows on each side.
const SVST2_LOT = 14, SVST2_DEEP = 22, SVST2_COLS = 24, SVST2_ROWS = 4, SVST2_FROM = -8;
const SVST2_RING = 900;                          // m: how far off the rigid blocks end
const SVST2_STRETCH = 60, SVST2_REACH = 230;      // the elastic town's longest stretch; m: how far the folding runs
export const SVST2_HAZE_TOWN = [45, 210], SVST2_HAZE_PLAIN = [220, 1000];   // m: the haze's near and far in the street and on the plain

const svst2Unit = (u: number) => Math.max(0, Math.min(1, u));
const svst2Ease = (u: number) => { const c = svst2Unit(u); return c * c * (3 - 2 * c); };
// How far the town is open at time t for a movement of `d` seconds (0 the street, 1 the plain), and how far through the
// movement it is, 0 to 1 (`u`), in which direction (`way`).
export function svst2Open(t: number, d: number): { e: number; u: number; way: 1 | -1; shift: number } {
  const later = t > (SVST2_OPEN + SVST2_SHUT) / 2, u = svst2Unit((t - (later ? SVST2_SHUT : SVST2_OPEN)) / d + 0.5);
  return { e: later ? 1 - svst2Ease(u) : svst2Ease(u), u, way: later ? -1 : 1, shift: later ? SVST2_LONG : 0 };
}

export interface Svst2Lot { x: number; side: 1 | -1; row: number; bx: number; bz: number }
const svst2X = new THREE.Vector3(), svst2Y = new THREE.Vector3(), svst2Z = new THREE.Vector3();
// Lot `l`'s matrix (its shape stands with the road's edge at z 0 and reaches back along +z), or false where it is out of
// sight. `m` is its place while the street stands, in the street's own frame, the truck being at 0 half way through a movement.
export function svst2Pose(how: Svst2How, l: Svst2Lot, o: { e: number; u: number; way: 1 | -1 }, d: number, far: number, out: THREE.Matrix4): boolean {
  const z = l.side * (SVEL_HALF + l.row * SVST2_DEEP), s = l.side;
  // (A lot on the left is turned round to face the road: its x runs the other way.)
  svst2X.set(s, 0, 0); svst2Y.set(0, 1, 0); svst2Z.set(0, 0, s);
  let x = l.x, Z = z, y = 0;
  if (how === "rigid") {
    // Each block goes straight out from the truck. Its distance grows by equal factors in equal times, so it shrinks evenly.
    const r = Math.hypot(l.bx, l.bz), k = Math.pow((SVST2_RING + 1.5 * r) / r, o.e) - 1; if (r * (k + 1) > far + 30) return false;
    x += l.bx * k; Z += l.bz * k;
  } else if (how === "elastic") {
    // The whole street is one sheet pulled out along the road, and half as strongly across it, getting lower as it goes.
    const K = svst2Rubber(o); if (K.h < 0.012) return false;
    x *= K.along; Z = s * (SVEL_HALF + l.row * SVST2_DEEP * K.across); svst2X.multiplyScalar(K.along); svst2Y.multiplyScalar(K.h); svst2Z.multiplyScalar(K.across);
  } else {
    // Each house leans back from the road and down, its uprights turning at the foot as a pop-up box folds.
    const q = svst2Folded(Math.hypot(l.x, l.bz * 0.6), o); if (q >= 1 && svst2Sand(o) > Math.hypot(l.x, l.bz) + 24) return false;
    const a = q * q * Math.PI / 2; svst2Y.set(0, Math.max(0.02, Math.cos(a)), s * Math.sin(a)); y = 0.12 * q;
  }
  out.makeBasis(svst2X, svst2Y, svst2Z).setPosition(x, y, Z); return true;
}
// The elastic town's stretch along and across the road and its height. It comes back a little past its shape and settles.
export function svst2Rubber(o: { e: number; u: number; way: 1 | -1 }) {
  if (o.way > 0) return { along: Math.pow(SVST2_STRETCH, o.e), across: Math.pow(SVST2_STRETCH, o.e * 0.6), h: Math.pow(1 - o.e, 0.8) };
  const v = svst2Unit(o.u / 0.72), e = 1 - svst2Ease(v), after = svst2Unit((o.u - 0.72) / 0.28), over = Math.sin(after * Math.PI) * (1 - after) * 0.16 * (o.u > 0.72 ? 1 : 0);
  return { along: Math.pow(SVST2_STRETCH, e) * (1 - 0.35 * over), across: Math.pow(SVST2_STRETCH, e * 0.6), h: Math.pow(1 - e, 0.8) * (1 + over) };
}
// How far a house `r` m from the truck has folded (0 to 1), and how far out the sand has closed over the folded ones (m).
const svst2Turn = (o: { u: number; way: 1 | -1 }) => o.way > 0 ? o.u : 1 - o.u;
export function svst2Folded(r: number, o: { u: number; way: 1 | -1 }): number { return svst2Unit((svst2Turn(o) - 0.42 * Math.min(1, r / SVST2_REACH)) / 0.4); }
export function svst2Sand(o: { u: number; way: 1 | -1 }): number { return (svst2Turn(o) - 0.4) / 0.55 * (SVST2_REACH + 60); }

// ---- the houses ---------------------------------------------------------------------------------------
export const SVST2_WALLS = [0xb9ad97, 0xa39a8c, 0xc6bfae, 0x9d8b78, 0xb0b2aa, 0xbfae98], SVST2_ROOFS = [0x4c5158, 0x565049, 0x444a52, 0x5d4a42, 0x4f5550, 0x565049];
// A lot: its pavement and kerb by the road (the front row's), its yard, and a plain house of its kind.
export function svst2House(b: Batch, kind: number, front: boolean) {
  const W = SVST2_LOT, D = SVST2_DEEP, H = [6.2, 7.4, 5.8, 8.6, 6.6, 7.8][kind], w = [13.4, 12.6, 13.4, 13.4, 12.2, 13.4][kind], z0 = front ? 5 : 3, deep = 10.5;
  const lay = (a: number, c: number, y: number, col: number) => b.poly([[-W / 2, y, c], [W / 2, y, c], [W / 2, y, a], [-W / 2, y, a]], null, col);
  if (front) { lay(0, 2.8, 0.15, 0xa7a59f); lay(2.8, D, 0.12, 0x8d8b80); b.box(0, 0.075, 0.12, W, 0.17, 0.24, 0xc9c7bf); } else lay(0, D, 0.12, kind % 2 ? 0x7e8a6c : 0x8d8b80);
  b.box(0, H / 2, z0 + deep / 2, w, H, deep, SVST2_WALLS[kind]);
  if (kind === 3) { b.box(0, H + 0.1, z0 + deep / 2, w + 0.5, 0.3, deep + 0.5, 0xcfcabd); b.box(3.6, H + 0.9, z0 + 6, 1.1, 1.6, 1.4, 0x8a7462); }
  else { b.box(0, H + 0.03, z0 + deep / 2, w + 0.5, 0.14, deep + 0.7, 0xcfcabd); b.prism(0, H + 1.4, z0 + deep / 2, w + 0.5, 2.7, deep + 0.7, SVST2_ROOFS[kind]); b.box(kind % 2 ? 4.8 : -4.8, H + 2.5, z0 + deep / 2, 1, 2.2, 1.3, 0x8a7462); }
  const rows = H > 8 ? [1.75, 4.4, 7] : [1.75, 4.6];
  for (const y of rows) for (const i of [-1, 0, 1]) {
    const X = i * 4;
    if (i === 0 && y < 2) { b.box(X, 1.2, z0, 1.4, 2.4, 0.16, 0xdcd8cc); b.box(X, 1.1, z0 - 0.05, 1.05, 2.1, 0.16, [0x2f4536, 0x3a2f2c, 0x2d3a4c][kind % 3]); continue; }
    b.box(X, y, z0, 1.45, 1.8, 0.14, 0xdcd8cc); b.aux.z = (kind * 5 + i * 3 + Math.round(y)) % 5 < 2 ? -2 : -1; b.box(X, y, z0 - 0.03, 1.2, 1.55, 0.16, 0x434c54); b.aux.z = -1;
  }
}
// Its shape alone, for its shadow.
function svst2Solid(b: Batch, kind: number) { const H = [6.2, 7.4, 5.8, 8.6, 6.6, 7.8][kind], z = 10; b.box(0, H / 2, z, 13, H, 10.5, 0); if (kind !== 3) b.prism(0, H + 1.4, z, 13.6, 2.7, 11, 0); }

// The lit vertex-coloured material that can sink into one flat colour (`uTo`): all of it by `uMix`, and what is
// within `uDisc` metres of the point uMid on the ground wholly.
function svst2Material(base: THREE.Material) {
  const u = { uTo: { value: new THREE.Color() }, uMix: { value: 0 }, uDisc: { value: -99 }, uMid: { value: 0 } }, m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s, r) => {
    base.onBeforeCompile(s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vLie;").replace("#include <project_vertex>", "#include <project_vertex>\nvLie = (modelMatrix * batchingMatrix * vec4(transformed, 1.0)).xz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vLie; uniform vec3 uTo; uniform float uMix, uDisc, uMid;")
      .replace("#include <opaque_fragment>", "outgoingLight = mix(outgoingLight, uTo, max(uMix, 1.0 - smoothstep(uDisc - 22.0, uDisc, distance(vLie, vec2(uMid, 0.0)))));\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "svst2-sink"; return { m, u };
}
// A sky that goes from one pair of colours (horizon, height) to another.
export function svst2Sky() {
  const g = new THREE.SphereGeometry(1500, 24, 24), P = g.getAttribute("position"), C = new THREE.BufferAttribute(new Float32Array(P.count * 3), 3), a = new THREE.Color(), b = new THREE.Color(), c = new THREE.Color(); g.setAttribute("color", C);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); mesh.renderOrder = -10; mesh.frustumCulled = false;
  return { mesh, set(low: THREE.Color, high: THREE.Color) { for (let i = 0; i < P.count; i++) { c.copy(a.copy(low)).lerp(b.copy(high), Math.pow(svst2Unit(P.getY(i) / 1050), 0.7)); C.setXYZ(i, c.r, c.g, c.b); } C.needsUpdate = true; } };
}
// The light of the street and of the plain, by day and at dusk: the sky's horizon and height, the haze, the sun's colour and strength, the sky light's two colours and strength.
export type Svst2Light = [low: number, high: number, haze: number, sun: number, sunK: number, sky: number, ground: number, skyK: number];
export const SVST2_LIGHT: Record<"day" | "dusk", [Svst2Light, Svst2Light]> = {
  day: [[0xe6e3d8, 0xa3b4be, 0xe2dfd3, 0xfff0d8, 1.7, 0xe4ebf0, 0x8c8a80, 2.1], [0xf3dcae, 0x86aeb4, 0xf0d9ac, 0xffdfae, 3.9, 0xcfdde6, 0x9c8a68, 2.15]],
  dusk: [[0xa69aa6, 0x48587f, 0x948c9c, 0x9fb2e0, 0.4, 0x8494c2, 0x5a4a40, 1.0], [0xe0a072, 0x5a6c94, 0xb0745c, 0xff9a66, 0.7, 0x7a86b8, 0x3a2e36, 1.15]] };

const svst2Town: Subject = {
  about: "a dense street that opens onto the elephants' plain in front of the truck and closes again: how=rigid|elastic|fold, dur= the movement's length (1.2 s), from= the time the shot begins at (s; it opens at 4 and closes at 17); cam=chase|back (lower and farther behind)|side (over the roofs, first where it opens and then where it closes)",
  make(ctx, p): Built {
    const root = new THREE.Group(), how = (p.how ?? "rigid") as Svst2How, dur = num(p, "dur", 1.2), from = num(p, "from", 0), x0 = -SVEL_V * SVST2_OPEN;
    const el = 15 * Math.PI / 180, az = -28 * Math.PI / 180, L = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    const g = new Batch(); svelGround(g, -900, 1260, false); const ground = g.build(ctx.mats.solid)!; ground.frustumCulled = false; root.add(ground);
    const dashes = new Batch(); for (let x = -198; x < 450; x += 9) dashes.poly([[x, 0, 0.09], [x + 3, 0, 0.09], [x + 3, 0, -0.09], [x, 0, -0.09]], null, 0xe8e2d2);
    // (The markings are their own mesh, which only the elastic street stretches; `plainDash` are the plain's.)
    const town = svst2Material(ctx.mats.solid), herdMat = svst2Material(ctx.mats.solid), dashMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
    const streetDash = dashes.build(dashMat())!, plainDash = new THREE.Mesh(streetDash.geometry, dashMat()); for (const d of [streetDash, plainDash]) { d.position.y = 0.04; d.frustumCulled = false; root.add(d); }
    const sky = svst2Sky(); root.add(sky.mesh);
    const walks: SvelWalk[] = [{ x: 52, dir: 1, lead: -0.5, kind: 0 }, { x: 98, dir: -1, lead: 6, kind: 2 }, { x: 188, dir: 1, lead: -14, kind: 1 }, { x: 236, dir: -1, lead: 8, kind: 0 }, { x: 290, dir: 1, lead: 20, kind: 2 }];
    const onTruck = svelKitSun, onHerd = new SvelSun(L), herd = svelHerd(root, walks, L, onHerd.on(herdMat.m)), truck = svelTruck(root), eye = new THREE.PerspectiveCamera(), mid = new THREE.Vector3(), { sun, hemi } = svelLights(ctx);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2c2d30 })); under.position.y = 0.06; root.add(under);
    const cast = svelShade();   // (the houses' shadows, which fade by themselves)
    // The lots, each an instance of one of twelve shapes, and their shadows, drawn only while the light throws any.
    const lots: Svst2Lot[] = [];
    for (let i = 0; i < SVST2_COLS; i++) for (const side of [-1, 1] as const) for (let row = 0; row < SVST2_ROWS; row++) {
      const x = (SVST2_FROM + i + 0.5) * SVST2_LOT; lots.push({ x, side, row, bx: (Math.floor((SVST2_FROM + i) / 2) * 2 + 1) * SVST2_LOT + 0.1, bz: side * (SVEL_HALF + (row + 0.5) * SVST2_DEEP) });
    }
    const shape = [true, false].flatMap((f) => [0, 1, 2, 3, 4, 5].map((k) => svelShape((b) => svst2House(b, k, f), ctx.mats.solid))), solid = [0, 1, 2, 3, 4, 5].map((k) => svelShape((b) => svst2Solid(b, k), ctx.mats.solid));
    const batch = (S: THREE.BufferGeometry[], m: THREE.Material) => { const B = new THREE.BatchedMesh(lots.length, S.reduce((n, q) => n + q.getAttribute("position").count, 0), 0, m); B.sortObjects = false; B.frustumCulled = false; for (const q of S) B.addGeometry(q); root.add(B); return B; };
    const B = batch(shape, town.m), S = batch(solid, cast.shade); S.perObjectFrustumCulled = false;
    lots.forEach((l, i) => { const kind = (Math.imul(i * 7 + l.row * 3 + 5, 2654435761) >>> 0) % 6; B.addInstance((l.row ? 6 : 0) + kind); S.addInstance(kind); });
    const M = new THREE.Matrix4(), T = new THREE.Matrix4(), A = new THREE.Color(), C = new THREE.Color(), D = new THREE.Color(), haze = new THREE.Color();
    let truckX = x0, now = 0, up = 0, farthest = 0, said = -1;
    const count = svelCount(ctx, `stretchtown ${how}`, () => `${up} of ${lots.length} lots up, farthest ${farthest.toFixed(0)} m; a lot ${svelTris(new THREE.Mesh(shape[0]))} triangles in front and ${svelTris(new THREE.Mesh(shape[6]))} behind; the truck ${svelTris(truck.T.root)}`);
    return {
      root, focus: new THREE.Vector3(0, 10, 0), size: 24, ground: false,
      frame(time, shot) {
        const t = now = time + from, o = svst2Open(t, dur), k = o.e, dusk = num(shot.params, "night", 0) > 0, [a, b] = SVST2_LIGHT[dusk ? "dusk" : "day"], mix = (i: 0 | 1 | 2 | 3 | 5 | 6, c: THREE.Color) => c.setHex(a[i]).lerp(D.setHex(b[i]), k);
        count(time);
        // (The haze runs out ahead of the town, by equal factors in equal times.)
        const span = (i: 0 | 1) => SVST2_HAZE_TOWN[i] * Math.pow(SVST2_HAZE_PLAIN[i] / SVST2_HAZE_TOWN[i], k), far = span(1);
        mix(2, haze); ctx.scene.fog = new THREE.Fog(haze.getHex(), span(0), far); sky.set(mix(0, A), mix(1, C));
        sun.position.copy(L).lerp(svst2X.set(-0.35, 0.75, 0.55), 1 - k).multiplyScalar(100); mix(3, sun.color); const up1 = sun.position.y / sun.position.length();
        // (The light the sun lays on the ground goes evenly from one to the other, however high it stands on the way.)
        sun.intensity = (a[4] * 0.77 + (b[4] * L.y - a[4] * 0.77) * k) / up1; mix(5, hemi.color); mix(6, hemi.groundColor); hemi.intensity = a[7] + (b[7] - a[7]) * k;
        truckX = truck.at(t, x0, dusk); under.position.x = truckX + 1.7; under.position.z = SVEL_LANE;
        // The plain's colour as it is lit now, which the elastic and the folded houses sink into.
        A.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI).add(C.copy(sun.color).multiplyScalar(sun.intensity * up1 / Math.PI)); town.u.uTo.value.setHex(SVEL_PLAIN).multiply(A);
        town.u.uMix.value = how === "elastic" ? svst2Ease((k - 0.45) / 0.5) : 0; town.u.uDisc.value = how === "fold" ? svst2Sand(o) : -99; town.u.uMid.value = o.shift;
        // The elephants come out of the haze as the town leaves, and go back into it.
        const out = svst2Ease((k - 0.45) / 0.5); herdMat.u.uTo.value.copy(haze); herdMat.u.uMix.value = 1 - out; herd.live.visible = out > 0.02; herd.dark.visible = k > (how === "elastic" ? 0.72 : 0.02);   // (the elastic slabs, sinking, would cross the shadows' plane)
        herd.tone(sun, hemi, svst2Ease((k - 0.3) / 0.7)); cast.tone(sun, hemi, svst2Ease(k / 0.3) * (how === "rigid" ? 1 : 1 - svst2Ease((k - 0.35) / 0.4))); if (k > 0.02) {
          this.camera!(eye, shot, time); herd.frame(t, x0, truckX, eye.position); onHerd.take(herd.bulks, herd.bulks.length, null); onTruck.aim(L).take(herd.casts, herd.casts.length, mid.set(truckX + 1.7, 1.8, SVEL_LANE), 4.5);
        }
        onTruck.deep.value = onHerd.deep.value = svst2Ease((k - 0.6) / 0.4);
        T.makeTranslation(o.shift, 0, 0); up = farthest = 0;
        if (k > 0 || said !== o.shift) lots.forEach((l, i) => {
          const on = svst2Pose(how, l, o, dur, far, M); B.setVisibleAt(i, on); S.setVisibleAt(i, on && k > 0.02); if (!on) return;
          M.premultiply(T); B.setMatrixAt(i, M); up++; farthest = Math.max(farthest, Math.hypot(M.elements[12] - truckX, M.elements[14])); if (k > 0.02) S.setMatrixAt(i, M.premultiply(herd.flat));
        }); else up = lots.length;
        said = k > 0 ? -1 : o.shift; B.visible = up > 0; S.visible = up > 0 && k > 0.02;
        const pull = how === "elastic" ? svst2Rubber(o).along : 1; streetDash.position.x = o.shift; streetDash.scale.x = pull;
        (plainDash.material as THREE.MeshBasicMaterial).opacity = how === "elastic" ? svst2Ease((k - 0.7) / 0.3) : 0; plainDash.visible = how === "elastic" && k > 0.7; (streetDash.material as THREE.MeshBasicMaterial).opacity = how === "elastic" ? 1 - svst2Ease((k - 0.55) / 0.35) : 1; streetDash.visible = pull < 50;
        if (how !== "elastic") streetDash.position.x = 0;
      },
      camera(cam, shot) {
        const P = shot.params, x = truckX;
        if (P.cam === "back") { cam.position.set(x - 1.8 - 21, 5.2, SVEL_LANE); cam.up.set(0, 1, 0); cam.lookAt(x + 30, num(P, "ay", 12), SVEL_LANE * 0.5); if (P.fov === undefined) cam.fov = 50; }
        else if (P.cam === "side") { const c = (now > (SVST2_OPEN + SVST2_SHUT) / 2 ? SVST2_LONG : 0) - 4; cam.position.set(c - 14, 36, 35); cam.up.set(0, 1, 0); cam.lookAt(c + 10, 3, -3); if (P.fov === undefined) cam.fov = 46; }
        else { svelChase(cam, x, 24); if (P.fov === undefined) cam.fov = 50; }
        return true;
      },
    };
  },
};
export const SUBJECTS_STRETCHTOWN: Record<string, Subject> = { stretchtown: svst2Town };
