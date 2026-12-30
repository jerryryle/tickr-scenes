// Fills Kneadham's lots from its history (docs/histories/kneadham.md): each block's faces are built up with clay models of
// the quarter's own kinds, its trades are ones that the quarter's buildings suit, and the Kiln goes on the green. Everything else on file stays as it is. Run
//   make kneadtown
// and then the steps that "Authoring" in docs/long-day-cities.md gives for doors, furniture, turns and paths. It leaves
// out the buildings that it put there before, so it can be run again after a change to its rules.
import "../src/city.ts";   // (It comes first, since the tables of building types import one another.)
import { CLAY_M, clayFacts } from "../src/clay.ts";
import { CityPlan, fileOf } from "../src/cityplan.ts";
import type { CityFileContents } from "../src/cityfile.ts";
import type { CBlock } from "../src/citygraph.ts";
import { inPoly } from "../src/citygraph.ts";
import { rowOf, recipeOf } from "../src/contents.ts";
import type { Recipe } from "../src/contents.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import { catalogue } from "../src/world.ts";
import { unpackWorld } from "../src/worlddata.ts";
import { cityFileText, cityPath, contentsFileText, contentsPath } from "./cityfiles.ts";
import { PUTTY_GREEN, puttyQuarter } from "./puttytown.ts";
import type { PuttyQuarter } from "./puttytown.ts";

type KtZone = "houses" | "shops" | "works" | "downtown";
type KtBox = [number, number][];
const KT_ID = "putty-kneadham", KT_GAP = 0.25, KT_STRETCH = 0.16;   // (m between two neighbours, and how much a model is stretched or squeezed along a front at most)
// The models of each quarter by zone, each with its weight. A model may be in several quarters only if it has no wall colour of its own.
const KT_MODELS: Record<PuttyQuarter, Record<KtZone, Record<string, number>>> = {
  wheel: {
    houses: { potHouse: 1, jugHouse: 1, bowlPair: 1 }, shops: { potHouse: 1, jugHouse: 1, bowlPair: 1 },
    works: { wheelWorks: 1, potHouse: 0.8, jugHouse: 0.8, bowlPair: 0.8 }, downtown: { potHouse: 1, jugHouse: 1, bowlPair: 1 },
  },
  slabside: {
    houses: { foldHouse: 1, tankHouse: 1, lapRow: 0.7 }, shops: { tuckShop: 1.3, foldHouse: 0.7, tankHouse: 0.7, tallHouse: 0.6 },
    works: { tankHouse: 0.7, tuckShop: 0.5, tallHouse: 0.5, pinWorks: 0.8, lapRow: 0.6 }, downtown: { drapeOffice: 1, tallHouse: 1, cardTower: 0.9, tuckShop: 0.7, cinema: 0.25, rerollFlats: 0.2 },
  },
  pinchbeck: {
    houses: { pinchHouse: 1, gableHouse: 1, earHouse: 0.9, greenHouse: 0, stackHouse: 0.25, rerollFlats: 0.06 }, shops: { bakery: 0.7, cupCafe: 0.5, dentGrocer: 0.8, gableHouse: 0.7, pinchHouse: 0.6, stackHouse: 0.6, potFlats: 0.4 },
    works: { stackHouse: 0.25, potFlats: 0.4, bakery: 0.3, gableHouse: 0.4, pinchHouse: 0.5, dentGrocer: 0.4, cutterDepot: 0.5 }, downtown: { potFlats: 1, thumbTower: 0.9, stackHouse: 0.9, dentGrocer: 0.5, bakery: 0.4, cupCafe: 0.3, rerollFlats: 0.25 },
  },
  coilham: {
    houses: { coilHouse: 1, snailHouse: 1, ropeRow: 0.5 }, shops: { basketShop: 1, coilHouse: 0.6, snailHouse: 0.6, springFlats: 0.5 },
    works: { basketShop: 0.6, springFlats: 0.6, extruderWorks: 0.6, coilHouse: 0.5 }, downtown: { coilTower: 0.9, springFlats: 1, basketShop: 0.8, rerollFlats: 0.25 },
  },
  canes: {
    houses: { flowerHouse: 1, turretHouse: 1, mansard: 0.7 }, shops: { rockShop: 1, flowerHouse: 0.7, turretHouse: 0.6, chequerFlats: 0.5 },
    works: { rockShop: 0.5, mansard: 0.8, chequerFlats: 0.6, slipTanks: 0.6 }, downtown: { caneTower: 1, chequerFlats: 1, rockShop: 0.7, mansard: 0.5, rerollFlats: 0.2 },
  },
  presses: {
    houses: { pressRow: 1.2, rerollFlats: 0.3 }, shops: { pressRow: 0.7, cutterDepot: 0.8, rerollFlats: 0.6 },
    works: { mouldWorks: 1, extruderWorks: 0.9, pinWorks: 1, cutterDepot: 0.9, slipTanks: 0.9, pressRow: 0.35, rerollFlats: 0.15 }, downtown: { rerollFlats: 1, cutterDepot: 0.6, mouldWorks: 0.6 },
  },
  brownend: {
    houses: { heapHouse: 1, rerollFlats: 0.3 }, shops: { heapHouse: 1, rerollFlats: 0.5, wedgeWorks: 0.4 },
    works: { ballYard: 1, wedgeWorks: 1, heapHouse: 0.5 }, downtown: { rerollFlats: 1, heapHouse: 1 },
  },
};
// The trades of each quarter by zone, and the model that a trade is found in where it has one of its own.
const KT_TRADES: Record<PuttyQuarter, Record<KtZone, FacilityId[]>> = {
  wheel: { houses: ["kdHouse"], shops: ["kdPotShop"], works: ["kdPotShop", "kdColourMixer", "kdHouse"], downtown: ["kdPotShop", "kdMuseum"] },
  slabside: { houses: ["kdHouse", "kdHouse", "kdFlats"], shops: ["kdDampLaundry", "kdHatShop", "kdToolShop", "kdStraightening"], works: ["kdRollingMill"], downtown: ["kdPictureHouse", "kdHotel", "kdFlats", "kdColourOffice", "kdHatShop"] },
  pinchbeck: { houses: ["kdHouse", "kdHouse", "kdHouse", "kdHouse", "kdFlats", "kdSchool"], shops: ["kdBakery", "kdCafe", "kdGrocer", "kdEyeShop", "kdStraightening"], works: ["kdCutterWorks", "kdGrocer"], downtown: ["kdCafe", "kdGrocer", "kdFlats", "kdHotel", "kdBakery"] },
  coilham: { houses: ["kdHouse", "kdHouse", "kdFlats"], shops: ["kdButtonShop", "kdDampLaundry", "kdToolShop"], works: ["kdExtruder"], downtown: ["kdFlats", "kdHotel", "kdButtonShop"] },
  canes: { houses: ["kdHouse", "kdHouse", "kdFlats"], shops: ["kdRockShop", "kdRockShop", "kdHatShop", "kdEyeShop"], works: ["kdSlipYard", "kdColourMixer"], downtown: ["kdRockShop", "kdFlats", "kdHotel", "kdMuseum"] },
  presses: { houses: ["kdHouse", "kdFlats"], shops: ["kdCutterWorks", "kdToolShop", "kdFlats"], works: ["kdPressWorks", "kdExtruder", "kdRollingMill", "kdCutterWorks", "kdSlipYard"], downtown: ["kdFlats", "kdCutterWorks"] },
  brownend: { houses: ["kdHouse"], shops: ["kdWedgeYard", "kdFlats"], works: ["kdWedgeYard"], downtown: ["kdFlats"] },
};
const KT_HOME: Partial<Record<FacilityId, string>> = {
  kdBakery: "bakery", kdCafe: "cupCafe", kdGrocer: "dentGrocer", kdSchool: "pinchSchool", kdPictureHouse: "cinema", kdRockShop: "rockShop", kdRollingMill: "pinWorks", kdExtruder: "extruderWorks",
  kdSlipYard: "slipTanks", kdCutterWorks: "cutterDepot", kdPressWorks: "mouldWorks", kdWedgeYard: "wedgeWorks", kdColourMixer: "slipTanks", kdHatShop: "tuckShop", kdDampLaundry: "tankHouse", kdButtonShop: "basketShop",
};
// There is one of each of these in the town, on the block nearest the place given, and all but the school's likes are town halls.
const KT_ONCE: [string, PuttyQuarter, KtZone][] = [["flatHall", "slabside", "downtown"], ["thumbTower", "pinchbeck", "downtown"], ["coilHall", "coilham", "downtown"], ["sliceHall", "canes", "downtown"], ["twistTower", "wheel", "works"], ["greenHouse", "pinchbeck", "houses"]];
const KT_KILN_TURN = 0.92;   // (radians from the Kiln's fire round to its small door, which faces the street)
const KT_KEEP = new Set(["ground", "tree", "landTree", "conifer", "park", "plaza", "rock"]);   // (the kinds of row that stay)

const ktCm = (v: number) => Math.round(v * 100) / 100;
// Whether two boxes on the ground, each four corners in turn, overlap.
function ktMeet(a: KtBox, b: KtBox): boolean {
  for (const [p, q] of [[a, b], [b, a]]) for (let i = 0; i < 2; i++) {
    const nx = p[i + 1][1] - p[i][1], nz = p[i][0] - p[i + 1][0], on = (l: KtBox) => l.map(([x, z]) => x * nx + z * nz), u = on(p), v = on(q);
    if (Math.max(...u) <= Math.min(...v) + 0.01 || Math.max(...v) <= Math.min(...u) + 0.01) return false;
  }
  return true;
}

(function kneadTown() {
  const fs = (globalThis as any).process.getBuiltinModule("node:fs"), F = fileOf(catalogue().find((c) => c.id === KT_ID)!), C = JSON.parse(unpackWorld("contents", F.id)!) as CityFileContents;
  const plan = new CityPlan(F.key, cityStyleOf(F), F.key, F), G = plan.graph, count: Record<string, number> = {}; let short = 0, dropped = 0;
  const wide = (m: string) => clayFacts(m).size[0] * CLAY_M, deep = (m: string) => clayFacts(m).size[2] * CLAY_M;

  const blocks = F.blocks.map((L, i) => ({ L, i, B: G.blockAt(L.at[0], L.at[1])! })).filter(({ L, B }) => B?.inCity && !L.water && !L.outside);
  const green = blocks.find(({ L }) => Math.hypot(L.at[0] - PUTTY_GREEN[0], L.at[1] - PUTTY_GREEN[1]) < 20)!;
  const zoneOf = (d: string): KtZone => d === "downtown" ? "downtown" : d === "commercial" ? "shops" : d === "industrial" ? "works" : "houses";
  const once = new Map<number, string>();
  for (const [model, quarter, zone] of KT_ONCE) {
    const there = blocks.filter((b) => b !== green && !b.L.park && b.L.district !== "park" && !once.has(b.i) && puttyQuarter(b.B.cx, b.B.cz) === quarter), own = there.filter((b) => zoneOf(b.L.district) === zone), from = own.length ? own : there;
    if (!from.length) continue;
    const mx = from.reduce((s, b) => s + b.B.cx, 0) / from.length, mz = from.reduce((s, b) => s + b.B.cz, 0) / from.length;
    once.set(from.sort((p, q) => Math.hypot(p.B.cx - mx, p.B.cz - mz) - Math.hypot(q.B.cx - mx, q.B.cz - mz))[0].i, model);
  }

  for (const { L, i: bi, B } of blocks) {
    const quarter = puttyQuarter(B.cx, B.cz), zone = zoneOf(L.district), own = once.get(bi), H = (k: number, j = 0) => hash2(B.kx * 64 + j, B.kz, 0xc1a7, k);
    const stay = (C.blocks[bi] ?? []).filter((r) => KT_KEEP.has(r[0] as string)), out: Recipe[] = [], boxes: KtBox[] = [];
    const clay = (name: string, x: number, z: number, rot: number, size: number | number[], hue: number) => { out.push({ k: "clay", at: [0, 0, 0], name, x: ktCm(x), z: ktCm(z), rot: Math.round(rot * 1e4) / 1e4, size, hue } as unknown as Recipe); count[name] = (count[name] ?? 0) + 1; };

    if (bi === green.i) {
      // The Kiln, a few metres in from the face whose stop a truck comes to first, with its door to the street.
      delete L.park; L.facility = "kdKiln" as FacilityId;
      const side = B.sides.findIndex((f) => G.hasFrontage(f)), f = B.sides[side], a = (G.faceA0(f) + G.faceA1(f)) / 2, front = clayFacts("kiln").front!, n0 = 2.6, D = G.facePt(f, a, n0), rot = D.h + Math.PI + KT_KILN_TURN;
      const p = { x: D.x - (front.x * Math.cos(rot) + front.z * Math.sin(rot)) * CLAY_M, z: D.z - (front.z * Math.cos(rot) - front.x * Math.sin(rot)) * CLAY_M };
      clay("kiln", p.x, p.z, rot, 1, 0);
      const r = Math.max(wide("kiln"), deep("kiln")) / 2 + 1.5, S = G.facePt(f, a, 42);
      out.push({ k: "doorSpot", side, a: ktCm(a), n: n0, h: 2.25, half: 0.55, panel: front.panel, frame: front.frame } as unknown as Recipe);
      clay("statue", S.x, S.z, S.h, 1.6, 0);
      for (const q of [0.5, 1.5, 2.5, 3.5]) clay("bench", S.x + Math.sin(S.h + q * Math.PI / 2) * 5, S.z + Math.cos(S.h + q * Math.PI / 2) * 5, S.h + q * Math.PI / 2 + Math.PI, 1, 0);
      const clear = (x: number, z: number) => Math.hypot(x - p.x, z - p.z) > r && Math.hypot(x - S.x, z - S.z) > 8 && Math.abs(G.toFace(f, x, z)[0] - a) + Math.max(0, G.toFace(f, x, z)[1] - 8) > 6;
      const trees = (C.blocks[bi] ?? []).filter((t) => t[0] === "tree").filter((t) => { const q = recipeOf(t as any) as any; return clear(q.at[0] + q.x, q.at[1] + q.z); });
      C.blocks[bi] = [...stay.filter((t) => t[0] !== "tree"), ...trees, ...out.map(rowOf)] as CityFileContents["blocks"][number];
      continue;
    }
    if (L.park) {
      // A park is a pit that clay was dug from: it holds a print, slip or beds, with trees along its edge.
      const kind = L.facility === "kdAllotments" ? "beds" : L.facility === "kdSculptureGarden" ? "pit" : "print", pts = B.poly.map(([x, z]) => { const l = Math.hypot(x - B.cx, z - B.cz); return [ktCm(x + ((B.cx - x) / l) * 1.2), ktCm(z + ((B.cz - z) / l) * 1.2)]; });
      const inner = Math.min(...B.poly.map(([x, z], i) => { const [u, v] = B.poly[(i + 1) % B.poly.length]; return Math.abs((u - x) * (z - B.cz) - (x - B.cx) * (v - z)) / Math.hypot(u - x, v - z); }));
      out.push({ k: "ptyPark", at: [0, 0, 0], pts, kind } as unknown as Recipe);
      if (kind === "print") clay("statue", B.cx + inner * 0.09, B.cz, H(3) * 6.28, 1.7, 0);
      const ring = (name: string, n: number, k: number, size: number) => { for (let j = 0; j < n; j++) { const a = (j / n) * 2 * Math.PI + H(4), x = B.cx + Math.cos(a) * inner * k, z = B.cz + Math.sin(a) * inner * k; clay(name, x, z, Math.atan2(B.cx - x, B.cz - z), ktCm(size * (0.85 + 0.3 * H(20 + j))), 0); } };
      // (The garden's pieces are ones that nobody would own up to.)
      if (kind === "pit") { ring("rolledBall", 3, 0.86, 1.7); clay("fountain", B.cx, B.cz, 0, 1.5, 0); }
      if (kind === "beds") ring("planter", 5, 0.93, 1.3);
      ring("bench", 4, kind === "print" ? 0.62 : 0.97, 1);
      const trees: Recipe[] = []; B.poly.forEach(([x, z], j) => { const l = Math.hypot(x - B.cx, z - B.cz), d = l - 7.5; trees.push({ k: "tree", at: [0, 0, 0], x: ktCm(B.cx + ((x - B.cx) / l) * d), z: ktCm(B.cz + ((z - B.cz) / l) * d), h: ktCm(8 + H(30 + j) * 3), r: 2.4, kind: 0 } as unknown as Recipe); });
      C.blocks[bi] = [...stay.filter((r) => r[0] === "ground"), ...[...out, ...trees].map(rowOf)] as CityFileContents["blocks"][number];
      continue;
    }
    if (L.facility !== "kdRyderDepot") {
      const trades = KT_TRADES[quarter][zone];
      L.facility = (own && own.endsWith("Hall") ? "kdTownHall" : trades[Math.floor(H(1) * trades.length)]) as FacilityId;
    }
    const home = own ?? KT_HOME[L.facility!], models = KT_MODELS[quarter][zone];

    B.sides.forEach((f, side) => {
      if (!G.hasFrontage(f)) return;
      const n0 = zone === "houses" ? ktCm(1.2 + 1.4 * H(2, side)) : 0.5, A0 = G.faceA0(f), A1 = G.faceA1(f);
      const boxOf = (a0: number, a1: number, d: number): KtBox => [[a0, n0], [a1, n0], [a1, n0 + d], [a0, n0 + d]].map(([a, n]) => { const p = G.facePt(f, a, n); return [p.x, p.z]; });
      const free = (a0: number, a1: number, d: number) => { const b = boxOf(a0, a1, d); return b.every(([x, z]) => inPoly(B.poly, x, z)) && !boxes.some((q) => ktMeet(q, b)); };
      // The longest stretch of the face that is clear to a house's depth.
      let best: [number, number] = [0, 0], from = -1;
      for (let a = A0 + 0.4; a <= A1 + 0.5; a += 0.5) {
        const ok = a + 0.5 <= A1 - 0.4 && free(a, a + 0.5, 11);
        if (ok && from < 0) from = a;
        if (!ok && from >= 0) { if (a - from > best[1] - best[0]) best = [from, a]; from = -1; }
      }
      const [b0, b1] = best, len = b1 - b0;
      if (len < 7) { short++; return; }
      // Models are picked one after another until the stretch is full, and then all are stretched a little to fit it.
      const pick = (j: number, room: number, last: string, before: string): string => {
        const list = Object.entries(models).filter(([m]) => wide(m) * (1 - KT_STRETCH) <= room && (m !== last || m === "pressRow")).map(([m, w]) => [m, w * (m === before ? 0.35 : 1)] as const);
        let q = H(10 + j, side) * list.reduce((s, x) => s + x[1], 0);
        for (const [m, w] of list) if ((q -= w) <= 0) return m;
        return list[0]?.[0] ?? "";
      };
      let row: string[] = [];
      for (let t = 0, bad = 1e9; t < 24; t++) {
        const r: string[] = []; let left = len;
        for (let j = 0; j < 9; j++) { const m = pick(j + t * 9, left, r[r.length - 1] ?? "", r[r.length - 2] ?? ""); if (!m) break; r.push(m); left -= wide(m) + KT_GAP; }
        const need = r.reduce((s, m) => s + wide(m), 0), k = r.length ? (len - KT_GAP * (r.length - 1)) / need : 9, off = Math.abs(k - 1);
        if (r.length && off < bad) { bad = off; row = r; }
        if (off < 0.05) break;
      }
      // The trade's own building, or the quarter's one of a kind, stands nearest the back of a truck at the kerb.
      const mid = (A0 + A1) / 2 - 5, spans = () => { const need = row.reduce((s, m) => s + wide(m), 0), k = Math.max(1 - KT_STRETCH, Math.min(1 + KT_STRETCH, (len - KT_GAP * (row.length - 1)) / need)), over = len - need * k - KT_GAP * (row.length - 1); let a = b0 + over / 2; return row.map((m) => { const w = wide(m) * k, s = { m, a0: a, w, k }; a += w + KT_GAP; return s; }); };
      if (home && row.length && (!own || !count[own])) {
        const near = spans().reduce((q, s, j, l) => Math.abs(s.a0 + s.w / 2 - mid) < Math.abs(l[q].a0 + l[q].w / 2 - mid) ? j : q, 0), was = [...row];
        row[near] = home; if (near > 0 && row[near - 1] === home) row[near - 1] = was[near];
        while (row.length > 1 && row.reduce((s, m) => s + wide(m), 0) * (1 - KT_STRETCH) + KT_GAP * (row.length - 1) > len) row.splice(row[row.length - 1] === home ? 0 : row.length - 1, 1);
        if (row.length === 1 && wide(row[0]) * (1 - KT_STRETCH) > len) row = was;
      }
      const doors: { a: number; n: number; panel: number; frame: number }[] = [];
      spans().forEach(({ m, a0, w, k }, j) => {
        const facts = clayFacts(m), tall = ktCm(0.93 + 0.16 * H(40 + j, side)), sz = Math.min(1.05, k), d = deep(m) * sz, a = a0 + w / 2, p = G.facePt(f, a, n0 + d / 2), front = facts.front;
        if (!free(a0 + 0.1, a0 + w - 0.1, d - 0.1)) { dropped++; return; }
        boxes.push(boxOf(a0, a0 + w, d));
        clay(m, p.x, p.z, p.h + Math.PI, [ktCm(k), tall, ktCm(sz)], m === "pressRow" || m === own ? 0 : ktCm((H(50 + j, side) - 0.5) * 0.3));
        if (front) doors.push({ a: a - front.x * CLAY_M * k, n: n0 + d / 2 - front.z * CLAY_M * sz, panel: front.panel, frame: front.frame });
      });
      const door = doors.sort((p, q) => Math.abs(p.a - mid) - Math.abs(q.a - mid))[0];
      if (door) out.push({ k: "doorSpot", side, a: ktCm(door.a), n: ktCm(door.n), h: 2.25, half: 0.55, panel: door.panel, frame: door.frame } as unknown as Recipe);
    });

    // The yard in the middle: a few trees where they are clear, and in the works' yards some rolled-up buildings.
    const clear = (x: number, z: number, r: number) => { const b: KtBox = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]; return b.every(([u, v]) => inPoly(B.poly, u, v)) && !boxes.some((q) => ktMeet(q, b)); };
    for (let j = 0, n = 0; j < 14 && n < (quarter === "brownend" ? 3 : H(69) < 0.4 ? 1 : 0); j++) {
      const x = B.cx + (H(70 + j) - 0.5) * 24, z = B.cz + (H(90 + j) - 0.5) * 24;
      if ((zone !== "works" && quarter !== "brownend") || !clear(x, z, 2.4)) continue;
      clay("rolledBall", x, z, H(110 + j) * 6.28, ktCm(1.2 + H(130 + j) * 0.9), 0); boxes.push([[x - 2, z - 2], [x + 2, z - 2], [x + 2, z + 2], [x - 2, z + 2]]); n++;
    }
    const trees = stay.filter((r) => r[0] !== "ground").filter((r) => { const q = recipeOf(r as any) as any; if (q.x === undefined) return true; const [ox, oz, a] = q.at ?? [0, 0, 0]; return clear(ox + q.x * Math.cos(a) + q.z * Math.sin(a), oz - q.x * Math.sin(a) + q.z * Math.cos(a), 1); });
    if (zone === "houses" || zone === "shops") for (let j = 0, n = 0; j < 12 && n < 3; j++) { const x = B.cx + (H(150 + j) - 0.5) * 22, z = B.cz + (H(170 + j) - 0.5) * 22; if (clear(x, z, 1.8)) { trees.push(rowOf({ k: "tree", at: [0, 0, 0], x: ktCm(x), z: ktCm(z), h: ktCm(6 + H(190 + j) * 2.5), r: 2, kind: 0, g: 0 } as unknown as Recipe) as never); boxes.push([[x - 1.5, z - 1.5], [x + 1.5, z - 1.5], [x + 1.5, z + 1.5], [x - 1.5, z + 1.5]]); n++; } }
    C.blocks[bi] = [...stay.filter((r) => r[0] === "ground"), ...trees, ...out.map(rowOf)] as CityFileContents["blocks"][number];
  }

  const head = fs.readFileSync(cityPath(F), "utf8").split("\n").filter((l: string, i: number, a: string[]) => l.startsWith("//") && i < a.findIndex((x) => x.startsWith("import")));
  fs.writeFileSync(cityPath(F), cityFileText(F, head)); fs.writeFileSync(contentsPath(F), contentsFileText(F, C));
  const all = Object.values(count).reduce((a, b) => a + b, 0);
  console.log(`${all} models; ${short} faces too short, ${dropped} buildings left out`);
  console.log(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(", "));
})();
