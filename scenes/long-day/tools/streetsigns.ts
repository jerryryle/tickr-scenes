// What the people of Metropolis Heights hung on their buildings, once those stand (tools/streets.ts): the shops' signs and awnings, the lanterns
// and tiled eaves of Lantern Street, flower boxes, water tanks on the roofs, and pictures on the walls that look over a lower roof.
// Each piece goes where the building has a plain wall for it and nothing in its way, and most fronts have one or none.
import { BLADE_A } from "../src/citykit.ts";
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { CURB_H } from "../src/grid.ts";
import { hash2 } from "../src/rng.ts";
import { frontPt } from "../src/shapes.ts";
import { entryOf } from "../src/streetdoors.ts";
import { SF_ROT, sfCm, streetFronts } from "./streetfronts.ts";
import type { SfHouse } from "./streetfronts.ts";
import { TOWNS } from "./streettowns.ts";

const SG = { picture: 0, board: 1, awning: 2, eave: 3, tall: 4, flowers: 5, lamps: 6 };   // (metropolis-heights-dress.ts MHE_SIGN)
type SgVec = [number, number, number];
// How far along a ray the first triangle of `p` is.
function sgHit(p: Float32Array, o: SgVec, d: SgVec): number {
  let best = Infinity;
  for (let k = 0; k < p.length; k += 9) {
    const e = [p[k + 3] - p[k], p[k + 4] - p[k + 1], p[k + 5] - p[k + 2]], f = [p[k + 6] - p[k], p[k + 7] - p[k + 1], p[k + 8] - p[k + 2]];
    const h = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], a = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (Math.abs(a) < 1e-9) continue;
    const s = [o[0] - p[k], o[1] - p[k + 1], o[2] - p[k + 2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / a; if (u < 0 || u > 1) continue;
    const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / a; if (v < 0 || u + v > 1) continue;
    const t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / a; if (t > 0 && t < best) best = t;
  }
  return best;
}

export function streetSigns(F: CityFile, C: CityFileContents) {
  const T = TOWNS[F.id], { plan, houses, things, shifted, meshOf } = streetFronts(F, C), n = Object.fromEntries(Object.keys(SG).map((k) => [k, 0])) as Record<keyof typeof SG, number>;
  const lines: { x: number; z: number }[] = []; for (const rows of Object.values(C.streets)) for (const row of rows) if (row[0] === "mheString") { const [x, z] = recipeOf(row).at!; lines.push({ x, z }); }
  const trees: { x: number; z: number; r: number }[] = []; for (const rows of Object.values(C.streets)) for (const row of rows) if (row[0] === "tree") { const r = recipeOf(row), t = r.t as [number, number]; trees.push({ x: (r.at ? r.at[0] : t[0] * 60) + (r.x as number), z: (r.at ? r.at[1] : t[1] * 60) + (r.z as number), r: r.r as number }); }
  const trades: { x: number; z: number; t: number }[] = []; let last = "", dressed = 0, shops = 0, casks = 0;
  for (const h of houses) {
    const { b } = h, w = b.a1 - b.a0, rot = SF_ROT[b.side], c = Math.cos(rot), q = Math.sin(rot), [mx, mz] = frontPt(b.side, (b.a0 + b.a1) / 2, b.n0), x = h.ox + mx, z = h.oz + mz, ct = !!T.quarter?.at(x, z);
    if (!b.floors) continue;
    const at = (salt: number) => hash2(Math.round(x * 10), Math.round(z * 10), salt, 0x51a), uOf = (px: number, pz: number) => w / 2 - ((px - x) * c - (pz - z) * q), out = (px: number, pz: number) => -((px - x) * q + (pz - z) * c);
    const p = meshOf(h), N = p.length / 9, U0 = new Float32Array(N), U1 = new Float32Array(N), Y0 = new Float32Array(N), Y1 = new Float32Array(N), O = new Float32Array(N);
    for (let i = 0; i < N; i++) { const us = [0, 3, 6].map((k) => uOf(h.ox + p[i * 9 + k], h.oz + p[i * 9 + k + 2])), os = [0, 3, 6].map((k) => out(h.ox + p[i * 9 + k], h.oz + p[i * 9 + k + 2])), ys = [1, 4, 7].map((k) => p[i * 9 + k] - CURB_H); U0[i] = Math.min(...us); U1[i] = Math.max(...us); Y0[i] = Math.min(...ys); Y1[i] = Math.max(...ys); O[i] = Math.max(...os); }
    // How far out the wall is at (u, y) from the front's line, and whether a stretch of front is a wall no more than `o` out all over.
    const wall = (u: number, y: number) => { const [px, pz] = [x + c * (w / 2 - u) - q * -4, z - q * (w / 2 - u) - c * 4]; return 4 - sgHit(p, [px - h.ox, y + CURB_H, pz - h.oz], [q, 0, c]); };
    const clear = (u0: number, u1: number, y0: number, y1: number, o: number) => { for (let i = 0; i < N; i++) if (O[i] > o && U1[i] > u0 && U0[i] < u1 && Y1[i] > y0 && Y0[i] < y1) return false; return true; };
    // How far out the furthest thing on a stretch of front stands, which a sign there hangs clear of.
    const most = (u0: number, u1: number, y0: number, y1: number) => { let o = -1; for (let i = 0; i < N; i++) if (O[i] > o && U1[i] > u0 && U0[i] < u1 && Y1[i] > y0 && Y0[i] < y1) o = O[i]; return o; };
    const E = entryOf(b), [dx, dz] = frontPt(b.side, b.door, E ? E.n : b.n0), du = uOf(h.ox + dx, h.oz + dz), half = (E ? E.half : 0.9) + 0.15, doorTop = (E ? E.top : 2.6) + 0.3;
    const posts = C.blocks[h.block].some((r) => r[0] === "bladeSigns") ? [uOf(...(([a, e]) => [h.ox + a, h.oz + e] as [number, number])(frontPt(b.side, BLADE_A, -0.25)))] : [];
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
      const k = Math.min(1.7, 0.95 + w * 0.05), roof = (u: number, o: number) => { const [px, pz] = [x + c * (w / 2 - u) + q * o, z - q * (w / 2 - u) + c * o]; return 60 - sgHit(p, [px - h.ox, 60, pz - h.oz], [0, -1, 0]); };
      find: for (let o = 3; o < b.d - k - 0.5; o += 1) for (const u of [w * 0.5, w * 0.3, w * 0.7]) {
        if (u < k + 0.3 || u > w - k - 0.3) continue;
        const y = roof(u, o); if (y < 12 || ![[-k, -k], [k, -k], [-k, k], [k, k], [0, -k], [0, k], [k, 0], [-k, 0], ...[-0.76, -0.69, -0.62, -0.55, -0.48, 0.48, 0.55, 0.62, 0.69, 0.76].flatMap((i) => [-0.76, -0.69, -0.62, -0.55, -0.48, 0.48, 0.55, 0.62, 0.69, 0.76].map((j) => [i * k, j * k]))].every(([a, e]) => Math.abs(roof(u + a, o + e) - y) < 0.06)) continue;
        C.blocks[h.block].push(rowOf({ k: "mheCask", at: [sfCm(x + c * (w / 2 - u) + q * o), sfCm(z - q * (w / 2 - u) + c * o), 0], y: sfCm(y), size: sfCm(k), v: Math.floor(at(12) * 60) } as Recipe)); casks++; break find;
      }
    }
  }
  // The pictures: on a side wall that stands well over the next building's roof, where the wall is whole.
  const walls: { x: number; z: number; v: number }[] = [];
  for (const h of houses) for (const l of houses) {
    if (h.block !== l.block || h === l || h.b.side !== l.b.side || h.b.floors < l.b.floors + 2 || !l.b.floors) continue;
    const e = Math.abs(h.b.a0 - l.b.a1) < 0.05 ? 0 : Math.abs(h.b.a1 - l.b.a0) < 0.05 ? 1 : -1; if (e < 0) continue;
    const a = e ? h.b.a1 : h.b.a0, n0 = Math.max(h.b.n0, l.b.n0) + 0.9, room = Math.min(h.b.n0 + h.b.d, l.b.n0 + l.b.d) - n0 - 0.4, P0 = meshOf(h), Q = meshOf(l);
    let base = 0; for (let k = 1; k < Q.length; k += 3) base = Math.max(base, Q[k]);
    let top = 0; for (let k = 1; k < P0.length; k += 3) top = Math.max(top, P0[k]);
    const size = Math.min(6.2, room, (top - base - 1.6) / 0.89), [ix, iz] = frontPt(h.b.side, a, 0), [jx, jz] = frontPt(h.b.side, a + (e ? 1 : -1), 0), dir: SgVec = [ix - jx, 0, iz - jz]; if (size < 3) continue;
    const y = base + 0.7, P = (u: number, v: number, o: number): SgVec => { const [px, pz] = frontPt(h.b.side, a + (e ? 1 : -1) * o, n0 + size * u); return [px, y + size * 0.89 * v, pz]; };
    if (![0.02, 0.25, 0.5, 0.75, 0.98].every((u) => [0.02, 0.35, 0.65, 0.98].every((v) => Math.abs(sgHit(P0, P(u, v, 1.5), dir) - 1.5) < 0.03))) continue;
    const [cx, , cz] = P(0.5, 0, 0), wx = h.ox + cx, wz = h.oz + cz, ct = !!T.quarter?.at(wx, wz); if (walls.some((q) => Math.hypot(q.x - wx, q.z - wz) < 75)) continue;
    const far = (v: number) => Math.min(1e4, ...walls.filter((q) => q.v === v).map((q) => Math.hypot(q.x - wx, q.z - wz))), v = [...Array(ct ? 6 : 5).keys()].map((k) => (k + walls.length) % (ct ? 6 : 5)).sort((s, t) => far(t) - far(s))[0];
    walls.push({ x: wx, z: wz, v });
    C.blocks[h.block].push(rowOf({ k: "mheMural", at: [sfCm(wx), sfCm(wz), Math.round(Math.atan2(dir[0], dir[2]) * 1e6) / 1e6], y: sfCm(y), w: sfCm(size), v, ...(ct ? { ct: 1 } : {}) } as Recipe));
  }
  console.log(`${dressed} fronts dressed, ${trades.length} of ${shops} shops with a sign (${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(", ")}), ${casks} water tanks, ${walls.length} pictures on walls, ${shifted} doors moved`);
  void plan; void things;
}
