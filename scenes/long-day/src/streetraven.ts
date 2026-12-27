// What the drawers of Ravensgate's buildings share (streetravenold.ts, streetravenhomes.ts, streetravengrand.ts and streetravenworks.ts): the colours
// each date built in, and the slate roof between raised party walls that divides every row in the town into bays. The page docs/histories/ravensgate.md
// gives the reasons. They draw with the kit in streetferry.ts, in its frame: p along the front with the door in the farther half, n in from the front wall's line and y up.
import type { Building } from "./streetbuild.ts";
import type { FykKit, FykLine } from "./streetferry.ts";
import { shade } from "./colour.ts";
import { SB_G, SB_SASH, sbFlat } from "./streetblocks.ts";
import { fykBox, fykPipe, fykRoof, fykStart } from "./streetferry.ts";
import { houseQuad, houseTop } from "./kit/house.ts";
import { kitFine } from "./kit/kit.ts";

// The colours a type is built and painted in: its walls, its stone or painted trim, its doors and shopfronts, and its roof.
export interface RvnInk { walls: number[]; trims: number[]; accents: number[]; roofs: number[] }
// (Shopfronts are bottle green, oxblood, navy or black, because those paints hid the soot.)
export const RVN_SHOPS = [0x1f4a34, 0x5c1a1e, 0x1c2f55, 0x1f2023], RVN_SLATES = [0x4b515a, 0x434a53, 0x555b62], RVN_TILES = [0x7a4a3a, 0x6b4438];
const RVN_FLAGS = 0x93938d, RVN_DOORS = [...RVN_SHOPS, 0x4a2c20], RVN_LEAD = 0x7f888c, RVN_BOARDS = [0x4a2c20, 0x5e4030, 0x6e5240, 0x1f4a34];   // (the plank doors of the timber houses)
const rvnInks = (walls: number[], trims: number[], roofs = RVN_SLATES, accents = RVN_DOORS): RvnInk => ({ walls, trims, accents, roofs });
const RVN_PLASTER = [0xe8dcc0, 0xdfd0ae, 0xeee4cc], RVN_OAK = [0x3a2a20, 0x2f241d, 0x46342a], RVN_PLUM = [0x7e4a50, 0x744448, 0x885453, 0x6c4045], RVN_PALE = [0xcfc6b0, 0xc8bea6],
  RVN_STUCCO = [0xece2cc, 0xe4d8bc, 0xcfc3a8, 0xbdb299], RVN_YELLOW = [0xb89c66, 0xac905c, 0xbfa572], RVN_RED = [0x9c4030, 0x8f382c, 0xa64a36], RVN_SOOT = [0x5f4c40, 0x6b4a3e, 0x55483f];
export const RVN_INKS: Record<string, RvnInk> = {
  jettyhouse: rvnInks(RVN_PLASTER, RVN_OAK, RVN_TILES, RVN_BOARDS), shamblesshop: rvnInks(RVN_PLASTER, RVN_OAK, RVN_TILES, RVN_BOARDS), marketcross: rvnInks(RVN_PALE, RVN_OAK, RVN_TILES, RVN_BOARDS),
  wyndhouse: rvnInks(RVN_PLUM, [0xe8e2d2, 0xd9d0bc]), bowshop: rvnInks([0x7a4c48, 0x6f4542, 0x83544c, 0xd9ccb0], [0xeee8d8], RVN_SLATES, RVN_SHOPS), esplanadefront: rvnInks([0xd8d0bb], [0xe6dfcc], [0x4b515a]),
  stuccoterrace: rvnInks(RVN_STUCCO, [0xf2ecdc, 0xe8e0cc]), backtoback: rvnInks([0x7d5444, 0x6f4a3f], [0xcfc6b4]), yardterrace: rvnInks([...RVN_YELLOW, 0x9c5a40, 0x8f4e3a], [0xe6ddc6, 0xd8ccb0]),
  villa: rvnInks([...RVN_YELLOW, ...RVN_PALE, 0x9c5a40], [0xeee6d2]), modeldwelling: rvnInks(RVN_YELLOW, [0xa8483a, 0xe0d6bc]), mansionflats: rvnInks(RVN_RED, [0xeee4d0]),
  ginpalace: rvnInks([0x8f4e3a, 0xb89c66, 0xcfc3a8], [0xe6d9b8], RVN_SLATES, RVN_SHOPS), gothicchambers: rvnInks([0xb89c66, 0xac905c], [0xa0402f, 0xd9ceb4]), palazzobank: rvnInks(RVN_PALE, [0xddd4be]),
  coalexchange: rvnInks(RVN_PALE, [0xe0d8c4], [RVN_LEAD]), ironstore: rvnInks([0xd9d0bc, 0x3a4a44, 0x4a3436], [0xe8dfc8, 0xc8a45c], RVN_SLATES, RVN_SHOPS), terracottaclock: rvnInks([0xa8452f, 0x9c3c2c, 0xb35038], [0xc4684c, 0xd8b090]),
  glassarcade: rvnInks([0xd3c8b0, 0x9c5a40], [0xe8dfc8], [RVN_LEAD], RVN_SHOPS), hoistwarehouse: rvnInks(RVN_SOOT, [0xb8a684, 0x8a5040]), malthouse: rvnInks([...RVN_SOOT, 0x7d5444], [0xd8d0bc], [...RVN_TILES, ...RVN_SLATES]),
  boardschool: rvnInks([0xac905c, 0x94483a], [0xeee6d4], RVN_TILES), trainshed: rvnInks([0x9c5a40], [0xd8ccb0], [0x4b515a]),
};
export const rvnInk = (type: string) => RVN_INKS[type];

export const RVN_POT = 0xb0704c;
// A slate roof whose ridge runs along the front, from the front wall to the back at height y, `rise` tall. At an end with a neighbour the wall between the two rises 0.45 m over the slates,
// as the Brick Order has it, and a chimney stands across its ridge with `pots` pots: `stacks` says at which ends this house draws one. It draws the wall at its own p = 0 alone, so that a row never draws one twice.
export function rvnRoof(K: FykKit, y: number, rise: number, o: { n0?: number; n1?: number; at?: number; stacks?: readonly [boolean, boolean]; pots?: number; wall?: number; eave?: number; line?: FykLine } = {}) {
  const n0 = o.n0 ?? 0, n1 = o.n1 ?? K.rear, c = o.wall ?? K.wall, L: FykLine = o.line ?? [[n0, y], [n0 + (n1 - n0) * (o.at ?? 0.5), y + rise], [n1, y]], [ridge, top] = L.reduce((a, q) => (q[1] > a[1] ? q : a));
  fykRoof(K, "P", L, 0, K.w, { e0: o.eave ?? 0.2, e1: 0.15, fo: 0, bo: 0, end: c, back: true, k: "slate", c: K.roof, edge: shade(K.roof, 0.8), lines: "none", th: 0.12 });
  // (The Building's a runs the same way in every house of a row, so the wall drawn is the one at a0.)
  const low = K.left ? 0 : 1; if (K.b.flank[0] === "party") rvnWall(K, low ? K.w - 0.3 : -0.06, low ? K.w + 0.06 : 0.3, L, c);   // (6 cm past the line, to where the next roof starts)
  const stacks = o.stacks ?? [true, false];
  ([[0, stacks[0]], [1, stacks[1]]] as const).forEach(([e, on]) => { if (on) rvnStack(K, (e === 0) === K.left ? 0.05 : K.w - 0.65, ridge, top, { pots: o.pots, c }); });
  houseTop(K, top + 1.6);
}
// The wall between two houses where it rises `up` m over the slates, from p = q0 to q1 along the front: its coping, its two sides and its front end, over the roof line L.
export function rvnWall(K: FykKit, q0: number, q1: number, L: FykLine, c: number, up = 0.45) {
  const P = (p: number, n: number, h: number) => [p, n, h] as const, y = L[0][1], n = L[0][0] - 0.02;   // (2 cm before the slates' edge, so that the two never share a plane)
  for (let i = 0; i + 1 < L.length; i++) {
    const [e, u] = L[i], [z, v] = L[i + 1], a = i ? e : n;
    houseQuad(K, P(q0, a, u + up), P(q1, a, u + up), P(q1, z, v + up), P(q0, z, v + up), [0, 0, 1], shade(c, 1.12));
    for (const [q, h] of [[q0, -1], [q1, 1]] as const) houseQuad(K, P(q, a, u - 0.1), P(q, z, v - 0.1), P(q, z, v + up), P(q, a, u + up), [h, 0, 0], shade(c, 0.86));
  }
  houseQuad(K, P(q0, n, y - 0.1), P(q1, n, y - 0.1), P(q1, n, y + up), P(q0, n, y + up), [0, -1, 0], c);
}
// A chimney across a ridge: 0.6 m along the front from p, its middle at n, standing 1.3 m over the ridge at y, with a row of clay pots.
export function rvnStack(K: FykKit, p: number, n: number, y: number, o: { pots?: number; c?: number; h?: number; w?: number } = {}) {
  const c = o.c ?? K.wall, pots = o.pots ?? 4, half = 0.2 + pots * 0.19, h = o.h ?? 1.3, w = o.w ?? 0.6;
  fykBox(K, p, p + w, n - half, n + half, y - 1.1, y + h, shade(c, 0.88), "fblrt", 0x2c2a29);
  kitFine(K, () => { fykBox(K, p - 0.05, p + w + 0.05, n - half - 0.05, n + half + 0.05, y + h - 0.3, y + h - 0.12, shade(c, 0.76), "fblrt"); for (let i = 0; i < pots; i++) fykPipe(K, p + w / 2, n - half + (i + 0.5) * half * 2 / pots, y + h, y + h + 0.42, 0.11, RVN_POT, 4); });
}
export const rvnOld = (b: Building) => b.year < 1851;   // (built under the window tax, so it may have a window bricked up)
// The kit's start for a Ravensgate building. Its plain windows are the Victorian sash, which only gaslight lights after dark.
// A front that stands a step back from the pavement (up to 0.9 m) has the pavement's stone up to its wall, where a hill town's lot would show grass.
export function rvnStart(...a: Parameters<typeof fykStart>): FykKit {
  const K = fykStart(...a), n = K.b.n0; K.win = SB_SASH;
  // (A building with no entrance of its own has the double doors of a trade that takes goods by the barrow, 2.4 m wide: src/facilities.ts wideDoor.)
  if (!K.E) { K.q0 = Math.max(0.05, Math.min(K.q0, K.pd - 1.38)); K.q1 = Math.min(K.w - 0.05, Math.max(K.q1, K.pd + 1.38)); }
  if (n > 0.03 && n < 0.9) sbFlat(K.F, 0, K.w, 0, n, SB_G + 0.015, RVN_FLAGS); return K;
}
