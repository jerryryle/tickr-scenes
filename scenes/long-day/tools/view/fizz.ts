// The viewer's subject for Fizzlebury's buildings (src/streetfizz*.ts): a row of them on a street front in the
// town's own colours, with a pavement and a road in front.
//   make view VIEW='fizz types=knothouse,hathouse n=2 cam=front; fizz types=knothouse night=1 cam=street'
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { drawBuilding } from "../../src/streetbuild.ts";
import type { Building } from "../../src/streetbuild.ts";
import { setCityStyle } from "../../src/palette.ts";
import { STYLES } from "../../src/styles.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import { CURB_H } from "../../src/grid.ts";
import { BUILDING_TYPES } from "../../src_world/designs/all.ts";
import { fizzInk, FIZZ_DOORS } from "../fizzink.ts";
import { num } from "./subject.ts";
import type { Subject } from "./subject.ts";

const FV_X = 9, FV_SET: Record<string, number> = { carthouse: 0.6 };   // (the frame's x at a = 0, shapes.ts FRONT_NODE; and the setbacks that are not 0.4 or a house's 2.6)
export const SUBJECTS_FIZZ: Record<string, Subject> = {
  fizz: {
    about: "a row of Fizzlebury's buildings: types=<type>,<type> n=<how many of each> seed= v=<the first design> w=<width> d=<depth> floors= shop=1 even=1 (a 1.2 m gap between each two); cam=front street close high back, or az= d= h=",
    make(ctx, p) {
      setCityStyle(STYLES.whimsy, null);
      const g = new Batch(), s = new Batch(), n = num(p, "n", 2), seed = num(p, "seed", 1), types = (p.types ?? "knothouse").split(",");
      let a = 0, high = 0, was = -1;
      types.flatMap((t) => Array.from({ length: n }, (_, i) => [t, i] as const)).forEach(([type, i], k) => {
        const T = BUILDING_TYPES[type]; if (!T) throw new Error(`view: no building type ${type}`);
        const h = (q: number) => hash2(k, i, seed, q), at = (v: [number, number], q: number) => v[0] + (v[1] - v[0]) * h(q), w = num(p, "w", Math.min(24, Math.round(at(T.width, 1) * 10) / 10)), model = num(p, "v", Math.floor(h(5) * 900)) + i;
        const ink = fizzInk(type, (q) => hash2(k, i, seed, q + 20), was); was = ink.wall;
        const b: Building = { side: 0, a0: a, a1: a + w, n0: FV_SET[type] ?? (T.floors[1] <= 3 && T.shop !== "always" && !type.endsWith("works") ? 2.6 : 0.4), d: num(p, "d", at(T.depth, 2)), type, year: Math.round(at(T.years, 3)), floors: num(p, "floors", Math.round(at(T.floors, 4))), model, mat: T.mats[0],
          ...ink, door: a + w / 2 + (FIZZ_DOORS[type] ?? 0) * w * (hash2(model, 7, 0, 0xd0) < 0.5 ? -1 : 1), flank: ["gap", "gap"], shop: T.shop === "always" || num(p, "shop", 0) ? 1 + i : 0, done: [], entry: [1, 1, 0, 0] };
        const m = s.mark(); drawBuilding(b, g, s, mulberry32(Math.floor(h(11) * 1e9)));
        const v = s.view(), fine = (s as unknown as { fine: number[] }).fine; let small = 0; for (let q = 0; q < fine.length; q += 2) if (fine[q] >= m) small += fine[q + 1] - fine[q];
        let x0 = 99, x1 = -99, top = 0, z0 = 99, z1 = -99; for (let q = m; q < s.mark(); q++) { const x = v.pos[q * 3] - FV_X - a, z = v.pos[q * 3 + 2] - 18 - b.n0; top = Math.max(top, v.pos[q * 3 + 1]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        high = Math.max(high, top);
        ctx.sys.log(`fizz: ${type} model ${model}, ${w} m by ${b.d.toFixed(1)}, ${b.floors} floors, ${b.year}: ${(s.mark() - m) / 3} triangles (${(s.mark() - m - small) / 3} from afar), ${top.toFixed(1)} m high, x ${x0.toFixed(1)} to ${x1.toFixed(1)}, z ${z0.toFixed(1)} to ${z1.toFixed(1)}`);
        a += w + (p.even ? 1.2 : 0.6);
      });
      const root = new THREE.Group();
      g.span(FV_X - 40, 0, 14.4, FV_X + a + 40, CURB_H, 18, 0xe8d4c4); g.span(FV_X - 40, 0, 18, FV_X + a + 40, CURB_H, 70, 0x92d85c); g.span(FV_X - 40, -0.1, -20, FV_X + a + 40, 0.01, 14.4, 0x5650a8);
      for (const b of [g, s]) { const m = b.build(ctx.mats.facade()); if (m) root.add(m); }
      const mid = FV_X + a / 2, back = Math.max(17, a * 0.6, high * 1.75);
      return { root, focus: new THREE.Vector3(mid, high / 2, 23), size: a / 2, ground: false, views: {
        front: { eye: [mid, 3 + high * 0.2, 18 - back], at: [mid, high * 0.44, 20], fov: 34 },
        left: { eye: [mid - a * 0.55, 3 + high * 0.25, 20 - back * 0.9], at: [mid, high * 0.44, 21], fov: 34 },
        street: { eye: [FV_X - 9, 3.2, 8], at: [FV_X + a * 0.5, 4.5, 20], fov: 40 },
        close: { eye: [FV_X + 4, 2.2, 6.5], at: [FV_X + 6, 3, 19], fov: 48 },
        high: { eye: [mid - a * 0.4, high + 12, -10], at: [mid, high * 0.35, 24], fov: 38 },
        back: { eye: [mid + a * 0.3, high * 0.6 + 4, 26 + back], at: [mid, high * 0.44, 24], fov: 34 },
      } };
    },
  },
};
