// What the people of Metropolis Heights hung on their buildings, once those stand (tools/streets.ts): the shops' signs and awnings, the lanterns
// and tiled eaves of Lantern Street, flower boxes, water tanks on the roofs, and pictures on the walls that look over a lower roof.
// Each piece goes where the building has a plain wall for it and nothing in its way, and most fronts have one or none.
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { sfFront, sfCm, sfHit, sfWalls, streetFronts } from "./streetfronts.ts";
import { TOWNS } from "./streettowns.ts";

const SG = { picture: 0, board: 1, awning: 2, eave: 3, tall: 4, flowers: 5, lamps: 6 };   // (src_world/designs/dress/metro-metropolis-heights.ts MHE_SIGN)

export function streetSigns(F: CityFile, C: CityFileContents) {
  const T = TOWNS[F.id], { plan, houses, things, shifted, meshOf } = streetFronts(F, C), n = Object.fromEntries(Object.keys(SG).map((k) => [k, 0])) as Record<keyof typeof SG, number>;
  const lines: { x: number; z: number }[] = []; for (const rows of Object.values(C.streets)) for (const row of rows) if (row[0] === "mheString") { const [x, z] = recipeOf(row).at!; lines.push({ x, z }); }
  const trees: { x: number; z: number; r: number }[] = []; for (const rows of Object.values(C.streets)) for (const row of rows) if (row[0] === "tree") { const r = recipeOf(row), t = r.t as [number, number]; trees.push({ x: (r.at ? r.at[0] : t[0] * 60) + (r.x as number), z: (r.at ? r.at[1] : t[1] * 60) + (r.z as number), r: r.r as number }); }
  const trades: { x: number; z: number; t: number }[] = []; let last = "", dressed = 0, shops = 0, casks = 0;
  for (const h of houses) {
    const { b } = h, { w, rot, c, q, x, z, p, N, U0, U1, Y0, Y1, O, uOf, out, wall, clear, most, E, du, half, doorTop, posts, at } = sfFront(h, meshOf, C, 0x51a), ct = !!T.quarter?.at(x, z);
    if (!b.floors) continue;
    // (What stands out over the pavement keeps off trees, posts, the strings over the street and the lane to the door.)
    const free = (u0: number, u1: number) => posts.every((u) => u < u0 - 0.7 || u > u1 + 0.7) && [...trees.map((t) => ({ ...t, r: Math.min(1.7, t.r) })), ...lines.map((l) => ({ ...l, r: 0 }))].every((t) => { const o = out(t.x, t.z), u = uOf(t.x, t.z); return (t.r ? o < -1 || o > 4.2 + t.r : o < 0 || o > 14) || u < u0 - t.r - 0.5 || u > u1 + t.r + 0.5; });
    const P: number[] = [], put = (k: keyof typeof SG, a: number, e: number, y0: number, y1: number, o: number, v: number) => { P.push(SG[k], ...[a, e, y0, y1, o].map(sfCm), v); n[k]++; };
    if (b.shop) {
      shops++;
      const own = trades.length ? [...Array(12).keys()].map((k) => (k + dressed) % 12).sort((s, t) => Math.min(...trades.filter((r) => r.t === t).map((r) => Math.hypot(r.x - x, r.z - z)), 1e4) - Math.min(...trades.filter((r) => r.t === s).map((r) => Math.hypot(r.x - x, r.z - z)), 1e4))[0] : 0;
      const v = own + 12 * Math.floor(at(1) * 5), modern = b.year > 1975, e0 = 0.15, e1 = w - 0.15;
      const ways: Record<string, () => boolean> = {
        tall: () => { const top = Math.min(13.5, (b.floors - 0.4) * 3.1 + 3.5); if (b.floors < 3) return false; for (const u of at(2) < 0.5 ? [0.75, w - 0.75] : [w - 0.75, 0.75]) { const o = Math.max(0, most(u - 0.24, u + 0.24, 4.4, top + 0.3)); if (wall(u, 6) > -0.5 && o < 0.62 && free(u - 0.3, u + 0.3)) { put("tall", u, u, 4.6, top, o, v); return true; } } return false; },
        picture: () => { for (const u of [0.55, w - 0.55, w * 0.3, w * 0.7]) { const o = Math.max(0, most(u - 0.12, u + 0.12, 2.75, 4.2)); if (wall(u, 4.05) > -0.3 && o < 0.5 && Math.abs(u - du) > half + 0.2 && free(u - 0.2, u + 0.2)) { put("picture", u, u, 2.9, 4.05, o, v); return true; } } return false; },
        board: () => { const y = [3.12, 3.35, 3.6].find((k) => k > doorTop || Math.abs(du - w / 2) > w * 0.3 && k > doorTop - 0.4); if (!y || w < 5.4) return false; const o = Math.max(0, most(e0, e1, y, y + 0.72)); if (wall(w / 2, y + 0.4) < -0.35 || o > 0.32) return false; put("board", e0 + 0.15, e1 - 0.15, y, y + 0.72, o + 0.1, v); return true; },
        awning: () => shade("awning"), eave: () => shade("eave"),
      };
      const shade = (k: "awning" | "eave") => { const o = Math.max(0, most(e0, e1, 3, 4.1)); if (b.done.includes("awning") || doorTop > 3.2 || o > 0.42 || wall(w / 2, 3.9) < -0.35) return false;
        const cut = posts.filter((u) => u > e0 - 0.35 && u < e1 + 0.35), ends = [e0, ...cut.flatMap((u) => [u - 0.35, u + 0.35]), e1]; let some = false;
        for (let i = 0; i < ends.length; i += 2) if (ends[i + 1] - ends[i] > 1.4) { put(k, ends[i], ends[i + 1], 0, 0, o, v); some = true; } return some; };
      const odds = ct ? { tall: 34, eave: 20, picture: 18, board: 18, awning: 4 } : modern ? { picture: 30, tall: 5 } : { picture: 26, board: 20, awning: 22, tall: 13 };
      // (Next door's kind of sign is not hung again.)
      let left = Object.entries(odds).filter(([k]) => k !== last); last = "";
      if (at(3) < (ct ? 0.9 : modern ? 0.4 : 0.62)) for (let r = at(4); left.length;) { let s = r * left.reduce((m, k) => m + k[1], 0); const [k] = left.find((l) => (s -= l[1]) <= 0) ?? left[0]; if (ways[k]()) { last = k; break; } left = left.filter((l) => l[0] !== k); }
      // (Some of Lantern Street's fronts have a tall sign over an eave.)
      if (ct && last && last !== "tall" && at(5) < 0.3) ways.tall(); else if (ct && last === "tall" && at(5) < 0.35) ways.eave();
      if (last) trades.push({ x, z, t: own });
    } else {
      last = "";
      if (E && !E.way?.rise && at(6) < 0.4 && b.year < 1935) { const y = Math.max(2.1, Math.min(2.5, doorTop - 0.7)), a = du - half - 0.45, e = du + half + 0.45, o = wall(a, y); if (a > 0.3 && e < w - 0.3 && o > -0.3 && Math.abs(wall(e, y) - o) < 0.05 && clear(a - 0.25, a + 0.25, y - 0.5, y + 0.6, o + 0.1) && clear(e - 0.25, e + 0.25, y - 0.5, y + 0.6, o + 0.1)) put("lamps", a, e, y, y, o, Math.floor(at(7) * 60)); }
    }
    // Flower boxes, on the windows of one floor of a house whose windows are drawn one by one.
    if (b.year < 1950 && b.floors < 8 && at(8) < (b.shop ? 0.16 : 0.34)) {
      const A = h.aux!, sills = new Map<string, [number, number, number, number]>();
      for (let i = 0; i < N; i++) if (A && A[i * 9 + 2] >= 0 && U1[i] - U0[i] > 0.6 && U1[i] - U0[i] < 1.5 && Y1[i] - Y0[i] > 1.1 && Y1[i] - Y0[i] < 2.5 && Y0[i] > 3.4 && Y0[i] < 8.5 && O[i] > -0.4 && O[i] < 0.2) sills.set(`${sfCm(U0[i])},${sfCm(Y0[i])}`, [U0[i], U1[i], Y0[i], O[i]]);
      const rows = [...new Set([...sills.values()].map((s) => sfCm(s[2])))].sort((s, t) => s - t), y = rows[Math.floor(at(9) * Math.min(2, rows.length))], v = Math.floor(at(10) * 60);
      for (const [a, e, sy, o] of sills.values()) if (Math.abs(sy - y) < 0.02 && P.length < 7 * 6 && clear(a - 0.05, e + 0.05, sy - 0.3, sy + 0.5, 0.3)) put("flowers", a - 0.04, e + 0.04, sy + 0.02, 0, Math.max(o, 0.1), v);
    }
    if (P.length) { dressed++; C.blocks[h.block].push(rowOf({ k: "mheSign", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], w: sfCm(w), p: P, ...(ct ? { ct: 1 } : {}) } as Recipe)); }
    // A water tank, on a roof high enough to need one: the first place, from the front back, that is flat and clear.
    if (b.floors > 4 && b.year < 1965 && w > 5.4 && at(11) < 0.42) {
      const k = Math.min(1.7, 0.95 + w * 0.05), roof = (u: number, o: number) => { const [px, pz] = [x + c * (w / 2 - u) + q * o, z - q * (w / 2 - u) + c * o]; return 60 - sfHit(p, [px - h.ox, 60, pz - h.oz], [0, -1, 0]); };
      find: for (let o = 3; o < b.d - k - 0.5; o += 1) for (const u of [w * 0.5, w * 0.3, w * 0.7]) {
        if (u < k + 0.3 || u > w - k - 0.3) continue;
        const y = roof(u, o); if (y < 12 || ![[-k, -k], [k, -k], [-k, k], [k, k], [0, -k], [0, k], [k, 0], [-k, 0], ...[-0.76, -0.69, -0.62, -0.55, -0.48, 0.48, 0.55, 0.62, 0.69, 0.76].flatMap((i) => [-0.76, -0.69, -0.62, -0.55, -0.48, 0.48, 0.55, 0.62, 0.69, 0.76].map((j) => [i * k, j * k]))].every(([a, e]) => Math.abs(roof(u + a, o + e) - y) < 0.06)) continue;
        C.blocks[h.block].push(rowOf({ k: "mheCask", at: [sfCm(x + c * (w / 2 - u) + q * o), sfCm(z - q * (w / 2 - u) + c * o), 0], y: sfCm(y), size: sfCm(k), v: Math.floor(at(12) * 60) } as Recipe)); casks++; break find;
      }
    }
  }
  // The pictures: on a side wall that stands well over the next building's roof, where the wall is whole.
  const walls: { x: number; z: number; v: number }[] = [];
  for (const { h, x: wx, z: wz, rot, y, size } of sfWalls(houses, meshOf, 75)) {
    const ct = !!T.quarter?.at(wx, wz), far = (v: number) => Math.min(1e4, ...walls.filter((q) => q.v === v).map((q) => Math.hypot(q.x - wx, q.z - wz))), v = [...Array(ct ? 6 : 5).keys()].map((k) => (k + walls.length) % (ct ? 6 : 5)).sort((s, t) => far(t) - far(s))[0];
    walls.push({ x: wx, z: wz, v });
    C.blocks[h.block].push(rowOf({ k: "mheMural", at: [sfCm(wx), sfCm(wz), Math.round(rot * 1e6) / 1e6], y: sfCm(y), w: sfCm(size), v, ...(ct ? { ct: 1 } : {}) } as Recipe));
  }
  console.log(`${dressed} fronts dressed, ${trades.length} of ${shops} shops with a sign (${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(", ")}), ${casks} water tanks, ${walls.length} pictures on walls, ${shifted} doors moved`);
  void plan; void things;
}
