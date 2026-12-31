// The delivery across town, a subject of the viewer (tools/view.ts): the driver holds up a parcel, and somebody on a balcony more than two hundred metres away takes it.
//   make view VIDEO=1 VIEW='svyhand cam=film secs=20'
//
// The one on the balcony is a giant, SVYH_K times the driver's size and SVYH_K times as far from the camera as the driver, at the moment that counts. From the camera's place then, SVYH_EYE,
// the two are of one size and their hands meet. Everything about the giant is therefore made in the **near frame**, as if they were a person who leans from a balcony beside the driver, and the frame is scaled
// about SVYH_EYE by SVYH_K. The parcel is scaled about the same point as it changes hands, so nothing in the picture moves then. The giant and their tower stand still from first to last.
import * as THREE from "three@0.187.0";
import { Character, DRIVER_LOOK, restPose } from "../../src/character.ts";
import type { BodyPose } from "../../src/character.ts";
import { shade } from "../../src/colour.ts";
import { Batch } from "../../src/geom.ts";
import { hash2 } from "../../src/rng.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { truckLayout } from "../../src/truckspec.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { SVGR_SHADE, SVGR_SKY, SvgrShade, svgrLamp, svgrLight, svgrTree } from "./svground.ts";
import { SvykHull, svykCast, svykCount, svykFlat, svykHouse, svykMeet, svykPerson, svykSky, svykThrough, svykTruck } from "./svykit.ts";
import type { SvykKey, SvykPlot } from "./svykit.ts";
import { SVTK_UP, svtkEase, svtkPlace, svtkStroll, svtkV, svtkWalked, svtkWay } from "./svtk.ts";
import type { SvtkV3 } from "./svtk.ts";

const SVYH_K = 16, SVYH_KERB = 4.4, SVYH_V = 9, SVYH_CURB = 0.15;
const SVYH_EYE = [-5.5, 0.7, -1.4] as const;         // m: the camera as the parcel changes hands; the truck stands with its rear axle at x = 0
const SVYH_MEET = [8.6, 2.1, -1.75] as const;        // m: the parcel's middle at that moment
const SVYH_STAND = [8.75, -1.3] as const;            // m: where the driver stands, x and z
// Seconds: the truck brakes from `brake` and stands at `stop`; the driver steps out at `out`, is there by `there`, and has the parcel up by `up`; it changes hands at `take`; the driver sets
// off back at `back` and is in at `in`; and the truck leaves at `go`.
const SVYH_T = { brake: 2, stop: 5.4, out: 6, there: 8.9, lift: 8.4, up: 9.6, take: 10.5, back: 12, in: 14.3, go: 14.8 };
const SVYH_BOX = [0.42, 0.36, 0.46] as const, SVYH_GREEN = 0x7fb03a;   // m: the parcel, from front to back, its height, and across
const SVYH_TOWN = { x0: -110, x1: 420, park: [46, 200, -112, -12.5], tower: [206, 262, -72, -9] };   // the park and the tower's square, as x0, x1, z0 and z1

// Where the truck's rear axle is at t.
const svyhBrake = SVYH_V * (SVYH_T.stop - SVYH_T.brake) / 2, svyhTruckX = (t: number) => {
  const T = SVYH_T; if (t < T.brake) return -svyhBrake - SVYH_V * (T.brake - t); if (t < T.stop) { const s = T.stop - t; return -svyhBrake * (s / (T.stop - T.brake)) ** 2; } if (t < T.go) return 0;
  const s = t - T.go, a = 2.4, w = SVYH_V / a; return s < w ? a * s * s / 2 : SVYH_V * (s - w / 2);
};
const svyhTruckV = (t: number) => (svyhTruckX(t + 0.02) - svyhTruckX(t - 0.02)) / 0.04;
const svyhLane = (x: number) => { const k = Math.max(0, 1 - Math.abs(x) / 17); return 3 + (SVYH_KERB - 3) * k * k * k * (k * (6 * k - 15) + 10); };

// ---- The town ----
function svyhTown(ctx: ViewCtx): THREE.Group {
  setCityStyle(STYLES.victorian, null); const root = new THREE.Group(), g = new Batch(), sh = new SvgrShade(), { x0, x1, park, tower } = SVYH_TOWN, C = SVYH_CURB, chunks = new Map<string, Batch>(), plots: SvykPlot[] = [[(park[0] + park[1]) / 2, (park[2] + park[3]) / 2, 1, 0, (park[1] - park[0]) / 2, (park[3] - park[2]) / 2], [(tower[0] + tower[1]) / 2, (tower[2] + tower[3]) / 2, 1, 0, (tower[1] - tower[0]) / 2, (tower[3] - tower[2]) / 2]];
  svykFlat(g, -400, -500, 900, 500, -0.06, 0x77746a, 100); svykFlat(g, x0 - 60, -6, x1 + 300, 6, 0, 0x6b6b69, 30);
  for (const s of [-1, 1]) { svykFlat(g, x0 - 60, Math.min(s * 6, s * 9.6), x1 + 300, Math.max(s * 6, s * 9.6), C, 0xb0ab9b, 30); for (let x = x0 - 60; x < x1 + 300; x += 30) { g.boxFaces(4 | 16 | 32, x + 15, C - 0.09, s * 6.12, 30, 0.2, 0.28, 0xc0baa9); g.boxTop(x + 15, 0.005, s * 5.75, 30, 0.01, 0.45, 0x535351); } }
  svykFlat(g, park[0] - 2, park[2], park[1] + 2, -9.6, C - 0.02, 0xb0ab9b, 30); svykFlat(g, park[0] + 1, park[2] + 3, park[1] - 1, park[3], C + 0.03, 0x667257, 30);
  svykFlat(g, tower[0] - 4, tower[2], tower[1] + 4, -9.6, C - 0.02, 0xb0ab9b, 30);
  for (let i = 0; i < 20; i++) { const u = i / 20, v = (i + 1) / 20, P = (t: number) => [park[0] + 8 + t * 136, -20 - 74 * t + 13 * Math.sin(t * 6)]; const [a, b] = P(u), [c, d] = P(v); g.boxR((a + c) / 2, C + 0.04, (b + d) / 2, Math.hypot(c - a, d - b) + 0.5, 0.04, 2.6, 0xb0ab9b, 0, -Math.atan2(d - b, c - a), 0); }
  const kinds = ["lowhouse", "plainterrace", "crowstepgable", "leadmansard", "plainterrace", "orielhouse"], walls = "rwupborwpu"; let n = 0;
  const row = (z: number, to: number, u0: number, u1: number, plain: boolean) => {
    const W = 6.7; for (let u = u0; u + W <= u1 + 0.1; u += W) {
      const x = u + W / 2, plot: SvykPlot = [x, z - to * 5, 1, 0, W / 2 - 0.05, 5]; if (plots.some((q) => svykMeet(plot, q))) continue;
      const key = `${Math.floor(x / 90)},${Math.floor(z / 120)}`, b = chunks.get(key) ?? new Batch(), k = ++n; chunks.set(key, b); plots.push(plot);
      svykHouse(b, [plain ? "backrow" : kinds[Math.floor(hash2(k, 3) * 6)], walls[Math.floor(hash2(k, 7) * 10)], hash2(k, 9) < 0.3 ? 3 : 2, W], x, z, 0, to, ["gap", "gap"], 9.6);
    }
  };
  for (let x = x0; x < x1; x += 72) for (const s of [-1, 1]) for (let q = 0; q < 6; q++) { const far = q > 0; if (q > 3 && (x > 330 || s > 0)) continue; row(s * (9.6 + q * 40), -s, x, x + 61, far); row(s * (9.6 + q * 40 + 22), s, x, x + 61, true); }
  // Cross streets every 72 m, and those behind.
  for (let x = x0 - 5.5; x < x1; x += 72) svykFlat(g, x - 3.4, -240, x + 3.4, 240, -0.02, 0x6b6b69, 60);
  for (const s of [-1, 1]) for (let q = 0; q < 5; q++) { const z = s * (40.6 + q * 40); svykFlat(g, x0, z - 3, x1, z + 3, -0.015, 0x6b6b69, 60); }
  for (let x = -88, i = 0; x < 400; x += 10, i++) for (const s of [-1, 1]) { if (s < 0 && x > -36 && x < 270 && x !== 12) continue; if (s > 0 && x > -14 && x < 16) continue; if ((i + (s > 0 ? 1 : 0)) % 2) svgrLamp(g, sh, x, s * 6.9); else svgrTree(g, sh, x, s * 6.9, 6.4, 0.6, 0.35); }
  for (let i = 0; i < 20; i++) svgrTree(g, sh, park[0] + 9 + hash2(i, 1) * 134, -34 - 72 * hash2(i, 2), 5.5 + 2 * hash2(i, 4), 0.62, 0.3);
  // (The houses on the sunny side shade their own pavement.)
  for (let x = x0; x < x1; x += 72) sh.cast([[x, 0, 9.4], [x, 9, 9.4], [x + 60, 9, 9.4], [x + 60, 0, 9.4]]);
  const folk = new Batch(); [[-26, 7.8], [-24.9, 8.2], [22, 7.7], [31, 8.1], [58, 7.9], [57, -10.9], [59, -11.4], [84, -10.8], [120, 8], [122, 7.6], [150, -10.7], [-40, -8], [31, -8.2], [205, 8], [214, -10]].forEach(([x, z], i) => { const o = new Batch(); svykPerson(o, false, [0x2f333a, 0x5a4a3f, 0x3a3340, 0x494d3f][i % 4]); o.scaleFrom(0, 1.12, 0, 0, 0); folk.stamp(o.take(), x, C, z, (i % 2 ? 1 : -1) * Math.PI / 2 + hash2(i, 5) * 0.6); });
  g.stamp(folk.take(), 0, 0, 0, 0);
  const T = new SvykHull(SVGR_SHADE, C + 0.02); { const [a, c, z0, z1, h] = svyhTowerBox(); const P: number[][] = []; for (const x of [a, c]) for (const z of [z0, z1]) for (const y of [0, h]) P.push(svykCast(x, y, z)); T.set(P); }
  root.add(g.build(ctx.mats.solid)!, ...sh.build(SVGR_SHADE), T.mesh, svykSky(SVGR_SKY.day, SVGR_SKY.dayTop)); for (const b of chunks.values()) { const m = b.build(ctx.mats.facade()); if (m) root.add(m); }
  ctx.sys.log(`svyhand: ${plots.length - 2} houses`); return root;
}

// ---- The giant and their tower ----
const SVYH_FACE = svtkV(-0.3, 0, 0.95).normalize();   // the way the giant faces: over the street, and a little to the camera
const SVYH_FEET = svtkV(...SVYH_MEET).addScaledVector(SVYH_FACE, -1.12).add(svtkV(0, -0.86, 0));   // in the near frame
const svyhFar = (p: SvtkV3) => p.clone().sub(svtkV(...SVYH_EYE)).multiplyScalar(SVYH_K).add(svtkV(...SVYH_EYE));   // from the near frame to the town
const svyhTowerBox = () => { const f = svyhFar(SVYH_FEET); return [f.x - 10, f.x + 10, f.z - 26, f.z - 7.5, 54] as const; };
// The tower is an ordinary tall house of fifteen storeys, whose windows are of the common size. The balcony and the door behind it are the giant's size.
function svyhTower(ctx: ViewCtx): THREE.Mesh {
  const b = new Batch(), [x0, x1, z0, z1, H] = svyhTowerBox(), wall = 0x9b7a6c, trim = 0xcfc7b5, glass = 0x43494f, F = 3.5, f = svyhFar(SVYH_FEET), K = SVYH_K, iron = 0x2f3337;
  b.span(x0, 0, z0, x1, H, z1, wall); b.span(x0 - 0.25, 0, z0 - 0.25, x1 + 0.25, 4.4, z1 + 0.25, 0xb3ab9a);
  for (const y of [4.4, 14.9, 32.4, 46.4]) b.span(x0 - 0.45, y, z0 - 0.45, x1 + 0.45, y + 0.5, z1 + 0.45, trim); b.span(x0 - 1.1, H - 0.6, z0 - 1.1, x1 + 1.1, H + 0.5, z1 + 1.1, trim);
  for (let i = 0; i < 6; i++) { const e = 1 + i * 0.9; b.span(x0 + e - 0.6, H + 0.5 + i * 1.3, z0 + e - 0.6, x1 - e + 0.6, H + 1.8 + i * 1.3, z1 - e + 0.6, i % 2 ? 0x4b5057 : 0x43484f); } for (const [x, z] of [[x0 + 4, z0 + 3], [x1 - 4, z0 + 3], [x0 + 4, z1 - 4]]) { b.box(x, H + 7, z, 1.4, 6, 2.6, shade(wall, 0.85)); b.box(x, H + 10, z, 1.7, 0.4, 2.9, trim); }
  // A window [across, up] on the faces that look at the camera (-x) and at the street (+z), but for the giant's door.
  const D = { half: 7.6, top: f.y + 2.15 * K };
  for (let y = 5.4, i = 0; y + F < H; y += F, i++) {
    for (let j = 0; j < 6; j++) { const z = z0 + (z1 - z0) * (j + 0.5) / 6; b.boxFaces(2, x0 - 0.02, y + 1.6, z, 0.1, 2.2, 1.55, trim); b.boxFaces(2, x0 - 0.06, y + 1.6, z, 0.1, 1.9, 1.2, (i * 7 + j * 3) % 11 === 0 ? 0xb39d78 : glass); b.box(x0 - 0.1, y + 0.5, z, 0.3, 0.14, 1.7, trim); b.boxFaces(2, x0 - 0.1, y + 1.65, z, 0.06, 0.1, 1.2, trim); }
    for (let j = 0; j < 6; j++) { const x = x0 + (x1 - x0) * (j + 0.5) / 6; if (Math.abs(x - f.x) < D.half + 1.4 && y + 3 > f.y && y < D.top + 1) continue; b.boxFaces(16, x, y + 1.6, z1 + 0.02, 1.55, 2.2, 0.1, trim); b.boxFaces(16, x, y + 1.6, z1 + 0.06, 1.2, 1.9, 0.1, glass); }
  }
  b.span(f.x - D.half - 1, f.y - 0.5, z1, f.x + D.half + 1, D.top + 1.2, z1 + 0.5, trim); b.span(f.x - D.half, f.y, z1, f.x + D.half, D.top, z1 + 0.56, 0x2c2a28);
  // The balcony: its floor, its two brackets and its railing, all in the near frame's metres times SVYH_K.
  const out = f.z + 0.5 * K, half = 0.68 * K, y = f.y; b.span(f.x - half - 0.8, y - 1.5, z1, f.x + half + 0.8, y, out + 0.8, trim); b.span(f.x - half, y - 2.4, z1, f.x + half, y - 1.5, out, shade(trim, 0.82));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.span(f.x + s * half * 0.66 - 0.9, y - 2.4 - (5 - i) * 1.3, z1, f.x + s * half * 0.66 + 0.9, y - 2.4 - (4 - i) * 1.3, z1 + (out - z1) * (0.2 + 0.17 * i), shade(trim, 0.9));
  const top = y + 0.84 * K, r = 0.28; b.span(f.x - half - 0.5, top - 0.6, out - 0.5, f.x + half + 0.5, top, out + 0.5, iron); b.span(f.x - half, y + 1.2, out - 0.2, f.x + half, y + 1.6, out + 0.2, iron); for (let i = 0; i <= 10; i++) b.box(f.x - half + 2 * half * i / 10, (y + top) / 2, out, 2 * r, top - y, 2 * r, iron);
  for (const s of [-1, 1]) { const x = f.x + s * half; b.span(x - 0.5, top - 0.6, z1, x + 0.5, top, out, iron); b.span(x - 0.2, y + 1.2, z1, x + 0.2, y + 1.6, out, iron); const m = Math.round((out - z1) / 2.2); for (let i = 1; i < m; i++) b.box(x, (y + top) / 2, z1 + (out - z1) * i / m, 2 * r, top - y, 2 * r, iron); }
  return b.build(ctx.mats.solid)!;
}

// ---- The camera ----
// Its places from the truck's rear axle, and the points it looks at. The key at SVYH_T.take is SVYH_EYE in every move.
const svyhOff = (z: number): [number, number, number] => [-26, 13, z];
const svyhTake = (...turn: SvykKey[]): SvykKey[] => [{ t: 0, off: svyhOff(2.4), at: [30, 6, 0], fov: 40 }, { t: 1.6, off: svyhOff(2.4), at: [30, 6, 0], fov: 40 }, ...turn, { t: 17.8, off: svyhOff(3), at: [24, 4, 2], fov: 43 }, { t: 20, off: svyhOff(3), at: [24, 4, 2], fov: 43 }];
const SVYH_AIM: [number, number, number] = [8.6, 1.56, -1.35], SVYH_LENS = 14.2;
const SVYH_MOVES: Record<string, SvykKey[]> = {
  // Down past the truck as it draws in, to the driver's side; a slow push in as the parcel is held up; and up and back over the roofs as the driver walks back.
  crane: svyhTake({ t: 7.4, off: [-8, 1.5, -1.9], at: [9, 1.9, -0.6], fov: 24 }, { t: 9.7, off: [-5.75, 0.72, -1.42], at: SVYH_AIM, fov: SVYH_LENS }, { t: SVYH_T.take, off: [...SVYH_EYE], at: SVYH_AIM, fov: SVYH_LENS }, { t: 11.2, off: [-5.4, 0.8, -1.42], at: SVYH_AIM, fov: SVYH_LENS + 0.6 }, { t: 13.6, off: [-10, 5.2, -1.6], at: [16, 5, -2], fov: 33 }, { t: 15.5, off: [-19, 12, -1.4], at: [22, 4.4, -1.2], fov: 42 }),
  // Across behind the truck and past the driver on the level, so that the giant slides by behind the driver.
  slide: svyhTake({ t: 7.2, off: [-10, 1.5, 1.5], at: [9, 2.2, 0], fov: 26 }, { t: SVYH_T.take, off: [...SVYH_EYE], at: SVYH_AIM, fov: 18.5 }, { t: 12.8, off: [-5, 1.6, -5.6], at: [9, 2.4, -1], fov: 25 }, { t: 14.8, off: [-19, 12, -2.6], at: [22, 8, -1.8], fov: 38 }),
  // From the ground straight up, through the place where the hands meet, without a rest.
  rise: svyhTake({ t: 7.6, off: [-6, 0.3, -1.4], at: [9, 1.7, -0.9], fov: 24 }, { t: SVYH_T.take, off: [...SVYH_EYE], at: SVYH_AIM, fov: 19 }, { t: 12.4, off: [-7, 8, -1.4], at: [14, 5, -2], fov: 34 }, { t: 14.6, off: [-19, 13, -1.6], at: [22, 8, -1.8], fov: 38 }),
};
const svyhHand: Subject = {
  about: "the driver hands a parcel to a giant on a balcony across the town: move=crane, slide or rise; cam=film, side (the two from the side, far apart) or above",
  make(ctx, p): Built {
    const root = new THREE.Group(), count = svykCount(ctx, "svyhand"), T = SVYH_T; root.add(svyhTown(ctx), svyhTower(ctx));
    const K = svykTruck(ctx), L = truckLayout("box16"); root.add(K.truck.root); const under = new SvykHull(SVGR_SHADE, 0.02), mine = new SvykHull(SVGR_SHADE, 0.025); root.add(under.mesh, mine.mesh);
    // The two people. The giant is posed in the near frame, which `far` scales.
    const D = new Character(ctx.mats.solid, DRIVER_LOOK), P = restPose(), S = { driver: D, pose: P }, eye0 = svtkV(...SVYH_EYE), meet = svtkV(...SVYH_MEET); root.add(D.root);
    const far = new THREE.Group(); far.scale.setScalar(SVYH_K); far.position.copy(eye0).multiplyScalar(1 - SVYH_K); root.add(far); far.updateMatrixWorld(true);
    const G = new Character(ctx.mats.solid, { ...DRIVER_LOOK, gloves: 0xc9a58a, skin: 0xc9a58a }, false, { shirt: 0xe8e2d4, waistcoat: 0x4a4e55, neck: 0x5e2a27, trousers: 0x3b3a3d, boots: 0x1d1c1e, hat: 0x22242a, bowler: true, jacket: 0x7d3b34 }), Q = restPose(); G.period = true; far.add(G.root);
    // The parcel. It hangs in `held`, which is scaled about the camera's place as it changes hands. Its fog goes on from the near distance to the far one.
    const held = new THREE.Group(), parcel = new THREE.Group(), pb = new Batch(), [pl, ph, pw] = SVYH_BOX, haze = { value: 1 }, pm = new THREE.MeshLambertMaterial({ vertexColors: true }); pb.box(0, 0, 0, pl, ph, pw, SVYH_GREEN); for (const [l, h, w] of [[pl + 0.01, ph + 0.01, 0.07], [0.07, ph + 0.01, pw + 0.01]]) pb.box(0, 0, 0, l, h, w, 0xf4f1e6); for (const s of [-1, 1]) pb.boxR(0, ph / 2 + 0.03, s * 0.07, 0.06, 0.05, 0.14, 0xf4f1e6, s * 0.35, 0, 0);
    pm.onBeforeCompile = (sh) => { sh.uniforms.uHaze = haze; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uHaze;").replace("#include <fog_vertex>", "#ifdef USE_FOG\nvFogDepth = -mvPosition.z * uHaze;\n#endif"); }; pm.customProgramCacheKey = () => "svyh";
    parcel.add(pb.build(pm)!); held.add(parcel); root.add(held);
    const flat = () => 0, CAB: [number, number] = [L.doorX + 0.25, SVYH_KERB + L.doorZ], [sx, sz] = SVYH_STAND;
    const come = svtkWay([CAB, [L.doorX + 1.4, SVYH_KERB + L.doorZ - 0.9], [sx - 1.6, sz + 0.75], [sx, sz]], flat), away = svtkWay([[sx, sz], [sx - 1.5, sz + 0.9], [L.doorX + 1.5, SVYH_KERB + L.doorZ - 0.75], CAB], flat);
    const FACE = svtkV(-0.2, 0, -0.98).normalize(), turnTo = (a: SvtkV3, c: SvtkV3, k: number) => { const y0 = Math.atan2(-a.z, a.x); let d = Math.atan2(-c.z, c.x) - y0; d = Math.atan2(Math.sin(d), Math.cos(d)); return svtkV(Math.cos(y0 + d * k), 0, -Math.sin(y0 + d * k)); };
    const stand = (C: Character, o: BodyPose, at: SvtkV3, F: SvtkV3, set: Partial<BodyPose>, spread = 0.1) => { Object.assign(o, restPose(), set); o.drop += 0.03; svtkPlace(C.root, at, F, SVTK_UP); C.apply(o); C.root.updateWorldMatrix(true, true); for (const [e, l] of [["L", -spread], ["R", spread]] as const) { const q = at.clone().addScaledVector(svtkV(-F.z, 0, F.x), l); C.step(e, C.root.parent!.localToWorld(q), o); } C.apply(o); C.root.updateMatrixWorld(true); };
    const keys = SVYH_MOVES[p.move ?? "crane"], eye = svtkV(), look = svtkV(), ease = svtkEase;
    return {
      root, focus: new THREE.Vector3(8, 2, 0), size: 30, ground: false, sky: SVGR_SKY.day,
      frame(t) {
        const x = svyhTruckX(t), z = svyhLane(x), yaw = -Math.atan2(svyhLane(x + 1.5) - svyhLane(x - 1.5), 3), v = svyhTruckV(t); K.truck.cabDoor = ease(t, T.stop, T.out) * (1 - ease(t, T.out + 0.7, T.out + 1.3)) + ease(t, T.in - 0.7, T.in - 0.2) * (1 - ease(t, T.in + 0.05, T.in + 0.5)); K.pose(x, z, yaw, x + 100, v, t);
        { const Z: number[][] = []; for (const u of [K.E.rear, K.E.front]) for (const w of [-1.15, 1.15]) for (const y of [0.3, u > 0 ? 2.6 : 3.5]) Z.push(svykCast(x + u, y, z + w)); under.set(Z); }
        // The driver: out with the parcel, to the place, the parcel up, and back with empty hands.
        const up = ease(t, T.lift, T.up), done = ease(t, T.take + 0.3, T.take + 1.2), high = up * (1 - done); let at = svtkV();
        if (t < T.there) at = svtkStroll(S, come, svtkWalked(t - T.out, come.len, T.there - T.out, 0, 0.5), ease(t, T.there - 0.4, T.there));
        else if (t < T.back) { at.set(sx, 0, sz); stand(D, P, at, turnTo(turnTo(come.dir(come.len), FACE, ease(t, T.there - 0.05, T.there + 0.5)), away.dir(0), ease(t, T.take + 0.9, T.back + 0.1)), { bend: 0.06 * high, headP: 0.3 * high, drop: -0.05 * high }); }
        else at = svtkStroll(S, away, svtkWalked(t - T.back, away.len, T.in - T.back, 0.4, 0.2), 1 - ease(t, T.back, T.back + 0.35));
        D.root.visible = t > T.out && t < T.in; mine.mesh.visible = D.root.visible;
        { const Z: number[][] = []; for (const [w, y] of [[0.2, 0], [0.24, 1.4], [0.13, 1.8]]) for (const s of [-1, 1]) Z.push(svykCast(at.x, y, at.z + s * w)); mine.set(Z); }
        // The giant: they lean out with an arm held down, take the parcel and stand up with it in both hands.
        const got = ease(t, T.take + 0.35, T.take + 2), sway = 0.02 * Math.sin(t * 1.3) * (1 - ease(t, T.take - 1.5, T.take - 0.5)); stand(G, Q, SVYH_FEET, SVYH_FACE, { bend: -1.02 * (1 - got) - 0.06 + sway, headP: -0.05 - 0.15 * got, drop: 0.02 }, 0.13);
        const chest = SVYH_FEET.clone().addScaledVector(SVYH_FACE, 0.4).add(svtkV(0, 1.2, 0)), near = meet.clone().lerp(chest, got); near.y += 0.12 * Math.sin(Math.PI * got);
        // The parcel, in the driver's hands and then in the giant's.
        D.root.updateMatrixWorld(true); const mineNow = t < T.take, carry = D.root.localToWorld(svtkV(0.42, 1.1 - P.drop, 0)); parcel.position.copy(mineNow ? carry.lerp(meet, up) : near);
        const FQ = new THREE.Quaternion().setFromAxisAngle(SVTK_UP, Math.atan2(-FACE.z, FACE.x)), GQ = new THREE.Quaternion().setFromAxisAngle(SVTK_UP, Math.atan2(-SVYH_FACE.z, SVYH_FACE.x) + Math.PI); parcel.quaternion.copy(mineNow ? D.root.quaternion.clone().slerp(FQ, up) : FQ.clone().slerp(GQ, got));
        held.scale.setScalar(mineNow ? 1 : SVYH_K); held.position.copy(eye0).multiplyScalar(mineNow ? 0 : 1 - SVYH_K); held.visible = t > T.out; haze.value = mineNow ? 1 : 1 / SVYH_K + (1 - 1 / SVYH_K) * ease(t, T.take, T.take + 1.2);
        if (D.root.visible) { const w = 1 - ease(t, T.take + 0.3, T.take + 1.1); if (w > 0) { const q = mineNow ? parcel.position : meet, a = svtkV(1, 0, 0).applyQuaternion(D.root.quaternion), side = svtkV(-a.z, 0, a.x); for (const [e, l] of [["L", -1], ["R", 1]] as const) D.reach(e, q.clone().addScaledVector(side, l * (pw / 2 + 0.03)).addScaledVector(a, -0.06).add(svtkV(0, -0.1, 0)), P, w); D.apply(P); } }
        { const side = svtkV(-SVYH_FACE.z, 0, SVYH_FACE.x), world = (q: SvtkV3) => far.localToWorld(q), grip = near.clone().addScaledVector(SVYH_FACE, -0.16).add(svtkV(0, 0.1, 0)); G.reach("R", world(grip.clone().addScaledVector(side, (pw / 2 + 0.02) * (0.6 + 0.4 * got))), Q, 1);
          const rail = SVYH_FEET.clone().addScaledVector(SVYH_FACE, 0.36).addScaledVector(side, -0.34).add(svtkV(0, 0.9, 0)); G.reach("L", world(rail.lerp(near.clone().addScaledVector(side, -pw / 2 - 0.02).add(svtkV(0, -0.08, 0)), ease(t, T.take + 0.3, T.take + 1.3))), Q, 1); G.apply(Q); }
        svgrLight(ctx, 0, ctx.scene); const fog = ctx.scene.fog as THREE.Fog; fog.near = 70; fog.far = 820; count(t);
      },
      camera(cam, shot, t) {
        const c = shot.params.cam; cam.up.set(0, 1, 0);
        if (c === "side") { cam.position.set(120, 40, 190); cam.lookAt(115, 10, 0); cam.fov = 44; return true; } if (c === "above") { cam.position.set(-60, 90, 90); cam.lookAt(110, 0, -20); cam.fov = 46; return true; }
        const g = (w: "off" | "at", i: number) => svykThrough(keys, t, (k) => k[w][i]), x = svyhTruckX(t); eye.set(x + g("off", 0), g("off", 1), g("off", 2)); look.set(x + g("at", 0), g("at", 1), g("at", 2));
        cam.position.copy(eye); cam.lookAt(look); if (shot.params.fov === undefined) cam.fov = svykThrough(keys, t, (k) => k.fov); return true;
      },
    };
  },
};
export const SUBJECTS_SVYHAND: Record<string, Subject> = { svyhand: svyhHand };
