// Red Rock's dressing script (make dress CITY=desert-red-rock): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
//
// The town is sloped, so what it places is of two sorts. What stands at a pavement goes on the street,
// which lays it over the street's own slope, and what stands anywhere else goes in the outskirts list,
// whose pieces each stand on the ground under them.
import { inPoly } from "../../src/citygraph.ts";
import { recipeLift } from "../../src/city.ts";
import { rrkKind, rrkRim } from "../../src/city-desert/red-rock-dress.ts";
import { RRK_SPIRES } from "../../src/city-desert/red-rock-look.ts";
import { BLOCK, CURB_H } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { RKH_KINDS } from "../../src/streetrockhill.ts";
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import type { DressBlock, Place } from "./kit.ts";
import { dresser } from "./kit.ts";

// (Its street plan is newer than the other cities' stock files: tools/rockdraft.ts.)
const D = await dresser("desert-red-rock", { stock: "42cfab1" });

// The houses, shops and offices are those of the streets' history, put up here so that what stands on the streets is placed among them. make streets
// ARGS=desert-red-rock comes after this: it puts up the same ones and hangs their signs, pictures and lanterns. What stands on a slope off the lots stays.
const rrkdOrigin = (b: DressBlock): Place => [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0];
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).filter((r) => r.k !== "tree").map((r) => ({ at: rrkdOrigin(b), ...r }))];

// Each house on a slope is of a kind and in colours that none of its near neighbours has (src/streetrockhill.ts rkhHouse draws it by its `design`).
const rrkdWalls = [0xe2cba0, 0xb98a68, 0x8a6244, 0x8fa088, 0xd8a878, 0x6f7a6a, 0xcfae88, 0x7a4e38, 0xe8d8b0, 0xa8784a], rrkdTops = [0x5f9a88, 0x4f4a44, 0x6b6358, 0x7a5a44, 0x6fa594, 0x74855a, 0x8a4a34];
const rrkdHomes: { x: number; z: number; kind: number; wall: number; top: number; shape: number }[] = [];
for (const b of D.blocks) for (const r of b.recipes) if (r.k === "hillHouse") {
  const [ox, oz, rot] = r.at!, q = r.rect as number[], [x, z] = frameApply({ ox, oz, rot }, (q[0] + q[2]) / 2, (q[1] + q[3]) / 2);
  if (RRK_SPIRES.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 24)) r.floors = 1;   // (clear of a balanced rock's cap)
  const pick = (n: number, key: "kind" | "wall" | "top", salt: number, bias: (i: number) => number = () => 0) => Array.from({ length: n }, (_, i) => ({ i, c: rrkdHomes.reduce((s, h) => h[key] === i ? s + Math.max(0, 1 - Math.hypot(h.x - x, h.z - z) / 60) : s, 0) + 0.5 * D.rand(x, z, salt + i) + bias(i) })).sort((m, n) => m.c - n.c)[0].i;
  const h = { x, z, kind: pick(RKH_KINDS, "kind", 300), wall: pick(rrkdWalls.length, "wall", 320), top: pick(rrkdTops.length, "top", 340), shape: 0 };
  // (Of the shapes of its kind, the one whose nearest copy is furthest off: 30 is a multiple of how many each kind has.)
  const same = rrkdHomes.filter((q) => q.kind === h.kind), off = (i: number) => Math.min(400, ...same.filter((q) => q.shape % 5 === i % 5 || q.shape % 6 === i % 6).map((q) => Math.hypot(q.x - x, q.z - z))) + 20 * D.rand(x, z, 360 + i);
  h.shape = Array.from({ length: 30 }, (_, i) => i).reduce((m, i) => (off(i) > off(m) ? i : m), 0);
  rrkdHomes.push(h); r.design = h.kind + RKH_KINDS * (h.shape + 30 * Math.floor(D.rand(x, z, 400) * 40)); r.wall = rrkdWalls[h.wall]; r.gable = rrkdTops[h.top];
}
D.rebuilt();
const rrkdLand = (k: string, at: Place, f: Record<string, unknown> = {}) => D.addToStreet(null, k, at, f);
// (Measured to the nearest point of each street, since past a street's end its own offset is no distance.)
const rrkdNearRoad = (x: number, z: number, m: number) => D.streets.some((st) => { const p = D.onStreet(st.id, Math.max(0, Math.min(st.len, D.G.toStreet(st.id, x, z)[0]))); return Math.hypot(p[0] - x, p[1] - z) < st.half + m; });

// ---- the red land round each butte ---------------------------------------------------------------
// Between a butte and the streets that ring it stand fins, hoodoos, boulders and junipers, thickest
// toward the street. The rock itself reaches 62 m from its middle (red-rock-dress.ts RRK_BUTTES).
const rrkdButtes: [number, number][] = [[-268, 57], [287, 60], [-378, -383], [280, -385], [61, 393]];
D.cap = Infinity;
const rrkdUsed = D.use().pts, rrkdTaken: [number, number, number][] = [];
const rrkdFree = (x: number, z: number, r: number) => !rrkdNearRoad(x, z, r + 1.2) && rrkdTaken.every((q) => Math.hypot(q[0] - x, q[1] - z) > q[2] + r) && D.topAt(x, z) <= D.plan.ground.at(x, z) + 0.5 && rrkdUsed.every((p) => Math.abs(p[0] - x) > r + 4 || Math.abs(p[1] - z) > r + 4);
// The feet of the balanced rocks (red-rock-dress.ts RRK_SPIRES), kept clear of what this script places.
// Each is the site that shows a rock over at least 330 of the picture's pixels, within 200 m, in sight of the director's
// own camera or of one behind the truck (DressKit.use), in the largest share of moments that had none yet.
// A site is open ground 7 m or more past the cap from any street, with no roof over 13 m under the cap.
// In town its block has no dock, garage, rental lot or boxes, and it is 9 m from any car park or path.
const rrkdStands = (x: number, z: number) => {
  const rim = rrkRim(x, z), r = rim ? 12.5 : 6.2, clear = (d: number, up: number) => Array.from({ length: 16 }, (_, k) => [x + Math.cos(k * Math.PI / 8) * d, z + Math.sin(k * Math.PI / 8) * d]).every(([p, q]) => D.topAt(p, q) <= D.plan.ground.at(p, q) + up);
  return !rrkdNearRoad(x, z, r + 8) && [0, r / 2, r, r + 0.5].every((d) => clear(d, 1)) && clear(rim ? 18 : 15, 14);
};
const rrkdBad = RRK_SPIRES.filter(([x, z]) => !rrkdStands(x, z)); if (rrkdBad.length) throw new Error(`these balanced rocks are not on open ground: ${rrkdBad.join("; ")}`);
for (const [x, z] of RRK_SPIRES) rrkdTaken.push([x, z, rrkRim(x, z) ? 13.5 : 7]);
for (const [bx, bz] of rrkdButtes) {
  const B = D.blockAt(bx, bz)!;
  for (let i = 0; i < 150; i++) {
    const a = D.rand(bx, i, 1) * Math.PI * 2, d = 66 + 46 * D.rand(bx, i, 2), x = bx + Math.cos(a) * d, z = bz + Math.sin(a) * d, u = D.rand(bx, i, 3);
    if (!inPoly(B.b.poly, x, z)) continue;
    const put = (k: string, r: number, f: Record<string, unknown>, rot = D.rand(bx, i, 4) * 6.28) => { if (rrkdFree(x, z, r)) { rrkdLand(k, [x, z, rot], f); rrkdTaken.push([x, z, r + 0.5]); } };
    if (u < 0.16) put("rrkHoodoo", 2.2, { h: 5 + Math.round(40 * D.rand(bx, i, 5)) / 10 });
    else if (u < 0.28) { const len = 9 + Math.round(6 * D.rand(bx, i, 6)); put("rrkFin", len / 2, { len, h: 4 + Math.round(35 * D.rand(bx, i, 5)) / 10 }, -a - Math.PI / 2); }
    else if (u < 0.5) put("rrkRock", 2, { r: 1 + Math.round(12 * D.rand(bx, i, 5)) / 10 });
    else if (u < 0.75) put("rrkTree", 2, { h: 5 + Math.round(20 * D.rand(bx, i, 5)) / 10, r: 1.7, g: i % 2 });
    else put("rrkSage", 1.6, { n: 3 });
  }
}

// ---- the Narrows ---------------------------------------------------------------------------------
// Two walls of rock flank Canyon Road at its crest (tools/rockdraft.ts RR_NARROWS keeps the land).
for (const [z, rot] of [[-185, Math.PI], [-135, 0]] as const) for (const x of [-27, 5, 37]) rrkdLand("rrkNarrows", [x, z, rot], { len: 30, h: 16 });
D.cap = 11_000;

// ---- across the streets ----------------------------------------------------------------------------
const rrkdNamed = (n: string, x0: number, z0: number, x1: number, z1: number) => D.streets.filter((s) => { const p = D.onStreet(s.id, s.len / 2); return s.name === n && p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1; });
const rrkdGallery = [...rrkdNamed("Gallery St", -180, -100, 210, 0), ...rrkdNamed("Saddle St", -180, 0, 210, 120)], rrkdArchSt = rrkdNamed("Arch St", -100, -60, 100, 510);
const rrkdStrung = [...rrkdArchSt, ...rrkdGallery], rrkdBusy = D.busiest(110).map(([s]) => s).filter((s) => !rrkdStrung.includes(s));
for (const st of [...rrkdStrung, ...rrkdBusy]) for (const f of st.len > 70 ? [0.3, 0.7] : [0.5]) {
  const p = D.onStreet(st.id, st.len * f);
  if (Math.hypot(p[0] + 39, p[1] - 240) < 30) continue;   // (clear of the arch)
  const W = D.gantry(st.id, st.len * f, { r: 0.25, over: ["tree"], reach: 14 });
  if (W) D.addToStreet(st.id, "rrkLights", W.at, { half: W.half });
}

// ---- behind every pavement -----------------------------------------------------------------------
// The open ground along the front of the lots holds low walls with lit piers, hoodoos, trail signs and
// sage, and on the gallery streets a piece of art between each wall and the next.
const rrkdArt = new Set(rrkdGallery.flatMap((s) => [2 * s.id, 2 * s.id + 1])), rrkdTall = new Set(rrkdNamed("Thumb Rd", -500, 300, 180, 450).flatMap((s) => [2 * s.id, 2 * s.id + 1]));
const rrkdQuarry = new Set([...rrkdNamed("Depot St", -800, 400, 800, 600), ...rrkdNamed("Tamarisk St", -800, 500, 800, 700)].flatMap((s) => [2 * s.id, 2 * s.id + 1]));
let rrkdSigns = 0;
for (const b of D.blocks) if (b.b.inCity && !b.b.water) for (const f of D.faces(b.id)) {
  for (const s of D.strips(f, { depth: 2.4, min: 4, from: 0.8 })) {
    for (let a = s.a0, i = 0; a + 3.4 < s.a1; i++) {
      const u = D.rand(f, a, 9), at = (w: number, n: number) => D.onFace(f, a + w / 2, -n);
      const put = (k: string, w: number, n: number, r: Record<string, unknown>) => { D.addToStreet(f >> 1, k, at(w, n), r); a += w + 2.4; };
      const room = s.a1 - a, [ax, az] = at(4, 1.6), low = Math.hypot(ax + 39, az - 240) < 65;   // (by the arch the camera glides over the front of the lots, so nothing tall stands there)
      if (!D.fits(...(at(4, 1.6).slice(0, 2) as [number, number]))) break;
      if (rrkdTall.has(f) && i % 3 === 0) put("rrkHoodoo", 3.6, 2, { h: 8 + Math.round(30 * D.rand(f, a, 5)) / 10 });
      else if (rrkdArt.has(f) && i % 2 === 0) put("rrkArt", 2, 1.7, { kind: Math.floor(D.rand(f, a, 6) * 4) });
      else if (rrkdQuarry.has(f) && u < 0.4) { const kind = Math.floor(D.rand(f, a, 6) * 2); put("rrkQuarry", kind ? 4 : 7.4, 1.9, { kind }); }
      else if (u < 0.5 && room > 7) { const len = Math.min(11, Math.floor(room - 1.6)); put("rrkWall", len + 1.6, 1.1, { len, pier: i % 2 ? 1 : 2 }); }
      else if (low) put("rrkSage", 2.4, 1.8, { n: 3 });
      else if (u < 0.7) put("rrkHoodoo", 2.2, 1.9, { h: 3.4 + Math.round(16 * D.rand(f, a, 5)) / 10 });
      else if (u < 0.84 && room > 6) put("rrkSign", 5.4, 1.5, { art: rrkdSigns++ % 4 });
      else put("rrkSage", 2.4, 1.8, { n: 3 });
    }
  }
}
// ---- on the side walls ---------------------------------------------------------------------------
// A building at a corner, or beside an open lot, shows its side to the street. Each such wall has one
// picture at eye level, toward its own street. A house has none.
const rrkdOpen = (x: number, z: number) => D.topAt(x, z) <= D.plan.ground.at(x, z) + 1.5;
for (const b of D.blocks) for (const r of b.recipes) {
  if (r.k !== "lotBuilding" || !r.at || r.use === "house") continue;
  const [x0, z0, x1, z1] = r.rect as number[], [ox, oz, rot] = r.at, base = recipeLift(D.plan, b.b, r), big = r.use === "works", w = big ? 5.4 : 2.8, h = big ? 2.5 : 1.7;
  for (const side of [-1, 1]) {
    const P = (out: number, z: number) => frameApply({ ox, oz, rot }, side < 0 ? x0 - out : x1 + out, z);
    for (let z = z0 + w / 2 + 0.9, hung = false; !hung && z + w / 2 + 0.5 < z1; z += w + 2.6) {
      const reach = [2, 4, 6, 8, 10, 12, 14, 16, 18].find((o) => { const [x, y] = P(o, z); return rrkdNearRoad(x, y, 0); });
      if (!reach || ![0.8, ...[2, 4, 6, 8, 10, 12, 14, 16, 18].filter((o) => o < reach)].every((o) => rrkdOpen(...P(o, z)))) continue;
      const [x, y] = P(0.005, z), up = base - D.plan.ground.at(x, y);
      rrkdLand("rrkPanel", [x, y, rot - side * Math.PI / 2], { w, h, y: Math.round((up + CURB_H + 1) * 100) / 100, kind: rrkKind(x, y, rot - side * Math.PI / 2) });
      hung = true;
    }
  }
}

for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "dock") D.addToBlock(b.id, "rrkDock", r.at as Place, { L: r.L });

// Banners on the kerbs of the gallery streets and the busiest ones, only in tiles with traffic signals:
// their cloth waves in the mesh of the signals' lamps, which in any other tile would be a draw call more.
const rrkdLamps = new Set(D.file.nodes.filter((n) => (n as { poles?: unknown[] }).poles?.length).map((n) => `${Math.floor(n.x / BLOCK)},${Math.floor(n.z / BLOCK)}`));
for (const f of new Set([...rrkdArt, ...D.busiest(60).flatMap(([s]) => [2 * s.id, 2 * s.id + 1])])) for (const [x, z, rot, a] of D.kerbSpots(f, { r: 0.2, every: 18, over: ["tree"] })) {
  if (rrkdLamps.has(`${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)}`)) D.addToStreet(f >> 1, "rrkBanner", [x, z, rot], { c: Math.floor(a) % 3 });
}

// ---- the rim ---------------------------------------------------------------------------------------
// Low red fins stand along the land outside the town's four edge streets.
for (const st of D.streets) if (/^(East|West|North|South) Road$/.test(st.name)) for (let s = 14; s < st.len - 10; s += 24) {
  const u = D.rand(st.id, s, 3), [x, z, rot] = [1, -1].map((k) => D.onStreet(st.id, s, k * (20 + 8 * D.rand(st.id, s)))).sort((p, q) => Math.max(Math.abs(q[0]), Math.abs(q[1])) - Math.max(Math.abs(p[0]), Math.abs(p[1])))[0];
  if (!rrkdFree(x, z, 6)) continue;
  if (u < 0.7) rrkdLand("rrkFin", [x, z, rot], { len: 10 + Math.round(6 * D.rand(st.id, s, 1)), h: 4 + Math.round(50 * D.rand(st.id, s, 2)) / 10 });
  else rrkdLand("rrkHoodoo", [x, z, rot], { h: 7 });
}

// The stock files mark its two garages as closed. They are open here, with their cars in, as other cities' are.
D.edit((r) => { if (r.k === "garage") r.open = true; });

// ---- its trees and boulders ------------------------------------------------------------------------
// Every stock tree becomes a juniper or, one street tree in four, a cottonwood, and every boulder turns
// red. A tree by a street stays on the street, and the others go on the ground they stand on.
const rrkdMoved: [string, Place, Record<string, unknown>][] = [];
D.edit((r, { block, street }) => {
  if (r.k !== "tree" && r.k !== "rock") return true;
  // (A recipe with no frame of its own is in its tile's.)
  const T = (r.t as [number, number] | undefined) ?? [Math.floor(block!.x / BLOCK), Math.floor(block!.z / BLOCK)], [ox, oz, rot] = r.at ?? [T[0] * BLOCK, T[1] * BLOCK, 0], [x, z] = frameApply({ ox, oz, rot }, r.x as number, r.z as number);
  if (r.k === "rock") { rrkdMoved.push(["rrkRock", [x, z, 0], { r: r.r }]); return false; }
  const g = D.rand(x, z, 1) < (street ? 0.28 : 0.1) ? 2 : D.rand(x, z, 2) < 0.5 ? 0 : 1, f = { h: r.h, r: r.r, g, ...(r.pit ? { pit: true } : {}) };
  if (!street) { rrkdMoved.push(["rrkTree", [x, z, 0], f]); return false; }
  for (const k of Object.keys(r)) if (k !== "at" && k !== "t") delete r[k];
  Object.assign(r, { k: "rrkTree", at: [Math.round(x * 100) / 100, Math.round(z * 100) / 100, 0], ...f });
  return true;
});
// (One that would stand under a roof of the new buildings goes.)
for (const [k, at, f] of rrkdMoved) if (D.topAt(at[0], at[1]) <= D.plan.ground.at(at[0], at[1]) + 0.6) rrkdLand(k, at, f);

D.write();
