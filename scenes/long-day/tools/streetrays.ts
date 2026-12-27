// What Empire Point hung on its buildings, once those stand (tools/streets.ts): canopies over shops, hotel doors and pavilions, upright signs, a fan or
// a stepped tab over some front doors, a lit line over shop windows and under roofs' edges, a turning sun on some corner drums, and pictures on the walls that look over a lower roof. Each piece goes
// where the building has a plain wall for it and nothing in its way. Owners of fronts older than the Exposition bought lights after it, so
// only the plain years between the motor age and the Crest Law hang fewer.
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { hash2 } from "../src/rng.ts";
import { frontPt } from "../src/shapes.ts";
import { pkDrumTop } from "../src_world/designs/deco/shops.ts";
import { sfCm, sfFront, sfWalls, streetFronts } from "./streetfronts.ts";
import type { SfHouse } from "./streetfronts.ts";

const RY = { canopy: 0, blade: 1, fan: 2, line: 3 };   // (src_world/designs/dress/metro-empire-point.ts EMP_SIGN)
const RY_HALLS = ["skyhotel", "fairpavilion", "clubhouse", "radiohouse", "cinema", "terraceflats"];

// A corner building's side along the other street, as a front of its own with no door.
function raySides(h: SfHouse): SfHouse[] {
  const { b } = h;
  return ([0, 1] as const).flatMap((e) => {
    if (b.flank[e] !== "street") return [];
    const end = e ? b.a1 : b.a0, [mx, mz] = frontPt(b.side, end, b.n0), [ix, iz] = frontPt(b.side, (b.a0 + b.a1) / 2, b.n0);
    // (The block side that lies the same way from the building's middle as this end does.)
    const side = [0, 1, 2, 3].find((k) => { const [px, pz] = frontPt(k, 0, 0), [qx, qz] = frontPt(k, 0, 1); return Math.sign(px - qx) === Math.sign(Math.round(mx - ix)) && Math.sign(pz - qz) === Math.sign(Math.round(mz - iz)); })!;
    const [ox, oz] = frontPt(side, 0, 0), [ax, az] = frontPt(side, 1, 0), [nx, nz] = frontPt(side, 0, 1), on = (x: number, z: number) => [(x - ox) * (ax - ox) + (z - oz) * (az - oz), (x - ox) * (nx - ox) + (z - oz) * (nz - oz)];
    const [p, n0] = on(mx, mz), [q] = on(...frontPt(b.side, end, b.n0 + b.d)), a0 = Math.min(p, q), a1 = Math.max(p, q);
    return [{ ...h, b: { ...b, side, a0, a1, n0, door: -50, entry: undefined } }];
  });
}

export function streetRays(F: CityFile, C: CityFileContents) {
  const { houses, shifted, meshOf } = streetFronts(F, C), n = Object.fromEntries(Object.keys(RY).map((k) => [k, 0])) as Record<keyof typeof RY, number>;
  const trees: { x: number; z: number; r: number }[] = [], wheels: [number, number][] = [], hung: { x: number; z: number; k: string; t: number }[] = [];
  for (const rows of Object.values(C.streets)) for (const row of rows) if (row[0] === "tree") { const r = recipeOf(row), t = r.t as [number, number]; trees.push({ x: (r.at ? r.at[0] : t[0] * 60) + (r.x as number), z: (r.at ? r.at[1] : t[1] * 60) + (r.z as number), r: r.r as number }); }
  let dressed = 0, shops = 0, signed = 0, dark = 0, ray = false, rayLook = 0;
  for (const own of houses) for (const h of [own, ...raySides(own)]) {
    const { b } = h, main = h === own; if (!b.floors) continue;
    const top = main && b.type === "cornerdrum" ? pkDrumTop(b) : null;
    if (top && !wheels.some(([x, z]) => Math.hypot(x - h.ox - top.x, z - h.oz - top.z) < 90)) {
      wheels.push([h.ox + top.x, h.oz + top.z]);
      C.blocks[h.block].push(rowOf({ k: "empWheel", at: [sfCm(h.ox + top.x), sfCm(h.oz + top.z), 0], y: sfCm(top.y + 1.65), v: wheels.length % 6 } as Recipe));
    }
    const { w, rot, x, z, uOf, out, wall, clear, most, E, du, half, doorTop, posts, at } = sfFront(h, () => meshOf(own), C, 0x5a1), P: number[] = [];
    const near = (u0: number, u1: number, o: number, r: (t: { r: number }) => number) => posts.some((u) => u > u0 - 0.6 && u < u1 + 0.6) || trees.some((t) => { const q = out(t.x, t.z), u = uOf(t.x, t.z), k = r(t); return q > -1 && q < o + k && u > u0 - k - 0.3 && u < u1 + k + 0.3; });
    const put = (k: keyof typeof RY, a: number, e: number, y0: number, y1: number, o: number, v: number) => { P.push(RY[k], ...[a, e, y0, y1, o].map(sfCm), v); n[k]++; };
    // (Of `many` looks, the one whose nearest copy is furthest off.)
    const look = (k: string, many: number) => { const far = (t: number) => Math.min(1e4, ...hung.filter((q) => q.k === k && q.t === t).map((q) => Math.hypot(q.x - x, q.z - z))), from = Math.floor(at(1) * many), t = Array.from({ length: many }, (_, i) => (i + from) % many).sort((p, q) => far(q) - far(p))[0]; hung.push({ x, z, k, t }); return t; };
    // The longest stretch of u0..u1 with no post or trunk in it, at least `least` long.
    const span = (u0: number, u1: number, least: number): [number, number] | null => {
      const cuts = [...posts, ...trees.filter((t) => { const q = out(t.x, t.z); return q > -1 && q < 1.5; }).map((t) => uOf(t.x, t.z))].filter((u) => u > u0 - 0.5 && u < u1 + 0.5).sort((p, q) => p - q), ends = [u0, ...cuts.flatMap((u) => [u - 0.5, u + 0.5]), u1];
      let best: [number, number] | null = null; for (let i = 0; i < ends.length; i += 2) if (ends[i + 1] - ends[i] > Math.max(least, best ? best[1] - best[0] : 0)) best = [ends[i], ends[i + 1]];
      return best;
    };
    const canopy = (u0: number, u1: number, least: number) => {
      const y = Math.max(3.4, doorTop), S = b.done.includes("awning") || y > 4.4 ? null : span(Math.max(0.3, u0), Math.min(w - 0.3, u1), least); if (!S) return false;
      const o = Math.max(0, most(S[0], S[1], y - 0.1, y + 0.75)); if (o > 0.35 || wall((S[0] + S[1]) / 2, y + 0.4) < -0.4) return false;
      put("canopy", ...S, y, 0, o, look("canopy", 9)); return true;
    };
    const blade = () => { for (const u of at(2) < 0.5 ? [0.6, w - 0.6] : [w - 0.6, 0.6]) {
      const y = 3, e = Math.min(b.floors * 3.3, 3 + 2.4 + 2.2 * at(5)); if (e - y < 2.2) return false;
      const o = Math.max(0, most(u - 0.12, u + 0.12, y - 0.1, e + 0.1));
      if (o < 0.45 && wall(u, y + 0.6) > -0.35 && Math.abs(u - du) > half + 0.2 && !near(u - 0.2, u + 0.2, 1.3, (t) => t.r)) { put("blade", u, u, y, e, o, look("blade", 9)); return true; }
    } return false; };
    if (main && RY_HALLS.includes(b.type) && at(6) < 0.7) canopy(du - 3.6, du + 3.6, 2.2);
    if (b.shop) {
      if (main) shops++; const r = at(3), odds = b.year > 1955 ? 0.6 : 0.92;
      if (!P.length && r < odds) { if (at(4) < 0.55) canopy(0.3, Math.min(w - 0.3, main ? 10 : 14), 3) || blade(); else blade() || canopy(0.3, Math.min(w - 0.3, main ? 10 : 14), 3); }
      if (main && P.length) signed++;
    } else if (main && !P.length && E && b.year < 1950 && at(6) < 0.72) {
      const r = Math.min(half + 0.1, 0.95), y = doorTop - 0.187, o = Math.max(0, most(du - r, du + r, y, y + r));
      if (o < 0.12 && wall(du, y + r * 0.5) > o - 0.14 && clear(du - r - 0.05, du + r + 0.05, y - 0.05, y + r + 0.05, o + 0.02) && [-0.8, 0.8].every((k) => Math.abs(wall(du + k * r, y + 0.1) - o) < 0.14)) {
        // (A strip of light down each side of the door, where the wall beside it is plain and in one plane with the wall over it.)
        const j = half + 0.17, low = 0.7, strip = [-1, 1].every((k) => [low, 1.4, 2.1, y - 0.15].every((q) => Math.abs(wall(du + k * j, q) - o) < 0.04) && clear(du + k * j - 0.1, du + k * j + 0.1, low, y, o + 0.02));
        put("fan", du, r, y, strip ? half : 0, o, look("fan", 9));
      }
    }
    // Over the shop windows where no canopy hangs, on the lowest flat band of wall above the door, or failing that across the piers above the glass.
    if (b.shop && !P.some((_, i) => i % 7 === 0 && P[i] === RY.canopy) && at(8) < (b.year > 1955 && b.year < 1981 ? 0.45 : 0.85)) lines: for (const [low, step] of [[Math.max(3.1, doorTop + 0.1), 0.12], [4, 0.36]]) for (let y = low; y < 5.4; y += 0.15) {
      const o = most(0.3, w - 0.3, y - 0.05, y + 0.27); if (o < -0.6 || o > 0.7 || [0.04, 0.2, 0.35, 0.5, 0.65, 0.8, 0.96].some((k) => o - wall(w * k, y + 0.1) > step)) continue;
      const v = Math.floor(at(9) * 5); let from = 0.12; for (let i = 0; i < P.length; i += 7) if (P[i] === RY.blade && P[i + 1] < w / 2) from = P[i + 1] + 0.12;
      let to = w - 0.12; for (let i = 0; i < P.length; i += 7) if (P[i] === RY.blade && P[i + 1] > w / 2) to = P[i + 1] - 0.12;
      put("line", from, to, y, 0, o, v); break lines;
    }
    // Under the roof's edge, on the highest band of wall that runs flat across the front: seldom on two buildings in a row, and round a corner on both its sides.
    if (main) { ray = (b.year < 1951 || b.year > 1980) && b.floors < 9 && hash2(Math.round(own.r.x0), Math.round(own.r.z0), 5, 0x5a2) < (dark > 0 ? 0.7 : 0.25); rayLook = Math.floor(at(7) * 9); }
    if (ray) {
      let got = false;
      for (let y = Math.min(b.floors * 3.7 + 3, 34); y > Math.max(5, b.floors * 2.6); y -= 0.2) {
        const o = most(0.3, w - 0.3, y - 0.05, y + 0.27); if (o < -1 || o > 0.6) continue;
        if ([0.04, 0.2, 0.35, 0.5, 0.65, 0.8, 0.96].some((k) => o - wall(w * k, y + 0.1) > 0.36)) continue;
        put("line", 0.12, w - 0.12, y, 0, o, rayLook); got = true; break;
      }
      if (main) { dark = got ? 0 : dark + 1; ray = got; }
    } else if (main) dark++;
    if (P.length) { dressed++; C.blocks[h.block].push(rowOf({ k: "empSign", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], w: sfCm(w), p: P } as Recipe)); }
  }
  let pictures = 0;
  for (const { h, x, z, rot, y, size } of sfWalls(houses, meshOf, 110)) C.blocks[h.block].push(rowOf({ k: "empPoster", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], y: sfCm(y), w: sfCm(size), v: pictures++ } as Recipe));
  console.log(`${dressed} fronts dressed, ${signed} of ${shops} shops with a sign (${Object.entries(n).map(([k, c]) => `${k} ${c}`).join(", ")}), ${wheels.length} sun wheels, ${pictures} pictures on walls, ${shifted} doors moved`);
}
