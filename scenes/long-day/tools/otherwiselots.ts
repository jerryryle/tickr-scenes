// How Otherwise's lots are filled (docs/histories/otherwise.md, "How Otherwise's lots were built up"): the table of building types, with the
// lots each takes, and a block's buildings and front doors (tools/otherwisetown.ts). The types are those of
// docs/surreal-buildings.md.
import { BUILDING_TYPES } from "../src_world/designs/all.ts";
import type { Recipe } from "../src/contents.ts";
import type { District } from "../src/cityplan.ts";
import type { FacilityId } from "../src/facilities.ts";
import { hash2 } from "../src/rng.ts";
import type { Building } from "../src/streetbuild.ts";
import { entryOf } from "../src/streetdoors.ts";
import { spotOf } from "./streethistory.ts";

type OlPlace = "corner" | "row" | "any";
// A type: its district ("rows", "returns" or "works"), how often it is chosen beside the others, its lot's widths and depths and its storeys (each least and most),
// and where it stands. `odd` marks the impossible ones, which stand between ordinary ones. The crew deliver to those of them whose design has an entrance.
// `heavy` marks those with the most triangles, which are kept apart. The boulder that floats over a crossing (hangingboulder) is not here, since it hangs lower than the trucks are tall and they drive down every street.
interface OlType { type: string; in: "rows" | "returns" | "works"; share: number; w: [number, number]; d: [number, number]; floors: [number, number]; at: OlPlace; shop?: true; odd?: true; heavy?: true }
const olHouse = (type: string, share: number, w: [number, number], floors: [number, number], more: Partial<OlType> = {}): OlType => ({ type, in: "rows", share, w, d: [9, 10], floors, at: "row", ...more });
const olOddHouse = (type: string, w: [number, number], floors: [number, number], more: Partial<OlType> = {}): OlType => olHouse(type, 1, w, floors, { odd: true, ...more });
const olOffice = (type: string, share: number, more: Partial<OlType> = {}): OlType => ({ type, in: "returns", share, w: [9, 15], d: [11, 15], floors: [5, 9], at: "any", ...more });
const olOddOffice = (type: string, w: [number, number], floors: number, more: Partial<OlType> = {}): OlType => ({ type, in: "returns", share: 1, w, d: [11, 15], floors: [floors, floors], at: "row", odd: true, ...more });
const olWorks = (type: string, w: [number, number], d: [number, number], floors: [number, number], more: Partial<OlType> = {}): OlType => ({ type, in: "works", share: 1, w, d, floors, at: "row", odd: true, ...more });
export const OTHERWISE_TYPES: OlType[] = [
  olHouse("plainterrace", 5, [5.4, 7.6], [2, 3]), olHouse("lowhouse", 2, [5.4, 7.4], [2, 2]), olHouse("leadmansard", 1.6, [5.8, 7.6], [2, 3]), olHouse("orielhouse", 1.4, [6, 7.6], [3, 3]),
  olHouse("crowstepgable", 1.2, [5.6, 7.4], [2, 3]), olHouse("tallhouse", 1, [5.2, 6], [3, 4]), olHouse("cornerterrace", 1, [8.6, 10.2], [2, 3], { at: "corner" }), olHouse("plaincornershop", 1, [9, 10.2], [2, 2], { at: "corner", shop: true }),
  olOddHouse("skygap", [5, 7.5], [2, 3]), olOddHouse("skydoor", [5.8, 7.6], [2, 3]), olOddHouse("noonwindows", [6.8, 7.6], [2, 3]), olOddHouse("combhouse", [5.4, 6.4], [3, 3]), olOddHouse("shavingbrush", [5, 6], [3, 3]),
  olOddHouse("drawerhouse", [5.2, 6], [4, 4]), olOddHouse("raisedroof", [5.4, 7.4], [2, 2]), olOddHouse("curtainhouse", [6.4, 7.4], [3, 3]), olOddHouse("cubesmoke", [5.4, 7.6], [2, 3], { share: 2 }),
  olOddHouse("enginehouse", [6.4, 7.6], [2, 2], { share: 0.3, heavy: true }), olOddHouse("stairhall", [16.6, 18], [1, 1], { d: [16.6, 18], share: 0.4 }),
  olOddHouse("cloudglass", [8.8, 10.6], [2, 2], { at: "corner" }), olOddHouse("appleshop", [8.8, 10.6], [2, 2], { at: "corner", shop: true }),
  olOffice("limeoffice", 5), olOffice("bronzeoffice", 2),
  olOddOffice("gravityhall", [15.4, 17], 5), olOddOffice("upsideoffice", [12.5, 14], 5), olOddOffice("turnedoffice", [15, 16.5], 5), olOddOffice("stairoffice", [15, 16.5], 6, { heavy: true }),
  olOddOffice("gapoffice", [14, 15.5], 8), olOddOffice("cubefront", [8.2, 9.2], 6), olOddOffice("cornerstander", [14, 15.5], 6, { d: [14, 16] }), olOddOffice("airingtower", [12, 14], 6, { heavy: true }),
  olOddOffice("turningtower", [17, 18.5], 7, { d: [15, 18], heavy: true }), olOddOffice("roadgateway", [6, 8], 3, { d: [8, 10], at: "corner" }),
  olOddOffice("nestedarch", [16, 17.5], 6, { heavy: true }), olOddOffice("liftoffice", [13, 14.5], 6, { heavy: true }), olOddOffice("mirrormill", [15, 18], 4, { d: [17.5, 18.5], share: 0.4 }),
  { type: "plainshed", in: "works", share: 3, w: [10, 26], d: [10, 15], floors: [1, 2], at: "any" }, { type: "plainstore", in: "works", share: 2, w: [10, 18], d: [10, 15], floors: [2, 3], at: "any" },
  olWorks("clothstore", [21, 23], [11, 14], [2, 2]), olWorks("limpworks", [20, 22], [12, 15], [2, 2]), olWorks("meltinghouse", [11, 12.2], [10, 13], [3, 3]), olWorks("timekeeper", [11.5, 13], [9.5, 13], [2, 2]),
  olWorks("loafbakery", [26, 28], [12, 15], [2, 2]), olWorks("cheststore", [9.8, 11], [10, 13], [3, 3]), olWorks("wornhouse", [11, 12.2], [11, 13], [2, 2], { at: "corner" }), olWorks("proppedfront", [14, 15.5], [11, 14], [2, 2]),
  olWorks("egggasholder", [17.4, 18.5], [18.3, 18.5], [3, 3]), olWorks("brickhouse", [13, 14.5], [11, 14], [2, 2], { at: "corner" }),
];
// The walls, trims, doors and roofs of each district (docs/surreal-buildings.md, SURREAL_INK).
const OL_PAINT = {
  rows: { wall: [0x8d6a5e, 0x8d6a5e, 0xcfc4ac, 0xb0a898, 0x7f8a94, 0xb59a68, 0x63504a], trim: 0xe0d9c8, roof: [0x43484f, 0x4b5057, 0x3e4147] },
  returns: { wall: [0xbdb49e, 0xbdb49e, 0xc6bda8, 0xb3a992], trim: 0xe0d9c8, roof: [0x5b6066] },
  works: { wall: [0xc9a873, 0xb0824a, 0x7a4632, 0xb59a68], trim: 0xcfc4ac, roof: [0x5b6066, 0x7a4632, 0x5c452f] },
};
const OL_DOORS = [0x26362f, 0x5a2a28, 0x2f333a];
const OL_YEARS: Record<OlType["in"], [number, number]> = { rows: [1900, 1930], returns: [1890, 1912], works: [1896, 1931] };   // (the years that the designs take, which show in nothing else)

const OL_A0 = 9.4, OL_A1 = 50.6, OL_N0 = 0.6, OL_EDGE = 9;   // m: a block's sides run from OL_A0 to OL_A1, their fronts are OL_N0 in from the block's edge, which is OL_EDGE along the sides that meet them
const olCm = (v: number) => Math.round(v * 100) / 100;
export interface OtherwiseBlock { k: [number, number]; key: number; quarter: "rows" | "returns" | "works"; district: District; facility: FacilityId; plainOnly: boolean[]; middle: number; gateway: boolean; full: number[]; wish: (string | null)[] }   // full: the two facing sides that are built along their whole length. wish: the impossible building meant for each side. gateway: whether the lodge of a gateway over the street east of it stands at a corner of the block over the street; plainOnly: by side, whether nothing impossible may stand there; middle: from 0 at the edge of its quarter to 1 in the middle

// The impossible buildings that stand already, each at the middle of its side of a block. Of two of one kind, one in the same street is seen from the other
// for OL_SIGHT, and one round a corner for a good deal less.
export interface OtherwiseOdd { type: string; x: number; z: number; way: "x" | "z" }
const OL_SIGHT = 260, OL_CORNER = 2.6;   // m, and how much sooner one round a corner is lost from sight
export const otherwiseInStreet = (p: OtherwiseOdd, q: OtherwiseOdd) => p.way === q.way && Math.abs(p.way === "x" ? p.z - q.z : p.x - q.x) < 30;
export const otherwiseApart = (p: OtherwiseOdd, q: OtherwiseOdd) => Math.hypot(p.x - q.x, p.z - q.z) * (otherwiseInStreet(p, q) ? 1 : OL_CORNER);
const OL_BEST = new Set(["combhouse", "shavingbrush", "enginehouse", "skygap", "curtainhouse", "loafbakery", "clothstore", "egggasholder", "limpworks"]);   // (the ones for the ends of the marvel streets and the gates)
const OL_SECOND = 0.4;   // (the share of long sides in the Rows that get a second one at a corner, where none like it is in sight)
const OL_NEAR = 170, OL_STAIRS = 420, OL_OFFICES = 0.7;   // m: the least between two of a kind in one street, and between two endless stairs, whose halls leave no room on the block's short sides, and the share of the Returns' sides with an impossible office
const OL_HEAVY = 0.2;   // (how much two heavy ones in sight of each other count, where two of a kind side by side count 1)
const otherwiseSpot = (k: [number, number], type: string, side: number): OtherwiseOdd => ({ type, x: k[0] * 60 + [30, 30, 0, 60][side], z: k[1] * 60 + [0, 60, 30, 30][side], way: side < 2 ? "x" : "z" });

// Which impossible building is meant for each side of every block, for the whole town at once, so that like stands far from like. `best` says which sides a gate or the
// end of a marvel street opens on. It starts from a draw and lets each side in turn change to the kind whose likes are farthest off, until they settle. A kind that stands nowhere yet is preferred.
export function otherwiseKinds(blocks: (Pick<OtherwiseBlock, "k" | "quarter" | "plainOnly" | "gateway"> & { best: boolean[] })[], key: number): { full: number[]; wish: (string | null)[] }[] {
  const out = blocks.map((b) => ({ full: b.gateway || hash2(b.k[0], b.k[1], key, 0x6c08) < 0.5 ? [0, 1] : [2, 3], wish: [null, null, null, null] as (string | null)[] }));
  const has = OTHERWISE_TYPES.filter((t) => t.odd && (t.at !== "corner" || t.in === "works")), slots: { i: number; side: number; can: OlType[]; best: boolean; o: OtherwiseOdd; near: [number, number][] }[] = [], stairs: OtherwiseOdd[] = [];
  blocks.forEach((b, i) => {
    const hall = out[i].full.find((side) => b.quarter === "rows" && b.best[side] && !b.plainOnly[side] && stairs.every((o) => { const p = otherwiseSpot(b.k, "", side); return Math.hypot(o.x - p.x, o.z - p.z) > OL_STAIRS; }));
    if (hall !== undefined) { out[i].wish[hall] = "stairhall"; stairs.push(otherwiseSpot(b.k, "stairhall", hall)); }
    for (let side = 0; side < 4; side++) {
      const long = out[i].full.includes(side), room = b.quarter === "rows" ? 8.8 : long ? 31 : b.quarter === "returns" ? 14 : 11.7;
      if (b.plainOnly[side] || side === hall || (hall !== undefined && !long) || (b.quarter === "returns" && hash2(b.k[0], b.k[1] + 100 * side, key, 0x6c09) > OL_OFFICES)) continue;
      const can = has.filter((t) => t.in === b.quarter && t.type !== "stairhall" && t.w[0] <= room && (long || (t.d[0] <= 13 && t.at !== "corner")));
      if (can.length) slots.push({ i, side, can, best: b.best[side], o: otherwiseSpot(b.k, "", side), near: [] });
    }
  });
  slots.forEach((s, i) => slots.forEach((t, j) => { if (i !== j) { const d = otherwiseApart(s.o, t.o); if (d < OL_SIGHT) s.near.push([j, (1 - d / OL_SIGHT) ** 2]); } }));
  const count = new Map<string, number>(), many = (t: string, n: number) => count.set(t, (count.get(t) ?? 0) + n), now = slots.map((s, i) => { const t = s.can[Math.floor(hash2(i, 1, key, 0x6c0a) * s.can.length)]; many(t.type, 1); return t; });
  for (let round = 0; round < 80; round++) slots.forEach((s, i) => {
    many(now[i].type, -1);
    const heat = round < 60 ? 0.12 * (1 - round / 60) : 0, cost = (t: OlType) => s.near.reduce((c, [j, w]) => c + (now[j].type === t.type ? w : now[j].heavy && t.heavy ? OL_HEAVY : 0), 0) - (count.get(t.type) ? 0 : 1) + 0.002 * (count.get(t.type) ?? 0) / t.share + (s.best && !OL_BEST.has(t.type) ? 0.15 : 0) + heat * hash2(i, round, key, 0x6c0b + s.can.indexOf(t));
    now[i] = s.can.map((t): [number, OlType] => [cost(t), t]).reduce((p, q) => (q[0] < p[0] ? q : p))[1]; many(now[i].type, 1);
  });
  // (Few kinds fit the narrow sides of the Slackworks, and one whose like stands too near in the same street is left out.)
  const kept: OtherwiseOdd[] = [];
  slots.forEach((s, i) => { const o = { ...s.o, type: now[i].type }; if (kept.some((p) => p.type === o.type && otherwiseInStreet(p, o) && otherwiseApart(p, o) < OL_NEAR)) return; kept.push(o); out[s.i].wish[s.side] = o.type; });
  return out;
}

// A block's buildings and front doors, as recipes. Two facing sides are built along their whole length, with the corners, and the other two between them.
export function otherwiseLots(B: OtherwiseBlock, stood: OtherwiseOdd[]): Recipe[] {
  const at: [number, number, number] = [B.k[0] * 60, B.k[1] * 60, 0], out: Recipe[] = [], shops = B.district === "commercial", D = B.quarter, paint = OL_PAINT[D];
  let draw = 0; const u = () => hash2(B.k[0] * 131 + draw++, B.k[1], B.key, 0x6c07);
  const has = OTHERWISE_TYPES.filter((t) => t.in === D && !(D === "rows" && t.at === "corner" && !!t.shop !== shops));
  const plain = has.filter((t) => !t.odd), odd = has.filter((t) => t.odd && t.type !== "roadgateway"), lodge = B.gateway && has.find((t) => t.type === "roadgateway");
  const pick = (l: OlType[]) => { let r = u() * l.reduce((s, t) => s + t.share, 0); for (const t of l) if ((r -= t.share) < 0) return t; return l[l.length - 1]; };
  // (The impossible one of a list whose like is farthest off, for a side whose own does not fit and for a corner. `only`: none, if one like it is in sight.)
  const strangest = (l: OlType[], side: number, only = false): OlType | null => {
    const far = l.map((t) => Math.min(OL_SIGHT, ...stood.filter((o) => o.type === t.type).map((o) => otherwiseApart(o, otherwiseSpot(B.k, t.type, side))))), most = Math.max(...far);
    return only && most < OL_SIGHT ? null : pick(l.filter((_, i) => far[i] >= most));
  };
  const stand = (t: OlType, side: number) => { stood.push(otherwiseSpot(B.k, t.type, side)); };
  const full = B.full, deep = D === "rows" ? 9.6 : D === "returns" ? 13.4 : 13;
  let most = deep;   // (how far in the long sides' buildings reach)
  for (const side of [...full, ...[0, 1, 2, 3].filter((s) => !full.includes(s))]) {
    const long = full.includes(side), gap = long ? 0 : D === "rows" ? 0.9 : D === "returns" ? 0 : 1.6, a0 = long ? OL_A0 : OL_EDGE + OL_N0 + most + gap, a1 = 60 - a0, room = a1 - a0, middle = (t: OlType) => t.at !== "corner";
    if (D === "works" && !long && !odd.length && u() < 0.45) continue;   // (the works leave gaps)
    // The row, from one end to the other: a corner type at each end of a long side of the Rows, and an impossible one somewhere between two ordinary ones.
    const lots: { t: OlType; w: number }[] = [], fits = plain.filter((t) => middle(t) && t.w[0] <= room), ends = long && D === "rows" ? plain.filter((t) => t.at === "corner") : [], corners = B.plainOnly[side] ? [] : odd.filter((t) => t.at === "corner");
    if (!fits.length) continue;   // (the side is too short for anything)
    const oddOnes = B.plainOnly[side] ? [] : odd.filter((t) => middle(t) && t.d[0] <= (long ? 18.5 : deep) && (long ? t.w[0] + (D === "works" ? 1 : 2) * Math.min(...fits.map((f) => f.w[0])) <= room : D !== "rows" ? t.w[0] <= room : t.w[0] + 5.4 * 2 <= room));
    const want = oddOnes.length && B.wish[side] ? oddOnes.find((t) => t.type === B.wish[side]) ?? (corners.some((t) => t.type === B.wish[side]) ? null : strangest(oddOnes.filter((t) => t.type !== "stairhall"), side, true)) : null;
    // (One of the Slackworks that shows itself on the wall by a crossing stands at an end of a long side.)
    const edge = D === "works" && long ? corners.find((t) => t.type === B.wish[side]) : undefined, mark = want ?? edge;
    if (mark) stand(mark, side);
    if (lodge && side === full[1]) lots.push({ t: lodge, w: lodge.w[1] });
    const second = corners.length && u() < OL_SECOND ? Math.floor(u() * 2) : -1;
    if (ends.length) for (let e = 0; e < 2; e++) { const strange = e === second ? strangest(corners, side, true) : null, t = strange ?? pick(ends); if (strange) stand(strange, side); lots.push({ t, w: t.w[0] + (t.w[1] - t.w[0]) * u() }); }
    if (edge) lots.push({ t: edge, w: edge.w[0] + (edge.w[1] - edge.w[0]) * u() });
    let left = room - lots.reduce((s, l) => s + l.w, 0);
    const mid: { t: OlType; w: number }[] = [];
    if (want) { most = Math.max(most, want.d[0]); const w = Math.min(left, want.w[0] + (want.w[1] - want.w[0]) * u()); mid.push({ t: want, w }); left -= w; }
    // (The ordinary ones share what is left: as many as go in at their usual width, each of a type that takes its share.)
    const low = Math.min(...fits.map((t) => t.w[0])), high = Math.max(...fits.map((t) => t.w[1])), usual = D === "rows" ? 6.4 : D === "returns" ? 12.5 : 16;
    let n = Math.max(want ? 0 : 1, Math.round(left / usual)); while (n > 1 && left / n < low) n--; while (left / Math.max(1, n) > high + (lots.length ? 0.4 : 0)) n++;
    // (What the ordinary ones cannot take between them goes to the corners.)
    if (lots.length && n) { const over = left - Math.max(n * low, Math.min(n * high, left)); for (const l of lots) l.w += over / 2; left -= over; }
    const sway = Math.max(0, Math.min(0.07, high / (left / Math.max(1, n)) - 1, 1 - low / (left / Math.max(1, n)))) * (D === "works" ? 0 : 0.95);
    const parts = Array.from({ length: n }, () => 1 + (u() - 0.5) * sway), sum = parts.reduce((s, p) => s + p, 0), plainOnes: { t: OlType; w: number }[] = [];
    for (const p of parts) {
      const w = D === "works" ? Math.max(low, (left * p) / sum - 1.2) : (left * p) / sum, before = plainOnes[plainOnes.length - 1]?.t, l = fits.filter((t) => w >= t.w[0] - 0.01 && w <= t.w[1] + 0.01), fresh = l.filter((t) => t !== before || t.type === "plainterrace");
      if (!l.length) throw new Error(`otherwiselots: no ordinary type is ${w.toFixed(1)} m wide (${D}, block ${B.k})`);
      plainOnes.push({ t: pick(fresh.length ? fresh : l), w });
    }
    const spot = want ? (n > 1 ? 1 + Math.floor(u() * (n - 1)) : Math.floor(u() * 2)) : 0;
    mid.push(...plainOnes.slice(spot)); mid.unshift(...plainOnes.slice(0, spot));
    if (want) { const i = mid.findIndex((l) => l.t === want); mid.splice(spot, 0, ...mid.splice(i, 1)); }
    const row = lodge && lots[0]?.t === lodge ? [...mid, lots[0]] : edge ? (u() < 0.5 ? [...mid, lots[0]] : [lots[0], ...mid]) : ends.length ? [lots[0], ...mid, lots[1]] : mid, slack = row.length > 1 ? Math.max(0, (room - row.reduce((s, l) => s + l.w, 0)) / (row.length - 1)) : 0;
    let a = a0; const made: { b: Building; t: OlType }[] = [];
    row.forEach(({ t, w }, i) => {
      const T = BUILDING_TYPES[t.type], first = i === 0, last = i === row.length - 1, next = slack > 0.3 ? "gap" as const : "party" as const;
      const mats = T.mats.filter((m) => (D === "returns" ? m === "stone" : m === "brick" || m === "stucco")), mat = (mats.length ? mats : T.mats)[Math.floor(u() * (mats.length || T.mats.length))];
      const [f0, f1] = t.floors, lift = D === "returns" ? 0.4 + 0.6 * B.middle : u(), floors = Math.min(f1, f0 + Math.floor(lift * (f1 - f0 + 0.999))), y = OL_YEARS[D], year = Math.min(T.years[1], Math.max(T.years[0], y[0] + Math.floor(u() * (y[1] - y[0]))));
      const entries = T.entries ?? [], e = entries.length ? entries[Math.floor(u() * entries.length)].e : undefined, wall = paint.wall[Math.floor(u() * paint.wall.length)];
      const b = { side, a0: olCm(a), a1: olCm(Math.min(a1, a + w)), n0: OL_N0, d: olCm(Math.max(t.d[0], Math.min(deep, t.d[1]))), type: t.type, year, floors, model: Math.floor(u() * 1000), mat, wall, trim: paint.trim, accent: OL_DOORS[Math.floor(u() * 3)], roof: paint.roof[Math.floor(u() * paint.roof.length)],
        door: olCm(a + w * (D !== "rows" || t.shop ? 0.5 : u() < 0.5 ? 0.26 : 0.74)), flank: [first ? (long ? "street" : "gap") : next, last ? (long ? "street" : "gap") : next], shop: t.shop ? 1 + Math.floor(u() * 900) : 0, done: [], ...(e ? { entry: e } : {}) } as Building;
      // (Its door is kept clear of its ends, and its front stands back as far as its steps come out.)
      const E = entryOf(b);
      if (E) { const [k0, k1] = E.keep, d0 = b.a0 + b.door - k0 + 0.3, d1 = b.a1 - (k1 - b.door) - 0.3; b.door = olCm(Math.max(d0, Math.min(d1, b.door))); b.n0 = olCm(Math.max(OL_N0, E.out + 0.06)); b.d = olCm(b.d - (b.n0 - OL_N0)); }
      made.push({ b, t }); a += w + slack;
    });
    for (const m of made) out.push({ k: "bldg", at, ...m.b } as unknown as Recipe);
    // The side's front door is that of a shop, where the block has shops, or else of the ordinary building nearest the middle.
    const can = made.filter((m) => !m.t.odd || BUILDING_TYPES[m.t.type].entries), sold = can.filter((m) => m.t.shop), door = (sold.length ? sold : can).sort((p, q) => Math.abs(p.b.door - 30) - Math.abs(q.b.door - 30))[0];
    if (door) out.push({ at, ...(door.b.entry ? spotOf(door.b) : { k: "doorSpot", side, a: door.b.door, n: door.b.n0 }) } as Recipe);
  }
  return out;
}
