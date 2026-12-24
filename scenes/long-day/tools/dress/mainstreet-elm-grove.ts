// Elm Grove's dressing script (make dress CITY=mainstreet-elm-grove): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { dresser } from "./kit.ts";   // (First, so that the drawing files load in the scene's own order.)
import { historyOf, hyClears, streetBlock } from "../streethistory.ts";
import { BLOCK } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { ELM_TOWERS } from "../../src/city-mainstreet/elm-grove-look.ts";
import { ELM_LAWNS } from "../../src/city-mainstreet/elm-grove-dress.ts";   // (after the kit, whose modules it is one of)

const D = await dresser("mainstreet-elm-grove"), G = D.G;
// The buildings of the streets' history go up first. make streets ARGS=mainstreet-elm-grove comes after this: it puts up the same ones and hangs their signs.
for (const b of D.blocks) if (streetBlock(D.plan, b.b, b.recipes)) b.recipes = [...b.recipes.filter((r) => !hyClears(D.plan, b.b, r)), ...historyOf(D.plan, b.b).map((r) => ({ at: [Math.floor(b.x / BLOCK) * BLOCK, Math.floor(b.z / BLOCK) * BLOCK, 0] as [number, number, number], ...r }))];
D.rebuilt();

// ---- the elms -------------------------------------------------------------------------------------
// How far past a trunk, away from the road, a crown may reach: short of whatever stands as high as it.
function room(id: number, s: number, n: number): number {
  const sg = Math.sign(n);
  for (let o = 1; o <= 3.6; o += 0.4) for (const u of [-5, -2.5, 0, 2.5, 5]) { const [x, z] = D.onStreet(id, s + u, n + sg * (o + 0.5)); if (D.topAt(x, z) > 7) return o - 0.4; }
  return 3.6;
}
const elms = new Map<number, [number, number][]>();   // (each street's, by how far along it and to which side)
function elm(id: number, s: number, n: number, lit: boolean) {
  const [x, z] = D.onStreet(id, s, n), k = D.rand(x, z, 1);
  const r = D.addToStreet(id, "elmTree", D.onStreet(id, s), { n: Math.round(n * 100) / 100, out: Math.round(Math.max(0.6, Math.min(2.4, room(id, s, n))) * 100) / 100, h: 8.9 + Math.round(k * 6) / 10, g: Math.floor(D.rand(x, z, 2) * 4), ...(lit ? { lit: 1 } : {}) });
  elms.set(id, [...(elms.get(id) ?? []), [s, Math.sign(n)]]);
  return r;
}
// The tunnels: the streets the truck spends most time on, and the named ones round the campus.
const NAMED = [93, 95, 97, 99, 101, 104, 107, 109, 147, 149, 151, 153, 154, 156, 159, 162, 105, 157, 208, 254, 1156, 1211, 1242, 224, 226, 228, 230];
const tunnel = new Set([...NAMED, ...D.busiest(110).map(([st]) => st.id)]);

// Every street tree becomes an elm where it stands, but for those within 4.5 m of a corner, which stay as
// they are: a camera over a junction would look down on an elm's wide crown. (The elms are put down once the
// stock trees they replace are out.)
const byCorner = (id: number, s: number) => [2 * id, 2 * id + 1].some((f) => { const [a0, a1] = D.span(f); return Math.abs(s - G.streets[id].len / 2) > Math.abs(a1 - a0) / 2 - 4.5; });
const were: [number, number, number][] = [];
D.edit((r, { street }) => {
  if (!street || r.k !== "tree" || !street.inCity) return;
  const at = r.at ?? [(r.t as number[])[0] * BLOCK, (r.t as number[])[1] * BLOCK, 0], [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x as number, r.z as number), [s, n] = G.toStreet(street.id, x, z);
  if (Math.abs(n) < 6.2 || s < 1 || s > street.len - 1 || byCorner(street.id, s)) return;
  were.push([street.id, s, n]);
  return false;
});
D.clear(0, 0, 1);   // (It gathers the doors and the crews' work areas.)
const { doors, areas } = D as any as { doors: { x: number; z: number; nx: number; nz: number; half: number }[]; areas: { zones: { face: number; lo: number; hi: number }[] } };
// Whether a place `s` along street `id` is by a stop, where a camera at the far kerb looks at the truck.
const byStop = (id: number, s: number) => areas.zones.some((Z) => Z.face >> 1 === id && s > Math.min(Z.lo, Z.hi) - 12 && s < Math.max(Z.lo, Z.hi) + 12);
// One whose place is before a door or in a crew's work area now stands at the nearest clear place within 12 m, 9 m or more from the next, or goes.
for (const [id, s, n] of were) {
  const st = G.streets[id], sg = Math.sign(n), at = Array.from({ length: 49 }, (_, k) => s + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5).find((u) => {
    const [x, z] = D.onStreet(id, u, n);
    return u > 1 && u < st.len - 1 && !byCorner(id, u) && D.clear(x, z, 0.45) && !(elms.get(id) ?? []).some(([v, q]) => q === sg && Math.abs(v - u) < 9);
  });
  if (at === undefined) continue;
  const [x, z] = D.onStreet(id, at, n);
  D.stand(x, z, 0.45); elm(id, at, n, tunnel.has(id));
}
// More stand between them on the tunnel streets, about 14 m apart and away from the stops.
for (const id of tunnel) {
  const st = G.streets[id], n = st.half - st.kerb + 0.75;
  for (const sg of [-1, 1]) for (let s = 14; s < st.len - 14; s += 0.5) {
    const L = elms.get(id) ?? [], [x, z] = D.onStreet(id, s, sg * n);
    if (L.some(([u, q]) => q === sg && Math.abs(u - s) < 13) || byCorner(id, s) || byStop(id, s) || !D.fits(x, z) || !D.clear(x, z, 0.45)) continue;
    D.stand(x, z, 0.45); elm(id, s, sg * n, true);
  }
}

// ---- across the streets ---------------------------------------------------------------------------
D.busiest(90).forEach(([st], i) => {
  const at = D.gantry(st.id, st.len * (0.35 + 0.3 * D.rand(st.id)), { r: 0.15, reach: 14 });
  if (at) D.addToStreet(st.id, "elmString", at.at, { half: Math.round(at.half * 100) / 100, kind: i % 3 === 2 ? 1 : 0 });
});

// ---- on the pavements and the lawns behind them ---------------------------------------------------
// Whether nothing in `l` is within r m of (x, z), which is put in it then: what a town has here and there stays apart.
const apart = (l: [number, number][], x: number, z: number, r: number) => !l.some(([p, q]) => Math.hypot(p - x, q - z) < r) && l.push([x, z]) > 0;
let c = 0;
const owls: [number, number][] = [], kiosks: [number, number][] = [], racks: [number, number][] = [];
// (`make streets` moves a shop's door to here afterwards.)
const NO_RACK = [287, -173.5];
const near = new Set(D.busiest(420).map(([st]) => st.id));
for (const b of D.blocks) if (b.b.inCity && !b.b.water) for (const f of D.faces(b.id)) {
  if (!near.has(f >> 1)) continue;
  // (An owl's face is to the road, turned a little to the traffic coming up its own side, so that it reads from a stop's camera and a truck's.)
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.95, out: 1, max: 1 })) if (apart(owls, x, z, 90)) D.addToBlock(b.id, "elmOwl", [x, z, rot + 0.3], { c: c++ % 10 });
  if (b.district !== "residential" || b.facility === "school") {
    if (D.rand(f, 3) < 0.5) { for (const [x, z, rot] of D.kerbSpots(f, { r: 1, out: 1.05, max: 1 })) if (!owls.some(([p, q]) => Math.hypot(p - x, q - z) < 25) && apart(kiosks, x, z, 90)) D.addToBlock(b.id, "elmKiosk", [x, z, rot]); }
    else for (const [x, z, rot] of D.kerbSpots(f, { r: 1.3, out: 1.35, max: 1 })) if (Math.hypot(x - NO_RACK[0], z - NO_RACK[1]) > 4 && apart(racks, x, z, 50)) D.addToBlock(b.id, "elmRack", [x, z, rot], { n: 3 });
  }
}

// ---- on the walls and underfoot --------------------------------------------------------------------
// Here and there a wall of a shop, a pavilion, a works or a warehouse that looks on a street nearby has a poster
// or a pair of banners (a recipe, since a full chunk draws no trim), clear of the doors. Each is 20 m or
// more from the next, and of a kind that none within 50 m is.
const hung: [number, number, number][] = [];
for (const q of D.buildings("lotBuilding", "warehouse")) {
  const store = q.r.k === "warehouse", use = q.r.use as string, works = store || use === "works";
  if ((!works && use !== "shop" && use !== "tower" && use !== "pavilion") || !q.block.b.inCity) continue;
  const [bx, bz, rot] = q.at;
  for (let k = 0; k < 4; k++) {
    const len = k % 2 ? q.d : q.w, dep = (k % 2 ? q.w : q.d) / 2, th = rot + k * Math.PI / 2, f = { ox: bx, oz: bz, rot: th }, [x, z] = frameApply(f, 0, -dep), [ox, oz] = frameApply(f, 0, -dep - 2.5), st = D.streetNear(ox, oz), n = Math.abs(G.toStreet(st.id, ox, oz)[1]);
    if (len < 4 || n > st.half + (store ? 14 : 11) || store && q.r.yardSide === [0, 3, 2, 1][k]) continue;   // (not a warehouse's dock doors)
    const step = works ? 3 : 4.6, m = Math.max(1, Math.floor((len - 0.8) / step)), p: number[][] = [];
    for (let i = 0; i < m; i++) {
      const u = (i + 0.5 - m / 2) * step, [px, pz] = frameApply(f, u, -dep);
      if (doors.some((d) => Math.hypot(d.x - px, d.z - pz) < d.half + 1.35)) continue;
      // (A hall may stand back behind its apron: a bay is dressed where nothing stands between it and the street.)
      if ([1.2, 2.5, 4, 5.5, 7, 8.5, 10, 11.5].some((o) => o - 2.5 < n - st.half && D.topAt(...frameApply(f, u, -dep - o)) > 2)) continue;
      if (hung.some(([a, b]) => Math.hypot(a - px, b - pz) < 20)) continue;
      const by = new Set(hung.filter(([a, b]) => Math.hypot(a - px, b - pz) < 50).map((h) => h[2])), kinds = [0, 4, 1, 6, 2, 5, 3, 7].filter((k) => !by.has(k));
      if (!kinds.length) continue;
      const kind = kinds[Math.floor(D.rand(px, pz) * kinds.length)];
      hung.push([px, pz, kind]); p.push([Math.round(u * 100) / 100, kind]);
    }
    if (p.length) D.addToBlock(q.block.id, "elmWall", [Math.round(x * 100) / 100, Math.round(z * 100) / 100, th], { p });
  }
}
// A star lies in the pavement of each shopping street the truck uses most, 40 m or more from the next.
const stars: [number, number][] = [];
for (const id of tunnel) for (const f of [2 * id, 2 * id + 1]) {
  const [a0, a1] = D.span(f);
  for (let a = a0 + 5, i = 0; a < a1 - 5; a += 13, i++) {
    const [ix, iz] = D.onFace(f, a, -3), b = D.blockAt(ix, iz), at = D.onFace(f, a, 1.5);
    if (b && (b.district === "commercial" || b.district === "downtown") && apart(stars, at[0], at[1], 40)) D.addToBlock(b.id, "elmPave", at, { c: i % 2 });
  }
}
for (const b of D.blocks) for (const r of [...b.recipes]) if (r.k === "dock") D.addToBlock(b.id, "elmDock", r.at as [number, number, number], { L: r.L });

// ---- the campus and its lawns ---------------------------------------------------------------------
// What stands on a park's grass takes the place of the trees within `r` m of it. The band's takes that of the
// trees in its ring's way alone.
const lawns: [number, number, number][] = [...ELM_TOWERS.map(([x, z]): [number, number, number] => [x, z, 7]), ...ELM_LAWNS.map(([x, z, r]): [number, number, number] => [x, z, r + 2]),
  [171.6, 85.5, 9], [216.1, 74.8, 7], [-19.2, -191.5, 6]];
D.edit((r, { block }) => {
  if (!block || (r.k !== "tree" && r.k !== "conifer")) return;
  const [ox, oz, rot] = r.at ?? [0, 0, 0], [x, z] = frameApply({ ox, oz, rot }, r.x as number, r.z as number);
  return !lawns.some(([a, b, q], i) => { const d = Math.hypot(a - x, b - z); return d < q && !(i >= ELM_TOWERS.length && i < ELM_TOWERS.length + ELM_LAWNS.length && d < q - 4); });
});
const gates: [number, number][] = [];
const put = (k: string, x: number, z: number, rot: number, f: Record<string, unknown> = {}) => D.addToBlock(D.blockAt(x, z)!.id, k, [x, z, rot], f);
put("elmOwl", 171.6, 85.5, -1.32, { c: 4, size: 3.4 }); put("elmBed", 171.6, 85.5, 0, { r: 4.8 });
put("elmOwl", 216.1, 74.8, 0.41, { c: 1, size: 4 }); put("elmBed", 216.1, 74.8, 0, { r: 5 });
put("elmOwl", -139.2, -394.7, 1.6, { c: 0, size: 3.2 }); put("elmBed", -139.2, -394.7, 0, { r: 4.6 });
put("elmOwl", -99.5, 358.5, 0, { c: 3, size: 3.6 }); put("elmBed", -99.5, 358.5, 0, { r: 5.5 });
put("elmOwl", -19.2, -191.5, 1.5, { c: 2, size: 3.4 }); put("elmBed", -19.2, -191.5, 0, { r: 4.8 });
// Campus lamps go round the edges of the parks, where the grass is open, between a gate pier at either end.
for (const b of D.blocks) if (b.b.inCity && !b.b.water && b.district === "park") for (const f of D.faces(b.id)) {
  for (const s of D.strips(f, { depth: 2.4, min: 3, from: 0.8 })) {
    const n = Math.floor((s.a1 - s.a0 - 2.5) / 5.5), last = n - n % 3;
    for (let i = 0; i <= n; i++) {
      const [x, z, rot] = D.onFace(f, s.a0 + 1.5 + i * 5.5, -2), k = i % 3 === 1 ? "elmPost" : last && (i === 0 || i === last) ? "elmGate" : "";
      if (!k || lawns.some(([p, q, r]) => Math.hypot(p - x, q - z) < r) || k === "elmGate" && !apart(gates, x, z, 15)) continue;
      D.addToBlock(b.id, k, [x, z, rot]);
    }
  }
}
D.write();
