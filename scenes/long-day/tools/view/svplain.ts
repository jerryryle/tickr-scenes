// The plain between the surreal town's districts (tools/view/svdrive.ts): its sand, sky and light, and the elephants on stilts that cross it. The elephants and
// their timing round the lens are those of compresstown.ts (how=both), set about the two passages of the drive.
import * as THREE from "three@0.187.0";
import type { ViewCtx } from "./subject.ts";
import { SVCT_END, SVCT_OPEN, SVCT_SHUT, SVCT_SWEEP, svctBend, svctMap } from "./compresstown.ts";
import type { SvctAt, SvctBend, SvctView } from "./compresstown.ts";
import { SVEL_PLAIN, SVEL_ROAD, SVEL_SPEED, SVEL_TAR, SVEL_V, svelHerd, svelLights, SvelSun, svelKitSun } from "./stilts.ts";
import type { SvelWalk } from "./stilts.ts";
import { SVST2_HAZE_PLAIN, SVST2_LIGHT, svst2Sky } from "./stretchtown.ts";
import type { Svst2Light } from "./stretchtown.ts";

const SVPL_DUR = 0.9, SVPL_BACK = SVPL_DUR * 1.4, SVPL_BALANCE = 0.15;   // s: the leaving and the return; the balance of squeeze and curve
const SVPL_EXIT = [0.38, 0.385, 0.35], SVPL_WHEEL = 74;   // when each elephant passes the picture's edge as the town returns, and how far from the camera they swing
const svplUnit = (u: number) => Math.max(0, Math.min(1, u)), svplSoft = (u: number) => { const c = svplUnit(u); return c * c * (3 - 2 * c); };
const svplUp = (u: number) => { const c = svplUnit(u); return c * c * c * (c * (6 * c - 15) + 10); };
// The plain by night, after the sun has been taken, in the order of Svst2Light. The sky's two colours are the ones that the sun's delivery ends in.
const SVPL_NIGHT: Svst2Light = [0x304165, 0x161f3b, 0x2a3858, 0x9db4e0, 0.5, 0x6f8ac8, 0x2a3048, 0.62];
// The plain's last light, as the sun reaches the place where the driver takes it. It is the light that the sun's stop (svtksun.ts) begins in.
const SVPL_EVENING: Svst2Light = [0xeabb8a, 0x64808e, 0xe2b283, 0xffcf94, 2.6, 0xd8c6b0, 0x9c7a50, 2.0];
const SVPL_ASIDE = 46;   // m: how much farther left the left elephant stands in the sun's stop
const SVPL_SET = new THREE.Vector3(1, 0.045, 0.06);   // where the sun stands when it has sunk, straight ahead
// A crossing of the plain: the times of the lens's two movements, and the metres driven by then.
export interface SvplPass { open: number; shut: number; openAt: number; shutAt: number }
export interface SvplState { bend: SvctBend; k: number; view: number }   // how far the plain is open (0 to 1), and how far the camera has gone to its place there
export function svplState(p: SvplPass, t: number): SvplState {
  // (The movement's own clock: it opens at SVCT_OPEN and shuts at SVCT_SHUT.)
  const own = t < (p.open + p.shut) / 2 ? Math.min(SVCT_OPEN + 4, SVCT_OPEN + t - p.open) : Math.max(SVCT_SHUT - 4, SVCT_SHUT + t - p.shut), bend = svctBend("both", own, SVPL_DUR, SVPL_BALANCE);
  const k = bend.away ? 1 : bend.move === 1 ? svplUnit((t - p.open) / SVPL_DUR + 0.5) : bend.move === 2 ? 1 - svplUnit((t - p.shut) / SVPL_BACK + 0.5) : 0;
  return { bend, k, view: svplUp((t - p.open + 1.1) / 1.8) - svplUp((t - p.shut + 0.2 - SVPL_BACK / 2) / 2) };
}
export function svplPlain(ctx: ViewCtx, passes: SvplPass[]) {
  const root = new THREE.Group(), el = 15 * Math.PI / 180, az = -28 * Math.PI / 180, L = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  // The sand on both sides, and the road as a sheet of its own that comes in over the town's road and goes again.
  const lay = (z: number[][], mat: THREE.Material) => { const pos: number[] = [], nrm: number[] = []; for (let x = -420; x < 1200; x += 60) for (const [a, b] of z) { pos.push(x, 0, a, x, 0, b, x + 60, 0, b, x, 0, a, x + 60, 0, b, x + 60, 0, a); for (let i = 0; i < 6; i++) nrm.push(0, 1, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; root.add(m); return m; };
  const sand = lay([[-900, -250], [-250, -60], [-60, -6], [6, 60], [60, 250], [250, 900]], new THREE.MeshLambertMaterial({ color: SVEL_PLAIN })); sand.position.y = -0.04;
  const roadMat = new THREE.MeshLambertMaterial({ color: SVEL_TAR, transparent: true, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 }), edgeMat = new THREE.MeshLambertMaterial({ color: SVEL_PLAIN, transparent: true, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 });
  const road = lay([[-SVEL_ROAD, SVEL_ROAD]], roadMat), edge = lay([[-6, -SVEL_ROAD], [SVEL_ROAD, 6]], edgeMat); road.position.y = edge.position.y = 0.004;
  const sky = svst2Sky(); root.add(sky.mesh); const skyMat = sky.mesh.material as THREE.MeshBasicMaterial; skyMat.blending = THREE.CustomBlending; skyMat.blendSrcAlpha = THREE.OneFactor; skyMat.depthTest = false;   // (blended, and yet drawn with what is solid, so that everything else stands in front of it)
  sky.mesh.renderOrder = -9;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(62, 40), new THREE.MeshBasicMaterial({ color: 0xfff6da, blending: THREE.CustomBlending, blendSrcAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, fog: false })); disc.renderOrder = -8; disc.frustumCulled = false; root.add(disc);
  // The stars, which come out once the sun is gone.
  const spots: number[] = [], rnd = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 110; i++) { const a = (rnd(i) - 0.5) * 2.6, h = 0.05 + 0.75 * rnd(i + 200) ** 1.4; spots.push(1300 * Math.cos(h) * Math.cos(a), 1300 * Math.sin(h), 1300 * Math.cos(h) * Math.sin(a)); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(spots, 3)), new THREE.PointsMaterial({ color: 0xbfd0ff, size: 1, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false })); stars.frustumCulled = false; root.add(stars);
  // The elephants. Each stands `z` m across the road at the time `at`. The first two of a crossing are near as the town leaves, and the other three as the next one comes.
  const walks: SvelWalk[] = passes.flatMap((p) => ([[50, -52, 1, 0, 0], [70, 60, -1, 2, 0], [48, -8, 1, 1, 1], [93, 12, -1, 0, 1], [65, 39, -1, 2, 1]] as const).map(([x, z, dir, kind, late]) => {
    const place = (late ? p.shutAt : p.openAt) + x, at = late ? p.shut : p.open; return { x: place, dir: dir as 1 | -1, kind, lead: dir * z - SVEL_SPEED * at };
  })), places = walks.map((w) => w.x), leads = walks.map((w) => w.lead);
  const cut = { value: new THREE.Vector4(0, 0, 1e9, 1e9) }, onHerd = new SvelSun(L), herdMat = new THREE.MeshLambertMaterial({ vertexColors: true }), base = ctx.mats.solid.onBeforeCompile;
  herdMat.customProgramCacheKey = () => "svpl-herd";
  herdMat.onBeforeCompile = (s, r) => {
    // (The elephants stand in the plain's haze from the first, so they do not fade in while the street's haze draws back.)
    base.call(ctx.mats.solid, s, r); s.uniforms.uCut = cut; s.vertexShader = "varying vec2 vPlace;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvPlace = (batchingMatrix * vec4(transformed, 1.0)).xz;");
    s.fragmentShader = "uniform vec4 uCut; varying vec2 vPlace;\n" + s.fragmentShader.replace("#include <fog_fragment>", `#ifdef USE_FOG
gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(${SVST2_HAZE_PLAIN[0].toFixed(1)}, ${SVST2_HAZE_PLAIN[1].toFixed(1)}, vFogDepth));
#endif`).replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nvec2 off = vPlace - uCut.xy; if (abs(off.y) > off.x * (off.y < 0.0 ? uCut.z : uCut.w)) discard;");
  };
  const herd = svelHerd(root, walks, L, onHerd.on(herdMat)), { sun, hemi } = svelLights(ctx), M = new THREE.Matrix4(), mid = new THREE.Vector3(), A = new THREE.Color(), B = new THREE.Color(), at: SvctAt = { x: 0, y: 0, z: 0, size: 1 };
  const view: SvctView = { how: "both", e: 0, x: 0, ex: 0, eh: 0, ez: 0, yaw: 0 };
  let apart = false;
  return {
    root,
    // Has the next frame() show the elephants alone, moved by `by`, for the sun's stop, which has a ground and a sky of its own; or with null the whole plain.
    alone(by: THREE.Vector3 | null) {
      apart = !!by; for (const m of [sand, road, edge, sky.mesh]) m.visible = !by;
      if (by) root.position.copy(by); else root.position.set(0, 0, 0);
      herdMat.color.setScalar(by ? 0.45 : 1);   // (they stand against the light)
    },
    // The plain at time t, after the district's own light has been set. `x` is the truck's place and `gone` the metres it has driven, and
    // `sink` is how far the sun has gone down to where the driver finds it (0 to 1).
    frame(t: number, n: number, s: SvplState, x: number, gone: number, eye: THREE.Vector3, night: number, sink: number) {
      const { bend, k } = s; root.visible = bend.away || bend.move > 0; svelKitSun.deep.value = root.visible ? k : 0; if (!root.visible) return;
      const p = passes[n], shift = x - gone, back = bend.move === 2 ? (t - p.shut) / SVPL_BACK + 0.5 : bend.away ? Math.max(-0.5, (t - p.shut) / SVPL_BACK + 0.5) : -1;
      // Its light, sky and haze, blended in over the town's.
      const day = SVST2_LIGHT.day[1], to = (i: 0 | 1 | 2 | 3 | 5 | 6, c: THREE.Color) => c.setHex(day[i]).lerp(B.setHex(SVPL_EVENING[i]), sink).lerp(B.setHex(SVPL_NIGHT[i]), night), num = (i: 4 | 7) => { const d = day[i] + (SVPL_EVENING[i] - day[i]) * sink; return d + (SVPL_NIGHT[i] - d) * night; };
      const fog = ctx.scene.fog as THREE.Fog; fog.color.lerp(to(2, A), k); fog.near *= Math.pow(SVST2_HAZE_PLAIN[0] / fog.near, k); fog.far *= Math.pow(SVST2_HAZE_PLAIN[1] / fog.far, k);
      sun.position.normalize(); const down = sun.intensity * sun.position.y; sun.position.lerp(L, k).normalize(); sun.color.lerp(to(3, A), k); sun.intensity = (down + (num(4) * L.y - down) * k) / sun.position.y; sun.position.multiplyScalar(100);
      hemi.color.lerp(to(5, A), k); hemi.groundColor.lerp(to(6, A), k); hemi.intensity += (num(7) - hemi.intensity) * k;
      sky.set(to(0, new THREE.Color()), to(1, new THREE.Color())); skyMat.opacity = roadMat.opacity = edgeMat.opacity = k; sky.mesh.position.x = eye.x;
      stars.visible = night > 0; stars.position.copy(eye); (stars.material as THREE.PointsMaterial).opacity = 0.8 * k * night;
      disc.visible = night < 1; (disc.material as THREE.MeshBasicMaterial).opacity = k; disc.position.copy(eye).addScaledVector(mid.copy(L).lerp(SVPL_SET, sink).normalize(), 1300); disc.lookAt(eye);
      // An elephant is drawn only as far as the upright line through the end of the nearer row, as if the row's end wall reached up into the sky.
      cut.value.set(eye.x, eye.z, 1e9, 1e9);
      if (bend.move === 1) { view.bend = bend; view.ex = eye.x; view.eh = eye.y; view.ez = eye.z; for (const side of [-1, 1]) {
        let least = 1e9; for (let a = 0; a <= SVCT_END; a += 2) { svctMap(view, eye.x + a, 4, side * 9.4, eye.x, at); if (at.x > eye.x + 0.1) least = Math.min(least, Math.abs(at.z - eye.z) / (at.x - eye.x)); }
        if (side < 0) cut.value.z = least; else cut.value.w = least;
      } }
      walks.forEach((w, i) => {
        // (The two near ones are gone once the truck has passed them: the first crossing's would otherwise walk on to the road while the truck stands there.)
        // (svelWalked takes a truck that drives without a stop, so its own part of the time is taken off.)
        const j = i % 5; w.x = places[i] + shift; w.lead = leads[i] + SVEL_SPEED * (w.x - 3) / SVEL_V; w.moved = undefined; w.size = 1;
        w.hidden = Math.floor(i / 5) !== n || (back >= 0 || j < 2 && t > p.open + 10) && (j < 2 || back > SVCT_SWEEP[1]);
        // (From the stop's camera the truck would hide the one on the left, and it would seem to stand on the roof.)
        if (apart && j === 2) w.moved = new THREE.Matrix4().makeTranslation(0, 0, -SVPL_ASIDE);
        if (w.hidden || j < 2 || back <= SVCT_SWEEP[0]) return;
        // As the town returns they swing round the camera until they are behind it.
        const a = w.x - eye.x, z = -w.dir * (SVEL_SPEED * t + leads[i]), across = -z, off = Math.atan2(Math.abs(across - eye.z), a), side = Math.sign(across - eye.z), u = (back - SVCT_SWEEP[0]) / (SVCT_SWEEP[1] - SVCT_SWEEP[0]), rim = 55 * Math.PI / 180, end = 125 * Math.PI / 180;
        const out = (SVPL_EXIT[j - 2] - SVCT_SWEEP[0]) / (SVCT_SWEEP[1] - SVCT_SWEEP[0]), turn = (end - off) * Math.pow(u, Math.log((rim - off) / (end - off)) / Math.log(out)), far = Math.hypot(a, across - eye.z), nearer = (SVPL_WHEEL - far) * svplSoft(u / out);
        w.moved = new THREE.Matrix4().makeTranslation(eye.x, 0, eye.z).multiply(M.makeRotationY(-side * turn)).multiply(M.makeTranslation(a / far * nearer - eye.x, 0, (across - eye.z) / far * nearer - eye.z));
      });
      herd.live.visible = herd.dark.visible = k > 0.02; if (apart) herd.dark.visible = stars.visible = disc.visible = false; herd.tone(sun, hemi, bend.move === 0 ? 1 : bend.move === 1 ? svplUnit((k - 0.55) / 0.45) : 1 - svplUnit((back - 0.8) / 0.18)); onHerd.deep.value = k;
      if (k > 0.02) { herd.frame(t, 0, x, eye); onHerd.take(herd.bulks, herd.bulks.length, null); svelKitSun.aim(L).take(herd.casts, herd.casts.length, mid.set(x + 1.7, 1.8, 3), 4.5); }
    },
  };
}
