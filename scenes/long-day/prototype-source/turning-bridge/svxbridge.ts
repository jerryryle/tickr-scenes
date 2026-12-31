// The bridge that joins only from here, a subject of the viewer (tools/view.ts): one straight viaduct over a town, which is three pieces at three distances.
//   make view VIDEO=1 VIEW='svxbridge secs=14'
//
// The viaduct as the picture shows it is the **plain** one: straight, level, its road at SVXB_Y. Each piece of it is really the plain one scaled about a point, its **anchor**, by a number of its own (SVXB_K).
// From the anchor a scaled piece looks exactly as the plain one does, so wherever the camera is at a piece's anchor, that piece joins the one beside it. Everywhere else they are far apart.
//
// The truck is scaled with the piece it is on, and the part of it that is over the join is drawn on the next piece. So the truck crosses without a bump when the camera is at the anchor.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { hash2 } from "../../src/rng.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { shade } from "../../src/colour.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { SVGR_SHADE, SVGR_SKY, SvgrShade, svgrLight, svgrSkyDome, svgrTree } from "./svground.ts";
import { SvxkHull, svxkCast, svxkCount, svxkFlat, svxkHouse, svxkPerson, svxkTruck } from "./svxkit.ts";

const SVXB_Y = 48, SVXB_V = 9, SVXB_BAY = 16;   // m: the plain viaduct's height, and its arches' length; m/s
const SVXB_K = [0.3, 1, 2.5], SVXB_ENDS = [-200, 0, 64, 330];   // the pieces' scales, and where the plain viaduct is cut
const SVXB_T1 = 2.3, SVXB_T2 = SVXB_T1 + 64 / SVXB_V;   // s: when the truck's middle is on each join
const SVXB_INK = { stone: 0xa39d8f, dark: 0x8b8578, cap: 0xbab4a5, road: 0x6b6b69, walk: 0xb0ab9b, cut: 0xc4beb0 }, SVXB_HALF = 4.6;   // SVXB_HALF: half the viaduct's width (m)

// ---- The viaduct ----
// A piece of the plain viaduct from x0 to x1, its road at y = 0, with a pier in the middle of every bay and legs `deep` long. Its ends are cut clean through at the arches' crowns.
function svxbPiece(x0: number, x1: number, deep: number): Batch {
  const b = new Batch(), I = SVXB_INK, H = SVXB_HALF, pier = 1.9, r = SVXB_BAY / 2 - pier, crown = -1.5, spring = crown - r, under = (x: number) => { const d = Math.abs(((x / SVXB_BAY) % 1 + 1) % 1 - 0.5) * SVXB_BAY, q = SVXB_BAY / 2 - d; return q >= r ? spring : crown - r + Math.sqrt(r * r - q * q); };
  for (let x = x0; x < x1; x += SVXB_BAY) {
    const n = 16; for (let i = 0; i < n; i++) {
      const a = x + SVXB_BAY * i / n, c = x + SVXB_BAY * (i + 1) / n, ya = under(a + 1e-4), yc = under(c - 1e-4), mid = (a + c) / 2 - x; if (Math.abs(mid - SVXB_BAY / 2) < pier) continue;
      for (const k of [-1, 1]) { b.tri(a, ya, k * H, c, yc, k * H, c, 0, k * H, I.stone, [0, 0, k]); b.tri(a, ya, k * H, c, 0, k * H, a, 0, k * H, I.stone, [0, 0, k]); const e = 0.12; b.tri(a, ya, k * (H + e), c, yc, k * (H + e), c, yc + 0.6, k * (H + e), I.cap, [0, 0, k]); b.tri(a, ya, k * (H + e), c, yc + 0.6, k * (H + e), a, ya + 0.6, k * (H + e), I.cap, [0, 0, k]); }
      b.tri(a, ya, -H, c, yc, -H, c, yc, H, I.dark, [0, -1, 0]); b.tri(a, ya, -H, c, yc, H, a, ya, H, I.dark, [0, -1, 0]);
    }
    const m = x + SVXB_BAY / 2; b.span(m - pier - 0.15, spring - 0.5, -H - 0.25, m + pier + 0.15, spring + 0.1, H + 0.25, I.cap); b.span(m - pier, spring, -H, m + pier, -0.2, H, I.stone); for (let y = spring, i = 0; y > -deep; y -= 9, i++) b.span(m - pier - i * 0.12, y - 9, -H - i * 0.12, m + pier + i * 0.12, y, H + i * 0.12, i % 2 ? 0x9d9789 : I.stone);
    for (const k of [-1, 1]) { b.span(m - 0.9, spring, k * (H + 0.3) - 0.3, m + 0.9, 1.35, k * (H + 0.3) + 0.3, I.stone); b.box(m, 1.45, k * (H + 0.1), 2.1, 0.25, 0.95, I.cap); }
    // Its lamps, one to a bay, on alternate sides.
    const k = Math.round(x / SVXB_BAY) % 2 ? 1 : -1, z = k * (H - 0.75); b.cyl(m + 4, 2.2, z, 0.08, 4.4, 0x2b3034, 6); b.box(m + 4, 4.7, z, 0.42, 0.6, 0.42, 0xd8d2bc); b.cone(m + 4, 5.15, z, 0.42, 0.35, 0x2b3034, 4, 0, Math.PI / 4);
  }
  for (let x = x0; x < x1; x += SVXB_BAY) { b.boxFaces(4, x + SVXB_BAY / 2, -0.05, 0, SVXB_BAY, 0.1, 6.4, I.road); for (const k of [-1, 1]) { b.span(x, -0.1, k * 3.7 - 0.55, x + SVXB_BAY, 0.14, k * 3.7 + 0.55, I.walk); b.span(x, -0.5, k * (H - 0.12) - 0.22, x + SVXB_BAY, 0.95, k * (H - 0.12) + 0.22, I.stone); b.span(x, 0.95, k * (H - 0.1) - 0.32, x + SVXB_BAY, 1.12, k * (H - 0.1) + 0.32, I.cap); b.span(x, -0.75, k * (H + 0.1) - 0.16, x + SVXB_BAY, -0.5, k * (H + 0.1) + 0.16, I.cap); } }
  // The cut ends show the thickness of the road and its stone.
  for (const [x, k] of [[x0, -1], [x1, 1]]) b.boxFaces(k > 0 ? 1 : 2, x - k * 0.5, crown / 2 - 0.1, 0, 1, -crown - 0.2, H * 2, I.cut);
  return b;
}
// The pieces' material, whose fog goes by the plain viaduct's distance, so that a piece's own distance does not show in its colour.
function svxbMaterial(k: number): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <fog_vertex>", `#ifdef USE_FOG\nvFogDepth = -mvPosition.z / ${k.toFixed(4)};\n#endif`); }; m.customProgramCacheKey = () => `svxb${k}`; return m;
}

// ---- The town below ----
const SVXB_TOWN = { x0: -270, x1: 390, park: [-92, 22], deep: 4 };   // the strip of park that the viaduct stands in (z), and how many streets lie on either side
function svxbTown(ctx: ViewCtx): THREE.Group {
  setCityStyle(STYLES.victorian, null); const root = new THREE.Group(), g = new Batch(), { x0, x1, park, deep } = SVXB_TOWN, sh = new SvgrShade(), chunks = new Map<string, Batch>(), at = (x: number, z: number) => { const k = `${Math.floor(x / 110)},${z > 0}`; if (!chunks.has(k)) chunks.set(k, new Batch()); return chunks.get(k)!; };
  svxkFlat(g, -900, -900, 1100, 900, -0.1, 0x6d6b5a, 200); svxkFlat(g, x0 - 60, park[0] + 6, x1 + 60, park[1] - 6, 0.02, 0x667257);
  // A street runs along x wherever two rows face each other, and a cross street every 74 m.
  const kinds = ["lowhouse", "plainterrace", "crowstepgable", "leadmansard", "plainterrace"], walls = "rwupborwpu", street = (z: number) => { svxkFlat(g, x0 - 60, z - 7, x1 + 60, z + 7, 0.03, 0xb0ab9b); svxkFlat(g, x0 - 60, z - 4.5, x1 + 60, z + 4.5, 0.09, 0x6b6b69); }; let n = 0;
  for (const s of [-1, 1]) {
    const edge = s < 0 ? park[0] : park[1]; street(edge + s * -1); for (let q = 0; q < deep; q++) {
      const a = edge + s * (6.5 + q * 46), c = a + s * 31; street(c + s * 7.4);
      for (let x = x0; x < x1; x += 74) for (let i = 0; i < 9; i++) { const X = x + 3.4 + i * 6.7, far = q > 1, kind = far ? "backrow" : kinds[Math.floor(hash2(n, 3) * 5)], w = () => walls[Math.floor(hash2(++n, 7) * 10)], f = () => hash2(++n, 9) < 0.35 ? 3 : 2; svxkHouse(at(X, s), [kind, w(), f(), 6.66], X, a, 0, -s, [i ? "party" : "gap", i < 8 ? "party" : "gap"]); if (q < deep - 1) svxkHouse(at(X, s), ["backrow", w(), f(), 6.66], X, c, 0, s, [i ? "party" : "gap", i < 8 ? "party" : "gap"]); }
    }
  }
  for (let x = x0 - 7; x < x1; x += 74) for (const [p, q] of [[-210, park[0]], [park[1], 222]]) { svxkFlat(g, x - 6.4, p, x + 6.4, q, 0.05, 0xb0ab9b); svxkFlat(g, x - 4, p, x + 4, q, 0.1, 0x6b6b69); }
  for (let i = 0; i < 150; i++) { const x = x0 + (i + hash2(i, 2) * 0.6) * 4.4, z = [-13, 13, -34, -84, -80, -26][i % 6] + (hash2(i, 5) - 0.5) * 7; svgrTree(g, sh, x, z, 7 + 3 * hash2(i, 4), 0.66, 0.35); }
  // The park's paths, along it and across it.
  for (const z of [-84, 10]) svxkFlat(g, x0 - 60, z - 1.2, x1 + 60, z + 1.2, 0.05, 0xb0ab9b); for (let x = x0 + 30; x < x1; x += 74) for (let i = 0; i < 16; i++) { const z = -84 + i * 5.9, q = x + 10 * Math.sin(i / 16 * Math.PI * 2); g.boxR(q, 0.04, z + 3, 2.4, 0.06, 6.6, 0xb0ab9b, 0, Math.atan2(10 * Math.PI * 2 / 16 * Math.cos((i + 0.5) / 16 * Math.PI * 2), 5.9), 0); }
  root.add(g.build(ctx.mats.solid)!, svgrSkyDome()); for (const b of chunks.values()) { const m = b.build(ctx.mats.facade()); if (m) root.add(m); } return root;
}

// ---- The camera ----
const svxbMix = THREE.MathUtils.lerp, svxbStep = THREE.MathUtils.smootherstep;
export interface SvxbKey { t: number; off: [number, number, number]; at: [number, number, number]; fov: number }
// The camera's places, as offsets from the truck's middle on the plain viaduct, and the points it looks at, as offsets too. Between two of them it moves along a smooth curve.
const SVXB_BEHIND = { off: [-24, 13, -1.8] as [number, number, number], at: [20, -6, -1.2] as [number, number, number], fov: 48 };
const svxbTake = (...turn: SvxbKey[]): SvxbKey[] => [{ t: 0, ...SVXB_BEHIND }, { t: 2.7, ...SVXB_BEHIND }, ...turn, { t: 12.8, ...SVXB_BEHIND }, { t: 16, ...SVXB_BEHIND }];
const SVXB_MOVES: Record<string, SvxbKey[]> = {
  // Up and out until the pieces lie side by side below, then down in a swoop to where the second join closes, and in behind the truck.
  swoop: svxbTake({ t: 4.6, off: [-24, 29, 12], at: [3, -3, 0], fov: 45 }, { t: 6.5, off: [-3, 40, 18], at: [4, -3, -4], fov: 45 }, { t: SVXB_T2, off: [-8, 14, 30], at: [4, -3, 0], fov: 42 }, { t: 10.6, off: [-16, 14, 22], at: [7, -3, 0], fov: 44 }),
  // Down past the edge of the road to the level of the deck, so that the pieces part in height, and up again to where the second join closes.
  low: svxbTake({ t: 4.2, off: [-22, 5, 27], at: [5, -3, 0], fov: 44 }, { t: 6.4, off: [-3, -1, 36], at: [5, -5, 0], fov: 44 }, { t: SVXB_T2, off: [-9, 14, 29], at: [4, -3, 0], fov: 42 }, { t: 10.6, off: [-17, 15, 22], at: [6, -3, 0], fov: 44 }),
  // Out to the side and up in one wide arc.
  arc: svxbTake({ t: 4.4, off: [-34, 26, 40], at: [4, -5, 0], fov: 46 }, { t: 6.4, off: [-10, 34, 58], at: [6, -5, 0], fov: 44 }, { t: SVXB_T2, off: [-6, 15, 36], at: [4, -3, 0], fov: 42 }, { t: 10.6, off: [-14, 15, 30], at: [4, -3, 0], fov: 43 }),
  // Straight up, to look down on the pieces from above.
  over: svxbTake({ t: 4.4, off: [-22, 38, 6], at: [6, -3, 0], fov: 46 }, { t: 6.4, off: [-8, 52, 12], at: [8, -3, 0], fov: 46 }, { t: SVXB_T2, off: [-10, 24, 14], at: [6, -3, 0], fov: 44 }, { t: 10.6, off: [-20, 17, 8], at: [10, -4, 0], fov: 46 }),
};
// A value through the keys with no overshoot (a monotone cubic).
function svxbThrough(K: SvxbKey[], t: number, get: (k: SvxbKey) => number): number {
  let i = 0; while (i + 2 < K.length && t >= K[i + 1].t) i++;
  const slope = (j: number) => { if (j <= 0 || j >= K.length - 1) return 0; const a = (get(K[j]) - get(K[j - 1])) / (K[j].t - K[j - 1].t), b = (get(K[j + 1]) - get(K[j])) / (K[j + 1].t - K[j].t); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = K[i + 1].t - K[i].t, u = THREE.MathUtils.clamp((t - K[i].t) / h, 0, 1), a = get(K[i]), b = get(K[i + 1]); return a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * slope(i) - u * slope(i + 1));
}
const svxbSubject: Subject = {
  about: "the viaduct of three pieces that join only from the camera's path: move=swoop, low, arc or over; true=1 the plain viaduct in one piece; cam=above (the pieces from far off)",
  make(ctx, p): Built {
    const root = new THREE.Group(), count = svxkCount(ctx, "svxbridge"), K = p.true ? [1, 1, 1] : SVXB_K; root.add(svxbTown(ctx)); ctx.renderer.localClippingEnabled = true;
    const legs = [200, 52, 40], pieces = K.map((k, i) => { const o = new THREE.Group(), m = svxbPiece(i ? SVXB_ENDS[i] : -192, i === 2 ? 336 : SVXB_ENDS[i + 1], legs[i]).build(svxbMaterial(k))!; m.position.y = SVXB_Y; m.frustumCulled = false; o.add(m); o.scale.setScalar(k); root.add(o); return o; });
    { const b = new Batch(); for (const [x, z, c] of [[-22, 3.7, 0x2f333a], [14, -3.7, 0x5a4a3f], [31, 3.7, 0x2f333a], [33, 3.6, 0x494d3f], [76, -3.7, 0x2f333a], [104, 3.7, 0x3a3340]]) { const i = x < 0 ? 0 : x < 64 ? 1 : 2, q = new Batch(); svxkPerson(q, false, c); q.liftFrom(0, SVXB_Y + 0.14); b.stamp(q.take(), x, 0, z, Math.PI / 2); const m = b.build(ctx.mats.solid)!; pieces[i].add(m); } }
    const shades = K.map(() => { const h = new SvxkHull(SVGR_SHADE, 0.2); root.add(h.mesh); return h; });
    // The truck twice, one for each side of a join, each cut where its piece ends.
    const E0 = svxkTruck(ctx).E, middle = (E0.front + E0.rear) / 2, twins = [0, 1].map(() => {
      const d = svxkTruck(ctx), front = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e4), back = new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e4), known = new Map<THREE.Material, THREE.Material>(), hold = new THREE.Group(); hold.add(d.truck.root); root.add(hold);
      const own = (m: THREE.Material) => { let c = known.get(m); if (!c) { c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.clippingPlanes = [front, back]; known.set(m, c); known.set(c, c); } return c; };
      return { d, hold, front, back, dress() { d.truck.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material); }); } };
    });
    const truckX = (t: number) => (t - SVXB_T1) * SVXB_V, v3 = () => new THREE.Vector3(), eye = v3(), look = v3(), anchors = [v3(), v3(), v3()], move = SVXB_MOVES[p.move ?? "swoop"]; let fov = 48;
    const keyed = (t: number, what: "off" | "at", out: THREE.Vector3) => out.set(truckX(t) + svxbThrough(move, t, (k) => k[what][0]), SVXB_Y + svxbThrough(move, t, (k) => k[what][1]), svxbThrough(move, t, (k) => k[what][2]));
    // Over the second join the camera's own scale goes from the middle piece's to the far one's, so that it follows the truck at the truck's size. What it has travelled since is summed in small steps.
    const LATE = SVXB_T2 + 0.1, scaleAt = (t: number) => svxbMix(1, K[2], svxbStep(t, LATE, LATE + 1.3)), trail: THREE.Vector3[] = [], DT = 0.02; { const a = keyed(LATE, "off", v3()), q = a.clone(), b = v3(); trail.push(q.clone()); for (let t = LATE; t < 20; t += DT) { keyed(t + DT, "off", b); q.addScaledVector(b.clone().sub(a), scaleAt(t + DT / 2)); a.copy(b); trail.push(q.clone()); } }
    const place = (t: number, out: THREE.Vector3) => { if (t <= LATE) return keyed(t, "off", out); const s = (t - LATE) / DT, i = Math.min(trail.length - 2, Math.floor(s)); return out.copy(trail[i]).lerp(trail[i + 1], s - i); };
    const plain = v3(), tmp = v3(), hold = (x: number) => x <= 0 ? x : 0.45 * Math.tanh(x / 0.45);   // (time that runs on up to 0 and then comes to rest)
    const pose = (t: number) => {
      keyed(t, "off", plain); place(t, eye); keyed(t, "at", look); fov = svxbThrough(move, t, (k) => k.fov);
      // The first piece keeps to the camera until the truck has left it, and then stands. The last one keeps to it at first, goes to where it will be wanted, and stands until the truck is there.
      const off1 = SVXB_T1 + 0.55, on2 = SVXB_T2 - 0.55; keyed(off1 + hold(t - off1), "off", anchors[0]);
      if (t < on2) anchors[2].copy(plain).lerp(keyed(on2 - hold(on2 - t), "off", tmp), svxbStep(t, 2.75, 4.4)); else anchors[2].copy(eye).addScaledVector(plain, -K[2]).divideScalar(1 - K[2] || 1);
      if (p.true) anchors.forEach((a) => a.set(0, 0, 0));
      pieces.forEach((o, i) => o.position.copy(anchors[i]).multiplyScalar(1 - K[i]));
      const look3 = t > LATE ? tmp.copy(look).sub(plain) : null; if (look3) look.copy(eye).add(look3);   // (the same way as on the plain viaduct)
    };
    return {
      root, focus: new THREE.Vector3(20, 20, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t) {
        pose(t); const x = truckX(t), i = x < SVXB_ENDS[1] ? 0 : x < SVXB_ENDS[2] ? 1 : 2, half = (E0.front - E0.rear) / 2 + 0.3, on = [i, x + half > SVXB_ENDS[i + 1] ? i + 1 : x - half < SVXB_ENDS[i] && i ? i - 1 : -1];
        twins.forEach((w, j) => {
          const q = on[j]; w.hold.visible = q >= 0; if (q < 0) return; const k = K[q], a = anchors[q], cut = (e: number) => a.x * (1 - k) + e * k; w.hold.scale.setScalar(k); w.hold.position.copy(pieces[q].position); w.d.truck.root.position.y = SVXB_Y;
          w.d.pose(x - middle, 1.75, 0, x + 100, SVXB_V, t); w.dress(); w.front.constant = q < 2 ? cut(SVXB_ENDS[q + 1]) : 1e4; w.back.constant = q > 0 ? -cut(SVXB_ENDS[q]) : 1e4;
        });
        shades.forEach((h, q) => { const k = K[q], o = pieces[q].position, y = o.y + k * SVXB_Y, P: number[][] = []; for (const e of [Math.max(SVXB_ENDS[q], -200), SVXB_ENDS[q + 1]]) for (const z of [-SVXB_HALF, SVXB_HALF]) P.push(svxkCast(o.x + k * e, y, o.z + k * z)); h.set(P); });
        svgrLight(ctx, 0, ctx.scene); const fog = ctx.scene.fog as THREE.Fog; fog.near = 130; fog.far = 560; count(t);
      },
      camera(cam, shot, t) { pose(t); cam.up.set(0, 1, 0); cam.position.copy(eye); cam.lookAt(look); if (shot.params.fov === undefined) cam.fov = fov; if (shot.params.cam === "above") { cam.position.set(20, 90, 170); cam.lookAt(30, 20, 0); } return true; },
    };
  },
};

// ---- The circuit, which was tried and turned down ----
// A level round viaduct from the first camera, which is really a spiral: its scale about that camera grows along it from 1 to SVXB_WIND, so its end lies far below and beyond its beginning, which it seems to meet.
const SVXB_WIND = 1.75, SVXB_LAP = 6 * SVXB_BAY, SVXB_R = SVXB_LAP / Math.PI / 2, SVXB_FROM = [-52, SVXB_Y + 34, 30];
const svxbLoop: Subject = {
  about: "the round viaduct that the truck drives round and round, always downhill",
  make(ctx): Built {
    const root = new THREE.Group(), E = SVXB_FROM, seam = Math.PI * 0.75, count = svxkCount(ctx, "svxloop"), b = svxbPiece(0, SVXB_LAP, 60), P = b.view().pos;
    const at = (x: number, y: number, z: number) => { const a = seam + x / SVXB_R, k = 1 + (SVXB_WIND - 1) * x / SVXB_LAP, r = SVXB_R - z, p = [Math.cos(a) * r - 10, y + SVXB_Y, -Math.sin(a) * r - 34]; return { p: p.map((v, i) => E[i] + k * (v - E[i])), k, yaw: a + Math.PI / 2 }; };
    for (let i = 0; i < P.length; i += 3) { const q = at(P[i], P[i + 1], P[i + 2]).p; P[i] = q[0]; P[i + 1] = q[1]; P[i + 2] = q[2]; }
    const m = b.build(ctx.mats.solid)!; m.geometry.computeVertexNormals(); root.add(svxbTown(ctx), m); const d = svxkTruck(ctx), hold = new THREE.Group(); hold.add(d.truck.root); root.add(hold);
    const near = new THREE.Vector3(...E), out = new THREE.Vector3(40, SVXB_Y + 6, 70), look = new THREE.Vector3(-10, SVXB_Y - 4, -34), low = new THREE.Vector3(0, SVXB_Y - 22, -40);
    return {
      root, focus: new THREE.Vector3(0, 40, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t) { const x = (((t - 2.3) * SVXB_V) % SVXB_LAP + SVXB_LAP) % SVXB_LAP, q = at(x, 0, 1.75); hold.position.set(q.p[0], q.p[1], q.p[2]); hold.scale.setScalar(q.k); d.pose(0, 0, q.yaw, x, SVXB_V, t); svgrLight(ctx, 0, ctx.scene); const fog = ctx.scene.fog as THREE.Fog; fog.near = 130; fog.far = 560; count(t); },
      camera(cam, _shot, t) { const u = svxbStep(t, 3, 7) * (1 - svxbStep(t, 8, 12.4)); cam.up.set(0, 1, 0); cam.position.copy(near).lerp(out, u); cam.position.z += Math.sin(u * Math.PI) * 20; cam.lookAt(look.clone().lerp(low, u)); cam.fov = 40; return true; },
    };
  },
};
export const SUBJECTS_SVXBRIDGE: Record<string, Subject> = { svxbridge: svxbSubject, svxloop: svxbLoop };
