// Kneadham's builders (themebuild.ts ThemeBuild). Nearly all of the town is clay models (clay.ts) placed by its city file's
// `clay` recipes, and here are the drawer of those, the models that stand in for the shared pieces, and the materials that
// give what the shared builders still draw the clay finish.
import * as THREE from "three@0.187.0";
import { applyLampLight } from "../atmosphere.ts";
import type { CargoBuild } from "../cargomodels.ts";
import { PUTTY_CARGO } from "../cargo.ts";
import { PK } from "../cityprobes.ts";
import { applyClay, CLAY_M, clayFacts, placeClay, stampClay } from "../clay.ts";
import type { Recipe } from "../contents.ts";
import { applyCutaway, applyDriverSpot } from "../cutaway.ts";
import { DC, pavementObstacle } from "../decor.ts";
import type { FurniturePiece } from "../decor.ts";
import type { Batch } from "../geom.ts";
import { applyExactFog } from "../engine.ts";
import { BLOCK, CURB_H, KERB } from "../grid.ts";
import { inPoly } from "../citygraph.ts";
import type { CBlock } from "../citygraph.ts";
import type { CityPlan } from "../cityplan.ts";
import { shade } from "../colour.ts";
import { RIVER_BLUE } from "../falls.ts";
import { slab } from "../shapes.ts";
import { solidMass } from "../placed.ts";
import type { SignalCtx, ThemeBuild } from "../themebuild.ts";

// ---- the materials ---------------------------------------------------------------------------------
let ptyMade: { ground: THREE.Material; solid: THREE.Material; clay: THREE.Material } | null = null;
export function puttyMaterials() {
  if (ptyMade) return ptyMade;
  const lambert = () => new THREE.MeshLambertMaterial({ vertexColors: true }), clay = lambert(), solid = lambert(), ground = lambert();
  for (const m of [solid, clay]) { applyCutaway(m); applyDriverSpot(m); }
  for (const m of [solid, clay, ground]) { applyClay(m, m === clay, false, m !== ground); applyLampLight(m); applyExactFog(m); }
  return ptyMade = { ground, solid, clay };
}

// ---- the pieces ------------------------------------------------------------------------------------
const ptyLamp = (x: number, z: number, hx: number, hz: number, y: number) => {
  const l = Math.hypot(hx - x, hz - z) || 1, ux = (hx - x) / l, uz = (hz - z) / l;
  placeClay("lamp", x, y, z, Math.atan2(-uz, ux), 1);
  DC.lampSites.push(x + ux * 1.7, y + 6.1, z + uz * 1.7);
};
// Which of the trees stands somewhere, and how it is this season: in blossom, turned, bare or under snow.
function ptyTree(x: number, y: number, z: number, h: number) {
  const n = Math.floor(Math.abs(x * 3.1 + z * 1.7)), K = DC.plan.climate;
  placeClay(puttyTree(n, K), x, y, z, x * 1.3 + z, Math.min(1.15, Math.max(0.55, h / 9.5)), K?.snowCover || K?.season === "autumn" ? 0 : ((n % 5) - 2) * 0.06);
}
export function puttyTree(n: number, K: { snowCover: boolean; season: string } | null | undefined) {
  const round = n % 3 > 0, snow = !!K?.snowCover, s = K?.season;
  return snow ? (round ? "treeRoundSnow" : "treeSwirlSnow") : s === "winter" && n % 5 < 3 ? "treeBare" : s === "autumn" ? (round ? "treeRoundAutumn" : "treeSwirlAutumn") : s === "spring" && n % 5 < 2 ? "treeBlossom" : round ? "treeRound" : "treeSwirl";
}
// A model standing `d` m in from the kerb with its front to the street, or to the pavement (`back`).
const ptyPiece = (name: string, d: number, back = false): FurniturePiece => (_s, x, z, ix, iz, y0) => placeClay(name, x + ix * d, y0, z + iz * d, Math.atan2(back ? ix : -ix, back ? iz : -iz));

// A wavering string of clay on the road, along `axis` from p0 to p1 at `c` across it.
function ptyString(g: Batch, axis: 0 | 1, p0: number, p1: number, c: number, y: number, color: number, half = 0.13) {
  const n = Math.max(1, Math.round((p1 - p0) / 1.6)), at = (i: number, s: number): [number, number] => { const p = p0 + ((p1 - p0) * i) / n, q = c + s * half * (1 + 0.25 * Math.sin(p * 2.3)) + 0.13 * Math.sin(p * 0.9) + 0.06 * Math.sin(p * 2.1); return axis === 0 ? [p, q] : [q, p]; };
  for (let i = 0; i < n; i++) slab(g, [at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1)], y, y, color);
}
const ptyDisc = (g: Batch, x: number, z: number, y: number, r: number, color: number) => slab(g, Array.from({ length: 7 }, (_, i): [number, number] => [x + r * Math.cos(i * 0.8976), z + r * Math.sin(i * 0.8976)]), y, y, color);

// The colours that the slip carries down: each is a ribbon that wanders from one end of a river's block to the other. Each
// piece is drawn by the tile that its middle is in.
const PTY_SWIRLS = [0xf2694f, 0x62bfe8, 0xf5b01a, 0x7a4cc0, 0x12a08f, 0xf4759b];
function ptySwirls(g: Batch, plan: CityPlan, blk: CBlock, ox: number, oz: number, y: number) {
  const G = plan.graph, P = blk.poly, n = P.length;
  // The water runs in and out by the sides with no bank: under a bridge, or at the edge of the town.
  const open = P.flatMap(([ax, az], i) => {
    const [bx, bz] = P[(i + 1) % n], mx = (ax + bx) / 2, mz = (az + bz) / 2, l = Math.hypot(mx - blk.cx, mz - blk.cz), B = G.blockAt(mx + ((mx - blk.cx) / l) * 24, mz + ((mz - blk.cz) / l) * 24);
    return B && !B.water ? [] : [{ x: mx, z: mz, half: Math.hypot(bx - ax, bz - az) / 2 }];
  });
  let ends: typeof open = [], far = 0;
  for (const p of open) for (const q of open) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d > far) { far = d; ends = p.z + p.x * 0.3 < q.z + q.x * 0.3 ? [p, q] : [q, p]; } }
  if (ends.length < 2) return;
  const [a, b] = ends, dx = (b.x - a.x) / far, dz = (b.z - a.z) / far, m = Math.ceil(far / 3.5);
  PTY_SWIRLS.forEach((c, j) => {
    const at = (i: number, s: number): [number, number] => {
      const t = i / m, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, p = z * 0.055 + x * 0.04, half = (a.half + (b.half - a.half) * t) * 0.86;
      const o = half * Math.max(-0.9, Math.min(0.9, (j - 2.5) * 0.33 + 0.26 * Math.sin(p * 1.7 + j * 2.1) + 0.1 * Math.sin(p * 4.3 + j))) + s * (0.75 + 0.6 * Math.sin(p * 2.6 + j * 1.3));
      return [x - dz * o, z + dx * o];
    };
    for (let i = 0; i < m; i++) {
      const q = [at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1)], mx = (q[0][0] + q[2][0]) / 2 - ox, mz = (q[0][1] + q[2][1]) / 2 - oz;
      if (mx >= 0 && mx < BLOCK && mz >= 0 && mz < BLOCK && q.every(([x, z]) => inPoly(P, x, z))) slab(g, q.map(([x, z]): [number, number] => [x - ox, z - oz]), y + 0.03 + j * 0.012, y + 0.03 + j * 0.012, c);
    }
  });
}

// A signal: a fat post with a thumbed top, its head a lump with three round lamps pressed into it, and the cross street's name
// on a slab at its side.
const PTY_LUMP: readonly (readonly [number, number])[] = [[0.6, 0], [0.96, 0.08], [1, 0.3], [0.94, 0.7], [0.96, 0.92], [0.5, 1], [0, 1.02]];
function ptySignal({ solid: s, lamps, px, pz, fx, fz, ax, az, tag, colors, cross, plates }: SignalCtx) {
  const h = Math.atan2(-fz, fx), arm = Math.atan2(-az, ax), was = s.soft;
  s.lathe("puttyPost", [[1, 0], [0.92, 0.04], [0.5, 0.1], [0.46, 0.5], [0.52, 1]], px, 0.1, pz, 0.4, 3.3, 0x85358f, 8);
  s.lathe("puttyHead", PTY_LUMP, px, 3.3, pz, 0.46, 2.0, 0xf5b01a, 9); s.ico(px, 5.42, pz, 0.24, 0xe23a26);
  s.soft = true;
  for (const k of [0, 1, 2] as const) {
    s.box(px - fx * 0.44, 5.0 - k * 0.55, pz - fz * 0.44, 0.22, 0.12, 0.56, 0x2c2440, h);   // (its peak)
    tag(k); lamps.ico(px - fx * 0.42, 4.78 - k * 0.55, pz - fz * 0.42, 0.21, colors[k]);
  }
  lamps.aux.set(0, 0, -1);
  if (cross && plates) {
    const x = px + ax * 1.6, z = pz + az * 1.6;
    s.box(x, 3.9, z, 2.5, 0.56, 0.16, 0x2b5fd0, arm);
    plates.put(cross.toUpperCase(), x - fx * 0.1, 3.9, z - fz * 0.1, 2.1, 0.3, Math.atan2(-fx, -fz));
  }
  s.soft = was;
}
// The shared builders' greys in the town's colours. The bridges are baked, and blue with it.
const PTY_STONE = 0x9c968a;
export const PTY_TONES = new Map([
  [PTY_STONE, 0x2b5fd0], [shade(PTY_STONE, 1.08), 0x62bfe8], [shade(PTY_STONE, 0.8), 0x2349a4], [0x2b2e33, 0xe23a26],
  [RIVER_BLUE, 0xecd6b0], [0x8f8a7e, 0xb8683c], [0x9a978e, 0xe2ae72], [0x6f7276, 0x2b5fd0], [0x3a3b3f, 0x574a63], [0x34353a, 0x574a63], [0x7a776c, 0xe0b583], [0x8a867c, 0xd29a68], [0x8d9296, 0x2c2440],
  [0xb5b2a8, 0xfff0d0], [0x8d8a82, 0xe2ae72], [0x5f8f4a, 0x58b030], [0x8f8b80, 0xd29a68], [0xe8e8e0, 0xfff0d0], [0xf2c200, 0xf5b01a],
]);

export const PUTTY_BUILD: ThemeBuild = {
  tones: PTY_TONES,
  street: { asphalt: 0x574a63, sidewalk: 0xe0b583, curb: 0xf3dcb0, white: 0xfff0d0, yellow: 0xf5b01a, pavers: 0xd29a68, plaza: 0xe9a24a, grass: 0x58b030, parkGrass: 0x58b030, concrete: 0xd29a68, path: 0xf3dcb0, pole: 0x2c2440, trunk: 0x6a3520, metal: 0x85358f },
  paving: { road: -1, walk: -1, own: true },
  chunkMaterials: (lamp) => ({ ...puttyMaterials(), lamp }),
  lampReach: 1.7,
  tree(_s, x, y, z, h) { pavementObstacle(x, z, 0.4, PK.tree); ptyTree(x, y, z, h); },
  pit(g, x, z) { g.cyl(x, CURB_H + 0.02, z, 0.75, 0.04, 0x6a3520, 9); },
  lamp(_s, px, pz, hx, hz) { ptyLamp(px, pz, hx, hz, 0.1); },
  medianLamp(_s, px, pz, axis) { ptyLamp(px, pz, axis === 0 ? px : px + 1, axis === 0 ? pz + 1 : pz, CURB_H); },
  medianShrub(_s, x, z, k) { placeClay(k % 2 ? "planter" : "treeSwirl", x, CURB_H, z, k, k % 2 ? 1 : 0.4); },
  parapetLamp(_s, x, z, hx, hz) { ptyLamp(x, z, hx, hz, CURB_H + 1.07); },
  plazaPiece(_s, cx, y, cz, R) { placeClay("fountain", cx, y, cz, 0, Math.min(1.6, R / 3)); },
  plazaBench(_s, bx, bz, ux, uz, y) { placeClay("bench", bx, y, bz, Math.atan2(-ux, -uz)); },
  plazaLamp(_s, x, z, cx, cz, _r, y) { ptyLamp(x, z, cx, cz, y); },
  furniture: {
    [PK.hydrant]: ptyPiece("hydrant", 0.6), [PK.trash]: ptyPiece("bin", 0.6), [PK.bench]: ptyPiece("bench", 0.8, true), [PK.mailbox]: ptyPiece("mailbox", 0.6),
    [PK.news]: ptyPiece("newsBox", 0.7, true), [PK.meter]: ptyPiece("parkMeter", 0.45), [PK.shelter]: ptyPiece("shelter", 1.1), [PK.rack]: ptyPiece("bikeRack", 0.8),
  },
  water: ptySwirls,
  boat: (x, y, z, yaw, small) => placeClay(small ? "pinchBoat" : "slipBarge", x, y, z, yaw, 1),
  signal: ptySignal, lampTall: 0.42,   // (ptySignal's lamps)
  // The road's lines are strings of clay, rolled out and laid down by hand, and a crossing is three rows of flattened balls.
  centreLine({ g, axis, a0, a1, cl, M }) { ptyString(g, axis, a0 + 4, a1 - 4, cl, M, 0xf5b01a); },
  crossings({ g, axis, a0, a1, M, oneway, fwdLo, fwdHi, backLo, backHi }) {
    const across = axis === 0 ? 1 : 0;
    ptyString(g, across, fwdLo + 0.3, fwdHi - 0.3, a1 - 4.3, M, 0xfff0d0, 0.17); if (!oneway) ptyString(g, across, backLo + 0.3, backHi - 0.3, a0 + 4.3, M, 0xfff0d0, 0.17);
    for (const c of [a0 + 0.8, a1 - 2.8]) for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) {
      const al = c + i + 0.07 * Math.sin(j * 5 + i * 3 + c), ac = KERB + 0.95 + j * 1.26 + 0.09 * Math.sin(j * 7 + i * 4);
      ptyDisc(g, axis === 0 ? al : ac, axis === 0 ? ac : al, M, 0.36 + 0.05 * Math.sin(j * 3 + i * 11), 0xfff0d0);
    }
  },
  stopSign(_s, px, pz, ux, uz) { placeClay("stopSign", px, CURB_H, pz, Math.atan2(ux, uz)); },
  // (A model has its own front door, and the one the crew opens is drawn over it as it opens: dockfx.ts.)
  kerbDoor: () => true,
  draws: {
    // A clay model, `size` a number or one for each of its axes, and what its walls surely hide.
    clay(R: Recipe) {
      const { x, z, rot } = R as unknown as { x: number; z: number; rot: number }, name = R.name as string, size = (R.size ?? 1) as number | [number, number, number], y = CURB_H + ((R.y as number) ?? 0), body = clayFacts(name).body;
      placeClay(name, x, y, z, rot, size, (R.hue as number) ?? 0);
      if (!body) return;
      const [sx, sy, sz] = typeof size === "number" ? [size, size, size] : size, w = (body[0] / 2) * CLAY_M * sx, d = (body[2] / 2) * CLAY_M * sz, c = Math.cos(rot), s = Math.sin(rot);
      solidMass([[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [x + c * u + s * v, z - s * u + c * v]), 0, y + body[1] * CLAY_M * sy);
    },
    // A park, over its block's ground `pts`: a print of the Thumb's, a pit with slip standing in it, or beds in rows.
    ptyPark(R: Recipe, g: Batch) {
      const pts = R.pts as [number, number][], n = 28, cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      // How far the ground reaches each way from the middle.
      const reach = Array.from({ length: n }, (_, i) => {
        const dx = Math.cos((i / n) * Math.PI * 2), dz = Math.sin((i / n) * Math.PI * 2); let far = Infinity;
        pts.forEach(([ax, az], k) => { const [bx, bz] = pts[(k + 1) % pts.length], ex = bx - ax, ez = bz - az, d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) return; const t = ((ax - cx) * ez - (az - cz) * ex) / d, u = ((ax - cx) * dz - (az - cz) * dx) / d; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) far = Math.min(far, t); });
        return far;
      }), least = Math.min(...reach);
      const ring = (k: number, round: number, slip = 0): [number, number][] => reach.map((r, i) => { const a = (i / n) * Math.PI * 2, d = k * (r + (least * 1.05 - r) * round) * (1 + 0.05 * Math.sin(a * 3 + k * 5)); return [cx + Math.cos(a) * d + slip * least, cz + Math.sin(a) * d]; });
      const y = CURB_H + 0.02;
      if (R.kind === "print") [0.9, 0.79, 0.68, 0.57, 0.46, 0.35, 0.24, 0.13].forEach((k, i) => slab(g, ring(k, Math.min(1, 0.4 + i * 0.2), 0.1 * (1 - k)), y, y + 0.05 + i * 0.05, i % 2 ? 0x58b030 : 0x86cc3c));
      else if (R.kind === "pit") [[0.74, 0xd29a68, 0.3], [0.68, 0xe2ae72, 0.55], [0.6, 0xfff0d0, 0.57]].forEach(([k, c, h]) => slab(g, ring(k, 0.8), y, y + h, c));
      else {
        for (let i = -2; i <= 2; i++) {
          const z = i * least * 0.27, w = Math.sqrt(Math.max(0, 0.62 - (z / least) ** 2)) * least;
          for (const [d, h, c] of [[least * 0.095, 0.3, 0x8a5230], [least * 0.045, 0.62, [0xe23a26, 0xf5b01a, 0x7a4cc0, 0xf4759b, 0xf47a1c][i + 2]]]) slab(g, [[cx - w, cz + z - d], [cx + w, cz + z - d], [cx + w, cz + z + d], [cx - w, cz + z + d]], y, y + h, c);
        }
      }
    },
    conifer(R) { ptyTree(R.x as number, CURB_H, R.z as number, R.h as number); },
    landTree(R) { ptyTree(R.x as number, 0, R.z as number, 8); },
  },
};

// ---- the goods -------------------------------------------------------------------------------------
// Each of cargo.ts PUTTY_CARGO is the model that is named after it.
const PTY_GOODS_MODEL: Record<string, string> = { clayLoaves: "loaves", plasterMoulds: "moulds", biscuitCutters: "cutters", mouldedHats: "hats" };
let ptyGoods: Record<string, CargoBuild> | null = null;
export function puttyGoods(id: string): CargoBuild | undefined {
  ptyGoods ??= Object.fromEntries([...PUTTY_CARGO].map((g) => [g, { build: (b, x, y, z) => stampClay(b, `goods-${PTY_GOODS_MODEL[g] ?? g}`, x, y, z) } satisfies CargoBuild]));
  return ptyGoods[id];
}
