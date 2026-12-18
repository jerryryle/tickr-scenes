// Test: on a block whose site is laid out on its anchor (citygraph.ts CBlock.anchor), the site's
// 42 m square lies inside the block (all but its edges), and the lots' ground round it (city.ts
// lotGround) covers exactly the rest of the block: nothing left bare, nothing laid over the site.
// Also: a block's ground (city.ts slab) covers just the block, concave ones too (a warped
// superblock's T-junction notch).
// Also: the layout of a dock, a stand or a rental lot in the city's contents, which draw it, is the
// one siteLayout gives, which the trucks use.
// Args (all optional): a catalogue city id (all of the catalogue by default)
import { lotGround, siteSquare } from "../src/city.ts";
import { CityPlan } from "../src/cityplan.ts";
import { slab } from "../src/shapes.ts";
import { inPoly } from "../src/citygraph.ts";
import { holdsNoStop, siteLayout } from "../src/facilities.ts";
import { cityById } from "../src/visits.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import type { Batch } from "../src/geom.ts";
const area = (p: [number, number][]) => { let A = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length]; A += a * d - c * b; } return Math.abs(A) / 2; };
// (slab's top, as triangles: a Batch that only records them, flat ones.)
const tops = (poly: [number, number][]) => {
  const tris: [number, number][][] = [];
  const rec = { tri: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => { if (ay === by && by === cy) tris.push([[ax, az], [bx, bz], [cx, cz]]); } };
  slab(rec as unknown as Batch, poly, 0, 0.15, 0);
  return tris;
};
// (A layout as text, its fields in order.)
const flat = (L: object) => JSON.stringify(Object.entries(JSON.parse(JSON.stringify(L))).sort(([p], [q]) => (p < q ? -1 : 1)));
{
  const proc = (globalThis as any).process, errs: string[] = [];
  let n = 0, blocks = 0, layouts = 0;
  const cities = proc.argv[2] ? [cityById(proc.argv[2])!] : catalogue();
  for (const F of cities) {
    const plan = new CityPlan(F.key, cityStyleOf(F)), G = plan.graph;
    for (const b of G.blocks) {
      if (!b.inCity) continue;
      const where = `${F.id} block ${b.kx},${b.kz}`;
      // The contents list the layout of the block's dock, stand or rental lot. (An anchored block's is
      // drawn on its frame's side 0, whichever side the layout gives.)
      const site = siteLayout(plan, b.kx, b.kz), drawn = !b.square && b.anchor ? { ...site, side: 0 } : site;
      const laid = (plan.contents?.blocks.get(b.id) ?? []).filter((r) => r.L);
      layouts += laid.length;
      if (laid.some((r) => flat(r.L as object) !== flat(drawn))) errs.push(`${where}: the ${site.kind} its contents draw is not laid out as the one its trucks use`);
      else if (!laid.length && !holdsNoStop(plan, b.kx, b.kz) && (site.kind === "dock" || site.kind === "stand" || site.kind === "lot")) errs.push(`${where}: its contents draw no ${site.kind}, where its trucks use one`);
      // The block's ground: its area, every triangle inside it.
      const tris = tops(b.poly as [number, number][]), got = tris.reduce((s, t) => s + area(t), 0);
      blocks++;
      if (Math.abs(got - b.area) > 0.5) errs.push(`${where}: ground ${got.toFixed(1)} m2 for a block of ${b.area.toFixed(1)} m2`);
      else if (tris.some((t) => area(t) > 0.01 && !inPoly(b.poly, (t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3))) errs.push(`${where}: ground laid outside the block`);
      if (b.square || !b.anchor) continue;
      const { pieces, inside: rest } = lotGround(b.poly as [number, number][], siteSquare(G, b.anchor));
      const lots = pieces.reduce((s, p) => s + area(p), 0), inside = rest.length >= 3 ? area(rest) : 0;
      n++;
      if (Math.abs(lots + inside - b.area) > 1) errs.push(`${where}: lots' ground ${lots.toFixed(0)} m2 + site ${inside.toFixed(0)} m2, block ${b.area.toFixed(0)} m2`);
      // (The anchor's fit lets the square's edges, where a site has only fences, stand up to a
      // metre or two out of the block: at least a/n 10.2..49.8 by 0.5..40.2 is inside.)
      if (inside < 39.6 * 39.7) errs.push(`${where}: only ${inside.toFixed(0)} m2 of the site's square inside the block`);
    }
  }
  console.log(`sites: ${cities.length} cities, ${blocks} blocks, ${n} anchored, ${layouts} listed layouts`);
  if (errs.length) { for (const e of errs.slice(0, 10)) console.error(e); if (errs.length > 10) console.error(`(+${errs.length - 10} more)`); proc.exit(1); }
}
