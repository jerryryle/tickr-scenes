// A small town of four quarters for the tests and the viewer: each pair of neighbouring quarters is joined by two marvel streets, one each way, and by
// nothing else (marvels.ts). It is given as a whole city file in place of a catalogue city's, whose name, gates and roads it takes, so a journey can come to it and leave it.
//
//   A - B     Each quarter is a grid of 4 by 4 blocks. From A to D there are two ways of one length, through B and through C.
//   |   |     `ids` are the marvels of the eight streets: A to B, B to A, C to D, D to C, A to C, C to A, B to D, D to B.
//   C - D     `gap` is how long those streets are, from junction to junction: the length of the ways of the marvels on them.
import type { CityFile, CityFileBlock, CityFileGate, CityFileNode, CityFileStreet, CityHead } from "../src/cityfile.ts";
import type { MarvelId } from "../src/city-surreal/marvels.ts";
import type { FacilityId } from "../src/facilities.ts";
import type { District } from "../src/cityplan.ts";

const MT_BLOCKS = 4, MT_STEP = 60;
// (Homes, shops, offices and works, so that any job finds its places.)
const MT_SITES: [District, FacilityId][] = [
  ["residential", "residence"], ["residential", "apartment"], ["commercial", "retail"], ["commercial", "grocery"], ["downtown", "office"], ["industrial", "dc"], ["commercial", "cornerStore"], ["downtown", "hotel"],
  ["commercial", "restaurant"], ["industrial", "ryderWarehouse"], ["residential", "school"], ["commercial", "bakery"], ["industrial", "parcelHub"], ["commercial", "cafe"], ["industrial", "bottling"], ["commercial", "hardware"],
  ["industrial", "furnitureWh"], ["commercial", "florist"], ["downtown", "hospital"], ["industrial", "applianceWh"], ["commercial", "toyStore"], ["residential", "residence"], ["industrial", "coldStorage"], ["commercial", "bigBox"],
];

export function marvelTown(host: CityHead, gap: number, ids: readonly MarvelId[]): CityFile {
  const nodes: CityFileNode[] = [], streets: CityFileStreet[] = [], blocks: CityFileBlock[] = [], gates: (CityFileGate | null)[] = [], N = MT_BLOCKS, side = N * MT_STEP, far = side + gap, x0 = -(far + side) / 2, K = Math.round(far / MT_STEP);
  const at = (q: number, i: number, k: number) => q * (N + 1) ** 2 + k * (N + 1) + i, X = (q: number, i: number) => x0 + (q % 2) * far + i * MT_STEP, Z = (q: number, k: number) => x0 + (q >> 1) * far + k * MT_STEP;
  const street = (a: number, b: number, more: Partial<CityFileStreet> = {}) => { streets.push({ id: streets.length, a, b, ...more }); return streets.length - 1; };
  for (let q = 0; q < 4; q++) for (let k = 0; k <= N; k++) for (let i = 0; i <= N; i++) nodes.push({ id: at(q, i, k), x: X(q, i), z: Z(q, k), k: [(q % 2) * K + i, (q >> 1) * K + k] });
  for (let q = 0; q < 4; q++) for (let k = 0; k <= N; k++) for (let i = 0; i <= N; i++) {
    if (i < N) street(at(q, i, k), at(q, i + 1, k), { name: `${"ABCD"[q]} ${k + 1} St` });
    if (k < N) street(at(q, i, k), at(q, i, k + 1), { name: `${"ABCD"[q]} ${i + 1} Ave` });
    if (i < N && k < N) { const [district, facility] = MT_SITES[blocks.length % MT_SITES.length]; blocks.push({ at: [X(q, i) + 30, Z(q, k) + 30], k: [(q % 2) * K + i, (q >> 1) * K + k], district, facility }); }
  }
  // The marvels' streets: there on the second line of the quarters, and back on the fourth.
  const pairs: [number, number, boolean][] = [[0, 1, true], [2, 3, true], [0, 2, false], [1, 3, false]];
  pairs.forEach(([p, q, east], n) => {
    const end = (r: number, last: boolean, line: number) => east ? at(r, last ? N : 0, line) : at(r, line, last ? N : 0);
    street(end(p, true, 1), end(q, false, 1), { oneway: true, marvel: ids[n * 2], name: `Marvel ${n * 2}` });
    street(end(q, false, 3), end(p, true, 3), { oneway: true, marvel: ids[n * 2 + 1], name: `Marvel ${n * 2 + 1}` });
  });
  // The bare plain between the quarters: a block within each pair of those streets, and one in the middle of them all.
  const plain = (x: number, z: number, n: number) => blocks.push({ at: [x, z], k: [100 + n, 100], district: "park", outside: true });
  const mid = (side + gap / 2) + x0, along = 2 * MT_STEP + x0;
  plain(mid, along, 0); plain(mid, along + far, 1); plain(along, mid, 2); plain(along + far, mid, 3); plain(mid, mid, 4);
  // The host's gates, each on the side its road leaves by.
  const used = [0, 0, 0, 0];
  for (const g of host.gates) {
    if (!g) { gates.push(null); continue; }
    const k = used[g.dir]++, q2 = k % 2, line = [2, 1, 3][k >> 1];
    const from = g.dir === 0 ? at(1 + q2 * 2, N, line) : g.dir === 2 ? at(q2 * 2, 0, line) : g.dir === 1 ? at(q2, line, 0) : at(2 + q2, line, N), F = nodes[from], [dx, dz] = [[1, 0], [0, -1], [-1, 0], [0, 1]][g.dir];
    const id = nodes.length, x = F.x + dx * MT_STEP, z = F.z + dz * MT_STEP;
    nodes.push({ id, x, z, k: [200 + id, 0], control: "none" });
    gates.push({ id: g.id, street: street(from, id, { outside: true }), out: "b", dir: g.dir, x, z });
  }
  return { format: 1, id: host.id, name: "Four Quarters", style: host.style, key: host.key, layout: "grid", outline: { scale: 1 }, sea: null, nodes, streets, gates, blocks, contents: () => null };
}
