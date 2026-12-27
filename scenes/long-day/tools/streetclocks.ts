// What Grand Central hung on its buildings, once those stand (tools/streets.ts): copper canopies over the doors of hotels and shopping arcades,
// signs with a picture, a painted train along a freight house, a few clocks, globes beside front doors, and posters on the walls that look over
// a lower roof. Each piece goes where the building has a plain wall for it and nothing in its way, and most fronts have one or none.
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { frontPt } from "../src/shapes.ts";
import { sfCm, sfFront, sfWalls, streetFronts } from "./streetfronts.ts";

const SCK = { blade: 0, train: 1, canopy: 2, clock: 3, globes: 4 };   // (src_world/designs/dress/metro-grand-central.ts GCT_SIGN)
const CK_HOTELS = ["railhotel", "grandhotel"], CK_HALLS = ["concourse", "departmentstore"], CK_FREIGHT = ["freighthouse", "archwarehouse", "commissionhouse", "freightlofts"], CK_CLOCKS = ["cornerblock", "lineoffice", "railhotel", "terminalblock", "stationtavern", "bank", "ticketoffice", "officeblock"];

export function streetClocks(F: CityFile, C: CityFileContents) {
  const { houses, shifted, meshOf } = streetFronts(F, C), n = Object.fromEntries(Object.keys(SCK).map((k) => [k, 0])) as Record<keyof typeof SCK, number>;
  const trees: { x: number; z: number; r: number }[] = [], clocks: { x: number; z: number; own?: boolean }[] = [], trains: { x: number; z: number }[] = [], hung: { x: number; z: number; t: number }[] = [];
  for (const rows of [...Object.values(C.streets), ...Object.values(C.blocks)]) for (const row of rows) {
    if (row[0] === "tree" && Object.values(C.streets).includes(rows)) { const r = recipeOf(row), t = r.t as [number, number]; trees.push({ x: (r.at ? r.at[0] : t[0] * 60) + (r.x as number), z: (r.at ? r.at[1] : t[1] * 60) + (r.z as number), r: r.r as number }); }
    // (The clocks that stand already: a clock tower over a street, one laid in a junction, one on a post, and the station's.)
    if (row[0] === "gctDial" || row[0] === "gctStation" || (row[0] === "gctGate" && !recipeOf(row).kind) || (row[0] === "gctProp" && !recipeOf(row).v)) { const [x, z] = recipeOf(row).at!; clocks.push({ x, z }); }
  }
  let dressed = 0, shops = 0, signed = 0, last = "";
  for (const h of houses) {
    const { b } = h; if (!b.floors) continue;
    const { w, rot, x, z, uOf, out, wall, clear, most, E, du, half, doorTop, posts, at } = sfFront(h, meshOf, C, 0x6c7), modern = b.year > 1955;
    // (A sign keeps off the trees' crowns, and a canopy, which hangs under them, off their trunks.)
    const near = (u0: number, u1: number, o: number, r: (t: { r: number }) => number) => posts.some((u) => u > u0 - 0.6 && u < u1 + 0.6) || trees.some((t) => { const q = out(t.x, t.z), u = uOf(t.x, t.z), k = r(t); return q > -1 && q < o + k && u > u0 - k - 0.3 && u < u1 + k + 0.3; });
    const P: number[] = [], put = (k: keyof typeof SCK, a: number, e: number, y0: number, y1: number, o: number, v: number) => { P.push(SCK[k], ...[a, e, y0, y1, o].map(sfCm), v); n[k]++; };
    const v = Math.floor(at(1) * 60);
    // The longest stretch of u0..u1 with no post or trunk in it, at least `least` long.
    const span = (u0: number, u1: number, least: number): [number, number] | null => {
      const cuts = [...posts, ...trees.filter((t) => { const q = out(t.x, t.z); return q > -1 && q < 1.75; }).map((t) => uOf(t.x, t.z))].filter((u) => u > u0 - 0.5 && u < u1 + 0.5).sort((p, q) => p - q), ends = [u0, ...cuts.flatMap((u) => [u - 0.5, u + 0.5]), u1];
      let best: [number, number] | null = null; for (let i = 0; i < ends.length; i += 2) if (ends[i + 1] - ends[i] > Math.max(least, best ? best[1] - best[0] : 0)) best = [ends[i], ends[i + 1]];
      return best;
    };
    const canopy = (u0: number, u1: number, least: number) => {
      const y = Math.max(3.5, doorTop), S = b.done.includes("awning") || y > 4.4 ? null : span(Math.max(0.3, u0), Math.min(w - 0.3, u1), least); if (!S) return false;
      const o = Math.max(0, most(S[0], S[1], y - 0.7, y + 0.75)); if (o > 0.4 || wall((S[0] + S[1]) / 2, y + 0.6) < -0.45) return false;
      put("canopy", ...S, y, 0, o, v); return true;
    };
    const blade = () => { for (const u of at(2) < 0.5 ? [0.6, w - 0.6] : [w - 0.6, 0.6]) { const o = Math.max(0, most(u - 0.12, u + 0.12, 2.75, 4.5)); if (wall(u, 4.4) > -0.35 && o < 0.5 && Math.abs(u - du) > half + 0.2 && !near(u - 0.2, u + 0.2, 1.6, (t) => Math.min(1.7, t.r))) {
      // (The picture whose nearest copy is furthest off.)
      const far = (t: number) => Math.min(1e4, ...hung.filter((q) => q.t === t).map((q) => Math.hypot(q.x - x, q.z - z))), t = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (k + signed) % 8).sort((p, q) => far(q) - far(p))[0];
      put("blade", u, u, 2.85, 4.3, o, t + 8 * (v % 6)); hung.push({ x, z, t }); return true;
    } } return false; };
    if (CK_HOTELS.includes(b.type)) canopy(du - 4.6, du + 4.6, 2.4);
    else if (CK_HALLS.includes(b.type)) canopy(0.6, w - 0.6, 4);
    // A train painted along a freight house, on a band of wall with nothing on it.
    if (CK_FREIGHT.includes(b.type) && w > 9.5 && b.year < 1950 && !trains.some((t) => Math.hypot(t.x - x, t.z - z) < 130)) for (let y = 3.7; y < Math.min(16, b.floors * 3.8); y += 0.15) {
      const e = 1.15, o = Math.max(0, most(0.6, w - 0.6, y - 0.15, y + e + 0.14)); if (o > 0.12 || [0.1, 0.3, 0.5, 0.7, 0.9].some((k) => [0.1, 0.9].some((j) => o - wall(w * k, y + e * j) > 0.2))) continue;
      put("train", 0.7, w - 0.7, y, y + e, o, v); trains.push({ x, z }); break;
    }
    if (b.shop) {
      shops++; const was = P.length, r = at(3), odds = modern ? 0.34 : 0.62;
      if (!P.length && r < odds) { const first = at(4) < (last === "canopy" ? 0 : 0.3), ok = first ? canopy(0.3, Math.min(w - 0.3, 9.5), 3) && "canopy" : blade() && "blade"; last = ok || ((first ? blade() && "blade" : last !== "canopy" && canopy(0.3, Math.min(w - 0.3, 9.5), 3) && "canopy") || ""); } else last = "";
      if (P.length > was) signed++;
    } else {
      last = "";
      if (E && !E.way?.rise && at(6) < 0.5 && b.year < 1940) { const y = Math.max(2.1, Math.min(2.5, doorTop - 0.7)), a = du - half - 0.45, e = du + half + 0.45, o = wall(a, y); if (a > 0.3 && e < w - 0.3 && o > -0.3 && Math.abs(wall(e, y) - o) < 0.05 && clear(a - 0.25, a + 0.25, y - 0.5, y + 0.6, o + 0.1) && clear(e - 0.25, e + 0.25, y - 0.5, y + 0.6, o + 0.1)) put("globes", a, e, y, y, o, v); }
    }
    // A clock on a bracket at a street corner: 180 m from every other clock, and 260 m from the next of its own kind.
    if (CK_CLOCKS.includes(b.type) && b.flank.includes("street") && b.floors > 1 && clocks.every((c) => Math.hypot(c.x - x, c.z - z) > (c.own ? 260 : 180))) {
      const [cx, cz] = frontPt(b.side, b.flank[0] === "street" ? b.a0 : b.a1, 0), u = uOf(h.ox + cx, h.oz + cz) < w / 2 ? 1.1 : w - 1.1, o = Math.max(0, most(u - 0.9, u + 0.9, 4.6, 7.2));
      if (o < 0.6 && !near(u - 0.8, u + 0.8, 2, (t) => t.r)) { put("clock", u, u, 5.7, 0, o, v); clocks.push({ x, z, own: true }); }
    }
    if (P.length) { dressed++; C.blocks[h.block].push(rowOf({ k: "gctSign", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], w: sfCm(w), p: P } as Recipe)); }
  }
  let posters = 0;
  for (const { h, x, z, rot, y, size } of sfWalls(houses, meshOf, 90)) C.blocks[h.block].push(rowOf({ k: "gctPoster", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], y: sfCm(y), w: sfCm(size), v: posters++ } as Recipe));
  console.log(`${dressed} fronts dressed, ${signed} of ${shops} shops with a sign (${Object.entries(n).map(([k, c]) => `${k} ${c}`).join(", ")}), ${posters} posters on walls, ${shifted} doors moved`);
}
