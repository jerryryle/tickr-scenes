// Test: the street graph's geometry (citygraph.ts) in every catalogue city. (test/catalogue.ts checks that every node
// can be reached both ways from the way in.)
// 1. A face borders the block that lists it, a block is found at a point inside it, and a place on a face is found
//    again from its world point (facePt, toFace).
// 2. A block of the square grid has its four faces in the order north, west, south, east of shapes.ts frontPt, each
//    with frontPt's frame, so what is drawn in the one lies where the graph puts the other.
// 3. At a signalled crossroads, opposite approaches share a phase and crossing ones do not.
// 4. A route from the way in to a street has a path with no jump in it.
import { CityPlan } from "../src/cityplan.ts";
import { insidePoint } from "../src/cityfile.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { BLOCK } from "../src/grid.ts";
import { hash2 } from "../src/rng.ts";
import { Path, planRoute } from "../src/route.ts";
import { frontPt } from "../src/shapes.ts";
import { catalogue } from "../src/world.ts";

const proc = (globalThis as any).process, errs: string[] = [];
const ROUTES = 12, NEAR = 0.02;   // (m: a city file's points are to the centimetre)
let faces = 0, square = 0, crossroads = 0, routes = 0;
for (const F of catalogue()) {
  const G = new CityPlan(F.key, cityStyleOf(F)).graph, err = (m: string) => { if (errs.length < 30) errs.push(`${F.id}: ${m}`); };
  for (const b of G.blocks) {
    const at = `block ${b.kx},${b.kz}`, [ix, iz] = insidePoint(b.poly, b.cx, b.cz);
    if (G.blockAt(ix, iz)?.id !== b.id) err(`${at} is not found at ${ix.toFixed(1)},${iz.toFixed(1)}, inside it`);
    for (const f of b.faces) {
      faces++;
      if (G.faceBlock[f] !== b.id) err(`face ${f} of ${at} borders block ${G.faceBlock[f]}`);
      const a0 = G.faceA0(f), a1 = G.faceA1(f);
      for (const u of [0.1, 0.5, 0.9]) for (const n of [-3, 0, 5]) {
        const a = a0 + (a1 - a0) * u, p = G.facePt(f, a, n), [ba, bn] = G.toFace(f, p.x, p.z);
        if (Math.hypot(ba - a, bn - n) > NEAR) err(`face ${f} of ${at}: (${a.toFixed(2)}, ${n}) reads back as (${ba.toFixed(2)}, ${bn.toFixed(2)})`);
      }
    }
    // (A square block of the grid: 42 m a side, in the middle of its tile's lines.)
    if (b.faces.length !== 4 || Math.abs(b.area - 42 * 42) > 1 || Math.hypot(b.cx - b.kx * BLOCK - 39, b.cz - b.kz * BLOCK - 39) > NEAR) continue;
    square++;
    for (let side = 0; side < 4; side++) for (const [a, n] of [[9, 0], [30, -3], [51, 20]]) {
      const f = G.sideFace(b, side); if (f < 0) { err(`${at} has no face on side ${side}`); break; }
      const p = G.facePt(f, a, n), [lx, lz] = frontPt(side, a, n), d = Math.hypot(p.x - b.kx * BLOCK - lx, p.z - b.kz * BLOCK - lz);
      if (d > NEAR) err(`${at} side ${side}: (${a}, ${n}) is ${d.toFixed(2)} m from where it is drawn`);
    }
  }
  for (const N of G.nodes) {
    if (N.control !== "signal" || N.arms.length !== 4) continue;
    // (A square one: each arm a quarter turn from the next.)
    const turn = (i: number, k: number) => Math.abs(Math.atan2(Math.sin(N.arms[k].h - N.arms[i].h), Math.cos(N.arms[k].h - N.arms[i].h)));
    if (!N.arms.every((_, i) => N.arms.every((_, k) => { const t = turn(i, k) / (Math.PI / 2); return Math.abs(t - Math.round(t)) < 0.1; }))) continue;
    crossroads++;
    N.arms.forEach((_, i) => N.arms.forEach((_, k) => { if (k > i && (N.phaseOf[i] === N.phaseOf[k]) !== (turn(i, k) > Math.PI * 0.75)) err(`node ${N.id}: arms ${i} and ${k} have phases ${N.phaseOf[i]} and ${N.phaseOf[k]}`); }));
  }
  const g0 = G.gates[0]!, st0 = G.streets[g0.street], from = st0.id * 2 + (st0.n0 === g0.node ? 1 : 0), town = G.streets.filter((s) => s.inCity), q = { x: 0, z: 0, h: 0, k: 0 };
  for (let k = 0; k < ROUTES; k++) {
    const s = town[Math.floor(hash2(k, 1, 0, 1) * town.length)], d = s.id * 2 + (s.oneway ? 0 : k % 2);
    const r = planRoute(G, from, 20, [{ d, after: G.faceLen(d) / 2 }], 30000, (e) => G.streets[e >> 1].inCity);
    if (!r) { err(`no route from the way in to street ${s.id}`); continue; }
    routes++;
    const P = new Path(G, r);
    let px = NaN, pz = NaN;
    for (let t = 0; t <= P.length; t += 0.5) {
      P.eval(t, q);
      if (!Number.isFinite(q.x + q.z + q.h) || Math.hypot(q.x - px, q.z - pz) > 0.8) { err(`the path to street ${s.id} jumps at ${t.toFixed(1)} m`); break; }
      px = q.x; pz = q.z;
    }
  }
}
console.log(`citygraph: ${faces} faces, ${square} square blocks, ${crossroads} square crossroads and ${routes} routes in ${catalogue().length} cities`);
if (!square || !crossroads) errs.push("no square block or no square crossroads was checked");
if (errs.length) { for (const e of errs) console.error(e); proc.exit(1); }
