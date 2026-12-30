// Kneadham's plan (docs/histories/kneadham.md): where its water and its quarters lie, and its streets, which each quarter
// laid out the way that it works its clay. x and z are its city file's metres. tools/kneadplan.ts makes the city file from it.

export type PuttyQuarter = "wheel" | "slabside" | "pinchbeck" | "coilham" | "canes" | "presses" | "brownend";
export type PuttyPoint = [number, number];
export interface PuttyCell { at: PuttyPoint; nodes: number[]; quarter: PuttyQuarter; water: boolean; green: boolean }
export interface PuttyPlan { nodes: PuttyPoint[]; cells: PuttyCell[]; gates: { id: string; node: number; x: number; z: number; dir: number }[] }

const PT_TAU = Math.PI * 2, PT_LEAST = 38;   // (m: the shortest side a block may have)
export const PUTTY_GREEN: PuttyPoint = [-205, 135];   // the middle of the rings, where the wheel stopped and the Kiln stands
const PT_COIL: PuttyPoint = [446, 442], PT_WHEEL = 210, PT_SLIP = 37, PT_CUT = 29;   // (where the coil starts, the Wheel's radius, and half the width of the river's and the canals' blocks)
// The roads that reach the town: where each one's street ends outside it, the junction it leaves from and its way out.
const PT_GATES: [string, number, number, number, PuttyPoint][] = [["g0", 9, 789, 3, [9, 729]], ["g2", 789, -50.35, 0, [729, -50.35]], ["g4", -352.56, -771, 1, [-352.56, -711]], ["g5", -51, -771, 1, [-51, -711]], ["g7", -771, -233.24, 2, [-711, -233.24]]];
// The town's edge, a lump with no hollow in it.
const PT_EDGE: PuttyPoint[] = [[729, -50.35], [722, 170], [664, 400], [540, 580], [350, 690], [150, 727], [9, 729], [-190, 722], [-400, 660], [-560, 530], [-665, 330], [-709, 80], [-711, -233.24], [-640, -480], [-520, -640], [-352.56, -711], [-51, -711], [180, -690], [420, -590], [610, -410], [700, -220]];

const ptSlip = (z: number) => 130 + 95 * Math.sin(z / 215 + 0.5) + 30 * Math.sin(z / 97);                 // the River Slip's x at z
const ptUpper = (x: number) => -116 + 16 * Math.sin(x / 95);                          // the Upper Cut's z at x, west of the river
const ptLower = (x: number) => 165 + 0.05 * (x - 300) + 24 * Math.sin(x / 105);                          // the Lower Cut's z at x, east of it
export function puttyQuarter(x: number, z: number): PuttyQuarter {
  if (Math.hypot(x - PUTTY_GREEN[0], z - PUTTY_GREEN[1]) < PT_WHEEL) return "wheel";
  if (x < ptSlip(z)) return z < ptUpper(x) ? "slabside" : z > 372 ? "canes" : "presses";
  if (z > ptLower(x)) return "coilham";
  return x > 520 && z > -190 ? "brownend" : "pinchbeck";
}

interface PtSeed { x: number; z: number; quarter: PuttyQuarter; water?: true; green?: true; still?: true }
// Every block grows round a seed, and reaches as far as is nearer to it than to any other.
function ptSeeds(): PtSeed[] {
  const out: PtSeed[] = [], noise = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const near = (x: number, z: number, d: number) => out.some((s) => Math.hypot(s.x - x, s.z - z) < d);
  const inEdge = (x: number, z: number, by: number) => PT_EDGE.every(([ax, az], i) => { const [bx, bz] = PT_EDGE[(i + 1) % PT_EDGE.length], l = Math.hypot(bx - ax, bz - az); return ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / l * PT_WAY > by; });
  // A stretch of water, with a seed on each bank straight across from the next so that a quay runs along both sides.
  const water = (line: (u: number) => PuttyPoint, from: number, to: number, step: number, half: number) => {
    for (let u = from; u <= to;) {
      const [x, z] = line(u), [x1, z1] = line(u + 1), l = Math.hypot(x1 - x, z1 - z), nx = -(z1 - z) / l, nz = (x1 - x) / l;
      if (inEdge(x, z, 12) && !near(x, z, 50)) out.push({ x, z, quarter: puttyQuarter(x, z), water: true, still: true });
      for (const s of [-1, 1]) { const bx = x + s * nx * half * 2, bz = z + s * nz * half * 2; if (inEdge(bx, bz, 26) && !near(bx, bz, 48)) out.push({ x: bx, z: bz, quarter: puttyQuarter(x + s * nx * 80, z + s * nz * 80), still: true }); }
      u += step / l;
    }
  };
  water((z) => [ptSlip(z), z], -676, 712, 78, PT_SLIP);
  water((x) => [-x, ptUpper(-x)], 52, 720, 74, PT_CUT);
  water((x) => [x, ptLower(x)], ptSlip(170) + 68, 720, 74, PT_CUT);
  // The Wheel is rings, round the green.
  const wheel = out.filter((s) => Math.hypot(s.x - PUTTY_GREEN[0], s.z - PUTTY_GREEN[1]) < PT_WHEEL - 10); for (const s of wheel) out.splice(out.indexOf(s), 1);
  out.push({ x: PUTTY_GREEN[0], z: PUTTY_GREEN[1], quarter: "wheel", green: true, still: true });
  for (const [r, n, turn] of [[102, 8, 0.2], [174, 16, 0.2 + PT_TAU / 32]]) for (let k = 0; k < n; k++) out.push({ x: PUTTY_GREEN[0] + r * Math.cos(turn + k * PT_TAU / n), z: PUTTY_GREEN[1] + r * Math.sin(turn + k * PT_TAU / n), quarter: "wheel", still: true });
  const add = (quarter: PuttyQuarter, x: number, z: number, still?: true, room = 54) => { if (puttyQuarter(x, z) === quarter && inEdge(x, z, 26) && !near(x, z, room)) out.push({ x, z, quarter, still }); };
  // Slabside is long sheets, folded up and down and up again.
  for (let i = -6; i < 6; i++) for (let j = -9; j < 9; j++) add("slabside", -330 + i * 104, -430 + j * 64 + 26 * [0, 1, 2, 1][((i % 4) + 4) % 4], true);
  // The Canes are slices, packed as a stick's are in a box.
  for (let i = -9; i < 9; i++) for (let j = -6; j < 6; j++) add("canes", -330 + i * 80 + (j & 1 ? 40 : 0), 470 + j * 69.3, true);
  // The Presses are one stamp, used again and again.
  for (let i = -9; i < 9; i++) for (let j = -6; j < 6; j++) add("presses", -470 + i * 84, 0 + j * 68, true);
  // Coilham is one coil, wound outward until it met the water.
  out.push({ x: PT_COIL[0], z: PT_COIL[1], quarter: "coilham", still: true });
  for (let t = 0; t < PT_TAU * 6;) {
    const r = 78 + 66 * t / PT_TAU, n = r < 150 ? 8 : 16, at = t + PT_TAU / n / 2;   // (Each turn's cross streets run on from the last one's.)
    add("coilham", PT_COIL[0] + r * Math.cos(at), PT_COIL[1] + r * Math.sin(at), true, 46); t += PT_TAU / n;
  }
  // Pinchbeck is rows that were pinched in and let out again.
  for (let i = -4; i < 9; i++) for (let j = -9; j < 9; j++) { const z = -360 + j * 72; add("pinchbeck", 322 + i * 80 + (i & 1 ? 17 : -17) * Math.sin(j * 1.5708 + 0.4), z + (i & 1 ? 9 : -9), true); }
  // Brownend is wherever the heap came to rest.
  for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) add("brownend", 620 + i * 74 + (noise(i, j) - 0.5) * 44, -20 + j * 72 + (noise(j + 40, i) - 0.5) * 44);
  return out;
}
const PT_WAY = Math.sign(PT_EDGE.reduce((s, [x, z], i) => { const [u, v] = PT_EDGE[(i + 1) % PT_EDGE.length]; return s + x * v - u * z; }, 0));

function ptMiddle(p: PuttyPoint[]): PuttyPoint {
  let a = 0, x = 0, z = 0;
  p.forEach(([x0, z0], i) => { const [x1, z1] = p[(i + 1) % p.length], c = x0 * z1 - x1 * z0; a += c; x += (x0 + x1) * c; z += (z0 + z1) * c; });
  return [x / (3 * a), z / (3 * a)];
}
function ptCell(seeds: PtSeed[], i: number): PuttyPoint[] {
  const s = seeds[i]; let poly = PT_EDGE;
  for (const q of seeds) {
    if (q === s) continue;
    const mx = (s.x + q.x) / 2, mz = (s.z + q.z) / 2, dx = q.x - s.x, dz = q.z - s.z, cut: PuttyPoint[] = [];
    poly.forEach((A, k) => {
      const B = poly[(k + 1) % poly.length], a = (A[0] - mx) * dx + (A[1] - mz) * dz, b = (B[0] - mx) * dx + (B[1] - mz) * dz;
      if (a <= 0) cut.push(A);
      if ((a < 0 && b > 0) || (a > 0 && b < 0)) { const t = a / (a - b); cut.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
    });
    poly = cut;
  }
  return poly;
}

export function puttyPlan(): PuttyPlan {
  const seeds = ptSeeds();
  // (The loose quarters' seeds each settle toward the middle of their block, so that no block is a sliver.)
  for (let k = 0; k < 5; k++) { const to = seeds.map((s, i) => (s.still ? null : ptMiddle(ptCell(seeds, i)))); seeds.forEach((s, i) => { const m = to[i]; if (m) { s.x += (m[0] - s.x) * 0.4; s.z += (m[1] - s.z) * 0.4; } }); }
  const nodes: PuttyPoint[] = [], pinned = new Set<number>();
  const nodeAt = ([x, z]: PuttyPoint) => { const i = nodes.findIndex((n) => Math.hypot(n[0] - x, n[1] - z) < 1); return i < 0 ? nodes.push([x, z]) - 1 : i; };
  const tidy = (l: number[]) => l.filter((v, k) => v !== l[(k + 1) % l.length]);
  let faces = seeds.map((_, i) => tidy(ptCell(seeds, i).map(nodeAt)));
  const cellsAt = (n: number) => faces.flatMap((f, i) => (f.includes(n) ? [i] : []));
  // The corners of the edge that no street leaves from are smoothed away.
  for (let n = 0; n < nodes.length; n++) { const on = cellsAt(n); if (on.length === 1) faces[on[0]] = faces[on[0]].filter((v) => v !== n); }
  // Each road's junction is the nearest one on the edge that is not by the water, moved to meet it.
  const sides = () => { const m = new Map<string, [number, number, number]>(); for (const f of faces) f.forEach((a, k) => { const b = f[(k + 1) % f.length], key = a < b ? `${a},${b}` : `${b},${a}`, e = m.get(key); if (e) e[2]++; else m.set(key, [a, b, 1]); }); return m; };
  const rim = new Set([...sides().values()].filter((e) => e[2] === 1).flatMap(([a, b]) => [a, b]));
  const gates = PT_GATES.map(([id, x, z, dir, at]) => {
    const node = [...rim].filter((n) => !pinned.has(n) && !cellsAt(n).some((c) => seeds[c].water)).sort((a, b) => Math.hypot(nodes[a][0] - at[0], nodes[a][1] - at[1]) - Math.hypot(nodes[b][0] - at[0], nodes[b][1] - at[1]))[0];
    nodes[node] = at; pinned.add(node); return { id, node, x, z, dir };
  });
  // Sides too short to build on close up, shortest first.
  for (;;) {
    let best: [number, number] | null = null, least = PT_LEAST;
    for (const [a, b] of sides().values()) { const l = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]); if (l < least && !(pinned.has(a) && pinned.has(b))) { least = l; best = [a, b]; } }
    if (!best) break;
    const [a, b] = pinned.has(best[1]) ? [best[1], best[0]] : best, edge = [rim.has(a), rim.has(b)];
    if (!pinned.has(a)) nodes[a] = edge[0] === edge[1] ? [(nodes[a][0] + nodes[b][0]) / 2, (nodes[a][1] + nodes[b][1]) / 2] : edge[1] ? nodes[b] : nodes[a];
    if (edge[1]) rim.add(a);
    faces = faces.map((f) => tidy(f.map((v) => (v === b ? a : v))));
  }
  const cells = faces.map((f, i) => ({ at: ptMiddle(f.map((v) => nodes[v])), nodes: f, quarter: seeds[i].quarter, water: !!seeds[i].water, green: !!seeds[i].green }));
  return { nodes, cells: cells.filter((c) => c.nodes.length > 2), gates };
}

// Each quarter's heart, and how many of its blocks are its downtown, its shops and its parks.
export const PUTTY_HEARTS: [PuttyQuarter, PuttyPoint, number, number, number][] = [
  ["slabside", [-330, -420], 8, 11, 4], ["pinchbeck", [380, -330], 6, 11, 4], ["coilham", PT_COIL, 6, 8, 3], ["canes", [-270, 545], 5, 9, 3],
  ["wheel", PUTTY_GREEN, 0, 9, 1], ["presses", [-560, 130], 0, 4, 2], ["brownend", [600, 20], 0, 1, 0],
];

// The streets' names, longest street first. No two quarters share one.
export const PUTTY_STREET_NAMES: Record<PuttyQuarter | "quay", string[]> = {
  quay: ["West Quay", "East Quay", "Damp Quay", "Bucket Quay", "Sponge Quay", "Drip Quay", "Ladle Quay", "Slop Quay", "Puddle Quay", "Dribble Quay", "Soggy Quay", "Barge Quay", "Rinse Quay", "Trickle Quay"],
  wheel: ["Outer Ring", "Inner Ring", "Spatling Bridge", "First Spoke", "Second Spoke", "Third Spoke", "Lid Row", "Jug Row", "Bowl Row", "Spout Row", "Handle Row", "Rim Row", "Glaze Row", "Knob Row", "Treadle Row", "Marble Row", "Wobble Row", "Saucer Row", "Potter's Row", "Turning Row", "Spin Row", "Dizzy Row", "Ewer Row", "Crock Row", "Cup Row", "Vase Row", "Pitcher Row", "Teapot Row"],
  slabside: ["Long Fold", "Rolling Pin Ave", "Sheet Ave", "Crease Ave", "Lap Ave", "Tuck Ave", "Pleat Ave", "Drape Ave", "Flat Ave", "Hem Ave", "Corner Ave", "Ruler Ave", "Slab Ave", "Edge Ave", "Turnover Ave", "Dog-Ear Ave", "Envelope Ave", "Card Ave", "Level Ave", "Overlap Ave", "Smooth Ave", "Wide Ave", "Pastry Ave", "Napkin Ave", "Curtain Ave", "Carpet Ave", "Blanket Ave", "Ribbon Ave", "Square Ave", "Panel Ave"],
  pinchbeck: ["Thumb St", "Pinch St", "Dimple St", "Dent St", "Nudge St", "Squeeze St", "Knuckle St", "Finger St", "Pat St", "Poke St", "Prod St", "Tweak St", "Nip St", "Crumb St", "Dollop St", "Lump St", "Palm St", "Wrist St", "Nail St", "Tickle St", "Fist St", "Squash St", "Pudge St", "Cuddle St", "Grip St", "Whorl St", "Print St", "Dab St", "Smudge St", "Blob St", "Button St", "Bump St", "Dough St", "Bun St", "Ear St", "Nose St", "Chin St", "Cheek St", "Elbow St", "Pocket St", "Mitten St", "Glove St", "Thimble St", "Gather St", "Ruffle St", "Tuft St", "Peak St", "Ridge St", "Hollow St", "Crimp St"],
  coilham: ["Long Coil", "Rope Way", "Snail Way", "Spring Way", "Twist Way", "Winding Way", "Curl Way", "Loop Way", "Noodle Way", "Worm Way", "Basket Way", "Spiral Way", "Swirl Way", "Hoop Way", "Whirl Way", "Tendril Way", "Pretzel Way", "Lasso Way", "Bobbin Way", "Corkscrew Way", "Sausage Way", "Eel Way", "String Way", "Knot Way", "Round Way", "Tangle Way", "Ringlet Way", "Bracelet Way", "Doughnut Way", "Turban Way", "Vine Way", "Hose Way", "Shell Way", "Tail Way", "Plait Way", "Cable Way"],
  canes: ["Humbug Cut", "Stripe Cut", "Slice Cut", "Rock Cut", "Pattern Cut", "Candy Cut", "Flower Cut", "Star Cut", "Heart Cut", "Peppermint Cut", "Bullseye Cut", "Checker Cut", "Aniseed Cut", "Letter Cut", "Toffee Cut", "Liquorice Cut", "Sherbet Cut", "Barley Cut", "Pinstripe Cut", "Daisy Cut", "Clove Cut", "Swirly Cut", "Sugar Cut", "Lemon Cut", "Fudge Cut", "Treacle Cut", "Nougat Cut", "Truffle Cut", "Gumdrop Cut", "Marzipan Cut", "Praline Cut", "Jelly Cut", "Bonbon Cut", "Comfit Cut", "Lolly Cut", "Biscuit Cut", "Wafer Cut", "Ginger Cut", "Honey Cut", "Violet Cut", "Plum Cut", "Cherry Cut", "Rhubarb Cut", "Custard Cut", "Trifle Cut", "Sundae Cut", "Cocoa Cut", "Syrup Cut", "Caramel Cut", "Sprinkle Cut"],
  presses: ["Mould Rd", "Seam Rd", "Plaster Rd", "Screw Rd", "Press Rd", "Stamp Rd", "Extruder Rd", "Offcut Rd", "Casting Rd", "Ram Rd", "Lever Rd", "Batch Rd", "Hopper Rd", "Nozzle Rd", "Die Rd", "Template Rd", "Copy Rd", "Same Again Rd", "Ditto Rd", "Half Rd", "Other Half Rd", "Flange Rd", "Piston Rd", "Slip Rd", "Vat Rd", "Drum Rd", "Pallet Rd", "Shift Rd", "Whistle Rd", "Clamp Rd", "Crank Rd", "Sprue Rd", "Tray Rd", "Rack Rd", "Hammer Rd", "Gauge Rd"],
  brownend: ["The Heap", "Brown Lane", "Wedge Lane", "Muddle Lane", "Leftover Lane", "Browner Lane", "Remnant Lane", "Every Lane", "Mixed Lane", "Scrap Lane", "Gravy Lane", "Nice Lane"],
};
