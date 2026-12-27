// The viewer's subject for buildings on street fronts (src/streetbuild.ts): a row of them, side by side, as
// a block's side has them, with a pavement and a road in front.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { BUILDING_TYPES } from "../../src/streetbuild.ts";
import type { Building, Flank } from "../../src/streetbuild.ts";
import { rkhHouse, RKH_KINDS } from "../../src/streetrockhill.ts";
import { svlHouse, SVL_KINDS } from "../../src/streetsilverhill.ts";
import { yclHouse, YCL_KINDS } from "../../src/streetclayhill.ts";
import { sdlHouse, SDL_KINDS } from "../../src/streetspindlehill.ts";
import { cblHouse, CBL_KINDS } from "../../src/streetcablehill.ts";
import { whlHouse, WHL_KINDS } from "../../src/streetwhitehill.ts";
import { wllHouse, WLL_KINDS } from "../../src/streetwillowhill.ts";
import { ldlHouse, LDL_KINDS } from "../../src/streetloghill.ts";
import { lglHouse, LGL_KINDS } from "../../src/streetalpinehill.ts";
import { fylHouse, FYL_KINDS } from "../../src/streetferryhill.ts";
import { entryFits, entryOf } from "../../src/streetdoors.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import { CURB_H } from "../../src/grid.ts";
import { rvyHouse } from "../../src/streetravenwynd.ts";
import { RVN_INKS } from "../../src/streetraven.ts";
import { num } from "./subject.ts";
import type { Subject } from "./subject.ts";

const VT_WALLS: Record<string, number[]> = {
  wood: [0xe9e2d0, 0x8fa9b5, 0xb7c2a0, 0x6d7f8c, 0xd8b98a, 0xc98f7a], shingle: [0x7c6650, 0x8a7a66], stucco: [0xeadfca, 0xe3c7a0, 0xd9d4c8, 0xc9a48c, 0xb9c7bd],
  brick: [0x8f4a3a, 0xa8674a, 0x7a4638, 0xb99a74], stone: [0xcfc6b2, 0xb8b0a0], concrete: [0xb5b2aa, 0x9d9c96], metal: [0x5b6670, 0x3f4549], glass: [0x6f8796, 0x55707e], tile: [0x2f6f6a, 0xd9cfae, 0x31456b],
};
// (Futura's own colours, with style=fair: its walls by the type's years, and an accent from each side of its Colour Wheel.)
const VT_FAIR = { wall: [0xf8f6f0, 0xf4f1e8, 0xe6ecef], plaster: [0xe0705a, 0x3f8fa8, 0xe8b04a, 0x5a9a78, 0xc85a78, 0x4a6aa0, 0xe89a70], steel: [0xbfe0cc, 0xf2e4a4, 0xb8d4e6, 0xe8ecec], accent: [0xe0a92e, 0xf0785a, 0x4fbfc0, 0x3f7fb8] };
const vtAt = (v: [number, number], k: number) => v[0] + (v[1] - v[0]) * k;
const VT_X = 9;   // the frame's x at a = 0 (shapes.ts FRONT_NODE)
export const SUBJECTS_STREET: Record<string, Subject> = {
  bldgs: {
    about: "a row of buildings on a street front: style=<city style> types=<type>,<type> n=<how many of each> seed= shop=<n> done=<change>,<change> corner=1 entry=<kind>:<look>:<steps>:<depth>|auto (the type's own, in turn) at=<the door, 0 to 1 across>; cam=front, street, close, above or corner",
    make(ctx, p) {
      setCityStyle(STYLES[(p.style ?? "coastal") as keyof typeof STYLES], null);
      const g = new Batch(), s = new Batch(), n = num(p, "n", 3), seed = num(p, "seed", 1), corner = p.corner === "1", types = (p.types ?? Object.keys(BUILDING_TYPES).join(",")).split(",");
      let a = 0, high = 0;
      const list = types.flatMap((t) => Array.from({ length: n }, (_, i) => [t, i] as const));
      list.forEach(([type, i], k) => {
        const T = BUILDING_TYPES[type]; if (!T) throw new Error(`view: no building type ${type}; they are: ${Object.keys(BUILDING_TYPES).join(", ")}`);
        const h = (salt: number) => (p.row ? hash2(types.indexOf(type), 0, seed, salt) : hash2(k, i, seed, salt)), mat = T.mats[i % T.mats.length], w = Math.round(vtAt(T.width, h(1)) * 100) / 100, ink = VT_WALLS[mat];
        const flank: [Flank, Flank] = [k === 0 ? "street" : "party", k === list.length - 1 ? "gap" : "party"];
        const b: Building = { side: 0, a0: a, a1: a + w, n0: p.n0 ? Number(p.n0) : 0.4, d: vtAt(T.depth, h(2)), type, year: Math.round(vtAt(T.years, h(3))), floors: Math.round(vtAt(T.floors, h(4))), model: Math.floor(h(5) * 1000), mat,
          wall: ink[Math.floor(h(6) * ink.length)], trim: [0xf2efe6, 0xe0d8c4, 0x3a4048][Math.floor(h(7) * 3)], accent: [0x7a2b22, 0x23365e, 0x2e5a3a, 0xc08a2a][Math.floor(h(8) * 4)], roof: [0x55585c, 0x7a3b2e, 0x8b8a84][Math.floor(h(9) * 3)],
          door: a + w * (0.3 + 0.4 * h(10)), flank: corner ? flank : [flank[0] === "street" ? "gap" : flank[0], flank[1]], shop: T.shop === "always" ? 1 + i : T.shop === "may" ? num(p, "shop", 0) && num(p, "shop", 0) + i : 0, done: (p.done ?? "").split(",").filter(Boolean) };
        // (A Ravensgate type in the colours its date built in, a row of `n` alike with row=1.)
        const own = RVN_INKS[type]; if (own) { const of = (l: number[], q: number) => l[Math.floor(hash2(p.row ? 0 : k, 1, seed, q) * l.length)]; Object.assign(b, { wall: of(own.walls, 6), trim: of(own.trims, 7), accent: of(own.accents, 8), roof: of(own.roofs, 9) }); if (p.row) b.model = seed; }
        if (p.style === "fair") { const of = b.year < 1946 ? VT_FAIR.plaster : b.year < 1958 && mat === "metal" ? VT_FAIR.steel : VT_FAIR.wall; b.wall = of[Math.floor(h(6) * of.length)]; b.trim = VT_FAIR.wall[0]; b.accent = VT_FAIR.accent[k % 4]; b.roof = 0xc8ccd0; }
        if (p.at) b.door = a + w * Number(p.at);
        if (p.entry) { const own = T.entries ?? []; b.entry = p.entry === "auto" ? own[(i + seed) % Math.max(1, own.length)]?.e : p.entry.split(":").map(Number); const E = entryOf(b); if (E) b.door = Math.max(a + E.half + 0.5, Math.min(a + w - E.half - 0.5, b.door)); if (!entryFits(b)) { ctx.sys.log(`bldgs: ${type} has no room for entry ${b.entry}`); b.entry = undefined; } }
        const m = s.mark(); T.draw(b, g, s, mulberry32(Math.floor(h(11) * 1e9)));
        ctx.sys.log(`bldgs: ${type} model ${b.model} ${mat} ${w} m, ${b.floors} floors, ${b.year}: ${(s.mark() - m) / 3} triangles`);
        const v = s.view(); for (let q = m; q < s.mark(); q++) high = Math.max(high, v.pos[q * 3 + 1]);
        a += w;
      });
      const root = new THREE.Group();
      g.span(VT_X - 30, 0, 14.4, VT_X + a + 30, CURB_H, 60, 0xa9a294); g.span(VT_X - 30, -0.1, -10, VT_X + a + 30, 0.01, 14.4, 0x3a3c40);
      for (const b of [g, s]) { const m = b.build(ctx.mats.facade()); if (m) root.add(m); }
      if (p.style === "fair" && !p.night) { const l = new THREE.DirectionalLight(0xffffff, 2.2); l.position.set(-30, 45, -50); root.add(l, l.target); }   // (white walls need the sun on their fronts)
      const mid = VT_X + a / 2, back = Math.max(16, a * 0.62, high * 1.7);
      return { root, focus: new THREE.Vector3(mid, high / 2, 22), size: a / 2, ground: false, views: {
        front: { eye: [mid, 3 + high * 0.2, 18 - back], at: [mid, high * 0.42, 20], fov: 34 },
        street: { eye: [VT_X - 8, 3.4, 8], at: [VT_X + a * 0.5, 5, 19], fov: 38 },
        close: { eye: [VT_X + 2, 2.6, 7], at: [VT_X + 9, 4, 18], fov: 45 },
        above: { eye: [mid - a * 0.5, high + 14, -8], at: [mid, high * 0.4, 24], fov: 40 },
        corner: { eye: [VT_X - 14, 4, 4], at: [VT_X + 4, 6, 22], fov: 42 },
      } };
    },
  },
  hillhouses: {
    about: "a hill town's own houses on a slope: town=rock (src/streetrockhill.ts) silver (src/streetsilverhill.ts) clay (src/streetclayhill.ts) spindle (src/streetspindlehill.ts) cable (src/streetcablehill.ts) white (src/streetwhitehill.ts) log (src/streetloghill.ts) alpine (src/streetalpinehill.ts) willow (src/streetwillowhill.ts) or ferry (src/streetferryhill.ts) kinds=<kind>,<kind> (all) n=<how many of each> seed= v=<model> drop=<m the ground falls over a house, 0.8 to 5>; cam=down (from the street below), up (from above), side, close",
    make(ctx, p) {
      setCityStyle(STYLES.desert, null);
      const s = new Batch(), g = new Batch(), [draw, KINDS] = p.town === "raven" ? [rvyHouse, 1] : p.town === "silver" ? [svlHouse, SVL_KINDS] : p.town === "clay" ? [yclHouse, YCL_KINDS] : p.town === "spindle" ? [sdlHouse, SDL_KINDS] : p.town === "cable" ? [cblHouse, CBL_KINDS] : p.town === "white" ? [whlHouse, WHL_KINDS] : p.town === "log" ? [ldlHouse, LDL_KINDS] : p.town === "alpine" ? [lglHouse, LGL_KINDS] : p.town === "willow" ? [wllHouse, WLL_KINDS] : p.town === "ferry" ? [fylHouse, FYL_KINDS] : [rkhHouse, RKH_KINDS], n = num(p, "n", 1), seed = num(p, "seed", 1), kinds = (p.kinds ?? Array.from({ length: KINDS }, (_, i) => i).join(",")).split(",").map(Number), root = new THREE.Group();
      let a = 0, high = 0; const [walls, roofs] = p.town === "ferry" ? [[0xf6f4ec, 0x3f7a94, 0xf0e2c0, 0x5f7484, 0xf0b8a0, 0xc8dcc8, 0xe8c060], [0x4f5f70, 0x9a5a44, 0x5f7f88, 0x5a6470]] : p.town === "willow" ? [[0xf3f1e8, 0xc3d4b8, 0xb4c8d8, 0xf0c8b8, 0xe8d49c, 0x9c4a3c, 0xc8b4d0], [0x7b6f60, 0x5f6f60, 0x8a5a44, 0x55605c]] : p.town === "clay" ? [[0xb8604a, 0xe0cba0, 0x7a3f42, 0xd0a870, 0xa04a34, 0xd8c8a8, 0x9a5a68], [0x8a3f30, 0x5a5f66, 0xa8583c, 0x3f5a52]]
        : p.town === "spindle" ? [[0xf0ebdc, 0xa8452f, 0xd8c890, 0x8fa8b8, 0xb8c4a0, 0x7f9a90, 0x4a5058], [0x4a5560, 0x6a6258, 0x7a5a4c, 0x3f4448]] : p.town === "cable" ? [[0xd8a030, 0x3f8f9a, 0xc8503a, 0x6fa070, 0xe8c8a0, 0x4a6f9a, 0xd87a8a], [0xa8483a, 0x6a7a80, 0x8a5a48, 0x3f4a50]] : p.town === "white" ? [[0xfffaf0, 0xe8c8a8, 0xf4e4c4, 0xb8d0dc, 0xf0dcb8, 0xf6ecd8, 0xf8f4ea], [0x1f5fae, 0x2f86c8, 0x1c8a8a, 0x3f7fae]] : p.town === "log" ? [[0xa8482f, 0xd8a848, 0x4f7a5c, 0xb8804c, 0xe8dcb8, 0x5a7a90, 0x8a5a3a], [0x6a4a38, 0x5a5048, 0x4f5f50, 0x8a4a34]] : p.town === "alpine" ? [[0x8a3a2c, 0xf0e4c8, 0x6a4a38, 0xa09a90, 0xc88a44, 0x4f6a54, 0xe8cc98], [0x5a4a40, 0x7a4a38, 0x4f5a54, 0x3f4448]] : [[0xe8d6b0, 0x6f8f86, 0xc98a4a, 0x7a5540, 0xd9c4a0, 0x4f6a72, 0xb8a78c], [0x5f8f82, 0x4a4038, 0x8a4a34, 0x6b6f70]];
      kinds.flatMap((k) => Array.from({ length: n }, (_, i) => [k, i])).forEach(([k, i], j) => {
        const h = (q: number) => hash2(j, i, seed, q), w = 8.6 + 3 * h(1), drop = p.drop ? Number(p.drop) : 0.9 + 3.2 * h(2), rect = [-w / 2, 0, w / 2, 7.9 + 0.6 * h(3)], one = new Batch();
        draw(one, { k: "hillHouse", ...(p.town === "raven" ? { at: [j * 31, seed * 17, 0] as [number, number, number] } : {}), rect, wall: walls[Math.floor(h(4) * 7)], gable: roofs[Math.floor(h(5) * 4)], floors: 1 + Math.round(h(6)), plinth: Math.round((drop + 0.35) * 100) / 100, tile: 0, design: k + KINDS * (num(p, "v", Math.floor(h(7) * 1000))) }, { x0: rect[0], z0: 0, x1: rect[2], z1: rect[3] }, mulberry32(Math.floor(h(8) * 1e9)));
        ctx.sys.log(`hillhouses: kind ${k} ${w.toFixed(1)} m, drop ${drop.toFixed(1)} m: ${one.mark() / 3} triangles`);
        const v = one.view(); for (let q = 0; q < one.mark(); q++) high = Math.max(high, v.pos[q * 3 + 1]);
        const m = one.build(ctx.mats.facade())!; m.position.set(a + w / 2, 0, 0); root.add(m);
        // (The slope under it, from its foot in front to its floor behind.)
        const S = drop / 8, y = (z: number) => 0.2 + z * S; g.quad([a + w + 1.6, y(-9), -9], [a - 1.6, y(-9), -9], [a - 1.6, y(18), 18], [a + w + 1.6, y(18), 18], 0xa85336, -1);
        a += w + 3.2;
      });
      root.add(g.build(ctx.mats.facade())!);
      const mid = a / 2 - 1.6, back = Math.max(17, a * 0.75);
      return { root, focus: new THREE.Vector3(mid, high / 2, 4), size: a / 2, ground: false, views: {
        down: { eye: [mid, 1.5, -back], at: [mid, high * 0.45, 4], fov: 36 }, up: { eye: [mid - a * 0.3, high + 6, back], at: [mid, high * 0.4, 4], fov: 36 },
        side: { eye: [-9, 3, -13], at: [a * 0.35, high * 0.4, 5], fov: 40 }, close: { eye: [2, 1.5, -11], at: [5.5, 4, 3], fov: 48 },
      } };
    },
  },
};
