// What New Harbor City hangs on its buildings, once those stand (tools/streets.ts): planted awnings over shop windows, lanterns along arcades and
// galleries, upright signs, a flower lamp by some front doors, a lit line under some roofs, and pictures on the walls that look over a lower roof.
// Each piece goes where the building has a plain wall for it and nothing in its way.
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { sfCm, sfFront, sfWalls, streetFronts } from "./streetfronts.ts";

const LV = { awning: 0, blade: 1, lamp: 2, line: 3, lanterns: 4 };   // (src_world/designs/dress/metro-new-harbor-city.ts NHC_SIGN)

export function streetLeaves(F: CityFile, C: CityFileContents) {
  const { houses, shifted, meshOf } = streetFronts(F, C), n = Object.fromEntries(Object.keys(LV).map((k) => [k, 0])) as Record<keyof typeof LV, number>;
  const trees: { x: number; z: number; r: number }[] = [], hung: { x: number; z: number; k: string; t: number }[] = [];
  for (const rows of Object.values(C.streets)) for (const row of rows) if (row[0] === "tree") { const r = recipeOf(row), t = r.t as [number, number]; trees.push({ x: (r.at ? r.at[0] : t[0] * 60) + (r.x as number), z: (r.at ? r.at[1] : t[1] * 60) + (r.z as number), r: r.r as number }); }
  let dressed = 0, shops = 0, signed = 0, dark = 0;
  for (const h of houses) {
    const { b } = h; if (!b.floors) continue;
    const { w, rot, x, z, uOf, out, wall, clear, most, E, du, half, doorTop, posts, at } = sfFront(h, meshOf, C, 0x1ea), P: number[] = [];
    const put = (k: keyof typeof LV, a: number, e: number, y0: number, y1: number, o: number, v: number) => { P.push(LV[k], ...[a, e, y0, y1, o].map(sfCm), v); n[k]++; };
    // (Of `many` looks, the one whose nearest copy is furthest off.)
    const look = (k: string, many: number) => { const far = (t: number) => Math.min(1e4, ...hung.filter((q) => q.k === k && q.t === t).map((q) => Math.hypot(q.x - x, q.z - z))), from = Math.floor(at(1) * many), t = Array.from({ length: many }, (_, i) => (i + from) % many).sort((p, q) => far(q) - far(p))[0]; hung.push({ x, z, k, t }); return t; };
    const trunks = trees.map((t) => ({ u: uOf(t.x, t.z), q: out(t.x, t.z), r: t.r })).filter((t) => t.q > -1 && t.q < 5 && t.u > -4 && t.u < w + 4);
    if (b.shop) {
      shops++;
      // An arcade or a gallery: the wall behind the shop's front line stands well back on most of the front.
      const deep = [0.12, 0.3, 0.5, 0.7, 0.88].filter((k) => wall(w * k, 1.6) < -1.1).length >= 3;
      const arched = [0.12, 0.3, 0.5, 0.7, 0.88].filter((k) => wall(w * k, 1.6) < -0.45).length >= 2;   // (its windows stand behind arches or posts, which an awning would cross)
      if (deep) {
        let y = 0; for (let q = 4.6; q > 2.7 && !y; q -= 0.1) if (most(0.3, w - 0.3, q - 0.05, q + 0.05) < 0.35 && [0.1, 0.3, 0.5, 0.7, 0.9].every((k) => wall(w * k, q) > -0.4)) y = q;
        if (y) put("lanterns", 0.4, w - 0.4, y, 0, Math.max(0, most(0.3, w - 0.3, y - 0.05, y + 0.05)), look("lanterns", 6));
      } else if (!arched && !b.done.includes("awning") && at(3) < 0.72) {
        const y = Math.max(3.1, doorTop), cuts = [...posts, ...trunks.filter((t) => t.q < 1.6).map((t) => t.u)].sort((p, q) => p - q), ends = [0.3, ...cuts.flatMap((u) => [u - 0.5, u + 0.5]), Math.min(w - 0.3, 14)];
        let best = [0, 0]; for (let i = 0; i < ends.length; i += 2) if (ends[i + 1] - ends[i] > best[1] - best[0]) best = [ends[i], ends[i + 1]];
        const [u0, u1] = best, o = Math.max(0, most(u0, u1, y - 0.1, y + 0.8));
        if (u1 - u0 > 2.6 && y < 4.4 && o < 0.4 && [0.1, 0.5, 0.9].every((k) => wall(u0 + (u1 - u0) * k, y + 0.5) > -0.4)) put("awning", u0, u1, y, 0, o, look("awning", 8));
      }
      if (at(4) < (P.length ? 0.4 : 0.9)) for (const u of at(2) < 0.5 ? [0.6, w - 0.6] : [w - 0.6, 0.6]) {
        const y = Math.max(3.9, P.length ? P[3] + 0.9 : 0), e = Math.min(b.floors * 3.2, y + 1.5 + 1.8 * at(5)); if (e - y < 1.4) break;
        const o = Math.max(0, most(u - 0.12, u + 0.12, y - 0.1, e + 0.1));
        if (o < 0.5 && wall(u, y + 0.5) > -0.4 && !posts.some((q) => Math.abs(q - u) < 0.8) && !trunks.some((t) => Math.abs(t.u - u) < t.r + 0.3 && t.q < o + 1.2 + t.r)) { put("blade", u, u, y, e, o, look("blade", 12)); break; }
      }
      if (P.length) signed++;
    } else if (E && at(6) < 0.42) {
      const k = at(7) < 0.5 ? -1 : 1, u = [k, -k].map((q) => du + q * (half + 0.42)).find((q) => q > 0.35 && q < w - 0.35 && Math.abs(wall(q, 2.1)) < 0.3 && clear(q - 0.25, q + 0.25, 1.8, 2.75, Math.max(0, wall(q, 2.1)) + 0.05));
      if (u !== undefined) put("lamp", u, u, 2.5, 0, Math.max(0, wall(u, 2.1)), look("lamp", 6));
    }
    // Under the roof's edge, on the highest band of wall that runs flat across the front. Seldom on two buildings in a row.
    let got = false;
    if (b.year > 1935 && at(8) < (dark > 0 ? 0.42 : 0.1)) for (let y = Math.min(b.floors * 3.7 + 2.4, 70); y > Math.max(4.6, b.floors * 2.6) && !got; y -= 0.2) {
      const o = most(0.3, w - 0.3, y - 0.05, y + 0.27); if (o < -1 || o > 0.6 || [0.04, 0.2, 0.35, 0.5, 0.65, 0.8, 0.96].some((k) => o - wall(w * k, y + 0.1) > 0.06)) continue;
      put("line", 0.12, w - 0.12, y, 0, o, look("line", 4)); got = true;
    }
    dark = got ? 0 : dark + 1;
    if (P.length) { dressed++; C.blocks[h.block].push(rowOf({ k: "nhcSign", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], w: sfCm(w), p: P } as Recipe)); }
  }
  let pictures = 0;
  for (const { h, x, z, rot, y, size } of sfWalls(houses, meshOf, 110)) C.blocks[h.block].push(rowOf({ k: "nhcMural", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], y: sfCm(y), w: sfCm(size), v: pictures++ % 12 } as Recipe));
  console.log(`${dressed} fronts dressed, ${signed} of ${shops} shops with a sign (${Object.entries(n).map(([k, c]) => `${k} ${c}`).join(", ")}), ${pictures} pictures on walls, ${shifted} doors moved`);
}
