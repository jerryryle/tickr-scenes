// A top-down map of cities' street graphs (citygraph.ts), for looking at layouts without
// rendering the scene: streets grey, blocks by district (water blue, superblock parks green),
// signalled intersections red, an elevated line's streets purple, a cable car's red and an organic town's freeway orange. Writes one PPM per city to the directory given, named after the
// city's id (ffmpeg turns them into PNGs: see the Makefile's `citymap` target).
// Args: outDir [city ids], every catalogue city (world.ts) when none is named. An argument ending
// in .json is a city file read from there instead (tools/hilldraft.ts writes one), drawn to
// <city id>-<its folder>.png.
import { CityPlan } from "../src/cityplan.ts";
import { cityStyleOf } from "../src/citylooks.ts";
import { catalogue } from "../src/world.ts";
import type { CityFile, CityHead } from "../src/cityfile.ts";
// The height a hill town's map shades darkest (m), at least: its highest junction's where higher.
const HEIGHT_TOP = 10;
// Digits drawn into an RGB image at (x, y), 3 by 5 pixels each doubled, white on black.
const DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001", "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"];
function digits(img: Uint8Array, W: number, H: number, text: string, x0: number, y0: number) {
  for (let k = 0; k < text.length; k++) {
    const g = DIGITS[Number(text[k])];
    for (let r = -1; r <= 5; r++) for (let c = -1; c <= 3; c++) {
      const on = r >= 0 && r < 5 && c >= 0 && c < 3 && g[r * 3 + c] === "1";
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const x = x0 + (k * 4 + c) * 2 + dx, y = y0 + r * 2 + dy;
        if (x >= 0 && y >= 0 && x < W && y < H) img.set(on ? [255, 255, 255] : [20, 20, 20], (y * W + x) * 3);
      }
    }
  }
}
{
  const proc = (globalThis as any).process, fs = proc.getBuiltinModule("fs");
  const [outDir, ...ids] = proc.argv.slice(2);
  const fromJson = (path: string): CityFile => ({ ...JSON.parse(fs.readFileSync(path, "utf8")), contents: () => null });
  const cities: CityHead[] = ids.length ? ids.map((id: string) => id.endsWith(".json") ? fromJson(id) : catalogue().find((c) => c.id === id) ?? (() => { throw new Error(`citymap: no city "${id}"`); })()) : catalogue();
  const outName = (F: CityHead, i: number) => ids[i]?.endsWith(".json") ? `${F.id}-${ids[i].split("/").slice(-2, -1)[0]}` : F.id;
  const DIST: Record<string, [number, number, number]> = { downtown: [150, 160, 190], commercial: [215, 190, 150], residential: [170, 210, 150], industrial: [190, 180, 170], park: [90, 170, 90] };
  for (const [ci, F] of cities.entries()) {
    const plan = new CityPlan(F.key, cityStyleOf(F), F.key, F), G = plan.graph;
    const S = 0.5, pad = 40, { x0, z0, x1, z1 } = G.bounds;
    const W = Math.ceil((x1 - x0 + 2 * pad) * S), H = Math.ceil((z1 - z0 + 2 * pad) * S);
    const img = new Uint8Array(W * H * 3).fill(235);
    const px = (x: number) => (x - x0 + pad) * S, pz = (z: number) => (z - z0 + pad) * S;
    const fill = (poly: [number, number][], c: [number, number, number]) => {
      const P = poly.map(([x, z]) => [px(x), pz(z)]);
      const zs = P.map((p) => p[1]), lo = Math.max(0, Math.floor(Math.min(...zs))), hi = Math.min(H - 1, Math.ceil(Math.max(...zs)));
      for (let y = lo; y <= hi; y++) {
        const xs: number[] = [];
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i]; if ((ay > y + 0.5) !== (by > y + 0.5)) xs.push(ax + (y + 0.5 - ay) * (bx - ax) / (by - ay)); }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) img.set(c, (y * W + x) * 3);
      }
    };
    // The sea (outline.ts), under everything.
    const O = plan.outline;
    if (O.sea !== null) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (O.inSea(x / S + x0 - pad, y / S + z0 - pad)) img.set([95, 150, 205], (y * W + x) * 3);
    // Streets: each a quad of its full width, then the blocks over them.
    for (const st of G.streets) {
      const a = G.streetPt(st.id, 0, -st.half), b = G.streetPt(st.id, st.len, -st.half), c = G.streetPt(st.id, st.len, st.half), d = G.streetPt(st.id, 0, st.half);
      fill([[a.x, a.z], [b.x, b.z], [c.x, c.z], [d.x, d.z]], st.inCity ? [120, 120, 125] : [160, 150, 120]);
    }
    for (const nd of G.nodes) if (nd.arms.length > 1) fill([[nd.x - 9, nd.z - 9], [nd.x + 9, nd.z - 9], [nd.x + 9, nd.z + 9], [nd.x - 9, nd.z + 9]], [120, 120, 125]);
    for (const b of G.blocks) fill(b.poly, b.water ? [70, 130, 200] : b.park ? DIST.park : DIST[plan.district(b.kx, b.kz)] ?? [200, 200, 200]);
    // An elevated line's streets purple, a cable car's red, down their middles.
    for (const st of G.streets) if (st.tags.elevated || st.tags.cable || st.tags.freeway) {
      const w = st.tags.freeway ? 6 : st.tags.elevated ? 4 : 2, a = G.streetPt(st.id, 0, -w), b = G.streetPt(st.id, st.len, -w), c = G.streetPt(st.id, st.len, w), d = G.streetPt(st.id, 0, w);
      fill([[a.x, a.z], [b.x, b.z], [c.x, c.z], [d.x, d.z]], st.tags.freeway ? [215, 120, 40] : st.tags.elevated ? [130, 60, 180] : [210, 40, 40]);
    }
    for (const nd of G.nodes) if (nd.control === "signal") fill([[nd.x - 3, nd.z - 3], [nd.x + 3, nd.z - 3], [nd.x + 3, nd.z + 3], [nd.x - 3, nd.z + 3]], [210, 60, 50]);
    // A hill town (ground.ts): each street and junction shaded by its height, from grey at 0 to dark
    // red at its top, and each junction above 0 labelled with its height in metres.
    if (!plan.ground.flat) {
      const top = Math.max(HEIGHT_TOP, ...G.nodes.map((n) => n.y));
      const tint = (y: number): [number, number, number] => { const u = Math.min(1, y / top); return [Math.round(120 + 100 * u), Math.round(120 - 90 * u), Math.round(125 - 95 * u)]; };
      for (const st of G.streets) {
        const n = Math.max(1, Math.ceil(st.len / 6));
        for (let i = 0; i < n; i++) {
          const s0 = st.len * i / n, s1 = st.len * (i + 1) / n, a = G.streetPt(st.id, s0, -st.half + st.kerb), b = G.streetPt(st.id, s1, -st.half + st.kerb), c = G.streetPt(st.id, s1, st.half - st.kerb), d = G.streetPt(st.id, s0, st.half - st.kerb);
          fill([[a.x, a.z], [b.x, b.z], [c.x, c.z], [d.x, d.z]], tint(plan.ground.street(st.id, (s0 + s1) / 2)));
        }
      }
      for (const nd of G.nodes) {
        if (nd.arms.length > 1) fill([[nd.x - 6, nd.z - 6], [nd.x + 6, nd.z - 6], [nd.x + 6, nd.z + 6], [nd.x - 6, nd.z + 6]], tint(nd.y));
        if (nd.y > 0 && !nd.joint) digits(img, W, H, String(nd.y), Math.round(px(nd.x)) - 3 * String(nd.y).length, Math.round(pz(nd.z)) - 5);
      }
    }
    const head = new TextEncoder().encode(`P6\n${W} ${H}\n255\n`), out = new Uint8Array(head.length + img.length);
    out.set(head); out.set(img, head.length);
    fs.writeFileSync(`${outDir}/${outName(F, ci)}.ppm`, out);
    console.log(`${F.id}: ${plan.style.id} ${plan.layout}${plan.freeway ? `, freeway ${plan.fwCurve ? plan.fwCurve.kind : "straight"}` : ""}, ${G.nodes.length} nodes, ${G.streets.length} streets, ${G.blocks.length} blocks (${G.blocks.filter((b) => b.water).length} water, ${G.blocks.filter((b) => b.park && b.area > 5000).length} superblock parks, ${G.blocks.filter((b) => !b.square && b.inCity).length} lotted, ${G.blocks.filter((b) => !b.square && b.inCity && b.anchor).length} of them with room for a site; ${G.streets.filter((s) => / Circle$/.test(s.name)).length / 8} circuses, ${new Set(G.streets.filter((s) => s.ring).map((s) => s.name)).size} roundabouts, ${plan.layout === "organic" ? "no" : new Set(G.streets.filter((s) => !/Circle|Roundabout/.test(s.name) && Math.abs(Math.abs(Math.cos(s.h0)) - Math.SQRT1_2) < 0.15).map((s) => s.name)).size} diagonal avenues; industrial blocks able to take a site ${G.blocks.filter((b) => plan.district(b.kx, b.kz) === "industrial" && (b.square || b.anchor)).length}/${G.blocks.filter((b) => plan.district(b.kx, b.kz) === "industrial").length})`);
  }
}
