// Otherwise's goods (cargo.ts SURREAL_CARGO), as goods.ts draws the rest: each with its bottom centre at (x, y, z), +x its length. Each is
// an ordinary carton or crate of its cargo's own size with a picture on its label of what is in it. The Colour Law leaves the box
// itself brown, and the label alone may be sky blue, cloud white or apple green.
import { CARGO_SHAPES } from "../../../src/cargo.ts";
import type { CargoBuild } from "../../../src/cargomodels.ts";
import type { Batch } from "../../../src/geom.ts";

const SG = { card: 0xb08a5c, cardDark: 0x8c6b44, tape: 0xd0b88e, wood: 0x9a7448, woodDark: 0x6d4f30, paper: 0xf0e6cc, ink: 0x2b2a2e, sky: 0x6fb0dc, cloud: 0xf6f8fa, apple: 0x7fb53a, sun: 0xe9b44c, night: 0x232a44, brick: 0x8a4b3a, slate: 0x4a4e56 };
// A picture on a label: each part is a rectangle [u, v, width, height, colour] in a square 1 wide, from its lower left corner, over the ground's colour.
interface SgLabel { ground: number; parts: [number, number, number, number, number][] }
const sgClock: SgLabel = { ground: SG.paper, parts: [[0.2, 0.36, 0.6, 0.34, SG.ink], [0.25, 0.4, 0.5, 0.26, SG.cloud], [0.48, 0.5, 0.05, 0.16, SG.ink], [0.48, 0.5, 0.2, 0.05, SG.ink], [0.62, 0.14, 0.16, 0.24, SG.ink], [0.66, 0.18, 0.08, 0.2, SG.cloud]] };
const sgSky: SgLabel = { ground: SG.sky, parts: [[0.12, 0.3, 0.5, 0.14, SG.cloud], [0.24, 0.42, 0.26, 0.1, SG.cloud], [0.52, 0.64, 0.36, 0.1, SG.cloud]] };
const SG_LABELS: Record<string, SgLabel> = {
  afternoons: { ground: 0xf0d9a0, parts: [[0, 0, 1, 0.3, 0xd2b078], [0.58, 0.3, 0.26, 0.26, SG.sun], [0.1, 0.06, 0.5, 0.07, SG.slate], [0.1, 0.13, 0.07, 0.36, SG.slate]] },
  noons: { ground: SG.sky, parts: [[0.32, 0.36, 0.36, 0.36, SG.sun], [0, 0, 1, 0.18, 0xd2b078]] },
  flatClocks: sgClock, goodClocks: { ground: SG.paper, parts: [[0.08, 0.32, 0.36, 0.36, SG.ink], [0.12, 0.36, 0.28, 0.28, SG.cloud], [0.56, 0.32, 0.36, 0.36, SG.ink], [0.6, 0.36, 0.28, 0.28, SG.cloud], [0.24, 0.48, 0.04, 0.14, SG.ink], [0.72, 0.48, 0.04, 0.14, SG.ink]] },
  skyLoaves: { ground: SG.paper, parts: [[0.2, 0.16, 0.6, 0.54, 0xa9793f], [0.16, 0.56, 0.68, 0.2, 0xa9793f], [0.27, 0.23, 0.46, 0.44, SG.sky], [0.34, 0.38, 0.28, 0.1, SG.cloud]] },
  jarredDark: { ground: SG.paper, parts: [[0.28, 0.12, 0.44, 0.6, SG.night], [0.34, 0.74, 0.32, 0.1, SG.slate], [0.38, 0.5, 0.06, 0.06, SG.cloud], [0.56, 0.32, 0.06, 0.06, SG.cloud]] },
  satCloth: { ground: SG.paper, parts: [[0.2, 0.4, 0.3, 0.42, 0x93553a], [0.2, 0.3, 0.6, 0.16, 0x93553a], [0.66, 0.1, 0.12, 0.24, 0x93553a]] },
  crutches: { ground: SG.paper, parts: [[0.46, 0.08, 0.08, 0.6, SG.woodDark], [0.28, 0.66, 0.44, 0.08, SG.woodDark], [0.28, 0.66, 0.07, 0.2, SG.woodDark], [0.65, 0.66, 0.07, 0.2, SG.woodDark]] },
  umbrellaLoaves: { ground: SG.paper, parts: [[0.16, 0.5, 0.68, 0.14, SG.ink], [0.28, 0.64, 0.44, 0.12, SG.ink], [0.47, 0.14, 0.06, 0.4, SG.ink], [0.34, 0.14, 0.16, 0.06, SG.ink]] },
  emptyHats: { ground: SG.paper, parts: [[0.12, 0.34, 0.76, 0.1, SG.ink], [0.26, 0.42, 0.48, 0.3, SG.ink]] },
  viewWindows: { ground: SG.sky, parts: [[0, 0, 1, 0.1, SG.paper], [0, 0.9, 1, 0.1, SG.paper], [0, 0, 0.1, 1, SG.paper], [0.9, 0, 0.1, 1, SG.paper], [0.46, 0, 0.08, 1, SG.paper], [0, 0.46, 1, 0.08, SG.paper], [0.58, 0.62, 0.26, 0.1, SG.cloud]] },
  oneApple: { ground: SG.paper, parts: [[0.2, 0.18, 0.6, 0.44, SG.apple], [0.28, 0.1, 0.44, 0.6, SG.apple], [0.47, 0.7, 0.06, 0.18, SG.woodDark]] },
  thursdays: { ground: SG.paper, parts: [[0.1, 0.56, 0.34, 0.28, SG.brick], [0.54, 0.5, 0.34, 0.16, SG.slate], [0.2, 0.18, 0.2, 0.26, SG.slate], [0.54, 0.12, 0.3, 0.26, SG.brick]] },
  hiddenViews: { ground: 0xa9793f, parts: [[0.08, 0.1, 0.84, 0.8, SG.card], [0.08, 0.1, 0.84, 0.12, SG.cardDark], [0.4, 0.32, 0.2, 0.2, SG.tape]] },
  indoorRain: { ground: SG.paper, parts: [[0.16, 0.6, 0.68, 0.14, SG.ink], [0.28, 0.74, 0.44, 0.1, SG.ink], [0.24, 0.34, 0.05, 0.18, SG.sky], [0.42, 0.2, 0.05, 0.18, SG.sky], [0.6, 0.36, 0.05, 0.18, SG.sky], [0.72, 0.16, 0.05, 0.18, SG.sky]] },
  plainKeys: { ground: 0xe6d6b0, parts: [[0.34, 0.6, 0.32, 0.28, SG.ink], [0.42, 0.68, 0.16, 0.12, 0xe6d6b0], [0.46, 0.1, 0.08, 0.52, SG.ink], [0.54, 0.12, 0.16, 0.08, SG.ink], [0.54, 0.26, 0.12, 0.08, SG.ink]] },
  tuesdayPolicies: { ground: SG.paper, parts: [[0.14, 0.76, 0.5, 0.07, SG.ink], [0.14, 0.6, 0.72, 0.05, SG.slate], [0.14, 0.48, 0.72, 0.05, SG.slate], [0.14, 0.36, 0.72, 0.05, SG.slate], [0.62, 0.12, 0.2, 0.16, SG.brick]] },
  stairFlights: { ground: SG.paper, parts: [[0.1, 0.1, 0.8, 0.18, SG.slate], [0.3, 0.28, 0.6, 0.18, SG.slate], [0.5, 0.46, 0.4, 0.18, SG.slate], [0.7, 0.64, 0.2, 0.18, SG.slate]] },
  smallHills: { ground: SG.sky, parts: [[0, 0, 1, 0.22, 0xd2b078], [0.16, 0.22, 0.68, 0.14, 0x5a6342], [0.3, 0.36, 0.4, 0.14, 0x5a6342], [0.42, 0.5, 0.16, 0.1, 0x5a6342]] },
  letShadows: { ground: 0xe6d6b0, parts: [[0.1, 0.4, 0.6, 0.16, SG.ink], [0.68, 0.38, 0.2, 0.2, SG.ink]] },
  spareFloors: { ground: SG.paper, parts: [[0.14, 0.14, 0.72, 0.1, SG.woodDark], [0.14, 0.24, 0.1, 0.6, SG.woodDark], [0.76, 0.24, 0.1, 0.6, SG.woodDark], [0.42, 0.24, 0.16, 0.3, SG.brick]] },
  sameRooms: { ground: SG.paper, parts: [[0.1, 0.1, 0.8, 0.8, SG.cardDark], [0.24, 0.24, 0.52, 0.52, SG.paper], [0.36, 0.36, 0.28, 0.28, SG.cardDark], [0.44, 0.44, 0.12, 0.12, SG.paper]] },
  squaredPaper: { ground: SG.paper, parts: [[0.185, 0, 0.03, 1, SG.slate], [0, 0.185, 1, 0.03, SG.slate], [0.385, 0, 0.03, 1, SG.slate], [0, 0.385, 1, 0.03, SG.slate], [0.585, 0, 0.03, 1, SG.slate], [0, 0.585, 1, 0.03, SG.slate], [0.785, 0, 0.03, 1, SG.slate], [0, 0.785, 1, 0.03, SG.slate]] },
  plainNails: { ground: SG.paper, parts: [[0.2, 0.7, 0.24, 0.08, SG.slate], [0.29, 0.2, 0.06, 0.5, SG.slate], [0.56, 0.7, 0.24, 0.08, SG.slate], [0.65, 0.2, 0.06, 0.5, SG.slate]] },
  wholeDays: { ground: SG.night, parts: [[0, 0, 0.5, 1, SG.sky], [0.16, 0.4, 0.22, 0.22, SG.sun], [0.64, 0.5, 0.18, 0.18, SG.paper]] },
};
// (These are the ones in wooden crates, and the rest are in cartons.)
const SG_CRATED: string[] = ["afternoons", "wholeDays", "oneApple", "crutches", "viewWindows", "goodClocks", "spareFloors", "stairFlights", "plainKeys", "plainNails"];
// The label `L`, `w` square, on the side at z that faces `s`, its middle at (x, y).
function sgLabel(b: Batch, L: SgLabel, x: number, y: number, z: number, w: number, s: number) {
  b.box(x, y, z + s * 0.004, w, w, 0.008, L.ground);
  // (Each part lies a little over the ones before it, so that none flickers against another.)
  L.parts.forEach(([u, v, pw, ph, c], i) => b.box(x + s * (u + pw / 2 - 0.5) * w, y + (v + ph / 2 - 0.5) * w, z + s * (0.009 + 0.0013 * i), pw * w, ph * w, 0.004, c));
}
function sgBox(b: Batch, id: string, x: number, y: number, z: number) {
  const [w, h, d] = CARGO_SHAPES[id].size, crate = SG_CRATED.includes(id), side = Math.min(w, h) * (crate ? 0.62 : 0.72), e = 0.03;
  if (crate) {
    b.box(x, y + h / 2, z, w - e, h, d - e, SG.wood);
    for (const v of [0.05, h - 0.05]) b.box(x, y + v, z, w, 0.09, d, SG.woodDark);
    for (const u of [-1, 1]) b.box(x + u * (w / 2 - 0.045), y + h / 2, z, 0.09, h - 0.19, d, SG.woodDark);
  } else { b.box(x, y + h / 2, z, w - e, h, d - e, SG.card); b.box(x, y + h - 0.004, z, w - e + 0.004, 0.012, Math.min(0.07, d * 0.3), SG.tape); }
  for (const s of [-1, 1]) sgLabel(b, SG_LABELS[id], x, y + h / 2, z + s * (d - e) / 2, side, s);
}
export const SURREAL_GOODS: Record<string, CargoBuild> = {
  afternoons: { build: (b, x, y, z) => sgBox(b, "afternoons", x, y, z) },
  noons: { build: (b, x, y, z) => sgBox(b, "noons", x, y, z) },
  flatClocks: { build: (b, x, y, z) => sgBox(b, "flatClocks", x, y, z) },
  goodClocks: { build: (b, x, y, z) => sgBox(b, "goodClocks", x, y, z) },
  skyLoaves: { build: (b, x, y, z) => sgBox(b, "skyLoaves", x, y, z) },
  jarredDark: { build: (b, x, y, z) => sgBox(b, "jarredDark", x, y, z) },
  satCloth: { build: (b, x, y, z) => sgBox(b, "satCloth", x, y, z) },
  crutches: { build: (b, x, y, z) => sgBox(b, "crutches", x, y, z) },
  umbrellaLoaves: { build: (b, x, y, z) => sgBox(b, "umbrellaLoaves", x, y, z) },
  emptyHats: { build: (b, x, y, z) => sgBox(b, "emptyHats", x, y, z) },
  viewWindows: { build: (b, x, y, z) => sgBox(b, "viewWindows", x, y, z) },
  oneApple: { build: (b, x, y, z) => sgBox(b, "oneApple", x, y, z) },
  thursdays: { build: (b, x, y, z) => sgBox(b, "thursdays", x, y, z) },
  hiddenViews: { build: (b, x, y, z) => sgBox(b, "hiddenViews", x, y, z) },
  indoorRain: { build: (b, x, y, z) => sgBox(b, "indoorRain", x, y, z) },
  plainKeys: { build: (b, x, y, z) => sgBox(b, "plainKeys", x, y, z) },
  tuesdayPolicies: { build: (b, x, y, z) => sgBox(b, "tuesdayPolicies", x, y, z) },
  stairFlights: { build: (b, x, y, z) => sgBox(b, "stairFlights", x, y, z) },
  smallHills: { build: (b, x, y, z) => sgBox(b, "smallHills", x, y, z) },
  letShadows: { build: (b, x, y, z) => sgBox(b, "letShadows", x, y, z) },
  spareFloors: { build: (b, x, y, z) => sgBox(b, "spareFloors", x, y, z) },
  sameRooms: { build: (b, x, y, z) => sgBox(b, "sameRooms", x, y, z) },
  squaredPaper: { build: (b, x, y, z) => sgBox(b, "squaredPaper", x, y, z) },
  plainNails: { build: (b, x, y, z) => sgBox(b, "plainNails", x, y, z) },
  wholeDays: { build: (b, x, y, z) => sgBox(b, "wholeDays", x, y, z) },
};
