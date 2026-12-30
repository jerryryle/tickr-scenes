// The ground, the light and the happenings of the surreal town's works district (tools/view.ts), which thins out into a desert
// plain. The buildings on its lots are another module's; this one's own subject shows them together (svwbuild.ts).
//   make view VIEW='svwlife cam=low t=4; svwlife cam=follow t=14; svwlife cam=low t=20 night=1'
//
// Every pose is a pure function of the time, so any frame can be drawn alone. The ground and the shadows are in svwlground.ts,
// the parts and the people's rig in svwlfolk.ts and the elephants in svwlherd.ts. Everything that moves is one BatchedMesh,
// everything that stands is one mesh, and each kind of shadow is one more.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { LAMP_SITES } from "../../src/atmosphere.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { svskMaterial } from "./svsky.ts";
import { svwbBlock } from "./svwbuild.ts";
import { SVWL_SAND, SVWL_TABLE, SVWL_SKY, SvwlMoving, SvwlShade, svwlFloor, svwlGround, svwlMats, svwlSetLight, svwlSkyDome } from "./svwlground.ts";
import { SVWL_ELEPHANT, SVWL_LEG, SVWL_PACE, SVWL_PARTS, SVWL_TRUNK, svwlMod, svwlPose } from "./svwlherd.ts";
import { SVWL_GREY, SVWL_MAN, SvwlCast, svwlAirman, svwlBone, svwlClamp, svwlEase, svwlLocal, svwlPerson, svwlPoseNew, svwlRod, svwlSet, svwlShow, svwlSpan, svwlStand, svwlV, svwlWalk } from "./svwlfolk.ts";
import type { SvwlLook, SvwlPath, SvwlPose } from "./svwlfolk.ts";

const SVWL_INK = { iron: 0x2b3034, glass: 0xd8d2bc, wood: 0x8a7055, woodDark: 0x5c4632, bronze: 0x4a4234, rust: 0x7a4632, chalk: 0xe0d9c8, brass: 0xb59a68, ochre: 0xb0824a, wetSand: 0xc9a873, green: 0x7fa83a, black: 0x17181b, white: 0xf4f4ee, soot: 0x8d6a5e };
type SvwlFrame = (t: number) => void;
// What each happening is built with: the still things and their shadows, the moving parts and theirs.
interface SvwlKit { b: Batch; sh: SvwlShade; cast: SvwlCast; mv: SvwlMoving; lamps: number[]; root: THREE.Group }
const svwlA = svwlV(), svwlB = svwlV(), svwlC = svwlV(), svwlD = svwlV(), svwlMt = new THREE.Matrix4(), svwlMu = new THREE.Matrix4();
const svwlTau = Math.PI * 2;

// ---- the lamps ----------------------------------------------------------------------------------------------
// A street lamp whose iron post has gone soft by `droop` (0 to 1), hanging over toward the traffic that comes up the road.
function svwlLamp(K: SvwlKit, x: number, z: number, droop: number, way: number) {
  const { b, sh, lamps } = K, I = SVWL_INK, g = svwlFloor(x, z), tall = 5.1, n = droop > 0 ? 16 : 3, P: number[][] = [[x, g, z]], dir = [Math.cos(way), Math.sin(way)]; let u = 0, y = g, turn = 0;
  for (let i = 1; i <= n; i++) {
    const a = (i - 0.5) / n, bend = droop * 2.75 * svwlEase((a - 0.3) / 0.6), l = tall / n; turn = bend; u += Math.sin(bend) * l; y = Math.max(g + 0.12, y + Math.cos(bend) * l); P.push([x + dir[0] * u, y, z + dir[1] * u]);
  }
  const r = (i: number) => 0.11 - 0.035 * i / n; b.lathe("svwlLampFoot", [[1, 0], [1, 0.12], [0.6, 0.2], [0.62, 0.7], [0.8, 0.76], [0.4, 1]], x, g, z, 0.27, 1.2, I.iron, 8);
  b.skin(P, r, () => I.iron, 6); sh.line(droop ? P.filter((_, i) => i % 2 === 0) : [P[0], P[n]], () => 0.11); sh.line([[x, g, z], [x, g + 1.1, z]], () => 0.2);
  // The lantern goes on the way the post ends.
  const e = P[n], q = [dir[0] * Math.sin(turn), Math.cos(turn), dir[1] * Math.sin(turn)], at = (k: number) => [e[0] + q[0] * k, Math.max(g + 0.1, e[1] + q[1] * k), e[2] + q[2] * k];
  b.skin([at(-0.1), at(0.02)], (i) => i ? 0.36 : 0.1, () => I.iron, 4); b.aux.set(0, 0, -2); b.skin([at(0), at(0.78)], (i) => i ? 0.5 : 0.32, () => I.glass, 4); b.aux.set(0, 0, -1);
  b.skin([at(0.76), at(0.8), at(1.12)], (i) => [0.6, 0.58, 0.05][i], () => I.iron, 4); sh.line([at(0), at(0.9)], (i) => i ? 0.45 : 0.3); lamps.push(...at(0.4));
}

// ---- the ants ------------------------------------------------------------------------------------------------
// A firm's name goes off down the pavement, a letter to an ant. The strokes of each letter are [x0, y0, x1, y1] on a sheet 1 wide and 1 high.
const SVWL_WORD = "REMOVALS";
const SVWL_STROKES: Record<string, number[][]> = {
  R: [[0.1, 0, 0.1, 1], [0.1, 0.92, 0.75, 0.92], [0.1, 0.5, 0.75, 0.5], [0.8, 0.5, 0.8, 0.92], [0.4, 0.5, 0.85, 0]], E: [[0.1, 0, 0.1, 1], [0.1, 0.92, 0.85, 0.92], [0.1, 0.5, 0.75, 0.5], [0.1, 0.08, 0.85, 0.08]],
  M: [[0.08, 0, 0.08, 1], [0.92, 0, 0.92, 1], [0.08, 1, 0.5, 0.35], [0.92, 1, 0.5, 0.35]], O: [[0.12, 0.08, 0.12, 0.92], [0.88, 0.08, 0.88, 0.92], [0.12, 0.92, 0.88, 0.92], [0.12, 0.08, 0.88, 0.08]],
  V: [[0.08, 1, 0.5, 0.02], [0.92, 1, 0.5, 0.02]], A: [[0.08, 0, 0.5, 1], [0.92, 0, 0.5, 1], [0.28, 0.35, 0.72, 0.35]], L: [[0.12, 0, 0.12, 1], [0.12, 0.08, 0.85, 0.08]],
  S: [[0.12, 0.92, 0.85, 0.92], [0.12, 0.5, 0.88, 0.5], [0.12, 0.08, 0.88, 0.08], [0.12, 0.5, 0.12, 0.92], [0.88, 0.08, 0.88, 0.5]],
};
const svwlLetter = (c: string) => (b: Batch) => { for (const [x0, y0, x1, y1] of SVWL_STROKES[c]) { const l = Math.hypot(x1 - x0, y1 - y0); b.boxR((x0 + x1) / 2 - 0.5, (y0 + y1) / 2, 0, l + 0.16, 0.19, 0.2, SVWL_INK.green, 0, 0, Math.atan2(y1 - y0, x1 - x0)); } };
const svwlGrub = [[0, 0], [0.92, 0.28], [0.92, 0.72], [0, 1]] as const;
const svwlBall = [[0, 0], [0.75, 0.16], [1, 0.5], [0.75, 0.84], [0, 1]] as const;
function svwlAnts(K: SvwlKit): SvwlFrame {
  const { cast, mv } = K, C = 0x1d1816, D = 0x2e2420, gap = 2.15, round = 45, long = 135, pace = 0.85, Z = -6.95;
  const legs = (set: number) => (b: Batch) => { for (const [i, s] of [[0, 1], [1, -1], [2, 1]].map(([i, s]) => [i, s * set])) { const x = 0.12 - i * 0.14, far = 0.34 - i * 0.36; b.skin([[x, 0.42, s * 0.08], [(x + far) / 2, 0.66, s * 0.36], [far, 0.02, s * 0.6]], (k) => [0.045, 0.04, 0.02][k], () => C, 3); } };
  const body = (b: Batch) => {
    b.pod("svwlGrub", svwlGrub, -1.0, 0.5, 0, 0.72, 0.26, 0.25, C, 5); b.pod("svwlGrub", svwlGrub, -0.32, 0.47, 0, 0.5, 0.15, 0.14, D, 5); b.pod("svwlGrub", svwlGrub, 0.15, 0.55, 0, 0.42, 0.19, 0.19, C, 5);
    for (const s of [-1, 1]) { b.skin([[0.5, 0.62, s * 0.08], [0.62, 0.98, s * 0.2], [0.95, 1.02, s * 0.26]], () => 0.02, () => C, 3); b.skin([[0.5, 0.52, s * 0.09], [0.68, 0.7, s * 0.05]], () => 0.03, () => D, 3); }
  };
  const path: SvwlPath = (d) => d < 74 ? [-75 + d, Z, 0] : d < 76.5 ? [-1 + 2.5 * Math.sin((d - 74) / 2.5 * 1.2) * 0.9, Z - 2.5 * (1 - Math.cos((d - 74) / 2.5 * 1.2)), (d - 74) / 2.5 * Math.PI / 2] : [1.1, Z - 1.6 - (d - 76.5), Math.PI / 2];
  const files = [0, 1, 2].flatMap((g) => [...SVWL_WORD].map((c, i) => ({ at: g * round - (SVWL_WORD.length - 1 - i) * gap, c, body: cast.add("ant", body), legs: [cast.add("antA", legs(1)), cast.add("antB", legs(-1))], letter: cast.add("letter" + c, svwlLetter(c)) })));
  return (t) => files.forEach((f, i) => {
    const d = svwlMod(f.at + 30 + pace * t, long), [x, z, yaw] = path(d), g = svwlFloor(x, z), beat = d / 0.7 + i * 0.37, c = Math.cos(yaw), n = Math.sin(yaw), near = svwlEase(d / 2) * svwlEase((long - d) / 2);
    cast.put(f.body, svwlSet(svwlMt, x, g + 0.03 * Math.sin(beat * svwlTau * 2), z, yaw, 0, 0, near));
    for (const k of [0, 1]) { const u = svwlMod(beat + k / 2, 1), stand = u < 0.5, off = stand ? 0.175 - 0.7 * u : -0.175 + 0.35 * svwlEase((u - 0.5) * 2); cast.put(f.legs[k], svwlSet(svwlMt, x + c * off, g + (stand ? 0 : 0.12 * Math.sin((u - 0.5) * svwlTau)), z - n * off, yaw, 0, 0, near)); }
    // (Each letter is held up in the jaws, turned toward those who come up the road.)
    const lx = x + c * 0.72, lz = z - n * 0.72, ly = g + 0.72 + 0.03 * Math.sin(beat * svwlTau * 2 + 1), h = 1.55 * near, turn = yaw - 0.62; cast.put(f.letter, svwlSet(svwlMt, lx, ly, lz, turn, 0.04 * Math.sin(beat * svwlTau), 0, 1.35 * near, h, 1));
    mv.line(svwlA.set(x - c * 0.7, g + 0.5, z + n * 0.7), svwlB.set(x + c * 0.4, g + 0.5, z - n * 0.4), 0.24 * near, 0.18 * near); const w = 0.45; for (const s of [-1, 1]) mv.line(svwlA.set(lx + s * w * Math.cos(turn), ly, lz - s * w * Math.sin(turn)), svwlB.set(lx + s * w * Math.cos(turn), ly + h, lz - s * w * Math.sin(turn)), 0.12, 0.12);
    mv.line(svwlA.set(lx - w * Math.cos(turn), ly + h * 0.5, lz + w * Math.sin(turn)), svwlB.set(lx + w * Math.cos(turn), ly + h * 0.5, lz - w * Math.sin(turn)), 0.12, 0.12);
  });
}

// ---- the piano --------------------------------------------------------------------------------------------------
// Three men haul a grand piano round on ropes over the plain, and it rides over them as a balloon would.
function svwlPiano(K: SvwlKit): SvwlFrame {
  const { cast, mv } = K, X = 272, Z = 28, R = 14, pace = 1.6, S = 2.6, H = 1.7, path: SvwlPath = (d) => { const a = d / R; return [X + Math.cos(a) * R, Z + Math.sin(a) * R, -(a + Math.PI / 2)]; };
  const shape = (b: Batch) => {
    // (The keyboard is at +x, the way it goes, and the case curves in along its right side.)
    const E = [[1.05, -0.78], [1.05, 0.78], [0.2, 0.78], [-0.35, 0.55], [-0.85, 0.2], [-1.25, 0.05], [-1.5, -0.25], [-1.45, -0.6], [-1.2, -0.78]], up = [0, 1, 0] as [number, number, number];
    for (let i = 0; i < E.length; i++) { const a = E[i], c = E[(i + 1) % E.length], n: [number, number, number] = [(a[0] + c[0]) / 2 + 0.2, 0, (a[1] + c[1]) / 2 + 0.2]; b.tri(a[0], 0.6, a[1], c[0], 0.6, c[1], c[0], 1.0, c[1], 0x15161a, n); b.tri(a[0], 0.6, a[1], c[0], 1.0, c[1], a[0], 1.0, a[1], 0x15161a, n); }
    for (let i = 1; i + 1 < E.length; i++) { b.tri(E[0][0], 0.6, E[0][1], E[i][0], 0.6, E[i][1], E[i + 1][0], 0.6, E[i + 1][1], 0x24252b, [0, -1, 0]); b.tri(E[0][0], 0.96, E[0][1], E[i][0], 0.96, E[i][1], E[i + 1][0], 0.96, E[i + 1][1], 0xa8843e, up); }
    // (Its lid stands open on a stick, hinged along the straight side.)
    const lid = (x: number, z: number) => { const w = z + 0.78; return [x, 1.02 + w * 0.78, -0.78 + w * 0.63]; }; for (let i = 1; i + 1 < E.length; i++) { const [p, q, r] = [lid(E[0][0] - 0.3, E[0][1]), lid(Math.min(E[i][0], 0.75), E[i][1]), lid(Math.min(E[i + 1][0], 0.75), E[i + 1][1])]; for (const s of [-1, 1]) b.tri(p[0], p[1] + s * 0.02, p[2], q[0], q[1] + s * 0.02, q[2], r[0], r[1] + s * 0.02, r[2], s > 0 ? 0x1d1e24 : 0x3a3b44, [0, s, 0]); }
    b.boxR(0.4, 1.45, 0.5, 0.05, 1.0, 0.05, 0x15161a, 0.2, 0, 0); b.box(1.2, 0.72, 0, 0.34, 0.14, 1.56, 0x15161a); b.box(1.24, 0.81, 0, 0.24, 0.05, 1.3, 0xece6d6); for (let i = 0; i < 9; i++) if (i % 4 !== 2) b.box(1.18, 0.85, -0.58 + i * 0.145, 0.14, 0.04, 0.06, 0x101013);
    for (const [x, z] of [[0.85, -0.6], [0.85, 0.6], [-1.15, -0.4]]) b.lathe("svwlPianoLeg", [[0.3, 0], [0.35, 0.1], [0.5, 0.2], [1, 1]], x, 0, z, 0.12, 0.62, 0x15161a, 6);
  };
  const piano = cast.add("piano", shape), men = [0, 1, 2].map((i) => svwlPerson(cast, i === 1 ? SVWL_GREY : SVWL_MAN)), ropes = [0, 1, 2].map(() => cast.add("rope", svwlRod(0xb09a72, 3))), pose = svwlPoseNew(), hand = svwlV();
  return (t) => {
    const d = 30 + pace * t, [x, z, yaw] = path(d), M = svwlSet(svwlMu, x, 9 + 0.5 * Math.sin(t * 0.8), z, yaw, 0.12 + 0.05 * Math.sin(t * 0.6 + 1), 0.08 * Math.sin(t * 0.5), S); cast.put(piano, M);
    for (const [a, b, r] of [[-1.0, 0.7, 0.45], [0.8, 0.8, 0.75]]) mv.line(svwlA.set(a, 0.8, -0.3).applyMatrix4(M), svwlB.set(b, 0.8, 0.1).applyMatrix4(M), r * S, r * S); mv.line(svwlA.set(0.4, 1.2, -0.5).applyMatrix4(M), svwlB.set(0.4, 2.0, 0.1).applyMatrix4(M), 0.9, 0.7);
    men.forEach((ids, i) => {
      svwlWalk(pose, path, d + 5.5 + i * 2.4, H, () => 0); pose.lean = 0.32; pose.nod = -0.1; svwlLocal(pose, 0.02, 1.36, 0.22, pose.hands[1]); svwlLocal(pose, 0.3, 1.12, -0.05, pose.hands[0]); hand.copy(pose.hands[1]); svwlShow(pose, ids, cast, mv);
      svwlB.set([0.95, 1.0, 0.95][i], 0.6, [-0.6, 0, 0.6][i]).applyMatrix4(M); cast.put(ropes[i], svwlSpan(svwlMt, svwlB, hand, 0.05)); mv.line(svwlB, hand, 0.05, 0.05);
    });
  };
}

// ---- the men over the crossing --------------------------------------------------------------------------------------
// Men in bowler hats stand in the air over both arms of the crossing street at even spacing, and rise and sink by turns.
function svwlSwarm(K: SvwlKit): SvwlFrame {
  const { cast, mv } = K, men: { id: number; x: number; y: number; z: number; yaw: number; way: number }[] = [];
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if ((i + j + k) % 2 === 0) men.push({ id: cast.add("airman", svwlAirman), x: 2.2 + i * 6.8, y: 4.4 + j * 5.2, z: s * (9.6 + k * 7.6), yaw: Math.PI + [0, 0.6, -0.6][(i + k) % 3] * s, way: (i + k) % 2 ? 1 : -1 });
  return (t) => { for (const m of men) { const y = m.y + 1.7 * m.way * Math.sin(t * svwlTau / 11 + m.z * 0.05); cast.put(m.id, svwlSet(svwlMt, m.x, y, m.z, m.yaw, 0, 0, 1.12)); if (Math.abs(m.z) < 40) mv.line(svwlA.set(m.x, y, m.z), svwlB.set(m.x, y + 1.9, m.z), 0.26, 0.22, 0.8); } };
}

// ---- the sleeve ------------------------------------------------------------------------------------------------------------
// A tall man holds out his arm, and sand runs out of the empty sleeve onto the street. It is where the desert comes from.
function svwlSleeve(K: SvwlKit): SvwlFrame {
  const { b, cast, mv, sh } = K, X = 45, Z = 8.5, S = 2.5, ids = svwlPerson(cast, { ...SVWL_MAN, name: "sleeve", coat: 0x3a3d44 }), pose = svwlPoseNew(), clots = Array.from({ length: 7 }, () => cast.add("clot", (q) => q.pod("svwlGrub", svwlGrub, -0.5, 0, 0, 1, 0.5, 0.5, 0xd9bf8c, 5)));
  const cuff = cast.add("cuff", (q) => { q.lathe("svwlCuff", [[0.9, 0], [1, 0.02], [0.62, 1]], 0, -0.36, 0, 0.13, 0.42, 0x3a3d44, 8); q.cyl(0, -0.355, 0, 0.11, 0.02, SVWL_INK.wetSand, 8); }), px = X - 1.1, pz = 7.25, top = CURB_H + 1.18 * S;
  // The heap, and its long tail down the pavement and over the kerb.
  b.lathe("svwlHeap", [[1, 0], [0.8, 0.09], [0.52, 0.33], [0.2, 0.78], [0, 1]], px, 0, pz, 2.0, 1.35, 0xe3cf9f, 14); b.lathe("svwlHeap", [[1, 0], [0.8, 0.09], [0.52, 0.33], [0.2, 0.78], [0, 1]], px + 2.6, 0, pz + 0.2, 2.2, 0.55, 0xe9d8ae, 12);
  b.lathe("svwlRun", [[1.5, 0], [0.8, 0.3], [0.75, 0.9], [1, 1]], px, 1.0, pz, 0.12, top - 1.0, 0xd9bf8c, 7); sh.line([[px, 1.2, pz], [px, top, pz]], () => 0.12); sh.points([[px - 1.2, 0, pz], [px + 1, 0, pz - 1.2], [px + 1, 0, pz + 1.2], [px, 1.3, pz]]);
  return (t) => {
    svwlStand(pose, X, Z, CURB_H, Math.PI, S); pose.nod = 0.15; svwlA.set(px, top + 0.7, pz); pose.hands[1].copy(svwlA); svwlShow(pose, ids, cast, mv); cast.put(cuff, svwlSet(svwlMt, px, top + 0.75, pz, 0, 0, 0, S * 0.95));
    clots.forEach((id, i) => { const u = svwlMod(t / 0.75 + i / clots.length, 1); cast.put(id, svwlSet(svwlMt, px + 0.05 * Math.sin(i * 2.3), top - (top - 1.1) * u * u, pz + 0.05 * Math.cos(i * 3.1), 0, Math.PI / 2, 0, 0.32 + 0.3 * u, 0.26, 0.26)); });
  };
}

// ---- the tall chair --------------------------------------------------------------------------------------------------------------
// A kitchen chair with legs 7 m long stands where the plain begins. The man on it reads his newspaper.
function svwlChair(K: SvwlKit): SvwlFrame {
  const { b, sh, cast, mv } = K, X = 80.5, Z = -11.5, H = 7.2, I = SVWL_INK, S = 1.5, ids = svwlPerson(cast, { ...SVWL_GREY, name: "reader", coat: 0x5a4a3c }), pose = svwlPoseNew();
  for (const dx of [-0.85, 0.85]) for (const dz of [-0.8, 0.8]) { const foot = [X + dx * 1.35, 0, Z + dz * 1.12], top = [X + dx, H + (dx > 0 ? 2.7 : 0), Z + dz], mid = [X + dx, H, Z + dz]; b.skin(dx > 0 ? [foot, mid, top] : [foot, top], () => 0.1, () => I.woodDark, 5); sh.line(dx > 0 ? [foot, mid, top] : [foot, top], () => 0.1); }
  b.box(X, H, Z, 1.9, 0.16, 1.8, I.wood); sh.points([-1, 1].flatMap((i) => [-1, 1].map((k) => [X + i * 0.95, H, Z + k * 0.9]))); for (const y of [1.0, 1.7, 2.4]) { b.box(X + 0.85, H + y, Z, 0.08, 0.34, 1.6, I.woodDark); sh.points([-1, 1].flatMap((i) => [-1, 1].map((k) => [X + 0.85, H + y + i * 0.17, Z + k * 0.8]))); }
  for (const y of [2.6, 5]) { b.box(X - 0.95, y, Z, 0.08, 0.09, 1.7, I.woodDark); b.box(X + 0.95, y + 0.5, Z, 0.08, 0.09, 1.7, I.woodDark); }
  const page = (s: number) => (q: Batch) => { q.box(0, 0, s * 0.2, 0.012, 0.58, 0.4, I.chalk); for (let i = 0; i < 4; i++) q.box(-0.01, 0.16 - i * 0.12, s * 0.2, 0.008, 0.045, 0.3, 0x6e6a60); q.box(-0.01, 0.245, s * 0.2, 0.008, 0.06, 0.32, 0x2b2c31); }, pages = [cast.add("pageL", page(-1)), cast.add("pageR", page(1))];
  return (t) => {
    svwlStand(pose, X + 0.35, Z, H + 0.08 - 0.52 * S, Math.PI, S); pose.hip.y = H + 0.18 * S; pose.lean = -0.06; pose.nod = 0.12 + 0.08 * Math.sin(t * 0.8);
    for (const i of [0, 1] as const) { const k = i ? 1 : -1; svwlLocal(pose, 0.46 + 0.13 * Math.sin(t * 1.6 + i * Math.PI), 0.24, k * 0.13, pose.feet[i]); pose.pitch[i] = -0.1; }
    const flick = svwlEase(1 - Math.abs(svwlMod(t, 5) - 0.6) / 0.6); for (const i of [0, 1] as const) { const k = i ? 1 : -1; svwlLocal(pose, 0.44, 1.12, k * 0.3 * (1 - (i ? flick * 0.8 : 0)), pose.hands[i]); }
    svwlShow(pose, ids, cast, mv); svwlLocal(pose, 0.46, 1.16, 0, svwlA); for (const i of [0, 1]) cast.put(pages[i], svwlSet(svwlMt, svwlA.x, svwlA.y, svwlA.z, Math.PI + (i ? 1 : -1) * (0.22 + (i ? flick * 1.1 : 0)), 0, 0, S));
  };
}

// ---- the elephants -------------------------------------------------------------------------------------------------------------------
// Elephants on legs 29 m long carry small houses across the plain. The first steps over the road where the pavements end. Its body is
// 22 m past the road at `meet` seconds, so that its legs are clear of the camera that follows the truck. Each walks a line across the road `span` m long, and comes in again far off at its other end.
interface SvwlWalk { x: number; dir: 1 | -1; kind: number; s: number }
const SVWL_HERD_SPAN = 390;
const SVWL_WALKS: SvwlWalk[] = [{ x: 87, dir: 1, kind: 0, s: 22 }, { x: 206, dir: -1, kind: 2, s: -10 }, { x: 305, dir: 1, kind: 1, s: -30 }];
function svwlHerd(K: SvwlKit, meet: number): SvwlFrame {
  const { cast, mv } = K, herd = SVWL_WALKS.map((w) => ({ w, ids: SVWL_PARTS.map((n) => { const k = n === "body" ? `body${w.kind}` : n; return cast.add("elephant-" + k, SVWL_ELEPHANT[k]); }) })), pose = SVWL_PARTS.map(() => new THREE.Matrix4()), W = new THREE.Matrix4(), M = new THREE.Matrix4();
  const lines: Record<string, number[][]> = { body: [[-3.6, 1.5, 0, 3.2, 1.6, 0, 2.2, 2.1], [-1, 5, 0, 1.4, 5, 0, 1.7, 1.7], [0.2, 6, 0, 0.2, 7.6, 0, 1.7, 1.2]], head: [[0.6, 0.5, 0, 1.8, -0.4, 0, 1.4, 0.8]] };
  return (t) => herd.forEach(({ w, ids }, i) => {
    const s = svwlMod(w.s + SVWL_PACE * (t - meet) + SVWL_HERD_SPAN / 2, SVWL_HERD_SPAN) - SVWL_HERD_SPAN / 2; svwlPose(s, i, pose); W.makeRotationY(-w.dir * Math.PI / 2).setPosition(w.x, 0, 0);
    SVWL_PARTS.forEach((n, k) => {
      M.multiplyMatrices(W, pose[k]); cast.put(ids[k], M); const leg = k - 5 - SVWL_TRUNK;
      if (leg >= 0 && leg % 6 < 5) mv.line(svwlA.setFromMatrixPosition(M), svwlB.set(0, -SVWL_LEG[leg % 6] - (leg % 6 === 4 ? 0.7 : 0), 0).applyMatrix4(M), leg % 6 ? 0.36 : 0.85, leg % 6 === 4 ? 0.6 : 0.36);
      else if (n === "trunk" && k % 2) mv.line(svwlA.setFromMatrixPosition(M), svwlB.set(0, -2, 0).applyMatrix4(M), 0.4, 0.36);
      for (const l of lines[n] ?? []) mv.line(svwlA.set(l[0], l[1], l[2]).applyMatrix4(M), svwlB.set(l[3], l[4], l[5]).applyMatrix4(M), l[6], l[7]);
    });
  });
}

// ---- the dinner table -----------------------------------------------------------------------------------------------------------------
// A table is laid for two on the sand, and its cloth runs down, out and on until it is the sand.
function svwlTable(K: SvwlKit) {
  const { b, sh } = K, [X, Z, HX, HZ] = SVWL_TABLE, I = SVWL_INK, H = 1.75, N = 40;
  // Rings of the cloth from the table's edge to the ground: how far out, how high, and how deep its folds are. From there on it is the ground's own picture (svwlground.ts).
  const R: [number, number, number][] = [[0, H, 0], [0.12, H - 0.06, 0.02], [0.34, H * 0.5, 0.12], [0.7, 0.3, 0.2], [1.25, 0.0, 0.2]];
  const at = (k: number, i: number): [number, number, number] => {
    const a = (i % N) / N * svwlTau, [o, y, f] = R[k], q = Math.max(Math.abs(Math.cos(a)) / HX, Math.abs(Math.sin(a)) / HZ), run = o + f * 0.6 * (Math.sin(a * 13 + k * 0.5) + 0.5 * Math.sin(a * 7 + k));
    return [X + Math.cos(a) / q + Math.cos(a) * run, y, Z + Math.sin(a) / q + Math.sin(a) * run];
  };
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < N; i++) {
    const p = at(k, i), q = at(k, i + 1), r = at(k + 1, i + 1), s = at(k + 1, i), face: [number, number, number] = k < 3 ? [p[0] - X, 0.3, p[2] - Z] : [0, 1, 0], ink = k > 0 && i % 3 === 0 ? 0xd4ccbb : 0xf1ebdc; b.tri(...p, ...q, ...r, ink, face); b.tri(...p, ...r, ...s, ink, face);
  }
  b.box(X, H - 0.02, Z, HX * 2, 0.05, HZ * 2, 0xf1ebdc); sh.cast([[X - HX, Z - HZ], [X + HX, Z - HZ], [X + HX, Z + HZ], [X - HX, Z + HZ]], H);
  // Two places, a covered dish and two candles that are lit after dark, and a tall chair at each end.
  const cup = (x: number, y: number, z: number, h: number) => { b.lathe("svwlGoblet", [[0.7, 0], [0.12, 0.1], [0.12, 0.5], [0.9, 0.62], [1, 1]], x, y, z, 0.13, h, 0x9aa0a0, 7); };
  for (const s of [-1, 1]) { b.cyl(X, H + 0.04, Z + s * 2.5, 0.5, 0.05, 0xcfc4ac, 12); b.cyl(X, H + 0.075, Z + s * 2.5, 0.32, 0.03, 0x8a6a54, 10); for (const k of [-1, 1]) b.box(X + k * 0.7, H + 0.03, Z + s * 2.5, 0.08, 0.03, 0.5, 0x7f8a94); cup(X - 0.7, H, Z + s * 1.7, 0.6); }
  b.lathe("svwlDish", [[1, 0], [1, 0.12], [0.94, 0.4], [0.7, 0.75], [0.12, 0.94], [0.14, 1]], X, H, Z, 0.75, 0.85, 0x8f979a, 12);
  for (const s of [-1, 1]) { b.lathe("svwlStick", [[1, 0], [0.9, 0.1], [0.25, 0.2], [0.25, 0.9], [0.6, 1]], X, H, Z + s * 1.15, 0.24, 0.8, I.brass, 7); b.cyl(X, H + 1.2, Z + s * 1.15, 0.07, 0.8, 0xece6d6, 6); K.lamps.push(X, H + 1.8, Z + s * 1.15); b.aux.set(0, 0, -2); b.lathe("svwlFlame", [[0.5, 0], [1, 0.3], [0, 1]], X, H + 1.62, Z + s * 1.15, 0.09, 0.36, 0xf0c060, 6); b.aux.set(0, 0, -1); sh.line([[X, H, Z + s * 1.15], [X, H + 1.7, Z + s * 1.15]], () => 0.08); }
  for (const s of [-1, 1]) {
    const z = Z + s * 4.9; b.box(X, 1.0, z, 1.0, 0.14, 1.0, I.rust); for (const dx of [-0.42, 0.42]) { b.box(X + dx, 0.5, z - s * 0.42, 0.1, 1, 0.1, I.woodDark); b.box(X + dx, 1.9, z + s * 0.44, 0.1, 3.8, 0.1, I.woodDark); sh.line([[X + dx, 0, z + s * 0.44], [X + dx, 3.8, z + s * 0.44]], () => 0.06); }
    for (const y of [1.9, 2.5, 3.1, 3.6]) b.box(X, y, z + s * 0.44, 0.9, 0.2, 0.06, I.woodDark); sh.points([-1, 1].flatMap((i) => [1.4, 3.7].map((y) => [X + i * 0.42, y, z + s * 0.44])), 0.75);
  }
}

// ---- the boat ---------------------------------------------------------------------------------------------------------------------------
const SVWL_TALL: SvwlLook = { name: "tall", coat: 0x423a40, legs: 0x33302c, hat: "cloche", hatInk: 0x2c3238, band: 0xb59a68, woman: true };
// A man rows a boat round on the sand, with a passenger in the stern, and it leaves a wake.
function svwlBoat(K: SvwlKit): SvwlFrame {
  const { cast, mv } = K, CX = 141, CZ = -27, R = 12.5, pace = 1.5, S = 1.7, I = SVWL_INK, turn = pace / R;
  const hull = (b: Batch) => {
    const st = [[-2.0, 0.42, 0.62], [-1.2, 0.62, 0.56], [0, 0.7, 0.54], [1.1, 0.52, 0.6], [1.8, 0.24, 0.72], [2.3, 0.02, 0.86]], side = (i: number, s: number, k: number): [number, number, number] => { const [x, w, y] = st[i]; return k === 0 ? [x, y, s * w] : k === 1 ? [x * 0.97, y * 0.45, s * w * 0.9] : [x * 0.9, -0.1, s * w * 0.35]; };
    for (let i = 0; i + 1 < st.length; i++) for (const s of [-1, 1]) for (const k of [0, 1]) for (const f of [1, -1]) { const n: [number, number, number] = [0, k ? -0.4 * f : 0, s * f], [p, q, r, u] = [side(i, s, k), side(i + 1, s, k), side(i + 1, s, k + 1), side(i, s, k + 1)], ink = f < 0 ? 0x6e5a42 : k ? 0x4a3a2c : 0x8a4a38, o = f < 0 ? 0.02 * -s : 0; for (const v of [p, q, r, u]) v[2] += o; b.tri(...p, ...q, ...r, ink, n); b.tri(...p, ...r, ...u, ink, n); }
    b.box(-1.98, 0.25, 0, 0.06, 0.72, 0.8, 0x8a4a38); b.box(0, 0.06, 0, 3, 0.04, 0.8, 0x6e5a42); for (const x of [-1.55, 0.1]) b.box(x, 0.34, 0, 0.32, 0.05, 1.2, I.wood); for (let i = 0; i + 1 < st.length; i++) for (const s of [-1, 1]) b.skin([[st[i][0], st[i][2], s * st[i][1]], [st[i + 1][0], st[i + 1][2], s * st[i + 1][1]]], () => 0.035, () => I.chalk, 4);
  };
  // The wake turns with the boat about the middle of its round: two ridges that part and sink, and ripples between them.
  const wake = (b: Batch) => {
    const ridge = (off: (a: number) => number, high: (a: number) => number, a0: number, a1: number, wide: number, n: number) => {
      const at = (a: number, k: number, y: number): [number, number, number] => { const r = R + off(a) + k * wide * (1 + a * 0.4); return [Math.cos(-a) * r, y, Math.sin(-a) * r]; };
      for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, c = a0 + (a1 - a0) * (i + 1) / n, p = at(a, 0, high(a)), q = at(c, 0, high(c)); for (const k of [-1, 1]) { const u = at(a, k, 0.005), v = at(c, k, 0.005); b.tri(...p, ...q, ...v, 0xe9d9b4, [0, 1, 0]); b.tri(...p, ...v, ...u, 0xe9d9b4, [0, 1, 0]); } }
    };
    for (const s of [-1, 1]) ridge((a) => s * (0.5 + a * 2.3), (a) => 0.55 * Math.max(0, 1 - a / 2.0) + 0.02, -0.12, 1.9, 0.55, 18); for (let k = 1; k < 7; k++) { const a = 0.18 + k * 0.17, w = 0.4 + a * 1.9; b.boxR(Math.cos(-a) * R, 0.0, Math.sin(-a) * R, w * 1.7, 0.16 * (1 - a / 2), 0.5, 0xe9d9b4, 0, a, 0); }
  };
  const boat = cast.add("boat", hull), trail = cast.add("wake", wake), rower = svwlPerson(cast, { ...SVWL_GREY, name: "rower", coat: 0xb0a898 }), sitter = svwlPerson(cast, SVWL_TALL), oars = [0, 1].map(() => cast.add("oar", (b) => { b.tubeSeg(0, -0.42, 0, 0.022, 0.84, I.wood, 5); b.box(0, -0.9, 0, 0.03, 0.26, 0.12, I.chalk); })), pose = svwlPoseNew();
  return (t) => {
    // (It goes round with the sun on its right: at angle a it stands on the circle and heads along the tangent.)
    const a = turn * t + 2.6, x = CX + Math.cos(a) * R, z = CZ + Math.sin(a) * R, yaw = -(a + Math.PI / 2), beat = svwlMod(t / 2.8, 1), pull = beat < 0.45, sweep = pull ? 0.6 - 1.2 * svwlEase(beat / 0.45) : -0.6 + 1.2 * svwlEase((beat - 0.45) / 0.55), dip = pull ? Math.sin(Math.PI * svwlClamp(beat / 0.45)) : 0;
    const M = svwlSet(svwlMu, x, -0.1 + 0.05 * Math.sin(t * 1.1), z, yaw, 0.03 + 0.03 * Math.sin(beat * svwlTau), 0.03 * Math.sin(t * 0.9), S); cast.put(boat, M); cast.put(trail, svwlSet(svwlMt, CX, 0, CZ, -(a - 0.16)));
    mv.line(svwlA.set(-1.9, 0.3, 0).applyMatrix4(M), svwlB.set(1.6, 0.4, 0).applyMatrix4(M), 0.75, 0.4);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const at = (k: number, o: THREE.Vector3) => { const u = 0.02 + k * 0.24, r = R + s * (0.5 + u * 2.3), q = a - 0.16 - u; return o.set(CX + Math.cos(q) * r, 0.16 * (1 - u / 2), CZ + Math.sin(q) * r); }; mv.line(at(i, svwlA), at(i + 1, svwlB), 0.24 * (1 - i / 9), 0.24 * (1 - (i + 1) / 9), 0.85 - i * 0.1); }
    // The rower sits with his back to the bow, his hands on the oars.
    const sit = (px: number, face: number, s: number) => { svwlB.set(px, 0.4, 0).applyMatrix4(M); svwlStand(pose, svwlB.x, svwlB.z, svwlB.y - 0.72 * s, yaw + face, s); pose.hip.y = svwlB.y + 0.12 * s; for (const i of [0, 1] as const) svwlLocal(pose, 0.55, 0.42, (i ? 1 : -1) * 0.12, pose.feet[i]); };
    sit(0.1, Math.PI, 1.45); pose.lean = 0.12 + 0.35 * sweep; svwlLocal(pose, 0, 1.1, 0, svwlC);
    for (const i of [0, 1] as const) {
      const k = i ? -1 : 1, lock = svwlD.set(-0.35, 0.62, k * 0.7).applyMatrix4(M), blade = svwlC.set(-0.35 + 1.5 * Math.sin(sweep), pull ? 0.12 - 0.2 * dip : 0.62, k * (0.7 + 1.5 * Math.cos(sweep))).applyMatrix4(M), hand = svwlA.copy(lock).lerp(blade, -0.36); pose.hands[i].copy(hand);
      cast.put(oars[i], svwlBone(svwlMt, hand, blade, svwlB.set(0, 1, 0), 1.7, hand.distanceTo(blade) * 1.12)); mv.line(hand, blade, 0.05, 0.12);
    }
    svwlShow(pose, rower, cast, mv); sit(-1.5, 0, 1.4); svwlShow(pose, sitter, cast, mv);
  };
}

// ---- the washing ---------------------------------------------------------------------------------------------------------------------------
// Clothes of noon sky hang on a line across the sand and blow in a wind that nothing else feels.
const SVWL_SHIRT = [[-1.15, 3.1], [-0.35, 3.3], [0.35, 3.3], [1.15, 3.1], [1.9, 1.7], [1.35, 1.35], [0.95, 2.1], [0.95, 0], [-0.95, 0], [-0.95, 2.1], [-1.35, 1.35], [-1.9, 1.7]], SVWL_TROUSERS = [[-0.8, 3.3], [0.8, 3.3], [1.1, 0], [0.25, 0], [0, 2.1], [-0.25, 0], [-1.1, 0]], SVWL_SHEET = [[-1.7, 3.3], [1.7, 3.3], [1.7, 0.2], [-1.7, 0.2]];
function svwlWashing(K: SvwlKit): SvwlFrame {
  const { b, sh, root } = K, X = 217, Z0 = -13, Z1 = -40, H = 6.4, I = SVWL_INK, line = (z: number) => { const u = (z - Z0) / (Z1 - Z0) * 2 % 1; return H - 0.9 * 4 * u * (1 - u); };
  for (const z of [Z0, (Z0 + Z1) / 2, Z1]) { b.cyl(X, H / 2, z, 0.12, H, I.woodDark, 6); b.box(X, H - 0.1, z, 0.12, 0.12, 1.1, I.woodDark); sh.line([[X, 0, z], [X, H, z]], () => 0.12); }
  const P: number[][] = []; for (let i = 0; i <= 24; i++) { const z = Z0 + (Z1 - Z0) * i / 24; P.push([X, line(z - 1e-6), z]); } b.skin(P, () => 0.035, () => I.chalk, 3);
  // Each piece is cut into rows a third of a metre high, so that it can bend, and holds its place, its row and its corners.
  const pos: number[] = [], rest: number[] = [], pieces: [number[][], number][] = [[SVWL_SHIRT, -16], [SVWL_TROUSERS, -20], [SVWL_SHEET, -23.6], [SVWL_SHIRT, -29.4], [SVWL_SHIRT, -33.6], [SVWL_TROUSERS, -37.4]];
  for (const [E, z] of pieces) {
    const top = line(z) - 3.3, tris = THREE.ShapeUtils.triangulateShape(E.map(([x, y]) => new THREE.Vector2(x, y)), []);
    for (const T of tris) for (let r = 0; r < 11; r++) {
      let Q = T.map((i) => E[i]); for (const [at, sign] of [[r * 0.3, 1], [(r + 1) * 0.3, -1]]) { const out: number[][] = []; Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length], a = (p[1] - at) * sign, c = (q[1] - at) * sign; if (a >= 0) out.push(p); if (a >= 0 !== c >= 0) { const u = a / (a - c); out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); } }); Q = out; }
      for (let k = 1; k + 1 < Q.length; k++) for (const p of [Q[0], Q[k], Q[k + 1]]) { rest.push(p[0], p[1], z, top); pos.push(X, top + p[1], z - p[0]); }
    }
    const w = E === SVWL_SHEET ? 1.7 : 0.95; sh.points([[X, top, z - w], [X, top, z + w], [X, top + 3.2, z - w], [X, top + 3.2, z + w]], 0.8); if (E === SVWL_SHIRT) for (const s of [-1, 1]) sh.line([[X, top + 2.9, z + s], [X, top + 1.6, z + s * 1.6]], () => 0.3, 0.8);
  }
  const at = new THREE.BufferAttribute(new Float32Array(pos), 3).setUsage(THREE.DynamicDrawUsage), m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", at), svskMaterial()); m.frustumCulled = false; root.add(m);
  return (t) => { for (let i = 0; i < at.count; i++) { const x = rest[i * 4], y = rest[i * 4 + 1], z = rest[i * 4 + 2], free = (3.3 - y) / 3.3, gust = 0.75 + 0.35 * Math.sin(t * 0.8 + z * 0.12), wave = 0.22 * Math.sin(t * 3.4 + y * 2.0 - x * 0.7 + z); at.setXYZ(i, X - free * (1.15 * gust + wave), rest[i * 4 + 3] + y + 0.35 * free * free * gust, z - x + 0.12 * free * Math.sin(t * 2.1 + z)); } at.needsUpdate = true; };
}

// ---- the shadows with nobody --------------------------------------------------------------------------------------------------------------------
// The shadows of three men, each five times a man's size, walk over the plain and across the road. Nobody casts them.
function svwlNobody(K: SvwlKit): SvwlFrame {
  const { cast, mv } = K, pose = svwlPoseNew(), long = 126, path: SvwlPath = (d) => [126, -76 + d, -Math.PI / 2];
  return (t) => { for (let i = 0; i < 3; i++) { const d = svwlMod(6 + i * 42 + 3 * t, long); svwlWalk(pose, path, d, 5, () => 0, 0.6); svwlShow(pose, null, cast, mv, svwlEase(d / 12) * svwlEase((long - d) / 12)); } };
}

// ---- the key --------------------------------------------------------------------------------------------------------------------------------------------
// A door key 13 m high stands in a keyhole in the plain, and four men walk its capstan bars round to turn it.
function svwlKey(K: SvwlKit): SvwlFrame {
  const { b, cast, mv } = K, X = 250, Z = -25, C = 0x8a6a48, D = SVWL_INK.bronze, S = 1.5, R = 4.6, turn = 0.21, up = 1.12 * S;
  const ring = Array.from({ length: 21 }, (_, i) => [0, 10.6 + 2.5 * Math.sin(i / 20 * svwlTau), 3.1 * Math.cos(i / 20 * svwlTau)]);
  const key = cast.add("key", (q) => { q.tubeSeg(0, 4, 0, 0.52, 8.4, C, 10); q.skin(ring, () => 0.48, () => C, 7); for (const y of [0.5, 2.6, 7.4, 8]) q.cyl(0, y, 0, 0.82, 0.4, D, 10); for (const a of [0, 1]) q.box(0, up, 0, a ? 0.2 : 11.6, 0.2, a ? 11.6 : 0.2, SVWL_INK.wood); });
  b.cyl(X, 0.02, Z, 3.0, 0.06, D, 24); b.cyl(X, 0.04, Z, 1.15, 0.06, 0x0c0b0b, 16); b.box(X - 1.5, 0.045, Z, 1.8, 0.06, 0.9, 0x0c0b0b);
  const men = [0, 1, 2, 3].map((i) => svwlPerson(cast, i % 2 ? SVWL_GREY : SVWL_MAN)), pose = svwlPoseNew();
  return (t) => {
    const M = svwlSet(svwlMu, X, 0, Z, -turn * t); cast.put(key, M); mv.line(svwlA.set(X, 0, Z), svwlB.set(X, 8.4, Z), 0.52, 0.52);
    for (let i = 0; i < 20; i += 2) mv.line(svwlA.set(0, ring[i][1], ring[i][2]).applyMatrix4(M), svwlB.set(0, ring[i + 2][1], ring[i + 2][2]).applyMatrix4(M), 0.48, 0.48);
    men.forEach((ids, i) => {
      // (Each walks the circle a little behind his bar, both hands on it.)
      const at = i * Math.PI / 2, path: SvwlPath = (d) => { const q = d / R + at - 0.13; return [X + Math.cos(q) * R, Z + Math.sin(q) * R, -(q + Math.PI / 2)]; }, q = turn * t + at; svwlWalk(pose, path, turn * R * t, S, () => 0); pose.lean = 0.28;
      for (const k of [0, 1] as const) { const r = R + (k ? -1 : 1) * 0.3; pose.hands[k].set(X + Math.cos(q) * r, up, Z + Math.sin(q) * r); } svwlShow(pose, ids, cast, mv);
      mv.line(svwlA.set(X, up, Z), svwlB.set(X + Math.cos(q) * 5.8, up, Z + Math.sin(q) * 5.8), 0.1, 0.1);
    });
  };
}

// ---- the cyclist ---------------------------------------------------------------------------------------------------------------------------------------------
// A man rides a bicycle round on the sand, and the shadow under his wheels is of a man on a galloping horse, far bigger than he is.
function svwlCyclist(K: SvwlKit): SvwlFrame {
  const { cast, mv } = K, CX = 194, CZ = 27, RX = 7, RZ = 15, S = 2.3, pace = 4.4, I = SVWL_INK, N = 90, along: number[] = [0], on = (a: number) => [CX + RX * Math.cos(a), CZ + RZ * Math.sin(a)];
  for (let i = 1; i <= N; i++) { const [x0, z0] = on((i - 1) / N * svwlTau), [x1, z1] = on(i / N * svwlTau); along.push(along[i - 1] + Math.hypot(x1 - x0, z1 - z0)); }
  const wheel = (b: Batch) => { b.skin(Array.from({ length: 15 }, (_, i) => [Math.cos(i / 14 * svwlTau) * 0.33, Math.sin(i / 14 * svwlTau) * 0.33, 0]), () => 0.028, () => I.black, 4); for (let i = 0; i < 4; i++) b.boxR(0, 0, 0, 0.64, 0.012, 0.012, 0x7f8a94, 0, 0, i * Math.PI / 4); };
  const frame = (b: Batch) => { const p = (...q: number[][]) => { for (let i = 0; i + 1 < q.length; i++) b.skin([q[i], q[i + 1]], () => 0.024, () => 0x5a2a28, 4); }; p([-0.5, 0.36, 0], [0, 0.32, 0], [-0.17, 0.88, 0], [-0.5, 0.36, 0]); p([0, 0.32, 0], [0.38, 0.76, 0], [-0.13, 0.78, 0]); p([0.55, 0.36, 0], [0.36, 0.98, 0]); p([0.36, 0.98, -0.24], [0.36, 0.98, 0.24]); b.box(-0.19, 0.92, 0, 0.28, 0.06, 0.16, I.black); };
  const parts = { frame: cast.add("bicycle", frame), wheels: [cast.add("wheel", wheel), cast.add("wheel", wheel)], man: svwlPerson(cast, SVWL_MAN) }, pose = svwlPoseNew(), L = along[N], H = 4;
  // The horse and its rider as lines, in the frame of the bicycle: x forward, y up, z right, and a half width.
  const part = (M: THREE.Matrix4, a: number[], c: number[], ra: number, rc: number) => mv.line(svwlA.set(a[0], a[1], a[2] ?? 0).applyMatrix4(M), svwlB.set(c[0], c[1], c[2] ?? 0).applyMatrix4(M), ra * H, rc * H);
  return (t) => {
    const d = svwlMod(20 + pace * t, L); let i = 0; while (along[i + 1] < d) i++; const a = (i + (d - along[i]) / (along[i + 1] - along[i])) / N * svwlTau, [x, z] = on(a), yaw = Math.atan2(-RZ * Math.cos(a), -RX * Math.sin(a)), roll = -0.09;
    const M = svwlSet(svwlMu, x, 0, z, yaw, 0, roll, S); cast.put(parts.frame, M);
    for (const k of [0, 1]) cast.put(parts.wheels[k], svwlMt.copy(M).multiply(svwlSet(new THREE.Matrix4(), k ? 0.55 : -0.5, 0.36, 0, 0, -pace * t / (0.36 * S), 0, 1)));
    svwlA.set(-0.17, 1.02, 0).applyMatrix4(M); svwlStand(pose, svwlA.x, svwlA.z, 0, yaw, S * 0.95); pose.hip.y = svwlA.y; pose.lean = 0.2; const c = pace * t / (0.95 * S);
    for (const k of [0, 1] as const) { const q = c + k * Math.PI; pose.feet[k].set(0.16 * Math.cos(-q) - 0.05, 0.42 + 0.16 * Math.sin(-q), (k ? 1 : -1) * 0.12).applyMatrix4(M); pose.hands[k].set(0.36, 1.02, (k ? 1 : -1) * 0.22).applyMatrix4(M); }
    svwlShow(pose, parts.man, cast, null);
    const G = svwlSet(svwlMu, x, 0, z, yaw, 0.06 * Math.sin(t * svwlTau * 1.25), 0, H), g = t * 1.25, hop = 0.08 * Math.max(0, Math.sin(g * svwlTau)); G.elements[13] += hop * H;
    part(G, [-0.62, 1.22], [0.55, 1.26], 0.29, 0.27); part(G, [0.6, 1.4], [1.05, 1.98], 0.2, 0.13); part(G, [1.05, 1.98], [1.48, 1.72], 0.13, 0.08); part(G, [1.02, 2.05], [1.0, 2.2], 0.04, 0.02); part(G, [-0.85, 1.35], [-1.35, 1.2 + 0.1 * Math.sin(g * 9)], 0.07, 0.1); part(G, [-1.35, 1.2], [-1.6, 0.85], 0.1, 0.03);
    for (const [px, lead] of [[0.5, 0], [0.42, 0.14], [-0.68, 0.5], [-0.6, 0.62]]) { const u = (g + lead) * svwlTau, s1 = 0.75 * Math.sin(u), s2 = s1 - 0.9 * Math.max(0, Math.cos(u)), kx = px + 0.55 * Math.sin(s1), ky = 1.1 - 0.55 * Math.cos(s1); part(G, [px, 1.1], [kx, ky], 0.12, 0.07); part(G, [kx, ky], [kx + 0.58 * Math.sin(s2), Math.max(0.02, ky - 0.58 * Math.cos(s2))], 0.06, 0.05); }
    part(G, [-0.05, 1.5], [0.08, 2.15], 0.17, 0.18); part(G, [0.12, 2.35], [0.14, 2.6], 0.1, 0.12); part(G, [0, 2.52], [0.28, 2.52], 0.05, 0.05); part(G, [0.05, 2.05], [0.5, 1.7], 0.06, 0.05); part(G, [-0.02, 1.45], [0.2, 0.95], 0.1, 0.07);
  };
}

// ---- the whole district -----------------------------------------------------------------------------------------------------------------------------------------------
// Everything on the ground and in the air of the works district and the plain. `meet` is the time at which the first elephant stands
// over the road at x = 87 (s): the truck's own time there, for the shot that has them meet. `frame` takes the truck's place to lay its shadow.
export function svwlLife(ctx: ViewCtx, look: { meet?: number } = {}): { root: THREE.Group; triangles: number; tally: string; shadows(): number; frame(t: number, truck?: { x: number; z: number }): void } {
  const mats = svwlMats(ctx), root = new THREE.Group(), b = new Batch(), sh = new SvwlShade(), cast = new SvwlCast(mats.batched), mv = new SvwlMoving(ctx, 1800), K: SvwlKit = { b, sh, cast, mv, lamps: [], root };
  const ground = svwlGround(ctx, b);
  // The lamps stand in the gaps between the buildings of block A, clear of the ants on the left and of what lies on the pavement on the right.
  for (const [x, z, droop] of [[-61.5, -8.5, 0], [-36.5, -8.6, 0], [-23.6, -8.6, 0], [-1.6, -8.6, 0.06], [-61, 6.75, 0], [-32.4, 6.75, 0], [-16, 6.75, 0.06], [-1.6, 6.75, 0.1], [21, -6.75, 0.25], [37, -6.75, 0.45], [54, -6.75, 0.7], [73, -6.75, 0.92], [23.5, 6.75, 0.3], [35.5, 6.75, 0.5], [50, 7.4, 0.62], [45.6, 13.6, 0.5], [72, 6.75, 1]]) svwlLamp(K, x, z, droop, Math.PI - Math.sign(z) * 0.7);
  // Sand has drifted against the kerbs of block B, and lies in low tongues at its end.
  for (const [x, z, l, w, h] of [[28, 6.4, 3, 0.7, 0.2], [37, -6.3, 4, 0.8, 0.22], [55, -6.5, 5, 1.1, 0.3], [56, 6.4, 4, 0.9, 0.26], [66, 6.6, 6, 1.3, 0.28], [70, -6.7, 6, 1.4, 0.28]]) b.pod("svwlDrift", [[0, 0], [0.5, 0.12], [0.85, 0.3], [1, 0.5], [0.85, 0.7], [0.5, 0.88], [0, 1]], x - l, 0, z, l * 2, h, w, SVWL_SAND, 14);
  svwlTable(K);
  const run = [svwlAnts(K), svwlPiano(K), svwlSwarm(K), svwlSleeve(K), svwlChair(K), svwlHerd(K, look.meet ?? 15.4), svwlBoat(K), svwlWashing(K), svwlNobody(K), svwlCyclist(K), svwlKey(K)];
  // The truck's own shadow, laid about its rear axle at the origin.
  const own = new SvwlShade(), E = truckExtents("box16"), box = (x0: number, x1: number, w: number, y: number) => own.points([x0, x1].flatMap((x) => [-w, w].flatMap((z) => [[x, 0.3, z], [x, y, z]]))); box(E.rear, E.front - 1.9, 1.15, 3.35); box(E.front - 2, E.front, 0.95, 2.1); const dark = own.build(ctx); dark.visible = false;
  const still = b.build(mats.solid, 0)!, moving = cast.build(); still.frustumCulled = false;
  root.add(svwlSkyDome(), ground, still, moving, sh.build(ctx), mv.mesh, dark);
  root.userData.lampLit = () => { for (let o: THREE.Object3D | null = root; o; o = o.parent) if (!o.visible) return false; return true; }; LAMP_SITES.set(root, K.lamps);
  let triangles = cast.triangles; root.traverse((o) => { if (o instanceof THREE.Mesh && o !== moving && o !== mv.mesh) { const g = o.geometry as THREE.BufferGeometry; triangles += (g.index ?? g.attributes.position).count / 3; } });
  return { root, triangles, tally: cast.tally, shadows: () => mv.count, frame(t, truck) { mv.begin(); for (const f of run) f(t); mv.end(); dark.visible = !!truck; if (truck) dark.position.set(truck.x, 0, truck.z); } };
}
// Sets the sky, the haze and the viewer's own sun and sky light, from day (night = 0) to night (1), each frame.
export function svwlLight(_ctx: ViewCtx, night: number, scene: THREE.Scene, x?: number): void { svwlSetLight(night, scene, x); }
// The long soft shadow of an upright thing on the ground for other modules: its footprint's corners [x, z] and its height (m). Each call adds
// to `sh`, whose one mesh `sh.build(ctx)` gives.
export function svwlShadow(sh: SvwlShade, foot: readonly (readonly number[])[], height: number, base = 0): void { sh.cast(foot, height, base); }

// ---- this part's own subject ---------------------------------------------------------------------------------------------------------------------------------------------
const SVWL_LANE = 3;
const svwlSubject: Subject = {
  about: "the surreal town's works district and plain, with its buildings (bare=1: without them): from= the truck's rear axle at the start (m), v= its speed (m/s); cam=follow (13 m up), low, plain (follow, aimed higher), at (the point ax, ay, az from ex, ey, ez)",
  make(ctx, p): Built {
    const from = num(p, "from", -52), v = num(p, "v", 9), life = svwlLife(ctx, { meet: (87 - 1 - from) / v }), root = new THREE.Group(), kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), works = p.bare === "1" ? null : svwbBlock(ctx);
    root.add(life.root, truck.root); if (works) root.add(works.root);
    let x = from, told = false; ctx.sys.log(`svwlife: its own part has ${life.triangles} triangles in ${life.root.children.length} draw calls; ${life.tally}`);
    return {
      root, focus: new THREE.Vector3(60, 5, 0), size: 60, ground: false, sky: SVWL_SKY,
      frame(t, shot) {
        const night = num(shot.params, "night", 0); x = from + v * t; kit.paintLiveries(); truck.setPose(x, SVWL_LANE, 0); truck.distance = v * t; truck.speed = v; truck.headlights = night > 0; truck.update(0, t);
        life.frame(t, { x, z: SVWL_LANE }); works?.frame(t); svwlLight(ctx, night, ctx.scene); if (!told && t > 0.3) { told = true; const i = ctx.renderer.info; ctx.sys.log(`svwlife: ${i.render.calls} draws, ${i.render.triangles} triangles in the last frame, ${life.shadows()} moving shadows`); }
      },
      camera(cam, shot) {
        const q = shot.params, set = (e: number[], a: number[], fov: number) => { cam.up.set(0, 1, 0); cam.position.set(e[0], e[1], e[2]); cam.lookAt(a[0], a[1], a[2]); if (q.fov === undefined) cam.fov = fov; return true; };
        if (q.cam === "low") return set([x - 14, 3, SVWL_LANE - 1.2], [x + 20, 4.4, 0.4], 48);
        if (q.cam === "at") return set([num(q, "ex", 0), num(q, "ey", 3), num(q, "ez", 0)], [num(q, "ax", 10), num(q, "ay", 2), num(q, "az2", 0)], 40);
        if (q.cam === "plain") return set([x + E.rear - 11, 13, SVWL_LANE], [x + 60, 12, SVWL_LANE * 0.5], 50);
        return set([x + E.rear - 11, 13, SVWL_LANE], [x + 24, 0, SVWL_LANE * 0.5], 50);
      },
    };
  },
};
export const SUBJECTS_SVWLIFE: Record<string, Subject> = { svwlife: svwlSubject };
