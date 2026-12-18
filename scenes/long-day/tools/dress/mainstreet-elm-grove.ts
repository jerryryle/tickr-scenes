// Elm Grove's dressing script (make dress CITY=mainstreet-elm-grove): what it puts on the streets and blocks of
// its stock files. tools/dress/kit.ts has what it is written with.
import { BLOCK } from "../../src/grid.ts";
import { frameApply } from "../../src/placed.ts";
import { dresser } from "./kit.ts";

const D = await dresser("mainstreet-elm-grove"), G = D.G;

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
  const r = D.addToStreet(id, "elmTree", D.onStreet(id, s), { n: Math.round(n * 100) / 100, out: Math.round(Math.max(0.6, Math.min(3.4, room(id, s, n))) * 100) / 100, h: 9.9 + Math.round(k * 6) / 10, g: Math.floor(D.rand(x, z, 2) * 4), ...(lit ? { lit: 1 } : {}) });
  elms.set(id, [...(elms.get(id) ?? []), [s, Math.sign(n)]]);
  return r;
}
// The tunnels: the streets the truck spends most time on, and the named ones round the campus.
const NAMED = [93, 95, 97, 99, 101, 104, 107, 109, 147, 149, 151, 153, 154, 156, 159, 162, 105, 157, 208, 254, 1156, 1211, 1242, 224, 226, 228, 230];
const tunnel = new Set([...NAMED, ...D.busiest(110).map(([st]) => st.id)]);

// Every street tree becomes an elm where it stands. (They are put down once the stock ones are out.)
const were: [number, number, number][] = [];
D.edit((r, { street }) => {
  if (!street || r.k !== "tree" || !street.inCity) return;
  const at = r.at ?? [(r.t as number[])[0] * BLOCK, (r.t as number[])[1] * BLOCK, 0], [x, z] = frameApply({ ox: at[0], oz: at[1], rot: at[2] }, r.x as number, r.z as number), [s, n] = G.toStreet(street.id, x, z);
  if (Math.abs(n) < 6.2 || s < 1 || s > street.len - 1) return;
  were.push([street.id, s, n]);
  return false;
});
for (const [id, s, n] of were) elm(id, s, n, tunnel.has(id));
// More stand between them on the tunnel streets, about 11 m apart.
for (const id of tunnel) {
  const st = G.streets[id], n = st.half - st.kerb + 0.75;
  for (const sg of [-1, 1]) for (let s = 14; s < st.len - 14; s += 0.5) {
    const L = elms.get(id) ?? [], [x, z] = D.onStreet(id, s, sg * n);
    if (L.some(([u, q]) => q === sg && Math.abs(u - s) < 10) || !D.fits(x, z) || !D.clear(x, z, 0.45)) continue;
    D.stand(x, z, 0.45); elm(id, s, sg * n, true);
  }
}

// ---- across the streets ---------------------------------------------------------------------------
D.busiest(90).forEach(([st], i) => {
  const at = D.gantry(st.id, st.len * (0.35 + 0.3 * D.rand(st.id)), { r: 0.15, reach: 14 });
  if (at) D.addToStreet(st.id, "elmString", at.at, { half: Math.round(at.half * 100) / 100, kind: i % 3 === 2 ? 1 : 0 });
});

// ---- on the pavements and the lawns behind them ---------------------------------------------------
let c = 0;
const near = new Set(D.busiest(420).map(([st]) => st.id));
for (const b of D.blocks) if (b.b.inCity && !b.b.water) for (const f of D.faces(b.id)) {
  if (!near.has(f >> 1)) continue;
  for (const [x, z, rot] of D.kerbSpots(f, { r: 0.95, out: 1, max: 1 })) D.addToBlock(b.id, "elmOwl", [x, z, rot], { c: c++ % 10 });
  if (b.district !== "residential" || b.facility === "school") {
    if (D.rand(f, 3) < 0.5) for (const [x, z, rot] of D.kerbSpots(f, { r: 1, out: 1.05, max: 1 })) D.addToBlock(b.id, "elmKiosk", [x, z, rot]);
    else for (const [x, z, rot] of D.kerbSpots(f, { r: 1.3, out: 1.35, max: 1 })) D.addToBlock(b.id, "elmRack", [x, z, rot], { n: 3 });
  }
}

// ---- the campus and its lawns ---------------------------------------------------------------------
// What stands on a park's grass takes the place of the trees within `r` m of it.
const lawns: [number, number, number][] = [[277, -506, 8], [268.7, -507.4, 8], [285.3, -504.6, 8], [88, -508, 13], [-127.5, -320.4, 9], [-209.6, -509.4, 11],
  [171.6, 85.5, 9], [216.1, 74.8, 7], [240.1, 66.8, 8], [-153.5, -352.4, 8], [-187.6, -515.4, 7.6], [284.7, -520.5, 6.4], [-79.8, -92.3, 8], [-37.2, -197.5, 6.6], [-19.2, -191.5, 6]];
D.edit((r, { block }) => {
  if (!block || (r.k !== "tree" && r.k !== "conifer")) return;
  const [ox, oz, rot] = r.at ?? [0, 0, 0], [x, z] = frameApply({ ox, oz, rot }, r.x as number, r.z as number);
  return !lawns.some(([a, b, q]) => Math.hypot(a - x, b - z) < q);
});
const put = (k: string, x: number, z: number, rot: number, f: Record<string, unknown> = {}) => D.addToBlock(D.blockAt(x, z)!.id, k, [x, z, rot], f);
put("elmOwl", 171.6, 85.5, -1.32, { c: 4, size: 3.4 }); put("elmBed", 171.6, 85.5, 0, { r: 4.8 });
put("elmOwl", 216.1, 74.8, 0.41, { c: 1, size: 4 }); put("elmBed", 216.1, 74.8, 0, { r: 5 });
put("elmOwl", -139.2, -394.7, 1.6, { c: 0, size: 3.2 }); put("elmBed", -139.2, -394.7, 0, { r: 4.6 });
put("elmOwl", -99.5, 358.5, 0, { c: 3, size: 3.6 }); put("elmBed", -99.5, 358.5, 0, { r: 5.5 });
put("elmOwl", -19.2, -191.5, 1.5, { c: 2, size: 3.4 }); put("elmBed", -19.2, -191.5, 0, { r: 4.8 });
// Campus lamps, gate piers and owls go round the edges of the parks, where the grass is open.
for (const b of D.blocks) if (b.b.inCity && !b.b.water && b.district === "park") for (const f of D.faces(b.id)) {
  for (const s of D.strips(f, { depth: 2.4, min: 3, from: 0.8 })) for (let a = s.a0 + 1.5, i = 0; a < s.a1 - 1; a += 5.5, i++) {
    const [x, z, rot] = D.onFace(f, a, -2);
    if (lawns.some(([p, q, r]) => Math.hypot(p - x, q - z) < r)) continue;
    const k = ["elmGate", "elmPost", "elmOwl"][i % 3];
    D.addToBlock(b.id, k, [x, z, rot], k === "elmOwl" ? { c: c++ % 10 } : {});
  }
}
D.write();
