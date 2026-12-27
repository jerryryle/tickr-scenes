// What Sun Mesa hangs on its buildings, once those stand (tools/streets.ts): neon words on boards or in letters on a roof, neon pictures, upright signs
// with an arrow, and bulbs and tubes along flat edges. The Strip has them on nearly every front, the other shopping streets on about half, and houses
// have a porch lamp at most. Each piece goes where the building has a wall or a roof for it and nothing in its way.
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { FACADE, FACADE_KINDS } from "../src/facadetiles.ts";
import { CURB_H } from "../src/grid.ts";
import { SMN_WORDS } from "../src/city-desert/sun-mesa-look.ts";
import { TOWNS } from "./streettowns.ts";
import { sfCm, sfFront, sfHit, sfIn, streetFronts } from "./streetfronts.ts";

const NEONS = { word: 0, letters: 1, bulbs: 2, tubes: 3, arrow: 4, picture: 5, lamp: 6 };   // (src_world/designs/dress/desert-sun-mesa.ts SMN_HUNG)
// The words of SMN_WORDS that a building may say, by its type.
const NEON_SAYS: Record<string, string[]> = {
  casinohall: ["CASINO", "LUCKY", "STARS", "SHOW"], roadcabins: ["MOTEL", "ROOMS"], fuelstop: ["GAS", "TIRES", "GARAGE"], bowlhall: ["BOWL", "MOVIES", "SHOW"], rocketstop: ["EATS", "ROCKET", "DINER", "SODA", "ORBIT", "TACOS"],
  sidinghotel: ["ROOMS"], linerhotel: ["MOTEL", "ROOMS", "ORBIT"], drumhotel: ["ORBIT", "STARS", "CASINO", "ROCKET"], mirrorhotel: ["CASINO", "LUCKY", "SHOW"], fancyhotel: ["CASINO", "STARS", "LUCKY"], sunburstblock: ["BANK", "ROOMS", "SHOW"],
  hangarworks: ["GARAGE", "TIRES"], hutshops: ["TIRES", "BAIT", "BOOTS", "SPURS", "LAMPS"], boxshops: ["SOLAR", "CAFE", "BOOKS", "TACOS"], suntower: ["SOLAR"], giantshop: [], rangecivic: [], rangeoffice: [],
};
const NEON_TRADES = ["PIES", "CAFE", "HATS", "BOOTS", "RECORDS", "BOOKS", "TOYS", "LAMPS", "SODA", "SPURS", "DONUTS", "BAIT"];
const NEON_LOUD = ["casinohall", "rocketstop", "bowlhall", "drumhotel", "mirrorhotel", "fancyhotel", "fuelstop"];
const NEON_PLAIN: number[] = [FACADE.BLANK, FACADE.VICT_PLAIN];   // (the tiles with no window)
const neonWide = (word: string) => word.length * 0.725 - 0.225;   // a word's width at letters 1 m tall

export function streetNeon(F: CityFile, C: CityFileContents) {
  const { houses, things, shifted, meshOf } = streetFronts(F, C), n = Object.fromEntries(Object.keys(NEONS).map((k) => [k, 0])) as Record<keyof typeof NEONS, number>;
  const hung: { x: number; z: number; k: string; t: number }[] = [], strip = TOWNS[F.id].quarter!.at;
  let dressed = 0, shops = 0, signed = 0;
  for (const h of houses) {
    const { b } = h; if (!b.floors) continue;
    const { w, rot, c, q, x, z, p, N, U0, U1, Y0, Y1, O, uOf, out, wall, clear, most, E, du, half, posts, at } = sfFront(h, meshOf, C, 0x4e0), P: number[] = [], bright = strip(x, z);
    const put = (k: keyof typeof NEONS, a: number, e: number, y0: number, y1: number, o: number, v: number) => { P.push(NEONS[k], ...[a, e, y0, y1, o].map(sfCm), v); n[k]++; };
    const far = (k: string, t: number) => Math.min(1e4, ...hung.filter((g) => g.k === k && (t < 0 || g.t === t)).map((g) => Math.hypot(g.x - x, g.z - z)));
    // (Of these looks, the one whose nearest copy is furthest off.)
    const look = (k: string, of: number[]) => of.map((_, i) => of[(i + Math.floor(at(1) * of.length)) % of.length]).sort((a, e) => far(k, e) - far(k, a))[0];
    const glass = (u0: number, u1: number, y0: number, y1: number, o: number) => { const A = h.aux; if (A) for (let i = 0; i < N; i++) if (A[i * 9 + 2] >= 0 && !NEON_PLAIN.includes(A[i * 9 + 2] % FACADE_KINDS) && O[i] > o && U1[i] > u0 && U0[i] < u1 && Y1[i] > y0 && Y0[i] < y1) return true; return false; };
    // How far out a flat plain wall stands over u0..u1 and y0..y1, or null where the wall there is not flat, has a window or has something before it.
    const plain = (u0: number, u1: number, y0: number, y1: number) => {
      if (u0 < 0.15 || u1 > w - 0.15 || (y0 < 3.1 && u1 > du - 1.7 && u0 < du + 1.7)) return null;   // (A delivery's wide doors stand up to 1.4 m either side of the door's middle.)
      const os = [0.03, 0.27, 0.5, 0.73, 0.97].flatMap((k) => [0.05, 0.5, 0.95].map((j) => wall(u0 + (u1 - u0) * k, y0 + (y1 - y0) * j))), lo = Math.min(...os), hi = Math.max(...os);
      return hi - lo < 0.09 && lo > -5 && clear(u0, u1, y0, y1, hi + 0.04) && !glass(u0, u1, y0, y1, lo - 0.05) ? hi : null;
    };
    const place = (pw: number, ph: number, y0: number, y1: number) => {
      for (let y = y0; y <= y1; y += 0.2) for (let i = 0; i <= (w - pw) / 0.5; i++) { const u = w / 2 + (i % 2 ? 1 : -1) * ((i + 1) >> 1) * 0.5, o = plain(u - pw / 2, u + pw / 2, y, y + ph); if (o !== null) return { u, y, o }; }
      return null;
    };
    // The top of the building at u, `back` m behind its front line, and whether it is level from a to e there with nothing standing before it.
    const topAt = (u: number, back: number) => { const [px, pz] = sfIn(h, x + c * (w / 2 - u) + q * back, z - q * (w / 2 - u) + c * back); return 90 - sfHit(p, [px, 90 + CURB_H, pz], [0, -1, 0]); };
    const level = (a: number, e: number, back: number) => { const l = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => topAt(a + (e - a) * k, back)), lo = Math.min(...l); return lo > 2.8 && Math.max(...l) - lo < 0.06 ? lo : null; };
    const loud = NEON_LOUD.includes(b.type), says = NEON_SAYS[b.type] ?? (b.shop ? NEON_TRADES : []), high = Math.min(40, b.floors * 3.4 + 3);
    if (b.shop) shops++;
    const talk = says.length > 0 && at(3) < (bright ? 0.95 : loud ? 0.8 : 0.5) && far("sign", -1) > (bright ? 10 : 20);
    if (talk) {
      const t = look("word", says.map((k) => SMN_WORDS.indexOf(k))), W = neonWide(SMN_WORDS[t]), v = Math.floor(at(4) * 6) + 6 * Math.floor(at(5) * 6) + 36 * t;
      // Letters on the roof, on a flat top, or else a board on the wall.
      const roof = at(6) < (loud ? 0.7 : 0.3) ? [2.6, 2.1, 1.6, 1.2].map((k) => { const l = W * k + 0.5; for (let i = 0; l < w - 0.5 && i <= (w - l) / 0.6; i++) for (const back of [0.5, 1.2]) { const a = Math.max(0.2, Math.min(w - l - 0.2, (w - l) / 2 + (i % 2 ? 1 : -1) * ((i + 1) >> 1) * 0.6)), y = level(a, a + l, back); if (y !== null && y < 34 && level(a, a + l, back + 0.3) !== null && clear(a, a + l, y + 0.1, y + k + 0.6, -back)) return { a, l, y, k, back }; } return null; }).find((g) => g) : undefined;
      if (roof) { put("letters", roof.a, roof.a + roof.l, roof.y, roof.y + roof.k + 0.5, -roof.back, v); signed++; hung.push({ x, z, k: "word", t }, { x, z, k: "sign", t: 0 }); }
      else { const s = [1.7, 1.35, 1.05, 0.8].map((k) => ({ k, s: W * k + 0.9 < w - 0.3 ? place(W * k + 0.9, k * 1.6, 2.7, high) : null })).find((g) => g.s); if (s?.s) { const l = W * s.k + 0.9; put("word", s.s.u - l / 2, s.s.u + l / 2, s.s.y, s.s.y + s.k * 1.6, s.s.o, v); signed++; hung.push({ x, z, k: "word", t }, { x, z, k: "sign", t: 0 }); } }
    }
    if ((b.shop || loud) && at(7) < (bright ? 0.6 : 0.22) && far("pic", -1) > (bright ? 24 : 60)) {
      const t = look("pic", [0, 1, 2, 3, 4, 5, 6, 7]), s = [3, 2.4, 1.8].map((k) => ({ k, s: place(k + 0.1, k + 0.1, 2.6, high + 1) })).find((g) => g.s && !P.some((_, i) => i % 7 === 0 && P[i] < 2 && Math.abs((P[i + 1] + P[i + 2]) / 2 - g.s!.u) < (P[i + 2] - P[i + 1]) / 2 + g.k / 2 + 0.2 && P[i + 3] < g.s!.y + g.k && P[i + 4] > g.s!.y));
      if (s?.s) { put("picture", s.s.u, s.s.u, s.s.y + 0.05, s.s.y + 0.05 + s.k, s.s.o, t + 8 * Math.floor(at(8) * 12)); hung.push({ x, z, k: "pic", t }); }
    }
    if (b.shop && at(9) < (bright ? 0.5 : 0.24) && far("arrow", -1) > (bright ? 24 : 40)) for (const u of at(2) < 0.5 ? [0.5, w - 0.5] : [w - 0.5, 0.5]) {
      const y = 3.2, e = y + 3 + 1.2 * at(10), o = Math.max(-0.25, most(u - 0.16, u + 0.16, y - 0.1, e + 0.1));
      if (o < 0.12 && wall(u, e - 0.4) > -0.4 && wall(u, y + 1.3) > -0.4 && !posts.some((g) => Math.abs(g - u) < 0.8) && !things.some((t) => Math.abs(uOf(t.x, t.z) - u) < 0.8 + t.r && out(t.x, t.z) < o + 1.8 && out(t.x, t.z) > -1) && !P.some((_, i) => i % 7 === 0 && P[i + 1] < u + 0.3 && P[i + 2] > u - 0.3)) { put("arrow", u, u, y, e, o, Math.floor(at(11) * 30)); hung.push({ x, z, k: "arrow", t: 0 }); break; }
    }
    // Bulbs or tubes along a flat edge, high up on the loud ones and over the shop windows on the others.
    if ((b.shop || loud) && at(12) < (bright ? 0.9 : loud ? 0.7 : 0.34)) for (let y = loud ? high : 4.6, got = false; y > 2.7 && !got; y -= 0.1) {
      const o = most(0.2, w - 0.2, y - 0.12, y + 0.12); if (o < -3 || o > 1.2 || [0.02, 0.2, 0.35, 0.5, 0.65, 0.8, 0.98].some((k) => o - wall(w * k, y) > 0.05)) continue;
      if (P.some((_, i) => i % 7 === 0 && P[i] !== 1 && P[i + 3] < y + 0.5 && P[i + 4] > y - 0.5)) continue;
      if (at(13) < (loud ? 0.65 : 0.3)) put("bulbs", 0.2, w - 0.2, y, y, o, 0); else put("tubes", 0.2, w - 0.2, y, y, o, Math.floor(at(14) * 18)); got = true;
    }
    if (!b.shop && !loud && E && at(15) < 0.5) {
      const u = [1, -1].map((k) => du + (at(16) < 0.5 ? k : -k) * (half + 0.4)).find((a) => a > 0.3 && a < w - 0.3 && wall(a, 2) > -4 && clear(a - 0.2, a + 0.2, 1.8, 2.4, wall(a, 2) + 0.05));
      if (u !== undefined) put("lamp", u, u, 2, 2, wall(u, 2), Math.floor(at(17) * 6));
    }
    if (P.length) { dressed++; C.blocks[h.block].push(rowOf({ k: "smnFront", at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], w: sfCm(w), p: P } as Recipe)); }
  }
  console.log(`${dressed} fronts dressed, ${signed} of ${shops} shops with a sign (${Object.entries(n).map(([k, m]) => `${k} ${m}`).join(", ")}), ${shifted} doors moved`);
}
