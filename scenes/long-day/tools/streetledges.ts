// What Red Rock and Dry Gulch hang on their buildings, once those stand (tools/streets.ts): in Red Rock framed pictures of the canyon on plain walls, long signs of carved timber, signs with
// an emblem on brackets over the pavement, and copper lanterns by front doors. Each goes where the building has a wall for it and nothing in its way.
import type { CityFile, CityFileContents } from "../src/cityfile.ts";
import { rowOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { FACADE, FACADE_KINDS } from "../src/facadetiles.ts";
import { BLOCK } from "../src/grid.ts";
import { BKP_BOARDS, BKP_SIGNS } from "../src/city-brick/brickport-look.ts";
import { FFL_BOARDS, FFL_SIGNS } from "../src/city-brick/foundry-falls-look.ts";
import { MBK_BOARDS, MBK_SIGNS } from "../src/city-brick/millbrook-look.ts";
import { STE_BOARDS, STE_SIGNS } from "../src/city-brick/steelton-look.ts";
import { FOG_BOARDS, FOG_SIGNS } from "../src/city-coastal/fogcrest-look.ts";
import { GOL_BOARDS, GOL_SIGNS } from "../src/city-coastal/golden-hollow-look.ts";
import { TPK_BOARDS, TPK_SIGNS } from "../src/city-coastal/twin-peaks-bay-look.ts";
import { SCL_BOARDS, SCL_SIGNS } from "../src/city-coastal/seacliff-look.ts";
import { CDJ_BOARDS, CDJ_SIGNS } from "../src/city-mainstreet/cedar-junction-look.ts";
import { ELM_BOARDS, ELM_SIGNS } from "../src/city-mainstreet/elm-grove-look.ts";
import { GRY_BOARDS, GRY_SIGNS } from "../src/city-port/gray-haven-look.ts";
import { PLE_BOARDS, PLE_SIGNS } from "../src/city-mainstreet/pleasantville-look.ts";
import { MPF_BOARDS, MPF_SIGNS } from "../src/city-mainstreet/maple-falls-look.ts";
import { WIL_BOARDS, WIL_SIGNS } from "../src/city-mainstreet/willow-creek-look.ts";
import { RAI_BOARDS, RAI_SIGNS } from "../src/city-port/rainier-bay-look.ts";
import { PUG_BOARDS, PUG_SIGNS } from "../src/city-port/puget-point-look.ts";
import { NOR_BOARDS, NOR_SIGNS } from "../src/city-port/north-harbor-look.ts";
import { FYP_BOARDS, FYP_SIGNS } from "../src/city-port/ferryport-look.ts";
import { DGU_BOARDS, DGU_SIGNS } from "../src/city-desert/dry-gulch-look.ts";
import { RRK_BOARDS, RRK_SIGNS } from "../src/city-desert/red-rock-look.ts";
import { TOWNS } from "./streettowns.ts";
import { sfCm, sfFront, streetFronts } from "./streetfronts.ts";

const LEDGED = { picture: 0, board: 1, blade: 2, lantern: 3 };   // (src_world/designs/dress/desert-red-rock.ts RRK_HUNG)
// Each town's kind of piece, its emblems and the colours of its boards, and how many pictures it has (none: it hangs no picture).
const LEDGE_TOWNS: Record<string, { k: string; signs: number; boards: number[]; pictures: number }> = { "desert-red-rock": { k: "rrkFront", signs: RRK_SIGNS, boards: RRK_BOARDS, pictures: 7 }, "brick-brickport": { k: "bkpFront", signs: BKP_SIGNS, boards: BKP_BOARDS, pictures: 0 }, "brick-foundry-falls": { k: "fflFront", signs: FFL_SIGNS, boards: FFL_BOARDS, pictures: 0 }, "brick-millbrook": { k: "mbkFront", signs: MBK_SIGNS, boards: MBK_BOARDS, pictures: 0 }, "brick-steelton": { k: "steFront", signs: STE_SIGNS, boards: STE_BOARDS, pictures: 0 }, "coastal-fogcrest": { k: "fogFront", signs: FOG_SIGNS, boards: FOG_BOARDS, pictures: 0 }, "coastal-golden-hollow": { k: "golFront", signs: GOL_SIGNS, boards: GOL_BOARDS, pictures: 0 }, "coastal-twin-peaks-bay": { k: "tpkFront", signs: TPK_SIGNS, boards: TPK_BOARDS, pictures: 0 }, "coastal-seacliff": { k: "sclFront", signs: SCL_SIGNS, boards: SCL_BOARDS, pictures: 0 }, "mainstreet-cedar-junction": { k: "cdjFront", signs: CDJ_SIGNS, boards: CDJ_BOARDS, pictures: 0 }, "mainstreet-elm-grove": { k: "elmFront", signs: ELM_SIGNS, boards: ELM_BOARDS, pictures: 0 }, "port-gray-haven": { k: "gryFront", signs: GRY_SIGNS, boards: GRY_BOARDS, pictures: 0 }, "mainstreet-pleasantville": { k: "pleFront", signs: PLE_SIGNS, boards: PLE_BOARDS, pictures: 0 }, "mainstreet-maple-falls": { k: "mpfFront", signs: MPF_SIGNS, boards: MPF_BOARDS, pictures: 0 }, "mainstreet-willow-creek": { k: "wilFront", signs: WIL_SIGNS, boards: WIL_BOARDS, pictures: 0 }, "port-rainier-bay": { k: "raiFront", signs: RAI_SIGNS, boards: RAI_BOARDS, pictures: 0 }, "port-puget-point": { k: "pugFront", signs: PUG_SIGNS, boards: PUG_BOARDS, pictures: 0 }, "port-north-harbor": { k: "norFront", signs: NOR_SIGNS, boards: NOR_BOARDS, pictures: 0 }, "port-ferryport": { k: "fypFront", signs: FYP_SIGNS, boards: FYP_BOARDS, pictures: 0 }, "desert-dry-gulch": { k: "dguFront", signs: DGU_SIGNS, boards: DGU_BOARDS, pictures: 0 } };
const LEDGE_PLAIN: number[] = [FACADE.BLANK, FACADE.VICT_PLAIN];   // (the tiles with no window)

export function streetLedges(F: CityFile, C: CityFileContents) {
  const K = LEDGE_TOWNS[F.id]; const { houses, things, shifted, meshOf } = streetFronts(F, C), n = Object.fromEntries(Object.keys(LEDGED).map((k) => [k, 0])) as Record<keyof typeof LEDGED, number>;
  const hung: { x: number; z: number; k: string; t: number }[] = [], gallery = (TOWNS[F.id].quarter?.at ?? (() => false)), rows = (C.outskirts ?? []).filter((r) => r[0] !== K.k);
  let dressed = 0, shops = 0, signed = 0;
  for (const h of houses) {
    const { b } = h; if (!b.floors) continue;
    const { w, rot, x, z, N, U0, U1, Y0, Y1, O, uOf, out, wall, clear, most, E, du, half, posts, at } = sfFront(h, meshOf, C, 0x7ed), P: number[] = [], art = gallery(x, z);
    const put = (k: keyof typeof LEDGED, a: number, e: number, y0: number, y1: number, o: number, v: number) => { P.push(LEDGED[k], ...[a, e, y0, y1, o].map(sfCm), v); n[k]++; };
    const far = (k: string, t: number) => Math.min(1e4, ...hung.filter((g) => g.k === k && (t < 0 || g.t === t)).map((g) => Math.hypot(g.x - x, g.z - z)));
    // (The look whose nearest copy is furthest off.)
    const look = (k: string, of: number) => Array.from({ length: of }, (_, i) => (i + Math.floor(at(1) * of)) % of).sort((a, e) => far(k, e) - far(k, a))[0];
    const glass = (u0: number, u1: number, y0: number, y1: number, o: number) => { const A = h.aux; if (A) for (let i = 0; i < N; i++) if (A[i * 9 + 2] >= 0 && !LEDGE_PLAIN.includes(A[i * 9 + 2] % FACADE_KINDS) && O[i] > o && U1[i] > u0 && U0[i] < u1 && Y1[i] > y0 && Y0[i] < y1) return true; return false; };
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
    const sign = b.shop ? look("sign", K.signs) + K.signs * Math.floor(at(4) * K.boards.length) : 0;
    if (b.shop) {
      shops++; let got = false;
      if (at(3) < 0.6) { const s = [4.6, 3.6, 2.8].map((k) => ({ k, s: k < w - 0.5 ? place(k, k * 0.24, 2.7, 5) : null })).find((g) => g.s); if (s?.s) { put("board", s.s.u - s.k / 2, s.s.u + s.k / 2, s.s.y, s.s.y + s.k * 0.24, s.s.o, sign); got = true; } }
      if ((!got || at(6) < 0.3) && at(5) < 0.8) for (const u of at(2) < 0.5 ? [0.55, w - 0.55] : [w - 0.55, 0.55]) {
        const y = 2.75, e = y + 0.95, o = Math.max(-0.3, most(u - 0.14, u + 0.14, y - 0.05, e + 0.24));
        if (o < 0.1 && Math.abs(wall(u, e + 0.16) - o) < 0.12 && Math.abs(u - du) > half + 0.3 && !posts.some((g) => Math.abs(g - u) < 0.5) && !things.some((t) => Math.abs(uOf(t.x, t.z) - u) < 0.4 + t.r && out(t.x, t.z) < o + 1.7 && out(t.x, t.z) > -1)) { put("blade", u, u, y, e, o, sign); got = true; break; }
      }
      if (got) { signed++; hung.push({ x, z, k: "sign", t: sign % K.signs }); }
    }
    if (K.pictures && (b.shop || b.floors > 2 || art) && at(7) < (art ? 0.8 : 0.36) && far("picture", -1) > (art ? 12 : 45)) {
      const t = look("picture", K.pictures), s = [4.4, 3.4, 2.4].map((k) => ({ k, s: k < w - 0.4 ? place(k, k * 0.56, 0.9, Math.max(1, (b.floors - 1) * 3)) : null })).find((g) => g.s);
      if (s?.s && !P.some((_, i) => i % 7 === 0 && P[i + 1] < s.s!.u + s.k / 2 + 0.2 && P[i + 2] > s.s!.u - s.k / 2 - 0.2 && P[i + 3] < s.s!.y + s.k * 0.56 + 0.4 && P[i + 4] > s.s!.y - 0.2)) { put("picture", s.s.u - s.k / 2, s.s.u + s.k / 2, s.s.y, s.s.y + s.k * 0.56, s.s.o, t + K.pictures * Math.floor(at(8) * 14)); hung.push({ x, z, k: "picture", t }); }
    }
    if (E && at(9) < 0.6) for (const k of at(10) < 0.4 ? [1, -1] : [at(11) < 0.5 ? 1 : -1]) {
      const u = du + k * (half + 0.42); if (u < 0.35 || u > w - 0.35) continue;
      const o = wall(u, 2.1); if (o > -4 && clear(u - 0.25, u + 0.25, 1.8, 2.8, o + 0.05) && Math.abs(wall(u, 2.4) - o) < 0.12) put("lantern", u, u, 2.15, 2.15, o, 0);
    }
    // (It goes in the outskirts list, whose pieces each stand on the ground under them: a slope's blocks have no one height.)
    if (P.length) { dressed++; rows.push(rowOf({ k: K.k, t: [Math.floor(x / BLOCK), Math.floor(z / BLOCK)], at: [sfCm(x), sfCm(z), Math.round(rot * 1e6) / 1e6], w: sfCm(w), p: P } as Recipe)); }
  }
  C.outskirts = rows;
  console.log(`${dressed} fronts dressed, ${signed} of ${shops} shops with a sign (${Object.entries(n).map(([k, m]) => `${k} ${m}`).join(", ")}), ${shifted} doors moved`);
}
