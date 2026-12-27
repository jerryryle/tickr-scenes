// What Saguaro Springs hangs on its buildings, once those stand (tools/streets.ts): painted signs over shop fronts, a few murals on plain walls, paper
// lanterns along flat tops, strings of chillies by front doors, swags of coloured lamps and bougainvillea. Each piece goes where the building has a wall or
// a top for it and nothing in its way, and many buildings have none.
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { FACADE, FACADE_KINDS } from "../src/facadetiles.ts";
import { CURB_H } from "../src/grid.ts";
import { SAG_ASPECT } from "../src/city-desert/saguaro-springs-look.ts";
import { sfCm, sfFront, sfHit, sfIn, streetFronts } from "./streetfronts.ts";

const SPRUNG = { picture: 0, lantern: 1, chilli: 2, swag: 3, bloom: 4 };   // (src_world/designs/dress/desert-saguaro-springs.ts SAG_HUNG)
const SPRUNG_PLAIN: number[] = [FACADE.BLANK, FACADE.VICT_PLAIN];   // (the tiles with no window)

export function streetSprings(F: CityFile, C: CityFileContents) {
  const { houses, shifted, meshOf } = streetFronts(F, C), n = Object.fromEntries(Object.keys(SPRUNG).map((k) => [k, 0])) as Record<keyof typeof SPRUNG, number>;
  const hung: { x: number; z: number; k: string; t: number }[] = [];
  const ways: [number, number, number][] = [];   // (a point every half metre along the way in to each front door, and its block)
  let dressed = 0, shops = 0, signed = 0, murals = 0;
  for (const h of houses) {
    const { b } = h; if (!b.floors) continue;
    const { w, rot, c, q, x, z, p, N, U0, U1, Y0, Y1, O, wall, clear, most, E, du, half, at } = sfFront(h, meshOf, C, 0x5a6), P: number[] = [];
    const put = (k: keyof typeof SPRUNG, a: number, e: number, y0: number, y1: number, o: number, v: number) => { P.push(SPRUNG[k], ...[a, e, y0, y1, o].map(sfCm), v); n[k]++; };
    const far = (k: string, t: number) => Math.min(1e4, ...hung.filter((g) => g.k === k && (t < 0 || g.t === t)).map((g) => Math.hypot(g.x - x, g.z - z)));
    // (Of the pictures from..to, the one whose nearest copy is furthest off.)
    const look = (from: number, to: number) => { const l = Array.from({ length: to - from }, (_, i) => from + (i + Math.floor(at(1) * (to - from))) % (to - from)); return l.sort((a, e) => far("picture", e) - far("picture", a))[0]; };
    const glass = (u0: number, u1: number, y0: number, y1: number, o: number) => { const A = h.aux; if (A) for (let i = 0; i < N; i++) if (A[i * 9 + 2] >= 0 && !SPRUNG_PLAIN.includes(A[i * 9 + 2] % FACADE_KINDS) && O[i] > o && U1[i] > u0 && U0[i] < u1 && Y1[i] > y0 && Y0[i] < y1) return true; return false; };
    // How far out a flat plain wall stands over u0..u1 and y0..y1, or null where the wall there is not flat, has a window or has something before it.
    const plain = (u0: number, u1: number, y0: number, y1: number) => {
      if (u0 < 0.2 || u1 > w - 0.2 || (y0 < 3.1 && u1 > du - 1.7 && u0 < du + 1.7)) return null;   // (A delivery's wide doors stand up to 1.4 m either side of the door's middle.)
      const os = [0.03, 0.27, 0.5, 0.73, 0.97].flatMap((k) => [0.05, 0.5, 0.95].map((j) => wall(u0 + (u1 - u0) * k, y0 + (y1 - y0) * j))), lo = Math.min(...os), hi = Math.max(...os);
      return hi - lo < 0.05 && lo > -4 && clear(u0, u1, y0, y1, hi + 0.04) && !glass(u0, u1, y0, y1, lo - 0.05) ? hi : null;
    };
    // The first height from y0 up to y1 with a plain wall for a piece pw by ph m, as near the middle as it goes.
    const place = (pw: number, ph: number, y0: number, y1: number) => {
      for (let y = y0; y <= y1; y += 0.2) for (let i = 0; i <= (w - pw) / 0.5; i++) { const u = w / 2 + (i % 2 ? 1 : -1) * ((i + 1) >> 1) * 0.5, o = plain(u - pw / 2, u + pw / 2, y, y + ph); if (o !== null) return { u, y, o }; }
      return null;
    };
    // The top of the building at u, `back` m behind its front line.
    const topAt = (u: number, back: number) => { const [px, pz] = sfIn(h, x + c * (w / 2 - u) + q * back, z - q * (w / 2 - u) + c * back); return 90 - sfHit(p, [px, 90 + CURB_H, pz], [0, -1, 0]); };

    if (b.shop) {
      shops++;
      const v = look(8, 12), s = far("picture", v) > 60 && at(3) < 0.72 ? [4.4, 3.6, 2.8].map((k) => ({ k, s: k < w - 0.6 ? place(k, k / SAG_ASPECT[v], 2.7, 5.4) : null })).find((g) => g.s) : undefined;
      if (s?.s) { put("picture", s.s.u - s.k / 2, s.s.u + s.k / 2, s.s.y, s.s.y + s.k / SAG_ASPECT[v], s.s.o, v); hung.push({ x, z, k: "picture", t: v }); signed++; }
    }
    if ((b.shop || b.floors > 2) && at(4) < 0.4 && far("mural", -1) > 70) {
      const v = look(0, 8), s = [4.6, 3.6, 2.8].map((k) => ({ k, s: k < w - 0.4 ? place(k, k / SAG_ASPECT[v], 0.9, b.floors * 3) : null })).find((g) => g.s);
      if (s?.s) { put("picture", s.s.u - s.k / 2, s.s.u + s.k / 2, s.s.y, s.s.y + s.k / SAG_ASPECT[v], s.s.o, v); hung.push({ x, z, k: "picture", t: v }, { x, z, k: "mural", t: v }); murals++; }
    }
    for (let o = 0; o <= 7; o += 0.5) ways.push([x + c * (w / 2 - du) - q * o, z - q * (w / 2 - du) - c * o, h.block]);
    // Paper lanterns stand on the flat tops of two buildings in five, each on a level place.
    if (at(5) < 0.42) for (let i = 0, m = Math.min(7, Math.round(w / 2.2)); i < m; i++) { const u = w * (i + 0.5) / m, y = topAt(u, 0.42); if (y > 2.6 && [-0.14, 0.14].every((d) => Math.abs(topAt(u + d, 0.42) - y) < 0.03 && Math.abs(topAt(u, 0.42 + d) - y) < 0.03)) put("lantern", u, u, y, y + 0.44, -0.42, i); }
    // Chillies beside a front door.
    if (E && at(6) < 0.36) { const u = [1, -1].map((k) => du + (at(7) < 0.5 ? k : -k) * (half + 0.4)).find((a) => a > 0.3 && a < w - 0.3 && wall(a, 1.9) > -4 && Math.abs(wall(a, 1.3) - wall(a, 2.2)) < 0.05 && clear(a - 0.2, a + 0.2, 1.1, 2.3, wall(a, 1.9) + 0.05)); if (u !== undefined) put("chilli", u, u, 1.15, 2.2, wall(u, 1.9), Math.floor(at(8) * 3)); }
    // A swag of small lamps along a flat edge or wall over a shop's front.
    if (b.shop && at(9) < 0.65) for (let y = 2.8; y < 4.2; y += 0.1) { const o = most(0.3, w - 0.3, y - 0.45, y + 0.1); if (o < -3 || o > 1 || [0.03, 0.25, 0.5, 0.75, 0.97].some((k) => o - wall(w * k, y) > 0.06)) continue; put("swag", 0.25, w - 0.25, y, y, o, Math.floor(at(10) * 4)); break; }
    // Bougainvillea trails from a flat top down a stretch of plain wall.
    if (at(11) < 0.3) grow: for (const L of [3.6, 2.8, 2]) for (let i = 0; i <= (w - L) / 0.4; i++) {
      const u = at(12) < 0.5 ? L / 2 + i * 0.4 : w - L / 2 - i * 0.4, y = topAt(u, 0.12), o = Math.abs(u - du) < half + 0.4 + L / 2 || y < 2.7 || y > 9 ? null : plain(Math.max(0.21, u - L / 2 + 0.1), Math.min(w - 0.21, u + L / 2 - 0.1), y - 1, y - 0.12);
      if (o === null || [-0.45, -0.2, 0.2, 0.45].some((d) => Math.abs(topAt(u + d * L, 0.12) - y) > 0.08)) continue;
      put("bloom", u - L / 2 + 0.1, u + L / 2 - 0.1, y - (y > 4 && plain(Math.max(0.21, u - L / 2 + 0.1), Math.min(w - 0.21, u + L / 2 - 0.1), y - 1.8, y - 1) !== null ? 1.8 : 1), y, o, Math.floor(at(14) * 6)); break grow;
    }
    if (P.length) { dressed++; C.blocks[h.block].push(rowOf({ k: "sagFront", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], w: sfCm(w), p: P } as Recipe)); }
  }
  // A garden wall that a door's way in crosses comes down, and pots or a cactus standing in it go.
  let walls = 0, gone = 0;
  const inWay = (r: Recipe, by: number) => ways.some(([px, pz]) => Math.hypot(px - r.at![0], pz - r.at![1]) < by);
  for (const l of [...Object.values(C.blocks), ...Object.values(C.streets)]) for (let j = l.length - 1; j >= 0; j--) if (l[j][0] === "sagPots" || l[j][0] === "sagPlant") { const r = recipeOf(l[j]); if (r.y === undefined && inWay(r, l[j][0] === "sagPots" ? 1.4 : 0.95)) { l.splice(j, 1); gone++; } }
  for (const [i, l] of Object.entries(C.blocks)) for (let j = l.length - 1; j >= 0; j--) if (l[j][0] === "sagWall") {
    const r = recipeOf(l[j]), [wx, wz, wr] = r.at!, L = (r.len as number) / 2 + 0.8;
    if (ways.some(([px, pz, k]) => k === +i && Math.abs((px - wx) * Math.cos(wr) - (pz - wz) * Math.sin(wr)) < L && Math.abs((px - wx) * Math.sin(wr) + (pz - wz) * Math.cos(wr)) < 0.6)) { l.splice(j, 1); walls++; }
  }
  console.log(`${walls} garden walls across a door's way taken down, ${gone} pots and cactus out of one`);
  console.log(`${dressed} fronts dressed, ${signed} of ${shops} shops with a sign, ${murals} murals (${Object.entries(n).map(([k, m]) => `${k} ${m}`).join(", ")}), ${shifted} doors moved`);
}
