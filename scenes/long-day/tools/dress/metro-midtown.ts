// Midtown's dressing script (make dress CITY=metro-midtown): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";
import type { Recipe } from "../../src/contents.ts";

const D = await dresser("metro-midtown");
const at = (r: Recipe) => r.at as [number, number, number];

// The buildings stay the stock ones here: tools/streets.ts builds the streets from their history and hangs the marquees, signs, carpets, stars and
// searchlights on what it built (tools/streetshows.ts), so make streets ARGS=metro-midtown comes after this.

// One stage prop stands in each of five parks, and in a few others a trio of the chorus kicks on a stage where the truck is most often near.
const open = D.blocks.filter((b) => b.recipes.some((r) => r.k === "park")).flatMap((b) => D.faces(b.id).flatMap((f) => D.strips(f, { depth: 3.6, min: 5, from: 0.6 }).map((st) => ({ b, st, x: st.at[0], z: st.at[1] }))));
const lawns = new Map<number, (typeof open)[number]>();
for (const o of open) if (!lawns.has(o.b.id)) lawns.set(o.b.id, o);
const props = D.bestSpots([...lawns.values()], 5, 60).picks;
props.forEach((o, i) => D.addToBlock(o.b.id, "midProp", [o.x, o.z, o.st.at[2] + 0.5], { v: i }));   // (the first five: the sixth, a dancing shoe, looks like a slide in a park)
const trios = D.bestSpots(open.filter((o) => o.st.len >= 8.5 && !props.some((q) => q.b === o.b)), 6, 40).picks;
for (const o of trios) D.addToBlock(o.b.id, "midTrio", o.st.at, {});
console.log(`${trios.length} stages, ${props.length} props in ${lawns.size} parks`);
for (const b of D.blocks) for (const r of b.recipes.filter((q) => q.k === "garage")) D.addToBlock(b.id, "midGarage", at(r), { side: r.side });

// ---- streets ------------------------------------------------------------------------------------
// What stands across the streets. The chorus lines go first, each where the truck most often has it ahead, 35
// to 260 m down the street it is driving, after those already placed; then the giant props, which are seen
// from further off; then curtains along the streets the truck drives most.
const spanned: [number, number, number][] = [];   // (x, z, and the room it keeps)
const across = (st: (typeof D.streets)[number], k: string, r: number, room: number, fields: (n: number) => Record<string, unknown>, s = st.len / 2) => {
  if (st.tags.elevated || st.tags.freeway || st.len < 50) return false;
  const [mx, mz] = D.onStreet(st.id, s);
  if (spanned.some(([x, z, q]) => Math.hypot(x - mx, z - mz) < Math.max(q, room))) return false;
  D.cap = Infinity;
  const G = D.gantry(st.id, s, { r, reach: 14 }) ?? D.gantry(st.id, s, { r, reach: 14, over: ["tree"] });
  D.cap = 12_000;
  if (!G) return false;
  D.addToStreet(st.id, k, G.at, { half: G.half, ...fields(spanned.length) });
  spanned.push([mx, mz, room]);
  return true;
};
const ahead: { x: number; z: number; dx: number; dz: number }[] = [], P = D.use().pts;
for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dz); if (l > 1 && l < 30) ahead.push({ x: P[i][0], z: P[i][1], dx: dx / l, dz: dz / l }); }
function closers(n: number, near: number, far: number, put: (st: (typeof D.streets)[number], i: number) => boolean, what: string) {
  const sees = D.busiest(600).map(([st]) => { const [x, z] = D.onStreet(st.id, st.len / 2); return { st, hits: ahead.flatMap((p, i) => { const f = (x - p.x) * p.dx + (z - p.z) * p.dz, o = Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx); return f > near && f < far && o < 8 ? [i] : []; }) }; });
  const seen = new Set<number>();
  for (let got = 0; got < n && sees.length;) {
    const adds = (s: (typeof sees)[number]) => s.hits.reduce((m, h) => m + (seen.has(h) ? 0 : 1), 0);
    const best = sees.reduce((p, q) => (adds(q) > adds(p) ? q : p));
    sees.splice(sees.indexOf(best), 1);
    if (put(best.st, got)) { got++; best.hits.forEach((h) => seen.add(h)); }
  }
  console.log(`${what}: one is ahead for ${(100 * seen.size / ahead.length).toFixed(1)}% of the driving`);
}
closers(9, 35, 260, (st) => across(st, "midGate", 0.75, 110, () => ({ v: 0, kind: 1 })), "chorus lines");
closers(12, 45, 420, (st, i) => across(st, "midGate", 0.75, 110, () => ({ v: i % 6, kind: 2 })), "props");
let gates = 0;
for (const [st] of D.busiest(400)) if (gates < 20 && across(st, "midGate", 0.75, 100, (n) => ({ v: n % 6, kind: 0 }))) gates++;
console.log(`${gates} curtains`);
D.write();
