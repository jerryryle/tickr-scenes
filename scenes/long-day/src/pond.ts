// A pond beside the country drive (countryworld.ts drawPond), dug into the land. Its basin is cut
// into the land's mesh (PondSite.carve, for the cells countryworld.ts draws finer round it): the
// land falls to a bank at its shore and on under the water, the shore set where the land round it
// is lowest, so the water is never held up above the ground; uphill the bank is cut into the
// slope, the bank rising gently and fading back into the land well out from the water. Its water
// lies level in an irregular oval; a strip of mud and of damp grass, laid on the ground, rings it;
// a few stones lie at its edge. What grows in it follows the season (PD_SEASONS): reeds along part
// of its shore, cattails on some, and lily pads in a cluster, flowering in summer; in winter only
// dead reeds stand in it, and under snow it is frozen over.
import { Batch } from "./geom.ts";
import { boulder } from "./rocks.ts";
import type { Climate, Season } from "./climate.ts";

type PdRand = () => number;
const PD_MUD = 0x6b5a42, PD_FROST = 0xc8ccc8;
// A season's pond: its water's colour; its reeds' colours and height (min, spread); its cattails'
// colour and how many reeds carry one; its lily pads' colours and how many (min, spread); whether
// they flower.
interface PdSeason { water: number; reeds: number[]; tall: [number, number]; cattail: number; heads: number; pads: number[]; padN: [number, number]; flowers: boolean }
const PD_SEASONS: Record<Season, PdSeason> = {
  spring: { water: 0x2f78b8, reeds: [0x7aa040, 0x8ab04a, 0x6a9a3a], tall: [0.4, 0.5], cattail: 0x6a5038, heads: 0.08, pads: [0x5a8a3a, 0x6a9a44], padN: [2, 3], flowers: false },
  summer: { water: 0x2f78b8, reeds: [0x6a8a3a, 0x7a9a4a, 0x8a9a52], tall: [1.0, 0.8], cattail: 0x5a3a22, heads: 0.3, pads: [0x3f6f2f, 0x4a7a34], padN: [4, 5], flowers: true },
  autumn: { water: 0x2a6aa0, reeds: [0xa08a4a, 0xb89a58, 0x8a7a42], tall: [0.9, 0.7], cattail: 0x4a2e1a, heads: 0.35, pads: [0x8a7a30, 0x9a6a2a], padN: [2, 3], flowers: false },
  winter: { water: 0x3a5a78, reeds: [0xb8a882, 0xa89870, 0x9a8a64], tall: [0.5, 0.6], cattail: 0x4a3626, heads: 0.15, pads: [], padN: [0, 0], flowers: false },
};
// Its rings (over the shore's distance): the mud's and the damp grass's outer edges, and where the
// cut into the land fades back to the land's own mesh. The water's depth at its middle; the bank's
// rise per metre past the shore; the land kept as it is this near the road.
const PD_MUDDY = 1.1, PD_DAMP = 1.25, PD_CUT = 1.9, PD_FADE = 2.8, PD_DEPTH = 1.0, PD_BANK = 0.08, PD_ROAD = 14, PD_SIDES = 32;

// A pond's outline: its shore's distance from its middle at angle th (in the road's s, n), from
// its own draws.
export function pondShape(r: PdRand): (th: number) => number {
  const a = 6 + r() * 6, b = 4 + r() * 3.5, rot = r() * Math.PI, p1 = r() * 6.3, p2 = r() * 6.3;
  return (th) => {
    const c = Math.cos(th - rot) / a, s = Math.sin(th - rot) / b;
    return (1 + 0.14 * Math.sin(2 * th + p1) + 0.07 * Math.sin(3 * th + p2)) / Math.hypot(c, s);
  };
}

const smoothP = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
// A pond in place: its middle (s, n), its outline, its water's level (the lowest of the land's
// mesh round its shore), and the reach of its cut.
export class PondSite {
  readonly reach: number; readonly level: number;
  constructor(readonly ps: number, readonly pn: number, readonly R: (th: number) => number, mesh: (s: number, n: number) => number) {
    let lo = Infinity, far = 0;
    for (let k = 0; k < PD_SIDES; k++) {
      const th = k / PD_SIDES * 6.283, r = R(th);
      lo = Math.min(lo, mesh(ps + r * Math.cos(th), pn + r * Math.sin(th)));
      far = Math.max(far, r);
    }
    this.level = lo - 0.02; this.reach = far * 1.05 * PD_FADE;
  }
  // How far (s, n) is from its middle, over its shore's distance that way (1 at the shore).
  // The ground at (s, n), where the land's mesh is `mesh`: its basin and bank cut into it.
  carve(s: number, n: number, mesh: number) {
    const ds = s - this.ps, dn = n - this.pn, d = Math.hypot(ds, dn), r = this.R(Math.atan2(dn, ds)), rho = d / r;
    if (rho >= PD_FADE) return mesh;
    const dish = rho < 1 ? this.level - 0.1 - PD_DEPTH * (1 - rho * rho) : this.level - 0.1 + PD_BANK * (d - r);
    const w = (1 - smoothP((rho - PD_CUT) / (PD_FADE - PD_CUT))) * smoothP((Math.abs(n) - PD_ROAD) / 4);
    return mesh + (Math.min(mesh, dish) - mesh) * w;
  }
  // Whether (s, n) is in the pond, or within `margin` metres of its damp shore.
  holds(s: number, n: number, margin: number) {
    const ds = s - this.ps, dn = n - this.pn, d = Math.hypot(ds, dn);
    return d < this.reach && d < this.R(Math.atan2(dn, ds)) * PD_DAMP + margin;
  }
}

// The pond's water and shore, its reeds, lily pads and stones: the water and shore in g, the rest
// in s, as they are in the climate there. `r` is the pond's own draws, its outline's already taken; `at(s, n)` is that place in the
// segment and the ground's height there, `land(s, n)` the land's colour there.
export function pondWater(g: Batch, s: Batch, P: PondSite, r: PdRand, clim: Climate, at: (s: number, n: number) => [number, number, number], land: (s: number, n: number) => number) {
  const S = PD_SEASONS[clim.season], frozen = clim.snowCover;
  const R = P.R, level = P.level, ps = P.ps, pn = P.pn;
  const pt = (rho: number, th: number): [number, number] => [ps + rho * R(th) * Math.cos(th), pn + rho * R(th) * Math.sin(th)];
  const ring = (rho: number) => Array.from({ length: PD_SIDES }, (_, k) => { const [a, n] = pt(rho, k / PD_SIDES * 6.283), [x, , z] = at(a, n); return [x, z]; });
  // (Frozen under snow: ice, white with frost.)
  const [cx, , cz] = at(ps, pn), edge = ring(1.04), wc = frozen ? 0xd8e4ec : S.water;
  for (let k = 0; k < PD_SIDES; k++) { const j = (k + 1) % PD_SIDES; g.tri(cx, level, cz, edge[k][0], level, edge[k][1], edge[j][0], level, edge[j][1], wc); }
  // The shore: mud from under the water's edge, then damp grass, a little over the ground.
  const N = 48, lay = (rho: number, under: boolean) => Array.from({ length: N }, (_, k) => {
    const [a, n] = pt(rho, k / N * 6.283), [x, y, z] = at(a, n); return [x, under ? level - 0.03 : Math.max(y + 0.05, level + 0.01), z, a, n];
  });
  const shore = [lay(0.97, true), lay(PD_MUDDY, false), lay(PD_DAMP, false)];
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N;
    for (const i of [0, 1]) {
      const A = shore[i], B = shore[i + 1];
      const col = i === 0 ? (frozen ? PD_FROST : PD_MUD) : shadeP(land(B[k][3], B[k][4]), frozen ? 0.95 : 0.8);
      g.tri(A[k][0], A[k][1], A[k][2], A[j][0], A[j][1], A[j][2], B[j][0], B[j][1], B[j][2], col);
      g.tri(A[k][0], A[k][1], A[k][2], B[j][0], B[j][1], B[j][2], B[k][0], B[k][1], B[k][2], col);
    }
  }
  s.dy = 0;
  // Reeds in clumps along an arc of its shore, some with cattails. (In winter they are dead
  // stalks, leaning further.)
  const th0 = r() * 6.283, arc = 1.2 + r() * 1.4, slump = clim.season === "winter" ? 0.6 : 0.25;
  for (let t = 0; t < arc; t += 0.12 + r() * 0.1) {
    const [a, n] = pt(0.9 + r() * 0.14, th0 + t), [x, , z] = at(a, n);
    for (let k = 0, m = 4 + Math.floor(r() * 4); k < m; k++) {
      const h = S.tall[0] + r() * S.tall[1], px = x + (r() - 0.5) * 0.7, pz = z + (r() - 0.5) * 0.7, lean = (r() - 0.5) * slump, yaw = r() * 6.3;
      s.boxR(px, level + h / 2 - 0.2, pz, 0.05, h, 0.05, S.reeds[k % 3], lean, yaw, 0);
      if (r() < S.heads && h > 0.7) s.boxR(px, level + h - 0.35, pz, 0.11, 0.32, 0.11, S.cattail, lean, yaw + 0.785, 0);   // (turned off its stem's faces)
    }
  }
  // Lily pads in a cluster (none in winter), a few in flower in summer. Each pad floats 6 mm above
  // the one before, so two that overlap never draw flush.
  const lt = r() * 6.283;
  for (let k = 0, m = S.padN[0] + Math.floor(r() * (S.padN[1] + 1)); k < m && !frozen; k++) {
    const [a, n] = pt(0.35 + r() * 0.4, lt + (r() - 0.5) * 1.2), [x, , z] = at(a, n), pr = 0.3 + r() * 0.25;
    s.cyl(x, level + 0.012 + k * 0.006, z, pr, 0.02, S.pads[k % 2], 9);
    if (S.flowers && r() < 0.3) s.ico(x + pr * 0.3, level + 0.08, z, 0.1, r() < 0.5 ? 0xf4f0e8 : 0xe8a0b8, 0.6);
  }
  // Stones at its edge.
  for (let k = 0, m = 2 + Math.floor(r() * 2); k < m; k++) {
    const [a, n] = pt(1.02 + r() * 0.2, r() * 6.283), [x, y, z] = at(a, n), pr = 0.22 + r() * 0.3;
    boulder(s, x, Math.max(level, y) - pr * 0.2, z, pr, r() < 0.5 ? 0x8a8478 : 0x9a8a72, r, 0.55);
  }
}
function shadeP(c: number, k: number) {
  const ch = (s: number) => Math.round(((c >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
