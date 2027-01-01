// The bridge that joins only from here: one straight viaduct over a lower town, which is three pieces at three distances.
//
// The viaduct as the picture shows it is the **plain** one, straight and level with the street. Each piece of it is really the plain one scaled about a
// point, its **anchor**, by a number of its own (BRIDGE_K). From the anchor a scaled piece looks exactly as the plain one does, so wherever the camera is
// at a piece's anchor, that piece joins the one beside it. Everywhere else they are far apart.
//
// The truck keeps its size and its place on the plain viaduct throughout. Its size against the pieces changes all the same, because the whole set is scaled
// about the camera at two moments when the camera is at the anchor of what the truck leaves and of what it comes to, and nothing can be seen of that:
//   1. The first piece is drawn plain until the truck has left it (`left`), and then at its own scale.
//   2. The set is drawn at the middle piece's scale until the truck is wholly on the last piece (`over`), and then at the last one's.
import * as THREE from "three@0.187.0";
import type { MarvelMaker } from "./marvel-show.ts";
import type { MvKey } from "./marvel-view-kit.ts";
import { BRIDGE_AT, BRIDGE_BAY, BRIDGE_EXTRA, BRIDGE_MOVED, BRIDGE_T1, BRIDGE_T2, bridgeAt, bridgeWay } from "./marvel-bridge-way.ts";
import { MARVEL_MOUTH } from "./marvels.ts";
import { MV_CAST, MV_INK, MvPools, MvSet, MvTruckShade, mvDispose, mvFarHouse, mvFlat, mvHouse, mvInks, mvKeyed, mvLevel, mvMix, mvPerson, mvShadeMaterial, mvStreet, mvSun, mvThrough, mvTree } from "./marvel-view-kit.ts";
import { mvEase } from "./marvel-view-way.ts";
import { Batch } from "../geom.ts";
import { CURB_H, LOT_TOP } from "../grid.ts";
import { hash2 } from "../rng.ts";
import { SURREAL_FLAGS_LAID } from "./surreal-walls.ts";

const BRIDGE_K = [0.3, 1, 2.5], BRIDGE_DEEP = 48, BRIDGE_HALF = 4.6;   // the pieces' scales, how far the lower town is below the street (m), and half the viaduct's width (m)
const BRIDGE_INK = { stone: 0xa39d8f, band: 0x9d9789, dark: 0x8b8578, cap: 0xbab4a5, cut: 0xc4beb0, lead: 0x4b5057 };
const BRIDGE_FOG = 4.3;   // how many times as far as in the town one sees over the valley

// ---- The viaduct ----
const bridgeParapet = (b: Batch, x: number, k: number, len = BRIDGE_BAY) => { const H = BRIDGE_HALF; b.span(x, -0.5, k * (H - 0.12) - 0.22, x + len, 0.95, k * (H - 0.12) + 0.22, BRIDGE_INK.stone); b.span(x, 0.95, k * (H - 0.1) - 0.32, x + len, 1.12, k * (H - 0.1) + 0.32, BRIDGE_INK.cap); };
// A piece of the plain viaduct from x0 to x1, its road at y = 0, with a pier in the middle of every bay and legs `deep` long. Its open ends are cut clean through at the arches' crowns.
function bridgePiece(b: Batch, x0: number, x1: number, deep: number, open: readonly number[]) {
  const I = BRIDGE_INK, BAY = BRIDGE_BAY, H = BRIDGE_HALF, pier = 1.9, r = BAY / 2 - pier, crown = -1.5, spring = crown - r;
  const under = (x: number) => { const q = BAY / 2 - Math.abs(((x / BAY) % 1 + 1) % 1 - 0.5) * BAY; return q >= r ? spring : spring + Math.sqrt(r * r - q * q); };
  for (let x = x0; x < x1; x += BAY) {
    const m = x + BAY / 2, n = 16;
    for (let i = 0; i < n; i++) {
      const a = x + BAY * i / n, c = x + BAY * (i + 1) / n, ya = under(a + 1e-4), yc = under(c - 1e-4), e = H + 0.12; if (Math.abs((a + c) / 2 - m) < pier) continue;
      for (const k of [-1, 1]) {
        b.tri(a, ya, k * H, c, yc, k * H, c, 0, k * H, I.stone, [0, 0, k]); b.tri(a, ya, k * H, c, 0, k * H, a, 0, k * H, I.stone, [0, 0, k]);
        b.tri(a, ya, k * e, c, yc, k * e, c, yc + 0.6, k * e, I.cap, [0, 0, k]); b.tri(a, ya, k * e, c, yc + 0.6, k * e, a, ya + 0.6, k * e, I.cap, [0, 0, k]);
      }
      b.tri(a, ya, -H, c, yc, -H, c, yc, H, I.dark, [0, -1, 0]); b.tri(a, ya, -H, c, yc, H, a, ya, H, I.dark, [0, -1, 0]);
    }
    b.span(m - pier - 0.15, spring - 0.5, -H - 0.25, m + pier + 0.15, spring + 0.1, H + 0.25, I.cap); b.span(m - pier, spring, -H, m + pier, -0.2, H, I.stone);
    for (let y = spring, i = 0; y > -deep; y -= 9, i++) b.span(m - pier - i * 0.12, y - 9, -H - i * 0.12, m + pier + i * 0.12, y, H + i * 0.12, i % 2 ? I.band : I.stone);
    b.boxFaces(4, m, -0.05, 0, BAY, 0.1, 6.4, MV_INK.road);
    for (const k of [-1, 1]) {
      b.span(m - 0.9, spring, k * (H + 0.3) - 0.3, m + 0.9, 1.35, k * (H + 0.3) + 0.3, I.stone); b.box(m, 1.45, k * (H + 0.1), 2.1, 0.25, 0.95, mvLevel(I.cap));
      b.span(x, -0.1, k * 3.7 - 0.55, x + BAY, 0.14, k * 3.7 + 0.55, MV_INK.flag); bridgeParapet(b, x, k); b.span(x, -0.75, k * (H + 0.1) - 0.16, x + BAY, -0.5, k * (H + 0.1) + 0.16, I.cap);
    }
    // Its lamps stand one to a bay, on alternate sides.
    const [lx, lz] = bridgeLamp(x); b.cyl(lx, 2.2, lz, 0.12, 4.4, MV_INK.iron, 6); b.aux.set(0, 0, -2); b.box(lx, 4.7, lz, 0.6, 0.75, 0.6, MV_INK.glass); b.aux.set(0, 0, -1); b.cone(lx, 5.25, lz, 0.6, 0.4, MV_INK.iron, 4, 0, Math.PI / 4);
  }
  // The cut ends show the thickness of the road and its stone.
  for (const x of open) { const k = x === x0 ? -1 : 1; b.boxFaces(k > 0 ? 1 : 2, x - k * 0.5, crown / 2 - 0.1, 0, 1, -crown - 0.2, H * 2, I.cut); }
}
const bridgeLamp = (bay: number): [number, number] => [bay + BRIDGE_BAY / 2 + 4, (Math.round((bay - BRIDGE_AT.join1) / BRIDGE_BAY) % 2 ? 1 : -1) * (BRIDGE_HALF - 0.75)];
const bridgePools = (x0: number, x1: number) => Array.from({ length: (x1 - x0) / BRIDGE_BAY }, (_, i) => { const [x, z] = bridgeLamp(x0 + i * BRIDGE_BAY); return [x, 0.17, z * 0.55, 4.4]; });

// ---- The gatehouses ----
const GATE = { deep: 2.5, half: 9.6, open: 4.42, spring: 2.6, top: 13 };   // m: half its depth and half its width, half the archway's width and the height it is round from, and its walls' height
// A gatehouse across the street at x, where the high ground ends. The road runs through its archway, and it hides what lies beyond until one is through.
function bridgeGate(b: Batch, x: number) {
  const { deep: D, half: W, open: R, spring, top } = GATE, I = BRIDGE_INK, n = 16;
  for (const k of [-1, 1]) {
    b.span(x - D, -6, Math.min(k * R, k * W), x + D, top, Math.max(k * R, k * W), I.stone); b.span(x - D - 0.2, 0, Math.min(k * R, k * W), x + D + 0.2, 0.9, Math.max(k * R, k * W), I.band);
    for (const e of [-1, 1]) { b.span(x + e * D - 0.3, 0, Math.min(k * (W - 1.6), k * W), x + e * D + 0.3, top, Math.max(k * (W - 1.6), k * W), I.band); b.box(x + e * (D + 0.02), 9.2, k * 6.2, 0.1, 2.4, 1.1, 0x2f343a); b.box(x + e * (D + 0.06), 7.85, k * 6.2, 0.3, 0.25, 1.6, I.cap); }
  }
  // The wall over the archway, its ring of voussoirs and its underside.
  for (let i = 0; i < n; i++) {
    const at = (j: number, r: number) => [spring + Math.sin(j / n * Math.PI) * r, -Math.cos(j / n * Math.PI) * r] as const, [ya, za] = at(i, R), [yc, zc] = at(i + 1, R), [yp, zp] = at(i, R + 0.7), [yq, zq] = at(i + 1, R + 0.7);
    for (const e of [-1, 1]) {
      const f = x + e * D, g = f + e * 0.14, out: [number, number, number] = [e, 0, 0], ink = i % 2 ? I.cap : I.band;
      b.tri(f, ya, za, f, yc, zc, f, top, zc, I.stone, out); b.tri(f, ya, za, f, top, zc, f, top, za, I.stone, out);
      b.tri(g, ya, za, g, yc, zc, g, yq, zq, ink, out); b.tri(g, ya, za, g, yq, zq, g, yp, zp, ink, out);
    }
    const down: [number, number, number] = [0, -Math.sin((i + 0.5) / n * Math.PI), Math.cos((i + 0.5) / n * Math.PI)];
    b.tri(x - D - 0.14, ya, za, x + D + 0.14, ya, za, x + D + 0.14, yc, zc, I.dark, down); b.tri(x - D - 0.14, ya, za, x + D + 0.14, yc, zc, x - D - 0.14, yc, zc, I.dark, down);
  }
  b.box(x, top + 0.2, 0, D * 2 + 1, 0.4, W * 2 + 0.6, I.cap); b.box(x, 8.3, 0, D * 2 + 0.3, 0.3, W * 2 + 0.2, I.cap);
  for (const e of [-1, 1]) { b.box(x + e * (D + 0.02), 10.6, 0, 0.12, 2.2, 1.2, 0x2f343a); b.box(x + e * (D + 0.06), 9.35, 0, 0.3, 0.25, 1.8, I.cap); }
  // Its hipped roof of lead.
  const y0 = top + 0.4, y1 = top + 3.6, X = D + 0.4, Z = W + 0.2, r = Z - 3.4, ink = mvLevel(I.lead);
  for (const e of [-1, 1]) { b.tri(x + e * X, y0, -Z, x + e * X, y0, Z, x, y1, r, ink, [e, 1, 0]); b.tri(x + e * X, y0, -Z, x, y1, r, x, y1, -r, ink, [e, 1, 0]); b.tri(x - X, y0, e * Z, x + X, y0, e * Z, x, y1, e * r, ink, [0, 1, e]); }
}
// The street narrows on to the viaduct: its pavements widen to the archway over the last metres before the gatehouse. `e` is the way along x to the gatehouse.
function bridgeNeck(S: MvSet, x: number, e: number) {
  const L = 24, n = 14, G = CURB_H, y = G + 0.008, wide = (u: number) => mvMix(6, 3.2, mvEase(u)), flag = MV_INK.flag, kerb = MV_INK.kerb;
  for (let i = 0; i < n; i++) for (const k of [-1, 1]) {
    const a = x - e * (GATE.deep + L * (1 - i / n)), c = x - e * (GATE.deep + L * (1 - (i + 1) / n)), za = k * wide(i / n), zc = k * wide((i + 1) / n);
    // (A face is drawn the way round that has it look up, or towards the road.)
    const four = (P: number[][], stones: boolean) => { const Q = e * k > 0 ? [...P].reverse() : P; S.ground.poly(Q, stones ? Q.map(([px, , pz]) => [px, pz]) : null, stones ? flag : kerb, stones ? SURREAL_FLAGS_LAID : -1); };
    four([[a, y, za], [c, y, zc], [c, y, k * 6.32], [a, y, k * 6.32]], true); four([[a, y + 0.004, za], [c, y + 0.004, zc], [c, y + 0.004, zc + k * 0.3], [a, y + 0.004, za + k * 0.3]], false); four([[a, 0, za], [c, 0, zc], [c, y + 0.004, zc], [a, y + 0.004, za]], false);
  }
  for (const k of [-1, 1]) S.solid.span(x - GATE.deep - 0.02, -0.3, Math.min(k * 3.2, k * 4.6), x + GATE.deep + 0.02, 0.14, Math.max(k * 3.2, k * 4.6), flag);
  S.solid.boxTop(x, -0.05, 0, GATE.deep * 2, 0.1, 6.4, MV_INK.road);
}

// ---- The town below ----
const LOWER = { x0: -158, x1: 502, park: [-92, 22], deep: 4 };   // the strip of park that the viaduct stands in (z), and how many streets lie on either side
// The lower town, its ground at y = 0. It stands on the far side of x = `from` alone.
function* bridgeLowerTown(chunks: Map<string, Batch>, g: Batch, seed: number, from: number): Generator<void, void, void> {
  const { x0, x1, park, deep } = LOWER, at = (x: number, z: number) => { const k = `${Math.floor(x / 130)},${z > 0}`; let b = chunks.get(k); if (!b) chunks.set(k, b = new Batch()); return b; };
  mvFlat(g, -900, -900, 1200, 900, -0.1, mvLevel(MV_INK.lot), 70); mvFlat(g, x0 - 60, park[0] + 6, x1 + 60, park[1] - 6, 0.02, mvLevel(MV_INK.grass));
  // A street runs along x wherever two rows face each other, and a cross street every 74 m.
  const kinds = ["lowhouse", "plainterrace", "crowstepgable", "leadmansard", "plainterrace"], walls = "rwupborwpu", flag = MV_INK.flag, road = MV_INK.road; let n = seed * 7;
  const street = (z: number) => { mvFlat(g, x0 - 60, z - 7, x1 + 60, z + 7, 0.03, flag); mvFlat(g, x0 - 60, z - 4.5, x1 + 60, z + 4.5, 0.09, road); };
  for (const s of [-1, 1]) {
    const edge = s < 0 ? park[0] : park[1]; street(edge - s);
    for (let q = 0; q < deep; q++) {
      const a = edge + s * (6.5 + q * 46), c = a + s * 31; street(c + s * 7.4);
      for (let x = x0; x < x1; x += 74) {
        for (let i = 0; i < 9; i++) {
          const X = x + 3.4 + i * 6.7, ends: ["gap" | "party", "gap" | "party"] = [i ? "party" : "gap", i < 8 ? "party" : "gap"]; if (X < from) continue;
          const wall = () => walls[Math.floor(hash2(++n, 7) * 10)], floors = () => hash2(++n, 9) < 0.35 ? 3 : 2;
          if (q === 3) { mvFarHouse(g, X, 0, a + s * 4.8, wall(), floors(), 6.66, false, n); continue; }
          mvHouse(at(X, s), [q > 1 ? "backrow" : kinds[Math.floor(hash2(n, 3) * 5)], wall(), floors(), 6.66], X, a, 0, -s, n, ends);
          if (q === 2) mvFarHouse(g, X, 0, c - s * 4.8, wall(), floors(), 6.66, false, n); else mvHouse(at(X, s), ["backrow", wall(), floors(), 6.66], X, c, 0, s, n, ends);
        }
        yield;
      }
    }
  }
  for (let x = x0 - 7; x < x1; x += 74) for (const [p, q] of [[-210, park[0]], [park[1], 222]]) { mvFlat(g, x - 6.4, p, x + 6.4, q, 0.05, flag); mvFlat(g, x - 4, p, x + 4, q, 0.1, road); }
  for (let i = 0; i < 150; i++) { const x = x0 + (i + hash2(i, 2) * 0.6) * 4.4, z = [-13, 13, -34, -84, -80, -26][i % 6] + (hash2(i, 5) - 0.5) * 7; if (x > from) mvTree(g, x, 0, z, 7 + 3 * hash2(i, 4), 0.35, 7); }
  // The park's paths run along it and across it.
  for (const z of [-84, 10]) mvFlat(g, x0 - 60, z - 1.2, x1 + 60, z + 1.2, 0.05, flag);
  for (let x = x0 + 30; x < x1; x += 74) for (let i = 0; i < 16; i++) g.boxR(x + 10 * Math.sin(i / 16 * Math.PI * 2), 0.04, -81 + i * 5.9, 2.4, 0.06, 6.6, flag, 0, Math.atan2(10 * Math.PI * 2 / 16 * Math.cos((i + 0.5) / 16 * Math.PI * 2), 5.9), 0);
}

// ---- The high ground at the far end ----
function* bridgeFarBank(S: MvSet, seed: number): Generator<void, void, void> {
  const { gate1: X, end } = BRIDGE_AT, I = BRIDGE_INK, W = 480, NEAR = 100, b = S.solid;
  yield* mvStreet(S, X + GATE.deep, end - MARVEL_MOUTH, seed, { ends: ["gap", "street"], back: true, lots: NEAR, plant: [X + 20, end - MARVEL_MOUTH] });
  // The retaining wall, with a buttress every 12 m and a parapet, and a walk along its top in front of the houses that look over the valley. (It is in short pieces, because its haze is reckoned at its corners. They have no ends, which would show as dots along the joints.)
  for (let z = -W; z < W; z += 12) {
    const top = Math.abs(z + 6) > 10 ? 0 : -0.4; b.boxFaces(6, X + 1, (top - 24) / 2, z + 6, 2, top + 24, 12, I.stone); b.boxFaces(2, X + 1, -42, z + 6, 2, 36, 12, I.stone); b.span(X - 0.4, -0.6, z, X, -0.2, z + 12, I.cap);
    if (Math.abs(z + 6) < 10) b.span(X, -0.4, z < 0 ? z : 4.6, X + 2, 0, z < 0 ? -4.6 : z + 12, I.stone); else { b.span(X - 0.2, 0, z, X + 0.5, 1.1, z + 12, I.stone); b.span(X - 0.9, -24, z + 5.2, X, -1.2, z + 6.8, I.band); b.span(X - 0.9, -60, z + 5.2, X, -24, z + 6.8, I.band); }
  }
  for (const s of [-1, 1]) {
    mvFlat(b, X, Math.min(s * NEAR, s * W), X + 160, Math.max(s * NEAR, s * W), LOT_TOP, mvLevel(MV_INK.lot));
    for (let i = 0; i < 60; i++) {
      const z = s * (32 + i * 6.6), wall = "rwupborw"[Math.floor(hash2(i, s + 3, seed) * 8)], floors = hash2(i, s + 7, seed) < 0.5 ? 2 : 3, pick = seed * 41 + i * 2 + s;
      if (i < 9) mvHouse(S.facade, ["backrow", wall, floors, 6.58], X + 7, z, -1, 0, pick, ["party", "party"]); else mvFarHouse(b, X + 11.8, LOT_TOP, z, wall, floors, 6.58, true, pick);
      if (i % 2) mvFarHouse(b, X + 46 + 6 * hash2(i, 5), LOT_TOP, z + 3, wall, 3, 13, true, pick + 1);
    }
  }
  bridgeGate(b, X); bridgeNeck(S, X, -1);
}

// ---- The camera ----
// The camera's places by the clock of the crossing, which is 2.3 s when the truck's middle is on the first join. The eye and the point it looks at are from the truck's
// middle along x, and from the road and the street's middle in y and z. It goes through the first gatehouse behind the truck, rises behind it over the valley, swings up and out until the
// pieces lie side by side below, comes down in a swoop to where the second join closes, and in behind the truck to follow it through the second gatehouse.
const BRIDGE_BEHIND = { off: [-24, 13, -1.8], at: [20, -6, -1.2], fov: 48 } as const, BRIDGE_LOW = { off: [-17, 3.7, 0], at: [14, 0.6, 0.4], fov: 48 } as const;
const BRIDGE_CLOCK = BRIDGE_T1 - 2.3, BRIDGE_JOIN2 = BRIDGE_T2 - BRIDGE_CLOCK;
const BRIDGE_MOVE: readonly MvKey[] = [
  { t: -9, ...BRIDGE_LOW }, { t: -2.9, ...BRIDGE_LOW }, { t: 0, ...BRIDGE_BEHIND }, { t: 2.7, ...BRIDGE_BEHIND },
  { t: 4.6, off: [-24, 29, 12], at: [3, -3, 0], fov: 45 }, { t: 6.5, off: [-3, 40, 18], at: [4, -3, -4], fov: 45 }, { t: BRIDGE_JOIN2, off: [-8, 14, 30], at: [4, -3, 0], fov: 42 }, { t: 10.6, off: [-16, 14, 22], at: [7, -3, 0], fov: 44 },
  { t: 12.8, ...BRIDGE_BEHIND }, { t: 15.6, ...BRIDGE_BEHIND }, { t: 18.6, ...BRIDGE_LOW }, { t: 30, ...BRIDGE_LOW },
];
const BRIDGE_MID = 1.68;   // m: from the truck's rear axle to its middle
// The camera's place, or the point it looks at, on the plain viaduct at `t` on the marvel's clock.
const bridgeKeyed = (t: number, what: "off" | "at", out: THREE.Vector3) => { mvKeyed(BRIDGE_MOVE, t - BRIDGE_CLOCK, what, out); out.x += bridgeAt(t) + BRIDGE_MID; return out; };
// Time that runs on up to 0 and then comes gently to rest.
const bridgeRest = (s: number) => s <= 0 ? s : 0.45 * Math.tanh(s / 0.45);

export const marvelBridge: MarvelMaker = function* (mats, seed) {
  const A = BRIDGE_AT, K = BRIDGE_K, root = new THREE.Group(), set = new THREE.Group(), shade = mvShadeMaterial(), pools = new MvPools(), v3 = () => new THREE.Vector3();
  const part = () => { const g = new THREE.Group(); set.add(g); return { g, inks: mvInks(mats) }; }, near = part(), middle = part(), far = part(), low = part(), parts = [near, middle, far];

  root.add(set);
  // The near street, its gatehouse and the first piece.
  const home = new MvSet(); yield* mvStreet(home, MARVEL_MOUTH, A.gate0 - GATE.deep, seed, { ends: ["street", "gap"], back: true, plant: [MARVEL_MOUTH, A.gate0 - 18] }); yield;
  bridgeGate(home.solid, A.gate0); bridgeNeck(home, A.gate0, 1); const street = yield* home.meshes(near.inks, shade); near.g.add(street); yield;
  const spans = [[A.gate0, A.join1, 200], [A.join1, A.join2, 52], [A.join2, A.gate1, 40]] as const, people = [[-22, 3.7, 0x2f333a], [14, -3.7, 0x5a4a3f], [31, 3.7, 0x2f333a], [33, 3.6, 0x494d3f], [76, -3.7, 0x2f333a], [104, 3.7, 0x3a3340]];
  for (let i = 0; i < 3; i++) {
    const [x0, x1, deep] = spans[i], b = new Batch(); bridgePiece(b, x0, x1, deep, i === 0 ? [x1] : i === 1 ? [x0, x1] : [x0]);
    for (const [dx, z, coat] of people) { const x = A.join1 + dx; if (x < x0 || x >= x1) continue; const one = new Batch(); mvPerson(one, coat); b.stamp(one.take(), x, 0.14, z, Math.PI / 2); }
    const m = b.build(parts[i].inks.solid)!; m.frustumCulled = false; parts[i].g.add(m); pools.add(parts[i].g, bridgePools(x0, x1)); yield;
  }
  // The last piece's near parapet once more, at the middle piece's scale. The truck comes on to the last piece at that scale and so in front of it, but has to be seen behind its parapet.
  const rail = new Batch(); bridgeParapet(rail, A.join2, 1, 12); const railing = rail.build(middle.inks.solid)!; middle.g.add(railing);
  // The far high ground, and the street beyond the marvel's end as it is seen while the town is hidden.
  const bank = new MvSet(); yield* bridgeFarBank(bank, seed + 11); far.g.add(yield* bank.meshes(far.inks, shade)); yield;
  const more = new MvSet(); yield* mvStreet(more, A.end + MARVEL_MOUTH, A.end + 70, seed + 23, { ends: ["street", "party"], lots: 170 }); for (const s of [-1, 1]) mvFlat(more.solid, A.end - MARVEL_MOUTH, Math.min(s * 6, s * 170), A.end + MARVEL_MOUTH, Math.max(s * 6, s * 170), 0, MV_INK.road); more.setts.push([A.end - MARVEL_MOUTH, -6, A.end + MARVEL_MOUTH, 6, 0]);
  const beyond = yield* more.meshes(far.inks, shade); far.g.add(beyond); yield;
  // The lower town.
  const chunks = new Map<string, Batch>(), floor = new Batch(); yield* bridgeLowerTown(chunks, floor, seed, A.gate0 + 8); low.g.add(floor.build(low.inks.solid)!); for (const b of chunks.values()) { const m = b.build(low.inks.facade); if (m) low.g.add(m); yield; }
  const thrown = new MvTruckShade(); set.add(thrown.mesh);
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadows = spans.map(() => { const m = new THREE.Mesh(flat, shade); m.renderOrder = 1; low.g.add(m); return m; });

  // Once the truck is over the second join the camera's own scale goes from the middle piece's to the last one's, so that it follows the truck at the truck's size there. Its path in the middle piece's scale is summed here in small steps.
  const left = BRIDGE_T1 + 0.55, over = BRIDGE_MOVED, ready = BRIDGE_T2 - 0.55, STEP = 0.02, trail: THREE.Vector3[] = [], scaleAt = (t: number) => mvMix(1, K[2], mvEase(t, over, over + 1.3));
  { const a = bridgeKeyed(over, "off", v3()), q = a.clone(), b = v3(); trail.push(q.clone()); for (let t = over; t < bridgeWay.secs + 3; t += STEP) { bridgeKeyed(t + STEP, "off", b); q.addScaledVector(a.sub(b), -scaleAt(t + STEP / 2)); a.copy(b); trail.push(q.clone()); } }
  const eye = v3(), plain = v3(), anchor = v3(), tmp = v3(), spot = v3();
  // Where the camera is in the middle piece's scale.
  const roam = (t: number, out: THREE.Vector3) => { if (t <= over) return bridgeKeyed(t, "off", out); const s = (t - over) / STEP, i = Math.min(trail.length - 2, Math.floor(s)); return out.copy(trail[i]).lerp(trail[i + 1], Math.min(1, s - i)); };
  // Whether the camera is so near the first gatehouse that nothing but the viaduct shows through its archway, and whether it is inside the second one.
  const gone = (t: number) => bridgeKeyed(t, "off", spot).x > A.gate0 - 12, arrived = (t: number) => bridgeKeyed(t, "off", spot).x > A.gate1;
  const back = (t: number) => t >= over ? -BRIDGE_EXTRA : 0;
  const weight = (t: number) => mvEase(t, 0, 2.4) * (1 - mvEase(t, BRIDGE_CLOCK + 20.8, BRIDGE_CLOCK + 24.4));
  // How many times as far off the haze is as in the town, for what is drawn plain, and the scale that it is counted in (1, or the last piece's until the set takes that scale).
  const clear = (t: number) => { const c = t - BRIDGE_CLOCK; return Math.exp(Math.log(BRIDGE_FOG) * mvEase(c, -4, -1.6) * (1 - mvEase(c, 17, 20.2))); }, counted = (t: number) => t >= over ? 1 : mvMix(1, K[2], mvEase(t - BRIDGE_CLOCK, -4, -1.6));

  return {
    way: bridgeWay, root,
    frame(t, truck, _eye, sky) {
      set.position.x = back(t); set.updateMatrixWorld(); bridgeKeyed(t, "off", plain); roam(t, eye);
      // The set's places are worked out in the middle piece's scale, and `whole` then scales them all about the camera.
      const last = t >= over, whole = last ? 1 / K[2] : 1, out = !gone(t), through = arrived(t), n = counted(t);
      const put = (p: { g: THREE.Group; inks: { haze: { value: number } } }, k: number, at: THREE.Vector3) => { p.g.scale.setScalar(k * whole); p.g.position.copy(at).sub(eye).multiplyScalar(whole).add(plain); p.inks.haze.value = k * whole / n; p.g.updateMatrixWorld(true); };
      // The first piece keeps to the camera until the truck has left it, and then stands.
      if (t < left) anchor.copy(eye); else bridgeKeyed(left + bridgeRest(t - left), "off", anchor);
      const k0 = t < left ? 1 : K[0]; put(near, k0, tmp.copy(anchor).multiplyScalar(1 - k0)); street.visible = t < left && plain.x < A.gate0 + GATE.deep + 1; near.g.visible = !last || t < over + 4;
      put(middle, 1, tmp.set(0, 0, 0)); railing.visible = t > ready && !last;
      // The last one keeps to the camera at first, goes to where it will be wanted, and stands until the truck is there.
      if (t < ready) { anchor.copy(plain).lerp(bridgeKeyed(ready - bridgeRest(ready - t), "off", spot), mvEase(t - BRIDGE_CLOCK, 2.75, 4.4)); tmp.copy(anchor).multiplyScalar(1 - K[2]); } else tmp.copy(eye).addScaledVector(plain, -K[2]);
      put(far, K[2], tmp); beyond.visible = !through;
      spans.forEach(([x0, x1], i) => {
        const p = parts[i].g, k = p.scale.x / whole, h = spot.copy(p.position).sub(plain).divideScalar(whole).add(eye), up = h.y + BRIDGE_DEEP, a = i ? x0 : A.gate0, m = shadows[i];   // (`h` is the piece's place in the middle piece's scale)
        m.scale.set((x1 - a) * k, 1, BRIDGE_HALF * 2 * k); m.position.set(h.x + k * (a + x1) / 2 + MV_CAST[0] * up, 0.17, h.z + MV_CAST[1] * up);
      });
      put(low, 1, tmp.set(0, -BRIDGE_DEEP, 0)); low.g.visible = !out && !through; middle.g.visible = !through;
      shade.opacity = mvMix(0.38, 0.1, sky.night) * (1 - 0.5 * Math.max(sky.wet, sky.snow)); pools.light(sky); thrown.put(truck, set.position.x, shade.opacity * weight(t));
    },
    town: (t) => { const past = arrived(t); return { shown: past || !gone(t), past }; },
    camera(t, look) {
      bridgeKeyed(t, "off", look.eye); bridgeKeyed(t, "at", look.aim); look.fov = mvThrough(BRIDGE_MOVE, t - BRIDGE_CLOCK, (k) => k.fov); look.fog = clear(t) * counted(t);
      look.eye.x += back(t); look.aim.x += back(t); mvSun(look, weight(t));
      return weight(t);
    },
    dispose() { mvDispose(root, [near.inks, middle.inks, far.inks, low.inks, shade, thrown.material, pools.material]); },
  };
};
