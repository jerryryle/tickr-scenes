// What Palm Vista hangs on its buildings, once those stand (tools/streets.ts): stars and neon words on plain walls, posters beside shop windows, upright
// signs, globe lamps by front doors and a line of light under some flat roofs. Each piece goes where the building has a plain wall for it and nothing in
// its way, and most buildings have one piece or none, so that the roofs stay the show.
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { recipeOf, rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { FACADE, FACADE_KINDS } from "../src/facadetiles.ts";
import { sfCm, sfFront, streetFronts } from "./streetfronts.ts";

const PL = { star: 0, word: 1, poster: 2, globe: 3, line: 4, blade: 5 };   // (src_world/designs/dress/desert-palm-vista.ts PVI_HUNG)
// The words of PVI_WORDS that a building may say, by its type: rooms and pools for those who stay, and a lounge or the sun for those who shop.
const PL_WORDS: Record<string, number[]> = { motorcourt: [0, 1, 2, 3], winterhotel: [6, 2, 8], sunlodge: [2, 3, 1], sunslab: [5, 6, 1], wavehotel: [2, 5, 8], starlounge: [4, 9, 4], starcafe: [5, 9, 6], stiltflats: [2, 5], courtflats: [2, 6], canopyshops: [5, 8, 7, 3, 9], goldbank: [5], corralshops: [8, 7] };
const PL_LETTERS = [5, 4, 5, 6, 6, 3, 5, 4, 3, 4];

const PL_PLAIN: number[] = [FACADE.BLANK, FACADE.VICT_PLAIN];   // (the tiles with no window)

export function streetPalms(F: CityFile, C: CityFileContents) {
  const { houses, shifted, meshOf } = streetFronts(F, C), n = Object.fromEntries(Object.keys(PL).map((k) => [k, 0])) as Record<keyof typeof PL, number>;
  const trees: { x: number; z: number }[] = [], hung: { x: number; z: number; k: string; t: number }[] = [];
  for (const rows of Object.values(C.streets)) for (const row of rows) if (row[0] === "pviPalm") { const r = recipeOf(row); trees.push({ x: r.at![0], z: r.at![1] }); }
  let dressed = 0, shops = 0, signed = 0, dark = 0;
  for (const h of houses) {
    const { b } = h; if (!b.floors) continue;
    const { w, rot, x, z, N, U0, U1, Y0, Y1, O, uOf, out, wall, clear, most, E, du, half, posts, at } = sfFront(h, meshOf, C, 0x9a1), P: number[] = [], old = b.year < 1947;
    const put = (k: keyof typeof PL, a: number, e: number, y0: number, y1: number, o: number, v: number) => { P.push(PL[k], ...[a, e, y0, y1, o].map(sfCm), v); n[k]++; };
    const far = (k: string, t: number) => Math.min(1e4, ...hung.filter((q) => q.k === k && (t < 0 || q.t === t)).map((q) => Math.hypot(q.x - x, q.z - z))), note = (k: string, t: number) => { hung.push({ x, z, k, t }); return t; };
    // (Of these looks, the one whose nearest copy is furthest off.)
    const look = (k: string, of: number[]) => note(k, of.map((_, i) => of[(i + Math.floor(at(1) * of.length)) % of.length]).sort((p, q) => far(k, q) - far(k, p))[0]);
    const count = (m: number) => Array.from({ length: m }, (_, i) => i), trunks = trees.map((t) => ({ u: uOf(t.x, t.z), q: out(t.x, t.z) })).filter((t) => t.q > -1 && t.q < 5);
    const glass = (u0: number, u1: number, y0: number, y1: number, o: number) => { const A = h.aux; if (A) for (let i = 0; i < N; i++) if (A[i * 9 + 2] >= 0 && !PL_PLAIN.includes(A[i * 9 + 2] % FACADE_KINDS) && O[i] > o && U1[i] > u0 && U0[i] < u1 && Y1[i] > y0 && Y0[i] < y1) return true; return false; };
    // How far out a flat plain wall stands over u0..u1 and y0..y1, or null where the wall there is not flat, has a window or has something before it.
    const plain = (u0: number, u1: number, y0: number, y1: number) => {
      if (u0 < 0.25 || u1 > w - 0.25 || (y0 < 3.1 && u1 > du - 1.7 && u0 < du + 1.7)) return null;   // (A delivery's wide doors stand up to 1.4 m either side of the door's middle.)
      const os = [0.04, 0.35, 0.65, 0.96].flatMap((p) => [0.04, 0.5, 0.96].map((q) => wall(u0 + (u1 - u0) * p, y0 + (y1 - y0) * q))), lo = Math.min(...os), hi = Math.max(...os);
      return hi - lo < 0.05 && lo > -5 && clear(u0, u1, y0, y1, hi + 0.04) && !glass(u0, u1, y0, y1, lo - 0.05) ? hi : null;
    };
    // A plain wall for a piece pw by ph m, the nearest to height `y` that the front has.
    const place = (pw: number, ph: number, ys: number[]) => {
      for (const y of ys) for (let i = 0, k = Math.floor((w - pw - 0.5) / 0.5); i <= k; i++) { const u = 0.25 + ((i + Math.floor(at(2) * (k + 1))) % (k + 1)) * 0.5, o = plain(u, u + pw, y, y + ph); if (o !== null) return { u: u + pw / 2, y, o }; }
      return null;
    };
    if (b.shop) shops++;
    const words = PL_WORDS[b.type];
    if (!old || b.type === "winterhotel") if (words && at(3) < (b.shop && b.type === "canopyshops" ? 0.3 : 0.75) && far("word", -1) > 45) {
      const v = look("wordof", words), size = [1.3, 1.05, 0.85].map((k) => ({ k, s: place(PL_LETTERS[v] * 0.725 * k + 0.4, k + 0.3, [b.floors * 3 - 1, 4.2, 3.6, 5, 2.6, b.floors * 3 + 0.4]) })).find((q) => q.s);
      if (size?.s) { put("word", size.s.u - 1, size.s.u + 1, size.s.y + 0.15, size.s.y + 0.15 + size.k, size.s.o, v + 10 * Math.floor(at(4) * 4)); note("word", 0); }
    }
    if (!old && b.year < 1967 && !P.length && at(5) < 0.4 && far("star", -1) > 50) { const s = [2.6, 2, 1.5].map((k) => ({ k, s: place(k, k, [b.floors * 3 - 1.6, 3.4, 2.4, 1.2]) })).find((q) => q.s); if (s?.s) put("star", s.s.u, s.s.u, s.s.y, s.s.y + s.k, s.s.o, look("star", count(12))); }
    if (b.shop && at(6) < 0.45 && far("poster", -1) > 30) { const s = place(1.75, 1.9, [0.8, 1.1, 3.6]); if (s) put("poster", s.u, s.u, s.y + 0.1, s.y + 1.8, s.o, look("poster", count(6))); }
    if (b.shop && !old && !P.length && at(7) < 0.6) for (const u of at(2) < 0.5 ? [0.6, w - 0.6] : [w - 0.6, 0.6]) {
      const y = 3.9, e = y + 1.7 + 0.8 * at(8), o = Math.max(-0.2, most(u - 0.14, u + 0.14, y - 0.1, e + 0.4));
      if (o < 0.05 && wall(u, y + 0.3) > -0.3 && wall(u, e - 0.1) > -0.3 && !posts.some((q) => Math.abs(q - u) < 0.8) && !trunks.some((t) => Math.abs(t.u - u) < 0.9 && t.q < o + 1.6)) { put("blade", u, u, y, e, o, look("blade", count(12))); break; }
    }
    if (P.length && b.shop) signed++;
    if (!b.shop && E && at(9) < 0.5) {
      const k = at(10) < 0.5 ? -1 : 1, u = [k, -k].map((q) => du + q * (half + 0.42)).find((q) => q > 0.35 && q < w - 0.35 && wall(q, 2.1) > -4 && clear(q - 0.25, q + 0.25, 1.8, 2.5, wall(q, 2.1) + 0.05));
      if (u !== undefined) put("globe", u, u, 2.1, 0, wall(u, 2.1), Math.floor(at(11) * 6));
    }
    // Under a flat roof's edge, seldom on two buildings in a row.
    let got = false;
    if (!old && at(12) < (dark > 0 ? 0.36 : 0.08)) for (let y = Math.min(b.floors * 3.6 + 2, 60); y > Math.max(2.9, b.floors * 2.5) && !got; y -= 0.1) {
      const o = most(0.3, w - 0.3, y - 0.05, y + 0.19); if (o < -4 || o > 0.9 || [0.04, 0.2, 0.35, 0.5, 0.65, 0.8, 0.96].some((k) => o - wall(w * k, y + 0.07) > 0.05)) continue;
      put("line", 0.12, w - 0.12, y, 0, o, look("line", count(4))); got = true;
    }
    dark = got ? 0 : dark + 1;
    if (P.length) { dressed++; C.blocks[h.block].push(rowOf({ k: "pviFront", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], w: sfCm(w), p: P } as Recipe)); }
  }
  console.log(`${dressed} fronts dressed, ${signed} of ${shops} shops with a sign (${Object.entries(n).map(([k, c]) => `${k} ${c}`).join(", ")}), ${shifted} doors moved`);
}
